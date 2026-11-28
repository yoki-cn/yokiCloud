import type { ReactNode } from "react";

import { cx } from "./cx";

export type SegmentOption<T extends string = string> = {
  value: T;
  label: ReactNode;
  meta?: ReactNode;
};

export type SegmentedControlProps<T extends string = string> = {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
  className?: string;
  variant?: "chips" | "route";
};

export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  label,
  className = "",
  variant = "chips",
}: SegmentedControlProps<T>) {
  const route = variant === "route";
  return (
    <div className={cx("min-w-0", className)}>
      {label ? <div className="yc-hud-text mb-2 text-[11px] text-[var(--yc-muted)]">{label}</div> : null}
      <div className={route ? "yc-route-list" : "flex flex-wrap gap-2"} role="group" aria-label={label}>
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onChange(option.value)}
              aria-pressed={active}
              className={cx(
                "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--yc-focus)]",
                route
                  ? cx("yc-route-option", active && "is-active")
                  : cx(
                    "yc-hud-text inline-flex min-h-9 items-center gap-2 rounded-[var(--yc-radius-sm)] border px-3 py-1.5 text-[10px] transition",
                    active
                      ? "border-[color-mix(in_srgb,var(--yc-cyan)_46%,transparent)] bg-[var(--yc-cyan-soft)] text-[var(--yc-cyan)]"
                      : "border-[var(--yc-line)] bg-[var(--yc-surface-inner)] text-[var(--yc-muted)] hover:border-[var(--yc-line-strong)] hover:text-[var(--yc-text)]"
                  )
              )}
            >
              {route ? (
                <svg className="yc-route-node" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                  <polygon points="10,2 18,10 10,18 2,10" />
                </svg>
              ) : active ? <span aria-hidden="true" className="h-3 w-[3px] shrink-0 bg-[var(--yc-cyan)]" /> : null}
              <span>{option.label}</span>
              {option.meta ? <span className={route ? "yc-route-meta" : "opacity-55"}>{option.meta}</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
