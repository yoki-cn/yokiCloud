import { useEffect, useId, useRef, useState, type InputHTMLAttributes, type SelectHTMLAttributes, type RefObject } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import "./choice-controls.css";

function usePopup(open: boolean, close: () => void, anchor: RefObject<HTMLDivElement>, width?: number) {
  const popup = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: 0, top: 0, width: 0, maxHeight: 360 });
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const r = anchor.current?.getBoundingClientRect(); if (!r) return;
      const w = Math.min(width ?? r.width, window.innerWidth - 24);
      const below = window.innerHeight - r.bottom - 12;
      const above = r.top - 12;
      const desired = width ? 370 : Math.min(320, popup.current?.scrollHeight ?? 320);
      const flip = below < desired && above > below;
      const height = Math.min(desired, Math.max(120, flip ? above : below));
      setPosition({ left: Math.max(12, Math.min(r.left, window.innerWidth - w - 12)), top: flip ? Math.max(12, r.top - height - 6) : r.bottom + 6, width: w, maxHeight: height });
    };
    const outside = (e: PointerEvent) => { if (!anchor.current?.contains(e.target as Node) && !popup.current?.contains(e.target as Node)) close(); };
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape" && Array.from(document.querySelectorAll(".yc-choice-popup")).at(-1) === popup.current) { e.preventDefault(); e.stopPropagation(); close(); anchor.current?.querySelector('button')?.focus(); } };
    place(); window.addEventListener("resize", place); window.addEventListener("scroll", place, true);
    document.addEventListener("pointerdown", outside); document.addEventListener("keydown", escape, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape, true); };
  }, [open, width]);
  return { popup, position, container: anchor.current?.closest('[role="dialog"]') ?? (typeof document !== "undefined" ? document.body : null) };
}

export function SelectControl({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  const anchor = useRef<HTMLDivElement>(null), native = useRef<HTMLSelectElement>(null), trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false), [label, setLabel] = useState("");
  const [items, setItems] = useState<{ value: string; label: string; disabled: boolean; selected: boolean }[]>([]);
  const popupId = useId();
  const { popup, position, container } = usePopup(open, () => setOpen(false), anchor);
  useEffect(() => { setLabel(Array.from(native.current?.selectedOptions ?? []).map(o => o.text).join("、")); });
  function show() {
    if (!native.current || native.current.matches(':disabled')) return;
    setItems(Array.from(native.current.options).map(o => ({ value: o.value, label: o.text, disabled: o.disabled || (o.parentElement instanceof HTMLOptGroupElement && o.parentElement.disabled), selected: o.selected })));
    setOpen(true);
  }
  useEffect(() => { if (open) (popup.current?.querySelector<HTMLElement>('[aria-selected="true"]:not(:disabled)') ?? popup.current?.querySelector<HTMLElement>('[role="option"]:not(:disabled)'))?.focus(); }, [open]);
  function choose(index: number) {
    const el = native.current; if (!el || el.matches(":disabled") || !el.options[index] || items[index].disabled) return;
    if (props.multiple) el.options[index].selected = !el.options[index].selected;
    else el.selectedIndex = index;
    el.dispatchEvent(new Event("change", { bubbles: true }));
    setLabel(Array.from(el.selectedOptions).map(o => o.text).join("、"));
    if (props.multiple) setItems(old => old.map((o,i) => ({ ...o, selected: el.options[i].selected })));
    else { setOpen(false); trigger.current?.focus(); }
  }
  return <div ref={anchor} className="yc-choice-anchor">
    <select {...props} id={props.id ? `${props.id}-native` : undefined} ref={native} className="yc-choice-native" tabIndex={-1} aria-hidden="true" onInvalid={e => { e.preventDefault(); trigger.current?.focus(); show(); }} onChange={e => { setLabel(Array.from(e.currentTarget.selectedOptions).map(o => o.text).join("、")); props.onChange?.(e); }}>{children}</select>
    <button ref={trigger} id={props.id} type="button" className={`yc-choice-trigger ${className ?? ""}`} disabled={props.disabled} aria-label={props["aria-label"]} aria-labelledby={props["aria-labelledby"]} aria-describedby={props["aria-describedby"]} aria-invalid={props["aria-invalid"]} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? popupId : undefined} onClick={() => open ? setOpen(false) : show()} onKeyDown={e => { if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) { e.preventDefault(); show(); } }}><span>{label || "请选择"}</span><ChevronDown size={16} aria-hidden="true" /></button>
    {open && container && createPortal(<div ref={popup} id={popupId} className="yc-choice-popup yc-option-list" style={position} role="listbox" aria-label={props["aria-label"] ?? "选择选项"} aria-multiselectable={props.multiple || undefined} onKeyDown={e => {
      const buttons = Array.from(popup.current?.querySelectorAll<HTMLButtonElement>('[role="option"]:not(:disabled)') ?? []);
      const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
      if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) { e.preventDefault(); const next = e.key === "Home" ? 0 : e.key === "End" ? buttons.length - 1 : (current + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length; buttons[next]?.focus(); }
      else if (e.key === "Tab") { setOpen(false); trigger.current?.focus(); }
      else if (e.key.length === 1 && e.key !== " ") buttons.find((b,i) => i > current && b.textContent?.toLowerCase().startsWith(e.key.toLowerCase()))?.focus();
    }}>{items.length ? items.map((o,i) => <button key={i} type="button" role="option" aria-selected={o.selected} disabled={o.disabled} tabIndex={-1} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(i); } }} onClick={() => choose(i)}><span>{o.label || "未选择"}</span>{o.selected && <Check size={16} aria-hidden="true" />}</button>) : <p>暂无选项</p>}</div>, container)}
  </div>;
}

