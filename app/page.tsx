import Link from "next/link";
import { REGISTRY_METADATA, VERIFIED_MODEL_REGISTRY, getEligibleLocalModels } from "@/lib/registry";
import { recommendModels } from "@/lib/recommend";
import type { HardwareProfile } from "@/lib/types";
import { Profiler } from "./components/profiler/Profiler";
import {
  CpuIcon,
  HardDriveIcon,
  WrenchIcon,
  CheckIcon,
  InfoIcon,
  ArrowRightIcon,
  SparklesIcon,
} from "./components/ui/Icons";

/**
 * Sizing matrix tiers. Model names are computed from the live recommendation
 * engine for a representative machine in each tier, so the matrix can never
 * drift from what the Profiler actually recommends.
 */
const SIZING_TIERS: {
  tier: string;
  spec: string;
  speed: string;
  profile: HardwareProfile;
}[] = [
  {
    tier: "8 GB Entry",
    spec: "M1/M2/M3 Air, 8 GB laptops",
    speed: "12–25 tok/s",
    profile: { ramGb: 8, freeDiskSpaceGb: 100, os: "macos", gpuType: "apple-silicon", gpuVramGb: null, appleSiliconGeneration: "m2", useCase: "general", requiredCapabilities: {} },
  },
  {
    tier: "16 GB Balanced",
    spec: "MacBook 16 GB, RTX 3060/4060 (8–12 GB VRAM)",
    speed: "25–45 tok/s",
    profile: { ramGb: 16, freeDiskSpaceGb: 100, os: "macos", gpuType: "apple-silicon", gpuVramGb: null, appleSiliconGeneration: "m3", useCase: "general", requiredCapabilities: {} },
  },
  {
    tier: "24–36 GB Power",
    spec: "M-series Pro/Max, RTX 4080 (16 GB VRAM)",
    speed: "35–60 tok/s",
    profile: { ramGb: 32, freeDiskSpaceGb: 100, os: "macos", gpuType: "apple-silicon", gpuVramGb: null, appleSiliconGeneration: "m4", useCase: "general", requiredCapabilities: {} },
  },
  {
    tier: "64 GB+ Workstation",
    spec: "M-series Max/Ultra, RTX 3090/4090 (24 GB VRAM)",
    speed: "40–80 tok/s",
    profile: { ramGb: 64, freeDiskSpaceGb: 200, os: "macos", gpuType: "apple-silicon", gpuVramGb: null, appleSiliconGeneration: "m4", useCase: "general", requiredCapabilities: {} },
  },
];

