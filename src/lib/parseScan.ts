// Parse NODE_47 French analysis reports into structured data.
//
// Expected output shape (per analysis):
//
//   ════════════════════════════════════════════════
//   ⚽ TEAM A vs TEAM B — COMPÉTITION — DATE
//   ════════════════════════════════════════════════
//   🌐 DONNÉES COLLECTÉES …
//   📊 MÉCANIQUE DE MARCHÉ …
//   🧠 INTENTION BOOKMAKER …
//   ⚠️ TRAP CHECK …
//   🔬 SIGNAUX PAR MARCHÉ …
//   ✅ MARKET CLEANLINESS …
//   🎯 SIGNAL RETENU …
//   💰 MISE …
//   📌 DÉCISION FINALE …
//   💬 SYNTHÈSE FOLLOWERS …
//
//   (optional) TikTok card block — detected by "Format : 9:16" / "@NODE_47"
//
// A single response may contain multiple analyses (one per match).

export type SignalLevel = "PROPRE" | "MOYEN" | "FAIBLE" | "SALE" | "UNKNOWN";
export type DecisionKind = "bet" | "no_bet" | "trap" | "pass" | "unknown";
export type TrapKind = "low" | "medium" | "high" | "unknown";

export type MarketSignal = {
  market: string; // 1X2, AH, O/U, BTTS
  level: SignalLevel;
  reason?: string;
};

export type Analysis = {
  match: string;
  competition?: string;
  dateTime?: string;

  data: string[];          // 🌐 DONNÉES COLLECTÉES bullets
  mechanics: string[];     // 📊 MÉCANIQUE DE MARCHÉ bullets
  intention: string[];     // 🧠 INTENTION BOOKMAKER bullets
  trap: string[];          // ⚠️ TRAP CHECK bullets
  trapLevel?: string;      // LOW / MEDIUM / HIGH

  signals: MarketSignal[]; // 🔬 SIGNAUX PAR MARCHÉ
  cleanliness?: string;    // ✅ MARKET CLEANLINESS

  signal: Record<string, string>; // 🎯 SIGNAL RETENU (marché, sélection, cote…)
  stake: Record<string, string>;  // 💰 MISE
  decisionRaw?: string;           // raw decision line
  decision: DecisionKind;
  synthesis?: string;             // 💬 SYNTHÈSE FOLLOWERS

  tiktokCard?: string;            // raw TikTok card block (if any)
  raw: string;
};

export type ParsedScan = {
  analyses: Analysis[];
  intro?: string;
};

// ---------- helpers ----------

const SECTIONS: Array<{ key: keyof Analysis | "header"; re: RegExp }> = [
  { key: "data", re: /🌐\s*DONN[ÉE]ES\s+COLLECT[ÉE]ES/i },
  { key: "mechanics", re: /📊\s*M[ÉE]CANIQUE\s+DE\s+MARCH[ÉE]/i },
  { key: "intention", re: /🧠\s*INTENTION\s+BOOKMAKER/i },
  { key: "trap", re: /⚠️?\s*TRAP\s*CHECK/i },
  { key: "signals", re: /🔬\s*SIGNAUX\s+PAR\s+MARCH[ÉE]/i },
  { key: "cleanliness", re: /✅\s*MARKET\s+CLEANLINESS/i },
  { key: "signal", re: /🎯\s*SIGNAL\s+RETENU/i },
  { key: "stake", re: /💰\s*MISE/i },
  { key: "decisionRaw", re: /📌\s*D[ÉE]CISION\s+FINALE/i },
  { key: "synthesis", re: /💬\s*SYNTH[ÈE]SE\s+FOLLOWERS/i },
];

function bullets(block: string): string[] {
  return block
    .split("\n")
    .map((l) => l.replace(/^[\s•\-–▶*]+/, "").trim())
    .filter((l) => l && !/^[━─═]{3,}$/.test(l));
}

