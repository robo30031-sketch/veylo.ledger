import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Globe, Search, X } from 'lucide-react';
import {
  getAppText,
  getLanguageMeta,
  loadRecentLanguages,
  pushRecentLanguage,
  searchLanguages,
} from '../i18n/appText';

interface LanguageSelectorProps {
  value: string;
  onChange: (code: string) => void;
  compact?: boolean;
  inverted?: boolean; // for dark-green business setup header
  align?: 'start' | 'end';
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  value,
  onChange,
  compact = false,
  inverted = false,
  align = 'end',
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [recentCodes, setRecentCodes] = useState<string[]>(() => loadRecentLanguages());
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const currentMeta = getLanguageMeta(value);
  const t = getAppText(value);

  const filtered = useMemo(() => searchLanguages(query), [query]);
  const recentItems = useMemo(
    () =>
      recentCodes
        .map((code) => getLanguageMeta(code))
        .filter((meta, idx, arr) => arr.findIndex((m) => m.code === meta.code) === idx),
    [recentCodes]
  );

  useEffect(() => {
    if (!open) return;
    setRecentCodes(loadRecentLanguages());
    const focusTimer = window.setTimeout(() => searchInputRef.current?.focus(), 40);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!dialogRef.current || !dialogRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open]);

  const handleSelect = (code: string) => {
    const nextRecent = pushRecentLanguage(code);
    setRecentCodes(nextRecent);
    onChange(code);
    const meta = getLanguageMeta(code);
    const nextText = getAppText(code);
    setSavedNotice(`${nextText.languageSavedToast}: ${meta.nativeName}`);
    window.setTimeout(() => setSavedNotice(null), 2600);
    setQuery('');
    setOpen(false);
  };

  const triggerCls = inverted
    ? 'border-white/20 bg-white/5 text-white hover:bg-white/10'
    : 'border-[var(--aether-line)] bg-[var(--aether-surface)] text-[var(--aether-ink)] hover:border-[var(--aether-line-strong)]';

