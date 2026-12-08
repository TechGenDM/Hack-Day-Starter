"use client";

import { useEffect, useState } from "react";

const slug = (t: string) =>
  t
    .toLowerCase()
    .replace(/^\d+\.\s*/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

/** Reading progress bar under the site header. */
export function ReadingProgress() {
  const [p, setP] = useState(0);
  useEffect(() => {
    const onScroll = () => {
      const el = document.documentElement;
      const max = el.scrollHeight - el.clientHeight;
      setP(max > 0 ? Math.min(1, el.scrollTop / max) : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <div className="fixed inset-x-0 top-14 z-30 h-0.5 bg-transparent" aria-hidden="true">
      <div className="h-full origin-left bg-emerald-400" style={{ transform: `scaleX(${p})` }} />
    </div>
  );
}

/** Table of contents built from the article's h2 headings, highlighting the one in view. */
export function TableOfContents({ articleId }: { articleId: string }) {
  const [items, setItems] = useState<{ id: string; text: string }[]>([]);
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const heads = Array.from(document.querySelectorAll<HTMLHeadingElement>(`#${articleId} h2`));
    const list = heads.map((h) => {
      if (!h.id) h.id = slug(h.textContent ?? "");
      h.classList.add("scroll-mt-24");
      return { id: h.id, text: (h.textContent ?? "").replace(/^\d+\.\s*/, "") };
    });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- headings only exist in the DOM after render
    setItems(list);
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-80px 0px -65% 0px" }
    );
    heads.forEach((h) => io.observe(h));
    return () => io.disconnect();
  }, [articleId]);

  if (items.length < 2) return null;
  return (
    <nav aria-label="On this page" className="text-sm">
      <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">On this page</p>
      <ul className="space-y-1 border-l border-neutral-800">
        {items.map((i) => (
          <li key={i.id}>
            <a
              href={`#${i.id}`}
              aria-current={active === i.id ? "location" : undefined}
              className={`-ml-px block border-l py-1 pl-3 leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 ${
                active === i.id
                  ? "border-emerald-400 text-neutral-50"
                  : "border-transparent text-neutral-400 hover:text-neutral-200"
              }`}
            >
              {i.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
