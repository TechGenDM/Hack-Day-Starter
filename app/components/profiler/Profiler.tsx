"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { describeProfile, getAgentAvailability, getFitLabel } from "@/lib/recommendation-insights";
import type { ModelEntry, Recommendation } from "@/lib/types";
import {
  RecommendationEmptyState,
  RecommendationError,
  RecommendationResults,
} from "../RecommendationResults";
import { StarterWorkbench } from "../StarterWorkbench";
import { CheckIcon, SpinnerIcon } from "../ui/Icons";
import { detectHardware, type Detection } from "./detect";
import { ProfileInputs } from "./ProfileInputs";
import {
  DEFAULT_STATE,
  fromSearch,
  normalize,
  toProfile,
  toSearch,
  type ProfilerState,
} from "./state";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";

function ShareIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

/**
 * The Profiler: inputs on the left, live results on the right (stacked on
 * phones), then the starter for the chosen model. Results refresh as inputs
 * change; state is mirrored into the URL so reloads and shared links keep it.
 */
export function Profiler() {
  const [state, setState] = useState<ProfilerState>(DEFAULT_STATE);
  const [ready, setReady] = useState(false);
  const [detection, setDetection] = useState<Detection | null>(null);
  const [results, setResults] = useState<Recommendation[] | null>(null);
  const [resultsFor, setResultsFor] = useState<ProfilerState | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<ModelEntry | null>(null);
  const [copiedTag, setCopiedTag] = useState<string | null>(null);
  const [shared, setShared] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [resultsVisible, setResultsVisible] = useState(false);
  const pendingModel = useRef<string | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  // 1. Start from the URL if it has a profile, otherwise from detection.
  useEffect(() => {
    const fromUrl = fromSearch(window.location.search);
    pendingModel.current = new URLSearchParams(window.location.search).get("model");
    const hasUrlProfile = Object.keys(fromUrl).length > 0;
    const detected = hasUrlProfile ? null : detectHardware();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from browser-only APIs
    setState(normalize({ ...DEFAULT_STATE, ...(detected?.values ?? {}), ...fromUrl }));
    setDetection(detected);
    setReady(true);
  }, []);

  // 2. Live results: debounce input changes, cancel stale requests.
  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/recommend", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(toProfile(state)),
          signal: controller.signal,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Could not load recommendations.");
        const recs: Recommendation[] = data.recommendations;
        setResults(recs);
        setResultsFor(state);
        // Keep the chosen model if it still fits; pick up ?model= on first load.
        setSelectedModel((current) => {
          const wanted = pendingModel.current ?? current?.id;
          pendingModel.current = null;
          return recs.find((r) => r.model.id === wanted)?.model ?? null;
        });
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Could not load recommendations.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 220);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [state, ready, retryKey]);

  // Hide the phone "best match" bar while the results are already on screen.
  useEffect(() => {
    const el = resultsRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setResultsVisible(e.isIntersecting), { rootMargin: "0px 0px -30% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // 3. Mirror state into the URL (no history entries per tweak).
  useEffect(() => {
    if (!ready) return;
    const qs = toSearch(state, selectedModel?.id ?? null);
    window.history.replaceState(null, "", `${window.location.pathname}?${qs}`);
  }, [state, selectedModel, ready]);

  function update(patch: Partial<ProfilerState>) {
    setState((s) => normalize({ ...s, ...patch }));
  }

  function handleSelect(model: ModelEntry) {
    setSelectedModel(model);
    requestAnimationFrame(() =>
      document.getElementById("selected-model-section")?.scrollIntoView({ behavior: "smooth", block: "start" })
    );
  }

  function handleCopy(tag: string) {
    void navigator.clipboard?.writeText(`ollama pull ${tag}`);
    setCopiedTag(tag);
    setTimeout(() => setCopiedTag(null), 2000);
  }

  function handleShare() {
    void navigator.clipboard?.writeText(window.location.href);
    setShared(true);
    setTimeout(() => setShared(false), 2000);
  }

  function editProfile() {
    document.getElementById("profiler-inputs")?.scrollIntoView({ behavior: "smooth", block: "start" });
    document.querySelector<HTMLElement>("#profiler-inputs input")?.focus({ preventScroll: true });
  }

  const profile = useMemo(() => toProfile(resultsFor ?? state), [resultsFor, state]);
  const top = results?.[0];
  const stale = loading && results !== null;

  const announcement = !results
    ? ""
    : results.length === 0
    ? "No verified models fit this hardware."
    : `Best match: ${results[0].model.displayName}, fit ${getFitLabel(results[0].compatibilityLevel)}.`;

  const selectedAgent = selectedModel
    ? getAgentAvailability(
        selectedModel,
        (results ?? []).map((r, i) => ({ rank: i + 1, model: r.model })).filter((r) => r.model.id !== selectedModel.id)
      )
    : null;

  return (
    <div className="w-full">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8">
        <div id="profiler-inputs" className="scroll-mt-20">
          <ProfileInputs state={state} onChange={update} detection={detection} />
        </div>

        <section aria-labelledby="results-heading" className="min-w-0 scroll-mt-20 lg:sticky lg:top-20 lg:self-start" ref={resultsRef} id="results">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="results-heading" className="flex items-center gap-2.5 text-base font-semibold text-neutral-50">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/15 font-mono text-xs font-semibold text-emerald-400">
                  3
                </span>
                Your model
                {loading && <SpinnerIcon className="h-3.5 w-3.5 animate-spin text-neutral-500" aria-hidden="true" />}
              </h2>
              <p className="mt-1 text-xs text-neutral-400">{describeProfile(profile)}</p>
            </div>
            {results && results.length > 0 && (
              <button
                type="button"
                onClick={handleShare}
                className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-neutral-800 px-3 text-xs font-medium text-neutral-300 hover:border-neutral-700 hover:text-neutral-50 ${FOCUS}`}
              >
                {shared ? <CheckIcon className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" /> : <ShareIcon />}
                {shared ? "Link copied" : "Share"}
              </button>
            )}
          </div>

          <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
            {announcement}
          </div>

          {error && (
            <RecommendationError
              message={error}
              canRetry
              onRetry={() => setRetryKey((k) => k + 1)}
              onEditProfile={editProfile}
            />
          )}

          {!results && !error && (
            <div className="space-y-3" aria-busy="true" aria-label="Loading recommendations">
              <div className="h-80 animate-pulse rounded-[14px] border border-neutral-800 bg-neutral-900/60" />
              <div className="h-24 animate-pulse rounded-[14px] border border-neutral-800 bg-neutral-900/40" />
            </div>
          )}

          <div className={`transition-opacity duration-200 ${stale ? "opacity-60" : "opacity-100"}`}>
            {results && results.length > 0 && (
              <RecommendationResults
                results={results}
                profile={profile}
                selectedModelId={selectedModel?.id ?? null}
                copiedTag={copiedTag}
                onSelect={handleSelect}
                onCopy={handleCopy}
              />
            )}
            {results && results.length === 0 && (
              <RecommendationEmptyState profile={profile} onEditProfile={editProfile} />
            )}
          </div>
        </section>
      </div>

      {selectedModel && (
        <StarterWorkbench
          key={selectedModel.id}
          selectedModel={selectedModel}
          selectedAgent={selectedAgent}
          explanation={results?.find((r) => r.model.id === selectedModel.id)?.explanation}
        />
      )}

      {/* Phone: keep the answer one tap away while editing inputs. */}
      {top && !selectedModel && !resultsVisible && (
        <a
          href="#results"
          className="fixed inset-x-3 bottom-3 z-30 flex min-h-12 items-center justify-between gap-3 rounded-[14px] border border-emerald-500/30 bg-neutral-900/95 px-4 text-sm shadow-[0_10px_30px_-10px_rgba(0,0,0,0.8)] backdrop-blur lg:hidden"
        >
          <span className="min-w-0 truncate text-neutral-300">
            Best match: <strong className="font-semibold text-neutral-50">{top.model.displayName}</strong>
          </span>
          <span className="shrink-0 font-medium text-emerald-400">See it ↓</span>
        </a>
      )}
    </div>
  );
}
