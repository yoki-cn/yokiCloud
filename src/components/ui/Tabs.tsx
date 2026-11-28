import { useId, useRef, useState, type ReactNode, type KeyboardEvent } from "react";

export type TabItem = { value: string; label: string; panel: ReactNode };
export type TabsProps = { items: TabItem[]; label: string; defaultValue?: string };

/** Content panels only. Use SegmentedControl for list filters. */
export function Tabs({ items, label, defaultValue }: TabsProps) {
  const baseId = useId();
  const [active, setActive] = useState(defaultValue ?? items[0]?.value);
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const current = items.find((item) => item.value === active) ?? items[0];
  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % items.length;
    else if (event.key === "ArrowLeft") next = (index + items.length - 1) % items.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    else return;
    event.preventDefault();
    setActive(items[next].value);
    refs.current[next]?.focus();
  }
  if (!current) return null;
  return <div>
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-2">
      {items.map((item, index) => <button key={item.value} ref={(node) => { refs.current[index] = node; }} type="button" role="tab"
        id={`${baseId}-tab-${index}`} aria-selected={item.value === current.value} aria-controls={`${baseId}-panel-${index}`}
        tabIndex={item.value === current.value ? 0 : -1} onClick={() => setActive(item.value)} onKeyDown={(event) => onKeyDown(event, index)}
        className={`algorithm-filter ${item.value === current.value ? "is-active" : ""}`}>{item.label}</button>)}
    </div>
    {items.map((item, index) => <div key={item.value} role="tabpanel" id={`${baseId}-panel-${index}`} aria-labelledby={`${baseId}-tab-${index}`}
      hidden={item.value !== current.value} tabIndex={0} className="mt-4 rounded-[var(--yc-radius-md)] bg-[var(--yc-surface-inner)] p-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--yc-focus)]">{item.panel}</div>)}
  </div>;
}
