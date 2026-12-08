"use client";

import type { ReactNode } from "react";
import { ChoiceGroup, SizeSlider, Switch } from "../ui/Choice";
import { Card } from "../ui/Card";
import {
  DISK_STOPS,
  GEN_VALUES,
  LIMITS,
  RAM_STOPS,
  VRAM_STOPS,
  hardwareFor,
  type HardwareKind,
  type ProfilerState,
} from "./state";
import type { Detection } from "./detect";

const HW_LABEL: Record<HardwareKind, string> = {
  "apple-silicon": "Apple silicon",
  nvidia: "NVIDIA",
  amd: "AMD",
  cpu: "CPU only",
};

const icon = (d: ReactNode) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
);

const USE_OPTIONS = [
  { value: "code" as const, label: "Code", description: "Write, explain and fix code", icon: icon(<><polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" /></>) },
  { value: "chat" as const, label: "Chat", description: "An assistant you talk to", icon: icon(<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />) },
  { value: "summarization" as const, label: "Writing", description: "Summarize and draft text", icon: icon(<><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></>) },
  { value: "general" as const, label: "General", description: "A bit of everything", icon: icon(<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>) },
];

function StepHeading({ n, title, aside }: { n: number; title: string; aside?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2.5 text-base font-semibold text-neutral-50">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/15 font-mono text-xs font-semibold text-emerald-400">
          {n}
        </span>
        {title}
      </h2>
      {aside}
    </div>
  );
}

export function ProfileInputs({
  state,
  onChange,
  detection,
}: {
  state: ProfilerState;
  onChange: (patch: Partial<ProfilerState>) => void;
  detection: Detection | null;
}) {
  const memoryLabel = state.hw === "apple-silicon" ? "Unified memory" : "System memory (RAM)";

  return (
    <div className="space-y-4">
      <Card className="space-y-5 p-5 sm:p-6">
        <StepHeading n={1} title="Your machine" />

        {detection && (
          <p className="flex items-start gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs leading-relaxed text-emerald-200">
            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" aria-hidden="true" />
            <span>
              Detected <strong className="font-semibold text-emerald-100">{detection.summary}</strong>. Change anything
              that&rsquo;s wrong. Your browser can&rsquo;t see your memory, so set that below.
            </span>
          </p>
        )}

        <div className="space-y-2">
          <span className="block text-sm font-medium text-neutral-100">Operating system</span>
          <ChoiceGroup
            name="os"
            label="Operating system"
            value={state.os}
            onChange={(os) => onChange({ os })}
            columns="grid grid-cols-3 gap-2"
            options={[
              { value: "macos", label: "macOS" },
              { value: "windows", label: "Windows" },
              { value: "linux", label: "Linux" },
            ]}
          />
        </div>

        <div className="space-y-2">
          <span className="block text-sm font-medium text-neutral-100">Graphics</span>
          <ChoiceGroup
            name="hw"
            label="Graphics"
            value={state.hw}
            onChange={(hw) => onChange({ hw })}
            columns={`grid gap-2 ${state.os === "macos" ? "grid-cols-2" : "grid-cols-3"}`}
            options={hardwareFor(state.os).map((v) => ({ value: v, label: HW_LABEL[v] }))}
          />
          {state.hw === "amd" && (
            <p className="text-xs leading-relaxed text-neutral-400">
              Ollama runs on AMD GPUs, but these picks use conservative CPU-safe sizing until AMD offload is benchmarked.
            </p>
          )}
          {state.hw === "cpu" && (
            <p className="text-xs leading-relaxed text-neutral-400">
              No dedicated GPU, or integrated graphics. Smaller models will feel fastest.
            </p>
          )}
        </div>

        {state.hw === "apple-silicon" && (
          <div className="space-y-2">
            <span className="block text-sm font-medium text-neutral-100">Chip</span>
            <ChoiceGroup
              name="gen"
              label="Apple silicon chip"
              value={state.gen}
              onChange={(gen) => onChange({ gen })}
              columns="grid grid-cols-6 gap-1.5"
              options={GEN_VALUES.map((g) => ({ value: g, label: g.toUpperCase() }))}
            />
          </div>
        )}

        {state.hw === "nvidia" && (
          <SizeSlider
            id="vram"
            label="GPU memory (VRAM)"
            stops={VRAM_STOPS}
            value={state.vram}
            onChange={(vram) => onChange({ vram })}
            min={LIMITS.vram.min}
            max={LIMITS.vram.max}
            hint={`Needs NVIDIA driver ${state.os === "windows" ? "551.61+" : "550+"}.`}
          />
        )}

        <SizeSlider
          id="ram"
          label={memoryLabel}
          stops={RAM_STOPS}
          value={state.ram}
          onChange={(ram) => onChange({ ram })}
          min={LIMITS.ram.min}
          max={LIMITS.ram.max}
          hint={
            state.os === "macos"
              ? "Apple menu → About This Mac shows it."
              : state.os === "windows"
              ? "Settings → System → About shows installed RAM."
              : "Run free -h in a terminal."
          }
        />

        <SizeSlider
          id="disk"
          label="Free disk space"
          stops={DISK_STOPS}
          value={state.disk}
          onChange={(disk) => onChange({ disk })}
          min={LIMITS.disk.min}
          max={LIMITS.disk.max}
          hint="Each model needs its download size plus a 1.5 GB buffer."
        />
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <StepHeading n={2} title="What you're building" />
        <ChoiceGroup
          name="use"
          label="What you're building"
          variant="card"
          value={state.use}
          onChange={(use) => onChange({ use })}
          options={USE_OPTIONS}
        />
        <div className="divide-y divide-neutral-800 border-t border-neutral-800 pt-2">
          <Switch
            id="need-tools"
            label="Needs tool calling"
            description="For agents that call functions"
            checked={state.tools}
            onChange={(tools) => onChange({ tools })}
          />
          <Switch
            id="need-vision"
            label="Needs vision"
            description="Understands images you send it"
            checked={state.vision}
            onChange={(vision) => onChange({ vision })}
          />
        </div>
      </Card>
    </div>
  );
}
