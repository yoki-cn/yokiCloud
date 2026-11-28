import type { ReactNode } from "react";
export interface KnowledgePointItemProps {
  label: string;
  description?: ReactNode;
  onSelect: () => void;
  disabled?: boolean;
  trailing?: ReactNode;
}
export function KnowledgePointItem({
  label,
  description,
  onSelect,
  disabled,
  trailing,
}: KnowledgePointItemProps) {
  return (
    <>
      <button type="button" disabled={disabled} onClick={onSelect}>
        <span>{label}</span>
        {description && (
          <>
            <br />
            <small>{description}</small>
          </>
        )}
      </button>
      {trailing}
    </>
  );
}
export function ChapterItem({
  expanded,
  onToggle,
  ...props
}: KnowledgePointItemProps & { expanded: boolean; onToggle: () => void }) {
  return (
    <>
      <button
        type="button"
        disabled={props.disabled}
        aria-label={`${expanded ? "折叠" : "展开"}${props.label}`}
        aria-expanded={expanded}
        onClick={onToggle}
      >
        {expanded ? "−" : "+"}
      </button>
      <KnowledgePointItem {...props} />
    </>
  );
}
