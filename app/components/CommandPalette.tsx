"use client";

import { useRouter, usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { toggleTheme, useTheme } from "./theme";

export type PaletteModel = { id: string; name: string; detail: string };

type Item = {
  key: string;
  group: "Pages" | "Models" | "Actions";
  label: string;
  hint?: string;
  terms: string;
  run: () => void;
};

const PAGES = [
  { href: "/", label: "Profiler", hint: "Find the best model for your machine" },
  { href: "/model-registry", label: "Model Registry", hint: "Every verified model, searchable" },
  { href: "/ollama-hardware-guide", label: "Hardware Guide", hint: "How much memory you need" },
  { href: "/ollama-tool-calling", label: "Tool Calling", hint: "Build a local agent" },
  { href: "/how-it-works", label: "How It Works", hint: "The sizing math, step by step" },
];

const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const noop = () => () => {};

/** Rank: label starts with query > a word starts with it > contains it > all words appear. */
function score(item: Item, q: string): number {
  if (!q) return 1;
  const label = item.label.toLowerCase();
  if (label.startsWith(q)) return 4;
  if (label.split(/[\s-]+/).some((w) => w.startsWith(q))) return 3;
  const hay = `${label} ${item.terms}`;
  if (hay.includes(q)) return 2;
  return q.split(/\s+/).every((w) => hay.includes(w)) ? 1 : 0;
}

export function CommandPalette({ models }: { models: PaletteModel[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const listId = useId();
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const mac = useSyncExternalStore(noop, isMac, () => true);

  const show = useCallback(() => {
    returnFocus.current = document.activeElement as HTMLElement | null;
    setQuery("");
    setActive(0);
    setOpen(true);
  }, []);
  const close = useCallback(() => {
    setOpen(false);
    returnFocus.current?.focus?.();
  }, []);

  // Cmd/Ctrl+K from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) close();
        else show();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, show, close]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const items = useMemo<Item[]>(() => {
    const go = (href: string) => () => {
      setOpen(false);
      router.push(href);
    };
    const openModel = (id: string) => () => {
      setOpen(false);
      if (pathname === "/model-registry") {
        window.location.hash = id;
        window.location.reload();
      } else {
        router.push(`/model-registry#${encodeURIComponent(id)}`);
      }
    };
    return [
      ...PAGES.map((p) => ({
        key: `page:${p.href}`,
        group: "Pages" as const,
        label: p.label,
        hint: p.hint,
        terms: p.hint.toLowerCase(),
        run: go(p.href),
      })),
      ...models.map((m) => ({
        key: `model:${m.id}`,
        group: "Models" as const,
        label: m.name,
        hint: m.detail,
        terms: `${m.id} ${m.detail}`.toLowerCase(),
        run: openModel(m.id),
      })),
      {
        key: "action:theme",
        group: "Actions" as const,
        label: theme === "light" ? "Switch to dark theme" : "Switch to light theme",
        terms: "theme dark light mode appearance colour color",
        run: () => {
          toggleTheme();
          setOpen(false);
        },
      },
      {
        key: "action:copy",
        group: "Actions" as const,
        label: "Copy link to this page",
        terms: "share url copy link",
        run: () => {
          void navigator.clipboard?.writeText(window.location.href);
          setOpen(false);
        },
      },
    ];
  }, [models, pathname, router, theme]);

  const q = query.trim().toLowerCase();
  const results = useMemo(() => {
    const scored = items
      .map((item, i) => ({ item, s: score(item, q), i }))
      .filter((r) => r.s > 0);
    if (q) scored.sort((a, b) => b.s - a.s || a.i - b.i);
    // With no query, keep the list short: pages, a few models, actions.
    const list = q
      ? scored
      : scored.filter((r) => r.item.group !== "Models" || r.i < PAGES.length + 5);
    return list.map((r) => r.item);
  }, [items, q]);

  const current = Math.min(active, Math.max(results.length - 1, 0));

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${current}"]`)?.scrollIntoView({ block: "nearest" });
  }, [current]);

  const onInputKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((current + 1) % Math.max(results.length, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((current - 1 + results.length) % Math.max(results.length, 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      results[current]?.run();
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  };

  let lastGroup = "";

  return (
    <>
      <button
        type="button"
        onClick={show}
        aria-label="Search pages and models"
        aria-keyshortcuts={mac ? "Meta+K" : "Control+K"}
        className="inline-flex h-9 items-center gap-2 rounded-md text-neutral-400 transition-colors hover:bg-neutral-900 hover:text-neutral-50 max-lg:w-9 max-lg:justify-center lg:border lg:border-neutral-800 lg:bg-neutral-900/60 lg:pl-2.5 lg:pr-1.5 lg:text-[13px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
      >
        <SearchIcon />
        <span className="hidden lg:inline">Search</span>
        <kbd className="hidden rounded border border-neutral-800 px-1.5 font-sans text-[11px] text-neutral-500 lg:inline">
          {mac ? "⌘K" : "Ctrl K"}
        </kbd>
      </button>

      {open &&
        mounted &&
        createPortal(
          <div className="fixed inset-0 z-[60] flex items-start justify-center px-3 pt-[12vh] sm:pt-[15vh]">
            <div className="hds-fade absolute inset-0 bg-neutral-950/70 backdrop-blur-sm" onClick={close} aria-hidden="true" />
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Search"
              className="hds-pop relative w-full max-w-xl overflow-hidden rounded-xl border border-neutral-800 bg-neutral-900 shadow-2xl shadow-black/40"
            >
              <div className="flex items-center gap-3 border-b border-neutral-800 px-4">
                <SearchIcon className="h-4 w-4 shrink-0 text-neutral-500" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                  }}
                  onKeyDown={onInputKey}
                  role="combobox"
                  aria-expanded="true"
                  aria-controls={listId}
                  aria-activedescendant={results[current] ? `${listId}-${current}` : undefined}
                  aria-autocomplete="list"
                  placeholder="Search pages, models and actions"
                  className="h-14 w-full bg-transparent text-base text-neutral-100 placeholder:text-neutral-500 focus:outline-none sm:text-[15px]"
                />
                <button
                  type="button"
                  onClick={close}
                  className="shrink-0 rounded border border-neutral-800 px-1.5 py-0.5 text-[11px] text-neutral-500 hover:text-neutral-200"
                >
                  Esc
                </button>
              </div>

              <ul ref={listRef} id={listId} role="listbox" aria-label="Results" className="max-h-[min(60vh,420px)] overflow-y-auto p-2">
                {results.length === 0 && (
                  <li className="px-3 py-8 text-center text-sm text-neutral-500">No pages or models match “{query}”.</li>
                )}
                {results.map((item, i) => {
                  const heading = item.group !== lastGroup ? item.group : null;
                  lastGroup = item.group;
                  const isActive = i === current;
                  return (
                    <li key={item.key} role="presentation">
                      {heading && (
                        <div role="presentation" className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500 first:pt-1">
                          {heading}
                        </div>
                      )}
                      <div
                        id={`${listId}-${i}`}
                        data-index={i}
                        role="option"
                        aria-selected={isActive}
                        onMouseMove={() => active !== i && setActive(i)}
                        onClick={() => item.run()}
                        className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm ${
                          isActive ? "bg-emerald-500/10 text-neutral-50" : "text-neutral-300"
                        }`}
                      >
                        <span className="truncate font-medium">{item.label}</span>
                        {item.hint && <span className="truncate text-xs text-neutral-500">{item.hint}</span>}
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="hidden items-center gap-4 border-t border-neutral-800 px-4 py-2 text-[11px] text-neutral-500 sm:flex">
                <span>↑↓ to move</span>
                <span>Enter to open</span>
                <span>Esc to close</span>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

function SearchIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}
