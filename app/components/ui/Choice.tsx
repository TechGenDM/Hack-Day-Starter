"use client";

import type { ReactNode } from "react";

export const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";

export interface ChoiceOption<T extends string> {
  value: T;
  label: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
}

/**
 * Accessible single-choice group rendered as pills ("pill") or larger cards
 * ("card"). Native radio inputs keep keyboard arrows and screen readers working.
 */
export function ChoiceGroup<T extends string>({
  name,
  label,
  options,
  value,
  onChange,
  variant = "pill",
  columns,
}: {
  name: string;
  label: string;
  options: ChoiceOption<T>[];
  value: T;
  onChange: (v: T) => void;
  variant?: "pill" | "card";
  columns?: string;
}) {
  const layout =
    columns ?? (variant === "card" ? "grid grid-cols-2 gap-2" : "flex flex-wrap gap-2");
  return (
    <div role="radiogroup" aria-label={label} className={layout}>
      {options.map((o) => {
        const selected = o.value === value;
        const id = `${name}-${o.value}`;
        return (
          <label
            key={o.value}
            htmlFor={id}
            className={`relative cursor-pointer select-none border transition-[background-color,border-color,color,box-shadow] duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-emerald-400 ${
              variant === "card"
                ? "flex min-h-[72px] flex-col gap-1 rounded-[14px] p-3.5"
                : "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium"
            } ${
              selected
                ? "border-emerald-500/70 bg-emerald-500/10 text-neutral-50 shadow-[0_0_0_1px_rgba(16,185,129,0.35)]"
                : "border-neutral-800 bg-neutral-900/70 text-neutral-300 hover:border-neutral-700 hover:bg-neutral-900 hover:text-neutral-100"
            }`}
          >
            <input
              type="radio"
              id={id}
              name={name}
              value={o.value}
              checked={selected}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {variant === "card" ? (
              <>
                <span className="flex items-center gap-2 text-sm font-semibold">
                  {o.icon && (
                    <span className={selected ? "text-emerald-400" : "text-neutral-500"}>{o.icon}</span>
                  )}
                  {o.label}
                </span>
                {o.description && (
                  <span className="text-xs leading-snug text-neutral-400">{o.description}</span>
                )}
              </>
            ) : (
              <>
                {o.icon}
                {o.label}
              </>
            )}
          </label>
        );
      })}
    </div>
  );
}

/** On/off switch with a visible label and helper text. */
export function Switch({
  id,
  label,
  description,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label
      htmlFor={id}
      className="flex min-h-11 cursor-pointer items-start justify-between gap-4 rounded-lg py-1.5"
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium text-neutral-100">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-neutral-400">{description}</span>}
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input
          id={id}
          type="checkbox"
          role="switch"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className={`peer h-6 w-11 cursor-pointer appearance-none rounded-full border border-neutral-700 bg-neutral-800 transition-colors checked:border-emerald-500 checked:bg-emerald-600 ${FOCUS_RING}`}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-150 peer-checked:translate-x-5"
        />
      </span>
    </label>
  );
}

/**
 * Slider that snaps to common sizes, paired with a number box for any exact value.
 */
export function SizeSlider({
  id,
  label,
  hint,
  stops,
  value,
  onChange,
  min,
  max,
  unit = "GB",
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  stops: number[];
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  unit?: string;
}) {
  // Position = nearest stop at or below the value, so custom values still place sensibly.
  let index = 0;
  stops.forEach((s, i) => {
    if (value >= s) index = i;
  });
  const pct = (index / (stops.length - 1)) * 100;

  return (
    <div className="space-y-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-neutral-100">
          {label}
        </label>
        <span className="inline-flex items-center gap-1.5">
          <input
            type="number"
            inputMode="numeric"
            aria-label={`${label} in ${unit}`}
            min={min}
            max={max}
            value={value}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (Number.isFinite(n) && n >= min && n <= max) onChange(n);
            }}
            className={`h-9 w-20 rounded-lg border border-neutral-700 bg-neutral-950 px-2.5 text-right font-mono text-sm tabular-nums text-neutral-50 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none ${FOCUS_RING}`}
          />
          <span className="text-sm text-neutral-400">{unit}</span>
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={stops.length - 1}
        step={1}
        value={index}
        aria-valuetext={`${value} ${unit}`}
        onChange={(e) => onChange(stops[Number(e.target.value)])}
        className="hds-range w-full"
        style={{ ["--fill" as string]: `${pct}%` }}
      />
      <div className="flex justify-between font-mono text-xs text-neutral-500" aria-hidden="true">
        <span>{stops[0]}</span>
        <span>{stops[Math.floor((stops.length - 1) / 2)]}</span>
        <span>{stops[stops.length - 1]}</span>
      </div>
      {hint && <p className="text-xs leading-relaxed text-neutral-400">{hint}</p>}
    </div>
  );
}
