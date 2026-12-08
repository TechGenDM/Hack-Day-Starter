/**
 * "All Ollama models" importer: parsers for the public Ollama library.
 *
 * This is the second, auto-synced tier of the catalog. Unlike the hand-curated
 * entries in ./ollama.ts (which are re-verified field by field every day), these
 * records are copied as-is from https://ollama.com/library and the tags page of
 * each model. Nothing here is edited or vouched for by hand, and the UI labels
 * every one of them "Auto-synced".
 *
 * The parsers are pure functions over HTML so they can be tested offline
 * against fixtures (tests/ollama-library.test.ts) and reused unchanged by
 * scripts/sync-ollama-library.ts.
 */

/** A capability badge shown on the Ollama library listing. */
export type LibraryCapability =
  | "tools"
  | "vision"
  | "thinking"
  | "embedding"
  | "audio"
  | "cloud"
  | (string & {});

/** One model as listed on https://ollama.com/library. */
export interface LibraryListing {
  name: string;
  description: string;
  capabilities: LibraryCapability[];
  /** Size badges shown on the listing, e.g. ["1b", "4b", "12b"]. */
  sizes: string[];
  /** Pull count as displayed, e.g. "42.5M". */
  pulls: string;
  /** Pull count as a number, for sorting. */
  pullCount: number;
  /** ISO timestamp of the last update, from the listing's tooltip; null if absent. */
  updatedAt: string | null;
}

/** One tag row on https://ollama.com/library/<model>/tags. */
export interface LibraryTag {
  /** Part after the colon, e.g. "4b" or "latest". */
  tag: string;
  digest: string;
  /** Download size as displayed ("3.4GB", "6.6GB - 9.5GB"); null for cloud tags. */
  size: string | null;
  /** Lower bound of the download size in GB; null for cloud tags. */
  sizeGb: number | null;
  /** Context window as displayed, e.g. "128K". */
  contextLabel: string;
  contextTokens: number;
  /** Input types, e.g. ["Text", "Image"]. */
  inputs: string[];
  /** Runs on Ollama's cloud rather than locally. */
  cloud: boolean;
}

/** A size variant we keep for the site (one per listing size badge, or "latest"). */
export interface LibraryVariant {
  tag: string;
  size: string | null;
  sizeGb: number | null;
  contextTokens: number;
  inputs: string[];
  cloud: boolean;
  /** This variant is what `ollama pull <model>` (":latest") resolves to. */
  isDefault: boolean;
}

export interface LibraryModel {
  name: string;
  description: string;
  capabilities: LibraryCapability[];
  pulls: string;
  pullCount: number;
  updatedAt: string | null;
  variants: LibraryVariant[];
}

export interface LibrarySnapshot {
  /** When the listing was last read successfully. */
  syncedAt: string;
  source: "https://ollama.com/library";
  models: LibraryModel[];
}

const MONTHS: Record<string, number> = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
};

const decode = (s: string) =>
  s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

const stripTags = (s: string) => decode(s.replace(/<[^>]+>/g, " "));

/** "42.5M" → 42500000, "910K" → 910000, "73" → 73. */
export function parsePullCount(s: string): number {
  const m = s.trim().match(/^([0-9.,]+)\s*([KMB]?)$/i);
  if (!m) return 0;
  const n = parseFloat(m[1].replace(/,/g, ""));
  const mult = { "": 1, K: 1e3, M: 1e6, B: 1e9 }[m[2].toUpperCase() as "" | "K" | "M" | "B"];
  return Math.round(n * mult);
}

/** "Oct 9, 2026 3:09 PM UTC" → "2026-10-09T15:09:00.000Z". */
export function parseListingDate(s: string): string | null {
  const m = s.match(/^([A-Z][a-z]{2}) (\d{1,2}), (\d{4}) (\d{1,2}):(\d{2}) (AM|PM) UTC$/);
  if (!m || MONTHS[m[1]] === undefined) return null;
  let h = Number(m[4]) % 12;
  if (m[6] === "PM") h += 12;
  return new Date(Date.UTC(Number(m[3]), MONTHS[m[1]], Number(m[2]), h, Number(m[5]))).toISOString();
}

/** "3.4GB" → 3.4, "806MB" → 0.79, "6.6GB - 9.5GB" → 6.6 (lower bound). */
export function parseSizeGb(s: string): number | null {
  const m = s.match(/([0-9.]+)\s*(GB|MB|TB|KB)/i);
  if (!m) return null;
  const v = parseFloat(m[1]);
  const unit = m[2].toUpperCase();
  const gb = unit === "TB" ? v * 1024 : unit === "MB" ? v / 1024 : unit === "KB" ? v / 1024 / 1024 : v;
  return Math.round(gb * 100) / 100;
}

/** "128K" → 131072, "1M" → 1048576, "2K" → 2048. */
export function parseContext(s: string): number {
  const m = s.match(/([0-9.]+)\s*([KM]?)/i);
  if (!m) return 0;
  const v = parseFloat(m[1]);
  const unit = m[2].toUpperCase();
  return Math.round(unit === "M" ? v * 1024 * 1024 : unit === "K" ? v * 1024 : v);
}

/**
 * Parses https://ollama.com/library into one listing per model, in the order
 * Ollama shows them.
 */
