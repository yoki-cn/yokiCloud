import { getAlgorithmStatusMeta, type AlgorithmStatus } from "../../data/algorithmStatus";
import { useState } from "react";
import { SegmentedControl } from "./SegmentedControl";

export type FilterToolbarProps = {
  sections: string[];
  statuses: AlgorithmStatus[];
  section: string;
  status: "READY" | "ALL" | AlgorithmStatus;
  onSectionChange: (section: string) => void;
  onStatusChange: (status: "READY" | "ALL" | AlgorithmStatus) => void;
  onReset: () => void;
};

export function FilterToolbar({ sections, statuses, section, status, onSectionChange, onStatusChange, onReset }: FilterToolbarProps) {
  const [expanded, setExpanded] = useState(false);
  const selections = [section !== "ALL" ? section : null, status !== "READY" ? status : null].filter(Boolean);
  const shortSections = sections.slice(0, 6);
  const visibleSections = expanded ? sections : section !== "ALL" && !shortSections.includes(section) ? [section, ...shortSections] : shortSections;
  return <div className="grid min-w-0 gap-4">
    <div>
      <div className="algorithm-search-label">STATUS / 内容状态</div>
      <div className="algorithm-filter-row" role="group" aria-label="内容状态">
        {(["READY", "ALL", ...statuses] as const).map((item) => <button key={item} type="button" data-status={item.toLowerCase()}
          className={`algorithm-filter ${status === item ? "is-active" : ""}`} aria-pressed={status === item} onClick={() => onStatusChange(item)}>
          {item === "READY" ? "可用优先" : item === "ALL" ? "全部" : <><span className="algorithm-status-dot" />{getAlgorithmStatusMeta(item).value}</>}
        </button>)}
      </div>
    </div>
    <div>
      <SegmentedControl label="KNOWLEDGE / 知识域" options={[{ value: "ALL", label: "全部" }, ...visibleSections.map((value) => ({ value, label: value }))]} value={section} onChange={onSectionChange} />
      {sections.length > shortSections.length ? <button type="button" className="mt-2 text-xs text-[var(--yc-cyan)] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--yc-focus)]" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>{expanded ? "收起知识域" : `查看全部 ${sections.length} 个知识域`}</button> : null}
    </div>
    {selections.length ? <div className="flex flex-wrap items-center gap-2 border-t border-[var(--yc-line)] pt-3 text-xs text-[var(--yc-muted)]">
      <span>已选：{selections.join(" / ")}</span>
      <button type="button" className="algorithm-search-scope-reset" onClick={onReset}>重置筛选</button>
    </div> : null}
  </div>;
}
