/**
 * Tests pour `src/lib/tiktokCard.ts` — exécutables via `node --test`
 * (pas de dépendance vitest/jest requise).
 *
 * Lancer :
 *   node --test --experimental-strip-types scripts/tiktok-card.test.mjs
 *   ou : npm test
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  auditReport,
  detectDecision,
  shouldHaveCard,
  validateTikTokCard,
} from "../src/lib/tiktokCard.ts";

const VALID_CARD = `
Format : 9:16 (1080x1920)
Background : #0a0f1a
Accent : #00ff9d

@NODE_47
CHAMPIONS LEAGUE
29 AVR · 21:00
═══════════════════════
PSG ⚔ BAYERN
═══════════════════════
🎯 ANALYSE
Marché : UNDER 2.5
Cote : 1.72
Mise : 1.5 U
═══════════════════════
Signal : 🟢 PROPRE
▶ Défenses solides récentes
▶ Cote stable malgré actu
═══════════════════════
⚠️ Si cote < 1.65 ne pas jouer
Contenu informatif uniquement. Pariez de manière responsable.
`.trim();

const REPORT_BET = `
✅ BET
Marché : UNDER 2.5
`.trim();

const REPORT_PASS = `
⚠️ NO BET
Données insuffisantes → PASS
`.trim();

test("detectDecision repère BET / NO BET / TRAP", () => {
  assert.equal(detectDecision(REPORT_BET), "BET");
  assert.equal(detectDecision(REPORT_PASS), "NO_BET");
  assert.equal(detectDecision("❌ TRAP détecté"), "TRAP");
});

test("shouldHaveCard : carte requise uniquement pour BET", () => {
  assert.equal(shouldHaveCard("BET"), true);
  assert.equal(shouldHaveCard("NO_BET"), false);
  assert.equal(shouldHaveCard("TRAP"), false);
  assert.equal(shouldHaveCard("PASS"), false);
});

test("validateTikTokCard : carte conforme = aucune erreur", () => {
  const issues = validateTikTokCard(VALID_CARD);
  assert.deepEqual(issues, [], `issues inattendues : ${JSON.stringify(issues, null, 2)}`);
});

test("auditReport : BET sans carte → CARD_MISSING", () => {
  const issues = auditReport(REPORT_BET, null);
  assert.equal(issues.length, 1);
  assert.equal(issues[0].code, "CARD_MISSING");
});

test("auditReport : BET + carte conforme → OK", () => {
  assert.deepEqual(auditReport(REPORT_BET, VALID_CARD), []);
});

test("auditReport : PASS / NO BET avec carte → CARD_FORBIDDEN", () => {
  const issues = auditReport(REPORT_PASS, VALID_CARD);
  assert.equal(issues[0].code, "CARD_FORBIDDEN");
});

test("validateTikTokCard repère format / fond clair", () => {
  const bad = VALID_CARD.replace("9:16 (1080x1920)", "carré").replace(
    "#0a0f1a",
    "#ffffff",
  );
  const codes = validateTikTokCard(bad).map((i) => i.code);
  assert.ok(codes.includes("FORMAT"));
  assert.ok(codes.includes("LIGHT_BG"));
  assert.ok(codes.includes("DARK_BG"));
});

test("validateTikTokCard refuse > 2 raisons et raisons trop longues", () => {
  const bad = VALID_CARD.replace(
    "▶ Cote stable malgré actu",
    [
      "▶ Cote stable malgré actu",
      "▶ Une troisième raison interdite",
      "▶ Et une raison vraiment beaucoup trop longue pour tenir",
    ].join("\n"),
  );
  const codes = validateTikTokCard(bad).map((i) => i.code);
  assert.ok(codes.includes("REASONS_TOO_MANY"));
  assert.ok(codes.includes("REASON_TOO_LONG"));
});

test("validateTikTokCard refuse plusieurs accents", () => {
  const bad = VALID_CARD.replace("Accent : #00ff9d", "Accent : #00ff9d et #ff00aa");
  const codes = validateTikTokCard(bad).map((i) => i.code);
  assert.ok(codes.includes("MULTI_ACCENT"));
});

test("validateTikTokCard refuse jargon trader", () => {
  const bad = VALID_CARD.replace(
    "▶ Cote stable malgré actu",
    "▶ Sharp money massif détecté",
  );
  const codes = validateTikTokCard(bad).map((i) => i.code);
  assert.ok(codes.includes("JARGON"));
});

test("validateTikTokCard refuse ligne > 15 mots", () => {
  const longLine = Array(20).fill("mot").join(" ");
  const bad = `${VALID_CARD}\n${longLine}`;
  const codes = validateTikTokCard(bad).map((i) => i.code);
  assert.ok(codes.includes("LINE_TOO_LONG"));
});
