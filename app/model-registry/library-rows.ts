import type { LibrarySnapshot } from "@/lib/sources/ollama-library";
import type { ModelEntry } from "@/lib/types";
import libraryJson from "@/lib/ollama-library.json";
import type { LibraryRow } from "./LibraryList";

/** Last good import of https://ollama.com/library (written by `npm run sync-library`). */
export const OLLAMA_LIBRARY = libraryJson as LibrarySnapshot;

/** Same rough heuristic the verified tier uses when no vendor figure exists. */
const estimateMemoryGb = (sizeGb: number) => Math.ceil(sizeGb + (sizeGb > 10 ? 4 : 2.5));

/**
 * Trims the snapshot to what the registry page needs, so the client gets a
 * small payload: one row per model and a compact tuple per size variant.
 */
export function buildLibraryRows(snapshot: LibrarySnapshot, verified: ModelEntry[]): LibraryRow[] {
  const verifiedByFamily = new Map<string, string>();
  for (const m of verified) {
    if (m.lifecycle !== "current" || m.verificationStatus !== "verified") continue;
    const family = m.ollamaTag.split(":")[0];
    if (!verifiedByFamily.has(family)) verifiedByFamily.set(family, m.id);
  }

  return snapshot.models.map((m, i) => {
    const caps = new Set(m.capabilities);
    const local = m.variants.filter((v) => !v.cloud && v.sizeGb !== null);
    const minGb = local.length ? Math.min(...local.map((v) => v.sizeGb!)) : null;
    return {
      name: m.name,
      description: m.description,
      tools: caps.has("tools"),
      vision: caps.has("vision"),
      thinking: caps.has("thinking"),
      embedding: caps.has("embedding"),
      audio: caps.has("audio"),
      cloudOnly: local.length === 0,
      pulls: m.pulls,
      pullCount: m.pullCount,
      updated: m.updatedAt,
      variants: m.variants.map((v) => [v.tag, v.cloud ? null : v.size, v.contextTokens, v.isDefault] as [string, string | null, number, boolean]),
      minGb,
      memGb: minGb === null ? null : estimateMemoryGb(minGb),
      maxContext: Math.max(0, ...m.variants.map((v) => v.contextTokens)),
      verifiedId: verifiedByFamily.get(m.name) ?? null,
      order: i,
    };
  });
}
