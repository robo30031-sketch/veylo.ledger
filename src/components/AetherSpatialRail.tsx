import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Compass,
  HelpCircle,
  LogOut,
  Menu,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { AetherBrandMark } from './AetherMotion';
import { AetherOrliSymbol } from './AetherOrliSymbol';
import { LanguageSelector } from './LanguageSelector';

export interface SpatialNavItem {
  id: string;
  label: string;
  description: string;
  group: string;
  symbol: React.ReactNode;
  badgeCount?: number;
}

interface AetherSpatialRailProps {
  workspace: 'personal' | 'business';
  workspaceName: string;
  workspaceMeta: string;
  activeId: string;
  items: SpatialNavItem[];
  mobilePrimaryIds: string[];
  theme: 'dark' | 'light';
  language: string;
  extraAction?: { label: string; description: string; onClick: () => void };
  onSelect: (id: string) => void;
  onGoDashboard: () => void;
  onOpenOrli: () => void;
  onOpenTour: () => void;
  onToggleTheme: () => void;
  onChangeLanguage: (code: string) => void;
  onBackToEntry: () => void;
  onLogout: () => void;
}

/**
 * Custom thin-stroke geometric symbol library for AETHER Spatial Navigation Rail.
 */
export const RailGlyphs = {
  Horizon: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M3 16h18" />
      <path d="M7 16a5 5 0 0 1 10 0" />
      <path d="M12 5v3" />
    </svg>
  ),
  Ledger: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="4" y="4" width="16" height="16" rx="1" />
      <path d="M4 9.5h16M9.5 9.5V20" />
    </svg>
  ),
  Bands: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M4 7h12M4 12h16M4 17h9" />
      <rect x="18" y="5.5" width="2.5" height="3" />
    </svg>
  ),
  Steps: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M4 19h16M6 19v-5h4v5M10 19v-9h4v9M14 19v-13h4v13" />
    </svg>
  ),
  Pulse: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M3 13h4l2.5-6 4 11 2.5-5H21" />
    </svg>
  ),
  Orbit: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="12" cy="12" r="7.5" strokeDasharray="32 8" />
      <path d="M12 8v4l3 2" />
    </svg>
  ),
  Lens: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="12" cy="12" r="7" />
      <path d="M12 5v7l5 5" />
    </svg>
  ),
  Compass: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <polygon points="12,3 20,12 12,21 4,12" />
      <path d="M12 8l2 4-2 4-2-4 2-4Z" />
    </svg>
  ),
  PlusMinus: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M6 8h6M9 5v6M6 17h12" />
      <path d="M15 8h4" />
    </svg>
  ),
  Terminal: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="4" y="4" width="16" height="11" rx="1" />
      <path d="M8 19h8M12 15v4M8 9.5h8" />
    </svg>
  ),
  Cube: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" />
      <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
    </svg>
  ),
  Flow: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M4 8h13l-3-3M20 16H7l3 3" />
    </svg>
  ),
  People: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="9" cy="8.5" r="3" />
      <path d="M4 19a5 5 0 0 1 10 0" />
      <path d="M16 11a2.5 2.5 0 1 0 0-5M17 19a4 4 0 0 0-2-3.5" />
    </svg>
  ),
  Supply: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M3 16h12V7H3v9Z" />
      <path d="M15 10h4l2 3v3h-6v-6Z" />
      <circle cx="7.5" cy="17.5" r="1.5" />
      <circle cx="17.5" cy="17.5" r="1.5" />
    </svg>
  ),
  Receipt: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M6 4h12v16l-3-2-3 2-3-2-3 2V4Z" />
      <path d="M9 9h6M9 13h4" />
    </svg>
  ),
  Outflow: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M6 18L18 6M10 6h8v8" />
    </svg>
  ),
  Nodes: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="6" cy="6" r="2.2" />
      <circle cx="18" cy="6" r="2.2" />
      <circle cx="12" cy="18" r="2.2" />
      <path d="M8.2 6h7.6M7.2 7.8L10.8 16M16.8 7.8L13.2 16" />
    </svg>
  ),
  Shield: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3Z" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  ),
  Settings: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
    </svg>
  ),
  Scale: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M12 4v16M5 7h14M6 7l-2.5 6h5L6 7ZM18 7l-2.5 6h5L18 7Z" />
    </svg>
  ),
  Stack: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <polygon points="12,4 20,8 12,12 4,8" />
      <path d="M4 12.5l8 4 8-4M4 16.5l8 4 8-4" />
    </svg>
  ),
  Forecast: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M4 18V6M4 18h16" />
      <path d="M4 14c4-1 5-6 9-5s4-3 7-4" />
      <path d="M4 16c4 0 7-2 16-4" strokeDasharray="2.5 2.5" />
    </svg>
  ),
  Guardian: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3Z" />
      <path d="M12 8v4M12 15.5h.01" />
    </svg>
  ),
  Investigate: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2L12 3Z" />
    </svg>
  ),
  Sandbox: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M9 3h6M10 3v5l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3" />
      <path d="M7.5 15h9" />
    </svg>
  ),
  Dna: () => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M6 4c0 6 12 6 12 16M18 4c0 6-12 6-12 16" />
      <path d="M8.5 8h7M9 12h6M8.5 16h7" />
    </svg>
  ),
};

