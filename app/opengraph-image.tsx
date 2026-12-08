import { ImageResponse } from "next/og";
import { REGISTRY_METADATA, getEligibleLocalModels } from "@/lib/registry";

export const alt = "Hack Day Starter: find the best local AI model for your machine";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  const modelCount = getEligibleLocalModels().length;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "radial-gradient(circle at 80% 0%, #064e3b 0%, #09090b 55%)",
          color: "#f4f4f5",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 30, fontWeight: 600 }}>
          <div style={{ width: 18, height: 18, borderRadius: 9, background: "#10b981" }} />
          Hack Day Starter
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>
            The right local AI model for your machine.
          </div>
          <div style={{ fontSize: 32, color: "#a1a1aa" }}>
            Matched to your RAM and GPU, with a working Ollama starter in a minute.
          </div>
        </div>
        <div style={{ display: "flex", gap: 40, fontSize: 26, color: "#34d399" }}>
          <span>{modelCount} verified models</span>
          <span style={{ color: "#52525b" }}>·</span>
          <span>Catalog v{REGISTRY_METADATA.registryVersion}</span>
        </div>
      </div>
    ),
    size
  );
}
