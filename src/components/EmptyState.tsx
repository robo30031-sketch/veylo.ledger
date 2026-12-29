import React from 'react';
import { LucideIcon, Plus } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  accent?: 'cobalt' | 'emerald';
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  accent = 'cobalt',
}) => {
  const accentText =
    accent === 'emerald'
      ? 'text-[#046C4E] dark:text-[#18D39E]'
      : 'text-[#2453D6] dark:text-[#4D7CFF]';
  const btnCls =
    accent === 'emerald'
      ? 'bg-[#046C4E] text-white hover:bg-[#03543D] dark:bg-[#18D39E] dark:text-[#060A12] dark:hover:bg-[#3ee0b2]'
      : 'bg-[#2453D6] text-white hover:bg-[#1d44b4] dark:bg-[#4D7CFF] dark:text-white dark:hover:bg-[#6690ff]';

  return (
    <div className="aether-plane-soft flex flex-col items-center justify-center rounded-sm px-6 py-12 text-center">
      <div className={`flex h-10 w-10 items-center justify-center border border-[var(--aether-line-strong)] ${accentText}`}>
        <Icon className="h-4 w-4" />
      </div>
      <h3 className="mt-4 font-display text-base font-semibold text-[var(--aether-ink)]">{title}</h3>
      <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[var(--aether-muted)]">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className={`aether-press mt-5 inline-flex min-h-[40px] items-center gap-1.5 rounded-sm px-4 py-2 text-xs font-semibold ${btnCls}`}
        >
          <Plus className="h-3.5 w-3.5" />
          {actionLabel}
        </button>
      )}
    </div>
  );
};
