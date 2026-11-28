import { DateControl, SelectControl } from "./ChoiceControls";
import "./form-controls.css";
import {
  type ButtonHTMLAttributes,
  type ComponentType,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

import Panel from "./Panel";
import { UnboundedSurface } from "./UnboundedSurface";
import { cx } from "./cx";
import { FormField, type FormFieldProps } from "./FormField";
import { Modal, type ModalProps } from "./Modal";

export type AdminTone = "neutral" | "accent" | "warm" | "danger" | "success";

const toneClasses: Record<AdminTone, string> = {
  neutral:
    "border-[var(--yc-line)] bg-[var(--yc-surface-inner)] text-[var(--yc-text)] hover:bg-[var(--yc-surface-strong)]",
  accent:
    "border-[color-mix(in_srgb,var(--yc-cyan)_42%,transparent)] bg-[var(--yc-cyan-soft)] text-[var(--yc-text)] hover:border-[var(--yc-cyan)]",
  warm:
    "border-[color-mix(in_srgb,var(--yc-amber)_42%,transparent)] bg-[var(--yc-amber-soft)] text-[var(--yc-text)] hover:border-[var(--yc-amber)]",
  danger:
    "border-red-300/35 bg-red-500/10 text-[var(--yc-text)] hover:border-red-300/70 hover:bg-red-500/15",
  success:
    "border-[color-mix(in_srgb,var(--yc-green)_42%,transparent)] bg-[color-mix(in_srgb,var(--yc-green)_12%,transparent)] text-[var(--yc-text)] hover:border-[var(--yc-green)]",
};

export type AdminPanelProps = {
  label: string;
  sublabel?: string;
  icon?: ComponentType<{ className?: string }>;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  variant?: "framed" | "unbounded";
};

export function AdminPanel({
  label,
  sublabel,
  icon,
  right,
  children,
  className,
  bodyClassName,
  variant = "framed",
}: AdminPanelProps) {
  return (
    <Panel label={label} sublabel={sublabel} icon={icon} right={right} className={className} variant={variant}>
      <div className={cx("grid min-w-0 gap-4", bodyClassName)}>{children}</div>
    </Panel>
  );
}

export type AdminButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: AdminTone;
  icon?: ComponentType<{ className?: string }>;
  size?: "sm" | "md";
};

export function AdminButton({
  tone = "neutral",
  icon: Icon,
  size = "md",
  className,
  children,
  type = "button",
  ...props
}: AdminButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        "yc-hud-text inline-flex items-center justify-center gap-2 rounded-[var(--yc-radius-sm)] border text-center font-medium no-underline transition active:translate-y-px disabled:pointer-events-none disabled:opacity-45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--yc-focus)]",
        size === "sm" ? "px-2.5 py-1.5 text-[9px]" : "px-3 py-2 text-[10px]",
        toneClasses[tone],
        className
      )}
      {...props}
    >
      {Icon ? <Icon className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} aria-hidden="true" /> : null}
      {children}
    </button>
  );
}

export type AdminFieldProps = FormFieldProps;

export function AdminField(props: AdminFieldProps) { return <FormField {...props} />; }

const controlClass = "w-full";

export function AdminTextInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  if (props.type === "date") return <DateControl {...props} className={className} />;
  return <input className={cx(controlClass, "yc-form-control yc-text-input h-9 px-3 text-sm", className)} {...props} />;
}

export function AdminSelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <SelectControl {...props} />;
}

export function AdminTextarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cx(controlClass, "yc-form-control yc-textarea min-h-28 resize-y px-3 py-2 text-sm leading-relaxed", className)}
      {...props}
    />
  );
}

export type AdminListButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  active?: boolean;
  titleText: string;
  meta?: string;
  detail?: string;
  badge?: string;
  variant?: "framed" | "unbounded";
};

