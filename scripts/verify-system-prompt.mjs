#!/usr/bin/env node
/**
 * Build-time integrity check for the locked system prompt.
 *
 * Reads `src/lib/system-prompt.ts`, extracts the SYSTEM_PROMPT template
 * literal and the EXPECTED_SYSTEM_PROMPT_SHA256 constant, computes the
 * actual SHA-256 of the prompt, and FAILS THE BUILD if they differ.
 *
 * Wired into `package.json` as `prebuild` and `predev` so any change to
 * the prompt either (a) is intentional and accompanied by an updated hash,
 * or (b) blocks the build with a clear error message.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const FILE = path.resolve(process.cwd(), "src/lib/system-prompt.ts");

function fail(msg) {
  console.error("\n\x1b[31m✖ SYSTEM PROMPT INTEGRITY CHECK FAILED\x1b[0m");
  console.error(msg);
  console.error("");
  process.exit(1);
}

if (!fs.existsSync(FILE)) {
  fail(`Locked prompt file not found at ${FILE}`);
}

const src = fs.readFileSync(FILE, "utf8");

const promptMatch = src.match(
  /export const SYSTEM_PROMPT = `([\s\S]*?)` as const;/,
);
if (!promptMatch) {
  fail(
    "Could not locate `export const SYSTEM_PROMPT = \\`...\\` as const;` in src/lib/system-prompt.ts.\n" +
      "Do NOT change the declaration shape — the verifier relies on it.",
  );
}
const prompt = promptMatch[1];

const hashMatch = src.match(
  /EXPECTED_SYSTEM_PROMPT_SHA256\s*=\s*"([0-9a-f]{64})"/,
);
if (!hashMatch) {
  fail(
    "Could not locate `EXPECTED_SYSTEM_PROMPT_SHA256 = \"<64-hex>\"` in src/lib/system-prompt.ts.",
  );
}
const expected = hashMatch[1];

const actual = crypto.createHash("sha256").update(prompt, "utf8").digest("hex");

if (actual !== expected) {
  fail(
    `The SYSTEM_PROMPT in src/lib/system-prompt.ts has been modified, but\n` +
      `EXPECTED_SYSTEM_PROMPT_SHA256 was not updated to match.\n\n` +
      `  Expected hash : ${expected}\n` +
      `  Actual hash   : ${actual}\n` +
      `  Prompt length : ${prompt.length} chars\n\n` +
      `If this change is INTENTIONAL, update EXPECTED_SYSTEM_PROMPT_SHA256\n` +
      `in src/lib/system-prompt.ts to:\n\n` +
      `  ${actual}\n\n` +
      `If this change is NOT intentional, revert your edits to SYSTEM_PROMPT.`,
  );
}

// Also enforce that scan.functions.ts uses the locked import (no inline copy).
const scanFile = path.resolve(process.cwd(), "src/lib/scan.functions.ts");
if (fs.existsSync(scanFile)) {
  const scanSrc = fs.readFileSync(scanFile, "utf8");
  if (/const\s+SYSTEM_PROMPT\s*=\s*`/.test(scanSrc)) {
    fail(
      "src/lib/scan.functions.ts contains its own inline SYSTEM_PROMPT.\n" +
        "The prompt must be imported from `@/lib/system-prompt` so the\n" +
        "integrity check can guarantee a single source of truth.",
    );
  }
  if (!/from\s+["']@\/lib\/system-prompt["']/.test(scanSrc)) {
    fail(
      "src/lib/scan.functions.ts must import SYSTEM_PROMPT from\n" +
        "`@/lib/system-prompt` (the locked, hash-verified source).",
    );
  }
}

console.log(
  `\x1b[32m✔\x1b[0m system prompt locked (sha256 ${actual.slice(0, 12)}…, ${prompt.length} chars)`,
);
