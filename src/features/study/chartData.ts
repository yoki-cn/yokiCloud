import {
  activities,
  aggregate,
  heatmap,
  included,
  overall,
  pointStatus,
  pointsIn,
  trend,
  volume,
  type ActivityFilter,
} from "./calculations";
import { masteryLabels, type StudyData } from "./model";
import type { StudyChartData } from "./componentContracts";

export function segmentData(
  d: StudyData,
  roundId: string,
  targetId?: string,
): StudyChartData["segments"] {
  const valid = pointsIn(d, targetId).filter((n) => included(d, roundId, n));
  const total = aggregate(d, roundId, targetId).total;
  return valid
    .filter((n) => n.totalPages !== null)
    .map((n) => {
      const pages =
        d.progress.find((p) => p.pointId === n.id && p.roundId === roundId)
          ?.pages ?? 0;
      return {
        id: n.id,
        name: n.name,
        pages,
        total: n.totalPages!,
        width: total ? n.totalPages! / total : 0,
        fill: pages / n.totalPages!,
        mastery: n.mastery,
      };
    });
}

export function chartData(
  d: StudyData,
  roundId: string,
  filter: ActivityFilter & { from: string; to: string },
  grain: "day" | "week" | "month",
  targetId?: string,
  mode: "full" | "summary" = "full",
): StudyChartData {
  const subjects = d.subjects.filter((s) => !s.deleted);
  const points = pointsIn(d, targetId ?? filter.subjectId);
  const valid = points.filter((n) => included(d, roundId, n));
  return {
    overall: overall(d, roundId),
    subjects: subjects.map((s) => ({
      id: s.id,
      name: s.name,
      weight: s.weight,
      progress: aggregate(d, roundId, s.id),
    })),
    segments: segmentData(d, roundId, targetId ?? filter.subjectId),
    status: ["未开始", "学习中", "已完成", "待配置", "不参与本轮"].map(
      (label) => {
        const matching = points.filter(
          (n) => pointStatus(d, roundId, n) === label,
        );
        return {
          label,
          count: matching.length,
          pages: matching.reduce((sum, n) => sum + (n.totalPages ?? 0), 0),
        };
      },
    ),
    mastery: masteryLabels.map((label, index) => ({
      label,
      count: valid.filter((n) => n.mastery === index).length,
    })),
    days: mode === "full" ? heatmap(d, filter) : [],
    trend:
      mode === "full"
        ? trend(d, roundId, filter.from, filter.to, filter.subjectId)
        : [],
    volume: mode === "full" ? volume(d, filter, grain) : [],
    rounds: d.rounds.map((r) => ({
      id: r.id,
      name: r.name,
      subjects: subjects.map((s) => ({
        id: s.id,
        name: s.name,
        progress: aggregate(d, r.id, s.id),
      })),
    })),
    subjectActivity: subjects.map((s) => {
      const a = activities(d, { ...filter, subjectId: s.id });
      return {
        id: s.id,
        name: s.name,
        pages: a.reduce((sum, v) => sum + v.pages, 0),
        minutes: a.reduce((sum, v) => sum + v.minutes, 0),
      };
    }),
  };
}