export function parseLibraryListing(html: string): LibraryListing[] {
  const out: LibraryListing[] = [];
  const seen = new Set<string>();
  const items = html.split(/<li\b[^>]*>/).slice(1);
  for (const item of items) {
    const href = item.match(/<a href="\/library\/([a-z0-9][a-z0-9._-]*)"/i);
    if (!href || seen.has(href[1])) continue;
    const name = href[1];

    const descMatch = item.match(/<p class="[^"]*break-words[^"]*">([\s\S]*?)<\/p>/);
    const description = descMatch ? stripTags(descMatch[1]) : "";

    const capabilities: string[] = [];
    const sizes: string[] = [];
    for (const b of item.matchAll(/<span\s+class="inline-flex items-center rounded-md ([^"]*)">([^<]*)<\/span>/g)) {
      const text = decode(b[2]);
      if (!text) continue;
      // Size badges are the blue ones; every other badge is a capability.
      if (/text-blue-600/.test(b[1])) sizes.push(text);
      else if (!capabilities.includes(text.toLowerCase())) capabilities.push(text.toLowerCase());
    }

    const pullsMatch = item.match(/<span\s*>([0-9.,]+[KMB]?)<\/span>\s*<span[^>]*>\s*(?:&nbsp;)?\s*Pulls/i);
    const pulls = pullsMatch ? pullsMatch[1] : "0";
    const dateMatch = item.match(/title="([A-Z][a-z]{2} \d{1,2}, \d{4} \d{1,2}:\d{2} (?:AM|PM) UTC)"/);

    seen.add(name);
    out.push({
      name,
      description,
      capabilities,
      sizes,
      pulls,
      pullCount: parsePullCount(pulls),
      updatedAt: dateMatch ? parseListingDate(dateMatch[1]) : null,
    });
  }
  return out;
}

/**
 * Parses https://ollama.com/library/<model>/tags. Reads the compact (mobile)
 * row of each tag, which carries digest, size, context and inputs in one line:
 *   "gemma3:4b latest 68ceab7e468a • 3.4GB • 128K context window • Text, Image input • 2 months ago"
 */
export function parseTagsPage(model: string, html: string): LibraryTag[] {
  const out: LibraryTag[] = [];
  const seen = new Set<string>();
  const esc = model.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`<a href="/library/${esc}:([^"]+)" class="md:hidden[^"]*">([\\s\\S]*?)</a>`, "g");
  for (const m of html.matchAll(re)) {
    const tag = m[1];
    if (seen.has(tag)) continue;
    const text = stripTags(m[2]);
    const row = text.match(
      /\b([a-f0-9]{12})\s*•\s*(.+?)\s*•\s*([0-9.]+\s*[KM]?)\s*context window\s*•\s*(.+?)\s*input\b/i
    );
    if (!row) continue;
    const sizeText = row[2].trim();
    const sizeGb = parseSizeGb(sizeText);
    const cloud = sizeGb === null || /cloud/i.test(tag);
    seen.add(tag);
    out.push({
      tag,
      digest: row[1],
      size: sizeGb === null ? null : sizeText.replace(/\s*-\s*/, " - "),
      sizeGb,
      contextLabel: row[3].replace(/\s+/g, ""),
      contextTokens: parseContext(row[3]),
      inputs: row[4].split(",").map((s) => s.trim()).filter(Boolean),
      cloud,
    });
  }
  return out;
}

/**
 * Keeps one variant per size badge on the listing (e.g. gemma3:1b, :4b, :12b),
 * not every quantization. Models with no size badge keep their default tag,
 * and cloud-only models keep their cloud tag.
 */
export function selectVariants(listing: LibraryListing, tags: LibraryTag[]): LibraryVariant[] {
  const byTag = new Map(tags.map((t) => [t.tag, t]));
  const latest = byTag.get("latest");
  const toVariant = (t: LibraryTag): LibraryVariant => ({
    tag: t.tag,
    size: t.size,
    sizeGb: t.sizeGb,
    contextTokens: t.contextTokens,
    inputs: t.inputs,
    cloud: t.cloud,
    isDefault: latest ? t.digest === latest.digest && t.cloud === latest.cloud : false,
  });

  const picked: LibraryVariant[] = [];
  for (const size of listing.sizes) {
    const t = byTag.get(size);
    if (t) picked.push(toVariant(t));
  }
  if (picked.length === 0) {
    const fallback = latest ?? tags.find((t) => !t.cloud) ?? tags[0];
    if (fallback) picked.push({ ...toVariant(fallback), isDefault: true });
  }
  // Only one variant may be the default.
  let hasDefault = false;
  for (const v of picked) {
    if (v.isDefault && !hasDefault) hasDefault = true;
    else v.isDefault = false;
  }
  return picked;
}

/** Builds the stored record for one model. */
export function toLibraryModel(listing: LibraryListing, tags: LibraryTag[]): LibraryModel {
  return {
    name: listing.name,
    description: listing.description,
    capabilities: listing.capabilities,
    pulls: listing.pulls,
    pullCount: listing.pullCount,
    updatedAt: listing.updatedAt,
    variants: selectVariants(listing, tags),
  };
}

/** One model per line: small file, readable diffs. */
export function serializeSnapshot(s: LibrarySnapshot): string {
  return (
    `{\n  "syncedAt": ${JSON.stringify(s.syncedAt)},\n  "source": ${JSON.stringify(s.source)},\n  "models": [\n` +
    s.models.map((m) => `    ${JSON.stringify(m)}`).join(",\n") +
    `\n  ]\n}\n`
  );
}
