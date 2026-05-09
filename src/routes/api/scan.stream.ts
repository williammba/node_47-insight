import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { SYSTEM_PROMPT } from "@/lib/system-prompt";

/**
 * SSE streaming endpoint for the scan pipeline.
 *
 * Why a server route (not a server function): we need to pipe the Anthropic
 * SSE response through to the browser as it arrives, which requires a real
 * `Response` body (ReadableStream). `createServerFn` is RPC-shaped and not
 * suited to streaming.
 *
 * Event types written to the client (one JSON object per `data:` line):
 *   { type: "progress", value: number }          — opaque [0..1] progress fraction
 *   { type: "delta",    text: string }           — new text chunk to append
 *   { type: "error",    code: string, message }  — terminal failure
 *   { type: "done",     remaining: number, full } — successful completion
 *
 * Confidentiality: the server NEVER exposes pipeline phase indices, step
 * names, or any internal protocol structure to the client. Internal phase
 * detection is used only to drive the opaque progress fraction, and any
 * "PHASE N" tokens the model emits are stripped from streamed text deltas.
 */
export const Route = createFileRoute("/api/scan/stream")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // ---- 1. Authenticate ------------------------------------------------
        const authHeader = request.headers.get("authorization");
        if (!authHeader?.startsWith("Bearer ")) {
          return sseError(401, "auth_required", "Please sign in.");
        }
        const token = authHeader.slice(7);

        const SUPABASE_URL = process.env.SUPABASE_URL;
        const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;
        if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
          return sseError(500, "config", "Auth service not configured.");
        }
        const userClient = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
          global: { headers: { Authorization: `Bearer ${token}` } },
          auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
        });
        const { data: claimsData, error: claimsErr } = await userClient.auth.getClaims(token);
        if (claimsErr || !claimsData?.claims?.sub) {
          return sseError(401, "auth_invalid", "Session expired. Sign in again.");
        }
        const userId = claimsData.claims.sub;

        // ---- 2. Validate input ---------------------------------------------
        let body: { targetDate?: string };
        try {
          body = await request.json();
        } catch {
          return sseError(400, "bad_request", "Invalid JSON body.");
        }
        const targetDate = body.targetDate;
        if (!targetDate || !["today", "tomorrow", "day_after_tomorrow"].includes(targetDate)) {
          return sseError(400, "bad_request", "Invalid target date.");
        }

        // ---- 3. Daily limit -------------------------------------------------
        const today = new Date().toISOString().slice(0, 10);
        const { data: usage } = await supabaseAdmin
          .from("scan_usage")
          .select("count")
          .eq("user_id", userId)
          .eq("usage_date", today)
          .maybeSingle();
        const usedToday = usage?.count ?? 0;
        if (usedToday >= 2) {
          return sseError(200, "limit_reached", "Daily limit reached (2 scans / day).");
        }

        // ---- 4. Active subscription ----------------------------------------
        const { data: subs } = await supabaseAdmin
          .from("subscriptions")
          .select("expires_at")
          .eq("user_id", userId)
          .gt("expires_at", new Date().toISOString())
          .order("expires_at", { ascending: false })
          .limit(1);
        if (!subs || subs.length === 0) {
          return sseError(200, "no_subscription", "Active subscription required.");
        }

        // ---- 5. Engine credentials -----------------------------------------
        const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
        if (!ANTHROPIC_API_KEY) {
          return sseError(200, "missing_key", "Engine is not configured.");
        }

        // ---- 6. Build user message -----------------------------------------
        const dateLabels: Record<string, string> = {
          today: "TODAY",
          tomorrow: "TOMORROW",
          day_after_tomorrow: "THE DAY AFTER TOMORROW",
        };
        const now = new Date();
        const offset = targetDate === "today" ? 0 : targetDate === "tomorrow" ? 1 : 2;
        const target = new Date(now.getTime() + offset * 86400000);
        const targetISO = target.toISOString().slice(0, 10);
        const userMessage = `RUN SCAN\n\nTarget date: ${dateLabels[targetDate]} (${targetISO})\nCurrent time (UTC): ${now.toISOString()}\n\nExecute the full pipeline (PHASE 0 → PHASE 12) using https://www.soccer-rating.com/today-prediction as the only source for Phase 0 and Phase 1.\n\nOutput the MATCH CARDS for the kept selections, then the 🏆 TOP PICKS block. Be strict and concise. SCAN. VALIDATE. PROCEED.`;

        // ---- 7. Open Anthropic stream --------------------------------------
        const anthropicResp = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": ANTHROPIC_API_KEY,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model: "claude-sonnet-4-5",
            max_tokens: 8000,
            stream: true,
            system: SYSTEM_PROMPT,
            tools: [
              { type: "web_search_20250305", name: "web_search", max_uses: 8 },
            ],
            messages: [{ role: "user", content: userMessage }],
          }),
        });

        if (!anthropicResp.ok || !anthropicResp.body) {
          const errText = await anthropicResp.text().catch(() => "");
          console.error("Anthropic stream error:", anthropicResp.status, errText);
          return sseError(200, "ai_error", `Engine request failed (${anthropicResp.status}).`);
        }

        // ---- 8. Pipe stream → SSE → client ---------------------------------
        const stream = new ReadableStream<Uint8Array>({
          async start(controller) {
            const encoder = new TextEncoder();
            const decoder = new TextDecoder();
            const send = (obj: unknown) =>
              controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));

            // Internal-only phase tracking (never sent to client). We map a
            // detected phase index in [0..TOTAL_PHASES] to a fraction in [0..1]
            // and forward only that opaque value as `progress`.
            const TOTAL_PHASES = 7;
            let aggregated = ""; // full text, used for leak-check + persistence
            let lastPhaseDetected = -1;
            let lastProgressSent = -1;
            let phaseBuffer = "";

            const sendProgress = (value: number) => {
              const v = Math.max(0, Math.min(1, value));
              // Throttle: only forward if it moved by >=1% to avoid spam.
              if (v - lastProgressSent < 0.01) return;
              lastProgressSent = v;
              send({ type: "progress", value: v });
            };

            const detectPhases = (chunk: string) => {
              phaseBuffer += chunk;
              const re = /PHASE\s+(\d{1,2})\b/gi;
              let match: RegExpExecArray | null;
              let lastIdx = 0;
              while ((match = re.exec(phaseBuffer)) !== null) {
                const n = Math.min(TOTAL_PHASES, parseInt(match[1], 10));
                if (Number.isFinite(n) && n > lastPhaseDetected) {
                  lastPhaseDetected = n;
                  sendProgress(n / TOTAL_PHASES);
                }
                lastIdx = match.index + match[0].length;
              }
              if (phaseBuffer.length - lastIdx > 16) {
                phaseBuffer = phaseBuffer.slice(phaseBuffer.length - 16);
              }
            };

            // Strip any "PHASE N" / "STEP N" tokens or internal step labels
            // from streamed text so the client never sees protocol structure.
            const STRIP_RE = /\b(?:PHASE|STEP|ÉTAPE|ETAPE)\s*\d{1,2}\b\s*[—:\-–]?\s*/gi;
            const sanitizeForClient = (text: string) => text.replace(STRIP_RE, "");

            // Initial nudge so the UI shows immediate movement.
            sendProgress(0.02);

            const reader = anthropicResp.body!.getReader();
            let sseTail = "";
            try {
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                sseTail += decoder.decode(value, { stream: true });
                let nl: number;
                while ((nl = sseTail.indexOf("\n")) !== -1) {
                  let line = sseTail.slice(0, nl);
                  sseTail = sseTail.slice(nl + 1);
                  if (line.endsWith("\r")) line = line.slice(0, -1);
                  if (!line.startsWith("data: ")) continue;
                  const payload = line.slice(6).trim();
                  if (!payload || payload === "[DONE]") continue;
                  try {
                    const evt = JSON.parse(payload);
                    if (
                      evt.type === "content_block_delta" &&
                      evt.delta?.type === "text_delta" &&
                      typeof evt.delta.text === "string"
                    ) {
                      const text: string = evt.delta.text;
                      aggregated += text;
                      detectPhases(text);
                      const safe = sanitizeForClient(text);
                      if (safe) send({ type: "delta", text: safe });
                    }
                  } catch {
                    // Ignore malformed lines; Anthropic SSE is well-formed.
                  }
                }
              }
            } catch (e) {
              console.error("Stream read error:", e);
              send({ type: "error", code: "ai_error", message: "Stream interrupted." });
              controller.close();
              return;
            }

            // ---- 9. Output guard ---------------------------------------------
            const leakPatterns: RegExp[] = [
              /NODE_47/i,
              /SCAN\.\s*VALIDATE\.\s*PROCEED/i,
              /CONFIDENTIALITY\s*\(ABSOLUTE\)/i,
              /system\s*prompt/i,
              /soccer-?rating/i,
              /anthropic|claude|openai|gpt-|gemini/i,
              /PHASE\s*0\b.*PHASE\s*12\b/is,
              /web_search_2025/i,
              /You are NODE/i,
            ];
            const leaked = leakPatterns.some((re) => re.test(aggregated));
            if (leaked) {
              console.warn(`[security] potential prompt-leak in stream user=${userId}`);
              await supabaseAdmin.from("scans").insert({
                user_id: userId,
                target_date: targetDate as Database["public"]["Tables"]["scans"]["Insert"]["target_date"],
                result: `🔒 CONFIDENTIAL — output blocked by safety filter (leak suspected).`,
              });
              send({ type: "error", code: "blocked", message: "🔒 CONFIDENTIAL — request refused." });
              controller.close();
              return;
            }

            const finalText = aggregated.trim() ||
              "(No textual output from the model. The pipeline produced no qualifying selections.)";

            // ---- 10. Persist usage + scan -----------------------------------
            await supabaseAdmin
              .from("scan_usage")
              .upsert(
                {
                  user_id: userId,
                  usage_date: today,
                  count: usedToday + 1,
                  updated_at: new Date().toISOString(),
                },
                { onConflict: "user_id,usage_date" },
              );
            await supabaseAdmin.from("scans").insert({
              user_id: userId,
              target_date: targetDate as Database["public"]["Tables"]["scans"]["Insert"]["target_date"],
              result: finalText,
            });

            sendProgress(1);
            send({
              type: "done",
              remaining: Math.max(0, 2 - (usedToday + 1)),
              full: finalText,
            });
            controller.close();
          },
        });

        return new Response(stream, {
          status: 200,
          headers: {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
          },
        });
      },
    },
  },
});

/**
 * Build a single-event SSE response for early errors. Always returns 200 at
 * the HTTP layer when status === 200 so the EventSource on the client can
 * read the structured error event; for true auth failures we still return 401.
 */
function sseError(httpStatus: number, code: string, message: string) {
  const body = `data: ${JSON.stringify({ type: "error", code, message })}\n\n`;
  return new Response(body, {
    status: httpStatus,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache",
    },
  });
}
