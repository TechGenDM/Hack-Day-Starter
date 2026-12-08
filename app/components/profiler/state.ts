import type {
  AppleSiliconGeneration,
  HardwareProfile,
  OperatingSystem,
  UseCase,
} from "@/lib/types";

/**
 * Profiler UI state. Everything the person can set lives here, so it can be
 * encoded into the URL (reload keeps it, links are shareable) and turned into
 * the HardwareProfile the recommendation API expects.
 */
export type HardwareKind = "apple-silicon" | "nvidia" | "amd" | "cpu";

export interface ProfilerState {
  os: OperatingSystem;
  hw: HardwareKind;
  gen: AppleSiliconGeneration;
  vram: number;
  ram: number;
  disk: number;
  use: UseCase;
  tools: boolean;
  vision: boolean;
}

export const DEFAULT_STATE: ProfilerState = {
  os: "macos",
  hw: "apple-silicon",
  gen: "m3",
  vram: 8,
  ram: 16,
  disk: 50,
  use: "code",
  tools: false,
  vision: false,
};

export const OS_VALUES: OperatingSystem[] = ["macos", "windows", "linux"];
export const HW_VALUES: HardwareKind[] = ["apple-silicon", "nvidia", "amd", "cpu"];
export const GEN_VALUES: AppleSiliconGeneration[] = ["m1", "m2", "m3", "m4", "m5", "m6"];
export const USE_VALUES: UseCase[] = ["code", "chat", "summarization", "general"];

export const RAM_STOPS = [4, 8, 12, 16, 18, 24, 32, 36, 48, 64, 96, 128, 192];
export const DISK_STOPS = [10, 25, 50, 100, 250, 500, 1000];
export const VRAM_STOPS = [4, 6, 8, 10, 12, 16, 20, 24, 32, 48];

export const LIMITS = {
  ram: { min: 1, max: 1024 },
  disk: { min: 1, max: 100000 },
  vram: { min: 1, max: 192 },
} as const;

/** Hardware kinds that exist on each OS (Ollama has no NVIDIA/AMD path on macOS). */
export function hardwareFor(os: OperatingSystem): HardwareKind[] {
  return os === "macos" ? ["apple-silicon", "cpu"] : ["nvidia", "amd", "cpu"];
}

/** Keeps the state coherent after a change, e.g. switching to Windows from Apple silicon. */
export function normalize(s: ProfilerState): ProfilerState {
  const allowed = hardwareFor(s.os);
  return allowed.includes(s.hw) ? s : { ...s, hw: allowed[0] };
}

export function toProfile(s: ProfilerState): HardwareProfile {
  return {
    ramGb: s.ram,
    freeDiskSpaceGb: s.disk,
    os: s.os,
    // AMD and CPU both use the engine's conservative CPU-only path.
    gpuType: s.hw === "apple-silicon" ? "apple-silicon" : s.hw === "nvidia" ? "nvidia" : "none",
    gpuVramGb: s.hw === "nvidia" ? s.vram : null,
    appleSiliconGeneration: s.hw === "apple-silicon" ? s.gen : null,
    useCase: s.use,
    requiredCapabilities: {
      ...(s.tools && { tools: true }),
      ...(s.vision && { vision: true }),
    },
  };
}

function clampNum(v: string | null, lim: { min: number; max: number }): number | undefined {
  if (v === null) return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= lim.min && n <= lim.max ? n : undefined;
}

function pick<T extends string>(v: string | null, values: readonly T[]): T | undefined {
  return v !== null && (values as readonly string[]).includes(v) ? (v as T) : undefined;
}

/** Reads only the keys present and valid in the URL; the rest stay undefined. */
export function fromSearch(search: string): Partial<ProfilerState> {
  const p = new URLSearchParams(search);
  const out: Partial<ProfilerState> = {
    os: pick(p.get("os"), OS_VALUES),
    hw: pick(p.get("hw"), HW_VALUES),
    gen: pick(p.get("gen"), GEN_VALUES),
    vram: clampNum(p.get("vram"), LIMITS.vram),
    ram: clampNum(p.get("ram"), LIMITS.ram),
    disk: clampNum(p.get("disk"), LIMITS.disk),
    use: pick(p.get("use"), USE_VALUES),
    tools: p.has("tools") ? p.get("tools") === "1" : undefined,
    vision: p.has("vision") ? p.get("vision") === "1" : undefined,
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined));
}

export function toSearch(s: ProfilerState, model: string | null): string {
  const p = new URLSearchParams();
  p.set("os", s.os);
  p.set("hw", s.hw);
  if (s.hw === "apple-silicon") p.set("gen", s.gen);
  if (s.hw === "nvidia") p.set("vram", String(s.vram));
  p.set("ram", String(s.ram));
  p.set("disk", String(s.disk));
  p.set("use", s.use);
  if (s.tools) p.set("tools", "1");
  if (s.vision) p.set("vision", "1");
  if (model) p.set("model", model);
  return p.toString();
}
