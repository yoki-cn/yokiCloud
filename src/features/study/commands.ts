import { prepareOutlineUpdate, type OutlineUpdate } from "./outlineUpdate";
import { appendSubject, type SubjectPackage } from "./subjectTransfer";
import {
  aggregate,
  ancestors,
  included,
  overall,
  pointsIn,
} from "./calculations";
import {
  entity,
  localDate,
  type KnowledgeNode,
  type Mastery,
  type Operation,
  type StudyData,
} from "./model";
import { integer, name, validDate, validateData } from "./validation";

export type EditNode = {
  name: string;
  parentId: string | null;
  totalPages: number | null;
  startPage?: number;
  endPage?: number;
  note: string;
};
export type StudyCommand =
  | { type: "updateOutline"; value: OutlineUpdate }
  | { type: "importSubject"; value: SubjectPackage }
  | { type: "subject"; id?: string; name: string; weight: number }
  | { type: "equalWeights" }
  | {
      type: "node";
      id?: string;
      subjectId: string;
      kind: "chapter" | "point";
      value: EditNode;
    }
  | { type: "deleteNode"; id: string }
  | { type: "reorder"; ids: string[] }
  | { type: "moveNode"; id: string; parentId: string | null; beforeId?: string }
  | { type: "round"; id?: string; name: string; archived?: boolean }
  | { type: "deleteRound"; id: string }
  | { type: "scope"; roundId: string; targetId: string; excluded: boolean }
  | {
      type: "mastery";
      roundId: string;
      pointId: string;
      value: Mastery;
      note?: string;
    }
  | { type: "goal"; roundId: string; targetId: string; date: string }
  | {
      type: "record";
      roundId: string;
      subjectId: string;
      date: string;
      minutes: number;
      note: string;
      operation: Operation;
      updates: { pointId: string; pages: number }[];
    }
  | {
      type: "correctLog";
      id: string;
      date: string;
      minutes: number;
      note: string;
      voided: boolean;
      credits: { changeId: string; pages: number }[];
    }
  | { type: "batchPages"; targetId: string; pages: number }
  | {
      type: "outline";
      subjectId: string;
      parentId: string | null;
      text: string;
      format: "text" | "json";
    }
  | { type: "settings"; value: Partial<StudyData["settings"]> };

