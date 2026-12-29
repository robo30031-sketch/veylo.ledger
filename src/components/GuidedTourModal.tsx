import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, X } from 'lucide-react';

export interface TourStep {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}

interface GuidedTourModalProps {
  open: boolean;
  workspaceLabel: string;
  accent: 'personal' | 'business';
  steps: TourStep[];
  onClose: () => void;
}

export const GuidedTourModal: React.FC<GuidedTourModalProps> = ({
  open,
  workspaceLabel,
  accent,
  steps,
  onClose,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  if (!open || steps.length === 0) return null;

  const current = steps[stepIdx] || steps[0];
  const btnCls =
    accent === 'business'
      ? 'bg-[#046C4E] text-white hover:bg-[#03543D] dark:bg-[#18D39E] dark:text-[#060A12]'
      : 'bg-[#2453D6] text-white hover:bg-[#1d44b4] dark:bg-[#4D7CFF]';
  const fillColor = accent === 'business' ? '#18D39E' : '#4D7CFF';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060A12]/70 p-4 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-label={`Guided walkthrough for ${workspaceLabel}`}
    >
      <div className="aether-plane-float aether-route-in w-full max-w-md rounded-sm p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] text-[var(--aether-muted)]">
              Step {stepIdx + 1} / {steps.length}
            </p>
            <h2 className="mt-1 text-xl font-semibold tracking-[-0.02em] text-[var(--aether-ink)]">
              {current.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guided walkthrough"
            className="flex h-8 w-8 items-center justify-center rounded-sm text-[var(--aether-muted)] hover:bg-black/5 dark:hover:bg-white/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[var(--aether-muted)]">
          {current.description}
        </p>

        <div className="mt-6 flex items-center gap-1" aria-hidden="true">
          {steps.map((_, idx) => (
            <div
              key={idx}
              className="h-[3px] flex-1 transition-colors"
              style={{ backgroundColor: idx <= stepIdx ? fillColor : 'var(--aether-line-strong)' }}
            />
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--aether-line)] pt-4">
          <button
            type="button"
            onClick={() => {
              onClose();
              current.onAction();
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold text-[var(--aether-ink)] underline underline-offset-4 hover:opacity-80"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {current.actionLabel}
          </button>
          <div className="flex items-center gap-2">
            {stepIdx > 0 && (
              <button
                type="button"
                onClick={() => setStepIdx((i) => i - 1)}
                className="min-h-[38px] rounded-sm border border-[var(--aether-line-strong)] px-3.5 text-xs font-medium text-[var(--aether-ink)]"
              >
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (stepIdx < steps.length - 1) setStepIdx((i) => i + 1);
                else {
                  setStepIdx(0);
                  onClose();
                }
              }}
              className={`aether-press inline-flex min-h-[38px] items-center gap-1.5 rounded-sm px-4 text-xs font-semibold ${btnCls}`}
            >
              {stepIdx < steps.length - 1 ? (
                <>
                  Next <ArrowRight className="h-3.5 w-3.5" />
                </>
              ) : (
                'Done'
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
