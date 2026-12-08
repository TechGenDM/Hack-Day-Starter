/**
 * Daily import of the full Ollama library ("All Ollama models" tier).
 *
 * Reads https://ollama.com/library once, then the tags page of each model one
 * at a time with a pause between requests, and writes lib/ollama-library.json.
 * This runs in the same daily GitHub Action as verify-catalog, but in its own
 * step: a failure here never touches the "Catalog verified" date.
 *
 * Safety rails, so a bad day never empties the page:
 *  - If the listing can't be read, or looks far smaller than last time, the
 *    file is left untouched and the script exits 1.
 *  - If a single tags page fails, that model keeps its previous sizes.
 *  - If more than 20% of tags pages fail, nothing is written and it exits 1.
 *
 * Usage:
 *   npm run sync-library              # fetch and write
 *   npm run sync-library -- --dry-run # fetch only, never write
 */

import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  LibraryModel,
  LibrarySnapshot,
  parseLibraryListing,
  parseTagsPage,
  serializeSnapshot,
  toLibraryModel,
} from "../lib/sources/ollama-library";

const OUTPUT_PATH = join(__dirname, "..", "lib", "ollama-library.json");
const BASE = "https://ollama.com";
const USER_AGENT = "HackDayStarter-LibrarySync/1.0 (+https://github.com/TechGenDM/Hack-Day-Starter)";
const TIMEOUT_MS = 15000;
const ATTEMPTS = 3;
/** Pause between requests, so a full run is a slow trickle rather than a burst. */
const PAUSE_MS = 750;
const MIN_MODELS = 100;
const MAX_FAILURE_RATE = 0.2;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchText(url: string): Promise<string | null> {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      const res = await fetch(url, { signal: controller.signal, headers: { "User-Agent": USER_AGENT } });
      clearTimeout(timer);
      if (res.ok) return await res.text();
      // 404 means the model is gone; retrying won't help.
      if (res.status === 404) return null;
      // Back off harder if we're being rate limited.
      if (res.status === 429) await sleep(30000);
    } catch {
      // network error or timeout: retry below
    }
    if (attempt < ATTEMPTS) await sleep(2000 * attempt);
  }
  return null;
}

function readPrevious(): LibrarySnapshot | null {
  if (!existsSync(OUTPUT_PATH)) return null;
  try {
    return JSON.parse(readFileSync(OUTPUT_PATH, "utf8")) as LibrarySnapshot;
  } catch {
    return null;
  }
}

function summarize(lines: string[]) {
  const text = lines.join("\n");
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + "\n");
  console.log("\n" + text);
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const startedAt = new Date();
  const previous = readPrevious();
  const previousByName = new Map((previous?.models ?? []).map((m) => [m.name, m]));

  console.log(`Reading ${BASE}/library ...`);
  const listingHtml = await fetchText(`${BASE}/library`);
  const listings = listingHtml ? parseLibraryListing(listingHtml) : [];
  const floor = Math.max(MIN_MODELS, Math.floor((previous?.models.length ?? 0) * 0.7));
  if (listings.length < floor) {
    summarize([
      "## Ollama library sync failed",
      "",
      `Read ${listings.length} models from the library listing, expected at least ${floor}.`,
      "The page may be down or its layout may have changed. lib/ollama-library.json was **not** changed.",
    ]);
    process.exit(1);
  }
  console.log(`Found ${listings.length} models. Reading tags pages, one every ${PAUSE_MS} ms ...\n`);

  const models: LibraryModel[] = [];
  const failed: string[] = [];
  const kept: string[] = [];
  for (const listing of listings) {
    await sleep(PAUSE_MS);
    const html = await fetchText(`${BASE}/library/${encodeURIComponent(listing.name)}/tags`);
    const tags = html ? parseTagsPage(listing.name, html) : [];
    const model = tags.length ? toLibraryModel(listing, tags) : null;
    if (model && model.variants.length) {
      models.push(model);
      continue;
    }
    failed.push(listing.name);
    const prev = previousByName.get(listing.name);
    if (prev) {
      // Fresh listing details, last known sizes.
      models.push({ ...toLibraryModel(listing, []), variants: prev.variants });
      kept.push(listing.name);
    }
    console.log(`  could not read tags for ${listing.name}${prev ? " (kept previous sizes)" : ""}`);
  }

  const failureRate = failed.length / listings.length;
  const added = models.filter((m) => !previousByName.has(m.name)).map((m) => m.name);
  const listed = new Set(listings.map((l) => l.name));
  const removed = [...previousByName.keys()].filter((n) => !listed.has(n));

  if (failureRate > MAX_FAILURE_RATE) {
    summarize([
      "## Ollama library sync failed",
      "",
      `${failed.length} of ${listings.length} tags pages could not be read. lib/ollama-library.json was **not** changed.`,
    ]);
    process.exit(1);
  }

  summarize([
    "## Ollama library sync passed",
    "",
    `Synced ${models.length} models (${models.reduce((n, m) => n + m.variants.length, 0)} size variants) at ${startedAt.toISOString()}.`,
    added.length ? `- New: ${added.map((n) => `\`${n}\``).join(", ")}` : "- New: none",
    removed.length ? `- No longer listed: ${removed.map((n) => `\`${n}\``).join(", ")}` : "- No longer listed: none",
    failed.length
      ? `- Could not read ${failed.length} tags page(s)${kept.length ? `, kept previous sizes for ${kept.length}` : ""}: ${failed.join(", ")}`
      : "- Every tags page read cleanly.",
  ]);

  if (dryRun) {
    console.log("\n--dry-run: not writing lib/ollama-library.json");
    return;
  }
  const snapshot: LibrarySnapshot = {
    syncedAt: startedAt.toISOString(),
    source: "https://ollama.com/library",
    models,
  };
  writeFileSync(OUTPUT_PATH, serializeSnapshot(snapshot));
  console.log(`\nWrote ${OUTPUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
