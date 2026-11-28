import type { ReactNode } from "react";

export function HighlightMatch({ text, query }: { text: string; query: string }): ReactNode {
  const words = [...new Set(query.trim().split(/[\s,，、;；/|]+/).filter(Boolean))];
  if (!words.length) return text;
  const pattern = new RegExp(`(${words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return text.split(pattern).map((part, index) => words.some((word) => word.toLocaleLowerCase() === part.toLocaleLowerCase())
    ? <mark key={index} className="rounded-sm bg-[var(--yc-amber-soft)] text-[var(--yc-text)]">{part}</mark>
    : part);
}
