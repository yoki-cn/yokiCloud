import { AdminTextInput, AdminSelect } from "../AdminControls";
import { FilePicker } from "../FilePicker";
import { FormField } from "../FormField";
import { useState } from "react";
import {
  BarChart,
  CalendarHeatmap,
  ProgressMeter,
  SegmentedProgressBar,
  TrendChart,
} from "./DataViews";
import {
  KnowledgeTree,
  MasterySelector,
  PageProgressEditor,
} from "./DataControls";
import { Popover, Tooltip } from "./WorkflowViews";
export function DataLibraryDemo() {
  const [demoDate, setDemoDate] = useState(""), [demoChoice, setDemoChoice] = useState("one");
  const [value, setValue] = useState(3),
    [mastery, setMastery] = useState(0),
    [expanded, setExpanded] = useState(new Set(["chapter"])),
    [selected, setSelected] = useState(""),
    [open, setOpen] = useState(false);
  return (
    <section className="yc-data-view" aria-label="数据组件交互样例">
      <h2>数据、目录与记录组件</h2>
      <p>
        以下是明确标注的内存演示，不读取或写入学习档案。真实业务接入见学习管理页。
      </p>
      <FormField label="自定义日期面板"><AdminTextInput type="date" value={demoDate} min="2020-01-01" max="2040-12-31" onChange={e => setDemoDate(e.target.value)} /></FormField>
      <FormField label="自定义下拉面板"><AdminSelect value={demoChoice} onChange={e => setDemoChoice(e.target.value)}><option value="one">第一项</option><option value="two">第二项</option><option value="disabled" disabled>禁用项</option></AdminSelect></FormField>
      <p aria-live="polite" data-choice-demo>当前选择：{demoDate || "未选择日期"} · {demoChoice}</p>
      <FormField label="文件选择组件" hint="支持键盘选择、长文件名、多个文件及禁用状态；此演示不会上传文件。">
        <FilePicker accept=".json,.txt" multiple />
      </FormField>
      <FormField label="小尺寸文件选择"><FilePicker size="sm" /></FormField>
      <FormField label="大尺寸文件选择"><FilePicker size="lg" /></FormField>
      <FormField label="禁用状态"><FilePicker disabled emptyLabel="当前不可选择文件" /></FormField>
      <div className="yc-stat-grid">
        <ProgressMeter label="演示进度" value={value / 10} />
        <PageProgressEditor
          label="演示页数"
          value={value}
          total={10}
          onCommit={async (v) => setValue(v)}
        />
        <MasterySelector
          value={mastery}
          labels={["未评估", "陌生", "薄弱", "基本掌握", "熟练掌握"]}
          onChange={async (v) => setMastery(v)}
        />
        <SegmentedProgressBar
          label="分段样例"
          items={[
            { id: "a", label: "章节 A", weight: 10, value: value / 10 },
            { id: "b", label: "章节 B", weight: 30, value: 0.2 },
          ]}
          onSelect={setSelected}
        />
        <BarChart
          label="堆叠样例"
          unit="项"
          items={[
            {
              id: "a",
              label: "第一组",
              value: 7,
              parts: [
                { id: "one", label: "来源一", value: 3 },
                { id: "two", label: "来源二", value: 4 },
              ],
            },
          ]}
        />
        <TrendChart
          label="缺失值样例"
          series={[{ id: "v", label: "演示" }]}
          items={[
            { id: "1", label: "2026-01-01", x: 1, values: { v: 0.2 } },
            { id: "2", label: "2026-01-02", x: 2, values: { v: null } },
            {
              id: "3",
              label: "2026-01-03",
              x: 3,
              values: { v: 0.7 },
              annotation: "调整后",
            },
          ]}
        />
        <CalendarHeatmap
          label="日历样例"
          unit="项"
          items={Array.from({ length: 14 }, (_, i) => ({
            date: `2026-01-${String(i + 1).padStart(2, "0")}`,
            value: i % 4,
            description: "演示活动",
          }))}
          onSelect={setSelected}
        />
        <KnowledgeTree
          label="目录样例"
          items={[
            {
              id: "chapter",
              label: "第一章",
              parentId: null,
              branch: true,
              order: 0,
            },
            {
              id: "point",
              label: "知识点",
              parentId: "chapter",
              branch: false,
              order: 0,
            },
          ]}
          expandedIds={expanded}
          onExpandedChange={setExpanded}
          selectedId={selected}
          onSelect={setSelected}
        />
      </div>
      <p role="status">已选：{selected || "无"}</p>
      <Tooltip content="支持键盘聚焦与 Escape 关闭">组件提示说明</Tooltip>
      <Popover label="查看交互说明" open={open} onOpenChange={setOpen}>
        <p>弹层复用焦点约束、Escape 和焦点返回能力。</p>
      </Popover>
    </section>
  );
}
