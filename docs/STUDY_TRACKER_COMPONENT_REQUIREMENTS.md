# 学习管理缺失组件需求书

## 当前交付边界（2026-11-28 更新）

本文件原为上一阶段的缺失组件清单。用户本次明确要求完成组件，并统一整理到组件库、检查通用接口；原“本次不新建组件、只留空槽位”的阶段限制已被本次请求替代。

26 个页面接入项均已注册，页面不再展示空槽位。通用组件位于 `src/components/ui/data/`，学习领域组件位于 `src/components/ui/study/`，业务计算、命令和持久化继续保留在 `src/features/study/`。核心代码不新增 HTTP、后端或遥测依赖。

下方清单保留原验收要求；其中“需补充”“需要扩展”“待接入”描述的是原接口差距，不代表当前交付状态。当前接口以 `componentContracts.ts` 和组件导出的 Props 为准，具体通用化设计见 `docs/ui-kit.md` 的“数据与学习组件”。

## 通用接口与接入协议

类型以 `componentContracts.ts` 为准，禁止复制业务计算到组件内部。全体组件接收 `StudySlotProps`：

```ts
interface StudyComponentContext {
  data: Readonly<StudyData>; // 全部实体与存储元数据，仅供只读
  roundId: string;
  subjectId?: string;
  disabled: boolean;
  dispatch(command: StudyCommand): Promise<void>;
  onSelectPoint(pointId: string): void;
  onSelectSubject(subjectId: string): void;
  onFilter(filter: { status?: string; mastery?: number; date?: string }): void;
}
```

另外提供 `charts: StudyChartData`、`filter: ActivityFilter` 和 `nodes: KnowledgeNode[]`。组件无 HTTP 接口，不上传数据，不把科目/知识点/日志写入 URL。所有修改通过 `dispatch`，返回 Promise 在 IndexedDB 事务完成后才 resolve，失败 reject。组件不得自行显示成功或创建另一份核心状态。`disabled` 时停止提交；输入草稿由组件本地维护。

接入方式：组件已通过强制完整的 `Record` 注册表导入；缺少任何已列出的接入项都会产生类型错误。若组件需要额外回调，扩展强类型接口和页面适配，不能在组件中绕过存储层。

## 组件清单

| 组件 / 优先级 | 位置与功能 | 输入与返回/事件 | 验收要求 |
| --- | --- | --- | --- |
| OverallProgress / P0 | 总览总体进度，展示有效科目权重贡献 | `charts.overall: number|null`、`charts.subjects[]` | null 展示暂无；不平均百分比；数值与计算结果一致 |
| SubjectCardGrid / P0 | 总览科目卡片；SubjectCard 为其可复用子项 | 科目 id/name/weight/progress、该科目活动时长与目标状态；需补充 `onSelectSubject(id)` | 点击进入详情；页数、完成数、待配置、权重、时长、期限完整 |
| KnowledgeTree / P0，增强 P1 | 科目详情多层级树，ChapterItem、KnowledgePointItem 子组件 | `nodes`、roundId、当前进度、范围、掌握；dispatch node/reorder/scope；onSelectPoint | 稳定 ID、任意深度、展开折叠、全部展开/折叠、记忆展开、搜索筛选、拖拽与键盘移动；移动不丢记录 |
| SegmentedProgressBar / P0 | 章节与科目下真实页数分段 | `charts.segments[] = {id,name,pages,total,width,fill,mastery}`；点击 onSelectPoint | width=total/总页数，fill=pages/total；无间距比例失真，密集降级；hover/focus 信息完整 |
| PageProgressEditor / P0 | 知识点行内页数，完成切换和 +/- | 当前页数/总页数；dispatch record | 一两次操作；未配置禁止完成；上下界校验；失败保留输入；reset 有说明 |
| MasterySelector / P0 | 行内五档掌握程度，MasteryIndicator 可复用 | masteryLabels、当前等级；dispatch mastery | 不改学习进度；跨轮共享；有文字与键盘交互 |
| QuickStudyRecorder / P1 | 总览快捷记录；StudyDurationInput 可复用 | 科目、轮次、日期、分钟、知识点变更；dispatch record | 可仅时长；多知识点时长只计一次；历史日期校验；不能计时器化 |
| LocalDataStatus / P0 | 所有子页面常驻状态与展开面板 | 需要扩展 props：status/error/meta、pointCount/logCount/estimatedBytes、persistence，`onExport/onImport/onRetry/onOpenSettings/onRequestPersistence` | loading/empty/saving/saved/failed、未备份/上次导出/修改提醒；事务成功后才 saved；支持失败草稿导出；不得承诺外部文件已安全落盘 |
| UpcomingGoals / P1 | 总览近期目标、计划页时间线；DeadlineIndicator / DailyPageSuggestion | `goalStatus(data,roundId,targetId)` 返回 goal/progress/remaining/days/status/daily；需组装目标数组 | 含今天；逾期不除零；未配置不能完成；父子不重复合计；显示日期冲突 |
| StudyHistoryList / P0 | 统计页/总览/科目历史；StudyLogEditor | logs + changes + masteryHistory；dispatch correctLog；按 round/subject/date 筛选 | 操作类型可见；补录与操作时间区分；纠错修正原日期量；历史已删除节点仍可解释 |
| ProgressTrendChart / P0 | 总览、科目、统计趋势 | `charts.trend[] = {date,at,reason,ratio,subjects}`；筛选日期/单轮/科目 | 折线、tooltip、多科目对比；null 不伪造；结构调整/纠错有标记；不得以当前权重反推历史 |
| StudyStatusChart / P0 | 数量或页数分布 | `charts.status[] = {label,count,pages}`；onFilter({status}) | 未配置只参与数量；排除单独说明；点击筛选；标签数值不能只靠颜色 |
| MasteryDistributionChart / P0 | 五档掌握数量/占比 | `charts.mastery[] = {label,count}`；onFilter({mastery}) | 共享掌握含义明确；不生成虚构掌握百分比；科目过滤 |
| StudyHeatmap / P0 | 日历矩阵 | `charts.days[] = {date,pages,minutes,completed,subjectIds}`；onFilter({date}) | 无活动日期为0；页数/分钟切换；日期、科目、完成数 tooltip；键盘可选日期 |
| StudyVolumeChart / P1 | 日周月页数、完成数量柱图 | `charts.volume[]`、grain、metric；需按科目再调用 volume 实现堆叠 | 周以周一开始；不能重复计量或完成；真空态 |
| StudyDurationChart / P1 | 日周月学习时长柱图 | `charts.volume[].minutes` | 分钟单位明确；日志关联多节点不能倍增 |
| SubjectDistributionChart / P1 | 科目页数/分钟分布 | `charts.subjectActivity[] = {id,name,pages,minutes}` | 筛选范围一致，零值与空态明确 |
| RoundComparisonChart / P1 | 多轮、各科目独立进度 | `charts.rounds[] = {id,name,subjects:[{id,name,progress}]}` | 不计算跨轮平均；显示各轮有效范围/总页数 |

