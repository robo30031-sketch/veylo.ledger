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
  const iconWrap =
    accent === 'emerald'
      ? 'bg-[#ecfdf5] text-[#046c4e]'
      : 'bg-[#eff6ff] text-[#2563eb]';
  const btnCls =
    accent === 'emerald'
      ? 'bg-[#046c4e] hover:bg-[#03543f]'
      : 'bg-[#2563eb] hover:bg-[#1d4ed8]';

  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#d4d0c7] bg-white px-6 py-10 text-center">
      <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconWrap}`}>
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-[#0d1b2a]">{title}</h3>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className={`mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white transition-colors ${btnCls}`}
        >
          <Plus className="h-3.5 w-3.5" />
          {actionLabel}
        </button>
      )}
    </div>
  );
};