export default function HomePage() {
  return (
    <main className="relative flex w-full flex-1 flex-col items-center">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,rgba(16,185,129,0.16),transparent_70%)]"
      />
      <header className="relative isolate mx-auto max-w-3xl px-4 pt-8 pb-7 text-center sm:pt-16 sm:pb-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-14 -z-10 mx-auto h-72 max-w-2xl bg-[radial-gradient(ellipse_at_center,rgba(16,185,129,0.14),transparent_65%)]"
        />
        <a
          href={REGISTRY_METADATA.sourceLibraryUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="hds-rise inline-flex items-center gap-2 rounded-full border border-neutral-800 bg-neutral-900/80 px-3.5 py-1.5 text-xs text-neutral-300 transition-colors hover:border-neutral-700 hover:text-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
          {getEligibleLocalModels().length} models verified against the Ollama library
          <span className="hidden text-neutral-600 sm:inline" aria-hidden="true">·</span>
          <span className="hidden text-neutral-400 sm:inline">{REGISTRY_METADATA.verifiedDisplayDate.replace(/ \d{2}:\d{2} UTC$/, "")}</span>
        </a>
        <h1 className="hds-rise mt-5 text-[32px] font-semibold leading-[1.08] tracking-tight text-neutral-50 [animation-delay:60ms] sm:text-[52px]">
          Find the best local AI model{" "}
          <span className="bg-gradient-to-r from-emerald-300 to-emerald-500 bg-clip-text text-transparent sm:block">
            for your machine
          </span>
        </h1>
        <p className="hds-rise mx-auto mt-3 max-w-xl text-base leading-relaxed text-neutral-400 [animation-delay:120ms] sm:text-lg">
          Matched to your memory and GPU, then a working Ollama starter project in a minute. No sign-up, nothing to install first.
        </p>
      </header>

      <div className="relative mx-auto w-full max-w-6xl px-4 sm:px-6">
        <Profiler />
      </div>

      <div className="mx-auto w-full max-w-4xl px-4 pb-16 sm:px-6">
      {/* ---------------------------------------------------------------- */}
      {/* Server-Rendered Section 1: The Physics of Local LLM Sizing */}
      {/* ---------------------------------------------------------------- */}
      <details className="group mt-20 w-full border-t border-neutral-800 pt-10">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-lg [&::-webkit-details-marker]:hidden focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-400">
          <span>
            <span className="block text-xs font-semibold uppercase tracking-wider text-emerald-400">Learn</span>
            <span className="mt-1 block text-xl font-semibold text-neutral-100 sm:text-2xl">How local model sizing works</span>
            <span className="mt-1 block text-sm text-neutral-400">Memory, GPU architectures, and where every number comes from.</span>
          </span>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-800 text-neutral-400 transition-transform group-open:rotate-180" aria-hidden="true">⌄</span>
        </summary>
      <section className="mt-10 w-full space-y-6">
        <div className="space-y-2">
          <span className="text-xs uppercase tracking-wider text-emerald-400 font-bold">
            Hardware Engineering
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-neutral-100">
            The Physics of Local LLM Sizing: Why VRAM & Architecture Matter
          </h2>
          <p className="text-sm text-neutral-400 leading-relaxed max-w-3xl">
            A common failure mode at AI hackathons is attempting to run a local model that exceeds physical hardware capacity, leading to disk swapping, system lockups, or out-of-memory crashes. Running open-weight models locally requires understanding three distinct memory allocations.
          </p>
        </div>

        {/* Memory Formula Card */}
        <div className="p-5 sm:p-6 rounded-xl bg-neutral-900/60 border border-neutral-800 space-y-3">
          <div className="text-xs font-semibold text-neutral-400 uppercase tracking-wider">
            Total Working Memory Formula
          </div>
          <div className="font-mono text-sm sm:text-base text-emerald-400 bg-neutral-950 p-3.5 rounded-lg border border-neutral-800 overflow-x-auto">
            Total Memory Required = Model Weights + KV Cache + Run-Time Context + OS Overhead
          </div>
          <p className="text-xs text-neutral-400 leading-relaxed">
            The downloaded GGUF file size represents only the compressed weights. Once loaded into active memory, the KV cache (which grows linearly with context length) and active runtime buffers demand substantial additional allocation.
          </p>
        </div>

        {/* Hardware Architecture Comparison */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-neutral-900/40 border border-neutral-800 space-y-2">
            <div className="font-semibold text-neutral-200 flex items-center gap-1.5 text-sm">
              <SparklesIcon className="w-4 h-4 text-emerald-400" />
              <span>Apple Silicon (Metal)</span>
            </div>
            <p className="text-neutral-400 leading-relaxed">
              Unified memory allows GPU cores direct access to system RAM at up to 800 GB/s bandwidth without PCIe transfer penalties. However, macOS caps GPU allocation (typically 75% of total RAM via <code className="text-neutral-300">sysctl iogpu.wired_mem_limit</code>).
            </p>
          </div>

          <div className="p-4 rounded-xl bg-neutral-900/40 border border-neutral-800 space-y-2">
            <div className="font-semibold text-neutral-200 flex items-center gap-1.5 text-sm">
              <CpuIcon className="w-4 h-4 text-sky-400" />
              <span>NVIDIA Discrete (CUDA)</span>
            </div>
            <p className="text-neutral-400 leading-relaxed">
              Dedicated GDDR6/HBM memory offers ultra-fast bandwidth (&gt;900 GB/s on RTX 4090), but capacity is rigid. When a model exceeds VRAM, offloading layers to CPU RAM across the PCIe bus drops token generation from 40+ tok/s to &lt;5 tok/s.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-neutral-900/40 border border-neutral-800 space-y-2">
            <div className="font-semibold text-neutral-200 flex items-center gap-1.5 text-sm">
              <HardDriveIcon className="w-4 h-4 text-amber-400" />
              <span>AMD & CPU Execution</span>
            </div>
            <p className="text-neutral-400 leading-relaxed">
              Without dedicated CUDA or unified Metal memory, inference runs across CPU cores via AVX-512/AMX instructions. Memory bandwidth (typically 50–90 GB/s) bottlenecks throughput to ~3–8 tok/s, making compact 3B–4B models optimal.
            </p>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Server-Rendered Section 2: Quick Hardware Sizing Matrix */}
      {/* ---------------------------------------------------------------- */}
      <section className="mt-14 w-full space-y-6">
        <div className="space-y-2">
          <span className="text-xs uppercase tracking-wider text-emerald-400 font-bold">
            Quick Reference
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-neutral-100">
            Hardware Tier Sizing Matrix
          </h2>
          <p className="text-sm text-neutral-400 leading-relaxed">
            What the Profiler recommends for a typical machine in each memory tier, computed from the same verified catalog.
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-neutral-800 bg-neutral-900/30">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-900/80 text-neutral-300 font-semibold border-b border-neutral-800">
              <tr>
                <th className="py-3 px-4">Hardware Tier</th>
                <th className="py-3 px-4">Typical Spec</th>
                <th className="py-3 px-4">Top Profiler picks</th>
                <th className="py-3 px-4">Typical speed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800 text-neutral-400">
              {SIZING_TIERS.map((t) => (
                <tr key={t.tier} className="hover:bg-neutral-900/50 transition-colors">
                  <td className="py-3.5 px-4 font-semibold text-neutral-200">{t.tier}</td>
                  <td className="py-3.5 px-4">{t.spec}</td>
                  <td className="py-3.5 px-4 text-emerald-400">
                    {recommendModels(t.profile)
                      .slice(0, 3)
                      .map((r) => r.model.displayName)
                      .join(", ")}
                  </td>
                  <td className="py-3.5 px-4">{t.speed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Server-Rendered Section 3: Verified Facts vs Estimates */}
      {/* ---------------------------------------------------------------- */}
      <section className="mt-14 w-full space-y-6">
        <div className="space-y-2">
          <span className="text-xs uppercase tracking-wider text-emerald-400 font-bold">
            Data Integrity
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-neutral-100">
            Source-Observed Facts vs. Empirical Estimates
          </h2>
          <p className="text-sm text-neutral-400 leading-relaxed">
            Hack Day Starter strictly separates primary source data from empirical sizing calculations.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-neutral-900/40 border border-neutral-800 space-y-2">
            <div className="font-semibold text-emerald-400 flex items-center gap-1.5 text-sm">
              <CheckIcon className="w-4 h-4" />
              <span>Source-Observed Data</span>
            </div>
            <p className="text-neutral-400 leading-relaxed">
              Extracted directly from official Ollama library manifests: exact byte sizes, sha256 layer digests, context window token caps, and input modalities (vision, audio).
            </p>
          </div>

          <div className="p-4 rounded-xl bg-neutral-900/40 border border-neutral-800 space-y-2">
            <div className="font-semibold text-sky-400 flex items-center gap-1.5 text-sm">
              <InfoIcon className="w-4 h-4" />
              <span>Vendor Guidance</span>
            </div>
            <p className="text-neutral-400 leading-relaxed">
              Officially published system memory guidance directly from foundation model creators (Google DeepMind, Alibaba Cloud, Mistral AI) in model cards.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-neutral-900/40 border border-neutral-800 space-y-2">
            <div className="font-semibold text-amber-400 flex items-center gap-1.5 text-sm">
              <WrenchIcon className="w-4 h-4" />
              <span>Starter Estimates</span>
            </div>
            <p className="text-neutral-400 leading-relaxed">
              Empirical memory comfort calculations including KV cache overhead and a 1.5 GB safety buffer, clearly labeled as estimates to prevent developer surprises.
            </p>
          </div>
        </div>
      </section>

      </details>

      {/* ---------------------------------------------------------------- */}
      {/* Server-Rendered Section 4: Deep Dive Technical Resources */}
      {/* ---------------------------------------------------------------- */}
      <section className="mt-14 w-full space-y-6">
        <div className="space-y-2">
          <span className="text-xs uppercase tracking-wider text-emerald-400 font-bold">
            Explore Guides
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-neutral-100">
            Technical Architecture & Guides
          </h2>
          <p className="text-sm text-neutral-400 leading-relaxed">
            In-depth engineering documentation for running local AI models and building agents.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Link
            href="/model-registry"
            className="group p-5 rounded-xl bg-neutral-900/40 border border-neutral-800 hover:border-neutral-700 transition-all space-y-2"
          >
            <div className="flex items-center justify-between text-neutral-100 font-semibold text-sm">
              <span>Verified Model Registry</span>
              <ArrowRightIcon className="w-4 h-4 text-neutral-500 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all" />
            </div>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Browse all {VERIFIED_MODEL_REGISTRY.length} tracked models with exact manifest byte sizes, context windows, lifecycle states, and verified capabilities.
            </p>
          </Link>

          <Link
            href="/ollama-hardware-guide"
            className="group p-5 rounded-xl bg-neutral-900/40 border border-neutral-800 hover:border-neutral-700 transition-all space-y-2"
          >
            <div className="flex items-center justify-between text-neutral-100 font-semibold text-sm">
              <span>Ollama Hardware Guide</span>
              <ArrowRightIcon className="w-4 h-4 text-neutral-500 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all" />
            </div>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Learn how Apple Silicon Metal unified memory, discrete NVIDIA CUDA VRAM, and KV cache calculations impact performance.
            </p>
          </Link>

          <Link
            href="/ollama-tool-calling"
            className="group p-5 rounded-xl bg-neutral-900/40 border border-neutral-800 hover:border-neutral-700 transition-all space-y-2"
          >
            <div className="flex items-center justify-between text-neutral-100 font-semibold text-sm">
              <span>Local Tool Calling & Agents</span>
              <ArrowRightIcon className="w-4 h-4 text-neutral-500 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all" />
            </div>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Build autonomous TypeScript agent loops with native Ollama function calling, AST-safe calculators, and zero heavy frameworks.
            </p>
          </Link>

          <Link
            href="/how-it-works"
            className="group p-5 rounded-xl bg-neutral-900/40 border border-neutral-800 hover:border-neutral-700 transition-all space-y-2"
          >
            <div className="flex items-center justify-between text-neutral-100 font-semibold text-sm">
              <span>Deterministic Sizing Logic</span>
              <ArrowRightIcon className="w-4 h-4 text-neutral-500 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all" />
            </div>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Explore our mathematical recommendation formula, hard safety gates, 1.5 GB buffer policy, and zero-hallucination design.
            </p>
          </Link>
        </div>
      </section>

      </div>
    </main>
  );
}
