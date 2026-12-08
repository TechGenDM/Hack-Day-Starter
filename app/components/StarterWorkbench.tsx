"use client";

import { useEffect, useRef, useState } from "react";
import JSZip from "jszip";
import type { AgentAvailability } from "@/lib/recommendation-insights";
import type { StarterProjectResult } from "@/lib/starter/types";
import type { ModelEntry, StarterType } from "@/lib/types";
import { Callout } from "./ui/Callout";
import { CodePreview } from "./CodePreview";
import { Card } from "./ui/Card";
import { AlertTriangleIcon, CheckIcon, CopyIcon, SpinnerIcon } from "./ui/Icons";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";
const BTN_PRIMARY = `inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${FOCUS}`;
const BTN_SECONDARY = `inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-lg border border-neutral-700 bg-neutral-900 px-4 text-sm font-medium text-neutral-200 transition-colors hover:bg-neutral-800 cursor-pointer ${FOCUS}`;

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  function copy(key: string, text: string) {
    void navigator.clipboard?.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied((c) => (c === key ? null : c)), 2000);
  }
  return { copied, copy };
}

function DownloadIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

export interface StarterWorkbenchProps {
  selectedModel: ModelEntry;
  selectedAgent: AgentAvailability | null;
  explanation?: string;
}

const TEMPLATES: { value: StarterType; title: string; tag: string; body: string }[] = [
  {
    value: "chat",
    title: "Local Chat",
    tag: "Any model",
    body: "A streaming terminal chat with conversation history, talking to your local Ollama.",
  },
  {
    value: "agent",
    title: "Tool-calling Agent",
    tag: "Agent loop",
    body: "An agent that plans, calls a safe calculator tool, and loops until it has the answer.",
  },
];

