import { useEffect, useRef, type ReactNode } from "react";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock";
import { createPortal } from "react-dom";
import "./modal.css";
import Panel from "./Panel";
import { cx } from "./cx";

export type ModalProps = { open: boolean; label: string; sublabel?: string; right?: ReactNode; children: ReactNode; footer?: ReactNode; onClose: () => void; size?: "md" | "lg" | "xl"; className?: string; bodyClassName?: string };

export function Modal({ open, label, sublabel, right, children, footer, onClose, size = "lg", className, bodyClassName }: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useBodyScrollLock(open);
  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = requestAnimationFrame(() => {
      const first = dialogRef.current?.querySelector<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]');
      (first ?? dialogRef.current)?.focus({ preventScroll: true });
    });
    function onKeyDown(event: KeyboardEvent) {
      const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      if (dialogs[dialogs.length - 1] !== dialogRef.current) return;
      if (event.key === "Escape") { event.preventDefault(); onCloseRef.current(); return; }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')).filter((node) => node.getClientRects().length > 0);
      if (!focusable.length) { event.preventDefault(); dialogRef.current.focus(); return; }
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => { cancelAnimationFrame(frame); document.removeEventListener("keydown", onKeyDown); previousFocus?.focus({ preventScroll: true }); };
  }, [open]);
  if (!open || typeof document === "undefined") return null;
  return createPortal(<div className="yc-modal-layer">
    <div className="absolute inset-0 bg-black/70" aria-hidden="true" onClick={onClose} />
    <div className="absolute inset-0 overflow-y-auto" onClick={onClose}>
      <div className="yc-modal-position">
        <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} onClick={(event) => event.stopPropagation()}
          className={cx("yc-modal-dialog w-full outline-none", { md: "max-w-2xl", lg: "max-w-4xl", xl: "max-w-6xl" }[size])}>
          <Panel label={label} sublabel={sublabel} right={<div className="yc-modal-actions">{right}<button type="button" className="yc-modal-close" aria-label="关闭弹窗" onClick={onClose}><span aria-hidden="true">×</span></button></div>} elevation="modal" className={cx("yc-modal-panel w-full", className)}>
            <div className={cx("grid min-w-0 gap-4", bodyClassName)}>{children}{footer ? <div className="border-t border-[var(--yc-line)] pt-4">{footer}</div> : null}</div>
          </Panel>
        </div>
      </div>
    </div>
  </div>, document.body);
}
