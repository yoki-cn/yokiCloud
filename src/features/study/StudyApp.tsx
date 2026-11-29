import { useEffect, useMemo, useState, type FormEvent } from "react";
import TerminalPageShell from "../../components/layout/TerminalPageShell";
import {
  ArkButton,
  ArkLinkButton,
  FormField,
  Drawer,
  ExamCountdown,
  StatisticsCard,
  StudyRoundSelector,
  SubjectSelector,
  Panel,
  SystemState,
  AdminTextInput as Input,
  AdminSelect as Select,
  AdminTextarea as Textarea,
} from "../../components/ui";
import { useTheme } from "../../hooks/useTheme";
import { siteConfig } from "../../config/siteConfig";
import {
  aggregate,
  activitySummary,
  dateOffset,
  dayNumber,
  goalStatus,
  included,
  percent,
  pointsIn,
} from "./calculations";
import { chartData, segmentData } from "./chartData";
import { studyComponentSlots, type StudySlotProps } from "./componentContracts";
import { localDate, masteryLabels, type Operation } from "./model";
import { useStudyStore } from "./useStudyStore";
import type { StudyCommand } from "./commands";
import "./study.css";

const pages = [
  { id: "overview", label: "学习总览" },
  { id: "subject", label: "科目详情" },
  { id: "statistics", label: "学习统计" },
  { id: "plan", label: "学习计划" },
  { id: "settings", label: "系统设置" },
];
const field = (form: HTMLFormElement, key: string) =>
  String(new FormData(form).get(key) ?? "");
const ordered = <T extends { order: number }>(items: T[]) =>
  [...items].sort((a, b) => a.order - b.order);