## 应进一步组件化的页面职责

以下为原阶段提出的进一步组件化清单。本次已在通用层与学习领域层实现并接入相应职责，复用现有控件与命令接口：

| 组件 | 接口/返回 | 位置与要求 |
| --- | --- | --- |
| StudyRoundSelector / SubjectSelector | value/options/onChange(id) | 全局选择区；不要把 id 写入 URL；轮次归档标识 |
| KnowledgeNodeEditor / SubjectEditor / SubjectWeightEditor | EditNode / subject 命令；返回 Promise<void> | 当前管理表单；页码范围、稳定ID、有限非负权重；页数缩减明确提示 |
| OutlineImporter | subjectId,parentId,text,format → outline 命令 | 批量管理；支持缩进与JSON；错误整批拒绝 |
| StudyRoundManager / RoundScopeEditor | round/deleteRound/scope 命令 | 设置及详情；范围继承、归档保留、删除确认 |
| GoalDateEditor / GoalList | goal 命令与 goalStatus 返回 | 计划页；排序/筛选/父子日期冲突 |
| BackupManager / RestoreConfirmDialog / DataResetDialog | exportData/restore/reset Promise；parseBackup 返回 Backup | 数据管理；先校验后确认、覆盖事务、失败保护、二次重置确认 |
| PersistenceManager | navigator.storage.persisted/persist → Promise<boolean> | 数据管理；拒绝或不支持可正常使用，不替代备份 |
| ExamCountdown / StatisticsCard | 日期差/ActivitySummary | 总览；只显示真实数值、过期状态 |
| ChartContainer / ChartFilter | loading/error/empty + children；ActivityFilter | 统计槽位；筛选不适用时禁用，不暗示跨轮总体进度 |
| NumberInput / DatePicker / DateRangePicker | value/onChange/invalid/min/max | 现有 AdminTextInput 原生 type 作为基础输入，现已封装通用数值与日期输入接口 |
| Tooltip / Popover / Drawer | trigger/content/open/onOpenChange | 现已补充通用实现；具备焦点、Escape、移动端与屏幕阅读器行为 |

## 视觉、性能与质量约束

- 使用现有 `--yc-*` tokens、字体、间距和阴影；深浅双主题；不复制一套独立主题。
- 表单有标签，图表有数值文本替代；不以颜色作为唯一状态；键盘和320px可操作。
- 无随机、示例或固定统计；空数据真实展示；不得引入后端或外部遥测。
- 数千节点树按需展开/虚拟化，数据变更不无条件重建全部图表；卸载释放监听和实例。
- 最终验收必须用本项目真实数据连接测试，不能仅在 UI kit 示例页验证。

## 当前验收状态

组件已实现并接入真实学习页面。通用层新增受控选择、异步提交锁、失败保留草稿、可访问图表明细、稳定 ID、可配置单位/序列/轴范围/密集阈值、窗口化树和完整弹层焦点行为。学习层只组装现有计算结果、调用命令和存储回调。

验证证据与外部限制统一记录在 `STUDY_TRACKER_DELIVERY.md`；组件演示页不能替代真实 IndexedDB 页面验收。
