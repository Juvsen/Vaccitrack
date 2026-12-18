import React from 'react';
import {AlertTriangle, CircleHelp, X} from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  busy?: boolean;
  error?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  message,
  confirmLabel = 'Confirmer',
  cancelLabel = 'Annuler',
  variant = 'danger',
  busy = false,
  error,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/55 p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-message"
    >
      <div className="relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          aria-label="Fermer"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[#64748B] transition-colors hover:bg-slate-100 hover:text-[#1E293B]"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-start gap-3 pr-8">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              variant === 'danger'
                ? 'bg-red-50 text-[#DC2626]'
                : 'bg-[#CCFBF1] text-[#0F766E]'
            }`}
          >
            {variant === 'danger' ? (
              <AlertTriangle className="h-5 w-5" />
            ) : (
              <CircleHelp className="h-5 w-5" />
            )}
          </div>
          <div>
            <h3
              id="confirm-dialog-title"
              className="font-display text-base font-bold text-[#1E293B]"
            >
              {title}
            </h3>
            <p
              id="confirm-dialog-message"
              className="mt-1.5 text-sm leading-relaxed text-[#64748B]"
            >
              {message}
            </p>
            {error && (
              <p
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#DC2626]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 border-t border-[#E2E8F0] pt-4 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="w-full rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#64748B] transition-colors hover:bg-slate-50 sm:w-auto"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`w-full rounded-lg px-4 py-2 text-sm font-semibold text-white transition-colors disabled:opacity-50 sm:w-auto ${
              variant === 'danger'
                ? 'bg-[#DC2626] hover:bg-red-700'
                : 'bg-[#0D9488] hover:bg-[#0F766E]'
            }`}
          >
            {busy ? 'Traitement...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
