import {
  localDate,
  type Aggregate,
  type KnowledgeNode,
  type StudyData,
} from "./model";

export function dayNumber(date: string): number {
  return Date.parse(date + "T00:00:00Z") / 86400000;
}
export function dateOffset(date: string, offset: number): string {
  return new Date((dayNumber(date) + offset) * 86400000)
    .toISOString()
    .slice(0, 10);
}
export function ancestors(data: StudyData, node: KnowledgeNode): string[] {
  const map = new Map(data.nodes.map((n) => [n.id, n]));
  const chain = [node.id, node.subjectId];
  let parent = node.parentId;
  const seen = new Set(chain);
  while (parent) {
    if (seen.has(parent)) throw new Error("知识体系循环引用");
    seen.add(parent);
    chain.push(parent);
    parent = map.get(parent)?.parentId ?? null;
  }
  return chain;
}
export function pointsIn(data: StudyData, targetId?: string): KnowledgeNode[] {
  const liveSubjects = new Set(
    data.subjects.filter((s) => !s.deleted).map((s) => s.id),
  );
  const map = new Map(data.nodes.map((n) => [n.id, n]));
  return data.nodes.filter((n) => {
    if (n.type !== "point" || n.deleted || !liveSubjects.has(n.subjectId))
      return false;
    if (!targetId || n.id === targetId || n.subjectId === targetId) return true;
    let parent = n.parentId;
    const seen = new Set<string>();
    while (parent && !seen.has(parent)) {
      if (parent === targetId) return true;
      seen.add(parent);
      parent = map.get(parent)?.parentId ?? null;
    }
    return false;
  });
}
export function included(
  data: StudyData,
  roundId: string,
  node: KnowledgeNode,
): boolean {
  const excluded = new Set(
    data.scopes.filter((s) => s.roundId === roundId).map((s) => s.targetId),
  );
  if (!excluded.size) return true;
  return !ancestors(data, node).some((id) => excluded.has(id));
}
export function aggregate(
  data: StudyData,
  roundId: string,
  targetId?: string,
): Aggregate {
  const result: Aggregate = {
    pages: 0,
    total: 0,
    points: 0,
    completed: 0,
    unconfigured: 0,
    excluded: 0,
    ratio: null,
  };
  const progress = new Map(
    data.progress
      .filter((p) => p.roundId === roundId)
      .map((p) => [p.pointId, p.pages]),
  );
  for (const n of pointsIn(data, targetId)) {
    if (!included(data, roundId, n)) {
      result.excluded++;
      continue;
    }
    result.points++;
    if (n.totalPages === null) {
      result.unconfigured++;
      continue;
    }
    const pages = Math.min(progress.get(n.id) ?? 0, n.totalPages);
    result.total += n.totalPages;
    result.pages += pages;
    if (pages === n.totalPages) result.completed++;
  }
  result.ratio = result.total > 0 ? result.pages / result.total : null;
  return result;
}
export function overall(data: StudyData, roundId: string): number | null {
  let weighted = 0,
    weights = 0;
  for (const s of data.subjects.filter((s) => !s.deleted)) {
    const p = aggregate(data, roundId, s.id);
    if (p.ratio !== null && s.weight > 0) {
      weighted += p.ratio * s.weight;
      weights += s.weight;
    }
  }
  return weights > 0 ? weighted / weights : null;
}
export function pointStatus(
  data: StudyData,
  roundId: string,
  node: KnowledgeNode,
): string {
  if (!included(data, roundId, node)) return "不参与本轮";
  if (node.totalPages === null) return "待配置";
  const p =
    data.progress.find((p) => p.roundId === roundId && p.pointId === node.id)
      ?.pages ?? 0;
  return p === 0 ? "未开始" : p === node.totalPages ? "已完成" : "学习中";
}
export function goalStatus(
  data: StudyData,
  roundId: string,
  targetId: string,
  today = localDate(),
) {
  const goal = data.goals.find(
    (g) => g.roundId === roundId && g.targetId === targetId,
  );
  const p = aggregate(data, roundId, targetId);
  const remaining = p.total - p.pages;
  const days = goal ? dayNumber(goal.deadline) - dayNumber(today) + 1 : null;
  const complete = p.total > 0 && p.unconfigured === 0 && p.pages === p.total;
  const status = !goal
    ? "未设置目标"
    : complete && goal.completedAt
      ? goal.completedAt <= goal.deadline
        ? "按时完成"
        : "逾期完成"
      : days! <= 0
        ? "已逾期"
        : days! <= data.settings.dueDays + 1
          ? "即将到期"
          : "进行中";
  return {
    goal,
    progress: p,
    remaining,
    days,
    status,
    daily:
      !complete && days !== null && days > 0
        ? Math.ceil(remaining / days)
        : null,
  };
}
export interface ActivityFilter {
  roundId?: string;
  subjectId?: string;
  from?: string;
  to?: string;
}
export interface DayActivity {
  date: string;
  pages: number;
  minutes: number;
  completed: number;
  subjectIds: string[];
}
export function activities(
  data: StudyData,
  filter: ActivityFilter = {},
): DayActivity[] {
  const rows = new Map<string, DayActivity>();
  const row = (date: string) => {
    if (!rows.has(date))
      rows.set(date, {
        date,
        pages: 0,
        minutes: 0,
        completed: 0,
        subjectIds: [],
      });
    return rows.get(date)!;
  };
  const accept = (v: { date: string; roundId: string; subjectId: string }) =>
    (!filter.roundId || v.roundId === filter.roundId) &&
    (!filter.subjectId || v.subjectId === filter.subjectId) &&
    (!filter.from || v.date >= filter.from) &&
    (!filter.to || v.date <= filter.to);
  for (const log of data.logs.filter((l) => !l.voided && accept(l))) {
    const r = row(log.date);
    r.minutes += log.minutes;
    if (!r.subjectIds.includes(log.subjectId)) r.subjectIds.push(log.subjectId);
  }
  for (const c of data.changes.filter(accept)) {
    const r = row(c.date);
    r.pages += c.credited;
    if (c.completed) r.completed++;
    if (c.credited && !r.subjectIds.includes(c.subjectId))
      r.subjectIds.push(c.subjectId);
  }
  return [...rows.values()].sort((a, b) => a.date.localeCompare(b.date));
}
export function heatmap(
  data: StudyData,
  filter: ActivityFilter & { from: string; to: string },
): DayActivity[] {
  const existing = new Map(activities(data, filter).map((d) => [d.date, d]));
  const result: DayActivity[] = [];
  for (let date = filter.from; date <= filter.to; date = dateOffset(date, 1))
    result.push(
      existing.get(date) ?? {
        date,
        pages: 0,
        minutes: 0,
        completed: 0,
        subjectIds: [],
      },
    );
  return result;
}
export function activitySummary(
  data: StudyData,
  filter: ActivityFilter = {},
  today = localDate(),
) {
  const days = activities(data, filter);
  const active = new Set(
    days.filter((d) => d.pages > 0 || d.minutes > 0).map((d) => d.date),
  );
  let streak = 0,
    date = active.has(today) ? today : dateOffset(today, -1);
  while (active.has(date)) {
    streak++;
    date = dateOffset(date, -1);
  }
  const weekday = new Date(today + "T12:00:00Z").getUTCDay();
  const week = dateOffset(today, -((weekday + 6) % 7));
  const sum = (from: string) =>
    days
      .filter((d) => d.date >= from && d.date <= today)
      .reduce(
        (r, d) => ({
          pages: r.pages + d.pages,
          minutes: r.minutes + d.minutes,
        }),
        { pages: 0, minutes: 0 },
      );
  return {
    today: sum(today),
    week: sum(week),
    month: sum(today.slice(0, 7) + "-01"),
    total: sum("0000-01-01"),
    activeDays: active.size,
    streak,
  };
}
export function volume(
  data: StudyData,
  filter: ActivityFilter,
  grain: "day" | "week" | "month",
) {
  const rows = new Map<string, DayActivity>();
  for (const d of activities(data, filter)) {
    const weekday = new Date(d.date + "T12:00:00Z").getUTCDay();
    const key =
      grain === "month"
        ? d.date.slice(0, 7)
        : grain === "week"
          ? dateOffset(d.date, -((weekday + 6) % 7))
          : d.date;
    const r = rows.get(key) ?? {
      date: key,
      pages: 0,
      minutes: 0,
      completed: 0,
      subjectIds: [],
    };
    r.pages += d.pages;
    r.minutes += d.minutes;
    r.completed += d.completed;
    r.subjectIds = [...new Set([...r.subjectIds, ...d.subjectIds])];
    rows.set(key, r);
  }
  return [...rows.values()];
}
export function trend(
  data: StudyData,
  roundId: string,
  from: string,
  to: string,
  subjectId?: string,
) {
  return data.snapshots
    .filter((s) => s.roundId === roundId && s.date >= from && s.date <= to)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((s) => ({
      date: s.date,
      at: s.createdAt,
      reason: s.reason,
      ratio: subjectId
        ? (s.subjects.find((v) => v.id === subjectId)?.progress.ratio ?? null)
        : s.overall,
      subjects: s.subjects,
    }));
}
export const percent = (ratio: number | null) =>
  ratio === null ? "暂无进度" : `${(ratio * 100).toFixed(1)}%`;
