"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ExternalLinkIcon } from "./ui/Icons";
import { CommandPalette, type PaletteModel } from "./CommandPalette";
import { ThemeToggle } from "./ThemeToggle";

export const NAV_LINKS = [
  { href: "/", label: "Profiler" },
  { href: "/model-registry", label: "Model Registry" },
  { href: "/ollama-hardware-guide", label: "Hardware Guide" },
  { href: "/ollama-tool-calling", label: "Tool Calling" },
  { href: "/how-it-works", label: "How It Works" },
];

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";

export function SiteHeader({ githubUrl, models }: { githubUrl: string; models: PaletteModel[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Close the phone menu on Escape, and lock page scroll while it is open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-800/80 bg-neutral-950/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className={`flex items-center gap-2 rounded text-sm font-semibold text-neutral-100 transition-colors hover:text-neutral-50 ${FOCUS}`}
        >
          <svg viewBox="0 0 32 32" className="h-6 w-6 shrink-0" aria-hidden="true">
            <rect width="32" height="32" rx="8" fill="#09090b" />
            <rect x="0.5" y="0.5" width="31" height="31" rx="7.5" fill="none" stroke="#10b981" strokeOpacity="0.45" />
            <rect x="7" y="9" width="18" height="3" rx="1.5" fill="#10b981" />
            <rect x="7" y="14.5" width="12" height="3" rx="1.5" fill="#10b981" fillOpacity="0.65" />
            <rect x="7" y="20" width="7" height="3" rx="1.5" fill="#10b981" fillOpacity="0.35" />
          </svg>
          <span>Hack Day Starter</span>
        </Link>

        {/* Desktop navigation */}
        <nav aria-label="Main" className="hidden items-center gap-1 text-[13px] font-medium md:flex">
          {NAV_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={isActive(l.href) ? "page" : undefined}
              className={`rounded-md px-2.5 py-1.5 transition-colors ${FOCUS} ${
                isActive(l.href)
                  ? "bg-neutral-900 text-neutral-50"
                  : "text-neutral-400 hover:bg-neutral-900 hover:text-neutral-100"
              }`}
            >
              {l.label}
            </Link>
          ))}
          <a
            href={githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`hidden items-center gap-1 rounded-md px-2.5 py-1.5 text-neutral-400 transition-colors hover:bg-neutral-900 hover:text-neutral-100 lg:inline-flex ${FOCUS}`}
          >
            GitHub
            <ExternalLinkIcon className="h-3 w-3" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </nav>

        <div className="flex items-center gap-1">
        <CommandPalette models={models} />
        <ThemeToggle className={FOCUS} />

        {/* Phone menu button */}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          className={`-mr-2 inline-flex h-11 w-11 items-center justify-center rounded-md text-neutral-300 hover:bg-neutral-900 hover:text-neutral-50 md:hidden ${FOCUS}`}
        >
          <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            {open ? (
              <>
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </>
            ) : (
              <>
                <line x1="4" y1="7" x2="20" y2="7" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="17" x2="20" y2="17" />
              </>
            )}
          </svg>
        </button>
        </div>
      </div>

      {/* Phone menu sheet */}
      {open && (
        <nav
          id="mobile-menu"
          aria-label="Main"
          className="absolute inset-x-0 top-full z-40 h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-neutral-800 bg-neutral-950 px-4 py-4 md:hidden"
        >
          <ul className="space-y-1">
            {NAV_LINKS.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={isActive(l.href) ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className={`flex min-h-12 items-center rounded-lg px-3 text-base font-medium ${FOCUS} ${
                    isActive(l.href)
                      ? "bg-neutral-900 text-neutral-50"
                      : "text-neutral-300 hover:bg-neutral-900 hover:text-neutral-50"
                  }`}
                >
                  {isActive(l.href) && (
                    <span className="mr-2.5 h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                  )}
                  {l.label}
                </Link>
              </li>
            ))}
            <li className="border-t border-neutral-800 pt-2">
              <a
                href={githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`flex min-h-12 items-center gap-1.5 rounded-lg px-3 text-base font-medium text-neutral-300 hover:bg-neutral-900 hover:text-neutral-50 ${FOCUS}`}
              >
                GitHub
                <ExternalLinkIcon className="h-3.5 w-3.5" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
