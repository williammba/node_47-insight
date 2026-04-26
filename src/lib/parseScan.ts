// Parse Claude scan output into structured data: match cards + top picks.

export type MatchCard = {
  match: string;
  oddsRating?: string;
  market?: string;
  lineup?: string;
  oddsMovement?: string;
  bookmaker?: string;
  trapLevel?: string;
  score?: string;
  stake?: string;
  decision?: string;
  reason?: string;
  raw: string;
};

export type TopPick = {
  rank: number;
  match: string;
  stake?: string;
};

export type ParsedScan = {
  cards: MatchCard[];
  topPicks: TopPick[];
  banker?: MatchCard;
  intro?: string;
  outro?: string;
};

// Extract the value after a label on a single line. Strips leading emoji/symbols.
function field(block: string, labels: string[]): string | undefined {
  for (const label of labels) {
    const re = new RegExp(`(?:^|\\n)\\s*[^\\n]*?${label}\\s*[:\\-–]\\s*(.+?)(?:\\n|$)`, "i");
    const m = block.match(re);
    if (m) return m[1].trim();
  }
  return undefined;
}

function extractReason(block: string): string | undefined {
  // Capture "Short Reason:" or "Reason:" trailing block
  const m = block.match(/(?:Short\s+Reason|Reason)\s*[:\-–]\s*([\s\S]+?)(?=\n\s*(?:🎯|MATCH\s+CARD|🏆|TOP\s+PICKS|━|$))/i);
  if (m) return m[1].trim();
  // Fallback: last non-field line(s)
  const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
  const tail = lines
    .filter((l) => !/^[⚽📊📈👕📉🧠⚠⭐💰✅🎯]/.test(l) && !/^(Match|Odds Rating|Market|Lineup|Odds Movement|Bookmaker|Trap Level|Score|Stake|Decision)\s*:/i.test(l))
    .slice(-2)
    .join(" ");
  return tail || undefined;
}

export function parseScan(text: string): ParsedScan {
  const cards: MatchCard[] = [];
  const topPicks: TopPick[] = [];

  // Split by MATCH CARD markers.
  // A card starts at "🎯" or "MATCH CARD" header until next card / TOP PICKS / end.
  const cardRegex = /(?:🎯[^\n]*|MATCH\s+CARD[^\n]*)\n([\s\S]*?)(?=(?:🎯[^\n]*|MATCH\s+CARD[^\n]*|🏆[^\n]*|TOP\s+PICKS|━{3,}\s*\n\s*🏆|$))/gi;
  let match: RegExpExecArray | null;
  while ((match = cardRegex.exec(text)) !== null) {
    const block = match[1];
    if (!block.trim()) continue;
    const card: MatchCard = {
      match: field(block, ["Match"]) ?? "Unknown match",
      oddsRating: field(block, ["Odds Rating"]),
      market: field(block, ["Market"]),
      lineup: field(block, ["Lineup"]),
      oddsMovement: field(block, ["Odds Movement"]),
      bookmaker: field(block, ["Bookmaker"]),
      trapLevel: field(block, ["Trap Level", "Trap"]),
      score: field(block, ["Score"]),
      stake: field(block, ["Stake"]),
      decision: field(block, ["Decision"]),
      reason: extractReason(block),
      raw: block.trim(),
    };
    cards.push(card);
  }

  // TOP PICKS section
  const topBlockMatch = text.match(/(?:🏆[^\n]*|TOP\s+PICKS)[\s\S]*?(?=━{3,}|CORE RULES|$)/i);
  if (topBlockMatch) {
    const lines = topBlockMatch[0].split("\n");
    for (const line of lines) {
      // Patterns: "🥇 #1 — Foo vs Bar (1.5U)" or "#1 - Foo vs Bar (1U)"
      const m = line.match(/(?:🥇|🥈|🥉|#\s*(\d+))\s*(?:#\s*(\d+))?\s*[—\-–:]\s*(.+?)(?:\(([^)]+)\))?\s*$/);
      if (m && (m[1] || m[2] || /🥇|🥈|🥉/.test(line))) {
        let rank = parseInt(m[1] || m[2] || "0", 10);
        if (!rank) {
          if (line.includes("🥇")) rank = 1;
          else if (line.includes("🥈")) rank = 2;
          else if (line.includes("🥉")) rank = 3;
        }
        if (rank) {
          topPicks.push({
            rank,
            match: m[3].trim().replace(/[—\-–:]\s*$/, "").trim(),
            stake: m[4]?.trim(),
          });
        }
      }
    }
  }

  // Banker = card whose decision contains BANKER or whose top pick #1 is also flagged
  const banker = cards.find((c) => /BANKER/i.test(c.decision ?? "") || /BANKER/i.test(c.raw));

  return { cards, topPicks, banker };
}

export function decisionKind(decision?: string): "bet" | "no_bet" | "banker" | "unknown" {
  if (!decision) return "unknown";
  if (/BANKER/i.test(decision)) return "banker";
  if (/NO\s*BET/i.test(decision)) return "no_bet";
  if (/\bBET\b/i.test(decision)) return "bet";
  return "unknown";
}

export function trapKind(level?: string): "low" | "medium" | "high" | "unknown" {
  if (!level) return "unknown";
  if (/HIGH/i.test(level)) return "high";
  if (/MEDIUM/i.test(level)) return "medium";
  if (/LOW/i.test(level)) return "low";
  return "unknown";
}
