/**
 * Daily catalog check: fingerprint-only drift is accepted, anything users rely
 * on (context, size, image input, tag availability) still fails, and a digest
 * change never masks a metadata failure.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  AcceptedDigest,
  EntryResult,
  checkEntry,
  digestsToSave,
  unreachableResult,
  writeFilesTogether,
} from "../lib/catalog-check";
import {
  CURATED_MODEL_DEFINITIONS,
  REGRESSION_SOURCE_SNAPSHOT,
  detectSourceDiscrepancies,
} from "../lib/sources/ollama";
import { RawOllamaObservation } from "../lib/types";

const model = CURATED_MODEL_DEFINITIONS.find((m) => m.ollamaTag === "qwen3.8:27b")!;
const baseObs: RawOllamaObservation = REGRESSION_SOURCE_SNAPSHOT["qwen3.8:27b"];
const NEW_DIGEST = "aaaaaaaaaaaa";

function obs(overrides: Partial<RawOllamaObservation>): RawOllamaObservation {
  return { ...baseObs, ...overrides };
}
const contextChange = { contextTokens: 131072, displayContext: "128K" };
const sizeChange = { sourceDisplaySize: "30GB", normalizedApproxSizeGb: 30 };
const visionChange = { inputs: ["Text"], capabilityBadges: ["Text"] };

function assertFail(r: EntryResult): asserts r is Extract<EntryResult, { status: "fail" }> {
  assert.equal(r.status, "fail", `expected fail, got ${r.status}`);
}

test("fixture and source agree: unchanged observation passes", () => {
  assert.deepEqual(checkEntry(model, baseObs), { tag: "qwen3.8:27b", status: "pass" });
});

test("digest-only change is a fingerprint change with correct from/to", () => {
  const r = checkEntry(model, obs({ displayDigest: NEW_DIGEST }));
  assert.equal(r.status, "fingerprint-changed");
  if (r.status === "fingerprint-changed") {
    assert.deepEqual(r.change, { from: model.displayDigest, to: NEW_DIGEST });
  }
});

test("an accepted digest matching the observation passes", () => {
  const accepted: AcceptedDigest = {
    displayDigest: NEW_DIGEST,
    previousDigest: model.displayDigest!,
    sourceDigest: model.displayDigest,
    acceptedAt: "2026-12-21T06:17:00.000Z",
  };
  assert.equal(checkEntry(model, obs({ displayDigest: NEW_DIGEST }), accepted).status, "pass");
});

test("an accepted digest from before a hand edit of the source no longer applies", () => {
  const stale: AcceptedDigest = {
    displayDigest: NEW_DIGEST,
    previousDigest: "000000000000",
    sourceDigest: "000000000000", // source has since been edited by hand
    acceptedAt: "2026-12-01T00:00:00.000Z",
  };
  // The hand-edited source digest is expected again, so the observed source digest passes.
  assert.equal(checkEntry(model, baseObs, stale).status, "pass");
});

test("context change alone fails with a fix naming the tag and contextTokens", () => {
  const r = checkEntry(model, obs(contextChange));
  assertFail(r);
  assert.equal(r.problems.length, 1);
  assert.equal(r.problems[0].field, "context");
  assert.match(r.problems[0].fix, /qwen3\.8:27b/);
  assert.match(r.problems[0].fix, /contextTokens/);
  assert.match(r.problems[0].fix, /131072 \(128K\)/);
  assert.equal(r.digestChanged, null);
});

test("size change beyond 10% alone fails as size", () => {
  const r = checkEntry(model, obs(sizeChange));
  assertFail(r);
  assert.deepEqual(r.problems.map((p) => p.field), ["size"]);
  assert.match(r.problems[0].fix, /normalizedApproxSizeGb to 30/);
});

test("size change within 10% still passes", () => {
  assert.equal(checkEntry(model, obs({ sourceDisplaySize: "19GB", normalizedApproxSizeGb: 19 })).status, "pass");
});

test("vision flip alone fails as vision", () => {
  const r = checkEntry(model, obs(visionChange));
  assertFail(r);
  assert.deepEqual(r.problems.map((p) => p.field), ["vision"]);
  assert.match(r.problems[0].fix, /capabilities\.vision to false/);
});

for (const [name, change, fields] of [
  ["context", contextChange, ["context"]],
  ["size", sizeChange, ["size"]],
  ["vision", visionChange, ["vision"]],
  ["context + size + vision", { ...contextChange, ...sizeChange, ...visionChange }, ["context", "size", "vision"]],
] as const) {
  test(`digest change alongside ${name} change fails, reports the digest, and does not accept it`, () => {
    const r = checkEntry(model, obs({ ...change, displayDigest: NEW_DIGEST }));
    assertFail(r);
    assert.deepEqual(r.problems.map((p) => p.field), fields);
    assert.deepEqual(r.digestChanged, { from: model.displayDigest, to: NEW_DIGEST });

    // Nothing is saved from a run that contains this failure.
    assert.equal(digestsToSave(CURATED_MODEL_DEFINITIONS, {}, [r], "2026-12-21T00:00:00.000Z"), null);
  });
}

test("unreachable tag fails with a fix pointing at the tags page", () => {
  const r = unreachableResult(model);
  assertFail(r);
  assert.equal(r.problems[0].field, "unreachable");
  assert.match(r.problems[0].fix, /https:\/\/ollama\.com\/library\/qwen3\.8\/tags/);
  assert.match(r.problems[0].fix, /verificationStatus/);
});

test("a failing run returns no fingerprints to save, even if other entries changed digest", () => {
  const results: EntryResult[] = [
    { tag: "qwen3.8:27b", status: "fingerprint-changed", change: { from: model.displayDigest!, to: NEW_DIGEST } },
    unreachableResult(CURATED_MODEL_DEFINITIONS.find((m) => m.ollamaTag === "gemma4:12b")!),
  ];
  assert.equal(digestsToSave(CURATED_MODEL_DEFINITIONS, {}, results, "2026-12-21T00:00:00.000Z"), null);
});

test("a passing run saves only fingerprint changes and drops stale entries", () => {
  const gemma = CURATED_MODEL_DEFINITIONS.find((m) => m.ollamaTag === "gemma4:12b")!;
  const phi = CURATED_MODEL_DEFINITIONS.find((m) => m.ollamaTag === "phi4-mini")!;
  const existing: Record<string, AcceptedDigest> = {
    // still applies: kept
    [gemma.ollamaTag]: { displayDigest: "bbbbbbbbbbbb", previousDigest: gemma.displayDigest!, sourceDigest: gemma.displayDigest, acceptedAt: "2026-12-01T00:00:00.000Z" },
    // source edited by hand since: dropped
    [phi.ollamaTag]: { displayDigest: "cccccccccccc", previousDigest: "000000000000", sourceDigest: "000000000000", acceptedAt: "2026-12-01T00:00:00.000Z" },
    // no longer in the catalog: dropped
    "gone:1b": { displayDigest: "dddddddddddd", previousDigest: "eeeeeeeeeeee", sourceDigest: "eeeeeeeeeeee", acceptedAt: "2026-12-01T00:00:00.000Z" },
  };
  const results: EntryResult[] = [
    { tag: gemma.ollamaTag, status: "pass" },
    { tag: phi.ollamaTag, status: "pass" },
    { tag: model.ollamaTag, status: "fingerprint-changed", change: { from: model.displayDigest!, to: NEW_DIGEST } },
  ];
  const saved = digestsToSave(CURATED_MODEL_DEFINITIONS, existing, results, "2026-12-21T06:17:00.000Z");
  assert.deepEqual(saved, {
    [gemma.ollamaTag]: existing[gemma.ollamaTag],
    [model.ollamaTag]: {
      displayDigest: NEW_DIGEST,
      previousDigest: model.displayDigest,
      sourceDigest: model.displayDigest,
      acceptedAt: "2026-12-21T06:17:00.000Z",
    },
  });
});

test("detectSourceDiscrepancies ignoreDigest drops only the digest line", () => {
  const o = obs({ ...contextChange, displayDigest: NEW_DIGEST });
  const all = detectSourceDiscrepancies(model, o);
  const withoutDigest = detectSourceDiscrepancies(model, o, { ignoreDigest: true });
  assert.equal(all.length, 2);
  assert.deepEqual(withoutDigest, all.filter((d) => !/digest/i.test(d)));
  assert.match(withoutDigest[0], /context window discrepancy/i);
});

test("writeFilesTogether replaces both files on success", () => {
  const dir = mkdtempSync(join(tmpdir(), "catalog-check-"));
  try {
    const a = join(dir, "a.json");
    const b = join(dir, "b.json");
    writeFileSync(a, "old-a");
    writeFileSync(b, "old-b");
    writeFilesTogether([{ path: a, content: "new-a" }, { path: b, content: "new-b" }]);
    assert.equal(readFileSync(a, "utf8"), "new-a");
    assert.equal(readFileSync(b, "utf8"), "new-b");
    assert.deepEqual(readdirSync(dir).sort(), ["a.json", "b.json"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("writeFilesTogether leaves originals untouched and no temp files when a write fails", () => {
  const dir = mkdtempSync(join(tmpdir(), "catalog-check-"));
  try {
    const a = join(dir, "a.json");
    writeFileSync(a, "old-a");
    const missing = join(dir, "no-such-dir", "b.json");
    assert.throws(() =>
      writeFilesTogether([{ path: a, content: "new-a" }, { path: missing, content: "new-b" }])
    );
    assert.equal(readFileSync(a, "utf8"), "old-a");
    assert.equal(existsSync(`${a}.tmp`), false);
    assert.deepEqual(readdirSync(dir), ["a.json"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
