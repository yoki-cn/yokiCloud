import { useState, type InputHTMLAttributes } from "react";
import { Upload } from "lucide-react";
import { cx } from "./cx";
import "./file-picker.css";

export type FilePickerProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "defaultValue" | "children" | "size"> & {
  buttonLabel?: string;
  emptyLabel?: string;
  busy?: boolean;
  size?: "sm" | "md" | "lg";
};

/** Native file selection and keyboard behavior with theme-aware presentation.
 * Selected names remain visible even when a consumer resets the native input
 * to allow retrying the same file. Remount with a new key to reset presentation.
 */
export function FilePicker({ buttonLabel = "选择文件", emptyLabel = "尚未选择文件", busy = false,
  size = "md", disabled, multiple, className, onChange, ...props }: FilePickerProps) {
  const [names, setNames] = useState<string[]>([]);
  const unavailable = disabled || busy;
  const selection = names.length ? names.join("、") : emptyLabel;
  return <span className={cx("yc-file-picker", `yc-file-picker-${size}`, unavailable && "yc-file-picker-disabled", className)} aria-busy={busy || undefined}>
    <input {...props} type="file" multiple={multiple} disabled={unavailable} onChange={event => {
      setNames(Array.from(event.currentTarget.files ?? [], file => file.name));
      onChange?.(event);
    }} />
    <span className="yc-file-picker-button" aria-hidden="true"><Upload size={16} />{busy ? "处理中…" : buttonLabel}</span>
    <span className="yc-file-picker-name" title={selection} aria-live="polite">{selection}</span>
  </span>;
}
