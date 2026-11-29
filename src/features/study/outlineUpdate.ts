import { entity, type StudyData, type KnowledgeNode } from "./model";
import { validateData } from "./validation";

export interface OutlineUpdate {
  subjectId: string;
  parentId: string | null;
  mode: "append" | "merge";
  outline: unknown[];
}
export function parseOutlineUpdate(text: string): unknown[] {
  let value;
  try { value = JSON.parse(text.replace(/^\uFEFF/, "").trim()); }
  catch { throw new Error("文件不是有效 JSON，请检查语法。"); }
  const outline = Array.isArray(value) ? value :
    ((value?.format === "yokiCloud-study-outline-update" || value?.format === "yokiCloud-study-subject-template") && value.version === 1 ? value.outline : null);
  if (!Array.isArray(outline) || !outline.length) throw new Error("请选择非空章节数组，或 version 为 1 的章节更新/科目模板。");
  return outline;
}
/** Pure preflight, reused at commit time so stale targets cannot bypass validation. */
export function prepareOutlineUpdate(source: Readonly<StudyData>, update: OutlineUpdate) {
  const d = structuredClone(source) as StudyData;
  if (!d.subjects.some(s => s.id === update.subjectId && !s.deleted)) throw new Error("目标科目不存在或已删除");
  if (update.parentId && !d.nodes.some(n => n.id === update.parentId && n.subjectId === update.subjectId && n.type === "chapter" && !n.deleted)) throw new Error("目标章节不存在或不属于该科目");
  if (!["append", "merge"].includes(update.mode)) throw new Error("无效更新方式");
  if (!Array.isArray(update.outline) || !update.outline.length) throw new Error("更新目录不能为空");
  const added: KnowledgeNode[] = [], merged: string[] = [], skipped: string[] = [], duplicates: string[] = [];
  let count = 0;
  const visit = (items: unknown[], parentId: string | null, depth: number) => {
    if (depth > 100) throw new Error("目录最多支持 100 层");
    for (const raw of items) {
      if (++count > 20000) throw new Error("单次更新最多支持 20000 个节点");
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("目录条目必须是对象");
      const item = raw as {name: string; pages?: number; note?: string; children?: unknown[]};
      if (typeof item.name !== "string" || !item.name.trim() || item.name.length > 300) throw new Error("章节和知识点必须有 1–300 字的名称");
      if (item.children !== undefined && !Array.isArray(item.children)) throw new Error("children 必须是数组");
      if (item.pages !== undefined && (!Number.isSafeInteger(item.pages) || item.pages < 1)) throw new Error(`「${item.name}」的 pages 必须为正整数`);
      if (item.note !== undefined && typeof item.note !== "string") throw new Error("note 必须为文本");
      const chapter = item.children !== undefined;
      const matches = d.nodes.filter(n => !n.deleted && n.subjectId === update.subjectId && n.parentId === parentId && n.name === item.name.trim());
      if (matches.length && update.mode === "merge") {
        if (matches.length > 1 || matches[0].type !== (chapter ? "chapter" : "point")) throw new Error(`「${item.name}」存在重名或类型冲突，请改名或选择追加方式`);
        if (chapter) { merged.push(item.name); visit(item.children!, matches[0].id, depth + 1); }
        else skipped.push(item.name);
        continue;
      }
      if (matches.length) duplicates.push(item.name);
      const n: KnowledgeNode = {...entity(), subjectId:update.subjectId, parentId,
        type:chapter ? "chapter" : "point", name:item.name.trim(), totalPages:chapter ? null : item.pages ?? null,
        mastery:0, note:item.note ?? "", order:d.nodes.length};
      d.nodes.push(n); added.push(n);
      if (chapter) visit(item.children!, n.id, depth + 1);
    }
  };
  visit(update.outline, update.parentId, 0);
  validateData(d);
  return {data:d, added, merged, skipped, duplicates};
}