function must<T>(value: T | undefined, message = "找不到对应数据"): T {
  if (value === undefined) throw new Error(message);
  return value;
}
function activeRound(d: StudyData, id: string) {
  const r = must(d.rounds.find((r) => r.id === id));
  if (r.archived) throw new Error("请先取消归档再修改本轮数据");
}
function applyPages(d: StudyData, n: KnowledgeNode, value: EditNode) {
  if (value.totalPages !== null) integer(value.totalPages, 1);
  Object.assign(n, value, { updatedAt: new Date().toISOString() });
  for (const p of d.progress.filter((p) => p.pointId === n.id)) {
    const before = p.pages;
    p.pages = Math.min(p.pages, n.totalPages ?? 0);
    if (before !== p.pages)
      d.changes.push({
        ...entity(),
        roundId: p.roundId,
        subjectId: n.subjectId,
        pointId: n.id,
        before,
        after: p.pages,
        date: localDate(),
        operation: "structureChange",
        credited: 0,
        completed: false,
      });
    if (n.totalPages === null || p.pages < n.totalPages) delete p.completedAt;
    else if (!p.completedAt) p.completedAt = localDate();
  }
}
export function snapshot(d: StudyData, reason: string) {
  for (const round of d.rounds) {
    for (const g of d.goals.filter((g) => g.roundId === round.id)) {
      const p = aggregate(d, round.id, g.targetId);
      if (p.total > 0 && p.unconfigured === 0 && p.pages === p.total) {
        if (!g.completedAt) {
          const dates = pointsIn(d, g.targetId)
            .filter((n) => included(d, round.id, n))
            .map(
              (n) =>
                d.progress.find(
                  (p) => p.roundId === round.id && p.pointId === n.id,
                )?.completedAt,
            )
            .filter((v): v is string => Boolean(v));
          g.completedAt =
            ["record", "goal"].includes(reason) && dates.length
              ? dates.sort().at(-1)!
              : localDate();
        }
      } else delete g.completedAt;
    }
    d.snapshots.push({
      ...entity(),
      date: localDate(),
      roundId: round.id,
      reason,
      revision: d.meta.revision + 1,
      overall: overall(d, round.id),
      subjects: d.subjects
        .filter((s) => !s.deleted)
        .map((s) => ({
          id: s.id,
          name: s.name,
          weight: s.weight,
          progress: aggregate(d, round.id, s.id),
        })),
    });
  }
}
export function execute(input: StudyData, command: StudyCommand): StudyData {
  const d = structuredClone(input);
  const c = command;
  const now = new Date().toISOString();
  switch (c.type) {
    case "updateOutline": {
      const result = prepareOutlineUpdate(d, c.value);
      if (!result.added.length) throw new Error("没有新增内容，请检查重复项或更换更新方式");
      d.nodes = result.data.nodes;
      break;
    }
    case "importSubject":
      appendSubject(d, c.value);
      break;
    case "moveNode": {
      const node = must(d.nodes.find((n) => n.id === c.id && !n.deleted));
      if (c.parentId) {
        const parent = must(
          d.nodes.find((n) => n.id === c.parentId && !n.deleted),
        );
        if (
          parent.type !== "chapter" ||
          parent.subjectId !== node.subjectId ||
          ancestors(d, parent).includes(node.id)
        )
          throw new Error("不能移入自身、后代或其他科目");
      }
      const siblings = d.nodes
        .filter(
          (n) =>
            !n.deleted &&
            n.subjectId === node.subjectId &&
            n.parentId === c.parentId &&
            n.id !== node.id,
        )
        .sort((a, b) => a.order - b.order);
      const index = c.beforeId
        ? siblings.findIndex((n) => n.id === c.beforeId)
        : siblings.length;
      if (index < 0) throw new Error("移动目标已变化，请重新选择");
      node.parentId = c.parentId;
      siblings.splice(index, 0, node);
      siblings.forEach((n, order) => {
        n.order = order;
        n.updatedAt = now;
      });
      break;
    }
    case "subject": {
      name(c.name);
      const s = c.id
        ? must(d.subjects.find((s) => s.id === c.id))
        : { ...entity(), name: "", weight: 1, order: d.subjects.length };
      Object.assign(s, {
        name: c.name.trim(),
        weight: c.weight,
        updatedAt: now,
      });
      if (!c.id) d.subjects.push(s);
      break;
    }
    case "equalWeights":
      d.subjects
        .filter((s) => !s.deleted)
        .forEach((s) => {
          s.weight = 1;
          s.updatedAt = now;
        });
      break;
    case "node": {
      name(c.value.name);
      const n = c.id
        ? must(d.nodes.find((n) => n.id === c.id && !n.deleted))
        : {
            ...entity(),
            subjectId: c.subjectId,
            parentId: null,
            type: c.kind,
            name: "",
            totalPages: null,
            mastery: 0 as Mastery,
            note: "",
            order: d.nodes.length,
          };
      if (c.subjectId !== n.subjectId || c.kind !== n.type)
        throw new Error("不能改变已有节点类型或科目");
      applyPages(d, n, c.value);
      if (!c.id) d.nodes.push(n);
      break;
    }
    case "deleteNode": {
      const s = d.subjects.find((s) => s.id === c.id);
      if (s) s.deleted = true;
      else must(d.nodes.find((n) => n.id === c.id)).deleted = true;
      for (const n of d.nodes)
        if (ancestors(d, n).includes(c.id)) {
          n.deleted = true;
          n.updatedAt = now;
        }
      break;
    }
    case "reorder": {
      if (new Set(c.ids).size !== c.ids.length) throw new Error("排序 ID 重复");
      c.ids.forEach((id, order) => {
        const item = must(
          [...d.subjects, ...d.nodes, ...d.rounds].find((v) => v.id === id),
        );
        item.order = order;
        item.updatedAt = now;
      });
      break;
    }
    case "round": {
      name(c.name);
      const r = c.id
        ? must(d.rounds.find((r) => r.id === c.id))
        : { ...entity(), name: "", order: d.rounds.length, archived: false };
      Object.assign(r, {
        name: c.name.trim(),
        archived: c.archived ?? r.archived,
        updatedAt: now,
      });
      if (!c.id) d.rounds.push(r);
      break;
    }
    case "deleteRound": {
      if (d.rounds.length === 1) throw new Error("至少保留一个学习轮次");
      d.rounds = d.rounds.filter((r) => r.id !== c.id);
      for (const key of [
        "progress",
        "scopes",
        "goals",
        "logs",
        "changes",
        "masteryHistory",
        "snapshots",
      ] as const)
        d[key] = d[key].filter((v) => v.roundId !== c.id) as never;
      if (d.settings.defaultRoundId === c.id)
        d.settings.defaultRoundId = d.rounds[0].id;
      break;
    }
    case "scope":
      activeRound(d, c.roundId);
      d.scopes = d.scopes.filter(
        (s) => !(s.roundId === c.roundId && s.targetId === c.targetId),
      );
      if (c.excluded)
        d.scopes.push({ roundId: c.roundId, targetId: c.targetId });
      break;
    case "mastery": {
      const n = must(
        d.nodes.find(
          (n) => n.id === c.pointId && n.type === "point" && !n.deleted,
        ),
      );
      if (n.mastery !== c.value) {
        d.masteryHistory.push({
          ...entity(),
          pointId: n.id,
          roundId: c.roundId,
          before: n.mastery,
          after: c.value,
          note: c.note ?? "",
        });
        n.mastery = c.value;
        n.updatedAt = now;
      }
      break;
    }
    case "goal": {
      activeRound(d, c.roundId);
      const g = d.goals.find(
        (g) => g.roundId === c.roundId && g.targetId === c.targetId,
      );
      if (!c.date) d.goals = d.goals.filter((v) => v !== g);
      else if (g) {
        g.deadline = c.date;
        g.updatedAt = now;
      } else
        d.goals.push({
          ...entity(),
          roundId: c.roundId,
          targetId: c.targetId,
          deadline: c.date,
        });
      break;
    }
    case "record": {
      activeRound(d, c.roundId);
      integer(c.minutes);
      if (c.minutes > 1440 || !validDate(c.date) || c.date > localDate())
        throw new Error("学习日期不能晚于今天，时长不能超过1440分钟");
      if (new Set(c.updates.map((u) => u.pointId)).size !== c.updates.length)
        throw new Error("同次活动不能重复关联知识点");
      if (!c.minutes && !c.updates.length)
        throw new Error("请填写学习时长或进度");
      const log = {
        ...entity(),
        roundId: c.roundId,
        subjectId: c.subjectId,
        date: c.date,
        minutes: c.minutes,
        note: c.note,
        voided: false,
      };
      d.logs.push(log);
      for (const u of c.updates) {
        const n = must(
          d.nodes.find(
            (n) => n.id === u.pointId && n.type === "point" && !n.deleted,
          ),
        );
        if (
          n.subjectId !== c.subjectId ||
          n.totalPages === null ||
          !included(d, c.roundId, n)
        )
          throw new Error("知识点未配置页数、不属于科目或不参与本轮");
        integer(u.pages);
        if (u.pages > n.totalPages) throw new Error("已完成页数不能超过总页数");
        let p = d.progress.find(
          (p) => p.roundId === c.roundId && p.pointId === n.id,
        );
        if (!p) {
          p = { roundId: c.roundId, pointId: n.id, pages: 0, highWater: 0 };
          d.progress.push(p);
        }
        const before = p.pages;
        const learning = ["study", "backfill", "batchComplete"].includes(
          c.operation,
        );
        if (learning && u.pages < before)
          throw new Error("减少页数请使用错误纠正或进度重置");
        const credited = learning ? Math.max(0, u.pages - p.highWater) : 0;
        const completed =
          learning && u.pages === n.totalPages && p.highWater < n.totalPages;
        const operation =
          c.operation === "study" && c.date < localDate()
            ? "backfill"
            : c.operation;
        d.changes.push({
          ...entity(),
          roundId: c.roundId,
          subjectId: c.subjectId,
          pointId: n.id,
          logId: log.id,
          before,
          after: u.pages,
          date: c.date,
          operation,
          credited,
          completed,
        });
        p.pages = u.pages;
        p.highWater = Math.max(p.highWater, u.pages);
        if (learning) {
          if (u.pages > 0)
            p.firstAt = p.firstAt && p.firstAt < c.date ? p.firstAt : c.date;
          p.lastAt = p.lastAt && p.lastAt > c.date ? p.lastAt : c.date;
        }
        if (u.pages === n.totalPages) p.completedAt ??= c.date;
        else delete p.completedAt;
      }
      break;
    }
    case "correctLog": {
      const log = must(d.logs.find((l) => l.id === c.id));
      activeRound(d, log.roundId);
      if (!validDate(c.date) || c.date > localDate())
        throw new Error("无效学习日期");
      integer(c.minutes);
      const related = d.changes.filter((v) => v.logId === log.id);
      for (const original of related) {
        const credit = c.voided
          ? 0
          : must(
              c.credits.find((v) => v.changeId === original.id),
              "缺少原记录学习量",
            ).pages;
        integer(credit);
        if (credit > original.credited)
          throw new Error("纠错只能减少原记录学习量；新增学习请单独记录");
        const difference = original.credited - credit;
        if (difference) {
          const p = must(
            d.progress.find(
              (p) =>
                p.roundId === original.roundId &&
                p.pointId === original.pointId,
            ),
          );
          const before = p.pages;
          p.highWater = Math.max(0, p.highWater - difference);
          p.pages = Math.min(p.pages, p.highWater);
          if (
            p.pages <
            (must(d.nodes.find((n) => n.id === p.pointId)).totalPages ??
              Infinity)
          )
            delete p.completedAt;
          d.changes.push({
            ...entity(),
            roundId: original.roundId,
            subjectId: original.subjectId,
            pointId: original.pointId,
            before,
            after: p.pages,
            date: c.date,
            operation: "correction",
            credited: 0,
            completed: false,
            correctedChangeId: original.id,
          });
          original.completed = false;
        }
        original.credited = credit;
        original.date = c.date;
        original.updatedAt = now;
      }
      Object.assign(log, {
        date: c.date,
        minutes: c.voided ? 0 : c.minutes,
        note: c.note,
        voided: c.voided,
        updatedAt: now,
      });
      break;
    }
    case "batchPages":
      integer(c.pages, 1);
      for (const n of pointsIn(d, c.targetId))
        applyPages(d, n, {
          name: n.name,
          parentId: n.parentId,
          totalPages: c.pages,
          startPage: undefined,
          endPage: undefined,
          note: n.note,
        });
      break;
    case "outline": {
      const parent = c.parentId;
      const stack: (string | null)[] = [parent];
      const add = (value: unknown, parentId: string | null): string => {
        if (!value || typeof value !== "object")
          throw new Error("无效目录条目");
        const item = value as {
          name: string;
          pages?: number;
          children?: unknown[];
        };
        name(item.name);
        if (item.children !== undefined && !Array.isArray(item.children))
          throw new Error("children 必须是数组");
        const n: KnowledgeNode = {
          ...entity(),
          subjectId: c.subjectId,
          parentId,
          type: item.children ? "chapter" : "point",
          name: item.name,
          totalPages: item.children ? null : (item.pages ?? null),
          mastery: 0,
          note: "",
          order: d.nodes.length,
        };
        d.nodes.push(n);
        item.children?.forEach((child) => add(child, n.id));
        return n.id;
      };
      if (c.format === "json") {
        const values = JSON.parse(c.text);
        if (!Array.isArray(values)) throw new Error("目录 JSON 必须为数组");
        values.forEach((v) => add(v, parent));
      } else {
        const lines = c.text.split(/\r?\n/).filter((v) => v.trim());
        lines.forEach((line, index) => {
          if (/\t/.test(line)) throw new Error("请用每层两个空格缩进");
          const spaces = line.length - line.trimStart().length;
          if (spaces % 2) throw new Error("每层使用两个空格");
          const depth = spaces / 2;
          if (depth >= stack.length) throw new Error("缩进不能跨级");
          const [title, pages] = line
            .trim()
            .split("|")
            .map((s) => s.trim());
          const next = lines[index + 1];
          const chapter =
            next !== undefined &&
            next.length - next.trimStart().length > spaces;
          const id = add(
            {
              name: title,
              pages: pages ? Number(pages) : undefined,
              ...(chapter ? { children: [] } : {}),
            },
            stack[depth],
          );
          stack[depth + 1] = id;
          stack.length = depth + 2;
        });
      }
      break;
    }
    case "settings":
      Object.assign(d.settings, c.value);
      break;
  }
  validateData(d);
  snapshot(d, c.type);
  validateData(d);
  return d;
}
