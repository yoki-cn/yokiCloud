import { DataLibraryDemo } from "../components/ui/data/DataLibraryDemo";
import { useState } from "react";
import BackLink from "../components/ui/BackLink";
import { POSTS } from "../data/blog";
import { PROJECTS } from "../data/projects";
import { sitePath } from "../utils/sitePath";
import {
  Archive,
  BookOpen,
  CheckCircle2,
  Copy,
  Database,
  Download,
  ExternalLink,
  Grid2X2,
  Moon,
  Plus,
  Radio,
  Shield,
  Sun,
  X,
} from "lucide-react";

import { useTheme } from "../hooks/useTheme";
import LocalStyles from "../styles/localStyles";
import {
  AdminButton,
  AdminField,
  AdminModal,
  AdminPanel,
  AdminStatStrip,
  AdminSwitch,
  AdminTextInput,
  AdminToolbar,
  ArkButton,
  ArkIconButton,
  ArkLinkButton,
  DownloadRouteCard,
  HudChip,
  HudLabel,
  MetaRail,
  Panel,
  ReadingCallout,
  SegmentedControl,
  SignalDot,
  StatusTile,
  Tabs,
  UnboundedSurface,
} from "../components/ui";

const colorTokens = [
  ["BG-0", "--yc-bg-0"],
  ["BG-1", "--yc-bg-1"],
  ["SURFACE", "--yc-surface"],
  ["INNER", "--yc-surface-inner"],
  ["LINE", "--yc-line"],
  ["TEXT", "--yc-text"],
  ["MUTED", "--yc-muted"],
  ["CYAN", "--yc-cyan"],
  ["AMBER", "--yc-amber"],
  ["GREEN", "--yc-green"],
  ["DANGER", "--yc-danger"],
  ["FOCUS", "--yc-focus"],
] as const;

const segmentOptions = [
  { value: "all", label: "ALL" },
  { value: "project", label: "PROJECT" },
  { value: "log", label: "LOG" },
  { value: "resource", label: "DEPOT" },
] as const;

const segmentDescriptions = {
  all: "显示全部类别。",
  project: "作品档案使用卡片与明确的打开动作。",
  log: "文章节点强调标题、日期与阅读入口。",
  resource: "资源入口先验证目标，再显示下载或外链。",
};

const paperRoutes = [
  { value: "algorithms", index: "01", overline: "SEARCH / 资料", title: "算法板库", desc: "按知识域与状态检索可用模板", href: "/algorithms/" },
  { value: "components", index: "02", overline: "SYSTEM / 组件", title: "UI 组件库", desc: "查看已上线的组件与交互样例", href: "/ui-kit/" },
  { value: "article", index: "03", overline: "READ / 文章", title: "斜率优化", desc: "进入实际文章阅读页", href: "/posts/slope-optimization/" },
] as const;

function LibrarySection({
  eyebrow,
  title,
  desc,
  children,
}: {
  eyebrow: string;
  title: string;
  desc?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={`ui-${eyebrow.toLowerCase()}`} className="scroll-mt-6 py-8">
      <div className="mb-5 border-l-[3px] border-[var(--yc-cyan)] pl-4">
        <MetaRail items={[eyebrow]} />
        <h2 className="mt-2 text-2xl font-semibold tracking-wide text-[var(--yc-text)]">{title}</h2>
        {desc ? <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--yc-muted)]">{desc}</p> : null}
        <div className="mt-3 h-px w-44 bg-gradient-to-r from-[var(--yc-line-strong)] via-[var(--yc-line)] to-transparent" />
      </div>
      {children}
    </section>
  );
}