export default function StudyApp() {
  const store = useStudyStore();
  const { data: d, status } = store;
  const theme = useTheme();
  const [page, setPage] = useState("overview");
  const [roundId, setRound] = useState("");
  const [subjectId, setSubject] = useState("");
  const [bookmarks, setBookmarks] = useState(false);
  const [message, setMessage] = useState("");
  const [storageOpen, setStorageOpen] = useState<"manage" | "import" | "export" | "restore" | "reset" | "update" | null>(null);
  const [persistent, setPersistent] = useState("检测中");
  const [nodeId, setNode] = useState("");
  const [query, setQuery] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [masteryFilter, setMasteryFilter] = useState("");
  const [from, setFrom] = useState(dateOffset(localDate(), -89));
  const [to, setTo] = useState(localDate());
  const [allRounds, setAllRounds] = useState(false);
  const [statsSubject, setStatsSubject] = useState("");
  const [grain, setGrain] = useState<"day" | "week" | "month">("day");
  const [selectedLog, setSelectedLog] = useState("");
  const [historyDate, setHistoryDate] = useState("");
  const busy = status !== "saved";
  useEffect(() => {
    const sync = () => {
      const next = location.hash.slice(1);
      setPage(pages.some((p) => p.id === next) ? next : "overview");
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  useEffect(() => {
    if (d) {
      if (!d.rounds.some((r) => r.id === roundId))
        setRound(d.settings.defaultRoundId);
      if (!d.subjects.some((s) => s.id === subjectId && !s.deleted))
        setSubject(d.subjects.find((s) => !s.deleted)?.id ?? "");
    }
  }, [d, roundId, subjectId]);
  useEffect(() => {
    navigator.storage?.persisted
      ? navigator.storage
          .persisted()
          .then((v) => setPersistent(v ? "已授权" : "未授权"))
          .catch(() => setPersistent("无法检测"))
      : setPersistent("浏览器不支持");
  }, []);
  const filter = {
    roundId: allRounds ? undefined : roundId,
    subjectId: page === "subject" ? subjectId : statsSubject || undefined,
    from,
    to,
  };
  const charts = useMemo(
    () =>
      d && roundId
        ? chartData(
            d,
            roundId,
            filter,
            grain,
            undefined,
            page === "settings" || page === "plan" ? "summary" : "full",
          )
        : null,
    [d, roundId, subjectId, statsSubject, allRounds, from, to, grain, page],
  );
  async function run(action: () => Promise<void>, success = "") {
    try {
      setMessage("");
      await action();
      if (success) setMessage(success);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    }
  }
  function send(command: StudyCommand) {
    return run(() => store.dispatch(command));
  }
  function navigate(id: string) {
    location.hash = id;
    setPage(id);
  }
  function submit(
    event: FormEvent<HTMLFormElement>,
    command: (form: HTMLFormElement) => StudyCommand,
  ) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      void send(command(form));
    } catch (e) {
      setMessage(String(e));
    }
  }
  const round = d?.rounds.find((r) => r.id === roundId);
  const subject = d?.subjects.find((s) => s.id === subjectId && !s.deleted);
  const node = d?.nodes.find((n) => n.id === nodeId && !n.deleted);
  const chapterSegments = useMemo(
    () =>
      d && node?.type === "chapter" ? segmentData(d, roundId, node.id) : null,
    [d, roundId, node],
  );
  const nodeList = useMemo(
    () =>
      d
        ? ordered(
            d.nodes.filter((n) => n.subjectId === subjectId && !n.deleted),
          )
        : [],
    [d, subjectId],
  );
  const subjects = d ? ordered(d.subjects.filter((s) => !s.deleted)) : [];
  const slotProps: StudySlotProps | null =
    d && charts
      ? {
          data: d,
          roundId,
          subjectId,
          disabled: busy,
          dispatch: store.dispatch,
          charts,
          filter,
          nodes: nodeList,
          pointId: nodeId,
          grain,
          query,
          stateFilter,
          masteryFilter,
          historyDate,
          selectedLog,
          onSelectLog: (id) => {
            setSelectedLog(id);
            navigate("statistics");
          },
          onActivityFilterChange: (value) => {
            setStatsSubject(value.subjectId ?? "");
            setAllRounds(!value.roundId);
            if (value.from) setFrom(value.from);
            if (value.to) setTo(value.to);
          },
          onGrainChange: setGrain,
          onSelectSubject: (id) => {
            setSubject(id);
            setNode("");
            navigate("subject");
          },
          storage: {
            status,
            error: store.error,
            persistence: persistent,
            onExport: store.exportData,
            onRetry: store.retry,
            onRestore: store.restore,
            onReset: store.reset,
            onDiscard: store.discard,
            onOpenSettings: () => setStorageOpen("manage"),
            onOpenUpdate: () => setStorageOpen("update"),
            onClose: () => setStorageOpen(null),
            onImport: () => setStorageOpen("import"),
            onOpenExport: () => setStorageOpen("export"),
            onOpenRestore: () => setStorageOpen("restore"),
            onOpenReset: () => setStorageOpen("reset"),
            onRequestPersistence: async () => {
              if (!navigator.storage?.persist)
                throw new Error("浏览器不支持持久化存储");
              const granted = await navigator.storage.persist();
              setPersistent(granted ? "已授权" : "未授权");
              if (!granted) throw new Error("浏览器未授予持久化权限，数据仍可正常保存。请定期导出备份；是否授权由浏览器决定，可能不会弹出询问窗口。");
            },
          },
          onSelectPoint: (id) => {
            const point = d.nodes.find((n) => n.id === id);
            if (point) setSubject(point.subjectId);
            setNode(id);
          },
          onFilter: (f) => {
            if (filter.subjectId) setSubject(filter.subjectId);
            if (f.status !== undefined) {
              setStateFilter(f.status);
              setMasteryFilter("");
            }
            if (f.mastery !== undefined) {
              setMasteryFilter(String(f.mastery));
              setStateFilter("");
            }
            if (f.date !== undefined) setHistoryDate(f.date);
            navigate(f.date ? "statistics" : "subject");
          },
        }
      : null;
  function slot(key: keyof typeof studyComponentSlots, label: string) {
    const Component = studyComponentSlots[key];
    return (
      <section
        className="study-component-slot"
        data-study-slot={key}
        aria-label={label}
        key={key}
      >
        {Component && slotProps ? (
          <Component
            {...slotProps}
            charts={
              key === "SegmentedProgressBar" && chapterSegments
                ? { ...slotProps.charts, segments: chapterSegments }
                : slotProps.charts
            }
          />
        ) : (
          <SystemState kind="loading" title="正在读取本地数据" />
        )}
      </section>
    );
  }
  function goalText(id: string) {
    if (!d) return "";
    const g = goalStatus(d, roundId, id);
    return `${g.status}${g.goal ? ` · ${g.goal.deadline}` : ""}${g.daily !== null ? ` · 建议每天 ${g.daily} 页` : ""}${g.progress.unconfigured ? " · 含待配置知识点" : ""}`;
  }
  const summary = d ? activitySummary(d, { roundId }) : null;
  const unbacked = d ? d.meta.backupRevision !== d.meta.revision : false;
  const remind =
    d &&
    d.subjects.length > 0 &&
    unbacked &&
    (!d.meta.backupAt ||
      Date.now() - Date.parse(d.meta.backupAt) >
        d.settings.backupDays * 86400000);
  const saveLabel =
    status === "loading"
      ? "初始化中"
      : status === "saving"
        ? "正在保存"
        : status === "failed"
          ? "数据保存失败"
          : !d?.subjects.length
            ? "尚未建立学习数据"
            : "本地数据已保存";
  const formatTime = (value: string | null | undefined) =>
    value ? new Date(value).toLocaleString() : "尚无记录";

  return (
    <TerminalPageShell
      brandName={siteConfig.brandName}
      tagline="考研学习管理"
      navItems={pages}
      onScrollTo={navigate}
      isLight={theme.isLight}
      onToggleTheme={theme.toggleTheme}
      bookmarksOpen={bookmarks}
      onBookmarksOpenChange={setBookmarks}
      githubUrl=""
      linkedinUrl=""
      email=""
      backHref="/"
      mainClassName="study-app"
    >
      <header className="study-heading">
        <div>
          <p className="yc-hud-text">STUDY / 本地学习档案</p>
          <h1>考研学习管理</h1>
          <p>按页积累，按轮复习。学习数据仅保存在当前浏览器。</p>
        </div>
        <ArkLinkButton href="/">返回主站</ArkLinkButton>
      </header>
      <nav className="study-actions" aria-label="学习页面">
        {pages.map((p) => (
          <ArkButton
            key={p.id}
            tone={page === p.id ? "primary" : "secondary"}
            aria-current={page === p.id ? "page" : undefined}
            onClick={() => navigate(p.id)}
          >
            {p.label}
          </ArkButton>
        ))}
      </nav>
      <div className="study-global">
        <StudyRoundSelector
          label="当前学习轮次"
          value={roundId}
          disabled={!d}
          onChange={setRound}
          options={
            d
              ? ordered(d.rounds).map((r) => ({
                  id: r.id,
                  label: r.name + (r.archived ? "（已归档）" : ""),
                }))
              : []
          }
        />
        <SubjectSelector
          label="当前科目"
          value={subjectId}
          disabled={!subjects.length}
          onChange={(id) => {
            setSubject(id);
            setNode("");
          }}
          options={subjects.map((s) => ({ id: s.id, label: s.name }))}
        />
        <div className="study-save">
          <p role="status" aria-live="polite" className="yc-status-tags">
            <span className="yc-status-tag">{saveLabel}</span><span className="yc-status-tag yc-status-tag-warm">
            {d?.meta.backupAt
              ? `最近备份导出：${formatTime(d.meta.backupAt)}`
              : "尚未备份"}</span>
          </p>
          <ArkButton onClick={() => setStorageOpen("manage")}>数据管理</ArkButton>
          {status === "failed" && (
            <ArkButton onClick={() => void run(store.retry)}>
              重试保存
            </ArkButton>
          )}
        </div>
      </div>
      {slot("LocalDataStatus", "全局本地数据状态")}
      {remind && (
        <p className="study-notice">
          有尚未备份的数据修改，建议导出独立备份。自动保存不能替代备份。
        </p>
      )}
      {(message || store.error) && (
        <div role="alert" className="study-notice">
          {message || store.error}
        </div>
      )}
      {!d ? (
        <SystemState
          kind={status === "failed" ? "error" : "loading"}
          title={
            status === "failed" ? "无法读取学习数据" : "正在读取本地数据库"
          }
          action={
            status === "failed"
              ? { label: "重试", onClick: () => void run(store.reload) }
              : undefined
          }
        />
      ) : (
        <>
          {round?.archived && (
            <p className="study-notice">
              当前轮次已归档，历史仍然保留。修改本轮学习数据前请在设置中取消归档。
            </p>
          )}
          {page === "overview" && (
            <>
              <Panel label="学习总览" sublabel={round?.name}>
                <div className="study-body">
                  <div className="yc-stat-grid">
                    <StatisticsCard
                      label="今日学习"
                      value={`${summary?.today.pages ?? 0} 页`}
                      detail={`${summary?.today.minutes ?? 0} 分钟`}
                    />
                    <StatisticsCard
                      label="本周学习"
                      value={`${summary?.week.pages ?? 0} 页`}
                      detail={`${summary?.week.minutes ?? 0} 分钟`}
                    />
                    <StatisticsCard
                      label="本月学习"
                      value={`${summary?.month.pages ?? 0} 页`}
                      detail={`${summary?.month.minutes ?? 0} 分钟`}
                    />
                    <StatisticsCard
                      label="累计学习"
                      value={`${summary?.total.pages ?? 0} 页`}
                      detail={`${summary?.total.minutes ?? 0} 分钟 · ${summary?.activeDays ?? 0} 天 · 连续 ${summary?.streak ?? 0} 天`}
                    />
                    <ExamCountdown
                      date={d.settings.examDate}
                      daysRemaining={
                        d.settings.examDate
                          ? dayNumber(d.settings.examDate) -
                            dayNumber(localDate())
                          : null
                      }
                    />
                  </div>
                  {!subjects.length && (
                    <SystemState
                      kind="empty"
                      title="尚未创建科目"
                      desc="先新增科目，再建立知识体系。"
                      action={{
                        label: "新增科目",
                        onClick: () => navigate("settings"),
                      }}
                    />
                  )}
                  {d.logs.filter((l) => l.roundId === roundId && !l.voided)
                    .length > 0 && (
                    <ArkButton
                      onClick={() => {
                        const recent = d.logs
                          .filter((l) => l.roundId === roundId && !l.voided)
                          .at(-1)!;
                        setSubject(recent.subjectId);
                        navigate("subject");
                      }}
                    >
                      继续最近学习
                    </ArkButton>
                  )}
                </div>
              </Panel>
              <div className="study-slots">
                {slot("OverallProgress", "总体加权进度")}
                {slot("SubjectCardGrid", "科目进度卡片")}
                {slot("QuickStudyRecorder", "快捷学习记录")}
                {slot("UpcomingGoals", "近期学习目标")}
                {slot("ProgressTrendChart", "历史进度趋势")}
                {slot("StudyStatusChart", "知识点状态分布")}
                {slot("MasteryDistributionChart", "掌握程度分布")}
                {slot("StudyHeatmap", "学习热力图")}
              </div>
            </>
          )}
          {page === "subject" &&
            (!subject ? (
              <SystemState
                kind="empty"
                title="请先创建科目"
                action={{
                  label: "进入设置",
                  onClick: () => navigate("settings"),
                }}
              />
            ) : (
              <>
                <Panel label={subject.name} sublabel={goalText(subject.id)}>
                  <div className="study-body">
                    <h2>{percent(aggregate(d, roundId, subject.id).ratio)}</h2>
                    <p>
                      {aggregate(d, roundId, subject.id).pages}/
                      {aggregate(d, roundId, subject.id).total} 页 · 已完成{" "}
                      {aggregate(d, roundId, subject.id).completed}/
                      {aggregate(d, roundId, subject.id).points} 知识点 · 待配置{" "}
                      {aggregate(d, roundId, subject.id).unconfigured} · 权重{" "}
                      {subject.weight}
                    </p>
                    <div className="study-form-grid">
                      <FormField label="搜索章节或知识点">
                        <Input
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                        />
                      </FormField>
                      <FormField label="学习状态">
                        <Select
                          value={stateFilter}
                          onChange={(e) => setStateFilter(e.target.value)}
                        >
                          <option value="">全部状态</option>
                          {[
                            "未开始",
                            "学习中",
                            "已完成",
                            "待配置",
                            "不参与本轮",
                          ].map((v) => (
                            <option key={v}>{v}</option>
                          ))}
                        </Select>
                      </FormField>
                      <FormField label="掌握程度">
                        <Select
                          value={masteryFilter}
                          onChange={(e) => setMasteryFilter(e.target.value)}
                        >
                          <option value="">全部等级</option>
                          {masteryLabels.map((v, i) => (
                            <option value={i} key={v}>
                              {v}
                            </option>
                          ))}
                        </Select>
                      </FormField>
                    </div>
                    {slot("KnowledgeTree", "多层级知识体系树")}
                    {slot("SegmentedProgressBar", "页数加权章节分段进度条")}
                    {slot("KnowledgeNodeEditor", "节点编辑")}
                    {node?.type === "point" && (
                      <>
                        {slot("PageProgressEditor", "快捷页数编辑")}
                        {slot("MasterySelector", "掌握程度选择器")}
                      </>
                    )}
                  </div>
                </Panel>
                <Panel
                  label="学习活动记录"
                  sublabel="时长只计算一次；可仅填写时长"
                >
                  <div className="study-body">
                    <form
                      key={`record-${nodeId}-${roundId}`}
                      onSubmit={(e) =>
                        submit(e, (f) => {
                          const raw = field(f, "pages");
                          const current =
                            d.progress.find(
                              (p) =>
                                p.roundId === roundId && p.pointId === nodeId,
                            )?.pages ?? 0;
                          return {
                            type: "record",
                            roundId,
                            subjectId,
                            date: field(f, "date"),
                            minutes: Number(field(f, "minutes")),
                            note: field(f, "note"),
                            operation: field(f, "operation") as Operation,
                            updates:
                              node?.type === "point" && raw !== ""
                                ? [
                                    {
                                      pointId: node.id,
                                      pages:
                                        field(f, "mode") === "delta"
                                          ? current + Number(raw)
                                          : Number(raw),
                                    },
                                  ]
                                : [],
                          };
                        })
                      }
                    >
                      <fieldset disabled={busy || round?.archived}>
                        <div className="study-form-grid">
                          <FormField label="学习日期" required>
                            <Input
                              name="date"
                              type="date"
                              defaultValue={localDate()}
                              max={localDate()}
                              required
                            />
                          </FormField>
                          <FormField label="学习时长（分钟）">
                            <Input
                              name="minutes"
                              type="number"
                              min="0"
                              max="1440"
                              step="1"
                              defaultValue="0"
                            />
                          </FormField>
                          <FormField label="记录类型">
                            <Select name="operation">
                              <option value="study">正常学习 / 历史补录</option>
                              <option value="correction">
                                当前进度纠正（不新增学习量）
                              </option>
                            </Select>
                          </FormField>
                          {node?.type === "point" && (
                            <>
                              <FormField label="页数方式">
                                <Select name="mode">
                                  <option value="absolute">
                                    当前已完成页数
                                  </option>
                                  <option value="delta">本次增加页数</option>
                                </Select>
                              </FormField>
                              <FormField
                                label={`页数（当前 ${d.progress.find((p) => p.roundId === roundId && p.pointId === node.id)?.pages ?? 0}/${node.totalPages ?? "未配置"}）`}
                              >
                                <Input
                                  name="pages"
                                  type="number"
                                  min="0"
                                  step="1"
                                  placeholder="留空只记录时长"
                                />
                              </FormField>
                            </>
                          )}
                        </div>
                        <FormField label="学习备注">
                          <Textarea name="note" />
                        </FormField>
                        <p>
                          纠正错误学习量请到历史日志修改原记录；这里的进度纠正不会改写过去的学习量。
                        </p>
                        <ArkButton type="submit" tone="primary">
                          保存学习记录
                        </ArkButton>
                      </fieldset>
                    </form>
                  </div>
                </Panel>
                {slot("ProgressTrendChart", "科目历史进度")}
                {slot("StudyHistoryList", "科目学习历史")}
                <Panel label="批量管理">
                  <div className="study-body">
                    <ArkButton onClick={() => setStorageOpen("update")}>上传章节更新</ArkButton>
                    {slot("OutlineImporter", "批量目录导入")}
                    <form
                      onSubmit={(e) =>
                        submit(e, (f) => ({
                          type: "batchPages",
                          targetId: node?.id ?? subjectId,
                          pages: Number(field(f, "pages")),
                        }))
                      }
                    >
                      <fieldset disabled={busy}>
                        <FormField label="批量设置所选范围知识点页数">
                          <Input
                            name="pages"
                            type="number"
                            min="1"
                            step="1"
                            required
                          />
                        </FormField>
                        <ArkButton type="submit">批量设置页数</ArkButton>
                      </fieldset>
                    </form>
                    <ArkButton
                      disabled={busy || round?.archived}
                      onClick={() =>
                        void send({
                          type: "record",
                          roundId,
                          subjectId,
                          date: localDate(),
                          minutes: 0,
                          note: "批量完成",
                          operation: "batchComplete",
                          updates: pointsIn(d, node?.id ?? subjectId)
                            .filter(
                              (n) => n.totalPages && included(d, roundId, n),
                            )
                            .map((n) => ({
                              pointId: n.id,
                              pages: n.totalPages!,
                            })),
                        })
                      }
                    >
                      完成所选范围全部已配置知识点
                    </ArkButton>
                  </div>
                </Panel>
              </>
            ))}
          {page === "statistics" && (
            <>
              <Panel
                label="学习统计"
                sublabel="活动按实际学习日；趋势按真实操作快照"
              >
                <div className="study-body">
                  {slot("ChartFilter", "统计筛选工具栏")}
                  <p>
                    历史补录只调整真实学习日的活动量；证据不足的过去进度不会被反推。配置、重置和纠错快照保留原因，允许曲线下降。
                  </p>
                  <div className="study-slots">
                    {(
                      [
                        "ProgressTrendChart",
                        "StudyStatusChart",
                        "MasteryDistributionChart",
                        "StudyHeatmap",
                        "StudyVolumeChart",
                        "StudyDurationChart",
                        "SubjectDistributionChart",
                        "RoundComparisonChart",
                      ] as const
                    ).map((k) =>
                      slot(
                        k,
                        {
                          ProgressTrendChart: "进度趋势",
                          StudyStatusChart: "学习状态",
                          MasteryDistributionChart: "掌握程度",
                          StudyHeatmap: "学习热力图",
                          StudyVolumeChart: "学习页数",
                          StudyDurationChart: "学习时长",
                          SubjectDistributionChart: "科目学习量",
                          RoundComparisonChart: "多轮对比",
                        }[k],
                      ),
                    )}
                  </div>
                  <div className="study-table-wrap">
                    <table>
                      <caption>真实活动数据（所选日期与轮次范围）</caption>
                      <thead>
                        <tr>
                          <th>日期</th>
                          <th>新增页数</th>
                          <th>学习分钟</th>
                          <th>首次完成数</th>
                        </tr>
                      </thead>
                      <tbody>
                        {charts?.volume.map((v) => (
                          <tr key={v.date}>
                            <td>{v.date}</td>
                            <td>{v.pages}</td>
                            <td>{v.minutes}</td>
                            <td>{v.completed}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {!charts?.volume.length && <p>没有符合条件的学习活动。</p>}
                  </div>
                  <details>
                    <summary>历史进度快照数据</summary>
                    {charts?.trend.map((v, i) => (
                      <p key={i}>
                        {formatTime(v.at)} · {percent(v.ratio)} · {v.reason}
                      </p>
                    ))}
                  </details>
                  <details>
                    <summary>当前学习状态与掌握程度统计</summary>
                    {charts?.status.map((v) => (
                      <p key={v.label}>
                        {v.label}：{v.count} 个 / {v.pages} 页
                      </p>
                    ))}
                    {charts?.mastery.map((v) => (
                      <p key={v.label}>
                        {v.label}：{v.count} 个
                      </p>
                    ))}
                  </details>
                  <details>
                    <summary>多轮独立进度</summary>
                    {charts?.rounds.map((r) => (
                      <div key={r.id}>
                        <h3>{r.name}</h3>
                        {r.subjects.map((s) => (
                          <p key={s.id}>
                            {s.name}：{percent(s.progress.ratio)} ·{" "}
                            {s.progress.pages}/{s.progress.total} 页
                          </p>
                        ))}
                      </div>
                    ))}
                  </details>
                </div>
              </Panel>
              <Panel label="历史学习记录">
                <div className="study-body">
                  {slot("StudyLogEditor", "学习日志纠错编辑")}
                  {slot("StudyHistoryList", "历史记录列表")}
                  <FormField label="按学习日期查看">
                    <Input
                      type="date"
                      value={historyDate}
                      onChange={(e) => setHistoryDate(e.target.value)}
                    />
                  </FormField>
                </div>
              </Panel>
            </>
          )}
          {page === "plan" && (
            <Panel label="学习计划" sublabel="目标按当前轮次独立保存">
              <div className="study-body">
                {slot("GoalList", "学习目标列表")}
                {slot("UpcomingGoals", "近期目标时间线")}
              </div>
            </Panel>
          )}
          {page === "settings" && (
            <>
              <Panel label="基础设置" className="study-settings-panel">
                <div className="study-body">
                  <form
                    onSubmit={(e) =>
                      submit(e, (f) => ({
                        type: "settings",
                        value: {
                          examDate: field(f, "exam"),
                          defaultRoundId: field(f, "round"),
                          dueDays: Number(field(f, "due")),
                          backupDays: Number(field(f, "backup")),
                          dateFormat: field(f, "format") as "iso" | "local",
                        },
                      }))
                    }
                  >
                    <fieldset disabled={busy}>
                      <div className="study-form-grid">
                        <FormField label="考试日期">
                          <Input
                            name="exam"
                            type="date"
                            defaultValue={d.settings.examDate}
                          />
                        </FormField>
                        <FormField label="默认轮次">
                          <Select
                            name="round"
                            defaultValue={d.settings.defaultRoundId}
                          >
                            {d.rounds.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name}
                              </option>
                            ))}
                          </Select>
                        </FormField>
                        <FormField label="即将到期阈值（天）">
                          <Input
                            name="due"
                            type="number"
                            min="0"
                            step="1"
                            defaultValue={d.settings.dueDays}
                            required
                          />
                        </FormField>
                        <FormField label="备份提醒周期（天）">
                          <Input
                            name="backup"
                            type="number"
                            min="1"
                            step="1"
                            defaultValue={d.settings.backupDays}
                            required
                          />
                        </FormField>
                        <FormField label="日期显示">
                          <Select
                            name="format"
                            defaultValue={d.settings.dateFormat}
                          >
                            <option value="iso">YYYY-MM-DD</option>
                            <option value="local">浏览器本地格式</option>
                          </Select>
                        </FormField>
                      </div>
                      <div className="study-settings-actions"><ArkButton type="submit" tone="primary">保存设置</ArkButton></div>
                    </fieldset>
                  </form>
                  <p>
                    主题与主站共用。浏览器清理、无痕模式结束、更换浏览器、设备或网站源均可能导致数据不可用；不会自动同步。同源其他网页在技术上可能访问此数据库。
                  </p>
                </div>
              </Panel>
              <Panel label="科目管理">
                <div className="study-body">
                  {slot("SubjectEditor", "科目与权重编辑")}
                </div>
              </Panel>
              <Panel label="轮次管理">
                <div className="study-body">
                  {slot("StudyRoundManager", "学习轮次管理")}
                </div>
              </Panel>
              <Panel label="数据管理">
                <ArkButton onClick={() => setStorageOpen("update")}>更新已有科目</ArkButton>
                <div className="study-body">
                  <ArkButton onClick={() => setStorageOpen("manage")}>
                    查看保存与备份详情
                  </ArkButton>
                </div>
              </Panel>
            </>
          )}
        </>
      )}
      <Drawer
        key={storageOpen}
        open={storageOpen !== null}
        label={storageOpen === "update" ? "更新已有科目" : storageOpen === "import" ? "导入科目" : storageOpen === "export" ? "导出数据" : storageOpen === "restore" ? "恢复完整备份" : storageOpen === "reset" ? "重置学习数据" : "本地数据管理"}
        onClose={() => setStorageOpen(null)}
        right={storageOpen && storageOpen !== "manage" ? <ArkButton size="sm" onClick={() => setStorageOpen("manage")}>返回数据设置</ArkButton> : undefined}
      >
        <div className="study-body">
          {slot(storageOpen === "update" ? "SubjectUpdater" : storageOpen === "import" ? "SubjectTransfer" : storageOpen === "export" ? "StudyExport" : storageOpen === "restore" ? "StudyRestore" : storageOpen === "reset" ? "StudyReset" : "BackupManager", "数据操作")}
        </div>
      </Drawer>
    </TerminalPageShell>
  );
}
