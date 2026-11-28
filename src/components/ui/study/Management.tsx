import { FilePicker } from "../FilePicker";
import { exportSubject, parseSubjectFile, downloadSubjectJson, subjectTemplate, type SubjectPackage } from "../../../features/study/subjectTransfer";
import { PersistenceManager, GoalDateEditor } from "../data/ItemViews";
import { useState } from "react";
import { ArkButton } from "../ArkButton";
import { FormField } from "../FormField";
import {
  EntityEditor,
  RestoreConfirmDialog,
  DataResetDialog,
  ConfirmAction,
  OutlineImporter as Importer,
  type EntityField,
} from "../data/EntityForms";
import {
  OptionSelector,
  DateRangePicker,
  useAsyncAction,
} from "../data/DataControls";
import { ChartContainer } from "../data/DataViews";
import {
  ancestors,
  dayNumber,
  goalStatus,
  percent,
  pointsIn,
} from "../../../features/study/calculations";
import { localDate, operationLabels } from "../../../features/study/model";
import { parseBackup, type Backup } from "../../../features/study/validation";
import type { StudySlotProps } from "../../../features/study/componentContracts";

export function KnowledgeNodeEditor(p: StudySlotProps) {
  const n = p.nodes.find((n) => n.id === p.pointId),
    [kind, setKind] = useState("point");
  const fields: EntityField[] = [
    { name: "name", label: "名称", value: n?.name, required: true },
    {
      name: "parent",
      label: "所属章节",
      type: "select",
      value: n?.parentId ?? "",
      options: [
        { id: "", label: "科目根目录" },
        ...p.nodes
          .filter(
            (v) =>
              v.type === "chapter" &&
              (!n || !ancestors(p.data, v).includes(n.id)),
          )
          .map((v) => ({ id: v.id, label: v.name })),
      ],
    },
    ...((n?.type ?? kind) === "point"
      ? [
          {
            name: "pages",
            label: "总页数（留空为待配置）",
            type: "number" as const,
            min: 1,
            step: 1,
            value: n?.totalPages ?? "",
          },
          {
            name: "start",
            label: "起始页码（可选）",
            type: "number" as const,
            min: 1,
            value: n?.startPage ?? "",
          },
          {
            name: "end",
            label: "结束页码（可选）",
            type: "number" as const,
            min: 1,
            value: n?.endPage ?? "",
          },
        ]
      : []),
    { name: "note", label: "备注", type: "textarea", value: n?.note },
  ];
  return (
    <div className="yc-data-view">
      <OptionSelector
        label="选择节点进行管理"
        value={p.pointId}
        placeholder="新增节点"
        options={p.nodes.map((v) => ({ id: v.id, label: v.name }))}
        onChange={p.onSelectPoint}
      />
      {!n && (
        <OptionSelector
          label="节点类型"
          value={kind}
          options={[
            { id: "point", label: "知识点" },
            { id: "chapter", label: "章节" },
          ]}
          onChange={setKind}
        />
      )}
      <EntityEditor
        key={`${n?.id ?? "new"}-${p.subjectId}-${kind}`}
        label={n ? "编辑节点" : "新增节点"}
        disabled={p.disabled || !p.subjectId}
        fields={fields}
        submitLabel="保存节点"
        description={
          <p>
            缩小总页数会截断所有轮次的越界进度；原日志保留，不增加学习量。移动目录保留稳定
            ID 和记录。
          </p>
        }
        onSave={(v) => {
          if (Boolean(v.start) !== Boolean(v.end))
            return Promise.reject(new Error("起止页码需要同时填写"));
          return p.dispatch({
            type: "node",
            id: n?.id,
            subjectId: p.subjectId!,
            kind: (n?.type ?? kind) as "point" | "chapter",
            value: {
              name: v.name,
              parentId: v.parent || null,
              totalPages:
                (n?.type ?? kind) === "chapter"
                  ? null
                  : v.start && v.end
                    ? Number(v.end) - Number(v.start) + 1
                    : v.pages
                      ? Number(v.pages)
                      : null,
              startPage: v.start ? Number(v.start) : undefined,
              endPage: v.end ? Number(v.end) : undefined,
              note: v.note,
            },
          });
        }}
      />
      {n && (
        <>
          <RoundScopeEditor {...p} targetId={n.id} />
          <ConfirmAction
            label="删除节点"
            disabled={p.disabled}
            description={`删除「${n.name}」及其下属 ${pointsIn(p.data, n.id).length} 个知识点的目录入口，历史记录保留。`}
            onConfirm={() => p.dispatch({ type: "deleteNode", id: n.id })}
          />
        </>
      )}
    </div>
  );
}
export function RoundScopeEditor(p: StudySlotProps & { targetId: string }) {
  const a = useAsyncAction();
  const excluded = p.data.scopes.some(
    (s) => s.roundId === p.roundId && s.targetId === p.targetId,
  );
  return (
    <div>
      <ArkButton
        disabled={
          p.disabled ||
          a.pending ||
          p.data.rounds.find((r) => r.id === p.roundId)?.archived
        }
        onClick={() =>
          void a.run(() =>
            p.dispatch({
              type: "scope",
              roundId: p.roundId,
              targetId: p.targetId,
              excluded: !excluded,
            }),
          )
        }
      >
        {excluded ? "移除本级排除" : "排除本轮"}
      </ArkButton>
      <small>上级排除会继承；移除本级排除不覆盖上级设置。</small>
      {a.error && <p role="alert">{a.error}</p>}
    </div>
  );
}
export function OutlineImporter(p: StudySlotProps) {
  return (
    <Importer
      disabled={p.disabled || !p.subjectId}
      parents={p.nodes
        .filter((n) => n.type === "chapter")
        .map((n) => ({ id: n.id, label: n.name }))}
      onImport={(v) =>
        p.dispatch({
          type: "outline",
          subjectId: p.subjectId!,
          parentId: v.parentId || null,
          text: v.text,
          format: v.format,
        })
      }
    />
  );
}
export function SubjectEditor(p: StudySlotProps) {
  const a = useAsyncAction();
  const subjects = p.data.subjects
    .filter((s) => !s.deleted)
    .sort((a, b) => a.order - b.order);
  return (
    <div className="yc-data-view">
      <EntityEditor
        label="新增科目"
        disabled={p.disabled}
        fields={[
          { name: "name", label: "新科目名称", required: true },
          {
            name: "weight",
            label: "初始权重",
            type: "number",
            min: 0,
            max: 1e9,
            step: "any",
            value: 1,
            required: true,
          },
        ]}
        onSave={(v) =>
          p.dispatch({
            type: "subject",
            name: v.name,
            weight: Number(v.weight),
          })
        }
        submitLabel="新增科目"
      />
      {subjects.map((s, i) => (
        <details key={s.id}>
          <summary>
            {s.name} · 权重 {s.weight}
          </summary>
          <EntityEditor
            label="编辑科目"
            disabled={p.disabled}
            fields={[
              {
                name: "name",
                label: "科目名称",
                required: true,
                value: s.name,
              },
              {
                name: "weight",
                label: "权重",
                type: "number",
                min: 0,
                max: 1e9,
                step: "any",
                value: s.weight,
                required: true,
              },
            ]}
            onSave={(v) =>
              p.dispatch({
                type: "subject",
                id: s.id,
                name: v.name,
                weight: Number(v.weight),
              })
            }
          />
          <div className="yc-data-actions">
            <ArkButton
              disabled={p.disabled || a.pending || i === 0}
              onClick={() =>
                void a.run(() => {
                  const ids = subjects.map((v) => v.id);
                  [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]];
                  return p.dispatch({ type: "reorder", ids });
                })
              }
            >
              上移科目
            </ArkButton>
            <RoundScopeEditor {...p} targetId={s.id} />
            <ConfirmAction
              label="删除科目"
              disabled={p.disabled}
              description={`删除 ${s.name} 的目录和当前统计，保留历史日志。`}
              onConfirm={() => p.dispatch({ type: "deleteNode", id: s.id })}
            />
          </div>
        </details>
      ))}
      <ArkButton
        disabled={p.disabled || a.pending}
        onClick={() => void a.run(() => p.dispatch({ type: "equalWeights" }))}
      >
        恢复等权重
      </ArkButton>
      {a.error && <p role="alert">{a.error}</p>}
    </div>
  );
}
export function StudyRoundManager(p: StudySlotProps) {
  const [id, setId] = useState("");
  const r = p.data.rounds.find((r) => r.id === id),
    a = useAsyncAction();
  const rounds = [...p.data.rounds].sort((a, b) => a.order - b.order);
  return (
    <div className="yc-data-view">
      <OptionSelector
        label="选择轮次编辑"
        value={id}
        placeholder="新增轮次"
        options={rounds.map((r) => ({
          id: r.id,
          label: r.name + (r.archived ? "（已归档）" : ""),
        }))}
        onChange={setId}
      />
      <EntityEditor
        key={id}
        label="轮次管理"
        disabled={p.disabled}
        fields={[
          { name: "name", label: "轮次名称", value: r?.name, required: true },
          {
            name: "archived",
            label: "轮次状态",
            type: "select",
            value: r?.archived ? "yes" : "no",
            options: [
              { id: "no", label: "学习中" },
              { id: "yes", label: "已归档" },
            ],
          },
        ]}
        onSave={(v) =>
          p.dispatch({
            type: "round",
            id: r?.id,
            name: v.name,
            archived: v.archived === "yes",
          })
        }
        description={
          <p>新增轮次从零开始；目录与掌握程度共享，归档保留全部记录。</p>
        }
      />
      {r && (
        <>
          <ArkButton
            disabled={p.disabled || a.pending || rounds[0]?.id === r.id}
            onClick={() =>
              void a.run(() => {
                const ids = rounds.map((r) => r.id),
                  i = ids.indexOf(r.id);
                [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]];
                return p.dispatch({ type: "reorder", ids });
              })
            }
          >
            上移轮次
          </ArkButton>
          <ConfirmAction
            label="删除轮次"
            disabled={p.disabled}
            description={`删除 ${r.name} 的进度、目标、日志、掌握历史与快照；其他轮次保留。建议先导出备份。`}
            onConfirm={() => p.dispatch({ type: "deleteRound", id: r.id })}
          />
        </>
      )}
      {a.error && <p role="alert">{a.error}</p>}
    </div>
  );
}
export function GoalList(p: StudySlotProps) {
  const [filter, setFilter] = useState("");
  const rows = [
    ...p.data.subjects.filter((s) => !s.deleted),
    ...p.data.nodes.filter((n) => !n.deleted),
  ]
    .map((n) => ({ n, g: goalStatus(p.data, p.roundId, n.id) }))
    .filter((v) => !filter || v.g.status === filter)
    .sort((a, b) =>
      (a.g.goal?.deadline ?? "9999").localeCompare(
        b.g.goal?.deadline ?? "9999",
      ),
    );
  return (
    <div className="yc-data-view">
      <OptionSelector
        label="目标状态筛选"
        value={filter}
        placeholder="全部状态"
        onChange={setFilter}
        options={[
          "未设置目标",
          "进行中",
          "即将到期",
          "已逾期",
          "按时完成",
          "逾期完成",
        ].map((label) => ({ id: label, label }))}
      />
      {rows.map(({ n, g }) => (
        <details key={n.id}>
          <summary>
            {n.name} · {g.status} · {g.goal?.deadline ?? "未设期限"}
          </summary>
          <GoalDateEditor
            key={`${n.id}-${p.roundId}`}
            label={n.name}
            disabled={
              p.disabled ||
              p.data.rounds.find((r) => r.id === p.roundId)?.archived
            }
            description={
              <p>
                {percent(g.progress.ratio)} · 剩余 {g.remaining} 页 · 待配置{" "}
                {g.progress.unconfigured} 个
                {g.daily !== null ? ` · 每日建议 ${g.daily} 页` : ""}
                ；清空日期后保存可移除目标。
              </p>
            }
            value={g.goal?.deadline}
            onSave={(date) =>
              p.dispatch({
                type: "goal",
                roundId: p.roundId,
                targetId: n.id,
                date,
              })
            }
          />
        </details>
      ))}
      {!rows.length && <p>暂无符合条件的目标。</p>}
    </div>
  );
}
export function StudyLogEditor(p: StudySlotProps) {
  const log = p.data.logs.find((l) => l.id === p.selectedLog);
  if (!log)
    return <p>从下方历史列表选择“编辑日志”，可以纠正学习日、时长和计量。</p>;
  const changes = p.data.changes.filter((c) => c.logId === log.id);
  return (
    <div>
      <EntityEditor
        key={log.id}
        label="日志纠错"
        disabled={p.disabled || log.voided}
        fields={[
          {
            name: "date",
            label: "实际学习日期",
            type: "date",
            value: log.date,
            max: localDate(),
            required: true,
          },
          {
            name: "minutes",
            label: "时长（分钟）",
            type: "number",
            min: 0,
            max: 1440,
            value: log.minutes,
            required: true,
          },
          { name: "note", label: "备注", type: "textarea", value: log.note },
          ...changes.map((c) => ({
            name: c.id,
            label: `${p.data.nodes.find((n) => n.id === c.pointId)?.name ?? c.pointId} · ${operationLabels[c.operation]} · ${c.before} → ${c.after} 页 · 计量`,
            type: "number" as const,
            min: 0,
            max: c.credited,
            value: c.credited,
            required: true,
          })),
        ]}
        description={
          <p>纠错修正原日期活动量与当前进度；保留原始变更和纠正关系。</p>
        }
        onSave={(v) =>
          p.dispatch({
            type: "correctLog",
            id: log.id,
            date: v.date,
            minutes: Number(v.minutes),
            note: v.note,
            voided: false,
            credits: changes.map((c) => ({
              changeId: c.id,
              pages: Number(v[c.id]),
            })),
          })
        }
        submitLabel="保存纠错"
      />
      <ConfirmAction
        label="作废学习记录"
        disabled={p.disabled || log.voided}
        description="移除本记录的统计时长与学习量，修正当前进度，保留审计记录。"
        onConfirm={() =>
          p.dispatch({
            type: "correctLog",
            id: log.id,
            date: log.date,
            minutes: 0,
            note: log.note,
            voided: true,
            credits: [],
          })
        }
      />
    </div>
  );
}
export function ChartFilter(p: StudySlotProps) {
  const [error, setError] = useState("");
  return (
    <div className="yc-data-view">
      <div className="yc-stat-grid">
        <OptionSelector
          label="统计科目"
          value={p.filter.subjectId ?? ""}
          placeholder="全部科目"
          options={p.data.subjects
            .filter((s) => !s.deleted)
            .map((s) => ({ id: s.id, label: s.name }))}
          onChange={(subjectId) =>
            p.onActivityFilterChange({
              ...p.filter,
              subjectId: subjectId || undefined,
            })
          }
        />
        <OptionSelector
          label="轮次范围"
          value={p.filter.roundId ? "current" : "all"}
          options={[
            { id: "current", label: "当前轮次" },
            { id: "all", label: "跨轮次活动（进度仍分轮）" },
          ]}
          onChange={(value) =>
            p.onActivityFilterChange({
              ...p.filter,
              roundId: value === "all" ? undefined : p.roundId,
            })
          }
        />
        <OptionSelector
          label="活动聚合"
          value={p.grain}
          options={[
            { id: "day", label: "日" },
            { id: "week", label: "周（周一开始）" },
            { id: "month", label: "月" },
          ]}
          onChange={(v) => p.onGrainChange(v as StudySlotProps["grain"])}
        />
      </div>
      <DateRangePicker
        from={p.filter.from ?? ""}
        to={p.filter.to ?? ""}
        onChange={(value) => {
          const days = dayNumber(value.to) - dayNumber(value.from);
          if (!Number.isFinite(days) || days < 0 || days > 3660) {
            setError("日期必须有效、有序且不超过十年");
            return;
          }
          setError("");
          p.onActivityFilterChange({ ...p.filter, ...value });
        }}
      />
      {error && <p role="alert">{error}</p>}
      <p>
        日期与跨轮筛选用于活动数据；状态、掌握和进度仍按当前轮次有效范围展示。
      </p>
    </div>
  );
}
export function SubjectTransfer(p: StudySlotProps) {
  const a = useAsyncAction();
  const [packages, setPackages] = useState<SubjectPackage[]>([]);
  const [selected, setSelected] = useState("0");
  const [exportId, setExportId] = useState("");
  const [message, setMessage] = useState("");
  const subjects = p.data.subjects.filter(s => !s.deleted);
  const chosen = packages[Number(selected)];
  return <section className="yc-data-view" aria-label="单科目导入导出">
    <h3>单科目导入导出</h3>
    <p>导入会新增独立科目副本，保留其他科目。同名自动加后缀，学习轮次独立保留。</p>
    <div className="yc-data-actions">
      <ArkButton onClick={() => downloadSubjectJson(subjectTemplate, "study-subject-template.json")}>下载科目模板</ArkButton>
    </div>
    <OptionSelector label="导出科目" disabled={!subjects.length || p.disabled} value={exportId || subjects[0]?.id || ""} onChange={setExportId} options={subjects.map(s => ({ id: s.id, label: s.name }))} />
    <ArkButton disabled={p.disabled || !subjects.length} onClick={() => void a.run(async () => {
      downloadSubjectJson(exportSubject(p.data, exportId || subjects[0].id), "study-subject.json");
    })}>导出单个科目</ArkButton>
    <FormField label="选择单科目 JSON、科目模板或完整备份">
      <FilePicker accept=".json,application/json" disabled={p.disabled || a.pending} onChange={e => {
        const file = e.target.files?.[0]; e.target.value = ""; setPackages([]); setMessage("");
        if (file) void a.run(async () => {
          if (file.size > 100 * 1024 * 1024) throw new Error("文件超过100MB");
          const list = parseSubjectFile(await file.text());
          if (!list.length) throw new Error("文件中没有可导入的科目");
          setPackages(list); setSelected("0");
        });
      }} />
    </FormField>
    {chosen && <>
      <OptionSelector label="选择要导入的科目" value={selected} onChange={setSelected} options={packages.map((v, i) => ({ id: String(i), label: v.data.subjects[0].name }))} />
      <p>将新增「{chosen.data.subjects[0].name}」：{chosen.data.nodes.length} 个目录节点、{chosen.data.logs.length} 条学习日志、{chosen.data.rounds.length} 个独立轮次。导入后请切换到该科目的轮次查看进度。</p>
      <ArkButton disabled={p.disabled || a.pending} onClick={() => void a.run(async () => {
        await p.dispatch({ type: "importSubject", value: chosen });
        setPackages([]); setMessage("科目已导入，其他科目保持不变。请切换到导入的学习轮次查看。");
      })}>确认新增科目</ArkButton>
      <ArkButton disabled={a.pending} onClick={() => setPackages([])}>取消导入</ArkButton>
    </>}
    {message && <p role="status">{message}</p>}
    {a.error && <p role="alert" className="yc-data-error">{a.error}</p>}
  </section>;
}
export function BackupManager(p: StudySlotProps) {
  const [backup, setBackup] = useState<Backup | null>(null),
    a = useAsyncAction();
  return (
    <ChartContainer label="备份与恢复">
      <SubjectTransfer {...p} />
      <hr />
      <h3>完整备份与覆盖恢复</h3>
      <dl className="yc-storage-stats yc-backup-stats">
        <div><dt>当前修订</dt><dd>{p.data.meta.revision}</dd></div>
        <div><dt>最近导出</dt><dd>{p.data.meta.backupAt ? new Date(p.data.meta.backupAt).toLocaleString() : "尚未导出"}</dd></div>
        <div><dt>最近导入</dt><dd>{p.data.meta.importedAt ? new Date(p.data.meta.importedAt).toLocaleString() : "尚未导入"}</dd></div>
      </dl>
      <ArkButton
        disabled={p.storage.status === "saving" || a.pending}
        onClick={() => void a.run(p.storage.onExport)}
      >
        {p.storage.status === "failed" ? "导出未保存草稿" : "导出完整备份"}
      </ArkButton>
      <p>下载发起后请自行确认文件已保存。持久化授权不能替代备份。</p>
      <FormField label="选择 JSON 备份进行恢复">
        <FilePicker
          accept=".json,application/json"
          disabled={p.disabled}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            setBackup(null);
            if (file)
              void a.run(async () => {
                if (file.size > 100 * 1024 * 1024)
                  throw new Error("备份超过100MB");
                setBackup(parseBackup(await file.text()));
              });
          }}
        />
      </FormField>
      {backup && (
        <RestoreConfirmDialog
          label="确认覆盖恢复"
          disabled={p.disabled}
          description={`已验证备份：${backup.data.subjects.length} 个科目、${backup.data.nodes.length} 个节点、${backup.data.logs.length} 条日志，导出于 ${backup.exportedAt}。覆盖当前数据，失败保留原数据库。`}
          onConfirm={async () => {
            await p.storage.onRestore(backup);
            setBackup(null);
          }}
        />
      )}
      <PersistenceManager
        status={p.storage.persistence}
        onRequest={p.storage.onRequestPersistence}
      />
      <DataResetDialog
        label="重置学习数据"
        disabled={p.disabled}
        confirmationText="重置学习数据"
        description="将替换当前学习数据库，其他网站数据不受影响。请先导出备份，再输入确认文本。"
        onConfirm={p.storage.onReset}
      />
      {p.storage.status === "failed" && (
        <>
          <ArkButton
            disabled={a.pending}
            onClick={() => void a.run(p.storage.onRetry)}
          >
            重试保存
          </ArkButton>
          <ConfirmAction
            label="放弃草稿并重新加载"
            description="请先导出草稿，重新加载将丢弃未保存修改。"
            onConfirm={p.storage.onDiscard}
          />
        </>
      )}
      {a.error && (
        <p role="alert" className="yc-data-error">
          {a.error}
        </p>
      )}
    </ChartContainer>
  );
}
