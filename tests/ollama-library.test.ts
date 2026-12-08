/**
 * Tests for the "All Ollama models" importer parsers, against trimmed copies
 * of real ollama.com pages in tests/fixtures.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  parseContext,
  parseLibraryListing,
  parseListingDate,
  parsePullCount,
  parseSizeGb,
  parseTagsPage,
  serializeSnapshot,
  toLibraryModel,
  type LibrarySnapshot,
} from "../lib/sources/ollama-library";
import { buildLibraryRows } from "../app/model-registry/library-rows";
import { VERIFIED_MODEL_REGISTRY } from "../lib/registry";
import libraryJson from "../lib/ollama-library.json";

const fixture = (name: string) => fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8");

test("small parsers", () => {
  assert.equal(parsePullCount("42.5M"), 42_500_000);
  assert.equal(parsePullCount("910K"), 910_000);
  assert.equal(parsePullCount("73"), 73);
  assert.equal(parseListingDate("Oct 9, 2026 3:09 PM UTC"), "2026-10-09T15:09:00.000Z");
  assert.equal(parseListingDate("Jun 2, 2026 12:05 AM UTC"), "2026-06-02T00:05:00.000Z");
  assert.equal(parseSizeGb("3.4GB"), 3.4);
  assert.equal(parseSizeGb("806MB"), 0.79);
  assert.equal(parseSizeGb("6.6GB - 9.5GB"), 6.6);
  assert.equal(parseSizeGb("High Usage"), null);
  assert.equal(parseContext("128K"), 131072);
  assert.equal(parseContext("1M"), 1048576);
});

test("parses the library listing", () => {
  const listing = parseLibraryListing(fixture("ollama-library-listing.html"));
  assert.equal(listing.length, 2);
  assert.deepEqual(listing[0], {
    name: "gemma3",
    description: "The current, most capable model that runs on a single GPU.",
    capabilities: ["vision"],
    sizes: ["270m", "1b", "4b"],
    pulls: "42.5M",
    pullCount: 42_500_000,
    updatedAt: "2026-10-09T15:09:00.000Z",
  });
  assert.equal(listing[1].name, "minimax-m3");
  assert.equal(listing[1].description, "A frontier agentic model & coder.");
  assert.deepEqual(listing[1].capabilities, ["tools", "thinking", "cloud"]);
  assert.deepEqual(listing[1].sizes, []);
});

test("parses a tags page and keeps one variant per listed size", () => {
  const [gemma3] = parseLibraryListing(fixture("ollama-library-listing.html"));
  const tags = parseTagsPage("gemma3", fixture("ollama-library-tags-gemma3.html"));
  assert.deepEqual(
    tags.map((t) => [t.tag, t.size, t.contextTokens, t.cloud]),
    [
      ["latest", "3.4GB", 131072, false],
      ["1b", "815MB", 32768, false],
      ["4b", "3.4GB", 131072, false],
      ["4b-it-q8_0", "5.0GB", 131072, false],
    ]
  );
  assert.deepEqual(tags[2].inputs, ["Text", "Image"]);

  const model = toLibraryModel(gemma3, tags);
  // 270m is on the listing but not in this trimmed page, so it is skipped;
  // quantization tags are never kept.
  assert.deepEqual(
    model.variants.map((v) => [v.tag, v.isDefault]),
    [
      ["1b", false],
      ["4b", true],
    ]
  );
});

test("cloud-only models keep their cloud tag with no download size", () => {
  const [, minimax] = parseLibraryListing(fixture("ollama-library-listing.html"));
  const tags = parseTagsPage("minimax-m3", fixture("ollama-library-tags-minimax-m3.html"));
  const model = toLibraryModel(minimax, tags);
  assert.equal(model.variants.length, 1);
  assert.deepEqual(model.variants[0], {
    tag: "cloud",
    size: null,
    sizeGb: null,
    contextTokens: 524288,
    inputs: ["Text", "Image"],
    cloud: true,
    isDefault: true,
  });
});

test("a broken page yields nothing rather than bad data", () => {
  assert.deepEqual(parseLibraryListing("<html><body>Something went wrong</body></html>"), []);
  assert.deepEqual(parseTagsPage("gemma3", "<html></html>"), []);
});

test("snapshot serializes to valid JSON, one model per line", () => {
  const listing = parseLibraryListing(fixture("ollama-library-listing.html"));
  const snap: LibrarySnapshot = {
    syncedAt: "2026-12-08T06:17:00.000Z",
    source: "https://ollama.com/library",
    models: [toLibraryModel(listing[0], parseTagsPage("gemma3", fixture("ollama-library-tags-gemma3.html")))],
  };
  const text = serializeSnapshot(snap);
  assert.deepEqual(JSON.parse(text), snap);
  assert.equal(text.split("\n").filter((l) => l.includes('"name"')).length, 1);
});

test("the committed library snapshot is sane and links verified picks", (t) => {
  const snap = libraryJson as LibrarySnapshot;
  if (snap.models.length === 0) {
    t.skip("no import yet: run `npm run sync-library` or the Verify model catalog workflow");
    return;
  }
  assert.ok(snap.models.length >= 100, `expected 100+ models, got ${snap.models.length}`);
  const names = new Set(snap.models.map((m) => m.name));
  assert.equal(names.size, snap.models.length, "model names are unique");
  for (const m of snap.models) assert.ok(m.variants.length > 0, `${m.name} has at least one variant`);

  const rows = buildLibraryRows(snap, VERIFIED_MODEL_REGISTRY);
  const linked = rows.filter((r) => r.verifiedId);
  assert.ok(linked.length > 0, "some library models link to a verified pick");
  for (const r of linked) {
    assert.ok(VERIFIED_MODEL_REGISTRY.some((m) => m.id === r.verifiedId));
  }
  // Cloud-only models never get a memory estimate, so the "Fits in" filter skips them.
  for (const r of rows.filter((r) => r.cloudOnly)) assert.equal(r.memGb, null);
});
