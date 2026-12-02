import { useState, type ReactNode } from "react";
import { ArkButton } from "../ArkButton";
import {
  AdminTextInput as Input,
  AdminSelect as Select,
  AdminTextarea as Textarea,
} from "../AdminControls";
import { FormField } from "../FormField";
import { Modal } from "../Modal";
import { useAsyncAction } from "./DataControls";

export interface EntityField {
  name: string;
  label: string;
  type?: "text" | "number" | "date" | "textarea" | "select";
  value?: string | number;
  options?: readonly { id: string; label: string; disabled?: boolean }[];
  required?: boolean;
  min?: number | string;
  max?: number | string;
  step?: string | number;
  hint?: string;
  disabled?: boolean;
}
export interface EntityEditorProps {
  label: string;
  fields: readonly EntityField[];
  onSave: (values: Record<string, string>) => Promise<void>;
  disabled?: boolean;
  submitLabel?: string;
  description?: ReactNode;
  actions?: ReactNode;
  resetOnSuccess?: boolean;
  successMessage?: string;
  submitTone?: "primary" | "secondary";
}
/** Uncontrolled drafts stay mounted on rejected writes. Reset via the entity's stable React key. */
export function EntityEditor({
  label,
  fields,
  onSave,
  disabled,
  submitLabel = "保存",
  description,
  actions,
  resetOnSuccess = false,
  successMessage,
  submitTone = "secondary",
}: EntityEditorProps) {
  const a = useAsyncAction();
  const [generation, setGeneration] = useState(0);
  const [saved, setSaved] = useState(false);
  return (
    <form
      className="yc-data-view"
      onSubmit={(e) => {
        e.preventDefault();
        if (disabled) return;
        const values = Object.fromEntries(
          new FormData(e.currentTarget).entries(),
        ) as Record<string, string>;
        setSaved(false);
        void a.run(async () => {
          await onSave(values);
          if (resetOnSuccess) setGeneration(v => v + 1);
          setSaved(true);
        });
      }}
    >
      <fieldset disabled={disabled || a.pending}>
        <legend>{label}</legend>
        {description}
        <div key={generation} className="yc-stat-grid">
          {fields.map((f) => (
            <FormField key={f.name} label={f.label} hint={f.hint}>
              {f.type === "textarea" ? (
                <Textarea
                  name={f.name}
                  defaultValue={f.value}
                  required={f.required}
                  disabled={f.disabled}
                />
              ) : f.type === "select" ? (
                <Select
                  name={f.name}
                  defaultValue={f.value}
                  required={f.required}
                  disabled={f.disabled}
                >
                  {f.options?.map((v) => (
                    <option key={v.id} value={v.id} disabled={v.disabled}>
                      {v.label}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  name={f.name}
                  type={f.type ?? "text"}
                  defaultValue={f.value}
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  required={f.required}
                  disabled={f.disabled}
                />
              )}
            </FormField>
          ))}
        </div>
        <div className="yc-data-actions">
          <ArkButton type="submit" tone={submitTone}>{a.pending ? "正在保存…" : submitLabel}</ArkButton>
          {saved && successMessage && <p role="status">{successMessage}</p>}
          {actions}
        </div>
        {a.error && (
          <p role="alert" className="yc-data-error">
            {a.error}
          </p>
        )}
      </fieldset>
    </form>
  );
}
export interface ConfirmActionProps {
  label: string;
  description: ReactNode;
  onConfirm: () => Promise<void>;
  disabled?: boolean;
  confirmationText?: string;
  triggerLabel?: string;
}
export function ConfirmAction({
  label,
  description,
  onConfirm,
  disabled,
  confirmationText,
  triggerLabel,
}: ConfirmActionProps) {
  const [open, setOpen] = useState(false),
    [input, setInput] = useState("");
  const a = useAsyncAction();
  return (
    <>
      <ArkButton
        disabled={disabled}
        tone="warm"
        onClick={() => {
          setOpen(true);
          setInput("");
        }}
      >
        {triggerLabel ?? label}
      </ArkButton>
      <Modal
        open={open}
        label={label}
        onClose={() => {
          if (!a.pending) setOpen(false);
        }}
      >
        <div className="study-body">
          <p>{description}</p>
          {confirmationText && (
            <FormField label={`请输入：${confirmationText}`}>
              <Input value={input} onChange={(e) => setInput(e.target.value)} />
            </FormField>
          )}
          {a.error && (
            <p role="alert" className="yc-data-error">
              {a.error}
            </p>
          )}
          <ArkButton
            disabled={
              disabled ||
              a.pending ||
              Boolean(confirmationText && input !== confirmationText)
            }
            onClick={() =>
              void a.run(onConfirm).then((ok) => {
                if (ok) setOpen(false);
              })
            }
          >
            确认操作
          </ArkButton>
          <ArkButton disabled={a.pending} onClick={() => setOpen(false)}>
            取消
          </ArkButton>
        </div>
      </Modal>
    </>
  );
}
export function OutlineImporter({
  parents,
  disabled,
  onImport,
}: {
  parents: readonly { id: string; label: string }[];
  disabled?: boolean;
  onImport: (value: {
    parentId: string;
    text: string;
    format: "text" | "json";
  }) => Promise<void>;
}) {
  return (
    <EntityEditor
      label="批量目录导入"
      disabled={disabled}
      description={<p>缩进文本或 JSON 整批校验；错误时不会部分写入。</p>}
      fields={[
        {
          name: "parent",
          label: "导入位置",
          type: "select",
          options: [{ id: "", label: "科目根目录" }, ...parents],
        },
        {
          name: "format",
          label: "目录格式",
          type: "select",
          value: "text",
          options: [
            { id: "text", label: "缩进文本" },
            { id: "json", label: "JSON" },
          ],
        },
        {
          name: "text",
          label: "目录内容",
          type: "textarea",
          required: true,
          hint: "章节下缩进知识点；知识点可写为 名称 | 总页数。",
        },
      ]}
      onSave={(v) =>
        onImport({
          parentId: v.parent,
          text: v.text,
          format: v.format as "text" | "json",
        })
      }
      submitLabel="校验并导入目录"
    />
  );
}
export function RestoreConfirmDialog(props: ConfirmActionProps) {
  return <ConfirmAction {...props} />;
}
export function DataResetDialog(
  props: Omit<ConfirmActionProps, "confirmationText"> & {
    confirmationText: string;
  },
) {
  return <ConfirmAction {...props} />;
}
