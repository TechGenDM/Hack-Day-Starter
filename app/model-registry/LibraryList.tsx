"use client";

import { useState } from "react";
import { CheckIcon, ChevronDownIcon, CopyIcon, ExternalLinkIcon } from "../components/ui/Icons";

/** One model from the auto-synced Ollama library, trimmed for the client. */
export interface LibraryRow {
  name: string;
  description: string;
  tools: boolean;
  vision: boolean;
  thinking: boolean;
  embedding: boolean;
  audio: boolean;
  /** Every variant runs on Ollama's cloud; nothing to download. */
  cloudOnly: boolean;
  pulls: string;
  pullCount: number;
  /** ISO time Ollama last updated it; null if unknown. */
  updated: string | null;
  /** [tag, size label or null for cloud, context tokens, is default]. */
  variants: [string, string | null, number, boolean][];
  /** Smallest local download in GB; null for cloud-only. */
  minGb: number | null;
  /** Rough memory for the smallest local variant (same heuristic as the verified tier). */
  memGb: number | null;
  maxContext: number;
  /** Id of our verified entry for this family, if there is one. */
  verifiedId: string | null;
  order: number;
}

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";

const ctx = (t: number) => (t >= 1024 * 1024 ? `${Math.round(t / 1024 / 1024)}M` : `${Math.round(t / 1024)}k`);

function sizesLabel(r: LibraryRow) {
  const local = r.variants.filter((v) => v[1] !== null);
  if (local.length === 0) return "Cloud";
  // Sizes can themselves be ranges ("6.6GB - 9.5GB"): show smallest low to largest high.
  const low = local[0][1]!.split(" - ")[0];
  const high = local[local.length - 1][1]!.split(" - ").pop()!;
  return low === high ? low : `${low} – ${high}`;
}

function TierBadge({ r }: { r: LibraryRow }) {
  if (r.verifiedId)
    return <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-300">Verified pick</span>;
  if (r.cloudOnly)
    return <span className="rounded-full bg-sky-500/10 px-2 py-0.5 text-xs font-medium text-sky-300">Cloud only</span>;
  return (
    <span className="rounded-full border border-dashed border-neutral-700 px-2 py-0.5 text-xs font-medium text-neutral-400">
      Auto-synced
    </span>
  );
}

function Caps({ r }: { r: LibraryRow }) {
  const caps = [
    r.tools && "Tools",
    r.vision && "Vision",
    r.thinking && "Reasoning",
    r.audio && "Audio",
    r.embedding && "Embedding",
  ].filter(Boolean) as string[];
  if (caps.length === 0) return <span className="text-sm text-neutral-500">Text</span>;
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

function CopyPull({ tag }: { tag: string }) {
  const [copied, setCopied] = useState(false);
  const cmd = `ollama pull ${tag}`;
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(cmd);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      aria-label={`Copy: ${cmd}`}
      className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs text-neutral-400 hover:bg-neutral-800 hover:text-neutral-50 ${FOCUS}`}
    >
      {copied ? <CheckIcon className="h-3.5 w-3.5 text-emerald-400" /> : <CopyIcon className="h-3.5 w-3.5" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function Detail({ r, syncedLabel, onOpenVerified }: { r: LibraryRow; syncedLabel: string; onOpenVerified: (id: string) => void }) {
  return (
    <div className="space-y-4 px-4 pb-5 pt-1 sm:px-5">
      <p className="max-w-3xl text-sm leading-relaxed text-neutral-300">{r.description}</p>
      <div className="overflow-hidden rounded-lg border border-neutral-800">
        <table className="w-full text-left text-sm">
          <thead className="bg-neutral-950/60 text-xs text-neutral-500">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">Pull command</th>
              <th scope="col" className="hidden px-3 py-2 font-medium sm:table-cell">Download</th>
              <th scope="col" className="hidden px-3 py-2 font-medium sm:table-cell">Context</th>
              <th scope="col" className="px-3 py-2"><span className="sr-only">Copy</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-800">
            {r.variants.map(([tag, size, context, isDefault]) => {
              const full = `${r.name}:${tag}`;
              return (
                <tr key={tag}>
                  <td className="px-3 py-1.5">
                    <code className="break-words font-mono text-neutral-200">ollama pull {full}</code>
                    {isDefault && <span className="ml-2 text-xs text-neutral-500">default</span>}
                    <span className="block text-xs text-neutral-500 sm:hidden">
                      {size ?? "Runs on Ollama cloud"} · {ctx(context)} context
                    </span>
                  </td>
                  <td className="hidden px-3 py-1.5 font-mono tabular-nums text-neutral-300 sm:table-cell">
                    {size ?? <span className="font-sans text-sky-300">Cloud</span>}
                  </td>
                  <td className="hidden px-3 py-1.5 font-mono tabular-nums text-neutral-300 sm:table-cell">{ctx(context)}</td>
                  <td className="px-2 py-1 text-right"><CopyPull tag={full} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-relaxed text-neutral-500">
          Copied from the Ollama library {syncedLabel}. We haven&rsquo;t checked this model by hand
          {r.memGb !== null ? `; ~${r.memGb} GB memory is our rough estimate for the smallest size` : ""}.
        </p>
        <div className="flex shrink-0 items-center gap-4 text-sm">
          {r.verifiedId && (
            <button
              type="button"
              onClick={() => onOpenVerified(r.verifiedId!)}
              className={`inline-flex min-h-10 items-center rounded-lg border border-emerald-500/40 px-3 text-sm font-medium text-emerald-300 hover:bg-emerald-500/10 ${FOCUS}`}
            >
              See our verified pick
            </button>
          )}
          <a
            href={`https://ollama.com/library/${r.name}`}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1 rounded text-neutral-400 underline decoration-neutral-700 underline-offset-2 hover:text-neutral-50 ${FOCUS}`}
          >
            Ollama page
            <ExternalLinkIcon className="h-3 w-3" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>
      </div>
    </div>
  );
}

