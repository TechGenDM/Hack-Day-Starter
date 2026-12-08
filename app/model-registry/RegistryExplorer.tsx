"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRightIcon, CheckIcon, ChevronDownIcon, CopyIcon, ExternalLinkIcon } from "../components/ui/Icons";
import { LibraryList, type LibraryRow } from "./LibraryList";

export interface RegistryRow {
  id: string;
  name: string;
  provider: string;
  tag: string;
  params: string;
  activeParams: string | null;
  quant: string;
  license: string;
  description: string;
  sizeGb: number;
  sizeLabel: string;
  bytes: number | null;
  context: number;
  memGb: number;
  memBasis: "vendor" | "estimate";
  tools: boolean;
  vision: boolean;
  thinking: boolean;
  runtime: "verified" | "pending" | null;
  lifecycle: "current" | "legacy" | "retired";
  status: "verified" | "stale" | "unverified" | "discrepancy";
  eligible: boolean;
  ollamaUrl: string;
  sourceUrl: string;
  order: number;
}

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";

type Tier = "verified" | "all";
type Sort = "default" | "size" | "context" | "memory" | "name" | "updated";
type Filter = "tools" | "vision" | "thinking" | "runtime" | "embedding" | "local";
const FIT_OPTIONS = [0, 8, 16, 24, 32, 64];
const FILTER_LABEL: Record<Filter, string> = {
  tools: "Tool calling",
  vision: "Vision",
  thinking: "Reasoning",
  runtime: "Runtime verified",
  embedding: "Embedding",
  local: "Runs locally",
};
const TIER_FILTERS: Record<Tier, Filter[]> = {
  verified: ["tools", "vision", "thinking", "runtime"],
  all: ["tools", "vision", "thinking", "embedding", "local"],
};
const SORT_LABEL: Record<Tier, [Sort, string][]> = {
  verified: [
    ["default", "Recommended order"],
    ["size", "Smallest download"],
    ["memory", "Least memory"],
    ["context", "Longest context"],
    ["name", "Name"],
  ],
  all: [
    ["default", "Most popular"],
    ["updated", "Recently updated"],
    ["size", "Smallest download"],
    ["context", "Longest context"],
    ["name", "Name"],
  ],
};

const ctx = (t: number) => `${Math.round(t / 1024)}k`;
const gb = (v: number) => (Math.round(v * 10) / 10).toString();

/** Memory stop used for "Open in Profiler", so the model shows up as a fit. */
function profilerHref(r: RegistryRow) {
  const stops = [8, 12, 16, 18, 24, 32, 36, 48, 64, 96, 128, 192];
  const ram = stops.find((s) => s >= r.memGb + 2) ?? 192;
  const p = new URLSearchParams({ ram: String(ram), disk: "100", use: "general", model: r.id });
  if (r.tools) p.set("tools", "1");
  if (r.vision) p.set("vision", "1");
  return `/?${p.toString()}`;
}

function StatusBadge({ r }: { r: RegistryRow }) {
  if (r.lifecycle === "retired")
    return <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-xs font-medium text-red-300">Retired</span>;
  if (r.status !== "verified")
    return <span className="rounded-full bg-neutral-800 px-2 py-0.5 text-xs font-medium text-neutral-400">Unverified</span>;
  if (r.runtime === "verified")
    return <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-300">Runtime verified</span>;
  if (r.lifecycle === "legacy")
    return <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-300">Legacy</span>;
  return <span className="rounded-full bg-neutral-800 px-2 py-0.5 text-xs font-medium text-neutral-300">Source verified</span>;
}

function Caps({ r }: { r: RegistryRow }) {
  const caps = [r.tools && "Tools", r.vision && "Vision", r.thinking && "Reasoning"].filter(Boolean) as string[];
  if (caps.length === 0) return <span className="text-neutral-500">Text</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {caps.map((c) => (
        <span key={c} className="rounded-md border border-neutral-800 bg-neutral-950 px-1.5 py-0.5 text-xs text-neutral-300">
          {c}
        </span>
      ))}
    </span>
  );
}