export default function UIComponentLibrary() {
  const { isLight, setTheme } = useTheme();
  const [activeSegment, setActiveSegment] = useState<(typeof segmentOptions)[number]["value"]>("all");
  const [activePaperRoute, setActivePaperRoute] = useState<(typeof paperRoutes)[number]["value"]>("algorithms");
  const [adminSwitchOn, setAdminSwitchOn] = useState(true);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const [demoNodeCount, setDemoNodeCount] = useState(1);
  const [demoTitle, setDemoTitle] = useState("Markdown 源文件");
  const [demoRoute, setDemoRoute] = useState("/posts/slope-optimization/");
  const selectedPaperRoute = paperRoutes.find((route) => route.value === activePaperRoute) ?? paperRoutes[0];

  const copyRepositoryUrl = async () => {
    try {
      await navigator.clipboard.writeText("https://github.com/yoki-cn");
      setActionMessage("仓库地址已复制到剪贴板。");
    } catch {
      setActionMessage("浏览器未允许写入剪贴板，请使用页头 GitHub 链接。");
    }
  };

  const exportDemo = () => {
    const content = `export const demoNode = ${JSON.stringify({ title: demoTitle, route: demoRoute }, null, 2)};\n`;
    const url = URL.createObjectURL(new Blob([content], { type: "text/typescript;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "yoki-ui-demo-node.ts";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setActionMessage("演示节点已导出为 TypeScript 文件。");
  };

  return (
    <div className="app-root min-h-screen bg-[var(--yc-bg-0)] text-[var(--yc-text)]">
      <LocalStyles />
      <div className="bg-grid fixed inset-0 pointer-events-none" />
      <div className="fixed inset-0 pointer-events-none opacity-20 grain" />

      <div className="ui-kit-theme-dock" role="group" aria-label="组件预览主题">
        <span className="ui-kit-theme-dock-label">THEME / 主题</span>
        <button type="button" className="ui-kit-theme-option" aria-label="深色终端主题" title="深色终端主题" aria-pressed={!isLight} onClick={() => setTheme("dark")}>
          <Moon size={15} aria-hidden="true" /><span className="ui-kit-theme-option-label">终端</span>
        </button>
        <button type="button" className="ui-kit-theme-option" aria-label="浅色纸面主题" title="浅色纸面主题" aria-pressed={isLight} onClick={() => setTheme("light")}>
          <Sun size={15} aria-hidden="true" /><span className="ui-kit-theme-option-label">纸面</span>
        </button>
      </div>

      <main className="relative mx-auto max-w-6xl px-4 pb-28 pt-8 md:px-6 md:pt-10">
        <div className="mb-8 flex flex-col gap-4 border-b border-[var(--yc-line)] pb-6 md:flex-row md:items-end md:justify-between">
          <div>
            <MetaRail items={["YOKI CLOUD UI KIT", "COMPONENT INDEX", "V2"]} tone="warm" />
            <h1 className="mt-4 text-3xl font-semibold tracking-wide text-[var(--yc-text)] md:text-4xl">
              组件库 / Component Library
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--yc-muted)]">
              站内组件的可操作样例：保留深色终端与浅色纸面档案，用清楚的层级、青色定位线和真实路由表达状态。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <BackLink />
          </div>
        </div>

        <LibrarySection
          eyebrow="FOUNDATION"
          title="设计 Token"
          desc="组件统一读取 `--yc-*` 语义变量，深色与浅色模式只替换变量，不重写组件结构。"
        >
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {colorTokens.map(([label, token]) => (
              <UnboundedSurface
                key={token}
                className="rounded-[var(--yc-radius-md)] p-3"
              >
                <div
                  className="h-16 rounded-[var(--yc-radius-sm)] border border-[var(--yc-line)]"
                  style={{ background: `var(${token})` }}
                />
                <div className="yc-hud-text mt-3 text-[10px] text-[var(--yc-text)]">{label}</div>
                <div className="mt-1 text-[11px] text-[var(--yc-dim)]">{token}</div>
              </UnboundedSurface>
            ))}
          </div>
        </LibrarySection>


        <LibrarySection
          eyebrow="ATOMS"
          title="基础原子"
          desc="HUD 标签、状态点、按钮和图标按钮是所有面板的最小构件。"
        >
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
            <Panel label="HUD LABEL / 信息标题" sublabel="ATOM SET" icon={Shield} signal="accent" right={<HudChip tone="accent">READY</HudChip>}>
              <div className="grid gap-4">
                <HudLabel
                  eyebrow="ARTICLE NODE / 文章节点"
                  title="终端档案标题"
                  desc="小字号英文标签负责系统感，正文说明保持清楚可读。"
                  icon={Archive}
                  right={<SignalDot tone="success" pulse />}
                />
                <div className="flex flex-wrap gap-2">
                  <HudChip>NEUTRAL</HudChip>
                  <HudChip tone="accent">SYNC:OK</HudChip>
                  <HudChip tone="warm">BETA</HudChip>
                  <HudChip tone="success">STABLE</HudChip>
                </div>
                <MetaRail items={["NODE", "ACCESS: PUBLIC", "BUILD: STABLE"]} />
              </div>
            </Panel>

            <Panel label="BUTTON / 动作按钮" sublabel="ACTION SET" icon={Radio} right={<HudChip>4 TONES</HudChip>}>
              <div className="flex flex-wrap gap-2">
                <ArkLinkButton href="/algorithms/" tone="primary" icon={Database}>
                  OPEN ROUTE
                </ArkLinkButton>
                <ArkLinkButton href="/posts/slope-optimization/" tone="secondary" icon={BookOpen}>
                  READ NODE
                </ArkLinkButton>
                <ArkButton tone="warm" icon={CheckCircle2} aria-pressed={ready} onClick={() => { setReady((current) => !current); setActionMessage(ready ? "状态已重置。" : "演示状态已标记为 READY。"); }}>
                  {ready ? "MARKED READY" : "MARK READY"}
                </ArkButton>
                <ArkButton tone="ghost" icon={Copy} onClick={() => { void copyRepositoryUrl(); }}>
                  COPY BUFFER
                </ArkButton>
                <ArkButton tone="primary" icon={Database} disabled>
                  DISABLED
                </ArkButton>
                <ArkIconButton icon={ExternalLink} label="复制仓库地址" onClick={() => { void copyRepositoryUrl(); }} />
                <ArkIconButton icon={Grid2X2} label="跳转到筛选矩阵" tone="primary" onClick={() => document.getElementById("ui-controls")?.scrollIntoView({ behavior: "smooth" })} />
              </div>
              <p role="status" aria-live="polite" className="min-h-5 text-xs leading-relaxed text-[var(--yc-muted)]">{actionMessage || "路由按钮打开站内真实页面；状态、复制和定位按钮可直接试用。"}</p>
            </Panel>
          </div>
        </LibrarySection>


        <LibrarySection
          eyebrow="CONTROLS"
          title="筛选与状态"
          desc="用于项目、资源、博客等列表页的过滤矩阵和数据状态。"
        >
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[1.2fr_0.8fr]">
            <Panel label="FILTER MATRIX / 过滤矩阵" sublabel="SEGMENTED CONTROL" icon={Grid2X2} signal="accent" right={<HudChip tone="accent">ACTIVE:{activeSegment.toUpperCase()}</HudChip>}>
              <SegmentedControl
                label="CATEGORY ROUTER"
                options={[...segmentOptions]}
                value={activeSegment}
                onChange={setActiveSegment}
              />
              <p role="status" className="mt-4 border-l-2 border-[var(--yc-cyan)] pl-3 text-sm text-[var(--yc-muted)]">
                {segmentDescriptions[activeSegment]}
              </p>
            </Panel>
            <div className="grid min-w-0 grid-cols-1 gap-3 min-[420px]:grid-cols-3">
              <StatusTile label="PROJECTS" value={PROJECTS.length} meta="FILES" icon={Archive} />
              <StatusTile label="POSTS" value={POSTS.length} meta="NODES" tone="warm" />
              <StatusTile label="BUILD" value="OK" meta="STABLE" tone="success" />
            </div>
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Panel label="CONTENT TABS / 内容面板" sublabel="KEYBOARD NAVIGATION" icon={BookOpen}>
              <Tabs label="组件说明" items={[
                { value: "usage", label: "使用", panel: <p className="text-sm text-[var(--yc-muted)]">Tabs 用于切换成组内容面板，方向键可在标签间移动。</p> },
                { value: "state", label: "状态", panel: <p className="text-sm text-[var(--yc-muted)]">当前标签与对应面板使用 tab / tabpanel 语义关联。</p> },
              ]} />
            </Panel>
            <Panel label="READING CALLOUT / 阅读提示" sublabel="STATUS + BOUNDARY" icon={BookOpen}>
              <div className="grid gap-2"><ReadingCallout kind="condition">模板适用范围应在正文具体说明。</ReadingCallout><ReadingCallout kind="caution">草稿内容需要自行核对边界。</ReadingCallout></div>
            </Panel>
          </div>
        </LibrarySection>

        <LibrarySection
          eyebrow="ADMIN"
          title="管理台组件"
          desc="用于本地内容管理界面，覆盖字段、工具条、统计条和文件下载入口。"
        >
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[1.2fr_0.8fr]">
            <AdminPanel
              label="演示节点 / NODE DETAIL"
              sublabel="管理表单"
              icon={Database}
              right={<HudChip tone="accent">LOCAL DEMO</HudChip>}
              variant="unbounded"
            >
              <AdminStatStrip
                items={[
                  { label: "POST", value: demoNodeCount, tone: "accent" },
                  { label: "LINK", value: 0 },
                ]}
              />
              <AdminToolbar>
                <AdminButton icon={Plus} tone="accent" onClick={() => { setDemoNodeCount((count) => count + 1); setDemoTitle("新建演示节点"); setActionMessage("已在本页新增一个演示节点。"); }}>
                  新建节点
                </AdminButton>
                <AdminButton icon={Download} tone="warm" disabled={!adminSwitchOn} onClick={exportDemo}>
                  导出 TS
                </AdminButton>
                <AdminButton icon={Grid2X2} onClick={() => setAdminModalOpen(true)}>
                  打开浮窗
                </AdminButton>
              </AdminToolbar>
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
                <AdminField label="标题">
                  <AdminTextInput value={demoTitle} onChange={(event) => setDemoTitle(event.target.value)} />
                </AdminField>
                <AdminField label="路由">
                  <AdminTextInput value={demoRoute} onChange={(event) => setDemoRoute(event.target.value)} />
                </AdminField>
              </div>
              <AdminSwitch
                checked={adminSwitchOn}
                onCheckedChange={setAdminSwitchOn}
                label="本地演示开关"
                desc="关闭时禁用上方的演示导出按钮；这里不修改真实权限。"
              />
              <p role="status" aria-live="polite" className="text-xs text-[var(--yc-muted)]">{actionMessage || "本页演示数据仅保留在当前会话中。"}</p>
            </AdminPanel>

            <DownloadRouteCard
              href="/posts/slope-optimization.md"
              title="Markdown 源文件"
              desc="文章页和管理台复用同一个下载入口组件。"
              meta="MD 文件"
            />
          </div>
          <AdminModal
            open={adminModalOpen}
            label="管理浮窗 / ADMIN MODAL"
            sublabel="FORM + PREVIEW"
            size="md"
            onClose={() => setAdminModalOpen(false)}
            right={
              <AdminButton icon={X} onClick={() => setAdminModalOpen(false)}>
                关闭
              </AdminButton>
            }
          >
            <AdminField label="浮窗字段">
              <AdminTextInput defaultValue="用于文章正文、公告等高占用编辑任务。" />
            </AdminField>
            <p className="text-xs leading-relaxed text-[var(--yc-muted)]">
              高占用编辑区从主页面移入浮窗，主控制台只保留索引、概要和动作入口。
            </p>
          </AdminModal>
        </LibrarySection>





        <LibrarySection
          eyebrow="PAPER"
          title="浅色纸面索引"
          desc="借鉴「众生行记」关卡地图的节点与连接关系：选择一个入口，再查看内容摘要和真实路由。本站仍使用原有纸面色系与切角轮廓。"
        >
          <Panel variant="paper" label="CHAPTER INDEX / 索引样例" sublabel="PAPER ROUTE" icon={BookOpen} signal="accent" right={<HudChip tone="accent">03 ROUTES</HudChip>}>
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--yc-line-strong)] pb-4">
              <div>
                <div className="yc-hud-text text-[11px] text-[var(--yc-cyan)]">PUBLIC ARCHIVE / 001</div>
                <h3 className="mt-2 text-2xl font-semibold tracking-wide text-[var(--yc-text)]">从索引进入内容</h3>
              </div>
              <span className="yc-paper-index-mark yc-hud-text text-[11px] text-[var(--yc-muted)]">YOKI CLOUD · INDEX</span>
            </div>
            <div className="mt-4">
              <SegmentedControl
                variant="route"
                label="PUBLIC ROUTES / 可用入口"
                options={paperRoutes.map((route) => ({ value: route.value, label: route.title, meta: `${route.index} · ${route.overline}` }))}
                value={activePaperRoute}
                onChange={setActivePaperRoute}
              />
              <div className="mt-4 flex min-w-0 flex-wrap items-end justify-between gap-4 border-l-[3px] border-[var(--yc-cyan)] bg-[var(--yc-surface-inner)] p-4" aria-live="polite">
                <div className="min-w-0">
                  <div className="yc-hud-text text-[11px] text-[var(--yc-cyan)]">NODE {selectedPaperRoute.index} / {selectedPaperRoute.overline}</div>
                  <h4 className="mt-1 text-lg font-semibold text-[var(--yc-text)]">{selectedPaperRoute.title}</h4>
                  <p className="mt-1 text-sm text-[var(--yc-muted)]">{selectedPaperRoute.desc}</p>
                </div>
                <a href={sitePath(selectedPaperRoute.href)} className="inline-flex min-h-10 items-center gap-2 rounded-[var(--yc-radius-sm)] bg-[var(--yc-text)] px-4 py-2 text-sm font-semibold text-[var(--yc-bg-0)] no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--yc-focus)]">
                  打开页面 <ExternalLink size={15} aria-hidden="true" />
                </a>
              </div>
            </div>
          </Panel>
        </LibrarySection>


        <LibrarySection eyebrow="DATA" title="学习与数据组件" desc="通用数据图形、目录与异步编辑接口；使用现有主题 tokens。"><DataLibraryDemo /></LibrarySection>
      </main>
    </div>
  );
}
