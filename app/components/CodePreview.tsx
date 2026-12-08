"use client";

import { useMemo, useState } from "react";
import type { StarterFile } from "@/lib/starter/types";
import { CheckIcon, CopyIcon } from "./ui/Icons";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";

type Tok = { t: "kw" | "str" | "com" | "num" | "fn" | "plain"; v: string };

const KEYWORDS = new Set(
  "import export from const let var function return if else for while of in new await async try catch finally throw type interface extends implements class default true false null undefined as typeof void break continue switch case".split(
    " "
  )
);

/**
 * Tiny, dependency-free highlighter for the starter's TypeScript, JSON and
 * Markdown. Produces tokens rendered as React nodes (no innerHTML).
 */
function tokenize(src: string, lang: string): Tok[] {
  if (lang === "md") {
    return src.split(/(^#.*$)/gm).map((part): Tok =>
      part.startsWith("#") ? { t: "kw", v: part } : { t: "plain", v: part }
    );
  }
  const re =
    /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)(?=\s*\()|([A-Za-z_$][\w$]*)/g;
  const out: Tok[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    if (m.index > last) out.push({ t: "plain", v: src.slice(last, m.index) });
    if (m[1]) out.push({ t: "com", v: m[1] });
    else if (m[2]) out.push({ t: "str", v: m[2] });
    else if (m[3]) out.push({ t: "num", v: m[3] });
    else if (m[4]) out.push({ t: KEYWORDS.has(m[4]) ? "kw" : "fn", v: m[4] });
    else if (m[5]) out.push({ t: KEYWORDS.has(m[5]) ? "kw" : "plain", v: m[5] });
    last = re.lastIndex;
  }
  if (last < src.length) out.push({ t: "plain", v: src.slice(last) });
  return out;
}

const COLOR: Record<Tok["t"], string> = {
  kw: "text-emerald-300",
  str: "text-amber-200",
  com: "text-neutral-500 italic",
  num: "text-sky-300",
  fn: "text-neutral-50",
  plain: "",
};

function langOf(path: string) {
  if (path.endsWith(".md")) return "md";
  if (path.endsWith(".json")) return "json";
  if (path.endsWith(".ts")) return "ts";
  return "text";
}

export function CodePreview({ files }: { files: StarterFile[] }) {
  // Open on the entry point when there is one.
  const initial = files.find((f) => f.path === "src/index.ts")?.path ?? files[0]?.path;
  const [path, setPath] = useState(initial);
  const [copied, setCopied] = useState(false);
  const file = files.find((f) => f.path === path) ?? files[0];
  const tokens = useMemo(() => (file ? tokenize(file.content, langOf(file.path)) : []), [file]);
  if (!file) return null;
  const lines = file.content.split("\n").length;

  return (
    <div className="overflow-hidden rounded-[14px] border border-neutral-800 bg-neutral-950">
      <div className="flex items-center justify-between gap-2 border-b border-neutral-800 bg-neutral-900/60 pr-2">
        <div role="tablist" aria-label="Project files" className="flex min-w-0 overflow-x-auto [scrollbar-width:none]">
          {files.map((f) => (
            <button
              key={f.path}
              role="tab"
              type="button"
              aria-selected={f.path === file.path}
              onClick={() => setPath(f.path)}
              className={`shrink-0 border-b-2 px-3.5 py-2.5 font-mono text-xs transition-colors ${FOCUS} ${
                f.path === file.path
                  ? "border-emerald-400 text-neutral-50"
                  : "border-transparent text-neutral-400 hover:text-neutral-200"
              }`}
            >
              {f.path}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(file.content);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
          aria-label={`Copy ${file.path}`}
          className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs text-neutral-400 hover:bg-neutral-800 hover:text-neutral-50 ${FOCUS}`}
        >
          {copied ? <CheckIcon className="h-3.5 w-3.5 text-emerald-400" /> : <CopyIcon className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <div role="tabpanel" aria-label={file.path} className="flex max-h-[420px] overflow-auto text-[13px] leading-6">
        <pre aria-hidden="true" className="sticky left-0 select-none border-r border-neutral-900 bg-neutral-950 px-3 py-3 text-right font-mono text-neutral-600">
          {Array.from({ length: lines }, (_, i) => i + 1).join("\n")}
        </pre>
        <pre className="min-w-0 flex-1 px-4 py-3 font-mono text-neutral-300">
          <code>
            {tokens.map((tok, i) =>
              tok.t === "plain" ? tok.v : (
                <span key={i} className={COLOR[tok.t]}>
                  {tok.v}
                </span>
              )
            )}
          </code>
        </pre>
      </div>
    </div>
  );
}
