/**
 * Daily catalog verification.
 *
 * Checks every registry entry marked `verified` against its live tags page on
 * the official Ollama library (https://ollama.com/library/<model>/tags) and
 * compares context window, listed size, image input and display digest.
 *
 * Outcomes per entry:
 * - PASS: everything matches.
 * - Fingerprint updated: ONLY the short display digest changed. The new digest
 *   is accepted, recorded in lib/catalog-digests.json, and reported as a
 *   GitHub warning. The digest is treated as informational for this check.
 * - FAIL: context window, listed size or image input changed, or the tag page
 *   couldn't be read. Each failure is reported as a GitHub error naming the
 *   model and what to edit. A digest change alongside is reported, not accepted.
 *
 * Only when NO entry fails does it rewrite lib/catalog-verification.json with
 * the current time and lib/catalog-digests.json with any accepted
 * fingerprints. Both are written together (temp files, then rename). If any
 * entry fails, neither file is touched (so the "Catalog verified" badge keeps
 * the last honest date) and the script exits with code 1 so the scheduled
 * GitHub Action fails and notifies the owner.
 *
 * There is deliberately no fallback to the regression fixture here.
 *
 * Usage:
 *   npm run verify-catalog                # check and update on success
 *   npm run verify-catalog -- --dry-run   # check only, never write
 */

import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  CatalogDigests,
  EntryResult,
  checkEntry,
  digestsToSave,
  unreachableResult,
  writeFilesTogether,
} from "../lib/catalog-check";
import { CURATED_MODEL_DEFINITIONS, fetchLiveOllamaTagObservation } from "../lib/sources/ollama";
import { RawOllamaObservation } from "../lib/types";

const VERIFICATION_PATH = join(__dirname, "..", "lib", "catalog-verification.json");
const DIGESTS_PATH = join(__dirname, "..", "lib", "catalog-digests.json");
const ATTEMPTS = 3;
const TIMEOUT_MS = 15000;

async function fetchWithRetry(model: string, tag: string): Promise<RawOllamaObservation | null> {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const obs = await fetchLiveOllamaTagObservation(model, tag, TIMEOUT_MS);
    if (obs) return obs;
    if (attempt < ATTEMPTS) await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
  return null;
}

function readDigests(): CatalogDigests {
  if (!existsSync(DIGESTS_PATH)) return {};
  return JSON.parse(readFileSync(DIGESTS_PATH, "utf8")) as CatalogDigests;
}

/** Escapes text for a GitHub workflow command (::error / ::warning). */
function ghEscape(text: string): string {
  return text.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
}
function ghProperty(text: string): string {
  return ghEscape(text).replace(/:/g, "%3A").replace(/,/g, "%2C");
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const startedAt = new Date();
  const targets = CURATED_MODEL_DEFINITIONS.filter((m) => m.verificationStatus === "verified");
  const existingDigests = readDigests();

  console.log(`Verifying ${targets.length} catalog entries against https://ollama.com/library ...\n`);

  const results: EntryResult[] = [];
  for (const model of targets) {
    const [name, tag = "latest"] = model.ollamaTag.split(":");
    const obs = await fetchWithRetry(name, tag);
    const result = obs ? checkEntry(model, obs, existingDigests[model.ollamaTag]) : unreachableResult(model);
    results.push(result);

    if (result.status === "pass") {
      console.log(`PASS  ${result.tag}`);
    } else if (result.status === "fingerprint-changed") {
      const { from, to } = result.change;
      console.log(`PASS  ${result.tag} (fingerprint updated ${from} → ${to})`);
      console.log(
        `::warning title=${ghProperty(`Fingerprint changed: ${result.tag}`)}::${ghEscape(
          `${from} → ${to}. Size, context and image input still match, so the new digest ${
            dryRun ? "would be" : "is"
          } accepted and recorded in lib/catalog-digests.json (only if no other entry fails).`
        )}`
      );
    } else {
      console.log(`FAIL  ${result.tag}`);
      for (const p of result.problems) {
        console.log(`      - ${p.message}`);
        console.log(`        Fix: ${p.fix}`);
        console.log(
          `::error title=${ghProperty(`Catalog drift: ${result.tag}`)}::${ghEscape(`${p.message} | Fix: ${p.fix}`)}`
        );
      }
      if (result.digestChanged) {
        console.log(
          `      - Digest also changed (${result.digestChanged.from} → ${result.digestChanged.to}); not accepted while the entry fails. Set displayDigest to ${result.digestChanged.to} in both places when you fix the above.`
        );
      }
    }
  }

  const failures = results.filter((r): r is Extract<EntryResult, { status: "fail" }> => r.status === "fail");
  const changed = results.filter(
    (r): r is Extract<EntryResult, { status: "fingerprint-changed" }> => r.status === "fingerprint-changed"
  );

  const summary = [
    `## Catalog verification ${failures.length ? "failed" : "passed"}`,
    "",
    `Checked ${results.length} entries at ${startedAt.toISOString()} against the official Ollama library.`,
    "",
    ...(failures.length
      ? [
          `${failures.length} entr${failures.length === 1 ? "y" : "ies"} did not match. The "Catalog verified" date was **not** updated and no fingerprints were saved.`,
          "",
          ...failures.flatMap((f) => [
            `- \`${f.tag}\``,
            ...f.problems.flatMap((p) => [`  - ${p.message}`, `    - **Fix:** ${p.fix}`]),
            ...(f.digestChanged
              ? [`  - Digest also changed: ${f.digestChanged.from} → ${f.digestChanged.to} (set \`displayDigest\` when fixing)`]
              : []),
          ]),
          "",
          "Re-run this workflow after pushing the fix.",
        ]
      : [
          dryRun
            ? 'All entries match. Dry run: the "Catalog verified" date was not written.'
            : 'All entries match. The "Catalog verified" date was updated.',
        ]),
    ...(changed.length
      ? [
          "",
          failures.length
            ? "### Fingerprint changes seen (not saved because of the failures above)"
            : dryRun
              ? "### Fingerprint changes seen (dry run: not saved)"
              : "### Fingerprints updated automatically",
          "",
          "Only the short display digest changed; size, context and image input still match.",
          "",
          ...changed.map((c) => `- \`${c.tag}\`: ${c.change.from} → ${c.change.to}`),
        ]
      : []),
  ].join("\n");

  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + "\n");
  console.log("\n" + summary);

  if (failures.length) {
    process.exit(1);
  }

  if (dryRun) {
    console.log("\n--dry-run: not writing lib/catalog-verification.json or lib/catalog-digests.json");
    return;
  }

  const digests = digestsToSave(CURATED_MODEL_DEFINITIONS, existingDigests, results, startedAt.toISOString());
  const record = {
    lastVerifiedAt: startedAt.toISOString(),
    observationSource: "live-network",
    checkedTags: results.map((r) => r.tag),
  };
  writeFilesTogether([
    { path: VERIFICATION_PATH, content: JSON.stringify(record, null, 2) + "\n" },
    { path: DIGESTS_PATH, content: JSON.stringify(digests ?? {}, null, 2) + "\n" },
  ]);
  console.log(`\nWrote ${VERIFICATION_PATH}`);
  console.log(`Wrote ${DIGESTS_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
