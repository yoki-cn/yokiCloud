import { useMemo, useState } from "react";
import {
  BarChart,
  CalendarHeatmap,
  ChartContainer,
  ProgressMeter,
  SegmentedProgressBar as Segments,
  StatisticsCard,
  TrendChart,
} from "../data/DataViews";
import { OptionSelector } from "../data/DataControls";
import {
  ancestors,
  goalStatus,
  percent,
  volume,
} from "../../../features/study/calculations";
import type { StudySlotProps } from "../../../features/study/componentContracts";

export function OverallProgress({ charts }: StudySlotProps) {
  const weights = charts.subjects
    .filter((s) => s.progress.ratio !== null && s.weight > 0)
    .reduce((sum, s) => sum + s.weight, 0);
  return (
    <ChartContainer label="总体加权进度">
      <ProgressMeter label="当前轮次" value={charts.overall} />
      <ul className="yc-data-list">
        {charts.subjects.map((s) => (
          <li key={s.id}>
            {s.name} · 权重 {s.weight} ·{" "}
            {s.progress.ratio === null || s.weight <= 0
              ? "不参与总体加权"
              : `有效权重 ${((s.weight / weights) * 100).toFixed(1)}% · 贡献 ${(((s.progress.ratio * s.weight) / weights) * 100).toFixed(1)} 个百分点`}
          </li>
        ))}
      </ul>
    </ChartContainer>
  );
}
export function SubjectCard(
  p: StudySlotProps & { subject: StudySlotProps["charts"]["subjects"][number] },
) {
  const s = p.subject;
  const activity = p.charts.subjectActivity.find((a) => a.id === s.id),
    goal = goalStatus(p.data, p.roundId, s.id);
  return (
    <StatisticsCard
      key={s.id}
      label={s.name}
      value={percent(s.progress.ratio)}
      onSelect={() => p.onSelectSubject(s.id)}
      detail={
        <>
          <ProgressMeter label="页数进度" value={s.progress.ratio} />
          <p>
            {s.progress.pages}/{s.progress.total} 页 · 完成{" "}
            {s.progress.completed}/{s.progress.points} · 待配置{" "}
            {s.progress.unconfigured} · 排除 {s.progress.excluded}
          </p>
          <p>
            权重 {s.weight} · 所选范围 {activity?.minutes ?? 0} 分钟
          </p>
          <p>
            {goal.status} · {goal.goal?.deadline ?? "未设期限"}
          </p>
        </>
      }
    />
  );
}
export function SubjectCardGrid(p: StudySlotProps) {
  return (
    <div className="yc-stat-grid">
      {p.charts.subjects.map((s) => (
        <SubjectCard key={s.id} {...p} subject={s} />
      ))}
      {!p.charts.subjects.length && <p>暂无科目，请在系统设置中新增。</p>}
    </div>
  );
}
export function SegmentedProgressBar(p: StudySlotProps) {
  return (
    <Segments
      label="页数分段进度"
      items={p.charts.segments.map((v) => ({
        id: v.id,
        label: v.name,
        weight: v.total,
        value: v.fill,
        description: `${v.pages}/${v.total} 页 · 掌握等级 ${v.mastery}`,
      }))}
      onSelect={p.onSelectPoint}
    />
  );
}
export function StudyStatusChart(p: StudySlotProps) {
  const [metric, setMetric] = useState("count");
  return (
    <>
      <OptionSelector
        label="状态分布指标"
        value={metric}
        onChange={setMetric}
        options={[
          { id: "count", label: "知识点数量" },
          { id: "pages", label: "总页数" },
        ]}
      />
      <BarChart
        label="当前轮次学习状态"
        unit={metric === "count" ? "个" : "页"}
        description="待配置仅参与数量；不参与本轮的节点单列，未计入总体进度。点击状态可筛选知识点。"
        items={p.charts.status.map((v) => ({
          id: v.label,
          label: v.label,
          value:
            metric === "count" ? v.count : v.label === "待配置" ? 0 : v.pages,
        }))}
        onSelect={(status) => p.onFilter({ status })}
      />
    </>
  );
}
export function MasteryDistributionChart(p: StudySlotProps) {
  const total = p.charts.mastery.reduce((sum, v) => sum + v.count, 0);
  return (
    <BarChart
      label="掌握程度分布"
      unit="个"
      description="掌握等级跨轮共享；以下比例是知识点数量占比，不是掌握百分比。"
      items={p.charts.mastery.map((v, i) => ({
        id: String(i),
        label: v.label,
        value: v.count,
        description: total
          ? `数量占比 ${((v.count / total) * 100).toFixed(1)}%`
          : "暂无知识点",
      }))}
      onSelect={(mastery) => p.onFilter({ mastery: Number(mastery) })}
    />
  );
}
export function ProgressTrendChart(p: StudySlotProps) {
  const series = p.filter.subjectId
    ? [
        {
          id: p.filter.subjectId,
          label:
            p.data.subjects.find((s) => s.id === p.filter.subjectId)?.name ??
            "科目",
        },
      ]
    : [
        { id: "overall", label: "总体" },
        ...Array.from(
          new Map(
            p.charts.trend.flatMap((t) =>
              t.subjects.map(
                (s) => [s.id, { id: s.id, label: s.name }] as const,
              ),
            ),
          ).values(),
        ),
      ];
  const names: Record<string, string> = {
    node: "目录调整",
    outline: "目录导入",
    correctLog: "日志纠错",
    scope: "学习范围调整",
    subject: "科目或权重调整",
    equalWeights: "权重调整",
    record: "学习记录",
    deleteNode: "删除节点",
    goal: "目标调整",
  };
  return (
    <TrendChart
      label="历史进度趋势"
      series={series}
      formatValue={(v) => percent(v)}
      items={p.charts.trend.map((v, i) => ({
        id: `${v.at}-${i}`,
        label: v.at.replace("T", " ").slice(0, 19),
        x: Date.parse(v.at),
        annotation: names[v.reason] ?? v.reason,
        values: {
          overall: v.ratio,
          ...Object.fromEntries(
            v.subjects.map((s) => [s.id, s.progress.ratio]),
          ),
        },
      }))}
    />
  );
}
export function StudyHeatmap(p: StudySlotProps) {
  const [metric, setMetric] = useState("pages");
  return (
    <>
      <OptionSelector
        label="热力图指标"
        value={metric}
        onChange={setMetric}
        options={[
          { id: "pages", label: "新增页数" },
          { id: "minutes", label: "学习分钟" },
        ]}
      />
      <CalendarHeatmap
        label="学习日历"
        unit={metric === "pages" ? "页" : "分钟"}
        items={p.charts.days.map((v) => ({
          date: v.date,
          value: metric === "pages" ? v.pages : v.minutes,
          description: `${v.pages} 页 / ${v.minutes} 分钟 / 完成 ${v.completed} 个 · ${v.subjectIds.map((id) => p.data.subjects.find((s) => s.id === id)?.name ?? "已删除科目").join("、") || "无活动科目"}`,
        }))}
        onSelect={(date) => p.onFilter({ date })}
      />
    </>
  );
}
export function StudyVolumeChart(p: StudySlotProps) {
  const [metric, setMetric] = useState("pages");
  const subjects = useMemo(
    () =>
      p.data.subjects
        .filter((s) => !p.filter.subjectId || s.id === p.filter.subjectId)
        .map((s) => ({
          ...s,
          values: new Map(
            volume(p.data, { ...p.filter, subjectId: s.id }, p.grain).map(
              (v) => [v.date, v],
            ),
          ),
        })),
    [
      p.data,
      p.filter.roundId,
      p.filter.subjectId,
      p.filter.from,
      p.filter.to,
      p.grain,
    ],
  );
  return (
    <>
      <OptionSelector
        label="学习量指标"
        value={metric}
        onChange={setMetric}
        options={[
          { id: "pages", label: "新增页数" },
          { id: "completed", label: "首次完成数量" },
        ]}
      />
      <BarChart
        label="学习量"
        unit={metric === "pages" ? "页" : "个"}
        description="按科目堆叠；每周从周一开始。"
        items={p.charts.volume.map((v) => ({
          id: v.date,
          label: v.date,
          value: metric === "pages" ? v.pages : v.completed,
          parts: subjects.map((s) => ({
            id: s.id,
            label: s.name,
            value:
              (metric === "pages"
                ? s.values.get(v.date)?.pages
                : s.values.get(v.date)?.completed) ?? 0,
          })),
        }))}
      />
    </>
  );
}
export function StudyDurationChart(p: StudySlotProps) {
  return (
    <BarChart
      label="学习时长"
      unit="分钟"
      description="每条日志的时长只计一次。"
      items={p.charts.volume.map((v) => ({
        id: v.date,
        label: v.date,
        value: v.minutes,
      }))}
    />
  );
}
export function SubjectDistributionChart(p: StudySlotProps) {
  const [metric, setMetric] = useState("pages");
  return (
    <>
      <OptionSelector
        label="科目分布指标"
        value={metric}
        onChange={setMetric}
        options={[
          { id: "pages", label: "新增页数" },
          { id: "minutes", label: "学习分钟" },
        ]}
      />
      <BarChart
        label="科目活动分布"
        unit={metric === "pages" ? "页" : "分钟"}
        items={p.charts.subjectActivity
          .filter((s) => !p.filter.subjectId || s.id === p.filter.subjectId)
          .map((v) => ({
            id: v.id,
            label: v.name,
            value: metric === "pages" ? v.pages : v.minutes,
          }))}
      />
    </>
  );
}
export function RoundComparisonChart(p: StudySlotProps) {
  return (
    <ChartContainer
      label="各轮独立进度"
      description="各轮按自己的有效范围统计，不计算跨轮平均。"
    >
      {p.charts.rounds.map((r) => (
        <section key={r.id}>
          <h4>{r.name}</h4>
          {r.subjects
            .filter((s) => !p.filter.subjectId || s.id === p.filter.subjectId)
            .map((s) => (
              <ProgressMeter
                key={s.id}
                label={s.name}
                value={s.progress.ratio}
                detail={`${s.progress.pages}/${s.progress.total} 页 · 范围 ${s.progress.points} 个 · 排除 ${s.progress.excluded} 个 · 待配置 ${s.progress.unconfigured} 个`}
              />
            ))}
        </section>
      ))}
    </ChartContainer>
  );
}
export function UpcomingGoals(p: StudySlotProps) {
  const goals = p.data.goals
    .filter((g) => g.roundId === p.roundId)
    .map((g) => ({
      ...g,
      state: goalStatus(p.data, p.roundId, g.targetId),
      node: p.data.nodes.find((n) => n.id === g.targetId),
      subject: p.data.subjects.find((s) => s.id === g.targetId),
    }))
    .filter((g) => !(g.node?.deleted || g.subject?.deleted))
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
  return (
    <ChartContainer
      label="目标时间线"
      description="每项目标独立展示，父子目标不重复合计。"
      empty={!goals.length}
    >
      <ol className="yc-data-list">
        {goals.map((g) => {
          const parents = g.node
            ? ancestors(p.data, g.node).filter((id) => id !== g.node!.id)
            : [];
          const conflict = goals.some(
            (parent) =>
              parents.includes(parent.targetId) && parent.deadline < g.deadline,
          );
          return (
            <li key={g.id}>
              <strong>{g.subject?.name ?? g.node?.name ?? "已删除目标"}</strong>
              <p>
                {g.deadline} · {g.state.status} · 剩余 {g.state.remaining} 页
                {g.state.daily !== null
                  ? ` · 每天建议 ${g.state.daily} 页（含今天）`
                  : ""}
                {g.state.progress.unconfigured
                  ? ` · ${g.state.progress.unconfigured} 个待配置`
                  : ""}
              </p>
              {conflict && (
                <p className="yc-data-error">日期冲突：子目标晚于父目标</p>
              )}
            </li>
          );
        })}
      </ol>
    </ChartContainer>
  );
}
