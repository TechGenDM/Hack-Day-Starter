import type { Metadata } from "next";
import Link from "next/link";
import {
  VERIFIED_MODEL_REGISTRY,
  REGISTRY_METADATA,
  getEligibleLocalModels,
} from "@/lib/registry";
import { getModelApproxSizeGb, getModelMemoryReport } from "@/lib/memory-calculator";
import { RegistryExplorer, type RegistryRow } from "./RegistryExplorer";
import { buildLibraryRows, OLLAMA_LIBRARY } from "./library-rows";

export const metadata: Metadata = {
  title: "Verified Ollama Model Registry — Hardware Specs & Benchmarks",
  description:
    "Explore the verified model registry for Ollama, plus every model in the Ollama library, synced daily. Exact manifest sizes in bytes, context token windows, verified capabilities, official vendor guidance, and empirical memory estimates.",
  alternates: {
    canonical: "/model-registry",
  },
  openGraph: {
    title: "Verified Ollama Model Registry — Hardware Specs & Benchmarks",
    description:
      "Precise source-observed data, vendor-published guidance, and empirical sizing heuristics for tracked open-weight models.",
    url: "/model-registry",
  },
};

export default function ModelRegistryPage() {
  const allModels = VERIFIED_MODEL_REGISTRY;
  const eligibleIds = new Set(getEligibleLocalModels().map((m) => m.id));
  const currentVerified = allModels.filter(
    (m) => m.lifecycle === "current" && m.verificationStatus === "verified"
  ).length;

  const library = buildLibraryRows(OLLAMA_LIBRARY, allModels);
  const syncedLabel = OLLAMA_LIBRARY.models.length
    ? `on ${new Date(OLLAMA_LIBRARY.syncedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}`
    : "";

  const rows: RegistryRow[] = allModels.map((m, i) => {
    const mem = getModelMemoryReport(m);
    return {
      id: m.id,
      name: m.displayName,
      provider: m.provider,
      tag: m.ollamaTag,
      params: m.parameterCount,
      activeParams: m.activeParameterCount ?? null,
      quant: m.quantization,
      license: m.license,
      description: m.description,
      sizeGb: getModelApproxSizeGb(m),
      sizeLabel: m.sourceDisplaySize,
      bytes: m.exactManifestSizeBytes,
      context: m.contextTokens,
      memGb: mem.recommendationBaselineGb,
      memBasis: mem.baselineType === "official-system" ? "vendor" : "estimate",
      tools: m.capabilities.tools === true,
      vision: m.capabilities.vision === true,
      thinking: m.capabilities.thinking === true,
      runtime:
        m.runtimeVerification === "runtime-verified"
          ? "verified"
          : m.runtimeVerification === "runtime-pending"
          ? "pending"
          : null,
      lifecycle: m.lifecycle,
      status:
        m.verificationStatus === "verified"
          ? "verified"
          : m.verificationStatus === "metadata-stale"
          ? "stale"
          : m.verificationStatus === "source-discrepancy"
          ? "discrepancy"
          : "unverified",
      eligible: eligibleIds.has(m.id),
      ollamaUrl: m.ollamaUrl,
      sourceUrl: m.sourceUrl,
      order: i,
    };
  });

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-8 sm:px-6 sm:py-12">
      <header className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Model Registry</p>
        <h1 className="text-[32px] font-semibold leading-tight tracking-tight text-neutral-50 sm:text-[44px]">
          Every model we track, checked against Ollama
        </h1>
        <p className="max-w-3xl text-base leading-relaxed text-neutral-400">
          {currentVerified} hand-picked models we verify every day
          {library.length > 0 ? <>, plus all {library.length} models in the Ollama library, synced automatically</> : null}.
          Sizes and context windows come straight from the official Ollama library; memory figures say whether
          they are vendor guidance or our estimate. Last verified {REGISTRY_METADATA.verifiedDisplayDate} · catalog v
          {REGISTRY_METADATA.registryVersion}.
        </p>
      </header>

      <RegistryExplorer rows={rows} library={library} syncedLabel={syncedLabel} />

      <details className="group rounded-[14px] border border-neutral-800 bg-neutral-900/40 p-5 sm:p-6">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-base font-semibold text-neutral-100 [&::-webkit-details-marker]:hidden">
          How we verify these numbers
          <span className="text-neutral-500 transition-transform group-open:rotate-180" aria-hidden="true">⌄</span>
        </summary>
        <div className="mt-4 grid grid-cols-1 gap-5 text-sm md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <h2 className="font-semibold text-neutral-100">Observed from Ollama</h2>
            <p className="leading-relaxed text-neutral-400">
              Exact manifest byte sizes, sha256 digests, quantization and context limits, read from the official
              Ollama library and re-checked daily.
            </p>
          </div>
          <div className="space-y-1.5">
            <h2 className="font-semibold text-neutral-100">Vendor guidance</h2>
            <p className="leading-relaxed text-neutral-400">
              Memory requirements published by the model maker (for example Google for Gemma, Alibaba for Qwen),
              marked &ldquo;vendor&rdquo;.
            </p>
          </div>
          <div className="space-y-1.5">
            <h2 className="font-semibold text-neutral-100">Our estimates</h2>
            <p className="leading-relaxed text-neutral-400">
              Where no vendor figure exists: download size plus KV cache and OS headroom, marked
              &ldquo;estimate&rdquo; so it is never mistaken for a requirement.
            </p>
          </div>
          <div className="space-y-1.5">
            <h2 className="font-semibold text-neutral-100">All Ollama models</h2>
            <p className="leading-relaxed text-neutral-400">
              The full library is copied from ollama.com once a day, one page at a time. We don&rsquo;t check
              these by hand, so they are marked &ldquo;Auto-synced&rdquo; and never recommended by the Profiler.
            </p>
          </div>
        </div>
      </details>

      <div className="flex flex-col items-center gap-3 rounded-[14px] border border-emerald-500/20 bg-emerald-500/5 p-6 text-center sm:p-8">
        <p className="text-lg font-semibold text-neutral-50">Not sure which one fits your machine?</p>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-lg bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
        >
          Find my model
        </Link>
      </div>
    </main>
  );
}
