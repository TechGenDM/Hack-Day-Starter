/**
 * Pure logic behind the daily catalog check (scripts/verify-catalog.ts).
 *
 * Policy: the short display digest is treated as informational. When ONLY the
 * digest of a verified entry changes, the change is accepted and recorded in
 * lib/catalog-digests.json (and surfaced as a warning by the script). Any change
 * users rely on (context window, listed size, image input) or a tag that can't
 * be read fails the check. A digest change that comes with such a change is
 * reported but never accepted, so it can't hide the real failure.
 */

import { renameSync, rmSync, writeFileSync } from "node:fs";
import { detectFieldDiscrepancies } from "./sources/ollama";
import { ModelEntry, RawOllamaObservation } from "./types";

export type ProblemField = "context" | "size" | "vision" | "unreachable";

export interface CatalogProblem {
  field: ProblemField;
  message: string;
  /** What to edit, naming the model and the exact fields. */
  fix: string;
}

export interface DigestChange {
  from: string;
  to: string;
}

/** One fingerprint the daily job accepted on its own. */
export interface AcceptedDigest {
  /** The digest now expected for this tag. */
  displayDigest: string;
  /** The digest that was expected just before this acceptance. */
  previousDigest: string;
  /**
   * The digest in lib/sources/ollama.ts when this was accepted. If someone
   * later edits the source digest by hand, this entry no longer applies and is
   * dropped on the next successful run: hand edits always win.
   */
  sourceDigest: string | null;
  acceptedAt: string;
}

export type CatalogDigests = Record<string, AcceptedDigest>;

export type EntryResult =
  | { tag: string; status: "pass" }
  | { tag: string; status: "fingerprint-changed"; change: DigestChange }
  | { tag: string; status: "fail"; problems: CatalogProblem[]; digestChanged: DigestChange | null };

const SOURCE_FILE = "lib/sources/ollama.ts";

/** The accepted entry for a model, if it still applies to the current source. */
export function activeAcceptedDigest(
  model: ModelEntry,
  accepted: AcceptedDigest | undefined
): AcceptedDigest | undefined {
  return accepted && accepted.sourceDigest === model.displayDigest ? accepted : undefined;
}

/** The digest the check expects for a model: an accepted one, else the source. */
export function expectedDigest(model: ModelEntry, accepted: AcceptedDigest | undefined): string | null {
  return activeAcceptedDigest(model, accepted)?.displayDigest ?? model.displayDigest;
}

function fixFor(field: Exclude<ProblemField, "unreachable">, model: ModelEntry, obs: RawOllamaObservation): string {
  const tag = model.ollamaTag;
  switch (field) {
    case "context":
      return `Set contextTokens for ${tag} to ${obs.contextTokens} (${obs.displayContext}) in CURATED_MODEL_DEFINITIONS and REGRESSION_SOURCE_SNAPSHOT in ${SOURCE_FILE}.`;
    case "size":
      return `Set sourceDisplaySize to "${obs.sourceDisplaySize}" and normalizedApproxSizeGb to ${obs.normalizedApproxSizeGb} for ${tag} in CURATED_MODEL_DEFINITIONS and REGRESSION_SOURCE_SNAPSHOT in ${SOURCE_FILE}, then recheck estimatedSystemMemoryComfort.`;
    case "vision":
      return `Set capabilities.vision to ${obs.inputs.includes("Image")} and capabilityBadges to [${obs.inputs.map((i) => `"${i}"`).join(", ")}] for ${tag} in CURATED_MODEL_DEFINITIONS, and inputs/capabilityBadges in REGRESSION_SOURCE_SNAPSHOT, in ${SOURCE_FILE}.`;
  }
}

/** Compares one verified entry with its live observation. */
export function checkEntry(
  model: ModelEntry,
  obs: RawOllamaObservation,
  accepted?: AcceptedDigest
): EntryResult {
  const tag = model.ollamaTag;
  const expected = expectedDigest(model, accepted);

  const problems: CatalogProblem[] = [];
  for (const d of detectFieldDiscrepancies(model, obs)) {
    if (d.field === "digest") continue; // compared below against the expected digest
    problems.push({ field: d.field, message: d.message, fix: fixFor(d.field, model, obs) });
  }

  const digestChanged: DigestChange | null =
    expected && obs.displayDigest && expected !== obs.displayDigest
      ? { from: expected, to: obs.displayDigest }
      : null;

  if (problems.length) return { tag, status: "fail", problems, digestChanged };
  if (digestChanged) return { tag, status: "fingerprint-changed", change: digestChanged };
  return { tag, status: "pass" };
}

/** Result for an entry whose tags page couldn't be fetched or parsed. */
export function unreachableResult(model: ModelEntry): EntryResult {
  const [name, tag = "latest"] = model.ollamaTag.split(":");
  const url = `https://ollama.com/library/${name}/tags`;
  return {
    tag: model.ollamaTag,
    status: "fail",
    digestChanged: null,
    problems: [
      {
        field: "unreachable",
        message: `Could not read tag "${tag}" from ${url} (missing, renamed, unreachable, or page layout changed)`,
        fix: `Open ${url}. If ${model.ollamaTag} was renamed or removed, update ollamaTag or set verificationStatus away from "verified" in ${SOURCE_FILE}; if the page loads fine, re-run the workflow (or check the parser in parseOllamaTagsHtml).`,
      },
    ],
  };
}

/**
 * The digests file to save after a run, or null when nothing may be saved
 * because at least one entry failed. Keeps earlier acceptances that still apply,
 * drops stale ones (source edited by hand, or tag no longer verified), and adds
 * this run's fingerprint changes.
 */
export function digestsToSave(
  models: ModelEntry[],
  existing: CatalogDigests,
  results: EntryResult[],
  acceptedAt: string
): CatalogDigests | null {
  if (results.some((r) => r.status === "fail")) return null;

  const byTag = new Map(models.map((m) => [m.ollamaTag, m]));
  const next: CatalogDigests = {};

  for (const [tag, entry] of Object.entries(existing)) {
    const model = byTag.get(tag);
    if (model && activeAcceptedDigest(model, entry) && entry.displayDigest !== model.displayDigest) {
      next[tag] = entry;
    }
  }

  for (const r of results) {
    if (r.status !== "fingerprint-changed") continue;
    const model = byTag.get(r.tag);
    if (!model) continue;
    next[r.tag] = {
      displayDigest: r.change.to,
      previousDigest: r.change.from,
      sourceDigest: model.displayDigest,
      acceptedAt,
    };
  }

  return Object.fromEntries(Object.entries(next).sort(([a], [b]) => a.localeCompare(b)));
}

/**
 * Writes several files so that either all are replaced or none are: every
 * payload goes to `<path>.tmp` first, and only once all temp writes succeed is
 * each renamed into place. If a temp write fails, all temp files are removed
 * and the error is rethrown with the originals untouched.
 */
export function writeFilesTogether(entries: { path: string; content: string }[]): void {
  const temps = entries.map((e) => `${e.path}.tmp`);
  try {
    entries.forEach((e, i) => writeFileSync(temps[i], e.content));
  } catch (err) {
    temps.forEach((t) => rmSync(t, { force: true }));
    throw err;
  }
  entries.forEach((e, i) => renameSync(temps[i], e.path));
}
