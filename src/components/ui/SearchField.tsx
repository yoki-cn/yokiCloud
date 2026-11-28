import { ArrowRight, Search, X } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";

export type SearchFieldProps = {
  id: string;
  label: string;
  placeholder: string;
  value?: string;
  onChange?: (value: string) => void;
  onClear?: () => void;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  resultCount?: number;
  submitLabel?: string;
};

/** The parent owns the query and URL; this component owns only input presentation. */
export function SearchField({ id, label, placeholder, value, onChange, onClear, loading, error, onRetry, resultCount, submitLabel }: SearchFieldProps) {
  const controlled = value !== undefined;
  const [localValue, setLocalValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const currentValue = controlled ? value : localValue;
  function clear() {
    if (onClear) onClear();
    else if (controlled) onChange?.("");
    else setLocalValue("");
    requestAnimationFrame(() => inputRef.current?.focus());
  }
  return <div className="algorithm-search-control">
    <label className="algorithm-search-label" htmlFor={id}>{label}</label>
    <div className="algorithm-search-wrap">
      <Search className="algorithm-search-icon" aria-hidden="true" />
      <input ref={inputRef} id={id} name="q" className="algorithm-search" type="search" value={currentValue}
        onChange={(event: ChangeEvent<HTMLInputElement>) => { if (!controlled) setLocalValue(event.target.value); onChange?.(event.target.value); }}
        placeholder={placeholder} aria-busy={loading || undefined} aria-invalid={error || undefined}
        aria-describedby={loading || error || resultCount !== undefined ? `${id}-status` : undefined} />
      {currentValue ? <button type="button" className="algorithm-search-clear" onClick={clear} aria-label="清除搜索"><X className="h-4 w-4" /></button> : null}
    </div>
    {(loading || error || resultCount !== undefined) ? <div id={`${id}-status`} className="mt-2 text-xs text-[var(--yc-muted)]" role="status" aria-live="polite">
      {error ? <>搜索索引加载失败。{onRetry ? <button type="button" className="underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--yc-focus)]" onClick={onRetry}>重试加载</button> : null}</> : loading ? "正在加载全文搜索索引…" : `${resultCount} 篇匹配`}
    </div> : null}
    {submitLabel ? <button type="submit" className="algorithm-search-submit mt-2">{submitLabel} <ArrowRight className="h-4 w-4" aria-hidden="true" /></button> : null}
  </div>;
}
