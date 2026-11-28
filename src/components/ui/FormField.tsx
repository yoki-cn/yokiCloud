import { cloneElement, isValidElement, useId, type ReactNode } from "react";
import { cx } from "./cx";

type FieldChildProps = { id?: string; required?: boolean; "aria-describedby"?: string; "aria-labelledby"?: string; "aria-invalid"?: boolean };
export type FormFieldProps = { label: string; hint?: string; error?: string; required?: boolean; children: ReactNode; className?: string };

export function FormField({ label, hint, error, required, children, className }: FormFieldProps) {
  const autoId = useId();
  const control = isValidElement<FieldChildProps>(children) ? cloneElement(children, {
    id: children.props.id ?? autoId,
    required: children.props.required ?? required,
    "aria-labelledby": children.props["aria-labelledby"] ?? `${autoId}-label`,
    "aria-invalid": Boolean(error) || undefined,
    "aria-describedby": [children.props["aria-describedby"], hint ? `${autoId}-hint` : null, error ? `${autoId}-error` : null].filter(Boolean).join(" ") || undefined,
  }) : children;
  return <label htmlFor={isValidElement<FieldChildProps>(children) ? children.props.id ?? autoId : undefined} className={cx("grid gap-2", className)}>
    <span id={`${autoId}-label`} className="yc-hud-text text-[11px] text-[var(--yc-muted)]">{label}{required ? <span aria-hidden="true"> *</span> : null}</span>
    {control}
    {hint ? <span id={`${autoId}-hint`} className="text-xs leading-relaxed text-[var(--yc-muted)]">{hint}</span> : null}
    {error ? <span id={`${autoId}-error`} className="text-xs leading-relaxed text-[var(--yc-danger)]">{error}</span> : null}
  </label>;
}