export const AetherSpatialRail: React.FC<AetherSpatialRailProps> = ({
  workspace,
  workspaceName,
  workspaceMeta,
  activeId,
  items,
  mobilePrimaryIds,
  theme,
  language,
  extraAction,
  onSelect,
  onGoDashboard,
  onOpenOrli,
  onOpenTour,
  onToggleTheme,
  onChangeLanguage,
  onBackToEntry,
  onLogout,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);

  const isBiz = workspace === 'business';
  const accentText = isBiz
    ? 'text-[#046C4E] dark:text-[#18D39E]'
    : 'text-[#2453D6] dark:text-[#4D7CFF]';
  const accentBg = isBiz
    ? 'bg-[#046C4E]/10 dark:bg-[#18D39E]/14'
    : 'bg-[#2453D6]/10 dark:bg-[#4D7CFF]/14';
  const accentBar = isBiz
    ? 'bg-[#046C4E] dark:bg-[#18D39E]'
    : 'bg-[#2453D6] dark:bg-[#4D7CFF]';

  // Group items while preserving order
  const groups: Array<{ name: string; entries: SpatialNavItem[] }> = [];
  for (const item of items) {
    const existing = groups.find((g) => g.name === item.group);
    if (existing) existing.entries.push(item);
    else groups.push({ name: item.group, entries: [item] });
  }

  const mobileDockItems = mobilePrimaryIds
    .map((id) => items.find((i) => i.id === id))
    .filter((i): i is SpatialNavItem => Boolean(i))
    .slice(0, 4);

  const cancelClose = () => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleClose = () => {
    cancelClose();
    closeTimerRef.current = window.setTimeout(() => setExpanded(false), 180);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExpanded(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handlePanelKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const buttons = panelRef.current?.querySelectorAll<HTMLButtonElement>('button[data-nav-item="true"]');
    if (!buttons || buttons.length === 0) return;
    const idx = Array.from(buttons).indexOf(document.activeElement as HTMLButtonElement);
    e.preventDefault();
    const nextIdx =
      e.key === 'ArrowDown'
        ? (idx + 1) % buttons.length
        : (idx - 1 + buttons.length) % buttons.length;
    buttons[nextIdx]?.focus();
  };

  return (
    <>
      {/* Desktop Slim Spatial Navigation Rail */}
      <aside
        className="print:hidden fixed inset-y-0 start-0 z-40 hidden w-[64px] flex-col items-center justify-between border-e border-[var(--aether-line)] bg-[var(--aether-surface)] py-4 lg:flex"
        aria-label={`${workspaceName} spatial navigation`}
        onMouseEnter={() => {
          cancelClose();
          setExpanded(true);
        }}
        onMouseLeave={scheduleClose}
      >
        {/* Top brand mark -> returns to dashboard */}
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={onGoDashboard}
            aria-label={`Return to ${workspaceName} dashboard`}
            className="flex h-10 w-10 items-center justify-center rounded-sm transition-colors hover:bg-black/5 focus-visible:outline-2 dark:hover:bg-white/5"
          >
            <AetherBrandMark compact accent={workspace} />
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            aria-label={expanded ? 'Collapse navigation map' : 'Expand navigation map'}
            className="flex h-9 w-9 items-center justify-center rounded-sm border border-[var(--aether-line)] text-[var(--aether-muted)] transition-colors hover:border-[var(--aether-line-strong)] hover:text-[var(--aether-ink)]"
          >
            {expanded ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {/* Geometric destination symbols */}
        <nav className="flex flex-1 flex-col items-center gap-1 overflow-y-auto py-5" aria-label="Workspace views">
          {items.slice(0, 15).map((item) => {
            const active = activeId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelect(item.id);
                  setExpanded(false);
                }}
                onFocus={() => setExpanded(true)}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                title={item.label}
                className={`relative flex h-10 w-10 items-center justify-center rounded-sm transition-colors focus-visible:outline-2 ${
                  active
                    ? `${accentBg} ${accentText}`
                    : 'text-[var(--aether-muted)] hover:bg-black/5 hover:text-[var(--aether-ink)] dark:hover:bg-white/5'
                }`}
              >
                {active && (
                  <span
                    className={`absolute start-0 top-2 bottom-2 w-[2px] ${accentBar}`}
                    aria-hidden="true"
                  />
                )}
                {item.symbol}
              </button>
            );
          })}
          {items.length > 15 && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              aria-label={`View all ${items.length} destinations`}
              className="mt-1 flex h-8 w-10 items-center justify-center text-[11px] font-mono text-[var(--aether-muted)] hover:text-[var(--aether-ink)]"
            >
              +{items.length - 15}
            </button>
          )}
        </nav>

        {/* Bottom Orli symbol & controls */}
        <div className="flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenOrli}
            aria-label="Open Orli assistant"
            title="Orli"
            className="flex h-10 w-10 items-center justify-center rounded-full transition-transform hover:scale-105 focus-visible:outline-2"
          >
            <AetherOrliSymbol accent={workspace} size={32} />
          </button>
          <button
            type="button"
            onClick={onBackToEntry}
            aria-label="Return to entry portal"
            title="Entry portal"
            className="flex h-9 w-9 items-center justify-center rounded-sm text-[var(--aether-muted)] hover:bg-black/5 hover:text-[var(--aether-ink)] dark:hover:bg-white/5"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>
        </div>

        {/* Floating Expanded Navigation Surface */}
        {expanded && (
          <div
            ref={panelRef}
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleClose}
            onKeyDown={handlePanelKeyDown}
            className="aether-plane-float aether-route-in fixed inset-y-3 start-[72px] z-50 flex w-[312px] flex-col overflow-hidden rounded-sm"
            role="navigation"
            aria-label="Expanded navigation destinations"
          >
            <div className="aether-hairline-b px-5 py-4">
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onGoDashboard();
                    setExpanded(false);
                  }}
                  className="text-start focus-visible:outline-2"
                >
                  <p className={`text-[11px] font-medium ${accentText}`}>
                    {isBiz ? 'Business workspace' : 'Personal workspace'}
                  </p>
                  <h2 className="mt-0.5 truncate text-base font-semibold tracking-[-0.02em] text-[var(--aether-ink)]">
                    {workspaceName}
                  </h2>
                  <p className="mt-0.5 text-[11px] text-[var(--aether-muted)]">{workspaceMeta}</p>
                </button>
                <button
                  type="button"
                  onClick={() => setExpanded(false)}
                  aria-label="Close navigation panel"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-[var(--aether-muted)] hover:bg-black/5 hover:text-[var(--aether-ink)] dark:hover:bg-white/5"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
              {groups.map((grp) => (
                <div key={grp.name}>
                  <p className="px-2.5 pb-1.5 text-[11px] font-medium text-[var(--aether-muted)]">
                    {grp.name}
                  </p>
                  <div className="space-y-0.5">
                    {grp.entries.map((item) => {
                      const active = activeId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          data-nav-item="true"
                          onClick={() => {
                            onSelect(item.id);
                            setExpanded(false);
                          }}
                          className={`group relative flex w-full items-start gap-3 rounded-sm px-2.5 py-2.5 text-start transition-colors focus-visible:outline-2 ${
                            active
                              ? `${accentBg} text-[var(--aether-ink)]`
                              : 'text-[var(--aether-ink)] hover:bg-black/4 dark:hover:bg-white/4'
                          }`}
                        >
                          <span className={`mt-0.5 shrink-0 ${active ? accentText : 'text-[var(--aether-muted)] group-hover:text-[var(--aether-ink)]'}`}>
                            {item.symbol}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center justify-between gap-2">
                              <span className={`truncate text-[13px] font-medium ${active ? accentText : ''}`}>
                                {item.label}
                              </span>
                              {item.badgeCount !== undefined && item.badgeCount > 0 && (
                                <span className="font-mono text-[11px] tabular-nums text-[var(--aether-amber)]">
                                  {item.badgeCount}
                                </span>
                              )}
                            </span>
                            <span className="mt-0.5 block truncate text-[11px] text-[var(--aether-muted)]">
                              {item.description}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              {extraAction && (
                <div className="aether-hairline-t pt-3">
                  <button
                    type="button"
                    data-nav-item="true"
                    onClick={() => {
                      extraAction.onClick();
                      setExpanded(false);
                    }}
                    className={`flex w-full items-start gap-3 rounded-sm px-2.5 py-2.5 text-start transition-colors hover:bg-black/4 dark:hover:bg-white/4`}
                  >
                    <Compass className={`mt-0.5 h-4 w-4 shrink-0 ${accentText}`} />
                    <span className="min-w-0">
                      <span className="block text-[13px] font-medium text-[var(--aether-ink)]">
                        {extraAction.label}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-[var(--aether-muted)]">
                        {extraAction.description}
                      </span>
                    </span>
                  </button>
                </div>
              )}
            </div>

            <div className="aether-hairline-t space-y-1 bg-[var(--aether-surface-soft)] px-3 py-3">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="flex min-h-[36px] items-center justify-center gap-1.5 rounded-sm border border-[var(--aether-line)] px-2 text-xs font-medium text-[var(--aether-ink)] hover:border-[var(--aether-line-strong)]"
                >
                  {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                  {theme === 'dark' ? 'Light' : 'Dark'}
                </button>
                <LanguageSelector
                  value={language}
                  onChange={onChangeLanguage}
                  compact
                  align="start"
                />
              </div>
              <div className="flex items-center justify-between pt-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    onOpenTour();
                    setExpanded(false);
                  }}
                  className="inline-flex items-center gap-1 px-1.5 py-1 text-[var(--aether-muted)] hover:text-[var(--aether-ink)]"
                >
                  <HelpCircle className="h-3.5 w-3.5" /> Guide
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onBackToEntry();
                    setExpanded(false);
                  }}
                  className="px-1.5 py-1 text-[var(--aether-muted)] hover:text-[var(--aether-ink)]"
                >
                  Entry portal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    setExpanded(false);
                  }}
                  className="inline-flex items-center gap-1 px-1.5 py-1 text-[var(--aether-muted)] hover:text-[var(--aether-danger)]"
                >
                  <LogOut className="h-3.5 w-3.5" /> Log out
                </button>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* Mobile Bottom Spatial Dock (Compact <= 62px height, stays well under 15% cap) */}
      <nav
        aria-label="Mobile workspace navigation"
        className="print:hidden fixed inset-x-0 bottom-0 z-40 flex h-[60px] items-center justify-around border-t border-[var(--aether-line-strong)] bg-[var(--aether-surface)] px-1 lg:hidden"
      >
        {mobileDockItems.map((item) => {
          const active = activeId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-w-[56px] flex-col items-center justify-center gap-1 py-1.5 text-[10px] font-medium ${
                active ? accentText : 'text-[var(--aether-muted)]'
              }`}
            >
              {active && (
                <span className={`absolute top-0 h-[2px] w-7 ${accentBar}`} aria-hidden="true" />
              )}
              {item.symbol}
              <span className="max-w-[64px] truncate whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open full navigation map"
          className="flex min-w-[56px] flex-col items-center justify-center gap-1 py-1.5 text-[10px] font-medium text-[var(--aether-muted)]"
        >
          <Menu className="h-[18px] w-[18px]" />
          <span>Map</span>
        </button>
      </nav>

      {/* Mobile Full-Height Spatial Navigation Sheet */}
      {mobileOpen && (
        <div
          className="print:hidden fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation map"
        >
          <div className="fixed inset-0 bg-black/55" onClick={() => setMobileOpen(false)} aria-hidden="true" />
          <div className="aether-plane-float aether-route-in relative z-10 flex h-full w-full max-w-[330px] flex-col">
            <div className="aether-hairline-b flex items-center justify-between px-5 py-4">
              <div>
                <p className={`text-[11px] font-medium ${accentText}`}>
                  {isBiz ? 'Business workspace' : 'Personal workspace'}
                </p>
                <h2 className="text-base font-semibold tracking-[-0.02em] text-[var(--aether-ink)]">
                  {workspaceName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation map"
                className="flex h-10 w-10 items-center justify-center rounded-sm text-[var(--aether-muted)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
              {groups.map((grp) => (
                <div key={grp.name}>
                  <p className="px-2 pb-1.5 text-[11px] font-medium text-[var(--aether-muted)]">{grp.name}</p>
                  <div className="space-y-1">
                    {grp.entries.map((item) => {
                      const active = activeId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onSelect(item.id);
                            setMobileOpen(false);
                          }}
                          className={`flex min-h-[46px] w-full items-center gap-3 rounded-sm px-2.5 py-2 text-left ${
                            active ? `${accentBg} ${accentText}` : 'text-[var(--aether-ink)]'
                          }`}
                        >
                          <span className="shrink-0">{item.symbol}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{item.label}</span>
                            <span className="block truncate text-[11px] text-[var(--aether-muted)]">
                              {item.description}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              {extraAction && (
                <button
                  type="button"
                  onClick={() => {
                    extraAction.onClick();
                    setMobileOpen(false);
                  }}
                  className="aether-hairline-t flex min-h-[46px] w-full items-center gap-3 px-2.5 pt-3 text-left text-sm font-medium text-[var(--aether-ink)]"
                >
                  <Compass className={`h-4 w-4 ${accentText}`} />
                  {extraAction.label}
                </button>
              )}
            </div>
            <div className="aether-hairline-t space-y-2 bg-[var(--aether-surface-soft)] px-4 py-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-sm border border-[var(--aether-line)] text-xs font-medium text-[var(--aether-ink)]"
                >
                  {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                  {theme === 'dark' ? 'Light' : 'Dark'}
                </button>
                <LanguageSelector
                  value={language}
                  onChange={onChangeLanguage}
                  compact
                  align="start"
                />
              </div>
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    onBackToEntry();
                    setMobileOpen(false);
                  }}
                  className="min-h-[38px] text-[var(--aether-muted)]"
                >
                  Entry portal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    setMobileOpen(false);
                  }}
                  className="min-h-[38px] font-medium text-[var(--aether-danger)]"
                >
                  Log out
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
