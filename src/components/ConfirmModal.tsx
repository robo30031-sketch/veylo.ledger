import React from 'react';
import { X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060A12]/70 p-4 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="aether-plane-float aether-route-in w-full max-w-md rounded-sm p-6">
        <div className="flex items-start justify-between gap-4">
          <h3 id="confirm-modal-title" className="font-display text-lg font-semibold text-[var(--aether-ink)]">
            {title}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="flex h-8 w-8 items-center justify-center rounded-sm text-[var(--aether-muted)] hover:bg-black/5 hover:text-[var(--aether-ink)] dark:hover:bg-white/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-2.5 text-sm leading-relaxed text-[var(--aether-muted)]">{body}</p>
        <div className="mt-6 flex items-center justify-end gap-3 border-t border-[var(--aether-line)] pt-4">
          <button
            type="button"
            onClick={onCancel}
            className="aether-press min-h-[40px] rounded-sm border border-[var(--aether-line-strong)] px-4 py-2 text-xs font-semibold text-[var(--aether-ink)] hover:bg-black/5 dark:hover:bg-white/5"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`aether-press min-h-[40px] rounded-sm px-4 py-2 text-xs font-semibold text-white ${
              destructive
                ? 'bg-[#C81E1E] hover:bg-[#a91919]'
                : 'bg-[#2453D6] hover:bg-[#1d44b4] dark:bg-[#4D7CFF] dark:hover:bg-[#6690ff]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
