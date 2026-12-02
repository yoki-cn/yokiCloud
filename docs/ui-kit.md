# Yoki Cloud UI Kit

组件示例页：`/ui-kit/`。页面直接使用 `src/components/ui/` 中的组件，并链接到本站真实的板库、文章和 Markdown 下载路由。

页面右下角固定的「终端／纸面」选择器可在任意滚动位置切换主题，当前选项以选中状态标明；切换不会改变正在查看的组件位置。

## 视觉规则

- 保留深色终端和浅色纸面两套原有主题。颜色、文字和焦点状态通过 `src/styles/globals.css` 的 `--yc-*` 语义变量切换。
- 观察 [PRTS 收录的游戏主界面样张](https://prts.wiki/w/%E7%95%8C%E9%9D%A2%E4%B8%BB%E9%A2%98%E4%B8%80%E8%A7%88)：白色功能块与黑色背景并置，大小和颜色承担入口层级；青色只标明少数当前入口。
- 观察 [「孤星」活动启动画面](https://prts.wiki/w/%E6%96%87%E4%BB%B6:%E5%AD%A4%E6%98%9F_%E5%90%AF%E5%8A%A8%E5%B7%AE%E5%88%86_1.png)：大字号标题与窄色带形成醒目的活动标记。站内只借鉴标题和色带的层级，不复制游戏图像、标志或界面素材。
- 在浏览器中观看[「众生行记」活动 UI/交互/动效记录](https://www.bilibili.com/video/BV1WFkwBJEhR/)的主界面与关卡地图片段：浅色地图以细线连接蓝色六边形节点，关卡编号使用白色标签和短黑条；低对比度图稿、坐标线和少量黑色信息条置于背景。本站将此提炼为 `SegmentedControl variant="route"` 的可选路径，以及浅色 `Panel variant="paper"` 的分组层级；未使用游戏图像或标志。深色主题仍保留原有终端面板。
- 对照[「人们，我们」活动 UI 记录](https://www.bilibili.com/video/BV16roFBCEgr/)的深色主界面与浅色关卡图，以及[「辞岁行」活动 UI 记录](https://www.bilibili.com/video/BV1uvP6zxEHq/)的暖红色主界面：背景主题不同，关卡导航仍能用清楚的节点、连线和当前项状态表达。本站不复制活动配色，路径样式只读取已有语义色。
- 交叉查看 [「怀黍离」](https://prts.wiki/w/%E6%80%80%E9%BB%8D%E7%A6%BB)、[「叙拉古人」](https://prts.wiki/w/%E5%8F%99%E6%8B%89%E5%8F%A4%E4%BA%BA)与[「出苍白海」](https://prts.wiki/w/%E5%87%BA%E8%8B%8D%E7%99%BD%E6%B5%B7)的活动画面：主题色与插画差异很大，能复用的是清楚的章节名称、入口层级和少量定位色。站内不把某个活动的配色扩展成全站配色。
- 观察[《终末地》工业系统研发通讯中的实际界面截图](https://endfield.hypergryph.com/news/0430)：浅色分组标题、深色数据行、青绿定位边和黄色提醒同时出现，分组、选中和异常提示容易区分。站内 `Panel.signal`、`ArchiveCard.signal` 和筛选选中条按现有 `--yc-*` 色系表达这些状态。
- 章节标题以正文为主，英文标签和青色短线仅负责定位。按钮、链接、筛选项都有可见焦点；状态同时用文字表达。
- `UnboundedSurface interactive` 只能放在实际可操作的链接或按钮中；没有目的地的卡片不显示打开动作。
- `signal` 只作为定位线，不独自表达内容状态；标题、筛选文案和状态说明仍须可读。未传入时保持原组件外观。

## 组件与示例

| 区域 | 组件 | 示例行为 |
| --- | --- | --- |
| 基础动作 | `ArkButton`、`ArkLinkButton`、`ArkIconButton` | 站内路由、状态切换、复制与章节定位 |
| 阅读标记 | `Pill`、`TypeBadge`、`ClearanceBadge`、`AlgorithmStatusBadge`、`SectionTitle` | 首页、板库和文章页共用状态与标题样式 |
| 筛选与状态 | `SegmentedControl`、`StatusTile`、`SystemState` | 筛选反馈、计数、空态与可用路由；`route` 变体用于少量精选入口 |
| 面板与动效 | `Panel`、`CutCorner`、`DividerLine`、`AnimatedPanelCard`、`UnboundedSurface` | 深浅主题与减少动态效果偏好 |
| 本地管理示例 | `AdminPanel`、`AdminField`、`AdminSwitch`、`AdminModal`、`DownloadRouteCard` | 本页演示数据、新增、导出、键盘关闭与真实 Markdown 下载 |

## 本地验证

先运行 `npm run check` 和 `npm run build`，再运行 `npm run verify:ui`。该脚本在 320、375、390px 宽度检查首页、板库、文章和 UI 库的横向溢出及菜单可达性，也验证组件路由、筛选、主题、浮窗、减少动态效果偏好和下载路由。默认使用 Chrome；设置 `CHROME_PATH` 可在 Edge 上运行同一套检查。

UI 库的演示表单只保存在页面内存中。导出的 `yoki-ui-demo-node.ts` 是示例数据，不会写入站点内容或更改管理权限。

## 使用约定

下面的属性以 `src/components/ui/` 的导出为准。交互组件使用 React；外层页面仍可由 Astro 渲染。颜色只用 `--yc-*` 语义变量。`SegmentedControl` 是筛选按钮组；内容面板切换用 `Tabs`。站内链接用 `sitePath` 处理部署前缀。所有图标按钮都要有可读的 `label`。

表格中的“键盘”只描述组件自身增加的行为；原生链接可用 Tab 聚焦并用 Enter 打开，原生按钮可用 Tab 聚焦并用 Enter/Space 触发。非交互标记不进入 Tab 顺序。

### 基础与布局

| 组件 | 主要属性 | 状态与键盘 | 适用场景 | 最小示例 |
| --- | --- | --- | --- | --- |
| `Panel` | `label`, `sublabel`, `icon`, `right`, `signal`, `variant`, `elevation`, `children` | 静态容器；子控件按自身语义操作。`paper` 用浅色纸面结构。 | 分组信息、页面案例、浮窗内容。 | `<Panel label="BOARD INDEX" variant="paper">内容</Panel>` |
| `UnboundedSurface` | `tone`, `interactive`, `className`, `children` | 静态；`interactive` 只在外层有真实链接或按钮时使用。 | 低密度说明、导航概览。 | `<UnboundedSurface tone="warm">说明</UnboundedSurface>` |
| `CutCorner` | `className`, `children` | 静态。 | 保留终端面板切角轮廓。 | `<CutCorner>正文</CutCorner>` |
| `DividerLine` | `className` | 静态。 | 内容分隔。 | `<DividerLine />` |
| `SectionTitle` | `kicker`, `title`, `desc`, `right`, `isLight` | 静态；`right` 内动作独立聚焦。 | 页面章节标题。 | `<SectionTitle title="算法板子" isLight={isLight} />` |
| `HudLabel` | `eyebrow`, `title`, `desc`, `icon`, `right` | 静态。 | 卡片内部标题与说明。 | `<HudLabel title="档案" desc="可阅读内容" />` |
| `HudChip` | `tone`, `children` | `neutral/accent/warm/success`；静态。 | 短状态或分类标记。 | `<HudChip tone="success">READY</HudChip>` |
| `MetaRail` | `items`, `tone` | 静态。 | 少量元数据，避免重复标签。 | `<MetaRail items={["NODE", "PUBLIC"]} />` |
| `SignalDot` | `tone`, `pulse` | 静态；必须伴随文字状态。 | 状态辅助标记。 | `<SignalDot tone="success" />` |
| `Pill` | `tint`, `children` | 静态。 | 标签和计数。 | `<Pill tint="accent">24 篇</Pill>` |
| `TypeBadge` | `typeKey` | 静态，查项目类型标签。 | 项目类别。 | `<TypeBadge typeKey="design" />` |
| `StatusBadge` | `status` | 静态。 | 项目发布状态。 | `<StatusBadge status="LIBRARY" />` |
| `ClearanceBadge` | `clearance` | 静态。 | 访问级别标记。 | `<ClearanceBadge clearance="PUBLIC" />` |
| `AlgorithmStatusBadge` | `status`, `compact` | `draft/updated/usable/verified`；静态，文字说明不得省略。 | 算法列表、文章状态。 | `<AlgorithmStatusBadge status="usable" />` |
| `StatusTile` | `label`, `value`, `meta`, `icon`, `tone` | 静态。 | 小型统计。 | `<StatusTile label="READY" value={25} />` |
| `SystemState` | `kind`, `title`, `desc`, `action` | `empty/loading/error`；动作按按钮/链接键盘规则。错误为 alert。 | 空结果、加载、失败。 | `<SystemState kind="error" title="加载失败" action={{label:"重试", onClick: retry}} />` |
| `AnimatedPanelCard` | `label`, `sublabel`, `icon`, `right`, `index`, `href` 或 `onClick`, `ariaLabel`, `children` | 有 `href` 为链接，有 `onClick` 为按钮；减少动态效果偏好时关闭入场位移。 | 需要轻微入场反馈的档案卡。 | `<AnimatedPanelCard label="FILE" href="/ui-kit/">内容</AnimatedPanelCard>` |
| `BreathingSeparator` | `orientation`, `className` | 装饰元素，`aria-hidden`，不进入焦点序。 | 顶栏轻量分隔。 | `<BreathingSeparator orientation="horizontal" />` |
| `ThemeToggleButton` | `isLight`, `onToggle`, `ariaLabel` | 按钮 Tab/Enter/Space；主题由页面状态控制。 | 页面主题切换。 | `<ThemeToggleButton isLight={isLight} onToggle={toggleTheme} />` |

### 动作、筛选与搜索

| 组件 | 主要属性 | 状态与键盘 | 适用场景 | 最小示例 |
| --- | --- | --- | --- | --- |
| `ArkButton` | `tone`, `size`, `icon`, `trailingIcon`, 原生 button 属性 | hover、active、disabled、focus；Enter/Space。 | 本地动作与提交前步骤。 | `<ArkButton tone="primary" onClick={save}>保存</ArkButton>` |
| `ArkLinkButton` | `href`, `tone`, `size`, `icon`, `children` | hover/focus；Enter。 | 站内实际路由。 | `<ArkLinkButton href="/algorithms/">进入板库</ArkLinkButton>` |
| `ArkIconButton` | `icon`, `label`, `tone`, 原生 button 属性 | hover、disabled、focus；Enter/Space。 | 图标动作。 | `<ArkIconButton icon={Search} label="打开搜索" onClick={open} />` |
| `LinkButton` | `href`, `icon`, `children` | 无 `href` 时不渲染；有目标时 Tab/Enter。 | 确认存在的外部资源。 | `<LinkButton href="https://example.com">资料</LinkButton>` |
| `IconButton` | `icon`, `label`, `onClick` | Tab/Enter/Space。 | 小型工具条动作。 | `<IconButton icon={Copy} label="复制" onClick={copy} />` |
| `ExtRouteTag` | `href`, `code`, `label` | 无目标时不渲染；Tab/Enter。 | 顶部外部入口。 | `<ExtRouteTag href="https://example.com" code="EXT" label="来源" />` |
| `SegmentedControl` | `options`, `value`, `onChange`, `label`, `variant` | 每项是 `aria-pressed` 按钮；Tab、Enter/Space。`route` 用于少量路径入口。 | 列表过滤与纸面路径选择。 | `<SegmentedControl options={options} value={filter} onChange={setFilter} label="状态" />` |
| `Tabs` | `items: {value,label,panel}[]`, `label`, `defaultValue` | `tablist/tab/tabpanel`；左右方向键、Home/End 切换并移动焦点，Tab 进入面板。 | 切换互斥的内容面板。 | `<Tabs label="说明" items={[{value:"a",label:"使用",panel:<p>内容</p>}]} />` |
| `SearchField` | `id`, `label`, `placeholder`, `value`, `onChange`, `onClear`, `loading`, `error`, `onRetry`, `resultCount`, `submitLabel` | 清除按钮 Tab/Enter/Space，清除后焦点回到输入框；加载/失败/数量以 `role=status` 宣告。搜索快捷键由板库页处理：`/` 或 Ctrl/⌘ K 聚焦；Esc 不自动清空。 | 首页跳转检索与板库即时检索。 | `<SearchField id="board-search" label="检索" value={q} onChange={setQ} onClear={() => setQ("")} placeholder="关键词" />` |
| `FilterToolbar` | `sections`, `statuses`, `section`, `status`, `onSectionChange`, `onStatusChange`, `onReset` | 选择使用 `aria-pressed`；Tab、Enter/Space；初始显示六个知识域，可展开全部，并展示已选条件与重置。URL 由父页面同步。 | 板库知识域与内容状态筛选。 | `<FilterToolbar sections={sections} statuses={statuses} section={section} status={status} onSectionChange={setSection} onStatusChange={setStatus} onReset={reset} />` |
| `HighlightMatch` | `text`, `query` | 静态，使用 `<mark>`；不会插入原始 HTML。 | 搜索结果标题和命中摘要。 | `<HighlightMatch text={board.title} query={query} />` |

### 档案与阅读

| 组件 | 主要属性 | 状态与键盘 | 适用场景 | 最小示例 |
| --- | --- | --- | --- | --- |
| `ArchiveCard` | `eyebrow`, `title`, `desc`, `chips`, `meta`, `signal`, `href` 或 `onClick`, `children` | 有 `href` 时为链接，有 `onClick` 时为按钮，否则静态；按原生键盘规则。 | 文章、资源和项目入口。 | `<ArchiveCard eyebrow="FILE" title="案例" href="/ui-kit/" />` |
| `ProjectCase` | `project`, `onOpen` | 页面/源码/案例链接各自聚焦；`onOpen` 生成详情按钮。缺失链接不展示。 | 有真实职责、决策、成果与截图的项目档案。 | `<ProjectCase project={project} onOpen={openDossier} />` |
| `DownloadRouteCard` | `href`, `download`, `title`, `desc`, `meta`, `compact` | Tab/Enter 下载或导航。 | Markdown 和其他实际存在的下载。 | `<DownloadRouteCard href="/posts/slope-optimization.md" title="Markdown" />` |
| `ReadingCallout` | `kind`, `children` | `condition/caution/verified`；静态，同时用标题表意。 | 文章的适用条件、边界与验证说明。 | `<ReadingCallout kind="caution">先核对输入范围。</ReadingCallout>` |
| `ReadingNavigation` | `title`, `indexHref`, `indexLabel`, `toc` | 面包屑 Tab/Enter；移动端目录按钮 Enter/Space 展开，目录链接 Enter 跳转；当前章节 `aria-current=location`。 | 长文章与算法板子的返程和章节定位。 | `<ReadingNavigation title={title} indexHref="/algorithms/" indexLabel="板库" toc={toc} />` |
| `BackLink` | `fallback` | Tab/Enter；优先返回访问来源，否则走提供的站内回退路径。 | 文章和独立页返程。 | `<BackLink fallback="/algorithms/" />` |
| 文章代码工具条 | 由 `ArticleLayout` 增强 `<pre>` | `COPY/COPIED/FAILED` 反馈；`WRAP/UNWRAP` 为 `aria-pressed`；折叠可用 Enter/Space。 | Markdown 代码块，自动显示语言标记。 | ` ```cpp` 后跟代码与结束围栏。 |

### 表单与浮层

| 组件 | 主要属性 | 状态与键盘 | 适用场景 | 最小示例 |
| --- | --- | --- | --- | --- |
| `FormField` | `label`, `hint`, `error`, `required`, 单个输入子元素 | 关联 `aria-describedby`、`aria-invalid` 与必填；输入按原生键盘规则。 | 所有需要标签与错误说明的表单。 | `<FormField label="标题" required error={error}><AdminTextInput /></FormField>` |
| `Modal` | `open`, `label`, `onClose`, `size`, `right`, `footer`, `children` | 打开聚焦首个控件，Tab 限制在浮窗内，Esc 关闭，关闭后恢复焦点。 | 全站通用编辑/确认浮层。 | `<Modal open={open} label="编辑" onClose={close}><p>内容</p></Modal>` |
| `AdminField` / `AdminModal` | 分别继承 `FormField` / `Modal` 属性 | 行为同基础组件。 | 兼容现有管理台调用。 | `<AdminField label="路由"><AdminTextInput /></AdminField>`；`<AdminModal open={open} label="编辑" onClose={close}>内容</AdminModal>` |
| `AdminTextInput` | 原生 input 属性 | focus、disabled、required、invalid 由外层字段表达；原生输入键盘。 | 单行文本。 | `<AdminTextInput value={title} onChange={onTitleChange} />` |
| `AdminSelect` | 原生 select 属性 | 原生方向键与选择行为。 | 选项有限的表单字段。 | `<AdminSelect><option>全部</option></AdminSelect>` |
| `AdminTextarea` | 原生 textarea 属性 | 原生输入与换行。 | 长文本编辑。 | `<AdminTextarea rows={5} />` |
| `AdminButton` | `tone`, `icon`, `size`, 原生 button 属性 | hover、disabled、focus；Enter/Space。 | 管理页动作。 | `<AdminButton onClick={save}>保存</AdminButton>` |
| `AdminSwitch` | `checked`, `onCheckedChange`, `label`, `desc`, `disabled` | `role=switch`、`aria-checked`；Tab/Enter/Space。 | 二元设置。 | `<AdminSwitch checked={enabled} onCheckedChange={setEnabled} label="启用" />` |
| `AdminPanel` | `label`, `sublabel`, `icon`, `right`, `variant`, `children` | 容器静态，子控件独立聚焦。 | 管理模块分组。 | `<AdminPanel label="配置">字段</AdminPanel>` |
| `AdminToolbar` | `children`, `className` | 容器静态，按钮按 DOM 顺序 Tab。 | 多个编辑动作。 | `<AdminToolbar><AdminButton>保存</AdminButton></AdminToolbar>` |
| `AdminListButton` | `titleText`, `meta`, `detail`, `badge`, `active`, `variant` | 原生按钮 Tab/Enter/Space。 | 管理索引行。 | `<AdminListButton titleText="条目" active onClick={open} />` |
| `AdminStatStrip` | `items: {label,value,tone}[]` | 静态。 | 管理概览统计。 | `<AdminStatStrip items={[{label:"文章",value:1}]} />` |

`Tabs` 的行为按 [WAI Tabs 模式](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/)实现；`Modal` 的焦点约束与返回参考 [WAI Modal Dialog 模式](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)。手动验收时分别用键盘和触屏核对，避免只依据 DOM 属性判断可用性。


## 数据与学习组件（2026-11-28）

组件库分两层，均使用现有 `--yc-*` tokens，无新增运行依赖：

- `src/components/ui/data/` 是业务无关层，接受数组、标量、受控状态与回调，不访问数据库、URL 或 HTTP。可从 `src/components/ui` 导入。
- `src/components/ui/study/` 是学习领域组件，复用已有 `calculations.ts` 和命令契约，接受 `StudyComponentProps`，不维护另一份核心业务状态。可直接从该目录导入，或用 `StudyComponents` 命名空间；不要将这些领域适配器当作任意业务的数据模型。
- `componentContracts.ts` 注册了全部 26 个学习页面接入项。`Record` 要求所有接入项齐全；`StudyApp` 只适配页面选择、过滤和存储回调。
- `/ui-kit/` 新增“学习与数据组件”区域；示例清楚标为内存演示。真实业务验收用 `/study/` 和隔离 IndexedDB 数据，演示数据不进入用户档案。

### 通用 API 与扩展方向

| 组件 | 可复用接口 | 交互与边界 |
| --- | --- | --- |
| `ChartContainer` | label/description/loading/error/empty/emptyText/actions/children | 错误、加载、空态独立；可替换操作区 |
| `ProgressMeter` / `StatisticsCard` | label/value/detail，卡片可选 onSelect | null 保留未知状态，不伪造 0%；卡片动作仅在有回调时出现 |
| `SegmentedProgressBar` | items: id/label/weight/value/description，onSelect/disabled/denseThreshold | 权重决定宽度，无间距失真；默认超过40段展开可键盘访问明细 |
| `BarChart` | items: id/label/value/description/parts，unit/onSelect | 任意单位与分组；parts 支持堆叠，文本列出每个来源；零值保留 |
| `TrendChart` | items: id/label/x/values/annotation，series，min/max/formatValue | 多序列、时间坐标、缺失值断线、变更标记、数值替代；不推算业务比率 |
| `CalendarHeatmap` | date/value/description，unit/onSelect | 每列一周，周一开始；方向键、Home/End、Enter；调用方补齐零活动日期 |
| `KnowledgeTree` | items: id/parentId/branch/order/label/description；expandedIds/onExpandedChange，matches，selectedId/onSelect，onMove/renderActions | 任意层级、迭代展开、96px行高窗口化（最多14行）、按稳定ID移动；组件不决定存储方式 |
| `ChapterItem` / `KnowledgePointItem` | label/description/onSelect/disabled/trailing，章节另有 expanded/onToggle | 可单独用于章节列表；无业务实体依赖 |
| `PageProgressEditor` | value/total/onCommit/step/disabled/resetDescription | 草稿与已保存值分离；上下界、完成、加减、重置确认；失败保留输入 |
| `MasterySelector` / `MasteryIndicator` | value/labels，selector 的 onChange 返回 Promise | 等级文字可配置，原生键盘选择，失败不假装成功 |
| `OptionSelector` / `StudyRoundSelector` / `SubjectSelector` | value/options(id,label,disabled)/onChange/placeholder/disabled | 受控ID，不写URL；归档状态由调用方标签表达 |
| `NumberInput` / `DatePicker` / `DateRangePicker` | value/onChange 与原生 min/max/step/required/aria 属性 | 保留编辑中的字符串；由业务层校验最终数值；不引入额外日期引擎 |
| `StudyDurationInput` | NumberInput 属性及 label | 默认分钟、0–1440，可覆盖边界与文案 |
| `EntityEditor` | fields(name,label,type,value,options,min,max,step,hint,required,disabled)，onSave，actions，submitLabel | 通用实体表单；以稳定 React key 切换实体；异步失败保持草稿；不内嵌业务命令 |
| `OutlineImporter` | parents/onImport({parentId,text,format})/disabled | 文本或JSON输入，校验与原子导入交给回调 |
| `SubjectWeightEditor` / `GoalDateEditor` | value/label/disabled/onSave | 权重拒绝无限/负数；目标日期空值可用于删除目标 |
| `ConfirmAction` / `RestoreConfirmDialog` / `DataResetDialog` | label/description/onConfirm/disabled/confirmationText/triggerLabel | 复用 Modal 焦点约束，提交中锁定关闭；重置要求文本二次确认 |
| `PersistenceManager` | status/onRequest/disabled | 不访问浏览器API，由宿主回调实现；拒绝不阻塞日常使用 |
| `ExamCountdown` / `DeadlineIndicator` / `DailyPageSuggestion` | 调用方计算的日期差、状态或建议量 | 无业务重算；过期/未知/待配置分别显示 |
| `Tooltip` / `Popover` / `Drawer` | Tooltip: content/children；Popover: label/open/onOpenChange；Drawer: ModalProps | Tooltip仅文字内容、聚焦与Escape；Popover复用模态详情面板，明确不是自由定位浮层；Drawer为右侧全高详情面板，复用遮罩、焦点返回与移动端滚动 |

输入的数据值应为有限数，权重/数量非负，进度在0–1范围内；`null` 表示没有有效进度。图表不修改传入对象。新增领域应在外部适配为这些 DTO，而不是让图表读取学习数据。所有异步命令回调必须在实际事务完成后 resolve，失败 reject；组件的提交锁不能替代存储层并发保护。

树用父级传入的受控展开集合；学习适配器将集合保存在按科目区分的 localStorage 中。该偏好存储失败不影响业务数据。层级拖拽和键盘同级移动通过 `moveNode` 单命令事务提交，禁止跨科目、移入自身/后代；键盘换层也可使用节点编辑中的所属章节选择框。

### 学习领域组件

`OverallProgress`、`SubjectCard`/`SubjectCardGrid`、`KnowledgeTree`、`SegmentedProgressBar`、`PageProgressEditor`、`MasterySelector`、`QuickStudyRecorder`、`LocalDataStatus`、`UpcomingGoals`、`StudyHistoryList`、`ProgressTrendChart`、`StudyStatusChart`、`MasteryDistributionChart`、`StudyHeatmap`、`StudyVolumeChart`、`StudyDurationChart`、`SubjectDistributionChart`、`RoundComparisonChart`、`KnowledgeNodeEditor`、`OutlineImporter`、`SubjectEditor`、`StudyRoundManager`、`RoundScopeEditor`、`GoalList`、`StudyLogEditor`、`ChartFilter`、`BackupManager` 统一位于 `ui/study`。

领域接口增加了 pointId、grain、query/status/mastery/date筛选、onSelectSubject/onSelectLog、onActivityFilterChange/onGrainChange，以及独立 storage 回调组（导出、导入入口、恢复、重试、重置、放弃草稿、持久化申请）。原有 dispatch 仍是唯一业务命令入口。通用层不要求这些字段。

实际限制：趋势使用 SVG，无图表实例或外部监听需销毁；数据特别长时明细区域滚动。树窗口化降低 DOM 数，但编辑下拉框仍保留完整节点列表；多年历史全量快照及单文档存储不代表已通过长期大规模性能验收。当前未实现 P2 的图表导图、离线PWA或自定义首页。


### 弹窗与科目传输更新

`Modal` 通过 React Portal 挂载至 body，支持实色主题背景、固定头部关闭按钮、受视口高度约束的滚动内容区、Esc 和遮罩关闭。`Drawer` 复用该居中弹窗，不再对内部 Panel 使用 fixed 定位；嵌套弹窗共享计数式滚动锁。保留 size、footer、right、bodyClassName 等扩展入口。

Study 适配层新增 `SubjectTransfer`，可嵌入数据设置或其他管理页面，使用统一的 `StudySlotProps` 与 `importSubject` 命令。单科目归档、完整备份择科导入及人工编写的模板共用校验；导入追加独立副本并重建关联 ID。


### FilePicker 文件选择

`FilePicker` 从 `components/ui` 导出。统一使用主题色按钮、上传图标、圆角边框、文件名自动换行和键盘焦点样式，适配浅色、深色及窄屏。保留原生文件选择对话框与键盘操作。

继承 input 的 `accept`、`multiple`、`disabled`、`required`、`capture`、`id`、ARIA 属性和 `onChange`；额外支持 `buttonLabel`、`emptyLabel`、`busy`。组件只负责选择与展示，文件大小、内容校验和导入逻辑由业务处理。业务清空原生 input 以允许重选同一文件时，已选文件名仍保留；如需清空显示，可更换组件 `key`。可配合 `FormField` 提供标签、提示与错误说明。UI Kit 数据交互区提供多文件和禁用示例，学习管理两处 JSON 导入均已复用。


文件上传入口统一规范：所有原生 `input[type=file]` 仅允许出现在 `FilePicker` 内部；业务只能通过 `size="sm" | "md" | "lg"` 调整组件尺寸，不覆盖按钮、边框、颜色或图标。浅色与深色皮肤由组件统一管理。学习管理的科目导入、完整备份恢复，以及管理台的 Markdown 多文件上传、JSON 数据包导入均已接入。


### 通用表单外观

`AdminTextInput`、`AdminSelect`、`AdminTextarea` 共用 `form-controls.css`。统一 42px 默认高度、9px 圆角、主题底色、悬停、焦点、禁用与错误边框。日期与时间输入保留浏览器原生选择器及键盘编辑能力，通过 `color-scheme` 适配深浅模式；下拉框使用统一箭头，选项沿用主题背景。原生弹出的日期面板仍由浏览器绘制。


### 自定义日期和下拉面板

`DateControl` 与 `SelectControl` 已替换通用表单中的原生弹出界面，`AdminTextInput type="date"` 和 `AdminSelect` 自动接入。旧版说明中的原生日历面板已不再适用。触发器、选项、选中标记、日期网格及浮层均使用网站深浅主题。

保留原有 `value/defaultValue`、`name`、`required`、`disabled`、`onChange` 和表单提交接口。日期支持 `min/max`、今天、清空、方向键移动日期、Home/End、PageUp/PageDown 切月及 Shift+PageUp/PageDown 切年。下拉支持方向键、Home/End、Enter/空格、禁用选项及多选。Esc 关闭并归还焦点，点击外部关闭；浮层根据视口空间上下翻转，在管理弹窗内也可使用。UI Kit 包含受控日期与下拉的交互示例。

### 独立数据操作视图

`SubjectTransfer` 仅负责新增导入；`StudyExport` 仅负责完整/单科目导出；`StudyRestore` 负责完整备份校验、预览及输入确认；`StudyReset` 负责重置确认。均从 `ui/study` 导出，并使用 `StudySlotProps`。`BackupManager` 只提供导航入口，通过 `storage.onImport/onOpenExport/onOpenRestore/onOpenReset` 切换同级弹窗，不嵌套操作窗口。

导入选择文件后显示处理中、校验失败或内容预览，确认按钮在未通过校验时禁用。错误后可重新选择同一文件；UTF-8 BOM 被移除后解析。单科目导入始终新增副本并保留原数据及轮次。完整恢复必须输入“覆盖恢复”，导出完成提示仅表示下载已发起。

回归：`node scripts/verify-study-transfer.mjs` 使用临时浏览器配置，覆盖错误重试、BOM、追加导入后的刷新、导出内容、恢复确认、弹窗隔离和首页入口。

### 更新已有科目

`SubjectUpdater` 是独立的科目更新视图，使用 `storage.onOpenUpdate/onClose` 导航。入口位于数据管理、系统设置及科目详情。`parseOutlineUpdate` 支持原始章节数组、科目模板、`{format:"yokiCloud-study-outline-update",version:1,outline:[...]}`。节点字段为 `name`（必填）、`children`（有此字段即章节）、`pages`（知识点正整数页数，可缺省待配置）、`note`（可选文本）。

提交命令为 `updateOutline`，value 包括 `subjectId`、`parentId`（null 表示根目录）、`mode`（append/merge）和 `outline`。目标由用户明确选择，不采用文件内的数据库 ID。追加允许同名并预警；合并只匹配同父级同名同类型节点，同名知识点保留并跳过，多匹配/类型冲突拒绝提交。预览和提交共用 `prepareOutlineUpdate`，提交重新检查最新数据，以事务一次保存；失败不产生部分更新。没有新增项时禁用确认。

保留原有节点、学习进度、日志和轮次；新增知识点从零开始并沿用现有范围规则，分母变化可能使总进度下降。成功后可定位新增内容。单次限制 100 MB、20000 节点、100 层。

数据设置现在打开数据管理窗口；持久化操作显示处理中、成功、未授权或不支持原因，不假设浏览器一定弹出授权窗口。

本地数据状态板块始终展示，不再折叠。持久化授权与保存、备份状态使用同组标签；板块唯一操作为“数据设置”。具体数据操作和持久化申请统一进入管理弹窗，操作弹窗可返回数据设置；保存失败时的重试入口也位于管理弹窗。

科目管理使用圆角折叠卡片，标题显示名称和权重。EntityEditor 增加可选 resetOnSuccess、successMessage、submitTone；仅成功保存后重建输入字段以恢复默认值，失败保留草稿。新增科目按钮强调确认动作，同名创建显示错误，成功清空名称并恢复默认权重 1。