export function AdminListButton({
  active = false,
  titleText,
  meta,
  detail,
  badge,
  variant = "framed",
  className,
  ...props
}: AdminListButtonProps) {
  return (
    <button
      type="button"
      className={cx(
        "group w-full min-w-0 rounded-[var(--yc-radius-md)] border p-3 text-left transition active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--yc-focus)]",
        variant === "unbounded"
          ? active
            ? "border-transparent bg-[var(--yc-surface-strong)] shadow-[var(--yc-shadow-unbounded)]"
            : "border-transparent bg-transparent hover:bg-[var(--yc-surface-inner)] hover:shadow-[var(--yc-shadow-unbounded)]"
          : active
            ? "border-[var(--yc-line-strong)] bg-[var(--yc-surface-strong)]"
            : "border-[var(--yc-line)] bg-[var(--yc-surface-inner)] hover:border-[var(--yc-line-strong)] hover:bg-[var(--yc-surface)]",
        className
      )}
      {...props}
    >
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {meta ? <div className="yc-hud-text break-words text-[9px] text-[var(--yc-dim)] [overflow-wrap:anywhere]">{meta}</div> : null}
          <div className="mt-1 break-words text-sm font-semibold tracking-wide text-[var(--yc-text)] [overflow-wrap:anywhere]">{titleText}</div>
        </div>
        {badge ? <span className="proj-hud-chip shrink-0">{badge}</span> : null}
      </div>
      {detail ? <p className="mt-2 break-words text-xs leading-relaxed text-[var(--yc-muted)] [overflow-wrap:anywhere]">{detail}</p> : null}
    </button>
  );
}

export function AdminToolbar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("flex flex-wrap items-center gap-2", className)}>{children}</div>;
}

export type AdminSwitchProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  checked: boolean;
  onCheckedChange?: (checked: boolean) => void;
  label: string;
  desc?: string;
};

export function AdminSwitch({
  checked,
  onCheckedChange,
  label,
  desc,
  className,
  disabled,
  onClick,
  ...props
}: AdminSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      className={cx(
        "group flex w-full items-start gap-3 rounded-[var(--yc-radius-md)] border p-3 text-left transition active:translate-y-px",
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--yc-focus)]",
        checked
          ? "border-[color-mix(in_srgb,var(--yc-green)_44%,transparent)] bg-[color-mix(in_srgb,var(--yc-green)_10%,transparent)]"
          : "border-[var(--yc-line)] bg-[var(--yc-surface-inner)] hover:border-[var(--yc-line-strong)] hover:bg-[var(--yc-surface)]",
        disabled && "pointer-events-none opacity-45",
        className
      )}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) onCheckedChange?.(!checked);
      }}
      {...props}
    >
      <span
        className={cx(
          "mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full border p-0.5 transition",
          checked
            ? "border-[color-mix(in_srgb,var(--yc-green)_58%,transparent)] bg-[color-mix(in_srgb,var(--yc-green)_18%,transparent)]"
            : "border-[var(--yc-line)] bg-[var(--yc-surface)]"
        )}
        aria-hidden="true"
      >
        <span
          className={cx(
            "h-3.5 w-3.5 rounded-full transition-transform",
            checked ? "translate-x-4 bg-[var(--yc-green)]" : "translate-x-0 bg-[var(--yc-dim)]"
          )}
        />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold tracking-wide text-[var(--yc-text)]">{label}</span>
        {desc ? <span className="mt-1 block text-xs leading-relaxed text-[var(--yc-muted)]">{desc}</span> : null}
      </span>
    </button>
  );
}

export type AdminModalProps = ModalProps;
export function AdminModal(props: AdminModalProps) { return <Modal {...props} />; }

export function AdminStatStrip({
  items,
  className,
}: {
  items: Array<{ label: string; value: string | number; tone?: AdminTone }>;
  className?: string;
}) {
  return (
    <div className={cx("grid gap-2 sm:grid-cols-2 lg:grid-cols-4", className)}>
      {items.map((item) => (
        <UnboundedSurface
          key={item.label}
          tone={item.tone ?? "neutral"}
          className="rounded-[var(--yc-radius-md)] p-3"
        >
          <div className="yc-hud-text text-[9px] opacity-75">{item.label}</div>
          <div className="mt-1 text-xl font-semibold tracking-wide">{item.value}</div>
        </UnboundedSurface>
      ))}
    </div>
  );
}
