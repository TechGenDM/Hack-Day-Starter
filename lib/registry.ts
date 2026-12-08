/**
 * Verified Model Registry for Hack Day Starter.
 *
 * Architecture:
 *   LIVE ECOSYSTEM DISCOVERY
 *             ↓
 *   PRACTICAL CANDIDATE SELECTION
 *             ↓
 *   SOURCE VERIFICATION
 *             ↓
 *   RECOMMENDATION
 *
 * Note: The candidate models represent a curated practical set evaluated for
 * local laptop execution, not the entire unbounded Ollama library catalog.
 */

import { CURATED_MODEL_DEFINITIONS } from "./sources/ollama";
import { ModelEntry, RegistryMetadata, SourceObservationType } from "./types";
import catalogVerification from "./catalog-verification.json";

/**
 * Result of the most recent successful catalog check.
 *
 * Written only by `npm run verify-catalog` (run daily by the
 * "Verify model catalog" GitHub Action) after every verified registry entry
 * matched its live page on the official Ollama library. A failed or partial
 * check never rewrites this file, so the date below is always the time of the
 * last check that fully passed.
 */
export const CATALOG_VERIFICATION = catalogVerification as {
  lastVerifiedAt: string;
  observationSource: SourceObservationType;
  checkedTags: string[];
};

/** Formats an ISO timestamp as e.g. "December 8, 2026 06:00 UTC". */
export function formatVerifiedDisplayDate(iso: string): string {
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${date} ${hh}:${mm} UTC`;
}

const liveCheckedTags = new Set(
  CATALOG_VERIFICATION.observationSource === "live-network"
    ? CATALOG_VERIFICATION.checkedTags
    : []
);

export const VERIFIED_MODEL_REGISTRY: ModelEntry[] = CURATED_MODEL_DEFINITIONS.map(
  (m) =>
    liveCheckedTags.has(m.ollamaTag)
      ? {
          ...m,
          verifiedAt: CATALOG_VERIFICATION.lastVerifiedAt,
          sourceObservedAt: CATALOG_VERIFICATION.lastVerifiedAt,
          observationProvenance: "live-network" as const,
        }
      : m
);

export const REGISTRY_METADATA: RegistryMetadata = {
  registryVersion: "2026.10.04.1",
  lastVerifiedAt: CATALOG_VERIFICATION.lastVerifiedAt,
  verifiedDisplayDate: formatVerifiedDisplayDate(CATALOG_VERIFICATION.lastVerifiedAt),
  sourceLibraryUrl: "https://ollama.com/library",
  observationSource: CATALOG_VERIFICATION.observationSource,
  totalModels: VERIFIED_MODEL_REGISTRY.length,
  verifiedModelsCount: VERIFIED_MODEL_REGISTRY.filter(
    (m) => m.verificationStatus === "verified"
  ).length,
  discrepancyCount: VERIFIED_MODEL_REGISTRY.filter(
    (m) => m.verificationStatus === "source-discrepancy"
  ).length,
};

/**
 * Returns only models eligible for active local recommendations.
 * Criteria:
 * - localSupport === true
 * - verificationStatus === "verified"
 * - lifecycle !== "retired"
 */
export function getEligibleLocalModels(): ModelEntry[] {
  return VERIFIED_MODEL_REGISTRY.filter(
    (m) =>
      m.localSupport &&
      m.verificationStatus === "verified" &&
      m.lifecycle !== "retired"
  );
}
