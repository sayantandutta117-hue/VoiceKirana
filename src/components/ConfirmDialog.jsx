import React, { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export function ConfirmDialog({
  open,
  title,
  message,
  details,
  confirmLabel = 'Confirm Delete',
  cancelLabel = 'Cancel',
  requireCheckbox = false,
  checkboxLabel = 'I understand this action cannot be undone',
  isBusy = false,
  onConfirm,
  onCancel,
}) {
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (open) {
      setChecked(false);
    }
  }, [open]);

  if (!open) return null;

  const canConfirm = !isBusy && (!requireCheckbox || checked);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#172033]/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E5ECE8] bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEE2E2]/80 text-[#E05252]">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 id="confirm-dialog-title" className="font-display text-base font-bold text-[#172033]">
                {title}
              </h3>
              <p className="mt-1 text-sm text-[#64748B]">{message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isBusy}
            aria-label={cancelLabel}
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F7F9F7] hover:text-[#172033] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {details ? (
          <div className="mt-4 rounded-xl border border-[#E5ECE8] bg-[#F7F9F7] px-3.5 py-3 text-sm text-[#172033]">
            {details}
          </div>
        ) : null}

        {requireCheckbox ? (
          <label className="mt-4 flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-sm font-semibold text-[#991B1B]">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="h-4 w-4 rounded border-[#FCA5A5] text-[#E05252] focus:ring-[#E05252]"
            />
            <span>{checkboxLabel}</span>
          </label>
        ) : null}

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isBusy}
            className="rounded-xl border border-[#E5ECE8] bg-white px-4 py-2 text-sm font-semibold text-[#64748B] transition-colors hover:bg-[#F7F9F7] hover:text-[#172033] disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!canConfirm}
            className="rounded-xl bg-[#E05252] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#DC2626] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ConfirmDialog;
