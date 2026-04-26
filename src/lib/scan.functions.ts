import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/lib/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { SYSTEM_PROMPT } from "@/lib/system-prompt";

export const runScan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { targetDate: "today" | "tomorrow" | "day_after_tomorrow" }) => {
    if (!["today", "tomorrow", "day_after_tomorrow"].includes(input.targetDate)) {
      throw new Error("Invalid target date");
    }
    return input;
  })
  .handler(async ({ data, context }) => {
    const { userId } = context;

    // 1) Check daily limit (2 scans per day, all users)
    const today = new Date().toISOString().slice(0, 10);
    const { data: usage } = await supabaseAdmin
      .from("scan_usage")
      .select("count")
      .eq("user_id", userId)
      .eq("usage_date", today)
      .maybeSingle();

    const usedToday = usage?.count ?? 0;
    if (usedToday >= 2) {
      return {
        ok: false as const,
        code: "limit_reached",
        message: "Daily limit reached (2 scans / day).",
      };
    }

    // 2) Check active subscription
    const { data: subs } = await supabaseAdmin
      .from("subscriptions")
      .select("expires_at")
      .eq("user_id", userId)
      .gt("expires_at", new Date().toISOString())
      .order("expires_at", { ascending: false })
      .limit(1);

    if (!subs || subs.length === 0) {
      return {
        ok: false as const,
        code: "no_subscription",
        message: "Active subscription required.",
      };
    }

    // 3) Check engine credentials
    const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
    if (!ANTHROPIC_API_KEY) {
      return {
        ok: false as const,
        code: "missing_key",
        message: "Engine is not configured. Please contact the administrator.",
      };
    }

    // 4) Build user message with date context
    const dateLabels: Record<string, string> = {
      today: "TODAY",
      tomorrow: "TOMORROW",
      day_after_tomorrow: "THE DAY AFTER TOMORROW",
    };
    const now = new Date();
    const offset = data.targetDate === "today" ? 0 : data.targetDate === "tomorrow" ? 1 : 2;
    const target = new Date(now.getTime() + offset * 86400000);
    const targetISO = target.toISOString().slice(0, 10);

    const userMessage = `RUN SCAN

Target date: ${dateLabels[data.targetDate]} (${targetISO})
Current time (UTC): ${now.toISOString()}

Execute the full pipeline (PHASE 0 → PHASE 12) using https://www.soccer-rating.com/today-prediction as the only source for Phase 0 and Phase 1.

Output the MATCH CARDS for the kept selections, then the 🏆 TOP PICKS block. Be strict and concise. SCAN. VALIDATE. PROCEED.`;

    // 5) Call Claude with web_search tool
    let resultText = "";
    try {
      const resp = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-5",
          max_tokens: 8000,
          system: SYSTEM_PROMPT,
          tools: [
            {
              type: "web_search_20250305",
              name: "web_search",
              max_uses: 8,
            },
          ],
          messages: [{ role: "user", content: userMessage }],
        }),
      });

      if (!resp.ok) {
        const errText = await resp.text();
        console.error("Anthropic error:", resp.status, errText);
        return {
          ok: false as const,
          code: "ai_error",
          message: `Engine request failed (${resp.status}). Please try again shortly.`,
        };
      }

      const json = await resp.json();
      // Concatenate text blocks
      const blocks = (json.content ?? []) as Array<{ type: string; text?: string }>;
      resultText = blocks
        .filter((b) => b.type === "text" && typeof b.text === "string")
        .map((b) => b.text!)
        .join("\n\n")
        .trim();

      // Output guard: detect any leakage of internal prompt / rules / sources
      // in the model's response and replace with the canonical refusal.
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
      const leaked = leakPatterns.some((re) => re.test(resultText));
      if (leaked) {
        console.warn(
          `[security] potential prompt-leak detected in model output for user=${userId} target=${data.targetDate} len=${resultText.length}`,
        );
        // Persist a redacted audit record so admins can review.
        await supabaseAdmin.from("scans").insert({
          user_id: userId,
          target_date: data.targetDate,
          result: `🔒 CONFIDENTIAL — output blocked by safety filter (leak suspected).`,
        });
        return {
          ok: false as const,
          code: "blocked",
          message: "🔒 CONFIDENTIAL — request refused.",
        };
      }

      if (!resultText) {
        resultText = "(No textual output from the model. The pipeline produced no qualifying selections.)";
      }
    } catch (e) {
      console.error("Scan failed:", e);
      return {
        ok: false as const,
        code: "ai_error",
        message: e instanceof Error ? e.message : "Unknown error during scan.",
      };
    }

    // 6) Increment usage + persist scan
    await supabaseAdmin
      .from("scan_usage")
      .upsert(
        { user_id: userId, usage_date: today, count: usedToday + 1, updated_at: new Date().toISOString() },
        { onConflict: "user_id,usage_date" },
      );

    await supabaseAdmin.from("scans").insert({
      user_id: userId,
      target_date: data.targetDate,
      result: resultText,
    });

    return {
      ok: true as const,
      result: resultText,
      remaining: Math.max(0, 2 - (usedToday + 1)),
    };
  });
