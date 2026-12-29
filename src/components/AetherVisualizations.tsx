import React, { useMemo, useState } from 'react';
import { ArrowUpRight, ChevronDown, ChevronUp } from 'lucide-react';
import { FinancialPulseData } from '../utils/nexusInsights';
import { formatINR } from '../utils/format';

/* -------------------------------------------------------------------------- */
/* 1. AetherFinancialPulse — Geometric orbital pulse instrument               */
/* -------------------------------------------------------------------------- */
interface AetherFinancialPulseProps {
  data: FinancialPulseData;
  accent: 'personal' | 'business';
  onSegmentSelect: (target: string) => void;
  onEmptyAction: () => void;
  emptyActionLabel: string;
}

export const AetherFinancialPulse: React.FC<AetherFinancialPulseProps> = ({
  data,
  accent,
  onSegmentSelect,
  onEmptyAction,
  emptyActionLabel,
}) => {
  const [hovered, setHovered] = useState<string | null>(null);
  const r = 74;
  const circumference = 2 * Math.PI * r;
  let offsetAcc = 0;

  const activeSeg = data.segments.find((s) => s.id === hovered) || null;
  const accentColor = accent === 'business' ? '#18D39E' : '#4D7CFF';

  return (
    <section
      className="flex flex-col justify-between gap-6 py-2"
      aria-label="Financial pulse overview"
    >
      <div className="flex items-baseline justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[var(--aether-muted)]">Financial pulse</p>
          <p
            className={`mt-1 text-xs font-medium ${
              data.isEmpty
                ? 'text-[var(--aether-muted)]'
                : data.directionPositive
                  ? 'text-[#046C4E] dark:text-[#18D39E]'
                  : 'text-[#B45309] dark:text-[#F5A623]'
            }`}
          >
            {data.directionLabel}
          </p>
        </div>
        {data.isEmpty && (
          <button
            type="button"
            onClick={onEmptyAction}
            className="text-xs font-semibold underline underline-offset-4 transition-colors hover:opacity-80 whitespace-nowrap"
            style={{ color: accentColor }}
          >
            {emptyActionLabel}
          </button>
        )}
      </div>

      <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:gap-8">
        <div className="relative h-[184px] w-[184px] shrink-0">
          <svg
            viewBox="0 0 184 184"
            className="h-full w-full -rotate-90"
            role="img"
            aria-label={data.isEmpty ? 'Empty financial pulse awaiting first entry' : `${data.centerLabel}: ${data.centerValue}`}
          >
            {/* Outer architectural tick ring */}
            <circle
              cx="92"
              cy="92"
              r="86"
              fill="none"
              stroke="currentColor"
              className="text-[var(--aether-line-strong)]"
              strokeWidth="1"
              strokeDasharray="1 7"
            />
            <circle
              cx="92"
              cy="92"
              r={r}
              fill="none"
              stroke="currentColor"
              className="text-[var(--aether-line)]"
              strokeWidth="9"
            />
            {!data.isEmpty &&
              data.segments.map((seg) => {
                const segLen = Math.max(4, seg.ratio * circumference - 4);
                const startOffset = -offsetAcc;
                offsetAcc += seg.ratio * circumference;
                const isActive = hovered === seg.id;
                return (
                  <circle
                    key={seg.id}
                    cx="92"
                    cy="92"
                    r={r}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={isActive ? 13 : 9}
                    strokeDasharray={`${segLen} ${circumference}`}
                    strokeDashoffset={startOffset}
                    className="cursor-pointer transition-all duration-200"
                    onMouseEnter={() => setHovered(seg.id)}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => onSegmentSelect(seg.target)}
                  />
                );
              })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
            <span className="text-[11px] text-[var(--aether-muted)]">
              {activeSeg ? activeSeg.label : data.centerLabel}
            </span>
            <span className="mt-1 font-mono text-base font-bold tabular-nums text-[var(--aether-ink)]">
              {activeSeg ? activeSeg.displayValue : data.centerValue}
            </span>
          </div>
        </div>

        <div className="w-full min-w-0 flex-1 space-y-2.5">
          {data.isEmpty ? (
            <p className="text-xs leading-relaxed text-[var(--aether-muted)]">
              Once you record entries, each ring segment maps real proportions you can click to explore directly.
            </p>
          ) : (
            data.segments.map((seg) => {
              const pct = Math.round(seg.ratio * 100);
              return (
                <button
                  key={seg.id}
                  type="button"
                  onMouseEnter={() => setHovered(seg.id)}
                  onMouseLeave={() => setHovered(null)}
                  onClick={() => onSegmentSelect(seg.target)}
                  className="group flex w-full items-center justify-between gap-3 border-b border-[var(--aether-line)] pb-2 text-left transition-colors hover:border-[var(--aether-line-strong)]"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0"
                      style={{ backgroundColor: seg.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-xs font-medium text-[var(--aether-ink)]">
                      {seg.label}
                    </span>
                  </span>
                  <span className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-[11px] tabular-nums text-[var(--aether-muted)]">
                      {pct}%
                    </span>
                    <span className="font-mono text-xs font-bold tabular-nums text-[var(--aether-ink)]">
                      {seg.displayValue}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[var(--aether-muted)] opacity-0 transition-opacity group-hover:opacity-100" />
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. AetherFlowStreams — Living SVG Income & Expense Stream Landscape        */
/* -------------------------------------------------------------------------- */
export interface StreamPoint {
  label: string;
  inflow: number;
  outflow: number;
}

interface AetherFlowStreamsProps {
  title: string;
  inflowLabel: string;
  outflowLabel: string;
  inflowTotal: number;
  outflowTotal: number;
  points: StreamPoint[];
  accent: 'personal' | 'business';
  onExploreInflow?: () => void;
  onExploreOutflow?: () => void;
}

export const AetherFlowStreams: React.FC<AetherFlowStreamsProps> = ({
  title,
  inflowLabel,
  outflowLabel,
  inflowTotal,
  outflowTotal,
  points,
  accent,
  onExploreInflow,
  onExploreOutflow,
}) => {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const inColor = accent === 'business' ? '#18D39E' : '#4D7CFF';
  const outColor = accent === 'business' ? '#F5A623' : '#8F75FF';

  const hasValues = useMemo(
    () => points.some((p) => p.inflow > 0 || p.outflow > 0),
    [points]
  );

  const W = 640;
  const H = 190;
  const padX = 20;
  const midY = 96;
  const maxVal = useMemo(() => {
    const m = Math.max(1, ...points.flatMap((p) => [p.inflow, p.outflow]));
    return m;
  }, [points]);

  const buildPath = (key: 'inflow' | 'outflow', direction: -1 | 1) => {
    if (points.length === 0) return '';
    if (points.length === 1) {
      const y = midY + direction * Math.max(6, (points[0][key] / maxVal) * 66);
      return `M ${padX} ${midY} Q ${W / 2} ${y} ${W - padX} ${midY}`;
    }
    const step = (W - padX * 2) / (points.length - 1);
    const coords = points.map((p, i) => ({
      x: padX + i * step,
      y: midY + direction * (p[key] / maxVal) * 68,
    }));
    let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
    for (let i = 1; i < coords.length; i++) {
      const prev = coords[i - 1];
      const curr = coords[i];
      const cx = (prev.x + curr.x) / 2;
      d += ` C ${cx.toFixed(1)} ${prev.y.toFixed(1)}, ${cx.toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
    }
    return d;
  };

  const buildArea = (key: 'inflow' | 'outflow', direction: -1 | 1) => {
    const line = buildPath(key, direction);
    if (!line) return '';
    return `${line} L ${W - padX} ${midY} L ${padX} ${midY} Z`;
  };

  const activePoint = activeIdx !== null ? points[activeIdx] : null;
  const stepX = points.length > 1 ? (W - padX * 2) / (points.length - 1) : 0;

  return (
    <section className="space-y-4" aria-label={title}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[var(--aether-muted)]">{title}</p>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-6 gap-y-2">
            <button
              type="button"
              onClick={onExploreInflow}
              className="group text-left transition-opacity hover:opacity-80"
            >
              <span className="flex items-center gap-1.5 text-[11px] text-[var(--aether-muted)]">
                <span className="inline-block h-1.5 w-4" style={{ backgroundColor: inColor }} aria-hidden="true" />
                {inflowLabel}
              </span>
              <span className="mt-0.5 block font-mono text-lg font-bold tabular-nums text-[var(--aether-ink)]">
                {formatINR(inflowTotal)}
              </span>
            </button>
            <button
              type="button"
              onClick={onExploreOutflow}
              className="group text-left transition-opacity hover:opacity-80"
            >
              <span className="flex items-center gap-1.5 text-[11px] text-[var(--aether-muted)]">
                <span className="inline-block h-1.5 w-4" style={{ backgroundColor: outColor }} aria-hidden="true" />
                {outflowLabel}
              </span>
              <span className="mt-0.5 block font-mono text-lg font-bold tabular-nums text-[var(--aether-ink)]">
                {formatINR(outflowTotal)}
              </span>
            </button>
          </div>
        </div>

        {activePoint ? (
          <div className="text-right font-mono text-[11px] tabular-nums text-[var(--aether-muted)]">
            <span className="block font-sans font-medium text-[var(--aether-ink)]">{activePoint.label}</span>
            <span>+{formatINR(activePoint.inflow)} / -{formatINR(activePoint.outflow)}</span>
          </div>
        ) : (
          <p className="text-[11px] text-[var(--aether-muted)]">
            {hasValues ? 'Hover stream points to inspect period flow' : 'Streams awaken with your first recorded entry'}
          </p>
        )}
      </div>

      <div className="relative w-full overflow-hidden border-y border-[var(--aether-line)] bg-[var(--aether-surface-soft)] py-3">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-[170px] w-full"
          role="img"
          aria-label={`${inflowLabel}: ${formatINR(inflowTotal)}. ${outflowLabel}: ${formatINR(outflowTotal)}.`}
          onMouseLeave={() => setActiveIdx(null)}
        >
          {/* Baseline horizon */}
          <line x1={padX} y1={midY} x2={W - padX} y2={midY} stroke="currentColor" className="text-[var(--aether-line-strong)]" strokeWidth="1" />
          <line x1={padX} y1={midY - 40} x2={W - padX} y2={midY - 40} stroke="currentColor" className="text-[var(--aether-line)]" strokeDasharray="2 6" strokeWidth="1" />
          <line x1={padX} y1={midY + 40} x2={W - padX} y2={midY + 40} stroke="currentColor" className="text-[var(--aether-line)]" strokeDasharray="2 6" strokeWidth="1" />

          {hasValues ? (
            <>
              <path d={buildArea('inflow', -1)} fill={inColor} fillOpacity="0.14" />
              <path d={buildPath('inflow', -1)} fill="none" stroke={inColor} strokeWidth="2" className="aether-line-draw" />
              <path
                d={buildPath('inflow', -1)}
                fill="none"
                stroke="#ffffff"
                strokeOpacity="0.45"
                strokeWidth="1.2"
                className="aether-stream-flow"
              />

              <path d={buildArea('outflow', 1)} fill={outColor} fillOpacity="0.13" />
              <path d={buildPath('outflow', 1)} fill="none" stroke={outColor} strokeWidth="2" className="aether-line-draw" />

              {points.map((p, idx) => {
                const cx = points.length === 1 ? W / 2 : padX + idx * stepX;
                const yIn = midY - (p.inflow / maxVal) * 68;
                const yOut = midY + (p.outflow / maxVal) * 68;
                const active = activeIdx === idx;
                return (
                  <g key={p.label + idx}>
                    {active && (
                      <line x1={cx} y1={14} x2={cx} y2={H - 14} stroke="currentColor" className="text-[var(--aether-line-strong)]" strokeWidth="1" />
                    )}
                    <circle cx={cx} cy={yIn} r={active ? 4.5 : 2.5} fill={inColor} />
                    <circle cx={cx} cy={yOut} r={active ? 4.5 : 2.5} fill={outColor} />
                    <rect
                      x={cx - Math.max(18, stepX / 2)}
                      y={0}
                      width={Math.max(36, stepX || 48)}
                      height={H}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setActiveIdx(idx)}
                      onFocus={() => setActiveIdx(idx)}
                      tabIndex={0}
                      aria-label={`${p.label}: ${inflowLabel} ${formatINR(p.inflow)}, ${outflowLabel} ${formatINR(p.outflow)}`}
                    />
                  </g>
                );
              })}
            </>
          ) : (
            <path
              d={`M ${padX} ${midY} Q ${W * 0.25} ${midY - 6} ${W * 0.5} ${midY} T ${W - padX} ${midY}`}
              fill="none"
              stroke={inColor}
              strokeOpacity="0.35"
              strokeWidth="1.5"
              strokeDasharray="4 6"
            />
          )}
        </svg>

        {points.length > 0 && (
          <div className="mt-1 flex items-center justify-between px-4 font-mono text-[10px] text-[var(--aether-muted)]">
            {points.slice(0, 8).map((p, idx) => (
              <span
                key={p.label + idx}
                className={activeIdx === idx ? 'font-semibold text-[var(--aether-ink)]' : ''}
              >
                {p.label}
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. AetherRadialMap — Selectable category distribution arcs                 */
/* -------------------------------------------------------------------------- */
export interface RadialCategoryDatum {
  name: string;
  value: number;
}

const RADIAL_PALETTE_PERSONAL = ['#4D7CFF', '#8F75FF', '#18D39E', '#F5A623', '#38BDF8', '#E879F9'];
const RADIAL_PALETTE_BUSINESS = ['#18D39E', '#0F766E', '#F5A623', '#4D7CFF', '#94A3B8', '#38BDF8'];

interface AetherRadialMapProps {
  title: string;
  subtitle?: string;
  items: RadialCategoryDatum[];
  accent: 'personal' | 'business';
  emptyLabel: string;
  onSelectCategory?: (category: string) => void;
}

export const AetherRadialMap: React.FC<AetherRadialMapProps> = ({
  title,
  subtitle,
  items,
  accent,
  emptyLabel,
  onSelectCategory,
}) => {
  const [selected, setSelected] = useState<string | null>(null);
  const palette = accent === 'business' ? RADIAL_PALETTE_BUSINESS : RADIAL_PALETTE_PERSONAL;
  const total = items.reduce((s, i) => s + i.value, 0);
  const sorted = [...items].sort((a, b) => b.value - a.value).slice(0, 6);

  return (
    <section className="space-y-4" aria-label={title}>
      <div>
        <p className="text-xs font-medium text-[var(--aether-muted)]">{title}</p>
        {subtitle && <p className="mt-0.5 text-[11px] text-[var(--aether-muted)]">{subtitle}</p>}
      </div>

      {total <= 0 ? (
        <div className="border-t border-[var(--aether-line)] py-6 text-xs text-[var(--aether-muted)]">
          {emptyLabel}
        </div>
      ) : (
        <div className="space-y-3">
          {/* Layered radial arc visualization */}
          <div className="flex items-center gap-6">
            <svg viewBox="0 0 140 140" className="h-[132px] w-[132px] shrink-0" role="img" aria-label={`${title} radial distribution`}>
              {sorted.map((item, idx) => {
                const radius = 58 - idx * 8.5;
                if (radius < 14) return null;
                const circ = 2 * Math.PI * radius;
                const pct = Math.min(1, item.value / total);
                const strokeColor = palette[idx % palette.length];
                const isSelected = selected === item.name;
                return (
                  <g key={item.name}>
                    <circle
                      cx="70"
                      cy="70"
                      r={radius}
                      fill="none"
                      stroke="currentColor"
                      className="text-[var(--aether-line)]"
                      strokeWidth={isSelected ? 6 : 4}
                    />
                    <circle
                      cx="70"
                      cy="70"
                      r={radius}
                      fill="none"
                      stroke={strokeColor}
                      strokeOpacity={selected && !isSelected ? 0.3 : 1}
                      strokeWidth={isSelected ? 6.5 : 4.5}
                      strokeDasharray={`${Math.max(5, pct * circ)} ${circ}`}
                      transform="rotate(-90 70 70)"
                      className="cursor-pointer transition-all duration-200"
                      onMouseEnter={() => setSelected(item.name)}
                      onMouseLeave={() => setSelected(null)}
                      onClick={() => onSelectCategory?.(item.name)}
                    />
                  </g>
                );
              })}
            </svg>

            <div className="min-w-0 flex-1 space-y-2">
              {sorted.map((item, idx) => {
                const pct = Math.round((item.value / total) * 100);
                const color = palette[idx % palette.length];
                return (
                  <button
                    key={item.name}
                    type="button"
                    onMouseEnter={() => setSelected(item.name)}
                    onMouseLeave={() => setSelected(null)}
                    onClick={() => onSelectCategory?.(item.name)}
                    className="flex w-full items-center justify-between gap-2 text-left text-xs transition-opacity hover:opacity-80"
                    style={{ opacity: selected && selected !== item.name ? 0.55 : 1 }}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="h-2 w-2 shrink-0" style={{ backgroundColor: color }} aria-hidden="true" />
                      <span className="truncate text-[var(--aether-ink)]">{item.name}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-[var(--aether-muted)]">
                      {pct}% · <span className="font-semibold text-[var(--aether-ink)]">{formatINR(item.value)}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. AetherCommitmentTimeline — Interactive layered timeline                 */
/* -------------------------------------------------------------------------- */
export interface CommitmentItem {
  id: string;
  title: string;
  subtitle: string;
  dateLabel: string;
  amountLabel?: string;
  urgent?: boolean;
  actionLabel?: string;
  onAction?: () => void;
  details?: Array<{ label: string; value: string }>;
}

interface AetherCommitmentTimelineProps {
  title: string;
  subtitle?: string;
  items: CommitmentItem[];
  emptyMessage: string;
  accent: 'personal' | 'business';
}

export const AetherCommitmentTimeline: React.FC<AetherCommitmentTimelineProps> = ({
  title,
  subtitle,
  items,
  emptyMessage,
  accent,
}) => {
  const [openId, setOpenId] = useState<string | null>(null);
  const dotColor = accent === 'business' ? '#18D39E' : '#4D7CFF';

  return (
    <section className="space-y-4" aria-label={title}>
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[var(--aether-muted)]">{title}</p>
          {subtitle && <p className="mt-0.5 text-[11px] text-[var(--aether-muted)]">{subtitle}</p>}
        </div>
        <span className="font-mono text-[11px] tabular-nums text-[var(--aether-muted)]">
          {items.length}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="border-t border-[var(--aether-line)] py-6 text-xs text-[var(--aether-muted)]">
          {emptyMessage}
        </div>
      ) : (
        <ol className="relative border-t border-[var(--aether-line)]">
          {items.map((item) => {
            const expanded = openId === item.id;
            return (
              <li
                key={item.id}
                className="relative border-b border-[var(--aether-line)] py-3 pl-5"
              >
                <span
                  className="absolute left-0 top-[18px] h-2 w-2"
                  style={{ backgroundColor: item.urgent ? '#F5A623' : dotColor }}
                  aria-hidden="true"
                />
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setOpenId(expanded ? null : item.id)}
                    aria-expanded={expanded}
                    className="min-w-0 flex-1 text-left focus-visible:outline-2"
                  >
                    <span className="block truncate text-[13px] font-medium text-[var(--aether-ink)]">
                      {item.title}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-[var(--aether-muted)]">
                      {item.dateLabel} · {item.subtitle}
                    </span>
                  </button>
                  <div className="flex shrink-0 items-center gap-2">
                    {item.amountLabel && (
                      <span
                        className={`font-mono text-xs font-bold tabular-nums ${
                          item.urgent ? 'text-[#B45309] dark:text-[#F5A623]' : 'text-[var(--aether-ink)]'
                        }`}
                      >
                        {item.amountLabel}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setOpenId(expanded ? null : item.id)}
                      aria-label={expanded ? `Collapse ${item.title}` : `Expand ${item.title}`}
                      className="text-[var(--aether-muted)] hover:text-[var(--aether-ink)]"
                    >
                      {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
                {expanded && (
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 bg-[var(--aether-surface-soft)] px-3 py-2.5 text-[11px]">
                    <dl className="flex flex-wrap gap-x-5 gap-y-1">
                      {(item.details || []).map((d) => (
                        <div key={d.label}>
                          <dt className="inline text-[var(--aether-muted)]">{d.label}: </dt>
                          <dd className="inline font-mono font-medium text-[var(--aether-ink)]">{d.value}</dd>
                        </div>
                      ))}
                    </dl>
                    {item.actionLabel && item.onAction && (
                      <button
                        type="button"
                        onClick={item.onAction}
                        className="font-semibold underline underline-offset-4 whitespace-nowrap"
                        style={{ color: accent === 'business' ? '#18D39E' : '#4D7CFF' }}
                      >
                        {item.actionLabel}
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. AetherGoalStructures — Architectural stepped goal structures            */
/* -------------------------------------------------------------------------- */
interface GoalStructureDatum {
  id: string;
  name: string;
  saved: number;
  target: number;
  targetDate: string;
}

interface AetherGoalStructuresProps {
  goals: GoalStructureDatum[];
  onContribute?: (goalId: string) => void;
}

export const AetherGoalStructures: React.FC<AetherGoalStructuresProps> = ({
  goals,
  onContribute,
}) => {
  if (goals.length === 0) return null;

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
      {goals.map((g) => {
        const pct = g.target > 0 ? Math.min(100, Math.round((g.saved / g.target) * 100)) : 0;
        const blocks = 10;
        const filledBlocks = Math.round((pct / 100) * blocks);
        return (
          <div
            key={g.id}
            className="aether-plane flex flex-col justify-between p-5"
          >
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="truncate font-display text-base font-semibold text-[var(--aether-ink)]">
                  {g.name}
                </h3>
                <span className="font-mono text-xs font-bold tabular-nums text-[#2453D6] dark:text-[#4D7CFF]">
                  {pct}%
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[var(--aether-muted)]">Target date · {g.targetDate}</p>

              {/* Architectural stepped blocks */}
              <div className="mt-5 grid grid-cols-10 gap-1" role="img" aria-label={`${g.name}: ${pct} percent funded`}>
                {Array.from({ length: blocks }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-6 transition-colors duration-300"
                    style={{
                      backgroundColor:
                        idx < filledBlocks
                          ? idx >= 7
                            ? '#18D39E'
                            : '#4D7CFF'
                          : 'var(--aether-line)',
                      opacity: idx < filledBlocks ? 0.55 + (idx / blocks) * 0.45 : 1,
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="mt-5 flex items-baseline justify-between gap-2 border-t border-[var(--aether-line)] pt-3">
              <div className="font-mono text-xs tabular-nums">
                <span className="font-semibold text-[var(--aether-ink)]">{formatINR(g.saved)}</span>
                <span className="text-[var(--aether-muted)]"> / {formatINR(g.target)}</span>
              </div>
              {onContribute && (
                <button
                  type="button"
                  onClick={() => onContribute(g.id)}
                  className="text-xs font-semibold text-[#2453D6] underline underline-offset-4 hover:opacity-80 dark:text-[#4D7CFF]"
                >
                  Add funds
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
