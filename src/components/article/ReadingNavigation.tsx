import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { sitePath } from "../../utils/sitePath";
import ArticleToc, { type ArticleTocItem } from "./ArticleToc";

export type ReadingNavigationProps = { title: string; indexHref: string; indexLabel: string; toc: ArticleTocItem[] };

export function ReadingNavigation({ title, indexHref, indexLabel, toc }: ReadingNavigationProps) {
  const [open, setOpen] = useState(false);
  return <nav className="reading-navigation" aria-label="阅读导航">
    <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-[var(--yc-muted)]">
      <a href={sitePath(indexHref)} className="reading-navigation-link">{indexLabel}</a><span aria-hidden="true">/</span><span className="min-w-0 truncate text-[var(--yc-text)]" aria-current="page">{title}</span>
    </div>
    {toc.length ? <div className="reading-navigation-mobile mt-3">
      <button type="button" className="algorithm-board-action" aria-expanded={open} aria-controls="mobile-article-toc" onClick={() => setOpen((value) => !value)}>章节目录 <ChevronDown className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`} /></button>
      {open ? <div id="mobile-article-toc" className="mt-2 max-h-72 overflow-y-auto rounded-[var(--yc-radius-md)] border border-[var(--yc-line)] bg-[var(--yc-surface)] p-2" onClick={(event) => { if ((event.target as HTMLElement).closest("a")) setOpen(false); }}><ArticleToc toc={toc} /></div> : null}
    </div> : null}
  </nav>;
}