export function StarterWorkbench({ selectedModel, selectedAgent, explanation }: StarterWorkbenchProps) {
  // Chat works with every model, so it is built as soon as the panel opens.
  const [starter, setStarter] = useState<StarterType | null>("chat");
  const [isGenerating, setIsGenerating] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [project, setProject] = useState<StarterProjectResult | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const { copied, copy } = useCopy();
  const request = useRef(0);
  const agentOk = selectedModel.capabilities.tools === true;

  // Generation is deterministic and fast, so choosing a template generates it right away.
  function generate(type: StarterType) {
    setStarter(type);
    setIsGenerating(true);
    setError(null);
    setProject(null);
    setDownloadError(null);
    setAnnouncement(`Building the ${type === "chat" ? "Local Chat" : "Tool-calling Agent"} starter…`);
    void build(type);
  }

  async function build(type: StarterType) {
    const id = ++request.current;
    try {
      const res = await fetch("/api/starter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modelId: selectedModel.id, starterType: type, explanation }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Could not build the starter project.");
      if (id !== request.current) return;
      setProject(data.result);
      setAnnouncement(`Starter ready: ${data.result.projectName}, ${data.result.files.length} files.`);
    } catch (err: unknown) {
      if (id !== request.current) return;
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      setError(msg);
      setAnnouncement(`Could not build the starter: ${msg}`);
    } finally {
      if (id === request.current) setIsGenerating(false);
    }
  }

  // The parent remounts this panel (key = model id) when the model changes.
  useEffect(() => {
    void build("chat");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function download() {
    if (!project) return;
    setIsDownloading(true);
    setDownloadError(null);
    try {
      const zip = new JSZip();
      for (const file of project.files) zip.file(file.path, file.content);
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${project.projectName}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setAnnouncement(`Downloaded ${project.projectName}.zip`);
    } catch (err: unknown) {
      setDownloadError(`Could not build the ZIP file: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsDownloading(false);
    }
  }

  const commands = project
    ? [
        { key: "cd", label: "Open the folder", cmd: `cd ${project.projectName}` },
        { key: "pull", label: "Get the model", cmd: `ollama pull ${selectedModel.ollamaTag}` },
        { key: "install", label: "Install", cmd: "npm install" },
        { key: "run", label: "Run it", cmd: "npm run dev" },
      ]
    : [];
  const allCommands = commands.map((c) => c.cmd).join(" && ");

  return (
    <Card
      elevated
      id="selected-model-section"
      aria-labelledby="starter-heading"
      role="region"
      className="hds-rise mt-10 w-full scroll-mt-20 space-y-6 p-5 sm:p-7"
    >
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>

      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Your starter</p>
        <h2 id="starter-heading" className="mt-1 text-2xl font-semibold tracking-tight text-neutral-50">
          Build with {selectedModel.displayName}
        </h2>
        <p className="mt-1 text-sm text-neutral-400">
          A ready-to-run Node.js + TypeScript project wired to{" "}
          <code className="font-mono text-emerald-300">{selectedModel.ollamaTag}</code>, with zero runtime dependencies.
        </p>
      </header>

      <div role="radiogroup" aria-label="Starter template" className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {TEMPLATES.map((t) => {
          const disabled = t.value === "agent" && !agentOk;
          const selected = starter === t.value;
          return (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              onClick={() => !selected && generate(t.value)}
              className={`rounded-[14px] border p-4 text-left transition-[border-color,background-color] duration-150 ${FOCUS} ${
                disabled
                  ? "cursor-not-allowed border-neutral-800 bg-neutral-950/40"
                  : selected
                  ? "cursor-pointer border-emerald-500/70 bg-emerald-500/10 shadow-[0_0_0_1px_rgba(16,185,129,0.35)]"
                  : "cursor-pointer border-neutral-800 bg-neutral-950/50 hover:border-neutral-700"
              }`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className={`text-sm font-semibold ${disabled ? "text-neutral-400" : "text-neutral-50"}`}>
                  {t.title}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    disabled ? "bg-neutral-800 text-amber-300" : "bg-neutral-800 text-neutral-300"
                  }`}
                >
                  {disabled ? "Not for this model" : t.tag}
                </span>
              </span>
              <span className="mt-1.5 block text-xs leading-relaxed text-neutral-400">
                {disabled ? (
                  <span className="flex items-start gap-1.5 text-amber-200/90">
                    <AlertTriangleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {selectedAgent?.reason}
                      {selectedAgent?.suggestion ? ` ${selectedAgent.suggestion}` : ""}
                    </span>
                  </span>
                ) : (
                  t.body
                )}
              </span>
            </button>
          );
        })}
      </div>

      {error && (
        <Callout variant="error" title="Could not build the starter">
          <p>{error}</p>
          {starter && (
            <button type="button" onClick={() => generate(starter)} className={`${BTN_SECONDARY} mt-3`}>
              Try again
            </button>
          )}
        </Callout>
      )}

      {isGenerating && (
        <p className="flex items-center gap-2.5 text-sm text-neutral-400" aria-busy="true">
          <SpinnerIcon className="h-4 w-4 animate-spin" aria-hidden="true" />
          Building your project…
        </p>
      )}

      {project && (
        <div className="hds-rise space-y-6">
          <div className="flex flex-col gap-4 rounded-[14px] border border-emerald-500/25 bg-emerald-500/5 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                <CheckIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                Ready to download
              </p>
              <p className="mt-1 break-all font-mono text-sm text-neutral-100">{project.projectName}.zip</p>
              <p className="mt-1 text-xs text-neutral-400">
                {project.files.length} files, zero runtime dependencies. Preview them below.
              </p>
            </div>
            <button type="button" onClick={download} disabled={isDownloading} className={BTN_PRIMARY}>
              {isDownloading ? (
                <SpinnerIcon className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <DownloadIcon />
              )}
              Download ZIP
            </button>
          </div>

          <CodePreview files={project.files} />

          {downloadError && (
            <Callout variant="error" title="Download failed">
              <p>{downloadError}</p>
              <button type="button" onClick={download} className={`${BTN_SECONDARY} mt-3`}>
                Try again
              </button>
            </Callout>
          )}

          <div>
            <div className="mb-2.5 flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-neutral-100">Then run, from where you unzipped it</h3>
              <button
                type="button"
                onClick={() => copy("all", allCommands)}
                className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-neutral-300 hover:bg-neutral-800 hover:text-neutral-50 ${FOCUS}`}
              >
                {copied === "all" ? (
                  <CheckIcon className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                ) : (
                  <CopyIcon className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copied === "all" ? "Copied all" : "Copy all"}
              </button>
            </div>
            <ol className="divide-y divide-neutral-800 overflow-hidden rounded-[14px] border border-neutral-800 bg-neutral-950">
              {commands.map((c, i) => (
                <li key={c.key} className="flex items-center gap-3 px-3.5 py-2.5">
                  <span className="w-4 shrink-0 font-mono text-xs text-neutral-600">{i + 1}</span>
                  <code className="min-w-0 flex-1 break-all font-mono text-sm text-neutral-200">
                    <span className="select-none text-neutral-600">$ </span>
                    {c.cmd}
                  </code>
                  <span className="hidden shrink-0 text-xs text-neutral-500 sm:inline">{c.label}</span>
                  <button
                    type="button"
                    onClick={() => copy(c.key, c.cmd)}
                    aria-label={`Copy: ${c.cmd}`}
                    className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-neutral-400 hover:bg-neutral-800 hover:text-neutral-50 ${FOCUS}`}
                  >
                    {copied === c.key ? (
                      <CheckIcon className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    ) : (
                      <CopyIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </li>
              ))}
            </ol>
            <p className="mt-2.5 text-xs text-neutral-500">
              Needs <a className="underline decoration-neutral-600 underline-offset-2 hover:text-neutral-300" href="https://ollama.com/download" target="_blank" rel="noopener noreferrer">Ollama</a> and Node.js 18+. The starter checks both and tells you what&rsquo;s missing.
            </p>
          </div>
        </div>
      )}
    </Card>
  );
}
