import { useId, useState, type ReactNode } from "react";
import { Modal, type ModalProps } from "../Modal";
import { ArkButton } from "../ArkButton";
import {
  NumberInput,
  type NumberInputProps,
  OptionSelector,
} from "./DataControls";
import { StatisticsCard } from "./DataViews";
import { FormField } from "../FormField";

export function StudyDurationInput({
  label = "学习时长（分钟）",
  ...props
}: NumberInputProps & { label?: string }) {
  return (
    <FormField label={label}>
      <NumberInput min={0} max={1440} step={1} {...props} />
    </FormField>
  );
}
export function DeadlineIndicator({
  date,
  daysRemaining,
  status,
}: {
  date?: string;
  daysRemaining: number | null;
  status: string;
}) {
  return (
    <span>
      {date ?? "未设置期限"} · {status}
      {daysRemaining === null
        ? ""
        : daysRemaining >= 0
          ? ` · 剩余 ${daysRemaining} 天`
          : ` · 逾期 ${Math.abs(daysRemaining)} 天`}
    </span>
  );
}
export function DailyPageSuggestion({
  value,
  unconfigured = 0,
}: {
  value: number | null;
  unconfigured?: number;
}) {
  return (
    <span>
      {value === null ? "暂无每日建议" : `每天建议 ${value} 页`}
      {unconfigured > 0 ? ` · 另有 ${unconfigured} 个待配置知识点` : ""}
    </span>
  );
}
export function ExamCountdown({
  date,
  daysRemaining,
}: {
  date: string;
  daysRemaining: number | null;
}) {
  return (
    <StatisticsCard
      label="考试倒计时"
      value={
        daysRemaining === null
          ? "未设置"
          : daysRemaining < 0
            ? "已到期"
            : daysRemaining === 0
              ? "今天"
              : `${daysRemaining} 天`
      }
      detail={date || "在系统设置填写考试日期"}
    />
  );
}
export function StudyRoundSelector(
  props: React.ComponentProps<typeof OptionSelector>,
) {
  return <OptionSelector {...props} />;
}
export function SubjectSelector(
  props: React.ComponentProps<typeof OptionSelector>,
) {
  return <OptionSelector {...props} />;
}
export interface TooltipProps {
  content: ReactNode;
  children: ReactNode;
}
/** Descriptive, noninteractive content only. Actions belong in Popover. */
export function Tooltip({ content, children }: TooltipProps) {
  const id = useId(),
    [open, setOpen] = useState(false);
  return (
    <span
      className="yc-tooltip-anchor"
      tabIndex={0}
      aria-describedby={open ? id : undefined}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          setOpen(false);
        }
      }}
    >
      {children}
      {open && (
        <span className="yc-tooltip" role="tooltip" id={id}>
          {content}
        </span>
      )}
    </span>
  );
}
export function Drawer({ children, ...props }: ModalProps) {
  return (
    <Modal
      {...props}
      className={props.className}
    >
      <div className="yc-data-view">{children}</div>
    </Modal>
  );
}
/** Uses the existing modal focus trap; mobile and desktop share a focus-safe detail surface. */
export function Popover({
  label,
  children,
  open,
  onOpenChange,
}: {
  label: string;
  children: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <>
      <ArkButton
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => onOpenChange(true)}
      >
        {label}
      </ArkButton>
      <Modal
        label={label}
        open={open}
        onClose={() => onOpenChange(false)}
        size="md"
      >
        <div className="study-body">{children}</div>
      </Modal>
    </>
  );
}