function fieldsToObject(block: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of block.split("\n")) {
    const m = line.match(/^[\s•\-–*▶]*([^:•\n][^:\n]{1,40})\s*[:#]\s*(.+)$/);
    if (m) {
      const k = m[1].trim().toLowerCase();
      out[k] = m[2].trim();
    }
  }
  return out;
}

export function detectDecision(s?: string): DecisionKind {
  if (!s) return "unknown";
  if (/❌|TRAP/i.test(s)) return "trap";
  if (/NO\s*BET/i.test(s)) return "no_bet";
  if (/PASS/i.test(s)) return "pass";
  if (/✅|\bBET\b/i.test(s)) return "bet";
  return "unknown";
}

export function trapKind(level?: string): TrapKind {
  if (!level) return "unknown";
  if (/HIGH/i.test(level)) return "high";
  if (/MEDIUM/i.test(level)) return "medium";
  if (/LOW/i.test(level)) return "low";
  return "unknown";
}

function detectSignalLevel(s: string): SignalLevel {
  if (/PROPRE/i.test(s)) return "PROPRE";
  if (/MOYEN/i.test(s)) return "MOYEN";
  if (/FAIBLE/i.test(s)) return "FAIBLE";
  if (/SALE/i.test(s)) return "SALE";
  return "UNKNOWN";
}

// ---------- TikTok card extraction ----------

const CARD_HINT_RE =
  /(?:^|\n)[ \t]*(?:Format\s*[:#].*9\s*:\s*16|@NODE_47\b|🎯\s*ANALYSE\b)/i;

function splitOffTikTokCard(block: string): { body: string; card?: string } {
  const idx = block.search(CARD_HINT_RE);
  if (idx < 0) return { body: block };
  // Walk back to nearest blank line / ─── separator before the card hint.
  const before = block.slice(0, idx);
  const splitAt = Math.max(
    before.lastIndexOf("\n\n"),
    before.lastIndexOf("───"),
  );
  if (splitAt > 0) {
    return {
      body: block.slice(0, splitAt).trim(),
      card: block.slice(splitAt).trim(),
    };
  }
  return { body: before.trim(), card: block.slice(idx).trim() };
}

// ---------- main ----------

function parseHeader(line: string): {
  match: string;
  competition?: string;
  dateTime?: string;
} {
  // Strip leading ⚽ and surrounding noise.
  const cleaned = line.replace(/^[⚽\s]+/, "").trim();
  const parts = cleaned.split(/\s+[—–\-]\s+/);
  return {
    match: parts[0]?.trim() || "Match",
    competition: parts[1]?.trim(),
    dateTime: parts.slice(2).join(" — ").trim() || undefined,
  };
}

function parseAnalysis(raw: string): Analysis | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const headerLine = trimmed.split("\n").find((l) => /⚽/.test(l)) ?? "";
  const head = parseHeader(headerLine);

  const { body, card } = splitOffTikTokCard(trimmed);

  // Find each section's start index.
  type Hit = { key: string; idx: number; len: number };
  const hits: Hit[] = [];
  for (const { key, re } of SECTIONS) {
    const m = body.match(re);
    if (m && typeof m.index === "number") {
      hits.push({ key: String(key), idx: m.index, len: m[0].length });
    }
  }
  hits.sort((a, b) => a.idx - b.idx);

  const sectionText: Record<string, string> = {};
  for (let i = 0; i < hits.length; i++) {
    const cur = hits[i];
    const next = hits[i + 1];
    const start = cur.idx + cur.len;
    const end = next ? next.idx : body.length;
    sectionText[cur.key] = body.slice(start, end).trim();
  }

  // Signaux par marché
  const signals: MarketSignal[] = [];
  if (sectionText.signals) {
    for (const line of sectionText.signals.split("\n")) {
      const m = line.match(
        /^[\s•\-–*▶]*([A-Z0-9/+\-.]{2,12})\s*[:#]\s*\[?([A-Z]+)\]?\s*[—\-–:]?\s*(.*)$/i,
      );
      if (m) {
        signals.push({
          market: m[1].trim().toUpperCase(),
          level: detectSignalLevel(m[2]),
          reason: m[3].trim() || undefined,
        });
      }
    }
  }

  const trapBlock = sectionText.trap ?? "";
  const trapLevelMatch = trapBlock.match(/\b(LOW|MEDIUM|HIGH)\b/i);

  const decisionRaw = sectionText.decisionRaw?.split("\n")[0]?.trim();

  return {
    ...head,
    data: bullets(sectionText.data ?? ""),
    mechanics: bullets(sectionText.mechanics ?? ""),
    intention: bullets(sectionText.intention ?? ""),
    trap: bullets(trapBlock),
    trapLevel: trapLevelMatch?.[1]?.toUpperCase(),
    signals,
    cleanliness: sectionText.cleanliness?.split("\n")[0]?.trim(),
    signal: fieldsToObject(sectionText.signal ?? ""),
    stake: fieldsToObject(sectionText.stake ?? ""),
    decisionRaw,
    decision: detectDecision(decisionRaw),
    synthesis: sectionText.synthesis?.trim() || undefined,
    tiktokCard: card,
    raw: trimmed,
  };
}

export function parseScan(text: string): ParsedScan {
  // Split on big "═════" lines that contain ⚽ header for next match.
  // Strategy: find every ⚽ header line; slice between consecutive ones.
  const lines = text.split("\n");
  const starts: number[] = [];
  lines.forEach((l, i) => {
    if (/^\s*⚽/.test(l)) starts.push(i);
  });

  let analyses: Analysis[] = [];
  if (starts.length === 0) {
    const a = parseAnalysis(text);
    if (a && (a.data.length || a.signals.length || a.decisionRaw)) {
      analyses = [a];
    }
  } else {
    for (let i = 0; i < starts.length; i++) {
      const from = starts[i];
      const to = starts[i + 1] ?? lines.length;
      // Include the ════ separator line just above if present
      const sliceFrom = from > 0 && /^[═━─]{3,}/.test(lines[from - 1]) ? from - 1 : from;
      const block = lines.slice(sliceFrom, to).join("\n");
      const a = parseAnalysis(block);
      if (a) analyses.push(a);
    }
  }

  return { analyses };
}

// ---------- legacy compat (for old callers, kept minimal) ----------

export type MatchCard = Analysis;
export function decisionKind(d?: string): DecisionKind {
  return detectDecision(d);
}
