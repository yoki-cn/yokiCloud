import { Tooltip } from "../data/WorkflowViews";
import { ChevronDown } from "lucide-react";
import { parseOutlineUpdate, prepareOutlineUpdate, type OutlineUpdate } from "../../../features/study/outlineUpdate";
import { FilePicker } from "../FilePicker";
import { exportSubject, parseSubjectFile, downloadSubjectJson, subjectTemplate, type SubjectPackage } from "../../../features/study/subjectTransfer";
import { PersistenceManager, GoalDateEditor } from "../data/ItemViews";
import { useMemo, useState } from "react";
import { ArkButton } from "../ArkButton";
import { FormField } from "../FormField";
import {
  EntityEditor,
  ConfirmAction,
  OutlineImporter as Importer,
  type EntityField,
} from "../data/EntityForms";
import {
  OptionSelector,
  DateRangePicker,
  useAsyncAction,
} from "../data/DataControls";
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
      <Tooltip content="上级排除会继承；移除本级排除不覆盖上级设置。">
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
      </Tooltip>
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
        resetOnSuccess
        successMessage="科目已创建，可在下方展开编辑。"
        submitTone="primary"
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
        onSave={async (v) => {
          const name = v.name.trim();
          if (!name) throw new Error("请输入科目名称");
          if (subjects.some(s => s.name.trim() === name)) throw new Error("已有同名科目，请展开下方科目编辑，或使用其他名称。");
          await p.dispatch({
            type: "subject",
            name,
            weight: Number(v.weight),
          });
        }}
        submitLabel="确认新增科目"
      />
      {subjects.map((s, i) => (
        <details key={s.id} className="yc-subject-disclosure">
          <summary>
            <span className="yc-subject-disclosure-title">{s.name}</span>
            <span className="yc-subject-weight" title={`权重 ${s.weight}`} aria-label={`权重 ${s.weight}`}><span aria-hidden="true">WT</span><strong aria-hidden="true">{s.weight}</strong></span>
            <span className="yc-subject-disclosure-icon" aria-hidden="true"><ChevronDown size={22} strokeWidth={2} /></span>
          </summary>
          <div className="yc-subject-disclosure-body">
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
  const [message, setMessage] = useState("");
  const chosen = packages[Number(selected)];
  return <section className="yc-data-view" aria-label="导入科目">
    <p>新增独立科目，保留已有数据；同名科目自动改名。完整备份也可在这里提取单个科目。</p>
    <FormField label="1 · 选择 JSON 文件" hint="支持科目模板、单科目导出文件、完整备份；最大 100 MB。" error={a.error}>
      <FilePicker accept=".json,application/json" busy={a.pending} disabled={p.disabled} onChange={e => {
        const file = e.target.files?.[0]; e.target.value = "";
        if (!file) return;
        setPackages([]); setMessage("");
        void a.run(async () => {
          if (file.size > 100 * 1024 * 1024) throw new Error("文件超过 100 MB，请拆分后重试。");
          const list = parseSubjectFile(await file.text());
          if (!list.length) throw new Error("文件中没有可导入的科目。");
          setPackages(list); setSelected("0");
        });
      }} />
    </FormField>
    <p role="status" aria-live="polite">{a.pending ? "正在处理，请稍候…" : message || (chosen ? "文件校验通过，请检查以下预览并确认导入。" : "选择文件后会显示校验结果和导入预览。")}</p>
    {chosen && <div className="yc-storage-note">
      <h3>2 · 检查导入内容</h3>
      <OptionSelector label="选择要导入的科目" disabled={a.pending} value={selected} onChange={setSelected} options={packages.map((v, i) => ({ id: String(i), label: v.data.subjects[0].name }))} />
      <p>将新增「{chosen.data.subjects[0].name}」：{chosen.data.nodes.length} 个目录节点、{chosen.data.logs.length} 条学习日志、{chosen.data.rounds.length} 个独立轮次。</p>
      <p>导入后在页面顶部选择该科目及其独立学习轮次，即可查看进度。</p>
    </div>}
    <ArkButton disabled={!chosen || p.disabled || a.pending} onClick={() => void a.run(async () => {
      await p.dispatch({ type: "importSubject", value: chosen });
      setPackages([]); setMessage("科目已导入，其他科目保持不变。可关闭弹窗查看，或继续选择另一个文件。");
    })}>{a.pending ? "处理中…" : "确认新增科目"}</ArkButton>
    <ArkButton disabled={a.pending} onClick={() => downloadSubjectJson(subjectTemplate, "study-subject-template.json")}>下载科目模板</ArkButton>
  </section>;
}

export function StudyExport(p: StudySlotProps) {
  const a = useAsyncAction();
  const [scope, setScope] = useState("all");
  const [subjectId, setSubjectId] = useState(p.data.subjects.find(s => !s.deleted)?.id ?? "");
  const [done, setDone] = useState(false);
  return <section className="yc-data-view" aria-label="导出数据">
    <OptionSelector label="导出范围" value={scope} disabled={a.pending} onChange={v => {setScope(v);setDone(false);}} options={[{id:"all",label:"完整备份"},{id:"subject",label:"单个科目"}]} />
    {scope === "subject" && <OptionSelector label="导出科目" value={subjectId} disabled={a.pending} onChange={v => {setSubjectId(v);setDone(false);}} options={p.data.subjects.filter(s => !s.deleted).map(s => ({id:s.id,label:s.name}))} />}
    <p>{scope === "all" ? "包含全部科目、学习记录、轮次和设置，可用于完整恢复。" : "包含所选科目的目录、记录和轮次，可在其他设备新增导入。"}</p>
    <ArkButton disabled={a.pending || p.storage.status === "saving" || (scope === "subject" && !subjectId)} onClick={() => void a.run(async () => {
      setDone(false);
      if (scope === "all") await p.storage.onExport();
      else downloadSubjectJson(exportSubject(p.data, subjectId), "study-subject.json");
      setDone(true);
    })}>{a.pending ? "正在导出…" : "下载 JSON 文件"}</ArkButton>
    {done && <p role="status">已发起下载，请在浏览器下载列表中确认文件已保存。</p>}
    {a.error && <p role="alert">{a.error}</p>}
  </section>;
}

export function StudyRestore(p: StudySlotProps) {
  const a = useAsyncAction();
  const [backup, setBackup] = useState<Backup | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [done, setDone] = useState(false);
  return <section className="yc-data-view" aria-label="恢复完整备份">
    <p>恢复将覆盖全部学习数据。若只需新增一个科目，请关闭此窗口并使用“导入科目”。恢复前请先导出当前数据。</p>
    <FormField label="选择完整备份 JSON" error={a.error}>
      <FilePicker accept=".json,application/json" busy={a.pending} disabled={p.disabled} onChange={e => {
        const file = e.target.files?.[0]; e.target.value = "";
        if (!file) return;
        setBackup(null); setConfirmation(""); setDone(false);
        void a.run(async () => {
          if (file.size > 100 * 1024 * 1024) throw new Error("文件超过 100 MB");
          setBackup(parseBackup(await file.text()));
        });
      }} />
    </FormField>
    <p role="status">{a.pending ? "正在处理，请稍候…" : done ? "完整备份已恢复。" : backup ? "备份校验通过，请核对内容。" : "选择文件后会显示恢复预览。"}</p>
    {backup && <>
      <p>{backup.data.subjects.length} 个科目 · {backup.data.nodes.length} 个节点 · {backup.data.logs.length} 条日志<br />导出时间：{backup.exportedAt}</p>
      <FormField label="输入“覆盖恢复”确认替换全部数据"><input className="yc-transfer-confirm" value={confirmation} disabled={a.pending} onChange={e => setConfirmation(e.target.value)} /></FormField>
      <ArkButton disabled={p.disabled || a.pending || confirmation !== "覆盖恢复"} onClick={() => void a.run(async () => {
        await p.storage.onRestore(backup); setBackup(null); setDone(true);
      })}>确认覆盖恢复</ArkButton>
    </>}
  </section>;
}

export function BackupManager(p: StudySlotProps) {
  const a = useAsyncAction();
  return <section className="yc-data-view">
    <p>选择要执行的操作，每项操作在独立窗口中完成。</p>
    <div className="yc-data-actions">
      <ArkButton onClick={p.storage.onOpenUpdate}>更新已有科目</ArkButton>
      <ArkButton onClick={p.storage.onImport}>导入科目</ArkButton>
      <ArkButton onClick={p.storage.onOpenExport}>导出数据</ArkButton>
      <ArkButton onClick={p.storage.onOpenRestore}>恢复完整备份</ArkButton>
    </div>
    {p.storage.status === "failed" && <>
      <p role="alert">{p.storage.error}。可先导出未保存草稿，再重试保存。</p>
      <ArkButton disabled={a.pending} onClick={()=>void a.run(p.storage.onRetry)}>重试保存</ArkButton>
      {a.error && <p role="alert">{a.error}</p>}
    </>}
    <PersistenceManager status={p.storage.persistence} onRequest={p.storage.onRequestPersistence} />
    <ArkButton disabled={p.disabled} onClick={p.storage.onOpenReset}>重置学习数据</ArkButton>
  </section>;
}

export function StudyReset(p: StudySlotProps) {
  const a = useAsyncAction(), [text, setText] = useState(""), [done, setDone] = useState(false);
  return <section className="yc-data-view"><p>此操作将清空学习数据库，请先导出备份。输入“重置学习数据”确认。</p>
    <FormField label="确认文本"><input className="yc-transfer-confirm" disabled={a.pending || done} value={text} onChange={e => setText(e.target.value)} /></FormField>
    <ArkButton disabled={p.disabled || a.pending || done || text !== "重置学习数据"} onClick={() => void a.run(async () => {await p.storage.onReset();setDone(true);})}>确认重置</ArkButton>
    {done && <p role="status">学习数据已重置。</p>}{a.error && <p role="alert">{a.error}</p>}
  </section>;
}

export function SubjectUpdater(p: StudySlotProps) {
  const a = useAsyncAction();
  const [subjectId, setSubjectId] = useState(p.subjectId || p.data.subjects.find(s => !s.deleted)?.id || "");
  const [parentId, setParentId] = useState("");
  const [mode, setMode] = useState<OutlineUpdate["mode"]>("append");
  const [outline, setOutline] = useState<unknown[] | null>(null);
  const [message, setMessage] = useState("");
  const [previousIds, setPreviousIds] = useState<string[] | null>(null);
  const preview = useMemo(() => {
    if (!outline) return null;
    try { return {result:prepareOutlineUpdate(p.data, {subjectId,parentId:parentId || null,mode,outline}),error:""}; }
    catch(e) {return {result:null,error:e instanceof Error ? e.message : String(e)};}
  }, [p.data,subjectId,parentId,mode,outline]);
  return <section className="yc-data-view" aria-label="更新已有科目">
    <p>追加章节和知识点，保留已有进度、日志和轮次。新增知识点初始进度为零，当前轮次的范围排除规则仍然生效，总进度比例可能变化。</p>
    <OptionSelector label="目标科目" disabled={a.pending} value={subjectId} onChange={id => {setSubjectId(id);setParentId("");setMessage("");setPreviousIds(null);}} options={p.data.subjects.filter(s=>!s.deleted).map(s=>({id:s.id,label:s.name}))} />
    {!subjectId && <p role="status">请先在科目管理中创建科目。</p>}
    <OptionSelector label="添加位置" disabled={a.pending} value={parentId} onChange={setParentId} options={[{id:"",label:"科目根目录"},...p.data.nodes.filter(n=>n.subjectId===subjectId && n.type==="chapter" && !n.deleted).map(n=>({id:n.id,label:ancestors(p.data,n).map(id=>p.data.nodes.find(v=>v.id===id)?.name).reverse().concat(n.name).join(" / ")}))]} />
    <OptionSelector label="同名内容处理" disabled={a.pending} value={mode} onChange={v=>setMode(v as OutlineUpdate["mode"])} options={[{id:"append",label:"追加为新内容（允许同名）"},{id:"merge",label:"合并同名章节，跳过同名知识点"}]} />
    <FormField label="选择章节 JSON" hint="支持原始章节数组、科目模板和章节更新模板；最大 100 MB。" error={a.error || preview?.error}>
      <FilePicker accept=".json,application/json" busy={a.pending} disabled={p.disabled || !subjectId} onChange={e=>{
        const file=e.target.files?.[0];e.target.value="";if(!file)return;
        setOutline(null);setMessage("");setPreviousIds(null);
        void a.run(async()=>{if(file.size>100*1024*1024)throw new Error("文件超过 100 MB");setOutline(parseOutlineUpdate(await file.text()));});
      }} />
    </FormField>
    <p role="status">{a.pending ? "正在处理，请稍候…" : message || (preview?.result ? "校验通过，请核对更新预览。" : "选择文件后显示更新预览。")}</p>
    {preview?.result && <div className="yc-storage-note">
      <p>目标：{p.data.subjects.find(s=>s.id===subjectId)?.name} / {p.data.nodes.find(n=>n.id===parentId)?.name || "根目录"}</p>
      <p>新增 {preview.result.added.filter(n=>n.type==="chapter").length} 个章节、{preview.result.added.filter(n=>n.type==="point").length} 个知识点；合并 {preview.result.merged.length} 个章节，跳过 {preview.result.skipped.length} 个知识点。</p>
      <ul>{preview.result.added.slice(0,30).map(n=><li key={n.id}>{n.type==="chapter" ? "章节" : "知识点"} · {n.name}{n.type==="point" ? ` · ${n.totalPages ?? "待配置"} 页` : ""}</li>)}</ul>
      {preview.result.added.length>30 && <p>仅列出前 30 项，共 {preview.result.added.length} 项。</p>}
      {!!preview.result.skipped.length && <p>保留原内容并跳过：{preview.result.skipped.slice(0,30).join("、")}</p>}
      {!!preview.result.duplicates.length && <p>将创建同名副本：{preview.result.duplicates.slice(0,30).join("、")}</p>}
      {!preview.result.added.length && <p>没有新增内容，请更换文件或更新方式。</p>}
    </div>}
    <ArkButton disabled={p.disabled || a.pending || !preview?.result?.added.length} onClick={()=>void a.run(async()=>{
      const before = new Set(p.data.nodes.map(n=>n.id));
      await p.dispatch({type:"updateOutline",value:{subjectId,parentId:parentId || null,mode,outline:outline!}});
      setPreviousIds([...before]);setOutline(null);setMessage("更新已保存，已有学习记录保持不变。");
    })}>确认更新科目</ArkButton>
    {previousIds && <ArkButton onClick={()=>{const before=new Set(previousIds);const n=p.data.nodes.find(n=>n.subjectId===subjectId && !before.has(n.id));p.onSelectSubject(subjectId);if(n)p.onSelectPoint(n.id);p.storage.onClose();}}>查看新增内容</ArkButton>}
    <ArkButton disabled={a.pending} onClick={()=>downloadSubjectJson({format:"yokiCloud-study-outline-update",version:1,outline:[{name:"新增章节",children:[{name:"知识点",pages:10,note:""}]}]},"study-outline-update.json")}>下载章节更新模板</ArkButton>
  </section>;
}