const PAGE = 40;

export function LibraryList({
  rows,
  open,
  onToggle,
  onOpenVerified,
  syncedLabel,
}: {
  rows: LibraryRow[];
  open: string | null;
  onToggle: (name: string) => void;
  onOpenVerified: (id: string) => void;
  syncedLabel: string;
}) {
  const [limit, setLimit] = useState(PAGE);
  // Always show the open row, even if it sits past the current page.
  const openIndex = open ? rows.findIndex((r) => r.name === open) : -1;
  const shown = rows.slice(0, Math.max(limit, openIndex + 1));

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-[14px] border border-neutral-800 bg-neutral-900/40">
        <div className="hidden grid-cols-[minmax(0,2.4fr)_1.1fr_0.7fr_minmax(0,1.4fr)_0.7fr_1fr_24px] gap-4 border-b border-neutral-800 px-5 py-3 text-xs font-medium text-neutral-400 md:grid" aria-hidden="true">
          <span>Model</span>
          <span>Download</span>
          <span>Context</span>
          <span>Capabilities</span>
          <span>Pulls</span>
          <span>Status</span>
          <span />
        </div>
        <ul className="divide-y divide-neutral-800">
          {shown.map((r) => {
            const isOpen = open === r.name;
            return (
              <li key={r.name} id={`lib-${r.name}`} className={isOpen ? "bg-neutral-900/70" : ""}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`ld-${r.name}`}
                  onClick={() => onToggle(r.name)}
                  className={`grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-4 py-3.5 text-left transition-colors hover:bg-neutral-900 sm:px-5 md:grid-cols-[minmax(0,2.4fr)_1.1fr_0.7fr_minmax(0,1.4fr)_0.7fr_1fr_24px] ${FOCUS} focus-visible:-outline-offset-2`}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-mono text-sm font-semibold text-neutral-50">{r.name}</span>
                    <span className="block truncate text-xs text-neutral-400">{r.description}</span>
                  </span>
                  <span className="text-right md:hidden">
                    <TierBadge r={r} />
                  </span>
                  <span className="col-span-2 flex flex-wrap gap-x-3 text-xs text-neutral-400 md:hidden">
                    <span>{sizesLabel(r)}</span>
                    <span>{ctx(r.maxContext)} context</span>
                    <span>{r.pulls} pulls</span>
                    {r.tools && <span>Tools</span>}
                    {r.vision && <span>Vision</span>}
                  </span>
                  <span className="hidden font-mono text-sm tabular-nums text-neutral-200 md:block">{sizesLabel(r)}</span>
                  <span className="hidden font-mono text-sm tabular-nums text-neutral-200 md:block">{ctx(r.maxContext)}</span>
                  <span className="hidden md:block"><Caps r={r} /></span>
                  <span className="hidden text-sm tabular-nums text-neutral-300 md:block">{r.pulls}</span>
                  <span className="hidden md:block"><TierBadge r={r} /></span>
                  <ChevronDownIcon className={`hidden h-4 w-4 text-neutral-500 transition-transform md:block ${isOpen ? "rotate-180" : ""}`} />
                </button>
                {isOpen && (
                  <div id={`ld-${r.name}`} className="hds-rise">
                    <Detail r={r} syncedLabel={syncedLabel} onOpenVerified={onOpenVerified} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      {rows.length > shown.length && (
        <button
          type="button"
          onClick={() => setLimit((l) => l + PAGE * 2)}
          className={`inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-neutral-800 text-sm text-neutral-300 hover:bg-neutral-900 hover:text-neutral-50 ${FOCUS}`}
        >
          <ChevronDownIcon className="h-4 w-4" />
          Show more ({rows.length - shown.length} left)
        </button>
      )}
    </div>
  );
}
