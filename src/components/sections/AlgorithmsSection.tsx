import { sitePath } from "../../utils/sitePath";
import { ArrowRight, BookOpen, Search } from "lucide-react";
import type { AlgorithmBoardSummary } from "../../pages/_AlgorithmArchive";
import { AlgorithmStatusBadge, Panel, Pill, SearchField, SectionTitle, SystemState } from "../ui";

export default function AlgorithmsSection({ isLight, boards, directories }: {
  isLight: boolean;
  boards: AlgorithmBoardSummary[];
  directories: string[];
}) {
  const ready = boards.filter((board) => board.status === "usable" || board.status === "verified");
  const featured = ready.slice(0, 6);
  const sections = [...new Set(ready.map((board) => board.section))].filter((section) => directories.includes(section)).slice(0, 4);
  return (
    <section id="algorithms" className="py-10 md:py-14 scroll-mt-20">
      <div className="flex flex-col gap-6">
        <SectionTitle isLight={isLight} kicker="ALGORITHM LIBRARY / 算法档案" title="算法板子"
          desc="按知识域与状态浏览算法模板，进入板库查看完整章节和下载。"
          right={<a href={sitePath("/algorithms/")} className="algorithm-board-action algorithm-board-action-primary">进入板库 <ArrowRight className="h-4 w-4" /></a>} />
        <Panel label="BOARD ROUTER / 板子检索" sublabel="SEARCH & ROUTES" icon={Search} signal="accent" right={<Pill>{ready.length} READY</Pill>}>
          <form action={sitePath("/algorithms/")} method="get" className="algorithm-home-search" role="search">
            <SearchField id="home-algorithm-search" label="QUERY / 全库检索" placeholder="搜索算法、别名、接口或正文…" submitLabel="搜索板库" />
          </form>
          <nav className="mt-4 flex flex-wrap gap-2" aria-label="精选知识域">
            {sections.map((section) => <a key={section} href={sitePath(`/algorithms/?section=${encodeURIComponent(section)}&status=ready`)} className="algorithm-board-action">{section} <ArrowRight className="h-3.5 w-3.5" /></a>)}
            <a href={sitePath("/algorithms/?status=draft")} className="algorithm-board-action">查看全部草稿 <ArrowRight className="h-3.5 w-3.5" /></a>
          </nav>
        </Panel>
        <Panel label="BOARD INDEX / 精选板子" sublabel="USABLE & VERIFIED" icon={BookOpen} signal="success" right={<Pill>{featured.length} / {ready.length}</Pill>}>
          {featured.length ? <div className="algorithm-preview-list">
            {featured.map((board) => <a key={board.slug} href={sitePath(board.href)}
              className="algorithm-preview-row">
              <span className="algorithm-preview-content">
                <span className="algorithm-preview-title heading-main">{board.title}</span>
                {board.tags.length ? <span className="algorithm-preview-tags">{board.tags.slice(0, 3).map((tag) => <Pill key={tag}>{tag}</Pill>)}</span> : null}
              </span>
              <AlgorithmStatusBadge status={board.status} compact className="algorithm-preview-status" />
            </a>)}
          </div> : <SystemState title="暂无可用板子" desc="可进入板库查看正在整理的草稿。" />}
          <div className="mt-4 flex justify-end border-t border-[var(--yc-line)] pt-4">
            <a href={sitePath("/algorithms/?status=ready")} className="algorithm-board-action algorithm-board-action-primary">查看全部可用板子（{ready.length}）<ArrowRight className="h-4 w-4" /></a>
          </div>
        </Panel>
      </div>
    </section>
  );
}
