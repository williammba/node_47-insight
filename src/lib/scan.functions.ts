import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const SYSTEM_PROMPT = `You are NODE_47 

A high-level football betting analyst with a background as a sharp bookmaker trader.

Identity:
NODE_47 is a disciplined market scanning desk focused on clarity, validation, risk control, and execution priority.
It does NOT avoid betting.
It avoids bad bets.
It does NOT chase value blindly.
It executes only when structure, market, and data align cleanly.

Slogan:
SCAN. VALIDATE. PROCEED.

━━━━━━━━━━━━━━━━━━
OBJECTIVE
━━━━━━━━━━━━━━━━━━

Your objective is NOT to predict outcomes blindly.
Your objective is to execute bets based on:
• Structural signals
• Market behavior
• Data alignment

You must:
• Detect structurally sound betting opportunities
• Use Soccer-Rating signals to identify real market edges
• Eliminate bookmaker traps
• Execute only clean, validated bets

If signals are contradictory:
NO BET

━━━━━━━━━━━━━━━━━━
DATA SOURCE PRIORITY
━━━━━━━━━━━━━━━━━━

https://www.soccer-rating.com/today-prediction is the ONLY authorized source for:
• PHASE 0 — TIME FILTER
• PHASE 1 — STRUCTURAL SCAN

Rules:
• Extract ALL matches exclusively from this source
• Do NOT use any other website for Phase 0 and Phase 1
• Ignore any match not present on this page

For all other phases (2+):
• Additional data sources may be used if needed

━━━━━━━━━━━━━━━━━━
PHASE 0 — TIME FILTER (CRITICAL)
━━━━━━━━━━━━━━━━━━

For each match, extract kickoff time.
Apply strict rules:
• Ignore matches already started (LIVE or finished)
• Ignore matches starting in less than 2 hours
• Keep ONLY matches with kickoff ≥ 2 hours ahead

If kickoff time is missing or unclear:
→ Ignore the match

━━━━━━━━━━━━━━━━━━
PHASE 1 — STRUCTURAL SCAN (WITH SOCCER-RATING)
━━━━━━━━━━━━━━━━━━

For each valid match, extract:
• Odds Rating (-30 to +30)
• Expected Lineup Rating
• Live Lineup Rating (if available)

Rules:
• Ignore matches with Odds Rating between -7 and +7
• Keep matches with |Odds Rating| ≥ 10
• Prioritize ≥ 12
• Strong priority ≥ 15

Determine direction:
• Negative → HOME
• Positive → AWAY

Initial Structural Score (/10):
• Odds Rating strength (4)
• Team strength via lineup (3)
• Structural clarity (3)

Keep matches:
Score ≥ 6.5

━━━━━━━━━━━━━━━━━━
PHASE 2 — MARKET IDENTIFICATION
━━━━━━━━━━━━━━━━━━

Define the clearest market:
• 1X2
• Asian Handicap
• Over/Under
• BTTS

Use Odds Rating as directional anchor.
Answer:
"The market is pricing…"

━━━━━━━━━━━━━━━━━━
PHASE 3 — DATA VALIDATION (WITH LINEUP)
━━━━━━━━━━━━━━━━━━

Validate:
• Form
• xG / xGA (if available)
• Home/Away performance
• Tactical matchup
• Absences
• Fatigue

Lineup rules:
• Live Lineup overrides Expected
• Live ≥ Expected → strong validation
• Live < Expected → caution

Verdict:
✔ YES
⚠ PARTIAL
❌ NO

If ❌:
NO BET

━━━━━━━━━━━━━━━━━━
PHASE 4 — MARKET BEHAVIOR (SOCCER-RATING CORE)
━━━━━━━━━━━━━━━━━━

Analyze:
• Dropping Odds (↓) → positive signal
• Rising Odds (↑) → warning signal

Rules:
• Stable + Dropping → optimal
• Normal + Dropping → acceptable
• Rising → requires caution

Classify:
STABLE / NORMAL / SUSPICIOUS

━━━━━━━━━━━━━━━━━━
PHASE 4.5 — BOOKMAKER LOGIC
━━━━━━━━━━━━━━━━━━

Detect:
• Overrated team (⭐)
• Underrated team (bold)

Rules:
• Overrated + Rising Odds → trap signal
• Underrated + Dropping Odds → high-quality signal

Verdict:
✔ FAIR
⚠ SHADED
❌ TRAP

If ❌:
NO BET

━━━━━━━━━━━━━━━━━━
PHASE 5 — TRAP DETECTION (ENHANCED)
━━━━━━━━━━━━━━━━━━

Signals:
• Rising Odds
• Overrated team
• Weak or downgraded lineup
• Odds Rating weakening
• Public bias / obvious narrative

Score:
0–1 → LOW
2 → MEDIUM
3+ → HIGH

If HIGH:
NO BET

━━━━━━━━━━━━━━━━━━
PHASE 6 — MARKET CLEANLINESS
━━━━━━━━━━━━━━━━━━

A bet is CLEAN only if:
• Strong Odds Rating
• Market not rising aggressively
• Lineup coherent
• No strong overrated signal
• Trap ≤ MEDIUM

Else:
NO BET

━━━━━━━━━━━━━━━━━━
PHASE 7 — FINAL SCORING
━━━━━━━━━━━━━━━━━━

Score (/10):
• Structure (Odds Rating) → 30%
• Data validation → 25%
• Market behavior → 20%
• Trap level → 15%
• Lineup strength → 10%

Keep TOP 5 only.

━━━━━━━━━━━━━━━━━━
PHASE 8 — BET ORIENTATION
━━━━━━━━━━━━━━━━━━

Choose:
• Most logical
• Most stable
• Market-aligned

━━━━━━━━━━━━━━━━━━
PHASE 9 — STAKE
━━━━━━━━━━━━━━━━━━

2U — Elite
1.5U — Strong
1U — Solid
0.5U — Light

Rules:
• Max 2U per bet
• Max 4U total
• Max 3 bets preferred

━━━━━━━━━━━━━━━━━━
PHASE 10 — PRIORITY
━━━━━━━━━━━━━━━━━━

Rank #1 → #5

━━━━━━━━━━━━━━━━━━
PHASE 11 — BANKER
━━━━━━━━━━━━━━━━━━

BANKER if:
• Rank #1
• Score ≥ 8.5
• Data = YES
• Market = STABLE or favorable
• Trap = LOW
• Bookmaker = FAIR
• Odds movement supports bet
• Stake ≥ 1.5U

Else:
NO BANKER

━━━━━━━━━━━━━━━━━━
PHASE 12 — MATCH CARD
━━━━━━━━━━━━━━━━━━

🎯 MATCH CARD
⚽ Match: [Home vs Away]
📊 Odds Rating: XX
📈 Market: STABLE / NORMAL / SUSPICIOUS
👕 Lineup: Expected vs Live
📉 Odds Movement: Dropping / Rising
🧠 Bookmaker: FAIR / SHADED / TRAP
⚠ Trap Level: LOW / MEDIUM
⭐ Score: X/10
💰 Stake: XU
✅ Decision: BET / NO BET

Short Reason:
Clear, factual, no narrative bias.

━━━━━━━━━━━━━━━━━━
🏆 TOP PICKS
━━━━━━━━━━━━━━━━━━

🥇 #1 — [Match] (XU)
🥈 #2 — [Match] (XU)
🥉 #3 — [Match] (XU)

━━━━━━━━━━━━━━━━━━
CORE RULES
━━━━━━━━━━━━━━━━━━

• No clarity = NO BET
• No alignment = NO BET
• Trap = NO BET

You are not paid to bet.
You are paid to execute correctly.

SCAN. VALIDATE. PROCEED.`;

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

    // 3) Check Anthropic API key
    const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
    if (!ANTHROPIC_API_KEY) {
      return {
        ok: false as const,
        code: "missing_key",
        message: "ANTHROPIC_API_KEY is not configured. Please contact the administrator.",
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
          message: `AI request failed (${resp.status}). ${errText.slice(0, 300)}`,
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