function Detail({ r }: { r: RegistryRow }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-4 px-4 pb-5 pt-1 sm:px-5">
      <p className="max-w-3xl text-sm leading-relaxed text-neutral-300">{r.description}</p>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
        {[
          ["Parameters", r.activeParams ? `${r.params} (${r.activeParams} active)` : r.params],
          ["Quantization", r.quant],
          ["Download", r.bytes !== null ? `${gb(r.sizeGb)} GB (${r.bytes.toLocaleString()} bytes)` : r.sizeLabel],
          ["Context", `${r.context.toLocaleString()} tokens`],
          ["Memory", `${r.memBasis === "vendor" ? "" : "~"}${gb(r.memGb)} GB (${r.memBasis === "vendor" ? "vendor guidance" : "our estimate"})`],
          ["License", r.license],
          ["Recommendations", r.eligible ? "Eligible" : "Excluded by safety gates"],
        ].map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-xs text-neutral-500">{k}</dt>
            <dd className="mt-0.5 break-words text-neutral-100">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-stretch overflow-hidden rounded-lg border border-neutral-800 bg-neutral-950 sm:max-w-md sm:flex-1">
          <code className="min-w-0 flex-1 break-all px-3 py-2.5 font-mono text-sm text-neutral-200">ollama pull {r.tag}</code>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(`ollama pull ${r.tag}`);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
            aria-label={`Copy: ollama pull ${r.tag}`}
            className={`inline-flex shrink-0 items-center gap-1.5 border-l border-neutral-800 px-3 text-xs text-neutral-400 hover:bg-neutral-900 hover:text-neutral-50 ${FOCUS}`}
          >
            {copied ? <CheckIcon className="h-3.5 w-3.5 text-emerald-400" /> : <CopyIcon className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        {r.eligible && (
          <Link
            href={profilerHref(r)}
            className={`inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-500 ${FOCUS}`}
          >
            Check it in the Profiler
          </Link>
        )}
        <div className="flex gap-4 text-sm">
          {[["Ollama page", r.ollamaUrl], ["Model card", r.sourceUrl]].map(([label, href]) => (
            <a key={label} href={href} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1 rounded text-neutral-400 underline decoration-neutral-700 underline-offset-2 hover:text-neutral-50 ${FOCUS}`}>
              {label}
              <ExternalLinkIcon className="h-3 w-3" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}

export function RegistryExplorer({
  rows,
  library,
  syncedLabel,
}: {
  rows: RegistryRow[];
  library: LibraryRow[];
  syncedLabel: string;
}) {
  const [tier, setTier] = useState<Tier>("verified");
  const [openLib, setOpenLib] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Set<Filter>>(new Set());
  const [fit, setFit] = useState(0);
  const [sort, setSort] = useState<Sort>("default");
  const [showAll, setShowAll] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  // Deep links: /model-registry#<model-id> opens a verified model,
  // #all opens the full library and #all/<name> opens one of its models.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id === "all" || id.startsWith("all/")) {
      const name = id.slice(4);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the URL hash
      setTier("all");
      if (name && library.some((r) => r.name === name)) {
        setOpenLib(name);
        requestAnimationFrame(() => document.getElementById(`lib-${name}`)?.scrollIntoView({ block: "center" }));
      }
      return;
    }
    const row = rows.find((r) => r.id === id);
    if (!row) return;
    setOpen(id);
    if (row.lifecycle !== "current" || row.status !== "verified") setShowAll(true);
    requestAnimationFrame(() => document.getElementById(`m-${id}`)?.scrollIntoView({ block: "center" }));
  }, [rows, library]);

  function toggleOpen(id: string) {
    const next = open === id ? null : id;
    setOpen(next);
    window.history.replaceState(null, "", next ? `#${next}` : window.location.pathname);
  }

  function toggleLib(name: string) {
    const next = openLib === name ? null : name;
    setOpenLib(next);
    window.history.replaceState(null, "", next ? `#all/${next}` : "#all");
  }

  function switchTier(next: Tier) {
    setTier(next);
    if (sort === "memory" || sort === "updated") setSort("default");
    setFilters((f) => new Set([...f].filter((x) => TIER_FILTERS[next].includes(x))));
    window.history.replaceState(null, "", next === "all" ? "#all" : window.location.pathname);
  }

  function openVerified(id: string) {
    switchTier("verified");
    setQuery("");
    setFilters(new Set());
    setFit(0);
    setOpen(id);
    const row = rows.find((r) => r.id === id);
    if (row && (row.lifecycle !== "current" || row.status !== "verified")) setShowAll(true);
    window.history.replaceState(null, "", `#${id}`);
    requestAnimationFrame(() => document.getElementById(`m-${id}`)?.scrollIntoView({ block: "center" }));
  }

  const hidden = rows.filter((r) => r.lifecycle !== "current" || r.status !== "verified").length;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out = rows.filter((r) => {
      if (!showAll && (r.lifecycle !== "current" || r.status !== "verified")) return false;
      if (q && !`${r.name} ${r.provider} ${r.tag}`.toLowerCase().includes(q)) return false;
      if (filters.has("tools") && !r.tools) return false;
      if (filters.has("vision") && !r.vision) return false;
      if (filters.has("thinking") && !r.thinking) return false;
      if (filters.has("runtime") && r.runtime !== "verified") return false;
      if (fit && r.memGb > fit) return false;
      return true;
    });
    const by: Record<Sort, (a: RegistryRow, b: RegistryRow) => number> = {
      default: (a, b) => a.order - b.order,
      size: (a, b) => a.sizeGb - b.sizeGb,
      memory: (a, b) => a.memGb - b.memGb,
      context: (a, b) => b.context - a.context,
      name: (a, b) => a.name.localeCompare(b.name),
      updated: (a, b) => a.order - b.order,
    };
    return out.sort(by[sort]);
  }, [rows, query, filters, fit, sort, showAll]);

  const libraryVisible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out = library.filter((r) => {
      if (q && !`${r.name} ${r.description}`.toLowerCase().includes(q)) return false;
      if (filters.has("tools") && !r.tools) return false;
      if (filters.has("vision") && !r.vision) return false;
      if (filters.has("thinking") && !r.thinking) return false;
      if (filters.has("embedding") && !r.embedding) return false;
      if (filters.has("local") && r.cloudOnly) return false;
      if (fit && (r.memGb === null || r.memGb > fit)) return false;
      return true;
    });
    const far = Number.MAX_SAFE_INTEGER;
    const by: Record<Sort, (a: LibraryRow, b: LibraryRow) => number> = {
      default: (a, b) => a.order - b.order,
      updated: (a, b) => (b.updated ?? "").localeCompare(a.updated ?? ""),
      size: (a, b) => (a.minGb ?? far) - (b.minGb ?? far),
      memory: (a, b) => (a.memGb ?? far) - (b.memGb ?? far),
      context: (a, b) => b.maxContext - a.maxContext,
      name: (a, b) => a.name.localeCompare(b.name),
    };
    return out.sort(by[sort]);
  }, [library, query, filters, fit, sort]);

  const count = tier === "all" ? libraryVisible.length : visible.length;
  // How many library models match the same search, to point people there.
  const libraryMatches = tier === "verified" && !filters.has("runtime") ? libraryVisible.length : 0;

  const toggleFilter = (f: Filter) =>
    setFilters((s) => {
      const n = new Set(s);
      if (n.has(f)) n.delete(f);
      else n.add(f);
      return n;
    });

  const reset = () => {
    setQuery("");
    setFilters(new Set());
    setFit(0);
  };

  const chip = (active: boolean) =>
    `inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors ${FOCUS} ${
      active
        ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-200"
        : "border-neutral-800 bg-neutral-900 text-neutral-300 hover:border-neutral-700 hover:text-neutral-50"
    }`;

  return (
    <section aria-labelledby="models-heading" className="space-y-4">
      <h2 id="models-heading" className="sr-only">Models</h2>

      {/* Tier tabs */}
      {library.length > 0 && (
        <div role="tablist" aria-label="Which models to show" className="flex gap-1 border-b border-neutral-800">
          {([
            ["verified", "Verified picks", rows.filter((r) => r.lifecycle === "current" && r.status === "verified").length],
            ["all", "All Ollama models", library.length],
          ] as [Tier, string, number][]).map(([t, label, count]) => (
            <button
              key={t}
              type="button"
              role="tab"
              id={`tab-${t}`}
              aria-selected={tier === t}
              aria-controls="models-panel"
              onClick={() => switchTier(t)}
              className={`-mb-px inline-flex min-h-11 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors ${FOCUS} ${
                tier === t
                  ? "border-emerald-400 text-neutral-50"
                  : "border-transparent text-neutral-400 hover:text-neutral-100"
              }`}
            >
              {label}
              <span className={`rounded-full px-1.5 py-0.5 text-xs tabular-nums ${tier === t ? "bg-emerald-500/15 text-emerald-300" : "bg-neutral-800 text-neutral-400"}`}>
                {count}
              </span>
            </button>
          ))}
        </div>
      )}

      <p className="text-sm leading-relaxed text-neutral-400">
        {tier === "verified"
          ? "Hand-picked models we check field by field against Ollama every day. These are the ones the Profiler recommends."
          : `Every model in the Ollama library, copied automatically ${syncedLabel}. Not checked by hand, so treat sizes and capabilities as Ollama lists them.`}
      </p>

      {/* Toolbar */}
      <div className="z-20 -mx-4 space-y-3 border-b md:sticky md:top-14 border-neutral-800/80 bg-neutral-950/90 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search models</span>
            <svg className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tier === "verified" ? "Search by name, provider or tag" : "Search all Ollama models"}
              className={`h-11 w-full rounded-lg border border-neutral-800 bg-neutral-900 pl-9 pr-3 text-sm text-neutral-100 placeholder:text-neutral-500 ${FOCUS}`}
            />
          </label>
          <label className="flex items-center gap-2 text-sm text-neutral-400">
            <span className="shrink-0">Sort</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className={`h-11 w-full rounded-lg border border-neutral-800 bg-neutral-900 pl-3 text-sm text-neutral-100 sm:w-48 ${FOCUS}`}
            >
              {SORT_LABEL[tier].map(([v, label]) => (
                <option key={v} value={v}>{label}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none]">
          {TIER_FILTERS[tier].map((f) => (
            <button key={f} type="button" aria-pressed={filters.has(f)} onClick={() => toggleFilter(f)} className={chip(filters.has(f))}>
              {filters.has(f) && <CheckIcon className="h-3.5 w-3.5" />}
              {FILTER_LABEL[f]}
            </button>
          ))}
          <span className="mx-1 w-px shrink-0 bg-neutral-800" aria-hidden="true" />
          <span className="flex shrink-0 items-center text-sm text-neutral-500">Fits in</span>
          {FIT_OPTIONS.map((v) => (
            <button key={v} type="button" aria-pressed={fit === v} onClick={() => setFit(v)} className={chip(fit === v)}>
              {v === 0 ? "Any" : `${v} GB`}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 text-sm text-neutral-400" role="status" aria-live="polite">
        <span>
          Showing <strong className="font-semibold text-neutral-100">{count}</strong> model{count === 1 ? "" : "s"}
          {tier === "all" && fit > 0 && <span className="text-neutral-500"> · memory is a rough estimate</span>}
        </span>
        {(query || filters.size > 0 || fit > 0) && (
          <button type="button" onClick={reset} className={`rounded text-emerald-400 hover:text-emerald-300 ${FOCUS}`}>
            Clear filters
          </button>
        )}
      </div>

      <div id="models-panel" role="tabpanel" aria-labelledby={`tab-${tier}`} className="space-y-4">
      {count === 0 ? (
        <div className="rounded-[14px] border border-neutral-800 bg-neutral-900/40 p-8 text-center">
          <p className="text-base font-medium text-neutral-100">No models match</p>
          <p className="mt-1 text-sm text-neutral-400">
            {tier === "verified" && libraryMatches > 0
              ? `None of our verified picks match, but ${libraryMatches} model${libraryMatches === 1 ? "" : "s"} in the full Ollama library do.`
              : "Try fewer filters or a larger memory size."}
          </p>
          {tier === "verified" && libraryMatches > 0 && (
            <button type="button" onClick={() => switchTier("all")} className={`mt-4 mr-2 inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-500 ${FOCUS}`}>
              Search all Ollama models
              <ArrowRightIcon className="h-4 w-4" />
            </button>
          )}
          <button type="button" onClick={reset} className={`mt-4 inline-flex min-h-10 items-center rounded-lg border border-neutral-700 px-4 text-sm text-neutral-200 hover:bg-neutral-800 ${FOCUS}`}>
            Clear filters
          </button>
        </div>
      ) : tier === "all" ? (
        <LibraryList rows={libraryVisible} open={openLib} onToggle={toggleLib} onOpenVerified={openVerified} syncedLabel={syncedLabel} />
      ) : (
        <div className="overflow-hidden rounded-[14px] border border-neutral-800 bg-neutral-900/40">
          <div className="hidden grid-cols-[minmax(0,2.2fr)_0.8fr_0.9fr_0.8fr_minmax(0,1.4fr)_1fr_24px] gap-4 border-b border-neutral-800 px-5 py-3 text-xs font-medium text-neutral-400 md:grid" aria-hidden="true">
            <span>Model</span>
            <span>Download</span>
            <span>Memory</span>
            <span>Context</span>
            <span>Capabilities</span>
            <span>Status</span>
            <span />
          </div>
          <ul className="divide-y divide-neutral-800">
            {visible.map((r) => {
              const isOpen = open === r.id;
              return (
                <li key={r.id} id={`m-${r.id}`} className={isOpen ? "bg-neutral-900/70" : ""}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`d-${r.id}`}
                    onClick={() => toggleOpen(r.id)}
                    className={`grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-4 py-3.5 text-left transition-colors hover:bg-neutral-900 sm:px-5 md:grid-cols-[minmax(0,2.2fr)_0.8fr_0.9fr_0.8fr_minmax(0,1.4fr)_1fr_24px] ${FOCUS} focus-visible:-outline-offset-2`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-neutral-50">{r.name}</span>
                      <span className="block truncate text-xs text-neutral-400">
                        {r.provider} · <span className="font-mono">{r.tag}</span>
                      </span>
                    </span>
                    <span className="text-right md:hidden">
                      <StatusBadge r={r} />
                    </span>
                    <span className="col-span-2 flex flex-wrap gap-x-3 text-xs text-neutral-400 md:hidden">
                      <span>{r.bytes !== null ? `${gb(r.sizeGb)} GB` : r.sizeLabel}</span>
                      <span>{r.memBasis === "vendor" ? "" : "~"}{gb(r.memGb)} GB memory</span>
                      <span>{ctx(r.context)} context</span>
                      {r.tools && <span>Tools</span>}
                      {r.vision && <span>Vision</span>}
                    </span>
                    <span className="hidden font-mono text-sm tabular-nums text-neutral-200 md:block">
                      {r.bytes !== null ? `${gb(r.sizeGb)} GB` : r.sizeLabel}
                    </span>
                    <span className="hidden text-sm tabular-nums text-neutral-200 md:block">
                      {r.memBasis === "vendor" ? "" : "~"}{gb(r.memGb)} GB
                      <span className="block text-xs text-neutral-500">{r.memBasis === "vendor" ? "vendor" : "estimate"}</span>
                    </span>
                    <span className="hidden font-mono text-sm tabular-nums text-neutral-200 md:block">{ctx(r.context)}</span>
                    <span className="hidden md:block"><Caps r={r} /></span>
                    <span className="hidden md:block"><StatusBadge r={r} /></span>
                    <ChevronDownIcon className={`hidden h-4 w-4 text-neutral-500 transition-transform md:block ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  {isOpen && (
                    <div id={`d-${r.id}`} className="hds-rise">
                      <Detail r={r} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {tier === "verified" && (query || filters.size > 0 || fit > 0) && libraryMatches > visible.length && visible.length > 0 && (
        <button
          type="button"
          onClick={() => switchTier("all")}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-1 text-sm text-emerald-400 hover:text-emerald-300 ${FOCUS}`}
        >
          {libraryMatches} matching model{libraryMatches === 1 ? "" : "s"} in the full Ollama library
          <ArrowRightIcon className="h-4 w-4" />
        </button>
      )}

      {tier === "verified" && hidden > 0 && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-1 text-sm text-neutral-400 hover:text-neutral-50 ${FOCUS}`}
        >
          <ChevronDownIcon className={`h-4 w-4 transition-transform ${showAll ? "rotate-180" : ""}`} />
          {showAll ? "Hide" : "Show"} {hidden} legacy, retired and unverified models
        </button>
      )}
      </div>
    </section>
  );
}
