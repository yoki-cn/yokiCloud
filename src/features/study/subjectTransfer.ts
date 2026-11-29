import { emptyData, entity, type StudyData } from "./model";
import { parseBackup, validateData } from "./validation";

export interface SubjectPackage {
  app: "yokiCloud-study-subject";
  version: 1;
  exportedAt: string;
  data: StudyData;
}
/** A self-contained subject archive, including deleted nodes and historical links. */
export function exportSubject(source: Readonly<StudyData>, subjectId: string): SubjectPackage {
  const d = structuredClone(source) as StudyData;
  d.subjects = d.subjects.filter(s => s.id === subjectId);
  if (d.subjects.length !== 1) throw new Error("请选择一个科目");
  d.nodes = d.nodes.filter(n => n.subjectId === subjectId);
  const targets = new Set([subjectId, ...d.nodes.map(n => n.id)]);
  d.progress = d.progress.filter(p => targets.has(p.pointId));
  d.scopes = d.scopes.filter(s => targets.has(s.targetId));
  d.goals = d.goals.filter(g => targets.has(g.targetId));
  d.logs = d.logs.filter(l => l.subjectId === subjectId);
  d.changes = d.changes.filter(c => c.subjectId === subjectId);
  d.masteryHistory = d.masteryHistory.filter(h => targets.has(h.pointId));
  d.snapshots = d.snapshots.map(s => {
    const subjects = s.subjects.filter(v => v.id === subjectId);
    return { ...s, overall: subjects[0]?.weight > 0 ? subjects[0].progress.ratio : null, subjects };
  });
  validateData(d);
  return { app: "yokiCloud-study-subject", version: 1, exportedAt: new Date().toISOString(), data: d };
}
export function parseSubjectFile(text: string): SubjectPackage[] {
  text = text.replace(/^\uFEFF/, "").trim();
  let value;
  try { value = JSON.parse(text); } catch { throw new Error("文件不是有效 JSON，请检查逗号、引号和括号，或下载科目模板后填写。"); }
  if (value?.app === "yokiCloud-study-tracker") {
    const backup = parseBackup(text);
    return backup.data.subjects.filter(s => !s.deleted).map(s => exportSubject(backup.data, s.id));
  }
  if (value?.app === "yokiCloud-study-subject" && value.version === 1) {
    validateData(value.data);
    if (value.data.subjects.length !== 1) throw new Error("科目文件必须仅包含一个科目");
    return [value];
  }
  // Human-editable subject template: no IDs or internal database metadata required.
  if (value?.format !== "yokiCloud-study-subject-template" || value.version !== 1)
    throw new Error("请选择单科目文件、科目模板或完整备份");
  const d = emptyData();
  const subject = { ...entity(), name: value.subject?.name, weight: value.subject?.weight ?? 1, order: 0 };
  d.subjects.push(subject);
  const add = (items: unknown, parentId: string | null, depth = 0) => {
    if (!Array.isArray(items) || depth > 100) throw new Error("目录必须是数组，且最多100层");
    for (const item of items) {
      if (!item || typeof item !== "object") throw new Error("无效目录条目");
      const chapter = item.children !== undefined;
      const n = { ...entity(), subjectId: subject.id, parentId, type: chapter ? "chapter" as const : "point" as const,
        name: item.name, totalPages: chapter ? null : (item.pages ?? null), mastery: item.mastery ?? 0,
        note: item.note ?? "", order: d.nodes.length };
      d.nodes.push(n);
      if (chapter) add(item.children, n.id, depth + 1);
    }
  };
  add(value.outline, null);
  return [exportSubject(d, subject.id)];
}
/** Always append a new copy; never mutate or replace an existing subject or round. */
export function appendSubject(d: StudyData, value: SubjectPackage) {
  validateData(value.data);
  if (value.app !== "yokiCloud-study-subject" || value.version !== 1 || value.data.subjects.length !== 1)
    throw new Error("无效单科目文件");
  const incoming = structuredClone(value.data);
  const ids = new Map<string, string>();
  const collections = ["subjects", "nodes", "rounds", "goals", "logs", "changes", "masteryHistory", "snapshots"] as const;
  for (const key of collections) for (const v of incoming[key]) ids.set(v.id, entity().id);
  const references = new Set(["id", "subjectId", "parentId", "roundId", "pointId", "targetId", "logId", "correctedChangeId"]);
  const remap = (v: any): any => {
    if (Array.isArray(v)) return v.map(remap);
    if (!v || typeof v !== "object") return v;
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, references.has(k) && typeof x === "string" ? (ids.get(x) ?? x) : remap(x)]));
  };
  const next = remap(incoming) as StudyData;
  const subject = next.subjects[0];
  subject.deleted = false;
  const base = subject.name;
  let suffix = 1;
  while (d.subjects.some(s => !s.deleted && s.name === subject.name)) subject.name = `${base.slice(0, 270)}（导入 ${suffix++}）`;
  subject.order = Math.max(-1, ...d.subjects.map(s => s.order)) + 1;
  for (const r of d.rounds) next.scopes.push({ roundId: r.id, targetId: subject.id });
  for (const [index, r] of next.rounds.entries()) {
    r.name = `${subject.name.slice(0, 140)} · ${r.name.slice(0, 150)}`;
    r.order = Math.max(-1, ...d.rounds.map(r => r.order)) + 1 + index;
    for (const s of d.subjects) next.scopes.push({ roundId: r.id, targetId: s.id });
  }
  for (const key of [...collections, "progress", "scopes"] as const) (d[key] as unknown[]).push(...next[key]);
  d.meta.importedAt = new Date().toISOString();
  validateData(d);
}
export const subjectTemplate = {
  format: "yokiCloud-study-subject-template", version: 1,
  subject: { name: "高等数学", weight: 1 },
  outline: [{ name: "第一章 极限", children: [{ name: "数列极限", pages: 12, note: "", mastery: 0 }, { name: "函数极限", pages: 18 }] }],
};
export function downloadSubjectJson(value: unknown, filename: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }));
  const link = document.createElement("a"); link.href = url; link.download = filename; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
