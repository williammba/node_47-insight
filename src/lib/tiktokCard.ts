/**
 * Validation des affiches "match card" TikTok 9:16 produites par NODE_47
 * d'après la réf. interne `prompt_match_card_tiktok`.
 *
 * Règle métier : après CHAQUE analyse de match — sauf décision PASS / NO BET / TRAP —
 * une affiche TikTok doit être générée. Elle doit être épurée :
 *   - Format 9:16 (1080x1920)
 *   - Fond sombre (#0a0f1a) + 1 seule couleur d'accent selon le signal
 *   - Match, marché, cote, mise présents
 *   - Maximum 2 raisons, chacune ≤ 8 mots
 *   - Aucune ligne > 15 mots
 *   - Pas de jargon trader (xG, sharp money, AH différentiel, steam, reverse line…)
 */

export type Decision = "BET" | "NO_BET" | "TRAP" | "PASS" | "UNKNOWN";

const ACCENTS_BY_SIGNAL: Record<string, string> = {
  PROPRE: "#00ff9d",
  MOYEN: "#f59e0b",
  FAIBLE: "#f97316",
};

const FORBIDDEN_JARGON =
  /\b(xG|xGA|sharp\s*money|AH\s*diff[ée]rentiel|steam\s*move|reverse\s*line|line\s*freeze|public\s*move|prob(abilit[ée])?\s*implicite)\b/i;

const LIGHT_BG =
  /(background|fond)\s*[:#]\s*#?(fff|ffffff|f[0-9a-f]{2}f[0-9a-f]{2}f[0-9a-f]{2}|white)/i;

export type CardIssue = { code: string; message: string };

export function detectDecision(report: string): Decision {
  if (/(^|\n)\s*(❌\s*)?TRAP\b/i.test(report)) return "TRAP";
  if (/(^|\n)\s*(⚠️?\s*)?NO\s*BET\b/i.test(report)) return "NO_BET";
  if (/(^|\n)\s*(✅\s*)?BET\b/i.test(report)) return "BET";
  if (/\bPASS\b/.test(report)) return "PASS";
  return "UNKNOWN";
}

/** Doit-on attendre une carte TikTok pour ce rapport ? */
export function shouldHaveCard(decision: Decision): boolean {
  return decision === "BET";
}

/**
 * Valide la carte. Retourne la liste des problèmes ; vide => carte conforme.
 */
export function validateTikTokCard(card: string): CardIssue[] {
  const issues: CardIssue[] = [];
  const push = (code: string, message: string) =>
    issues.push({ code, message });

  // 1. Format 9:16
  if (!/9\s*:\s*16|1080\s*[x×]\s*1920/i.test(card)) {
    push("FORMAT", "Format 9:16 (1080x1920) non déclaré.");
  }

  // 2. Fond sombre / pas de fond clair
  if (LIGHT_BG.test(card)) {
    push("LIGHT_BG", "Fond clair détecté — l'affiche doit être sombre.");
  }
  if (!/#0a0f1a/i.test(card)) {
    push("DARK_BG", "Fond sombre #0a0f1a non déclaré.");
  }

  // 3. Une seule couleur d'accent selon signal
  const signalMatch = card.match(/\b(PROPRE|MOYEN|FAIBLE)\b/);
  if (!signalMatch) {
    push("SIGNAL", "Signal (PROPRE / MOYEN / FAIBLE) absent.");
  } else {
    const expected = ACCENTS_BY_SIGNAL[signalMatch[1]];
    const accents = Array.from(
      card.matchAll(/#[0-9a-f]{6}/gi),
      (m) => m[0].toLowerCase(),
    ).filter((c) => c !== "#0a0f1a" && c !== "#ffffff" && c !== "#000000");
    const unique = Array.from(new Set(accents));
    if (unique.length > 1) {
      push(
        "MULTI_ACCENT",
        `Une seule couleur d'accent autorisée, trouvé : ${unique.join(", ")}.`,
      );
    }
    if (expected && !unique.includes(expected.toLowerCase())) {
      push(
        "WRONG_ACCENT",
        `Accent attendu ${expected} pour signal ${signalMatch[1]}.`,
      );
    }
  }

  // 4. Champs obligatoires
  if (!/\bcote\s*[:#]/i.test(card)) push("COTE", "Cote manquante.");
  if (!/\bmise\s*[:#]/i.test(card)) push("MISE", "Mise manquante.");
  if (!/⚔|\bvs\b/i.test(card)) push("MATCH", "Affiche du match (A ⚔ B) absente.");

  // 5. Raisons : max 2, ≤ 8 mots
  const reasons = Array.from(card.matchAll(/^\s*▶\s*(.+)$/gm), (m) =>
    m[1].trim(),
  );
  if (reasons.length === 0) push("REASONS_MISSING", "Aucune raison ▶ trouvée.");
  if (reasons.length > 2)
    push("REASONS_TOO_MANY", `Max 2 raisons, trouvé ${reasons.length}.`);
  reasons.forEach((r, i) => {
    const words = r.split(/\s+/).filter(Boolean).length;
    if (words > 8)
      push("REASON_TOO_LONG", `Raison ${i + 1} : ${words} mots (>8).`);
  });

  // 6. Aucune ligne > 15 mots
  card.split(/\n/).forEach((line, i) => {
    const words = line.trim().split(/\s+/).filter(Boolean).length;
    if (words > 15)
      push("LINE_TOO_LONG", `Ligne ${i + 1} : ${words} mots (>15).`);
  });

  // 7. Pas de jargon
  const jargon = card.match(FORBIDDEN_JARGON);
  if (jargon) push("JARGON", `Jargon interdit détecté : "${jargon[0]}".`);

  // 8. Disclaimer
  if (!/responsable|informatif/i.test(card)) {
    push("DISCLAIMER", "Disclaimer absent.");
  }

  return issues;
}

/**
 * Vérifie un rapport complet : si la décision impose une carte, en valide la
 * conformité ; si la décision est PASS/NO_BET/TRAP, vérifie qu'aucune carte
 * n'a été (incorrectement) générée.
 */
export function auditReport(report: string, card: string | null): CardIssue[] {
  const decision = detectDecision(report);
  const must = shouldHaveCard(decision);

  if (must && !card) {
    return [{ code: "CARD_MISSING", message: `Carte attendue pour ${decision}.` }];
  }
  if (!must && card) {
    return [
      {
        code: "CARD_FORBIDDEN",
        message: `Aucune carte ne doit être générée pour ${decision}.`,
      },
    ];
  }
  return card ? validateTikTokCard(card) : [];
}
