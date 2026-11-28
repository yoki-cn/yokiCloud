import { matchAlgorithmBoard, tokenizeAlgorithmQuery, type AlgorithmSearchMatch } from "../utils/algorithmSearch";
import type { AlgorithmSearchMetadata } from "../data/algorithmSearchIndex";
import { algorithmDownloads } from "../data/algorithmDownloads";
import { sitePath } from "../utils/sitePath";
import { ArrowDown, ArrowRight, BookOpen, Download, FolderTree, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { TerminalPageShell } from "../components/layout";
import { AlgorithmStatusBadge, FilterToolbar, HighlightMatch, Panel, Pill, SearchField, SectionTitle, SegmentedControl } from "../components/ui";
import { ALGORITHM_STATUS_ORDER, getAlgorithmStatusMeta, type AlgorithmStatus } from "../data/algorithmStatus";
import { useLocalStorageState } from "../hooks/useLocalStorageState";
import { useTheme } from "../hooks/useTheme";
import DirectoryTree from "../components/algorithm/DirectoryTree";

export type AlgorithmBoardSummary = {
  slug: string;
  title: string;
  section: string;
  status: AlgorithmStatus;
  updated: string;
  tags: string[];
  order: number;
  href: string;
  markdownUrl: string;
};

export type AlgorithmSearchBoard = AlgorithmBoardSummary & AlgorithmSearchMetadata;

export type AlgorithmArchiveProps = {
  boards: AlgorithmBoardSummary[];
  directories: string[];
  brandName: string;
  githubUrl: string;
  linkedinUrl: string;
  email: string;
};

const ARCHIVE_NAV = [
  { id: "home", label: "HOME", href: "/" },
  { id: "blog", label: "BLOG", href: "/#blog" },
  { id: "boards", label: "BOARDS", href: "/algorithms/" },
];

export default function AlgorithmArchive({
  boards,
  directories,
  brandName,
  githubUrl,
  linkedinUrl,
  email,
}: AlgorithmArchiveProps) {
  const [query, updateQuery] = useState("");
  const [activeSection, updateSection] = useState("ALL");
  const [activeStatus, updateStatus] = useState<"READY" | "ALL" | AlgorithmStatus>("READY");
  const [searchBoards, setSearchBoards] = useState<AlgorithmSearchBoard[] | null>(null);
  const [searchError, setSearchError] = useState(false);
  const [resultLimit, setResultLimit] = useState(36);
  function saveFilter(key: string, value: string) {
    const url = new URL(window.location.href);
    if (!value || value === "ALL") url.searchParams.delete(key);
    else url.searchParams.set(key, value);
    // Preserve navigation provenance and update this entry, not the history stack.
    window.history.replaceState(window.history.state, "", url);
  }
  function setQuery(value: string) {
    const resetScope = value !== query && tokenizeAlgorithmQuery(value).length > 0 &&
      (activeSection !== "ALL" || activeStatus !== "ALL");
    updateQuery(value);
    setResultLimit(36);
    if (resetScope) { updateSection("ALL"); updateStatus("ALL"); }
    const url = new URL(window.location.href);
    url.searchParams.delete("tag");
    if (value) url.searchParams.set("q", value);
    else url.searchParams.delete("q");
    if (resetScope) { url.searchParams.delete("section"); url.searchParams.delete("status"); }
    window.history.replaceState(window.history.state, "", url);
  }
  function setActiveSection(value: string) { updateSection(value); setResultLimit(36); saveFilter("section", value); }
  function setActiveStatus(value: "READY" | "ALL" | AlgorithmStatus) {
    updateStatus(value);
    setResultLimit(36);
    saveFilter("status", value === "ALL" ? "all" : value === "READY" ? "ready" : value);
  }
  function clearSearchFilters() {
    updateSection("ALL"); updateStatus(query ? "ALL" : "READY"); setResultLimit(36);
    const url = new URL(window.location.href);
    url.searchParams.delete("section"); url.searchParams.delete("status");
    window.history.replaceState(window.history.state, "", url);
  }
  const [bookmarksOpen, setBookmarksOpen] = useLocalStorageState<boolean>(
    "ark.portal.bookmarks.sidebarOpen.v1",
    () => false
  );
  const { isLight, toggleTheme } = useTheme();

  useEffect(() => {
    function restoreFilters() {
    const params = new URLSearchParams(window.location.search);
    const initialQuery = params.get("q") || params.get("tag") || "";
    const initialStatus = params.get("status");
    const initialSection = params.get("section");
    updateSection(initialSection && directories.includes(initialSection) ? initialSection : "ALL");
    updateQuery(initialQuery);
    updateStatus(initialStatus === "all" ? "ALL" : initialStatus === "ready" ? "READY" : initialStatus && ALGORITHM_STATUS_ORDER.includes(initialStatus as AlgorithmStatus) ? initialStatus as AlgorithmStatus : initialQuery ? "ALL" : "READY");
    setResultLimit(36);
    }
    restoreFilters();
    window.addEventListener("popstate", restoreFilters);
    window.addEventListener("pageshow", restoreFilters);
    return () => {
      window.removeEventListener("popstate", restoreFilters);
      window.removeEventListener("pageshow", restoreFilters);
    };
  }, [directories]);

  const sections = useMemo(() => {
    return directories.filter((path) => !path.includes("/") && path !== "图片");
  }, [directories]);

  const visibleStatuses = useMemo(
    () => ALGORITHM_STATUS_ORDER.filter((status) => boards.some((board) => board.status === status)),
    [boards]
  );

  const queryActive = tokenizeAlgorithmQuery(query).length > 0;
  useEffect(() => {
    if (!queryActive || searchBoards || searchError) return;
    const controller = new AbortController();
    fetch(sitePath("/algorithms/search-index.json"), { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Search index: ${response.status}`);
        return response.json() as Promise<AlgorithmSearchBoard[]>;
      })
      .then((items) => setSearchBoards(items))
      .catch((error) => { if (error.name !== "AbortError") setSearchError(true); });
    return () => controller.abort();
  }, [queryActive, searchBoards, searchError]);
  const globalResults = useMemo(() => {
    const ranked: Array<{ board: AlgorithmBoardSummary; match: AlgorithmSearchMatch | null }> = [];
    for (const board of queryActive ? searchBoards ?? [] : boards) {
      const match = queryActive ? matchAlgorithmBoard(board as AlgorithmSearchBoard, query) : null;
      if (queryActive && !match) continue;
      ranked.push({ board, match });
    }
    if (queryActive) ranked.sort((a, b) => (b.match?.score ?? 0) - (a.match?.score ?? 0) || a.board.order - b.board.order);
    return ranked;
  }, [boards, query, queryActive, searchBoards]);
  const searchResults = useMemo(() => globalResults.filter(({ board }) =>
    (activeSection === "ALL" || board.slug.startsWith(activeSection + "/")) &&
    (activeStatus === "ALL" || activeStatus === "READY" && (board.status === "usable" || board.status === "verified") || board.status === activeStatus)
  ), [activeSection, activeStatus, globalResults]);
  const filteredBoards = searchResults.slice(0, resultLimit);
  const resultCount = searchResults.length;
  const filtersActive = activeSection !== "ALL" || activeStatus !== "ALL";
  useEffect(() => {
    const openSearch = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target?.matches("input, textarea, select, [contenteditable='true']");
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        document.getElementById("algorithm-search-input")?.focus();
      } else if (event.key === "/" && !typing && !event.altKey && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        document.getElementById("algorithm-search-input")?.focus();
      }
    };
    document.addEventListener("keydown", openSearch);
    return () => document.removeEventListener("keydown", openSearch);
  }, []);

  const verifiedCount = boards.filter((board) => board.status === "verified" || board.status === "usable").length;
  const featuredSections = sections.filter((section) => boards.some((board) => board.section === section && (board.status === "usable" || board.status === "verified"))).slice(0, 4);
  const knowledgeNavigation = (
    <aside className="algorithm-section-nav">
      <Panel label="KNOWLEDGE / 知识域" sublabel="FOLDER TREE" icon={FolderTree} signal="accent" right={<Pill>{sections.length}</Pill>}>
        <button
          type="button"
          className={`algorithm-section-button ${activeSection === "ALL" ? "is-active" : ""}`}
          onClick={() => setActiveSection("ALL")}
        >
          <span>全部知识域</span>
          <span className="yc-hud-text text-[8px] text-[var(--yc-dim)]">{boards.length}</span>
        </button>
        <DirectoryTree directories={directories} boards={boards} active={activeSection} onSelect={setActiveSection} />
      </Panel>
    </aside>
  );
  return (
    <TerminalPageShell
      brandName={brandName}
      tagline="ALGORITHM ARCHIVE / 算法板子"
      navItems={ARCHIVE_NAV}
      isLight={isLight}
      onToggleTheme={toggleTheme}
      bookmarksOpen={bookmarksOpen}
      onBookmarksOpenChange={setBookmarksOpen}
      onScrollTo={() => undefined}
      githubUrl={githubUrl}
      linkedinUrl={linkedinUrl}
      email={email}
      className="algorithm-root"
      backHref="/#algorithms"
      mainClassName="pb-16"
    >
      <a className="skip-to-content" href="#algorithm-index">跳到板子索引</a>
      <section className="pt-7 md:pt-10">
        <div className="algorithm-hero yc-cut-corner">
          <div className="algorithm-hero-grid">
            <div>
              <div className="yc-hud-text text-[10px] text-[var(--yc-cyan)]">KNOWLEDGE DEPOT / 知识板库</div>
              <h1 className="algorithm-title heading-main">算法板子</h1>
              <p className="algorithm-lead">
                以知识点与章节组织的模块化算法档案。默认先展示可用与已验证的内容；草稿也开放阅读，并清楚标明状态。支持 Markdown 与已归档 PDF 下载。
              </p>
            </div>

            <div className="algorithm-stat-grid" aria-label="算法板子统计">
              <div className="algorithm-stat">
                <span className="algorithm-stat-value">{boards.length}</span>
                <span className="algorithm-stat-label">BOARDS</span>
              </div>
              <div className="algorithm-stat">
                <span className="algorithm-stat-value">{sections.length}</span>
                <span className="algorithm-stat-label">SECTIONS</span>
              </div>
              <div className="algorithm-stat">
                <span className="algorithm-stat-value">{verifiedCount}</span>
                <span className="algorithm-stat-label">READY</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="pt-8 md:pt-10">
        <Panel
          variant="paper"
          label="BOARD ROUTER / 板子路由"
          sublabel="SEARCH & FILTER"
          icon={Search}
          signal="accent"
          right={<Pill tint={queryActive ? "accent" : "neutral"}>{queryActive && !searchBoards ? "加载索引中" : `${resultCount} 篇`}</Pill>}
        >
          <div className="algorithm-toolbar">
            <SearchField id="algorithm-search-input" label="QUERY / 关键词检索" placeholder="搜索算法、函数名、别名、章节…"
              value={query} onChange={setQuery} onClear={() => setQuery("")} loading={queryActive && !searchBoards && !searchError}
              error={queryActive && searchError} onRetry={() => setSearchError(false)} resultCount={queryActive && searchBoards ? resultCount : undefined} />
            <FilterToolbar sections={sections} statuses={visibleStatuses} section={activeSection} status={activeStatus}
              onSectionChange={setActiveSection} onStatusChange={setActiveStatus} onReset={clearSearchFilters} />
            <div className="algorithm-search-footer">
              <p className="algorithm-search-hint">默认展示 usable / verified；搜索会从全库检索标题、别名、接口和正文。按 <kbd>/</kbd> 或 <kbd>Ctrl/⌘ K</kbd> 聚焦。</p>
              {queryActive ? <a className="algorithm-search-jump" href="#algorithm-results">查看结果 <ArrowDown size={13} aria-hidden="true" /></a> : null}
            </div>
          </div>
          <div className="algorithm-status-guide">
            <span><strong>verified</strong> 已通过题目或测试验证</span>
            <span><strong>usable</strong> 已整理为可复用模板</span>
            <span><strong>draft</strong> 仍在整理，请自行核对</span>
            <button type="button" onClick={() => setActiveStatus("draft")}>查看草稿 →</button>
          </div>
        </Panel>
      </section>

      <section className="pt-8" aria-label="板子 2.0 PDF 下载">
        <Panel label="板子 2.0" sublabel="PDF DOWNLOADS" icon={Download} signal="warm">
          <p className="mb-4 text-sm text-[var(--yc-muted)]">完整板子 PDF，按专题分为六册，下载后可离线阅读。</p>
          <div className="algorithm-download-grid">
            {algorithmDownloads.map((item) => (
              <a key={item.file} className="algorithm-download-card"
                href={sitePath(`/algorithm-downloads/2.0/${item.file}`)} download={item.file}
                aria-label={`下载 ${item.name}.pdf · ${item.label}`}>
                <div className="min-w-0"><strong>{item.name}</strong><span>{item.label}</span></div>
                <div className="algorithm-download-meta"><span>PDF · {item.size}</span><Download size={16} aria-hidden="true" /></div>
              </a>
            ))}
          </div>
        </Panel>
      </section>

      {!queryActive && featuredSections.length > 0 && (
        <nav className="py-6" aria-label="精选知识域">
          <SegmentedControl
            variant="route"
            label="从知识域开始 / 精选入口"
            options={featuredSections.map((section, index) => ({ value: section, label: section, meta: `DOMAIN ${String(index + 1).padStart(2, "0")}` }))}
            value={activeSection}
            onChange={setActiveSection}
          />
        </nav>
      )}

      <section className="pb-8" id="algorithm-index" tabIndex={-1}>
        <SectionTitle
          isLight={isLight}
          kicker={queryActive ? "SEARCH RESULT / 检索结果" : "MODULE INDEX / 模块索引"}
          title={queryActive ? "搜索板子" : "按知识域浏览"}
          desc={queryActive ? "按相关度查看命中的板子；知识域和状态筛选仍然生效。" : "先看可复用内容；需要探索未整理完成的条目时，可切换到全部或草稿。"}
        />

        <div className={`algorithm-index-layout mt-6 ${queryActive ? "is-searching" : ""}`}>
          {!queryActive ? knowledgeNavigation : null}

          <div className="algorithm-index-results">
            {queryActive ? <div className="algorithm-search-summary" id="algorithm-results" role="status">
              <span className="algorithm-search-summary-label">ROUTE RESULT / 检索结果</span>
              <strong>{resultCount}</strong>
              <span className="algorithm-search-summary-detail">篇匹配 · 相关度优先{filtersActive ? ` · 全库 ${globalResults.length} 篇 · 当前筛选：${[activeSection !== "ALL" ? activeSection : "", activeStatus !== "ALL" ? activeStatus : ""].filter(Boolean).join(" / ")}` : ""}</span>
              {filtersActive ? <button type="button" className="algorithm-search-scope-reset" onClick={clearSearchFilters}>查看全库结果 <ArrowRight size={13} aria-hidden="true" /></button> : null}
            </div> : null}
            {queryActive && !searchBoards ? <div className="algorithm-empty" role="status">
              {searchError ? <><p>搜索索引加载失败，请检查网络后重试。</p><button className="algorithm-more-results" type="button" onClick={() => setSearchError(false)}>重试加载</button></> : <p>正在加载全文搜索索引…</p>}
            </div> : filteredBoards.length ? (
              <div className="algorithm-board-grid">
                {filteredBoards.map(({ board, match }) => (
                  <article key={board.slug} className="algorithm-board-card yc-cut-corner">
                    <div className="flex items-start justify-between gap-3">
                      <div className="yc-hud-text text-[9px] text-[var(--yc-dim)]">
                        {board.section}
                      </div>
                      <AlgorithmStatusBadge status={board.status} compact />
                    </div>

                    <h2 className="algorithm-board-card-title heading-main"><a href={sitePath(board.href)} className="algorithm-card-link"><HighlightMatch text={board.title} query={query} /></a></h2>
                    <p className="algorithm-board-status-help">{getAlgorithmStatusMeta(board.status).description}</p>
                    {match ? <p className="algorithm-match-reason" data-field={match.field}>
                      <span className="algorithm-match-label">HIT / {({ title: "标题", symbol: "函数 / 类型", alias: "别名", heading: "小节", tag: "标签", section: "章节", body: "正文" } as const)[match.field]}</span>
                      <span className="algorithm-match-value"><HighlightMatch text={match.text} query={query} /></span>
                    </p> : null}
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {board.tags.slice(0, 3).map((tag) => <Pill key={tag}>{tag}</Pill>)}
                    </div>

                    <div className="algorithm-board-actions">
                      <a className="algorithm-board-action algorithm-board-action-primary" href={sitePath(board.href)}>
                        <BookOpen className="h-3.5 w-3.5" />
                        阅读板子
                        <ArrowRight className="h-3.5 w-3.5" />
                      </a>
                      <a className="algorithm-board-action" href={sitePath(board.markdownUrl)} download>
                        <Download className="h-3.5 w-3.5" />
                        下载 MD
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="algorithm-empty yc-cut-corner">
                <div className="yc-hud-text text-[10px] text-[var(--yc-dim)]">NO MATCHED MODULE</div>
                <p className="mt-3 text-sm">{activeSection !== "ALL" && !boards.some((board) => board.slug.startsWith(activeSection + "/"))
                  ? `${activeSection}：此目录暂未收录板子，内容整理中。`
                  : filtersActive && globalResults.length ? `当前筛选没有匹配的板子，全库还有 ${globalResults.length} 篇结果。可查看全库结果。`
                  : "没有匹配的板子。清除搜索或换个关键词后再试。"}</p>
              </div>
            )}
            {resultCount > resultLimit ? <button type="button" className="algorithm-more-results" onClick={() => setResultLimit((n) => n + 36)}>
              <span>LOAD MORE / 加载更多</span>
              <span>剩余 {resultCount - resultLimit} 篇 <ArrowDown size={14} aria-hidden="true" /></span>
            </button> : null}
          </div>
          {queryActive ? knowledgeNavigation : null}
        </div>
      </section>

    </TerminalPageShell>
  );
}
