import { useState } from "react";
import type { ReactNode } from "react";
import { EntityEditor } from "./EntityForms";
import { useAsyncAction } from "./DataControls";
import { ArkButton } from "../ArkButton";

export { ChapterItem, KnowledgePointItem } from "./TreeItems";
export type { KnowledgePointItemProps } from "./TreeItems";
export function SubjectWeightEditor({
  value,
  label = "科目权重",
  disabled,
  onSave,
}: {
  value: number;
  label?: string;
  disabled?: boolean;
  onSave: (weight: number) => Promise<void>;
}) {
  return (
    <EntityEditor
      label={label}
      disabled={disabled}
      fields={[
        {
          name: "weight",
          label,
          type: "number",
          value,
          min: 0,
          max: 1e9,
          step: "any",
          required: true,
        },
      ]}
      onSave={(v) => {
        const value = Number(v.weight);
        if (!Number.isFinite(value) || value < 0)
          return Promise.reject(new Error("权重必须为有限非负数"));
        return onSave(value);
      }}
    />
  );
}
export function GoalDateEditor({
  value,
  label,
  description,
  disabled,
  onSave,
}: {
  value?: string;
  label: string;
  description?: ReactNode;
  disabled?: boolean;
  onSave: (date: string) => Promise<void>;
}) {
  return (
    <EntityEditor
      label={label}
      description={description}
      disabled={disabled}
      fields={[
        { name: "date", label: `${label} 目标日期`, type: "date", value },
      ]}
      onSave={(v) => onSave(v.date)}
      submitLabel="保存目标"
    />
  );
}
export function PersistenceManager({
  status,
  onRequest,
  disabled,
}: {
  status: string;
  onRequest: () => Promise<void>;
  disabled?: boolean;
}) {
  const a = useAsyncAction();
  const [result, setResult] = useState("");
  return (
    <div>
      <p>持久化存储：{status}。拒绝或不支持仍可正常使用；不能替代备份。</p>
      <ArkButton
        disabled={disabled || a.pending}
        onClick={() => {setResult("");void a.run(async()=>{await onRequest();setResult("申请已完成，请查看上方持久化状态。浏览器可能不会显示授权弹窗。");});}}
      >
        {a.pending ? "正在申请…" : "申请持久化存储"}
      </ArkButton>
      {result && <p role="status">{result}</p>}
      {a.error && (
        <p role="alert" className="yc-data-error">
          {a.error}
        </p>
      )}
    </div>
  );
}
