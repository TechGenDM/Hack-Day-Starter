import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <p className="font-mono text-sm font-semibold text-emerald-400">404</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-neutral-50 sm:text-4xl">
        This page doesn&rsquo;t exist
      </h1>
      <p className="mt-3 max-w-md text-base leading-relaxed text-neutral-400">
        The link may be old or mistyped. Find a model for your machine, or browse every model we track.
      </p>
      <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
        >
          Open the Profiler
        </Link>
        <Link
          href="/model-registry"
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-neutral-700 px-5 text-sm font-medium text-neutral-200 transition-colors hover:bg-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
        >
          Browse the Model Registry
        </Link>
      </div>
    </main>
  );
}
