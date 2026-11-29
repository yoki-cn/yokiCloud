import type { StudyData } from "./model";

function requireValue(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
export function validDate(v: unknown): v is string {
  return (
    typeof v === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    Number.isFinite(Date.parse(v + "T00:00:00Z")) &&
    new Date(v + "T00:00:00Z").toISOString().slice(0, 10) === v
  );
}
function timestamp(v: unknown) {
  return (
    typeof v === "string" &&
    /^\d{4}-\d{2}-\d{2}T/.test(v) &&
    Number.isFinite(Date.parse(v))
  );
}
export function integer(v: unknown, min = 0): asserts v is number {
  requireValue(
    Number.isSafeInteger(v) && (v as number) >= min,
    `请输入不小于 ${min} 的安全整数`,
  );
}
export function name(v: unknown): asserts v is string {
  requireValue(
    typeof v === "string" && v.trim().length > 0 && v.length <= 300,
    "名称必填且不能超过300字",
  );
}
export function validateData(value: unknown): asserts value is StudyData {
  requireValue(value && typeof value === "object", "数据必须为对象");
  const d = value as StudyData;
  requireValue(d.schema === 2, "不兼容的数据结构版本");
  for (const key of [
    "subjects",
    "nodes",
    "rounds",
    "progress",
    "scopes",
    "goals",
    "logs",
    "changes",
    "masteryHistory",
    "snapshots",
  ] as const)
    requireValue(Array.isArray(d[key]), `缺少数据集合 ${key}`);
  const ids = new Set<string>();
  for (const list of [
    d.subjects,
    d.nodes,
    d.rounds,
    d.goals,
    d.logs,
    d.changes,
    d.masteryHistory,
    d.snapshots,
  ])
    for (const e of list) {
      requireValue(
        e &&
          typeof e === "object" &&
          typeof e.id === "string" &&
          e.id.length > 0 &&
          e.id.length <= 100 &&
          !ids.has(e.id),
        "无效或重复 ID",
      );
      ids.add(e.id);
      requireValue(
        timestamp(e.createdAt) && timestamp(e.updatedAt),
        "无效实体时间",
      );
    }
  const subjects = new Map(d.subjects.map((s) => [s.id, s]));
  const nodes = new Map(d.nodes.map((n) => [n.id, n]));
  const rounds = new Set(d.rounds.map((r) => r.id));
  const point = (id: string) => {
    const n = nodes.get(id);
    requireValue(n?.type === "point", "无效知识点关联");
    return n;
  };
  const target = (id: string) => subjects.has(id) || nodes.has(id);
  const round = (id: string) => requireValue(rounds.has(id), "无效轮次关联");
  for (const s of d.subjects) {
    name(s.name);
    requireValue(
      Number.isFinite(s.weight) && s.weight >= 0 && s.weight <= 1e9,
      "权重必须为有限非负数且不超过十亿",
    );
    integer(s.order);
    requireValue(
      s.deleted === undefined || typeof s.deleted === "boolean",
      "无效删除状态",
    );
  }
  for (const n of d.nodes) {
    name(n.name);
    integer(n.order);
    requireValue(subjects.has(n.subjectId), "无效科目关联");
    requireValue(n.type === "chapter" || n.type === "point", "无效节点类型");
    requireValue(typeof n.note === "string", "备注必须为文本");
    integer(n.mastery);
    requireValue(n.mastery <= 4, "掌握等级越界");
    requireValue(
      n.deleted === undefined || typeof n.deleted === "boolean",
      "无效删除状态",
    );
    if (n.type === "chapter")
      requireValue(n.totalPages === null, "章节不能存储页数");
    else if (n.totalPages !== null) integer(n.totalPages, 1);
    if (n.startPage !== undefined || n.endPage !== undefined) {
      integer(n.startPage, 1);
      integer(n.endPage, 1);
      requireValue(
        n.endPage! >= n.startPage! &&
          n.totalPages === n.endPage! - n.startPage! + 1,
        "起止页码与总页数不一致",
      );
    }
    const seen = new Set([n.id]);
    let p = n.parentId;
    while (p !== null) {
      requireValue(typeof p === "string" && !seen.has(p), "知识体系循环引用");
      seen.add(p);
      const parent = nodes.get(p);
      requireValue(
        parent && parent.type === "chapter" && parent.subjectId === n.subjectId,
        "无效父节点",
      );
      requireValue(n.deleted || !parent.deleted, "有效节点不能属于已删除章节");
      p = parent.parentId;
    }
    requireValue(
      n.deleted || !subjects.get(n.subjectId)?.deleted,
      "有效节点不能属于已删除科目",
    );
  }
  requireValue(d.rounds.length > 0, "至少保留一个学习轮次");
  for (const r of d.rounds) {
    name(r.name);
    integer(r.order);
    requireValue(typeof r.archived === "boolean", "无效归档状态");
  }
  const unique = new Set<string>();
  const pair = (prefix: string, a: string, b: string) => {
    const key = JSON.stringify([prefix, a, b]);
    requireValue(!unique.has(key), "重复轮次关联记录");
    unique.add(key);
  };
  for (const p of d.progress) {
    round(p.roundId);
    const n = point(p.pointId);
    pair("progress", p.roundId, p.pointId);
    integer(p.pages);
    integer(p.highWater);
    requireValue(
      p.pages <= (n.totalPages ?? 0) && p.highWater >= p.pages,
      "学习页数越界",
    );
    for (const date of [p.firstAt, p.lastAt, p.completedAt])
      if (date !== undefined) requireValue(validDate(date), "无效学习日期");
  }
  for (const s of d.scopes) {
    round(s.roundId);
    requireValue(target(s.targetId), "无效范围关联");
    pair("scope", s.roundId, s.targetId);
  }
  for (const g of d.goals) {
    round(g.roundId);
    requireValue(
      subjects.has(g.targetId) || nodes.get(g.targetId)?.type === "chapter",
      "目标只能关联科目或章节",
    );
    pair("goal", g.roundId, g.targetId);
    requireValue(
      validDate(g.deadline) &&
        (g.completedAt === undefined || validDate(g.completedAt)),
      "无效目标日期",
    );
  }
  const logs = new Map(d.logs.map((l) => [l.id, l]));
  for (const l of d.logs) {
    round(l.roundId);
    requireValue(
      subjects.has(l.subjectId) && validDate(l.date),
      "无效学习日志关联或日期",
    );
    integer(l.minutes);
    requireValue(
      l.minutes <= 1440 &&
        typeof l.note === "string" &&
        typeof l.voided === "boolean",
      "无效时长或日志内容",
    );
  }
  const changes = new Map(d.changes.map((c) => [c.id, c]));
  for (const c of d.changes) {
    round(c.roundId);
    point(c.pointId);
    requireValue(
      subjects.has(c.subjectId) && validDate(c.date),
      "无效进度记录",
    );
    integer(c.before);
    integer(c.after);
    integer(c.credited);
    requireValue(typeof c.completed === "boolean", "无效完成记录");
    requireValue(
      [
        "study",
        "backfill",
        "correction",
        "batchComplete",
        "reset",
        "structureChange",
      ].includes(c.operation),
      "无效操作类型",
    );
    requireValue(
      !["reset", "structureChange", "correction"].includes(c.operation) ||
        c.credited === 0,
      "配置、纠正或重置不可增加学习量",
    );
    if (c.logId) {
      const l = logs.get(c.logId);
      requireValue(
        l &&
          l.roundId === c.roundId &&
          l.subjectId === c.subjectId &&
          l.date === c.date,
        "无效日志关联",
      );
      requireValue(!l.voided || c.credited === 0, "作废日志仍含学习量");
    }
    if (c.correctedChangeId) {
      const original = changes.get(c.correctedChangeId);
      requireValue(
        original &&
          original.id !== c.id &&
          original.pointId === c.pointId &&
          original.roundId === c.roundId,
        "无效纠错关联",
      );
    }
  }
  for (const h of d.masteryHistory) {
    round(h.roundId);
    point(h.pointId);
    integer(h.before);
    integer(h.after);
    requireValue(
      h.before <= 4 && h.after <= 4 && typeof h.note === "string",
      "无效掌握程度历史",
    );
  }
  for (const s of d.snapshots) {
    round(s.roundId);
    requireValue(
      validDate(s.date) &&
        typeof s.reason === "string" &&
        Array.isArray(s.subjects),
      "无效历史快照",
    );
    integer(s.revision);
    requireValue(
      s.overall === null ||
        (Number.isFinite(s.overall) && s.overall >= 0 && s.overall <= 1),
      "无效历史进度",
    );
    const seen = new Set<string>();
    for (const v of s.subjects) {
      requireValue(subjects.has(v.id) && !seen.has(v.id), "无效历史科目");
      seen.add(v.id);
      name(v.name);
      requireValue(Number.isFinite(v.weight) && v.weight >= 0, "无效历史权重");
      const p = v.progress;
      requireValue(p && typeof p === "object", "缺少快照页数");
      for (const key of [
        "pages",
        "total",
        "points",
        "completed",
        "unconfigured",
        "excluded",
      ] as const)
        integer(p[key]);
      requireValue(
        p.pages <= p.total &&
          p.completed + p.unconfigured <= p.points &&
          (p.total === 0 ? p.ratio === null : p.ratio === p.pages / p.total),
        "历史快照不一致",
      );
    }
  }
  requireValue(d.settings && d.meta, "缺少设置或元数据");
  round(d.settings.defaultRoundId);
  requireValue(
    d.settings.examDate === "" || validDate(d.settings.examDate),
    "无效考试日期",
  );
  integer(d.settings.dueDays);
  integer(d.settings.backupDays, 1);
  requireValue(
    ["iso", "local"].includes(d.settings.dateFormat),
    "无效日期格式",
  );
  integer(d.meta.revision);
  if (d.meta.backupRevision !== null) {
    integer(d.meta.backupRevision);
    requireValue(
      d.meta.backupRevision <= d.meta.revision,
      "备份版本超出当前版本",
    );
  }
  for (const t of [d.meta.savedAt, d.meta.backupAt, d.meta.importedAt])
    requireValue(t === null || timestamp(t), "无效存储时间");
  requireValue(
    (d.meta.backupAt === null) === (d.meta.backupRevision === null),
    "备份元数据不一致",
  );
}
export interface Backup {
  app: "yokiCloud-study-tracker";
  version: 2;
  exportedAt: string;
  revision: number;
  data: StudyData;
}
export function parseBackup(text: string): Backup {
  const b = JSON.parse(text.replace(/^\uFEFF/, "").trim()) as Backup;
  requireValue(
    b?.app === "yokiCloud-study-tracker" && b.version === 2,
    "不是兼容的学习管理备份",
  );
  requireValue(timestamp(b.exportedAt), "无效导出时间");
  validateData(b.data);
  requireValue(b.revision === b.data.meta.revision, "备份修订版本不一致");
  return b;
}