  return (
    <div ref={containerRef} className="relative print:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${t.selectLanguage}: ${currentMeta.englishName}`}
        className={`aether-press inline-flex items-center gap-1.5 rounded-sm border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
          compact ? 'min-h-[34px] px-2.5 py-1.5' : 'min-h-[40px] px-3 py-2'
        } ${triggerCls}`}
      >
        <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="max-w-[110px] truncate">
          {compact ? (currentMeta.shortLabel || currentMeta.code.toUpperCase()) : currentMeta.nativeName}
        </span>
      </button>

      {/* Brief floating save confirmation right below the trigger */}
      {savedNotice && !open && (
        <div
          role="status"
          aria-live="polite"
          className={`aether-plane-float pointer-events-none absolute top-full mt-2 z-50 flex items-center gap-1.5 rounded-sm px-3 py-2 text-xs font-medium text-[var(--aether-ink)] whitespace-nowrap ${
            align === 'end' ? 'end-0' : 'start-0'
          }`}
        >
          <Check className="h-3.5 w-3.5 text-[#046C4E] dark:text-[#18D39E]" />
          <span>{savedNotice}</span>
        </div>
      )}

      {open && (() => {
        const panel = (
          <>
            {/* Mobile backdrop */}
            <div
              className="fixed inset-0 z-[90] bg-[#060A12]/65 sm:hidden"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />

            <div
              ref={dialogRef}
              role="dialog"
              aria-label={t.selectLanguage}
              className={`aether-plane-float z-[100] flex flex-col rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface)] shadow-2xl ${
                isMobile
                  ? 'fixed inset-x-3 bottom-3 max-h-[80vh]'
                  : `absolute top-full mt-2 max-h-[460px] w-[340px] ${
                      align === 'end' ? 'end-0' : 'start-0'
                    }`
              }`}
            >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[var(--aether-line)] px-4 py-3">
              <div>
                <p className="text-xs font-semibold text-[var(--aether-ink)]">{t.selectLanguage}</p>
                <p className="text-[11px] font-normal text-[var(--aether-muted)]">
                  {currentMeta.englishName} — {currentMeta.nativeName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="inline-flex h-8 w-8 items-center justify-center rounded-sm text-[var(--aether-muted)] hover:bg-[var(--aether-surface-soft)] hover:text-[var(--aether-ink)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Search */}
            <div className="border-b border-[var(--aether-line)] p-3">
              <div className="relative flex items-center">
                <Search className="pointer-events-none absolute start-3 h-3.5 w-3.5 text-[var(--aether-muted)]" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.searchLanguagePlaceholder}
                  className="min-h-[38px] w-full rounded-sm border border-[var(--aether-line)] bg-[var(--aether-surface-soft)] ps-8 pe-3 text-xs font-normal text-[var(--aether-ink)] placeholder:text-[var(--aether-muted)] focus:border-[#4D7CFF] focus:outline-none"
                />
              </div>
            </div>

            {/* Scrollable language list */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-2" role="listbox" aria-label={t.allLanguages}>
              {!query.trim() && recentItems.length > 0 && (
                <div className="mb-3">
                  <p className="px-2.5 pb-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-[var(--aether-muted)]">
                    {t.recentlyUsed}
                  </p>
                  <div className="space-y-0.5">
                    {recentItems.map((lang) => {
                      const active = lang.code === currentMeta.code;
                      return (
                        <button
                          key={`recent-${lang.code}`}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => handleSelect(lang.code)}
                          className={`flex w-full items-center justify-between gap-3 rounded-sm px-2.5 py-2 text-start transition-colors ${
                            active
                              ? 'bg-[#2453D6]/10 text-[#2453D6] dark:bg-[#4D7CFF]/15 dark:text-[#7DA2FF]'
                              : 'text-[var(--aether-ink)] hover:bg-[var(--aether-surface-soft)]'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="block truncate text-xs font-semibold">
                              {lang.englishName} — {lang.nativeName}
                            </span>
                            <span className="block text-[10px] font-normal text-[var(--aether-muted)]">
                              {lang.translationStatus === 'complete'
                                ? t.fullTranslationLabel
                                : t.englishFallbackLabel}
                              {lang.dir === 'rtl' ? ' · RTL' : ''}
                            </span>
                          </div>
                          {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <p className="px-2.5 pb-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-[var(--aether-muted)]">
                {t.allLanguages} ({filtered.length})
              </p>

              {filtered.length === 0 ? (
                <p className="px-3 py-6 text-center text-xs text-[var(--aether-muted)]">
                  {t.noLanguagesFound}
                </p>
              ) : (
                <div className="space-y-0.5">
                  {filtered.map((lang) => {
                    const active = lang.code === currentMeta.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => handleSelect(lang.code)}
                        className={`flex w-full items-center justify-between gap-3 rounded-sm px-2.5 py-2 text-start transition-colors ${
                          active
                            ? 'bg-[#2453D6]/10 text-[#2453D6] dark:bg-[#4D7CFF]/15 dark:text-[#7DA2FF]'
                            : 'text-[var(--aether-ink)] hover:bg-[var(--aether-surface-soft)]'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="block truncate text-xs font-medium">
                            {lang.englishName} — <span className="font-normal">{lang.nativeName}</span>
                          </span>
                          <span className="block text-[10px] font-normal text-[var(--aether-muted)]">
                            {lang.translationStatus === 'complete'
                              ? t.fullTranslationLabel
                              : t.englishFallbackLabel}
                            {lang.dir === 'rtl' ? ' · RTL' : ''}
                          </span>
                        </div>
                        {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          </>
        );
        return isMobile && typeof document !== 'undefined' ? createPortal(panel, document.body) : panel;
      })()}
    </div>
  );
};
