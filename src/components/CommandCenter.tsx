import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { AetherOrliSymbol } from './AetherOrliSymbol';

export interface CommandItem {
  id: string;
  group: string;
  label: string;
  subtitle?: string;
  keywords?: string;
  onSelect: () => void;
}

interface CommandCenterProps {
  open: boolean;
  workspaceLabel: string;
  accent: 'personal' | 'business';
  items: CommandItem[];
  onClose: () => void;
  onAskOrli: (question: string) => void;
}

export const CommandCenter: React.FC<CommandCenterProps> = ({
  open,
  workspaceLabel,
  accent,
  items,
  onClose,
  onAskOrli,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 14);
    return items
      .filter(
        (it) =>
          it.label.toLowerCase().includes(q) ||
          it.group.toLowerCase().includes(q) ||
          (it.subtitle || '').toLowerCase().includes(q) ||
          (it.keywords || '').toLowerCase().includes(q)
      )
      .slice(0, 16);
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % Math.max(1, filtered.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + Math.max(1, filtered.length)) % Math.max(1, filtered.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filtered[activeIndex];
      if (target) {
        onClose();
        target.onSelect();
      } else if (query.trim()) {
        const q = query.trim();
        onClose();
        onAskOrli(q);
      }
    }
  };

  const accentText =
    accent === 'business'
      ? 'text-[#046C4E] dark:text-[#18D39E]'
      : 'text-[#2453D6] dark:text-[#4D7CFF]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#060A12]/70 px-4 pt-[12vh] print:hidden"
      role="dialog"
      aria-modal="true"
      aria-label={`Command center for ${workspaceLabel}`}
      onKeyDown={handleKeyDown}
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="aether-plane-float aether-route-in relative z-10 w-full max-w-xl overflow-hidden rounded-sm">
        <div className="aether-hairline-b flex items-center gap-3 px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-[var(--aether-muted)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Jump in ${workspaceLabel} or ask Orli...`}
            className="w-full bg-transparent text-sm text-[var(--aether-ink)] placeholder:text-[var(--aether-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command center"
            className="flex h-8 w-8 items-center justify-center rounded-sm text-[var(--aether-muted)] hover:bg-black/5 hover:text-[var(--aether-ink)] dark:hover:bg-white/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="space-y-4 px-5 py-8 text-center">
              <p className="text-xs text-[var(--aether-muted)]">
                No matching items found in {workspaceLabel}.
              </p>
              {query.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    const q = query.trim();
                    onClose();
                    onAskOrli(q);
                  }}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-sm border border-[var(--aether-line-strong)] px-4 text-xs font-semibold ${accentText}`}
                >
                  <AetherOrliSymbol accent={accent} size={18} />
                  Ask Orli: “{query.trim().slice(0, 40)}”
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-[var(--aether-line)]">
              {filtered.map((item, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      onClose();
                      item.onSelect();
                    }}
                    className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                      isActive ? 'bg-[var(--aether-surface-soft)]' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <p className={`truncate text-[13px] font-medium ${isActive ? accentText : 'text-[var(--aether-ink)]'}`}>
                        {item.label}
                      </p>
                      <p className="truncate text-[11px] text-[var(--aether-muted)]">
                        {item.group}
                        {item.subtitle ? ` · ${item.subtitle}` : ''}
                      </p>
                    </div>
                    <ArrowRight className={`h-3.5 w-3.5 shrink-0 ${isActive ? accentText : 'text-[var(--aether-muted)] opacity-50'}`} />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="aether-hairline-t flex items-center justify-between bg-[var(--aether-surface-soft)] px-4 py-2 text-[11px] text-[var(--aether-muted)]">
          <span>{workspaceLabel}</span>
          <span>Arrow keys · Enter · Esc</span>
        </div>
      </div>
    </div>
  );
};
