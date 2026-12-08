import { getModelApproxSizeGb, getModelMemoryReport } from "@/lib/memory-calculator";
import { formatGb } from "@/lib/recommendation-insights";
import type { ModelEntry } from "@/lib/types";

/**
 * The memory fit meter: the person's memory as one bar, filled by the model's
 * weights and its working overhead, with what is left shown as free headroom.
 * Uses exactly the baseline the recommendation engine scores against.
 */
export function MemoryMeter({
  model,
  ramGb,
  compact = false,
}: {
  model: ModelEntry;
  ramGb: number;
  compact?: boolean;
}) {
  const report = getModelMemoryReport(model);
  const weights = getModelApproxSizeGb(model);
  const need = Math.max(report.recommendationBaselineGb, weights);
  const overhead = Math.max(0, need - weights);
  const free = ramGb - need;
  const scale = Math.max(ramGb, need);
  const pct = (v: number) => `${Math.max(0, (v / scale) * 100)}%`;
  const over = free < 0;
  const basis = report.baselineType === "official-system" ? "vendor guidance" : "estimate";

  const summary = over
    ? `Needs about ${formatGb(need)} GB (${basis}); ${formatGb(-free)} GB more than your ${formatGb(ramGb)} GB.`
    : `Uses about ${formatGb(need)} GB of your ${formatGb(ramGb)} GB (${basis}), leaving ${formatGb(free)} GB free.`;

  return (
    <figure className="m-0" aria-label={summary}>
      <div
        className={`flex w-full overflow-hidden rounded-full bg-neutral-800 ${compact ? "h-1.5" : "h-3"}`}
        role="img"
        aria-label={summary}
      >
        <span className="hds-grow h-full bg-emerald-400" style={{ width: pct(Math.min(weights, scale)) }} />
        <span
          className={`hds-grow h-full ${over ? "bg-amber-400/80" : "bg-emerald-400/45"}`}
          style={{ width: pct(Math.min(overhead, scale - weights)) }}
        />
        {!over && <span className="h-full flex-1" />}
      </div>
      {!compact && (
        <figcaption className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
            Model {formatGb(weights)} GB
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${over ? "bg-amber-400/80" : "bg-emerald-400/45"}`} aria-hidden="true" />
            Context + runtime {formatGb(overhead)} GB
          </span>
          <span className={`inline-flex items-center gap-1.5 ${over ? "text-amber-300" : "text-neutral-300"}`}>
            <span className="h-2 w-2 rounded-full bg-neutral-700" aria-hidden="true" />
            {over ? `${formatGb(-free)} GB short` : `${formatGb(free)} GB free`} of {formatGb(ramGb)} GB
          </span>
        </figcaption>
      )}
    </figure>
  );
}
