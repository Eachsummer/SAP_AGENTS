"use client";

import { AlertTriangle } from "lucide-react";
import { useEffect, useRef } from "react";

export type UnsavedChangesDialogProps = {
  open: boolean;
  busy?: boolean;
  onSave: () => void | Promise<void>;
  onDiscard: () => void;
  onCancel: () => void;
};

export function UnsavedChangesDialog({
  open,
  busy = false,
  onSave,
  onDiscard,
  onCancel
}: UnsavedChangesDialogProps) {
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) onCancel();
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [busy, onCancel, open]);

  if (!open) return null;

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={busy ? undefined : onCancel}>
      <section
        aria-describedby="unsaved-changes-description"
        aria-labelledby="unsaved-changes-title"
        aria-modal="true"
        className="unsaved-dialog"
        onMouseDown={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="dialog-icon" aria-hidden="true">
          <AlertTriangle size={20} />
        </div>
        <div>
          <h2 id="unsaved-changes-title">保存当前草稿修改？</h2>
          <p id="unsaved-changes-description">
            当前阶段还有未保存字段。保存后再继续，或明确放弃这些修改。
          </p>
        </div>
        <div className="button-row dialog-actions">
          <button className="primary-action" disabled={busy} onClick={() => void onSave()}>
            {busy ? "保存中" : "保存并继续"}
          </button>
          <button className="secondary-action danger-text" disabled={busy} onClick={onDiscard}>
            放弃修改
          </button>
          <button className="secondary-action" disabled={busy} onClick={onCancel} ref={cancelRef}>
            取消
          </button>
        </div>
      </section>
    </div>
  );
}
