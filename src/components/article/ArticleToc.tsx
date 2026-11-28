import { sitePath } from "../../utils/sitePath";
import { ChevronDown } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

export type ArticleTocItem = {
  id: string;
  label: string;
  level?: number;
  children?: ArticleTocItem[];
};

type TocNode = Required<Pick<ArticleTocItem, "id" | "label">> & {
  level: number;
  children: TocNode[];
};

function normalizeToc(items: ArticleTocItem[]): TocNode[] {
  if (items.some((item) => item.children?.length)) {
    return items.map((item) => ({
      id: item.id,
      label: item.label,
      level: item.level ?? 1,
      children: normalizeToc(item.children ?? []),
    }));
  }

  const roots: TocNode[] = [];
  const stack: TocNode[] = [];

  for (const item of items) {
    const level = Math.max(1, item.level ?? 1);
    const node: TocNode = {
      id: item.id,
      label: item.label,
      level,
      children: [],
    };

    while (stack.length && stack[stack.length - 1].level >= level) stack.pop();
    const parent = stack[stack.length - 1];
    if (parent) parent.children.push(node);
    else roots.push(node);
    stack.push(node);
  }

  return roots;
}

export default function ArticleToc({ toc }: { toc: ArticleTocItem[] }) {
  const tree = useMemo(() => normalizeToc(toc), [toc]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [activeId, setActiveId] = useState("");

  useEffect(() => {
    const ids: string[] = [];
    const collect = (items: TocNode[]) => items.forEach((item) => { ids.push(item.id); collect(item.children); });
    collect(tree);
    const headings = ids.map((id) => document.getElementById(id)).filter((node): node is HTMLElement => Boolean(node));
    if (!headings.length) return;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible[0]) setActiveId(visible[0].target.id);
    }, { rootMargin: "-72px 0px -70% 0px" });
    headings.forEach((heading) => observer.observe(heading));
    return () => observer.disconnect();
  }, [tree]);

  useEffect(() => {
    if (!activeId) return;
    function ancestors(nodes: TocNode[], path: string[]): string[] | null {
      for (const node of nodes) {
        if (node.id === activeId) return path;
        const nested = ancestors(node.children, [...path, node.id]);
        if (nested) return nested;
      }
      return null;
    }
    const path = ancestors(tree, []);
    if (path?.length) setExpanded((prev) => path.every((id) => prev[id]) ? prev : { ...prev, ...Object.fromEntries(path.map((id) => [id, true])) });
  }, [activeId, tree]);

  function toggleNode(node: TocNode) {
    if (!node.children.length) return;
    setExpanded((prev) => ({ ...prev, [node.id]: !prev[node.id] }));
  }

  function renderNode(node: TocNode, depth: number) {
    const hasChildren = node.children.length > 0;
    const open = Boolean(expanded[node.id]);
    const visualDepth = Math.min(depth + 1, 4);
    const nodeContent = (
      <>
        <span className="article-toc-bullet" aria-hidden="true" />
        <span className="article-toc-text">{node.label}</span>
      </>
    );

    return (
      <li key={node.id}>
        <div className="flex min-w-0 items-center">
          <a
            href={sitePath(`#${node.id}`)}
            className={`article-toc-link article-toc-depth-${visualDepth} min-w-0 flex-1`}
            style={{ paddingLeft: `${10 + depth * 14}px` }}
            aria-current={activeId === node.id ? "location" : undefined}
          >
            {nodeContent}
          </a>
          {hasChildren ? <button type="button" className="article-toc-link article-toc-button shrink-0 px-2" onClick={() => toggleNode(node)} aria-expanded={open} aria-label={`${open ? "收起" : "展开"}${node.label}的子章节`}><ChevronDown className={`article-toc-chevron ${open ? "is-open" : ""}`} aria-hidden="true" /></button> : null}
        </div>

        {hasChildren && open ? <ol>{node.children.map((child) => renderNode(child, depth + 1))}</ol> : null}
      </li>
    );
  }

  if (!tree.length) {
    return <div className="mt-3 text-xs leading-relaxed text-[var(--yc-muted)]">暂无章节目录。</div>;
  }

  return <ol className="article-toc-tree">{tree.map((node) => renderNode(node, 0))}</ol>;
}
