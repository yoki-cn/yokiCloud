import type { ReactNode } from "react";

export type ReadingCalloutProps = { kind: "condition" | "caution" | "verified"; children: ReactNode };
const labels = { condition: "适用条件", caution: "注意边界", verified: "已验证" };

export function ReadingCallout({ kind, children }: ReadingCalloutProps) {
  return <aside className={`reading-callout reading-callout-${kind}`} aria-label={labels[kind]}>
    <strong>{labels[kind]}</strong><div>{children}</div>
  </aside>;
}
