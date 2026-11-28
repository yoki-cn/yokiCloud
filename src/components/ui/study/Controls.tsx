import { StudyDurationInput } from "../data/WorkflowViews";
import { useEffect, useMemo, useState } from "react";
import { ArkButton } from "../ArkButton";
import { AdminTextInput, AdminTextarea } from "../AdminControls";
import { FormField } from "../FormField";
import {
  KnowledgeTree as Tree,
  MasterySelector as Mastery,
  PageProgressEditor as Pages,
  OptionSelector,
  useAsyncAction,
} from "../data/DataControls";
import { ChartContainer } from "../data/DataViews";
import { included, pointStatus } from "../../../features/study/calculations";
import {
  localDate,
  masteryLabels,
  operationLabels,
  type Mastery as MasteryValue,
} from "../../../features/study/model";
import type { StudySlotProps } from "../../../features/study/componentContracts";

export function KnowledgeTree(p: StudySlotProps) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const key = `yc-study-tree:${p.subjectId ?? "all"}`;
  useEffect(() => {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
      setExpanded(
        new Set(
          Array.isArray(value)
            ? value.filter((v) => typeof v === "string")
            : [],
        ),
      );
    } catch {
      setExpanded(new Set());
    }
  }, [key]);
  const nodes = useMemo(
    () =>
      p.nodes.map((n) => ({
        id: n.id,
        parentId: n.parentId,
        label: n.name,
        order: n.order,
        branch: n.type === "chapter",
        description:
          n.type === "point"
            ? `${pointStatus(p.data, p.roundId, n)} · ${p.data.progress.find((v) => v.pointId === n.id && v.roundId === p.roundId)?.pages ?? 0}/${n.totalPages ?? "未配置"} 页 · ${masteryLabels[n.mastery]}`
            : `章节 · ${included(p.data, p.roundId, n) ? "参与本轮" : "不参与本轮"}`,
      })),
    [p.nodes, p.data, p.roundId],
  );
  const matches = useMemo(
    () =>
      p.query || p.stateFilter || p.masteryFilter
        ? new Set(
            p.nodes
              .filter(
                (n) =>
                  n.name.toLowerCase().includes(p.query.toLowerCase()) &&
                  (!p.stateFilter ||
                    (n.type === "point" &&
                      pointStatus(p.data, p.roundId, n) === p.stateFilter)) &&
                  (!p.masteryFilter ||
                    (n.type === "point" &&
                      n.mastery === Number(p.masteryFilter))),
              )
              .map((n) => n.id),
          )
        : undefined,
    [p.nodes, p.data, p.roundId, p.query, p.stateFilter, p.masteryFilter],
  );
  return (
    <Tree
      label="知识体系"
      items={nodes}
      selectedId={p.pointId}
      onSelect={p.onSelectPoint}
      matches={matches}
      expandedIds={expanded}
      onExpandedChange={(value) => {
        setExpanded(value);
        try {
          localStorage.setItem(key, JSON.stringify([...value]));
        } catch {
          /* Expansion preferences are optional, never business data. */
        }
      }}
      disabled={p.disabled}
      onMove={async (id, parentId, beforeId) => {
        await p.dispatch({ type: "moveNode", id, parentId, beforeId });
      }}
    />
  );
}
export function PageProgressEditor(p: StudySlotProps) {
  const n = p.data.nodes.find((n) => n.id === p.pointId && n.type === "point");
  if (!n) return <p>选择知识点后编辑页数。</p>;
  const pages =
    p.data.progress.find((v) => v.pointId === n.id && v.roundId === p.roundId)
      ?.pages ?? 0;
  return (
    <Pages
      key={`${n.id}-${p.roundId}`}
      label={`${n.name} 已完成页数`}
      value={pages}
      total={n.totalPages}
      disabled={
        p.disabled ||
        p.data.rounds.find((r) => r.id === p.roundId)?.archived ||
        !included(p.data, p.roundId, n)
      }
      onCommit={(value, reset) =>
        p.dispatch({
          type: "record",
          roundId: p.roundId,
          subjectId: n.subjectId,
          date: localDate(),
          minutes: 0,
          note: "",
          operation: reset ? "reset" : value < pages ? "correction" : "study",
          updates: [{ pointId: n.id, pages: value }],
        })
      }
    />
  );
}
export function MasterySelector(p: StudySlotProps) {
  const n = p.data.nodes.find((n) => n.id === p.pointId && n.type === "point");
  return n ? (
    <Mastery
      label={`${n.name} 掌握程度`}
      value={n.mastery}
      labels={masteryLabels}
      disabled={p.disabled}
      description="跨轮共享，不改变学习页数。"
      onChange={(value) =>
        p.dispatch({
          type: "mastery",
          roundId: p.roundId,
          pointId: n.id,
          value: value as MasteryValue,
        })
      }
    />
  ) : (
    <p>请选择知识点。</p>
  );
}
export function QuickStudyRecorder(p: StudySlotProps) {
  const [subject, setSubject] = useState(p.subjectId ?? ""),
    [date, setDate] = useState(localDate()),
    [minutes, setMinutes] = useState(""),
    [note, setNote] = useState("");
  const [updates, setUpdates] = useState<Record<string, string>>({});
  const action = useAsyncAction();
  const points = p.data.nodes.filter(
    (n) =>
      !n.deleted &&
      n.type === "point" &&
      n.subjectId === subject &&
      included(p.data, p.roundId, n),
  );
  return (
    <ChartContainer
      label="快捷学习记录"
      description="可只记时长；多知识点共用一次时长。页数填写累计已完成值。"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (p.disabled) return;
          void action
            .run(() =>
              p.dispatch({
                type: "record",
                roundId: p.roundId,
                subjectId: subject,
                date,
                minutes: Number(minutes || 0),
                note,
                operation: date < localDate() ? "backfill" : "study",
                updates: Object.entries(updates)
                  .filter(([, value]) => value !== "")
                  .map(([pointId, pages]) => ({
                    pointId,
                    pages: Number(pages),
                  })),
              }),
            )
            .then((ok) => {
              if (ok) {
                setMinutes("");
                setUpdates({});
                setNote("");
              }
            });
        }}
      >
        <fieldset
          disabled={
            p.disabled ||
            action.pending ||
            p.data.rounds.find((r) => r.id === p.roundId)?.archived
          }
          className="study-body"
        >
          <OptionSelector
            label="记录科目"
            value={subject}
            options={p.data.subjects
              .filter((s) => !s.deleted)
              .map((s) => ({ id: s.id, label: s.name }))}
            placeholder="请选择科目"
            onChange={(id) => {
              setSubject(id);
              setUpdates({});
            }}
          />
          <FormField label="学习日期">
            <AdminTextInput
              type="date"
              name="date"
              value={date}
              max={localDate()}
              required
              onChange={(e) => setDate(e.target.value)}
            />
          </FormField>
          <StudyDurationInput
            label="学习分钟"
            name="minutes"
            value={minutes}
            onChange={setMinutes}
          />
          <details>
            <summary>同时记录知识点进度（可选）</summary>
            {points.map((n) => (
              <FormField
                key={n.id}
                label={`${n.name} / ${n.totalPages ?? "待配置"} 页`}
              >
                <AdminTextInput
                  type="number"
                  min={0}
                  max={n.totalPages ?? 0}
                  disabled={n.totalPages === null}
                  value={updates[n.id] ?? ""}
                  onChange={(e) =>
                    setUpdates({ ...updates, [n.id]: e.target.value })
                  }
                />
              </FormField>
            ))}
          </details>
          <FormField label="记录备注">
            <AdminTextarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </FormField>
          <ArkButton type="submit" disabled={!subject}>
            保存快捷记录
          </ArkButton>
          {action.error && (
            <p role="alert" className="yc-data-error">
              {action.error}
            </p>
          )}
        </fieldset>
      </form>
    </ChartContainer>
  );
}
export function LocalDataStatus(p: StudySlotProps) {
  const a = useAsyncAction(),
    s = p.storage;
  const labels = {
    loading: "初始化中",
    saving: "正在保存",
    saved: p.data.subjects.length ? "本地数据已保存" : "尚未建立学习数据",
    failed: "数据保存失败",
  };
  return (
    <ChartContainer label="本地数据状态">
      <p role="status" className="yc-status-tags">
        <span className="yc-status-tag">{labels[s.status]}</span><span className="yc-status-tag yc-status-tag-warm">
        {p.data.meta.backupAt
          ? `上次导出 ${new Date(p.data.meta.backupAt).toLocaleString()}`
          : "尚未备份"}</span><span className="yc-status-tag">
        {p.data.meta.backupRevision !== p.data.meta.revision
          ? "有未备份修改"
          : "导出后无修改"}</span>
      </p>
      {s.error && (
        <p role="alert" className="yc-data-error">
          {s.error}
        </p>
      )}
      <details className="yc-storage-details">
        <summary>保存、备份与持久化</summary>
        <dl className="yc-storage-stats">
          <div><dt>知识点</dt><dd>{p.data.nodes.filter(n => n.type === "point" && !n.deleted).length}</dd></div>
          <div><dt>学习日志</dt><dd>{p.data.logs.length}</dd></div>
          <div><dt>估算数据大小</dt><dd>{(new Blob([JSON.stringify(p.data)]).size / 1024).toFixed(1)} KB</dd></div>
        </dl>
        <div className="yc-storage-note"><strong>浏览器持久化 · {s.persistence}</strong><p>持久化授权可降低数据被清理的风险。请定期导出备份，并确认下载文件已保存。</p></div>
        <div className="yc-data-actions">
          <ArkButton
            disabled={s.status === "saving" || a.pending}
            onClick={() => void a.run(s.onExport)}
          >
            {s.status === "failed" ? "导出未保存草稿" : "导出备份"}
          </ArkButton>
          <ArkButton disabled={p.disabled} onClick={s.onImport}>
            导入科目 / 备份
          </ArkButton>
          <ArkButton onClick={s.onOpenSettings}>数据设置</ArkButton>
          <ArkButton
            disabled={a.pending}
            onClick={() => void a.run(s.onRequestPersistence)}
          >
            申请持久化
          </ArkButton>
          {s.status === "failed" && (
            <ArkButton
              disabled={a.pending}
              onClick={() => void a.run(s.onRetry)}
            >
              重试保存
            </ArkButton>
          )}
        </div>
        {a.error && (
          <p role="alert" className="yc-data-error">
            {a.error}
          </p>
        )}
      </details>
    </ChartContainer>
  );
}
export function StudyHistoryList(p: StudySlotProps) {
  const [limit, setLimit] = useState(30);
  const accept = (date: string, roundId: string, subjectId?: string) =>
    (!p.filter.roundId || p.filter.roundId === roundId) &&
    (!p.filter.subjectId || subjectId === p.filter.subjectId) &&
    (!p.filter.from || date >= p.filter.from) &&
    (!p.filter.to || date <= p.filter.to) &&
    (!p.historyDate || date === p.historyDate);
  const entries = [
    ...p.data.logs
      .filter((l) => accept(l.date, l.roundId, l.subjectId))
      .map((l) => ({
        id: l.id,
        date: l.date,
        at: l.createdAt,
        text: `${p.data.subjects.find((s) => s.id === l.subjectId)?.name ?? "已删除科目"} · ${l.minutes} 分钟${l.voided ? " · 已作废" : ""} · ${l.note}`,
        edit: l.id,
      })),
    ...p.data.changes
      .filter((c) => accept(c.date, c.roundId, c.subjectId))
      .map((c) => ({
        id: c.id,
        date: c.date,
        at: c.createdAt,
        text: `${operationLabels[c.operation]} · ${p.data.nodes.find((n) => n.id === c.pointId)?.name ?? c.pointId}${p.data.nodes.find((n) => n.id === c.pointId)?.deleted ? "（已删除）" : ""} · ${c.before} → ${c.after} 页 · 计量 ${c.credited} 页${c.correctedChangeId ? ` · 纠正 ${c.correctedChangeId}` : ""}`,
        edit: c.logId,
      })),
    ...p.data.masteryHistory
      .filter((h) =>
        accept(
          localDate(new Date(h.createdAt)),
          h.roundId,
          p.data.nodes.find((n) => n.id === h.pointId)?.subjectId,
        ),
      )
      .map((h) => ({
        id: h.id,
        date: localDate(new Date(h.createdAt)),
        at: h.createdAt,
        text: `掌握调整 · ${p.data.nodes.find((n) => n.id === h.pointId)?.name ?? h.pointId} · ${masteryLabels[h.before]} → ${masteryLabels[h.after]} · ${h.note}`,
        edit: undefined,
      })),
  ].sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at));
  return (
    <ChartContainer
      label="学习与调整历史"
      empty={!entries.length}
      description="学习日与操作时间分别展示；原始变更、纠错和已删除节点记录保留。"
    >
      <ol className="yc-data-list">
        {entries.slice(0, limit).map((v) => (
          <li key={v.id}>
            <strong>学习日 {v.date}</strong>
            <p>{v.text}</p>
            <small>操作时间 {new Date(v.at).toLocaleString()}</small>
            {v.edit && (
              <ArkButton onClick={() => p.onSelectLog(v.edit!)}>
                编辑日志
              </ArkButton>
            )}
          </li>
        ))}
      </ol>
      {limit < entries.length && (
        <ArkButton onClick={() => setLimit(limit + 30)}>显示更多记录</ArkButton>
      )}
    </ChartContainer>
  );
}
