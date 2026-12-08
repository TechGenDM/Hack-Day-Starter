/**
 * Daily catalog verification.
 *
 * Checks every registry entry marked `verified` against its live tags page on
 * the official Ollama library (https://ollama.com/library/<model>/tags) and
 * compares context window, listed size, image input and display digest.
 *
 * Only when EVERY entry is reachable and matches does it rewrite
 * lib/catalog-verification.json with the current time. If any page can't be
 * fetched or parsed, or any entry differs, the file is left untouched (so the
 * "Catalog verified" badge keeps the last honest date) and the script exits
 * with code 1 so the scheduled GitHub Action fails and notifies the owner.
 *
 * There is deliberately no fallback to the regression fixture here.
 *
 * Usage:
 *   npm run verify-catalog            # check and update on success
 *   npm run verify-catalog -- --dry-run   # check only, never write
 */

import { appendFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CURATED_MODEL_DEFINITIONS } from "../lib/sources/ollama";
import {
  detectSourceDiscrepancies,
  fetchLiveOllamaTagObservation,
} from "../lib/sources/ollama";
import { RawOllamaObservation } from "../lib/types";

const OUTPUT_PATH = join(__dirname, "..", "lib", "catalog-verification.json");
const ATTEMPTS = 3;
const TIMEOUT_MS = 15000;

type Result =
  | { tag: string; ok: true }
  | { tag: string; ok: false; problems: string[] };

async function fetchWithRetry(model: string, tag: string): Promise<RawOllamaObservation | null> {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const obs = await fetchLiveOllamaTagObservation(model, tag, TIMEOUT_MS);
    if (obs) return obs;
    if (attempt < ATTEMPTS) await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
  return null;
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const startedAt = new Date();
  const targets = CURATED_MODEL_DEFINITIONS.filter((m) => m.verificationStatus === "verified");

  console.log(`Verifying ${targets.length} catalog entries against https://ollama.com/library ...\n`);

  const results: Result[] = [];
  for (const model of targets) {
    const [name, tag = "latest"] = model.ollamaTag.split(":");
    const obs = await fetchWithRetry(name, tag);
    if (!obs) {
      results.push({
        tag: model.ollamaTag,
        ok: false,
        problems: [
          `Could not read tag "${tag}" from https://ollama.com/library/${name}/tags (missing, renamed, unreachable, or page layout changed)`,
        ],
      });
    } else {
      const problems = detectSourceDiscrepancies(model, obs);
      results.push(problems.length ? { tag: model.ollamaTag, ok: false, problems } : { tag: model.ollamaTag, ok: true });
    }
    const last = results[results.length - 1];
    console.log(`${last.ok ? "PASS" : "FAIL"}  ${model.ollamaTag}`);
    if (!last.ok) last.problems.forEach((p) => console.log(`      - ${p}`));
  }

  const failures = results.filter((r): r is Extract<Result, { ok: false }> => !r.ok);
  const summary = [
    `## Catalog verification ${failures.length ? "failed" : "passed"}`,
    "",
    `Checked ${results.length} entries at ${startedAt.toISOString()} against the official Ollama library.`,
    "",
    ...(failures.length
      ? [
          `${failures.length} entr${failures.length === 1 ? "y" : "ies"} did not match. The "Catalog verified" date was **not** updated.`,
          "",
          ...failures.flatMap((f) => [`- \`${f.tag}\``, ...f.problems.map((p) => `  - ${p}`)]),
          "",
          "Update the entries in `lib/sources/ollama.ts`, then re-run this workflow.",
        ]
      : ["All entries match. The \"Catalog verified\" date was updated."]),
  ].join("\n");

  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + "\n");
  console.log("\n" + summary);

  if (failures.length) {
    process.exit(1);
  }

  if (dryRun) {
    console.log("\n--dry-run: not writing lib/catalog-verification.json");
    return;
  }

  const record = {
    lastVerifiedAt: startedAt.toISOString(),
    observationSource: "live-network",
    checkedTags: results.map((r) => r.tag),
  };
  writeFileSync(OUTPUT_PATH, JSON.stringify(record, null, 2) + "\n");
  console.log(`\nWrote ${OUTPUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
