import type { AppleSiliconGeneration } from "@/lib/types";
import type { ProfilerState } from "./state";

export interface Detection {
  values: Partial<ProfilerState>;
  /** Short human summary, e.g. "macOS · Apple M2". */
  summary: string;
}

// Typical VRAM for common NVIDIA cards, used only as a starting guess.
const NVIDIA_VRAM: [RegExp, number][] = [
  [/5090/, 32], [/5080/, 16], [/5070 ?ti/i, 16], [/5070/, 12], [/5060/, 8],
  [/4090/, 24], [/4080/, 16], [/4070 ?ti/i, 12], [/4070/, 12], [/4060 ?ti/i, 8], [/4060/, 8],
  [/3090/, 24], [/3080 ?ti/i, 12], [/3080/, 10], [/3070/, 8], [/3060 ?ti/i, 8], [/3060/, 12],
  [/2080/, 8], [/2070/, 8], [/2060/, 6], [/1660/, 6], [/1080/, 8],
];

function gpuRenderer(): string {
  try {
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl") ?? canvas.getContext("experimental-webgl")) as WebGLRenderingContext | null;
    if (!gl) return "";
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const r = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    return typeof r === "string" ? r : "";
  } catch {
    return "";
  }
}

/**
 * Best-effort guess at the visitor's OS and GPU from the browser. Memory and
 * disk cannot be read reliably from a browser, so they are never guessed.
 */
export function detectHardware(): Detection | null {
  if (typeof navigator === "undefined") return null;
  const uaData = (navigator as Navigator & { userAgentData?: { platform?: string; mobile?: boolean } }).userAgentData;
  const ua = navigator.userAgent;
  const platform = uaData?.platform ?? ua;
  if (uaData?.mobile || /Android|iPhone|iPad/i.test(ua)) return null;

  const renderer = gpuRenderer();
  const values: Partial<ProfilerState> = {};
  const parts: string[] = [];

  if (/Mac/i.test(platform)) {
    values.os = "macos";
    parts.push("macOS");
    const m = renderer.match(/Apple M(\d)/i);
    if (/Intel/i.test(renderer)) {
      values.hw = "cpu";
      parts.push("Intel Mac");
    } else {
      values.hw = "apple-silicon";
      if (m && Number(m[1]) >= 1 && Number(m[1]) <= 6) {
        values.gen = `m${m[1]}` as AppleSiliconGeneration;
        parts.push(`Apple M${m[1]}`);
      } else {
        parts.push("Apple silicon");
      }
    }
  } else if (/Win/i.test(platform)) {
    values.os = "windows";
    parts.push("Windows");
  } else if (/Linux|X11/i.test(platform)) {
    values.os = "linux";
    parts.push("Linux");
  } else {
    return null;
  }

  if (values.os !== "macos") {
    if (/NVIDIA|GeForce|RTX|Quadro/i.test(renderer)) {
      values.hw = "nvidia";
      const card = renderer.match(/(RTX|GTX)\s?\d{4}( ?Ti)?/i)?.[0];
      parts.push(card ? `NVIDIA ${card}` : "NVIDIA GPU");
      const vram = NVIDIA_VRAM.find(([re]) => re.test(renderer))?.[1];
      if (vram) values.vram = vram;
    } else if (/AMD|Radeon/i.test(renderer)) {
      values.hw = "amd";
      parts.push("AMD GPU");
    } else if (renderer) {
      values.hw = "cpu";
      parts.push("integrated graphics");
    }
  }

  return { values, summary: parts.join(" · ") };
}
