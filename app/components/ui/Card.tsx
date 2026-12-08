import type { HTMLAttributes } from "react";

/** The one card surface: 14 px radius, subtle border, soft top highlight. */
export function Card({
  className = "",
  elevated = false,
  ...props
}: HTMLAttributes<HTMLDivElement> & { elevated?: boolean }) {
  return (
    <div
      className={`rounded-[14px] border ${
        elevated
          ? "border-neutral-700/80 bg-neutral-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_8px_30px_-12px_rgba(0,0,0,0.6)]"
          : "border-neutral-800 bg-neutral-900/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]"
      } ${className}`}
      {...props}
    />
  );
}
