import Link from "next/link";
import type { ReactNode } from "react";
import { GUIDES } from "./guides";
import { ReadingProgress, TableOfContents } from "./ArticleChrome";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";

/**
 * Shared layout for the long-form guides: reading progress, a sticky table
 * of contents on wide screens, a contextual call to action into the
 * Profiler, and previous/next links between guides.
 */
export function ArticleShell({ path, children }: { path: string; children: ReactNode }) {
  const i = GUIDES.findIndex((g) => g.href === path);
  const guide = GUIDES[i];
  const prev = i > 0 ? GUIDES[i - 1] : null;
  const next = i < GUIDES.length - 1 ? GUIDES[i + 1] : null;
  const profilerHref = `/${guide && "profilerQuery" in guide ? guide.profilerQuery : ""}`;

  return (
    <>
      <ReadingProgress />
      <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-12 px-4 py-8 sm:px-6 sm:py-14 lg:grid-cols-[minmax(0,1fr)_220px]">
        <main id="article" className="hds-article mx-auto w-full max-w-3xl min-w-0 space-y-12">
          {children}

          {guide && (
            <div className="flex flex-col items-start gap-4 rounded-[14px] border border-emerald-500/20 bg-emerald-500/5 p-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-lg font-semibold text-neutral-50">{guide.cta}</p>
              <Link
                href={profilerHref}
                className={`inline-flex min-h-11 shrink-0 items-center rounded-lg bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-500 ${FOCUS}`}
              >
                Open the Profiler
              </Link>
            </div>
          )}

          <nav aria-label="More guides" className="grid grid-cols-1 gap-3 border-t border-neutral-800 pt-8 sm:grid-cols-2">
            {prev ? (
              <Link href={prev.href} className={`group rounded-[14px] border border-neutral-800 p-4 hover:border-neutral-700 ${FOCUS}`}>
                <span className="block text-xs text-neutral-500">Previous</span>
                <span className="mt-1 block font-medium text-neutral-100 group-hover:text-white">← {prev.title}</span>
              </Link>
            ) : (
              <span className="hidden sm:block" />
            )}
            {next && (
              <Link href={next.href} className={`group rounded-[14px] border border-neutral-800 p-4 text-right hover:border-neutral-700 ${FOCUS}`}>
                <span className="block text-xs text-neutral-500">Next</span>
                <span className="mt-1 block font-medium text-neutral-100 group-hover:text-white">{next.title} →</span>
              </Link>
            )}
          </nav>
        </main>
        <aside className="hidden lg:block">
          <div className="sticky top-24">
            <TableOfContents articleId="article" />
          </div>
        </aside>
      </div>
    </>
  );
}
