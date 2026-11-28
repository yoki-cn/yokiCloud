import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArkButton } from "../ArkButton";
import { AdminTextInput, AdminSelect } from "../AdminControls";
import { FormField } from "../FormField";
import { ChapterItem, KnowledgePointItem } from "./TreeItems";
import "./data.css";

export function useAsyncAction() {
  const [pending, setPending] = useState(false),
    [error, setError] = useState("");
  const lock = useRef(false);
  async function run(action: () => Promise<void>) {
    if (lock.current) return false;
    lock.current = true;
    setPending(true);
    setError("");
    try {
      await action();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return false;
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  return { pending, error, run };
}
export interface NumberInputProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "type" | "onChange" | "value"
> {
  value: string | number;
  onChange: (value: string) => void;
}
export function NumberInput({ value, onChange, ...props }: NumberInputProps) {
  return (
    <AdminTextInput
      {...props}
      type="number"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
export interface DatePickerProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "type" | "onChange" | "value"
> {
  value: string;
  onChange: (value: string) => void;
}
export function DatePicker({ value, onChange, ...props }: DatePickerProps) {
  return (
    <AdminTextInput
      {...props}
      type="date"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
export interface DateRangePickerProps {
  from: string;
  to: string;
  onChange: (value: { from: string; to: string }) => void;
  disabled?: boolean;
  min?: string;
  max?: string;
}
export function DateRangePicker({
  from,
  to,
  onChange,
  disabled,
  min,
  max,
}: DateRangePickerProps) {
  return (
    <div className="yc-stat-grid">
      <FormField label="开始日期">
        <DatePicker
          value={from}
          min={min}
          max={to || max}
          disabled={disabled}
          onChange={(value) => onChange({ from: value, to })}
        />
      </FormField>
      <FormField label="结束日期">
        <DatePicker
          value={to}
          min={from || min}
          max={max}
          disabled={disabled}
          onChange={(value) => onChange({ from, to: value })}
        />
      </FormField>
    </div>
  );
}
export interface OptionSelectorProps {
  label: string;
  value: string;
  options: readonly { id: string; label: string; disabled?: boolean }[];
  onChange: (id: string) => void;
  disabled?: boolean;
  placeholder?: string;
}
export function OptionSelector({
  label,
  value,
  options,
  onChange,
  disabled,
  placeholder,
}: OptionSelectorProps) {
  return (
    <FormField label={label}>
      <AdminSelect
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.id} value={o.id} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </AdminSelect>
    </FormField>
  );
}
export interface PageProgressEditorProps {
  label: string;
  value: number;
  total: number | null;
  disabled?: boolean;
  onCommit: (value: number, reset: boolean) => Promise<void>;
  step?: number;
  resetDescription?: string;
}
export function PageProgressEditor({
  label,
  value,
  total,
  disabled,
  onCommit,
  step = 1,
  resetDescription = "重置仅将当前进度归零，历史活动保留。",
}: PageProgressEditorProps) {
  const [draft, setDraft] = useState(String(value)),
    [resetting, setResetting] = useState(false);
  const action = useAsyncAction();
  useEffect(() => {
    if (!action.error) setDraft(String(value));
  }, [value]);
  const blocked = disabled || action.pending || total === null;
  const commit = async (next: number, reset = false) => {
    if (blocked) return;
    if (
      await action.run(async () => {
        if (!Number.isInteger(next) || next < 0 || next > total!)
          throw new Error(`请输入 0 到 ${total} 的整数`);
        await onCommit(next, reset);
      })
    ) {
      setDraft(String(next));
      setResetting(false);
    }
  };
  return (
    <div className="yc-number-editor">
      <FormField
        label={label}
        hint={total === null ? "请先配置总页数" : `已完成 / 总页数 ${total}`}
        error={action.error}
      >
        <NumberInput
          value={draft}
          min={0}
          max={total ?? 0}
          step={step}
          disabled={blocked}
          onChange={setDraft}
        />
      </FormField>
      <div className="yc-data-actions">
        <ArkButton
          disabled={blocked || value <= 0}
          onClick={() => void commit(value - step)}
        >
          −{step}
        </ArkButton>
        <ArkButton
          disabled={blocked || value >= (total ?? 0)}
          onClick={() => void commit(value + step)}
        >
          +{step}
        </ArkButton>
        <ArkButton
          disabled={blocked}
          onClick={() => void commit(Number(draft))}
        >
          保存页数
        </ArkButton>
        <ArkButton
          disabled={blocked || value === total}
          onClick={() => void commit(total!)}
        >
          完成
        </ArkButton>
        <ArkButton
          disabled={blocked || value === 0}
          onClick={() => setResetting(true)}
        >
          重置
        </ArkButton>
      </div>
      {resetting && (
        <div>
          <p>{resetDescription}</p>
          <ArkButton disabled={blocked} onClick={() => void commit(0, true)}>
            确认重置进度
          </ArkButton>
          <ArkButton onClick={() => setResetting(false)}>取消</ArkButton>
        </div>
      )}
    </div>
  );
}
export interface MasterySelectorProps {
  label?: string;
  value: number;
  labels: readonly string[];
  disabled?: boolean;
  onChange: (value: number) => Promise<void>;
  description?: string;
}
export function MasteryIndicator({
  value,
  labels,
}: {
  value: number;
  labels: readonly string[];
}) {
  return <span>{labels[value] ?? "未评估"}</span>;
}
export function MasterySelector({
  label = "掌握程度",
  value,
  labels,
  disabled,
  onChange,
  description,
}: MasterySelectorProps) {
  const a = useAsyncAction();
  return (
    <FormField label={label} hint={description} error={a.error}>
      <AdminSelect
        value={value}
        disabled={disabled || a.pending}
        onChange={(e) => void a.run(() => onChange(Number(e.target.value)))}
      >
        {labels.map((v, i) => (
          <option key={i} value={i}>
            {v}
          </option>
        ))}
      </AdminSelect>
    </FormField>
  );
}
export interface TreeItem {
  id: string;
  parentId: string | null;
  label: string;
  description?: string;
  branch: boolean;
  order: number;
}
export interface KnowledgeTreeProps {
  label: string;
  items: readonly TreeItem[];
  expandedIds: ReadonlySet<string>;
  onExpandedChange: (ids: Set<string>) => void;
  selectedId?: string;
  onSelect: (id: string) => void;
  matches?: ReadonlySet<string>;
  disabled?: boolean;
  onMove?: (
    id: string,
    parentId: string | null,
    beforeId?: string,
  ) => Promise<void>;
  renderActions?: (item: TreeItem) => ReactNode;
}
export function KnowledgeTree({
  label,
  items,
  expandedIds,
  onExpandedChange,
  selectedId,
  onSelect,
  matches,
  disabled,
  onMove,
  renderActions,
}: KnowledgeTreeProps) {
  const [scroll, setScroll] = useState(0),
    [focused, setFocused] = useState("");
  const ref = useRef<HTMLDivElement>(null),
    action = useAsyncAction();
  const indexed = useMemo(() => {
    const map = new Map(items.map((n) => [n.id, n])),
      children = new Map<string | null, TreeItem[]>();
    for (const n of items) {
      const key = n.parentId;
      if (!children.has(key)) children.set(key, []);
      children.get(key)!.push(n);
    }
    for (const list of children.values())
      list.sort((a, b) => a.order - b.order);
    const visible = new Set<string>();
    if (matches)
      for (const id of matches) {
        let n = map.get(id);
        const seen = new Set<string>();
        while (n && !seen.has(n.id)) {
          visible.add(n.id);
          seen.add(n.id);
          n = n.parentId ? map.get(n.parentId) : undefined;
        }
      }
    const rows: { item: TreeItem; depth: number; pos: number; size: number }[] =
      [];
    const visited = new Set<string>();
    const queue = (children.get(null) ?? [])
      .map((item, i, all) => ({ item, depth: 1, pos: i + 1, size: all.length }))
      .reverse();
    while (queue.length) {
      const row = queue.pop()!;
      if (visited.has(row.item.id) || (matches && !visible.has(row.item.id)))
        continue;
      visited.add(row.item.id);
      rows.push(row);
      if (expandedIds.has(row.item.id) || matches) {
        const list = children.get(row.item.id) ?? [];
        for (let i = list.length - 1; i >= 0; i--)
          queue.push({
            item: list[i],
            depth: row.depth + 1,
            pos: i + 1,
            size: list.length,
          });
      }
    }
    return { rows, children, map };
  }, [items, expandedIds, matches]);
  const rows = indexed.rows,
    start = Math.max(0, Math.min(Math.floor(scroll / 96) - 3, rows.length - 1)),
    end = Math.min(rows.length, start + 14);
  const toggle = (id: string) => {
    const next = new Set(expandedIds);
    next.has(id) ? next.delete(id) : next.add(id);
    onExpandedChange(next);
  };
  const focusRow = (index: number) => {
    const row = rows[index];
    if (!row) return;
    setFocused(row.item.id);
    const el = ref.current;
    if (el) {
      el.scrollTop = Math.max(0, index * 96 - 96);
      requestAnimationFrame(() =>
        el.querySelector<HTMLElement>(`[data-tree-index="${index}"]`)?.focus(),
      );
    }
  };
  const move = (id: string, parent: string | null, before?: string) => {
    if (!disabled && onMove) void action.run(() => onMove(id, parent, before));
  };
  return (
    <section className="yc-data-view" aria-label={label}>
      <div className="yc-data-actions">
        <ArkButton
          onClick={() =>
            onExpandedChange(
              new Set(items.filter((n) => n.branch).map((n) => n.id)),
            )
          }
        >
          全部展开
        </ArkButton>
        <ArkButton onClick={() => onExpandedChange(new Set())}>
          全部折叠
        </ArkButton>
      </div>
      <p className="yc-data-muted">
        方向键浏览与展开，Enter 选择；Alt+↑/↓
        调整同级顺序。拖到章节内可移动层级。
      </p>
      {action.error && (
        <p role="alert" className="yc-data-error">
          {action.error}
        </p>
      )}
      <div
        ref={ref}
        className="yc-tree-window"
        role="tree"
        aria-label={label}
        onScroll={(e) => setScroll(e.currentTarget.scrollTop)}
      >
        <div style={{ height: start * 96 }} aria-hidden="true" />
        {rows.slice(start, end).map(({ item, depth, pos, size }, offset) => {
          const index = start + offset,
            siblings = indexed.children.get(item.parentId) ?? [],
            siblingIndex = siblings.findIndex((v) => v.id === item.id);
          return (
            <div
              key={item.id}
              data-tree-index={index}
              className="yc-tree-row"
              role="treeitem"
              aria-level={depth}
              aria-setsize={size}
              aria-posinset={pos}
              aria-selected={selectedId === item.id}
              aria-expanded={
                item.branch
                  ? expandedIds.has(item.id) || Boolean(matches)
                  : undefined
              }
              tabIndex={
                (
                  rows.slice(start, end).some((r) => r.item.id === focused)
                    ? focused === item.id
                    : index === start
                )
                  ? 0
                  : -1
              }
              style={{ paddingLeft: `${Math.min(depth - 1, 5) * 12 + 8}px` }}
              draggable={Boolean(onMove) && !disabled && !action.pending}
              onFocus={() => setFocused(item.id)}
              onDragStart={(e) => {
                e.dataTransfer.setData("text/plain", item.id);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(e) => {
                if (onMove && !disabled) e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData("text/plain");
                if (indexed.map.has(id))
                  move(
                    id,
                    item.branch ? item.id : item.parentId,
                    item.branch ? undefined : item.id,
                  );
              }}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (
                  e.altKey &&
                  (e.key === "ArrowUp" || e.key === "ArrowDown")
                ) {
                  e.preventDefault();
                  const next =
                    e.key === "ArrowUp"
                      ? siblings[siblingIndex - 1]
                      : siblings[siblingIndex + 2];
                  if (
                    e.key === "ArrowUp"
                      ? siblingIndex > 0
                      : siblingIndex < siblings.length - 1
                  )
                    move(item.id, item.parentId, next?.id);
                } else if (
                  ["ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)
                ) {
                  e.preventDefault();
                  focusRow(
                    e.key === "Home"
                      ? 0
                      : e.key === "End"
                        ? rows.length - 1
                        : index + (e.key === "ArrowUp" ? -1 : 1),
                  );
                } else if (e.key === "ArrowRight" && item.branch) {
                  e.preventDefault();
                  if (!expandedIds.has(item.id)) toggle(item.id);
                  else focusRow(index + 1);
                } else if (e.key === "ArrowLeft") {
                  e.preventDefault();
                  if (expandedIds.has(item.id)) toggle(item.id);
                  else
                    focusRow(
                      rows.findIndex((v) => v.item.id === item.parentId),
                    );
                } else if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(item.id);
                }
              }}
            >
              {item.branch ? (
                <ChapterItem
                  label={item.label}
                  description={`${depth > 6 ? `第 ${depth} 层 · ` : ""}${item.description ?? ""}`}
                  expanded={expandedIds.has(item.id) || Boolean(matches)}
                  onToggle={() => toggle(item.id)}
                  onSelect={() => onSelect(item.id)}
                />
              ) : (
                <KnowledgePointItem
                  label={item.label}
                  description={item.description}
                  onSelect={() => onSelect(item.id)}
                />
              )}
              {renderActions?.(item)}
            </div>
          );
        })}
        <div
          style={{ height: Math.max(0, rows.length - end) * 96 }}
          aria-hidden="true"
        />
        {!rows.length && <p>没有符合条件的节点</p>}
      </div>
    </section>
  );
}