const iso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
const fromISO = (value: string) => new Date(`${value}T12:00:00`);
export function DateControl({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  const anchor = useRef<HTMLDivElement>(null), native = useRef<HTMLInputElement>(null), trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false), [value, setValue] = useState(String(props.value ?? props.defaultValue ?? ""));
  const [cursor, setCursor] = useState(value ? fromISO(value) : new Date());
  const { popup, position, container } = usePopup(open, () => setOpen(false), anchor, 320);
  const popupId = useId();
  useEffect(() => { if (native.current) setValue(native.current.value); });
  useEffect(() => { if (open) popup.current?.querySelector<HTMLButtonElement>('[data-cursor="true"]')?.focus(); }, [open, cursor]);
  const month = new Date(cursor.getFullYear(), cursor.getMonth(), 1, 12);
  const offset = (month.getDay()+6)%7;
  const allowed = (day: string) => (!props.min || day >= String(props.min)) && (!props.max || day <= String(props.max));
  function choose(day: string) {
    if (day && !allowed(day)) return;
    const el = native.current; if (!el || el.matches(":disabled") || props.readOnly) return;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    setter?.call(el, day); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
    setValue(day); setOpen(false); trigger.current?.focus();
  }
  function moveMonth(delta: number) { setCursor(new Date(cursor.getFullYear(), cursor.getMonth()+delta, 1, 12)); }
  return <div ref={anchor} className="yc-choice-anchor">
    <input {...props} type="date" id={props.id ? `${props.id}-native` : undefined} ref={native} className="yc-choice-native" tabIndex={-1} aria-hidden="true" onInvalid={e => { e.preventDefault(); trigger.current?.focus(); setOpen(true); }} onChange={e => { setValue(e.currentTarget.value); props.onChange?.(e); }} />
    <button ref={trigger} id={props.id} type="button" className={`yc-choice-trigger ${className ?? ""}`} disabled={props.disabled} aria-label={props["aria-label"]} aria-labelledby={props["aria-labelledby"]} aria-describedby={props["aria-describedby"]} aria-invalid={props["aria-invalid"]} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? popupId : undefined} onClick={() => { if (props.readOnly || native.current?.matches(':disabled')) return; setCursor(value ? fromISO(value) : new Date()); setOpen(v=>!v); }}><span className={!value ? "yc-choice-placeholder" : undefined}>{value || "选择日期"}</span><CalendarDays size={17} aria-hidden="true" /></button>
    {open && container && createPortal(<div ref={popup} id={popupId} role="dialog" aria-label="选择日期" className="yc-choice-popup yc-date-picker" style={position}>
      <div className="yc-date-picker-head"><button type="button" aria-label="上个月" onClick={()=>moveMonth(-1)}><ChevronLeft size={18}/></button><strong aria-live="polite">{month.getFullYear()} 年 {month.getMonth()+1} 月</strong><button type="button" aria-label="下个月" onClick={()=>moveMonth(1)}><ChevronRight size={18}/></button></div>
      <div className="yc-date-picker-week" aria-hidden="true">{["一","二","三","四","五","六","日"].map(d=><span key={d}>{d}</span>)}</div>
      <div className="yc-date-picker-grid" onKeyDown={e=>{
        let date = new Date(cursor); const delta: Record<string,number> = { ArrowLeft:-1, ArrowRight:1, ArrowUp:-7, ArrowDown:7 };
        if (e.key in delta) date.setDate(date.getDate()+delta[e.key]);
        else if (e.key === "PageUp" || e.key === "PageDown") date = new Date(cursor.getFullYear(), cursor.getMonth()+(e.key === "PageUp" ? -1:1)*(e.shiftKey ? 12 : 1), 1, 12);
        else if (e.key === "Home") date.setDate(date.getDate()-(date.getDay()+6)%7);
        else if (e.key === "End") date.setDate(date.getDate()+6-(date.getDay()+6)%7);
        else return;
        e.preventDefault(); setCursor(date);
      }}>{Array.from({length:42},(_,i)=>{
        const date=new Date(month.getFullYear(),month.getMonth(),1-offset+i,12), day=iso(date), active=day===iso(cursor);
        return <button key={day} type="button" tabIndex={active?0:-1} data-cursor={active} data-outside={date.getMonth()!==month.getMonth()} aria-label={day} aria-pressed={day===value} aria-current={day===iso(new Date())?"date":undefined} aria-disabled={!allowed(day)} onClick={()=>choose(day)}>{date.getDate()}</button>;
      })}</div>
      <div className="yc-date-picker-footer"><button type="button" disabled={!allowed(iso(new Date()))} onClick={()=>choose(iso(new Date()))}>今天</button><button type="button" disabled={props.required} onClick={()=>choose("")}>清空</button><button type="button" onClick={()=>{setOpen(false);trigger.current?.focus();}}>关闭</button></div>
    </div>,container)}
  </div>;
}
