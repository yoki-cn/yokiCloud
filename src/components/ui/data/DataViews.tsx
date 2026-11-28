import { useState, type ReactNode } from "react";
import { ArkButton } from "../ArkButton";
import { SystemState } from "../SystemState";
import "./data.css";

export interface ChartContainerProps {
  label: string;
  children: ReactNode;
  description?: string;
  loading?: boolean;
  error?: string;
  empty?: boolean;
  emptyText?: string;
  actions?: ReactNode;
}
export function ChartContainer({
  label,
  children,
  description,
  loading,
  error,
  empty,
  emptyText = "暂无数据",
  actions,
}: ChartContainerProps) {
  return (
    <section className="yc-data-view" aria-label={label} aria-busy={loading}>
      <header>
        <h3>{label}</h3>
        {actions}
      </header>
      {description && <p className="yc-data-muted">{description}</p>}
      {loading ? (
        <SystemState kind="loading" title="正在读取数据" />
      ) : error ? (
        <SystemState kind="error" title={error} />
      ) : empty ? (
        <SystemState kind="empty" title={emptyText} />
      ) : (
        children
      )}
    </section>
  );
}
export interface ProgressMeterProps {
  label: string;
  value: number | null;
  detail?: ReactNode;
}
export function ProgressMeter({ label, value, detail }: ProgressMeterProps) {
  return (
    <div className="yc-meter">
      <div>
        <span>{label}</span>
        <strong>
          {value === null ? "暂无进度" : `${(value * 100).toFixed(1)}%`}
        </strong>
      </div>
      {value !== null && <progress aria-label={label} value={value} max={1} />}
      {detail && <small>{detail}</small>}
    </div>
  );
}
export interface SegmentDatum {
  id: string;
  label: string;
  weight: number;
  value: number;
  description?: string;
}
export interface SegmentedProgressBarProps {
  label: string;
  items: readonly SegmentDatum[];
  onSelect?: (id: string) => void;
  denseThreshold?: number;
  disabled?: boolean;
}
export function SegmentedProgressBar({
  label,
  items,
  onSelect,
  denseThreshold = 40,
  disabled,
}: SegmentedProgressBarProps) {
  const [active, setActive] = useState("");
  const total = items.reduce((sum, item) => sum + Math.max(0, item.weight), 0);
  const info = (v: SegmentDatum) =>
    `${v.label} · ${(v.value * 100).toFixed(1)}%${v.description ? ` · ${v.description}` : ""}`;
  return (
    <ChartContainer label={label} empty={!total}>
      <div className="yc-segments" role="group" aria-label={label}>
        {items
          .filter((v) => v.weight > 0)
          .map((v) => (
            <button
              type="button"
              key={v.id}
              style={{ width: `${(v.weight / total) * 100}%` }}
              disabled={disabled || !onSelect}
              title={info(v)}
              aria-label={info(v)}
              onFocus={() => setActive(info(v))}
              onMouseEnter={() => setActive(info(v))}
              onClick={() => onSelect?.(v.id)}
              tabIndex={items.length > denseThreshold ? -1 : 0}
            >
              <span
                style={{ width: `${Math.min(1, Math.max(0, v.value)) * 100}%` }}
              />
            </button>
          ))}
      </div>
      <p role="status">{active || "分段宽度代表总量，填充代表完成比例。"}</p>
      <details open={items.length > denseThreshold}>
        <summary>分段明细（{items.length}）</summary>
        <ul className="yc-data-list">
          {items.map((v) => (
            <li key={v.id}>
              {onSelect ? (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelect(v.id)}
                >
                  {info(v)}
                </button>
              ) : (
                info(v)
              )}
            </li>
          ))}
        </ul>
      </details>
    </ChartContainer>
  );
}
export interface BarDatum {
  id: string;
  label: string;
  value: number;
  description?: string;
  parts?: { id: string; label: string; value: number }[];
}
export interface BarChartProps {
  label: string;
  items: readonly BarDatum[];
  unit: string;
  description?: string;
  onSelect?: (id: string) => void;
  emptyText?: string;
}
export function BarChart({
  label,
  items,
  unit,
  description,
  onSelect,
  emptyText,
}: BarChartProps) {
  const max = Math.max(1, ...items.map((v) => v.value));
  return (
    <ChartContainer
      label={label}
      description={description}
      empty={!items.length}
      emptyText={emptyText}
    >
      <div className="yc-bars">
        {items.map((v) => (
          <div className="yc-bar-row" key={v.id}>
            <div>
              {onSelect ? (
                <button type="button" onClick={() => onSelect(v.id)}>
                  {v.label}
                </button>
              ) : (
                <span>{v.label}</span>
              )}
              <strong>
                {v.value} {unit}
              </strong>
            </div>
            <div className="yc-bar-track" aria-hidden="true">
              <span style={{ width: `${(Math.max(0, v.value) / max) * 100}%` }}>
                {v.parts?.map((part, i) => (
                  <i
                    key={part.id}
                    className={`yc-series-${i % 5}`}
                    style={{
                      width: `${v.value ? (part.value / v.value) * 100 : 0}%`,
                    }}
                  />
                ))}
              </span>
            </div>
            {v.description && <small>{v.description}</small>}
            {v.parts && (
              <small>
                {v.parts
                  .map((p) => `${p.label} ${p.value} ${unit}`)
                  .join(" · ")}
              </small>
            )}
          </div>
        ))}
      </div>
    </ChartContainer>
  );
}
export interface TrendDatum {
  id: string;
  label: string;
  x: number;
  values: Record<string, number | null>;
  annotation?: string;
}
export interface TrendChartProps {
  label: string;
  items: readonly TrendDatum[];
  series: readonly { id: string; label: string }[];
  formatValue?: (value: number) => string;
  min?: number;
  max?: number;
}
export function TrendChart({
  label,
  items,
  series,
  formatValue = String,
  min = 0,
  max = 1,
}: TrendChartProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const left = Math.min(...items.map((v) => v.x)),
    right = Math.max(...items.map((v) => v.x));
  const x = (v: TrendDatum) =>
    right > left ? 24 + ((v.x - left) / (right - left)) * 552 : 300;
  const y = (v: number) => 170 - ((v - min) / (max - min || 1)) * 150;
  const summary = (item: TrendDatum) =>
    `${item.label} · ${series.map((s) => `${s.label}：${item.values[s.id] == null ? "暂无" : formatValue(item.values[s.id]!)}`).join(" · ")}${item.annotation ? ` · ${item.annotation}` : ""}`;
  const current = items.find((v) => v.id === selected);
  return (
    <ChartContainer
      label={label}
      empty={!items.length}
      description="横轴为操作时间；断线表示该时刻没有有效值。"
    >
      <svg
        className="yc-trend"
        viewBox="0 0 600 195"
        role="img"
        aria-label={label}
      >
        <path d="M24 20V170H576" className="yc-chart-axis" />
        <text x="24" y="13">
          {formatValue(max)}
        </text>
        <text x="24" y="166">
          {formatValue(min)}
        </text>
        {series.map((s, index) => {
          let path = "",
            connected = false;
          for (const item of items) {
            const value = item.values[s.id];
            if (value == null) {
              connected = false;
              continue;
            }
            path += `${connected ? "L" : "M"}${x(item)},${y(value)} `;
            connected = true;
          }
          return (
            <g key={s.id} className={`yc-series-${index % 5}`}>
              <path
                d={path}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeDasharray={index ? `${index * 3} 3` : undefined}
              />
              {items
                .filter((v) => v.values[s.id] != null)
                .map((v) => (
                  <circle
                    key={v.id}
                    cx={x(v)}
                    cy={y(v.values[s.id]!)}
                    r={v.annotation ? 4 : 2.5}
                    fill="currentColor"
                    onMouseEnter={() => setSelected(v.id)}
                  >
                    <title>{summary(v)}</title>
                  </circle>
                ))}
            </g>
          );
        })}
        <text x="24" y="190">
          {items[0]?.label.slice(0, 10)}
        </text>
        <text x="576" y="190" textAnchor="end">
          {items.at(-1)?.label.slice(0, 10)}
        </text>
      </svg>
      <p className="yc-data-muted">
        {series.map((s, i) => (
          <span key={s.id} className={`yc-series-${i % 5}`}>
            {s.label}
            {i ? "（虚线）" : "（实线）"}　
          </span>
        ))}
      </p>
      <p role="status">
        {current ? summary(current) : "将指针移到数据点，或展开下方明细。"}
      </p>
      <details>
        <summary>趋势数值与变更原因</summary>
        <ul className="yc-data-list">
          {items.map((v) => (
            <li key={v.id}>
              <button
                type="button"
                onFocus={() => setSelected(v.id)}
                onClick={() => setSelected(v.id)}
              >
                {summary(v)}
              </button>
            </li>
          ))}
        </ul>
      </details>
    </ChartContainer>
  );
}
export interface CalendarDatum {
  date: string;
  value: number;
  description: string;
}
export interface CalendarHeatmapProps {
  label: string;
  items: readonly CalendarDatum[];
  unit: string;
  onSelect?: (date: string) => void;
}
export function CalendarHeatmap({
  label,
  items,
  unit,
  onSelect,
}: CalendarHeatmapProps) {
  const [active, setActive] = useState("");
  const [focus, setFocus] = useState(0);
  const max = Math.max(1, ...items.map((v) => v.value));
  const offset = items[0]
    ? (new Date(items[0].date + "T12:00:00Z").getUTCDay() + 6) % 7
    : 0;
  const info = (v: CalendarDatum) =>
    `${v.date}：${v.value} ${unit} · ${v.description}`;
  return (
    <ChartContainer
      label={label}
      empty={!items.length}
      description="每列一周，周一至周日；无活动日为 0。方向键移动日期，Enter 选择。"
    >
      <div className="yc-calendar-scroll">
        <div className="yc-calendar" role="group" aria-label={label}>
          {Array.from({ length: offset }, (_, i) => (
            <i key={`pad-${i}`} />
          ))}
          {items.map((v, i) => (
            <button
              type="button"
              key={v.date}
              tabIndex={i === Math.min(focus, items.length - 1) ? 0 : -1}
              data-level={v.value === 0 ? 0 : Math.ceil((v.value / max) * 4)}
              aria-label={info(v)}
              title={info(v)}
              onFocus={() => {
                setFocus(i);
                setActive(info(v));
              }}
              onMouseEnter={() => setActive(info(v))}
              onClick={() => onSelect?.(v.date)}
              onKeyDown={(e) => {
                const delta = {
                  ArrowUp: -1,
                  ArrowDown: 1,
                  ArrowLeft: -7,
                  ArrowRight: 7,
                  Home: -i,
                  End: items.length - 1 - i,
                }[e.key];
                if (delta !== undefined) {
                  e.preventDefault();
                  const next = Math.min(
                    items.length - 1,
                    Math.max(0, i + delta),
                  );
                  setFocus(next);
                  (
                    e.currentTarget.parentElement?.querySelectorAll("button")[
                      next
                    ] as HTMLElement
                  )?.focus();
                }
              }}
            >
              {v.value ? "•" : ""}
            </button>
          ))}
        </div>
      </div>
      <p role="status">{active || "选择日期查看活动。"}</p>
    </ChartContainer>
  );
}
export interface StatisticsCardProps {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  onSelect?: () => void;
}
export function StatisticsCard({
  label,
  value,
  detail,
  onSelect,
}: StatisticsCardProps) {
  return (
    <article className="yc-stat-card">
      <h3>{label}</h3>
      <strong>{value}</strong>
      {detail && <div>{detail}</div>}
      {onSelect && <ArkButton onClick={onSelect}>查看详情</ArkButton>}
    </article>
  );
}
