import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FlaskConical,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ApiError, apiFetch } from '../lib/authClient';
import { buildSafeCsv, downloadCsvFile } from '../utils/calculations';
import { formatINR, formatINRCompact, todayIso } from '../utils/format';
import {
  computeSandboxOutcome,
  FinancialDnaReport,
  ForecastHorizon,
  FutureProjectionResult,
  FutureScenarioInputs,
  GuardianFinding,
  GuardianSeverity,
  InvestigationResponse,
  SandboxDecisionInput,
  SandboxDecisionType,
} from '../utils/intelligenceEngine';
import { ConfirmModal } from './ConfirmModal';
import { EmptyState } from './EmptyState';

type WorkspaceKind = 'personal' | 'business';

function useWorkspacePalette(workspace: WorkspaceKind) {
  const isBiz = workspace === 'business';
  return {
    isBiz,
    primaryHex: isBiz ? '#0D9F72' : '#3B6EF5',
    scenarioHex: isBiz ? '#18D39E' : '#4D7CFF',
    conservativeHex: '#D97706',
    neutralHex: '#64748B',
    accentText: isBiz
      ? 'text-[#046C4E] dark:text-[#18D39E]'
      : 'text-[#2453D6] dark:text-[#4D7CFF]',
    accentBtn: isBiz
      ? 'bg-[#046C4E] text-white hover:bg-[#03543D] dark:bg-[#18D39E] dark:text-[#060A12] dark:hover:bg-[#3CE2B3]'
      : 'bg-[#2453D6] text-white hover:bg-[#1D44B4] dark:bg-[#4D7CFF] dark:text-white dark:hover:bg-[#6690FF]',
    accentTabActive: isBiz
      ? 'border-[#046C4E] text-[#046C4E] dark:border-[#18D39E] dark:text-[#18D39E]'
      : 'border-[#2453D6] text-[#2453D6] dark:border-[#4D7CFF] dark:text-[#4D7CFF]',
    emptyAccent: isBiz ? ('emerald' as const) : ('cobalt' as const),
  };
}

const tooltipStyle: React.CSSProperties = {
  backgroundColor: 'var(--aether-surface)',
  borderColor: 'var(--aether-line-strong)',
  color: 'var(--aether-ink)',
  borderRadius: '2px',
  fontSize: '12px',
};

const DEFAULT_FUTURE_INPUTS: FutureScenarioInputs = {
  incomeDeltaPct: 0,
  expenseDeltaPct: 0,
  monthlySavingsContribution: 0,
  oneTimeAdjustment: 0,
  expectedDuesCollectionPct: 0,
};

// =====================================================================
// 1. FINANCIAL FUTURE SIMULATOR
// =====================================================================
interface FutureSimulatorViewProps {
  workspace: WorkspaceKind;
  computeProjection: (horizon: ForecastHorizon, inputs: FutureScenarioInputs) => FutureProjectionResult;
  onPrimaryAction: () => void;
  primaryActionLabel: string;
  customerDuesAvailable?: number;
}

export const FutureSimulatorView: React.FC<FutureSimulatorViewProps> = ({
  workspace,
  computeProjection,
  onPrimaryAction,
  primaryActionLabel,
  customerDuesAvailable = 0,
}) => {
  const pal = useWorkspacePalette(workspace);
  const [horizon, setHorizon] = useState<ForecastHorizon>(60);
  const [inputs, setInputs] = useState<FutureScenarioInputs>(DEFAULT_FUTURE_INPUTS);

  const result = useMemo(
    () => computeProjection(horizon, inputs),
    [computeProjection, horizon, inputs]
  );

  const isModified =
    inputs.incomeDeltaPct !== 0 ||
    inputs.expenseDeltaPct !== 0 ||
    inputs.monthlySavingsContribution !== 0 ||
    inputs.oneTimeAdjustment !== 0 ||
    (inputs.expectedDuesCollectionPct || 0) !== 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between aether-hairline-b pb-5">
        <div>
          <p className={`text-[11px] font-medium ${pal.accentText}`}>
            {pal.isBiz ? 'Business forecasting' : 'Personal forecasting'} · Interactive model
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-[-0.025em] text-[var(--aether-ink)] sm:text-3xl">
            Financial Future Simulator
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-[var(--aether-muted)]">
            Projects 30, 60, and 90-day cash balances directly from your recorded ledger history, recurring items, and upcoming obligations.
          </p>
        </div>

        <div className="flex items-center gap-4" role="tablist" aria-label="Forecast horizon">
          {([30, 60, 90] as const).map((days) => (
            <button
              key={days}
              type="button"
              role="tab"
              aria-selected={horizon === days}
              onClick={() => setHorizon(days)}
              className={`border-b-2 pb-2 text-xs font-semibold tabular-nums transition-colors ${
                horizon === days
                  ? pal.accentTabActive
                  : 'border-transparent text-[var(--aether-muted)] hover:text-[var(--aether-ink)]'
              }`}
            >
              {days} days
            </button>
          ))}
        </div>
      </div>

      {!result.hasData ? (
        <EmptyState
          icon={RefreshCw}
          title="No historical records to project yet"
          description={
            pal.isBiz
              ? 'Complete a sale, log an operating cost, or add a supplier bill so the simulator can compute a real 30/60/90-day cash curve.'
              : 'Add transactions, bills, or active recurring items so the simulator can project your real cash runway.'
          }
          actionLabel={primaryActionLabel}
          onAction={onPrimaryAction}
          accent={pal.emptyAccent}
        />
      ) : (
        <>
          {/* Headline KPI strip */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4 aether-hairline-b pb-6">
            <div>
              <p className="text-xs text-[var(--aether-muted)]">Starting net cash</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[var(--aether-ink)]">
                {formatINR(result.startingCash)}
              </p>
              <p className="mt-1 text-[11px] text-[var(--aether-muted)]">
                {result.historicalDaysObserved} active day{result.historicalDaysObserved === 1 ? '' : 's'} observed
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--aether-muted)]">Baseline · day {horizon}</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[var(--aether-ink)]">
                {formatINR(result.baselineEnd)}
              </p>
              <p className="mt-1 text-[11px] text-[var(--aether-muted)]">
                Includes {formatINR(result.obligationsDueInHorizon)} due
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--aether-muted)]">Your scenario · day {horizon}</p>
              <p className={`mt-1 font-display text-2xl font-bold tabular-nums ${pal.accentText}`}>
                {formatINR(result.scenarioEnd)}
              </p>
              <p className="mt-1 text-[11px] tabular-nums text-[var(--aether-muted)]">
                {result.scenarioDeltaVsBaseline >= 0 ? 'Ahead by ' : 'Lower by '}
                {formatINR(Math.abs(result.scenarioDeltaVsBaseline))} vs baseline
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--aether-muted)]">Runway outlook</p>
              <p
                className={`mt-1 font-display text-2xl font-bold tabular-nums ${
                  result.estimatedRunwayDays !== null
                    ? 'text-[var(--aether-danger)]'
                    : 'text-[#046C4E] dark:text-[#18D39E]'
                }`}
              >
                {result.estimatedRunwayDays !== null ? `${result.estimatedRunwayDays} days` : 'Positive flow'}
              </p>
              <p className="mt-1 text-[11px] text-[var(--aether-muted)]">
                Conservative end: {formatINR(result.conservativeEnd)}
              </p>
            </div>
          </div>

          {/* Chart + Controls split */}
          <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
            <div className="xl:col-span-8 space-y-6">
              <div className="aether-plane rounded-sm p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[var(--aether-ink)]">
                    Cash projection comparison ({horizon} days)
                  </h3>
                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--aether-muted)]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-[2px] w-3 bg-[#64748B]" /> Baseline
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-[2px] w-3" style={{ backgroundColor: pal.scenarioHex }} /> Scenario
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-[2px] w-3 border-t border-dashed border-[#D97706]" /> Conservative
                    </span>
                  </div>
                </div>
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={result.series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id={`futGrad-${workspace}`} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={pal.scenarioHex} stopOpacity={0.22} />
                          <stop offset="95%" stopColor={pal.scenarioHex} stopOpacity={0.01} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--aether-line)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: 'var(--aether-muted)', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tickFormatter={(v: number) => formatINRCompact(v)}
                        tick={{ fill: 'var(--aether-muted)', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        width={68}
                      />
                      <Tooltip
                        contentStyle={tooltipStyle}
                        formatter={(val: unknown, name: unknown) => [
                          formatINR(Number(val)),
                          name === 'scenario' ? 'Scenario' : name === 'baseline' ? 'Baseline' : 'Conservative',
                        ]}
                      />
                      <ReferenceLine y={0} stroke="var(--aether-danger)" strokeDasharray="4 4" />
                      <Area
                        type="monotone"
                        dataKey="baseline"
                        stroke={pal.neutralHex}
                        strokeWidth={1.6}
                        fill="transparent"
                      />
                      <Area
                        type="monotone"
                        dataKey="conservative"
                        stroke={pal.conservativeHex}
                        strokeWidth={1.5}
                        strokeDasharray="4 4"
                        fill="transparent"
                      />
                      <Area
                        type="monotone"
                        dataKey="scenario"
                        stroke={pal.scenarioHex}
                        strokeWidth={2.2}
                        fill={`url(#futGrad-${workspace})`}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* 30 / 60 / 90 Milestones */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs tabular-nums">
                  <thead>
                    <tr className="aether-hairline-b text-[var(--aether-muted)]">
                      <th className="py-2.5 pe-4 font-medium">Milestone</th>
                      <th className="py-2.5 px-4 font-medium text-right">Baseline</th>
                      <th className="py-2.5 px-4 font-medium text-right">Scenario</th>
                      <th className="py-2.5 px-4 font-medium text-right">Conservative</th>
                      <th className="py-2.5 ps-4 font-medium text-right">Delta vs base</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.milestones.map((m) => {
                      const delta = m.scenario - m.baseline;
                      return (
                        <tr key={m.day} className="aether-hairline-b">
                          <td className="py-3 pe-4 font-medium text-[var(--aether-ink)]">Day {m.day}</td>
                          <td className="py-3 px-4 text-right text-[var(--aether-muted)]">{formatINR(m.baseline)}</td>
                          <td className={`py-3 px-4 text-right font-semibold ${pal.accentText}`}>{formatINR(m.scenario)}</td>
                          <td className="py-3 px-4 text-right text-[var(--aether-amber)]">{formatINR(m.conservative)}</td>
                          <td
                            className={`py-3 ps-4 text-right font-medium ${
                              delta >= 0 ? 'text-[#046C4E] dark:text-[#18D39E]' : 'text-[var(--aether-danger)]'
                            }`}
                          >
                            {formatINR(delta, true)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Scenario Sliders */}
            <div className="xl:col-span-4 space-y-5">
              <div className="aether-plane-soft rounded-sm p-5 space-y-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[var(--aether-ink)]">Adjust scenario</h3>
                  {isModified && (
                    <button
                      type="button"
                      onClick={() => setInputs(DEFAULT_FUTURE_INPUTS)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--aether-muted)] hover:text-[var(--aether-ink)]"
                    >
                      <RotateCcw className="h-3 w-3" /> Reset
                    </button>
                  )}
                </div>

                <div>
                  <div className="flex justify-between text-xs">
                    <label htmlFor="sim-income-pct" className="text-[var(--aether-ink)]">
                      {pal.isBiz ? 'Revenue shift' : 'Income shift'}
                    </label>
                    <span className="font-semibold tabular-nums text-[var(--aether-ink)]">
                      {inputs.incomeDeltaPct >= 0 ? `+${inputs.incomeDeltaPct}%` : `${inputs.incomeDeltaPct}%`}
                    </span>
                  </div>
                  <input
                    id="sim-income-pct"
                    type="range"
                    min={-50}
                    max={100}
                    step={5}
                    value={inputs.incomeDeltaPct}
                    onChange={(e) => setInputs((p) => ({ ...p, incomeDeltaPct: Number(e.target.value) }))}
                    className="mt-2 w-full accent-[#2453D6] dark:accent-[#4D7CFF]"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs">
                    <label htmlFor="sim-expense-pct" className="text-[var(--aether-ink)]">
                      {pal.isBiz ? 'Operating cost shift' : 'Expense shift'}
                    </label>
                    <span className="font-semibold tabular-nums text-[var(--aether-ink)]">
                      {inputs.expenseDeltaPct >= 0 ? `+${inputs.expenseDeltaPct}%` : `${inputs.expenseDeltaPct}%`}
                    </span>
                  </div>
                  <input
                    id="sim-expense-pct"
                    type="range"
                    min={-50}
                    max={100}
                    step={5}
                    value={inputs.expenseDeltaPct}
                    onChange={(e) => setInputs((p) => ({ ...p, expenseDeltaPct: Number(e.target.value) }))}
                    className="mt-2 w-full accent-[#2453D6] dark:accent-[#4D7CFF]"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs">
                    <label htmlFor="sim-savings" className="text-[var(--aether-ink)]">
                      {pal.isBiz ? 'Reserve set aside / 30d' : 'Extra savings / 30d'}
                    </label>
                    <span className="font-semibold tabular-nums text-[var(--aether-ink)]">
                      {formatINR(inputs.monthlySavingsContribution)}
                    </span>
                  </div>
                  <input
                    id="sim-savings"
                    type="range"
                    min={0}
                    max={100000}
                    step={1000}
                    value={inputs.monthlySavingsContribution}
                    onChange={(e) => setInputs((p) => ({ ...p, monthlySavingsContribution: Number(e.target.value) }))}
                    className="mt-2 w-full accent-[#2453D6] dark:accent-[#4D7CFF]"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs">
                    <label htmlFor="sim-onetime" className="text-[var(--aether-ink)]">
                      Day-15 one-time event
                    </label>
                    <span className="font-semibold tabular-nums text-[var(--aether-ink)]">
                      {formatINR(inputs.oneTimeAdjustment, true)}
                    </span>
                  </div>
                  <input
                    id="sim-onetime"
                    type="range"
                    min={-100000}
                    max={100000}
                    step={2500}
                    value={inputs.oneTimeAdjustment}
                    onChange={(e) => setInputs((p) => ({ ...p, oneTimeAdjustment: Number(e.target.value) }))}
                    className="mt-2 w-full accent-[#2453D6] dark:accent-[#4D7CFF]"
                  />
                </div>

                {pal.isBiz && customerDuesAvailable > 0 && (
                  <div>
                    <div className="flex justify-between text-xs">
                      <label htmlFor="sim-dues" className="text-[var(--aether-ink)]">
                        Collect Khata dues ({formatINR(customerDuesAvailable)})
                      </label>
                      <span className="font-semibold tabular-nums text-[var(--aether-ink)]">
                        {inputs.expectedDuesCollectionPct || 0}%
                      </span>
                    </div>
                    <input
                      id="sim-dues"
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={inputs.expectedDuesCollectionPct || 0}
                      onChange={(e) => setInputs((p) => ({ ...p, expectedDuesCollectionPct: Number(e.target.value) }))}
                      className="mt-2 w-full accent-[#046C4E] dark:accent-[#18D39E]"
                    />
                  </div>
                )}
              </div>

              <div className="space-y-2 pt-1">
                <p className="text-[11px] font-semibold text-[var(--aether-ink)]">Calculation basis</p>
                <ul className="space-y-1.5 text-xs leading-relaxed text-[var(--aether-muted)]">
                  {result.assumptions.map((a, idx) => (
                    <li key={idx}>• {a}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

// =====================================================================
// 2. LEDGER GUARDIAN (Read-only integrity & anomaly monitor)
// =====================================================================
interface LedgerGuardianViewProps {
  workspace: WorkspaceKind;
  findings: GuardianFinding[];
  onNavigate: (target: string) => void;
}

const SEVERITY_LABEL: Record<GuardianSeverity, string> = {
  high: 'High priority',
  medium: 'Needs review',
  low: 'Observation',
};

const KIND_LABEL: Record<GuardianFinding['kind'], string> = {
  duplicate: 'Possible duplicate',
  unusual_spend: 'Spending spike',
  inconsistent: 'Data inconsistency',
  overdue: 'Overdue obligation',
  suspicious_change: 'Unusual pattern',
};

export const LedgerGuardianView: React.FC<LedgerGuardianViewProps> = ({
  workspace,
  findings,
  onNavigate,
}) => {
  const pal = useWorkspacePalette(workspace);
  const [filter, setFilter] = useState<'all' | GuardianSeverity | 'reviewed'>('all');
  const [reviewedIds, setReviewedIds] = useState<string[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const toggleReviewed = (id: string) => {
    setReviewedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const counts = useMemo(() => {
    const open = findings.filter((f) => !reviewedIds.includes(f.id));
    return {
      open: open.length,
      high: open.filter((f) => f.severity === 'high').length,
      medium: open.filter((f) => f.severity === 'medium').length,
      low: open.filter((f) => f.severity === 'low').length,
      reviewed: findings.filter((f) => reviewedIds.includes(f.id)).length,
    };
  }, [findings, reviewedIds]);

  const visible = useMemo(() => {
    if (filter === 'reviewed') return findings.filter((f) => reviewedIds.includes(f.id));
    const open = findings.filter((f) => !reviewedIds.includes(f.id));
    if (filter === 'all') return open;
    return open.filter((f) => f.severity === filter);
  }, [findings, filter, reviewedIds]);

  const severityTone = (s: GuardianSeverity) => {
    if (s === 'high') return 'text-[var(--aether-danger)]';
    if (s === 'medium') return 'text-[var(--aether-amber)]';
    return pal.accentText;
  };

  return (
    <div className="space-y-8">
      <div className="aether-hairline-b pb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className={`text-[11px] font-medium ${pal.accentText}`}>
            Read-only monitoring · Never modifies or deletes records
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-[-0.025em] text-[var(--aether-ink)] sm:text-3xl">
            Ledger Guardian
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-[var(--aether-muted)]">
            Continuously checks for duplicates, unusual spikes, missing cost prices, overdue items, and suspicious changes—leaving every correction strictly up to you.
          </p>
        </div>
        <div className="text-xs text-[var(--aether-muted)] tabular-nums">
          {counts.open} open · {counts.reviewed} reviewed
        </div>
      </div>

      {/* Summary counters */}
      <div className="grid grid-cols-2 gap-6 sm:grid-cols-4 aether-hairline-b pb-5">
        <div>
          <p className="text-xs text-[var(--aether-muted)]">High priority</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[var(--aether-danger)]">{counts.high}</p>
        </div>
        <div>
          <p className="text-xs text-[var(--aether-muted)]">Needs review</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[var(--aether-amber)]">{counts.medium}</p>
        </div>
        <div>
          <p className="text-xs text-[var(--aether-muted)]">Observations</p>
          <p className={`mt-1 font-display text-2xl font-bold tabular-nums ${pal.accentText}`}>{counts.low}</p>
        </div>
        <div>
          <p className="text-xs text-[var(--aether-muted)]">Marked reviewed</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[var(--aether-ink)]">{counts.reviewed}</p>
        </div>
      </div>

      {/* Severity Filter Tabs */}
      <div className="flex flex-wrap items-center gap-5" role="tablist" aria-label="Filter Guardian notices">
        {(
          [
            { id: 'all', label: `All open (${counts.open})` },
            { id: 'high', label: `High (${counts.high})` },
            { id: 'medium', label: `Medium (${counts.medium})` },
            { id: 'low', label: `Low (${counts.low})` },
            { id: 'reviewed', label: `Reviewed (${counts.reviewed})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={filter === tab.id}
            onClick={() => setFilter(tab.id)}
            className={`border-b-2 pb-2 text-xs font-semibold tabular-nums transition-colors ${
              filter === tab.id
                ? pal.accentTabActive
                : 'border-transparent text-[var(--aether-muted)] hover:text-[var(--aether-ink)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title={
            findings.length === 0
              ? 'No anomalies detected in your ledger'
              : filter === 'reviewed'
                ? 'No reviewed notices yet'
                : 'All clear in this filter'
          }
          description={
            findings.length === 0
              ? 'Ledger Guardian scanned your active records and found no duplicate entries, overdue obligations, or unusual spending patterns.'
              : 'Notices you review remain hidden from open queues without changing your actual financial records.'
          }
          accent={pal.emptyAccent}
        />
      ) : (
        <div className="divide-y divide-[var(--aether-line)] aether-plane rounded-sm">
          {visible.map((item) => {
            const isExpanded = expandedId === item.id;
            const isReviewed = reviewedIds.includes(item.id);
            return (
              <div key={item.id} className="p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
                      <span className={`inline-flex items-center gap-1 ${severityTone(item.severity)}`}>
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {SEVERITY_LABEL[item.severity]}
                      </span>
                      <span className="text-[var(--aether-muted)]">·</span>
                      <span className="text-[var(--aether-muted)]">{KIND_LABEL[item.kind]}</span>
                      <span className="text-[var(--aether-muted)]">·</span>
                      <span className="tabular-nums text-[var(--aether-muted)]">{item.detectedDate}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-[var(--aether-ink)]">{item.title}</h3>
                    <p className="text-xs leading-relaxed text-[var(--aether-muted)]">{item.explanation}</p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : item.id)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-sm border border-[var(--aether-line)] px-3 text-[11px] font-medium text-[var(--aether-ink)] hover:border-[var(--aether-line-strong)]"
                    >
                      Evidence
                      {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate(item.navigateTo)}
                      className={`inline-flex min-h-[34px] items-center gap-1 rounded-sm px-3 text-[11px] font-semibold ${pal.accentBtn}`}
                    >
                      Inspect <ArrowRight className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleReviewed(item.id)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-sm border border-[var(--aether-line)] px-3 text-[11px] font-medium text-[var(--aether-muted)] hover:text-[var(--aether-ink)]"
                    >
                      {isReviewed ? 'Restore' : 'Mark reviewed'}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="mt-4 space-y-3 border-t border-[var(--aether-line)] pt-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      {item.evidence.map((ev, idx) => (
                        <div key={idx}>
                          <p className="text-[11px] text-[var(--aether-muted)]">{ev.label}</p>
                          <p className="mt-0.5 text-xs font-medium tabular-nums text-[var(--aether-ink)]">{ev.value}</p>
                        </div>
                      ))}
                    </div>
                    <p className="text-xs text-[var(--aether-ink)]">
                      <span className="font-semibold">Recommended action: </span>
                      <span className="text-[var(--aether-muted)]">{item.recommendation}</span>
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// =====================================================================
// 3. VEYLO INTELLIGENCE (Groq Financial Investigation Desk)
// =====================================================================
interface VeyloIntelligenceViewProps {
  workspace: WorkspaceKind;
  language: string;
  contextSummary: Record<string, unknown>;
  runLocalFallback: (question: string) => InvestigationResponse;
  suggestedPrompts: string[];
}

interface InvestigationEntry {
  id: string;
  question: string;
  source: 'groq' | 'local';
  model?: string;
  response: InvestigationResponse;
  timestamp: string;
}

export const VeyloIntelligenceView: React.FC<VeyloIntelligenceViewProps> = ({
  workspace,
  language,
  contextSummary,
  runLocalFallback,
  suggestedPrompts,
}) => {
  const pal = useWorkspacePalette(workspace);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [liveAiAvailable, setLiveAiAvailable] = useState<boolean | null>(null);
  const [errorBanner, setErrorBanner] = useState<{ code: string; message: string; lastQuestion: string } | null>(null);
  const [history, setHistory] = useState<InvestigationEntry[]>([]);

  useEffect(() => {
    let active = true;
    apiFetch<{ liveAiAvailable: boolean }>('/api/orli/status')
      .then((res) => {
        if (active) setLiveAiAvailable(Boolean(res.liveAiAvailable));
      })
      .catch(() => {
        if (active) setLiveAiAvailable(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const runLocalNow = (q: string) => {
    const cleanQ = q.trim() || suggestedPrompts[0] || 'Compare my last 30 days';
    const localRes = runLocalFallback(cleanQ);
    setHistory((prev) => [
      {
        id: `loc-${Date.now()}`,
        question: cleanQ,
        source: 'local',
        response: localRes,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
      ...prev,
    ]);
    setErrorBanner(null);
  };

  const submitInvestigation = async (rawQ?: string) => {
    const q = (rawQ ?? question).trim();
    if (!q || loading) return;
    setQuestion('');
    setLoading(true);
    setErrorBanner(null);

    try {
      const data = await apiFetch<{
        source: 'groq';
        model?: string;
        investigation: InvestigationResponse;
      }>('/api/orli/investigate', {
        method: 'POST',
        body: JSON.stringify({
          workspace,
          question: q,
          language,
          contextSummary,
        }),
      });
      setLiveAiAvailable(true);
      setHistory((prev) => [
        {
          id: `groq-${Date.now()}`,
          question: q,
          source: 'groq',
          model: data.model,
          response: data.investigation,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
        ...prev,
      ]);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'GROQ_NOT_CONFIGURED') setLiveAiAvailable(false);
        setErrorBanner({
          code: err.code,
          message: err.message,
          lastQuestion: q,
        });
      } else {
        setErrorBanner({
          code: 'NETWORK_ERROR',
          message: 'Unable to reach the investigation server right now.',
          lastQuestion: q,
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="aether-hairline-b pb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className={`text-[11px] font-medium ${pal.accentText}`}>
            Groq-powered investigation · {pal.isBiz ? 'Business ledger only' : 'Personal ledger only'}
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-[-0.025em] text-[var(--aether-ink)] sm:text-3xl">
            Veylo Intelligence
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-[var(--aether-muted)]">
            Ask evidence-based questions about your spending shifts, period comparisons, and obligations. Actual recorded facts are always separated from estimates.
          </p>
        </div>
        <div className="text-[11px] text-[var(--aether-muted)]">
          {liveAiAvailable === true
            ? 'Live Groq AI ready'
            : liveAiAvailable === false
              ? 'Groq key not configured · local comparison available'
              : 'Checking AI status…'}
        </div>
      </div>

      {/* Investigation Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitInvestigation();
        }}
        className="space-y-3"
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={
              pal.isBiz
                ? 'Ask e.g. Why did my operating costs change compared to the previous 30 days?'
                : 'Ask e.g. Which spending category drove the biggest change this month?'
            }
            aria-label="Investigation question"
            className="min-h-[44px] flex-1 rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface)] px-3.5 text-sm text-[var(--aether-ink)] placeholder:text-[var(--aether-muted)] focus:border-[var(--aether-ink)] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className={`aether-press inline-flex min-h-[44px] items-center justify-center gap-2 rounded-sm px-5 text-xs font-semibold disabled:opacity-50 ${pal.accentBtn}`}
          >
            <Send className="h-3.5 w-3.5" />
            {loading ? 'Investigating…' : 'Investigate'}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {suggestedPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => void submitInvestigation(prompt)}
              className="rounded-sm border border-[var(--aether-line)] px-3 py-1.5 text-left text-xs text-[var(--aether-muted)] transition-colors hover:border-[var(--aether-line-strong)] hover:text-[var(--aether-ink)]"
            >
              {prompt}
            </button>
          ))}
        </div>
      </form>

      {/* Honest Error / Unconfigured Groq Banner */}
      {errorBanner && (
        <div className="aether-plane-soft rounded-sm border border-[var(--aether-amber)]/40 p-4 space-y-3" role="alert">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--aether-amber)]" />
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[var(--aether-ink)]">
                {errorBanner.code === 'GROQ_NOT_CONFIGURED'
                  ? 'Live Groq AI is not configured yet'
                  : 'Investigation request could not complete'}
              </p>
              <p className="text-xs text-[var(--aether-muted)]">{errorBanner.message}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void submitInvestigation(errorBanner.lastQuestion)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-sm border border-[var(--aether-line-strong)] px-3 text-[11px] font-medium text-[var(--aether-ink)]"
            >
              <RefreshCw className="h-3 w-3" /> Retry Groq
            </button>
            <button
              type="button"
              onClick={() => runLocalNow(errorBanner.lastQuestion)}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-sm px-3 text-[11px] font-semibold ${pal.accentBtn}`}
            >
              Run local comparison
            </button>
          </div>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && (
        <div className="aether-plane rounded-sm p-6 space-y-3 animate-pulse">
          <div className="h-4 w-48 rounded-sm bg-[var(--aether-line)]" />
          <div className="h-3 w-full rounded-sm bg-[var(--aether-line)]" />
          <div className="h-3 w-3/4 rounded-sm bg-[var(--aether-line)]" />
        </div>
      )}

      {/* Results History */}
      {history.length === 0 && !loading ? (
        <EmptyState
          icon={Sparkles}
          title="Start a ledger investigation"
          description="Select a suggested prompt or ask a specific question. Responses are grounded strictly in this workspace's authorized records and kept for this session."
          actionLabel="Run local 30-day comparison"
          onAction={() => runLocalNow(suggestedPrompts[0] || 'Summarize my last 30 days')}
          accent={pal.emptyAccent}
        />
      ) : (
        <div className="space-y-6">
          {history.map((entry) => (
            <article key={entry.id} className="aether-plane rounded-sm p-6 space-y-6">
              <div className="aether-hairline-b pb-4 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] text-[var(--aether-muted)]">
                    {entry.source === 'groq'
                      ? `Groq AI${entry.model ? ` · ${entry.model}` : ''}`
                      : 'Deterministic local comparison'} · {entry.timestamp}
                  </p>
                  <h3 className="mt-1 font-display text-lg font-semibold text-[var(--aether-ink)]">
                    {entry.response.headline}
                  </h3>
                  <p className="mt-1 text-xs text-[var(--aether-muted)]">Question: “{entry.question}”</p>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-[var(--aether-ink)]">{entry.response.summary}</p>

              {/* Actual Recorded Facts */}
              {entry.response.actualFacts.length > 0 && (
                <div>
                  <p className="text-[11px] font-semibold text-[#046C4E] dark:text-[#18D39E]">
                    Actual recorded facts
                  </p>
                  <div className="mt-2.5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    {entry.response.actualFacts.map((f, i) => (
                      <div key={i} className="aether-hairline-t pt-2.5">
                        <p className="text-[11px] text-[var(--aether-muted)]">{f.label}</p>
                        <p className="mt-0.5 text-sm font-semibold tabular-nums text-[var(--aether-ink)]">{f.value}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 30-day Period Comparison Table */}
              {entry.response.periodComparisons.length > 0 && (
                <div>
                  <p className="text-[11px] font-semibold text-[var(--aether-ink)]">30-day period comparisons</p>
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full text-left text-xs tabular-nums">
                      <thead>
                        <tr className="aether-hairline-b text-[var(--aether-muted)]">
                          <th className="py-2 pe-3 font-medium">Metric</th>
                          <th className="py-2 px-3 font-medium text-right">Current 30d</th>
                          <th className="py-2 px-3 font-medium text-right">Previous 30d</th>
                          <th className="py-2 ps-3 font-medium text-right">Change</th>
                        </tr>
                      </thead>
                      <tbody>
                        {entry.response.periodComparisons.map((c, i) => (
                          <tr key={i} className="aether-hairline-b">
                            <td className="py-2.5 pe-3 font-medium text-[var(--aether-ink)]">{c.metric}</td>
                            <td className="py-2.5 px-3 text-right text-[var(--aether-ink)]">{c.current}</td>
                            <td className="py-2.5 px-3 text-right text-[var(--aether-muted)]">{c.previous}</td>
                            <td className="py-2.5 ps-3 text-right font-medium text-[var(--aether-ink)]">{c.delta}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Calculated Estimates */}
              {entry.response.estimates.length > 0 && (
                <div>
                  <p className="text-[11px] font-semibold text-[var(--aether-amber)]">
                    Calculated estimates (not actual ledger entries)
                  </p>
                  <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {entry.response.estimates.map((e, i) => (
                      <div key={i} className="aether-plane-soft rounded-sm p-3">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-medium text-[var(--aether-ink)]">{e.label}</span>
                          <span className="text-sm font-semibold tabular-nums text-[var(--aether-amber)]">{e.value}</span>
                        </div>
                        <p className="mt-1 text-[11px] text-[var(--aether-muted)]">Basis: {e.basis}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Missing Info */}
              {entry.response.missingInfo.length > 0 && (
                <div className="text-xs text-[var(--aether-muted)] space-y-1">
                  <p className="font-semibold text-[var(--aether-ink)]">Limitations & missing information</p>
                  {entry.response.missingInfo.map((m, i) => (
                    <p key={i}>• {m}</p>
                  ))}
                </div>
              )}

              {/* Follow-ups */}
              {entry.response.followUps.length > 0 && (
                <div className="aether-hairline-t pt-4 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-[var(--aether-muted)] me-1">Follow up:</span>
                  {entry.response.followUps.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => void submitInvestigation(f)}
                      className="rounded-sm border border-[var(--aether-line)] px-2.5 py-1 text-[11px] text-[var(--aether-ink)] hover:border-[var(--aether-line-strong)]"
                    >
                      {f}
                    </button>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

// =====================================================================
// 4. DECISION SANDBOX (Isolated what-if workspace; explicit ConfirmModal)
// =====================================================================
interface DecisionSandboxViewProps {
  workspace: WorkspaceKind;
  startingCash: number;
  monthlyInflow: number;
  monthlyOutflow: number;
  defaultCategories: string[];
  onCommitRealTransaction: (payload: {
    label: string;
    type: SandboxDecisionType;
    amount: number;
    category: string;
    date: string;
  }) => Promise<void>;
}

const DECISION_TYPE_OPTIONS: Array<{ id: SandboxDecisionType; label: string }> = [
  { id: 'purchase', label: 'Purchase / EMI' },
  { id: 'expense', label: 'Expense Change' },
  { id: 'savings', label: 'Savings Plan' },
  { id: 'repayment', label: 'Repayment' },
];

export const DecisionSandboxView: React.FC<DecisionSandboxViewProps> = ({
  workspace,
  startingCash,
  monthlyInflow,
  monthlyOutflow,
  defaultCategories,
  onCommitRealTransaction,
}) => {
  const pal = useWorkspacePalette(workspace);
  const [label, setLabel] = useState('');
  const [type, setType] = useState<SandboxDecisionType>('purchase');
  const [amount, setAmount] = useState('15000');
  const [months, setMonths] = useState('1');
  const [interestPct, setInterestPct] = useState('12');
  const [category, setCategory] = useState(defaultCategories[0] || 'General');
  const [savedScenarios, setSavedScenarios] = useState<SandboxDecisionInput[]>([]);
  const [pendingCommit, setPendingCommit] = useState<SandboxDecisionInput | null>(null);
  const [committing, setCommitting] = useState(false);

  const liveDraft: SandboxDecisionInput = {
    id: 'draft',
    label: label.trim() || `New ${type} test`,
    type,
    amount: Math.max(0, Number(amount) || 0),
    months: Math.max(1, Math.min(60, Math.round(Number(months) || 1))),
    annualInterestPct: Math.max(0, Math.min(48, Number(interestPct) || 0)),
    category,
  };

  const liveOutcome = useMemo(
    () =>
      computeSandboxOutcome({
        startingCash,
        monthlyInflow,
        monthlyOutflow,
        decision: liveDraft,
      }),
    [startingCash, monthlyInflow, monthlyOutflow, liveDraft.label, liveDraft.type, liveDraft.amount, liveDraft.months, liveDraft.annualInterestPct, liveDraft.category]
  );

  const baselineOutcome = useMemo(
    () =>
      computeSandboxOutcome({
        startingCash,
        monthlyInflow,
        monthlyOutflow,
        decision: { id: 'base', label: 'Actual Baseline', type: 'expense', amount: 0, months: 1, annualInterestPct: 0, category: 'Baseline' },
      }),
    [startingCash, monthlyInflow, monthlyOutflow]
  );

  const savedWithOutcomes = useMemo(
    () =>
      savedScenarios.map((sc) => ({
        input: sc,
        outcome: computeSandboxOutcome({
          startingCash,
          monthlyInflow,
          monthlyOutflow,
          decision: sc,
        }),
      })),
    [savedScenarios, startingCash, monthlyInflow, monthlyOutflow]
  );

  const chartData = useMemo(
    () => [
      { name: 'Actual Baseline', day30: baselineOutcome.day30Cash, day90: baselineOutcome.day90Cash },
      ...savedWithOutcomes.map((s) => ({
        name: s.input.label.slice(0, 18),
        day30: s.outcome.day30Cash,
        day90: s.outcome.day90Cash,
      })),
    ],
    [baselineOutcome, savedWithOutcomes]
  );

  const handleSaveScenario = (e: React.FormEvent) => {
    e.preventDefault();
    if (liveDraft.amount <= 0) return;
    setSavedScenarios((prev) => [
      {
        ...liveDraft,
        id: `scn-${Date.now()}`,
      },
      ...prev,
    ]);
    setLabel('');
  };

  const riskDisplay = (risk: 'comfortable' | 'tight' | 'shortfall') => {
    if (risk === 'shortfall') {
      return { text: 'Shortfall risk', cls: 'text-[var(--aether-danger)]', icon: AlertTriangle };
    }
    if (risk === 'tight') {
      return { text: 'Tight monthly flow', cls: 'text-[var(--aether-amber)]', icon: AlertTriangle };
    }
    return { text: 'Comfortable', cls: 'text-[#046C4E] dark:text-[#18D39E]', icon: CheckCircle2 };
  };

  const liveRisk = riskDisplay(liveOutcome.riskLevel);
  const LiveRiskIcon = liveRisk.icon;

  return (
    <div className="space-y-8">
      <div className="aether-hairline-b pb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className={`text-[11px] font-medium ${pal.accentText}`}>
            Isolated workspace · Zero automatic ledger writes
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-[-0.025em] text-[var(--aether-ink)] sm:text-3xl">
            Decision Sandbox
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-[var(--aether-muted)]">
            Stress-test purchases, EMIs, recurring expenses, savings goals, or repayments safely against your current cash baseline before committing real money.
          </p>
        </div>
        <div className="text-xs text-[var(--aether-muted)] tabular-nums">
          Baseline cash: {formatINR(startingCash)} · Monthly net: {formatINR(monthlyInflow - monthlyOutflow, true)}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
        {/* Builder Form */}
        <form onSubmit={handleSaveScenario} className="xl:col-span-5 aether-plane-soft rounded-sm p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[var(--aether-ink)]">Model a decision</h3>

          <div>
            <label htmlFor="sbx-label" className="block text-xs text-[var(--aether-muted)]">Scenario name</label>
            <input
              id="sbx-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={pal.isBiz ? 'e.g. Delivery scooter EMI' : 'e.g. Laptop upgrade EMI'}
              className="mt-1 min-h-[40px] w-full rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface)] px-3 text-sm text-[var(--aether-ink)] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="sbx-type" className="block text-xs text-[var(--aether-muted)]">Decision type</label>
              <select
                id="sbx-type"
                value={type}
                onChange={(e) => setType(e.target.value as SandboxDecisionType)}
                className="mt-1 min-h-[40px] w-full rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface)] px-2.5 text-sm text-[var(--aether-ink)]"
              >
                {DECISION_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sbx-cat" className="block text-xs text-[var(--aether-muted)]">Category</label>
              <select
                id="sbx-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface)] px-2.5 text-sm text-[var(--aether-ink)]"
              >
                {defaultCategories.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="sbx-amount" className="block text-xs text-[var(--aether-muted)]">
                {type === 'expense' || type === 'savings' ? 'Amount per month (₹)' : 'Total amount (₹)'}
              </label>
              <input
                id="sbx-amount"
                type="number"
                min={0}
                step={100}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface)] px-3 text-sm tabular-nums text-[var(--aether-ink)]"
              />
            </div>
            <div>
              <label htmlFor="sbx-months" className="block text-xs text-[var(--aether-muted)]">
                Duration (months)
              </label>
              <input
                id="sbx-months"
                type="number"
                min={1}
                max={60}
                value={months}
                onChange={(e) => setMonths(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface)] px-3 text-sm tabular-nums text-[var(--aether-ink)]"
              />
            </div>
          </div>

          {(type === 'purchase' || type === 'repayment') && Number(months) > 1 && (
            <div>
              <label htmlFor="sbx-interest" className="block text-xs text-[var(--aether-muted)]">
                Annual interest rate (% p.a.)
              </label>
              <input
                id="sbx-interest"
                type="number"
                min={0}
                max={48}
                step={0.5}
                value={interestPct}
                onChange={(e) => setInterestPct(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface)] px-3 text-sm tabular-nums text-[var(--aether-ink)]"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={liveDraft.amount <= 0}
            className={`aether-press min-h-[42px] w-full rounded-sm text-xs font-semibold disabled:opacity-50 ${pal.accentBtn}`}
          >
            Save scenario to compare
          </button>
        </form>

        {/* Live Outcome Preview */}
        <div className="xl:col-span-7 space-y-6">
          <div className="aether-plane rounded-sm p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] text-[var(--aether-muted)]">Live sandbox preview (not saved to ledger)</p>
                <h3 className="mt-0.5 font-display text-lg font-semibold text-[var(--aether-ink)]">
                  {liveOutcome.label}
                </h3>
              </div>
              <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${liveRisk.cls}`}>
                <LiveRiskIcon className="h-4 w-4" />
                {liveRisk.text}
              </span>
            </div>

            <p className="text-xs leading-relaxed text-[var(--aether-muted)]">{liveOutcome.explanation}</p>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 aether-hairline-t pt-4">
              <div>
                <p className="text-[11px] text-[var(--aether-muted)]">Day 30 cash</p>
                <p className="mt-0.5 text-base font-bold tabular-nums text-[var(--aether-ink)]">{formatINR(liveOutcome.day30Cash)}</p>
              </div>
              <div>
                <p className="text-[11px] text-[var(--aether-muted)]">Day 60 cash</p>
                <p className="mt-0.5 text-base font-bold tabular-nums text-[var(--aether-ink)]">{formatINR(liveOutcome.day60Cash)}</p>
              </div>
              <div>
                <p className="text-[11px] text-[var(--aether-muted)]">Day 90 cash</p>
                <p className="mt-0.5 text-base font-bold tabular-nums text-[var(--aether-ink)]">{formatINR(liveOutcome.day90Cash)}</p>
              </div>
              <div>
                <p className="text-[11px] text-[var(--aether-muted)]">Est. interest</p>
                <p className="mt-0.5 text-base font-bold tabular-nums text-[var(--aether-ink)]">{formatINR(liveOutcome.totalInterestOrCost)}</p>
              </div>
            </div>
          </div>

          {/* Comparison Chart */}
          {savedScenarios.length === 0 ? (
            <EmptyState
              icon={FlaskConical}
              title="Compare multiple decisions side by side"
              description="Save a scenario on the left to compare its 30-day and 90-day cash outcomes directly against your Actual Baseline."
              accent={pal.emptyAccent}
            />
          ) : (
            <div className="aether-plane rounded-sm p-5 space-y-5">
              <h3 className="text-sm font-semibold text-[var(--aether-ink)]">
                Actual Baseline vs saved scenarios
              </h3>
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--aether-line)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: 'var(--aether-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={(v: number) => formatINRCompact(v)} tick={{ fill: 'var(--aether-muted)', fontSize: 11 }} axisLine={false} tickLine={false} width={64} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => formatINR(Number(v))} />
                    <ReferenceLine y={0} stroke="var(--aether-danger)" />
                    <Bar dataKey="day30" name="Day 30 Cash" fill={pal.neutralHex} radius={[2, 2, 0, 0]} />
                    <Bar dataKey="day90" name="Day 90 Cash" fill={pal.scenarioHex} radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs tabular-nums">
                  <thead>
                    <tr className="aether-hairline-b text-[var(--aether-muted)]">
                      <th className="py-2 pe-3 font-medium">Scenario</th>
                      <th className="py-2 px-3 font-medium text-right">Day 30</th>
                      <th className="py-2 px-3 font-medium text-right">Day 90</th>
                      <th className="py-2 px-3 font-medium">Risk</th>
                      <th className="py-2 ps-3 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="aether-hairline-b">
                      <td className="py-2.5 pe-3 font-semibold text-[var(--aether-ink)]">Actual Baseline</td>
                      <td className="py-2.5 px-3 text-right text-[var(--aether-muted)]">{formatINR(baselineOutcome.day30Cash)}</td>
                      <td className="py-2.5 px-3 text-right text-[var(--aether-muted)]">{formatINR(baselineOutcome.day90Cash)}</td>
                      <td className="py-2.5 px-3 text-[var(--aether-muted)]">Baseline</td>
                      <td className="py-2.5 ps-3 text-right text-[var(--aether-muted)]">—</td>
                    </tr>
                    {savedWithOutcomes.map(({ input, outcome }) => {
                      const rk = riskDisplay(outcome.riskLevel);
                      return (
                        <tr key={input.id} className="aether-hairline-b">
                          <td className="py-2.5 pe-3 font-medium text-[var(--aether-ink)]">{input.label}</td>
                          <td className="py-2.5 px-3 text-right text-[var(--aether-ink)]">{formatINR(outcome.day30Cash)}</td>
                          <td className="py-2.5 px-3 text-right font-semibold text-[var(--aether-ink)]">{formatINR(outcome.day90Cash)}</td>
                          <td className={`py-2.5 px-3 font-medium ${rk.cls}`}>{rk.text}</td>
                          <td className="py-2.5 ps-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              {outcome.canConvertToReal && (
                                <button
                                  type="button"
                                  onClick={() => setPendingCommit(input)}
                                  className={`rounded-sm px-2.5 py-1 text-[11px] font-semibold ${pal.accentBtn}`}
                                >
                                  Convert to Real Transaction
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setSavedScenarios((prev) => prev.filter((x) => x.id !== input.id))}
                                aria-label={`Remove scenario ${input.label}`}
                                className="p-1 text-[var(--aether-muted)] hover:text-[var(--aether-danger)]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(pendingCommit)}
        title="Convert simulation to a real ledger entry?"
        body={
          pendingCommit
            ? `This will record a real ${pal.isBiz ? 'operating expense' : 'expense transaction'} of ${formatINR(pendingCommit.amount)} in "${pendingCommit.category}" for "${pendingCommit.label}" dated ${todayIso()}. Simulations never write to your ledger unless you confirm here.`
            : ''
        }
        confirmLabel={committing ? 'Recording…' : 'Confirm & Record'}
        onCancel={() => {
          if (!committing) setPendingCommit(null);
        }}
        onConfirm={() => {
          if (!pendingCommit || committing) return;
          const target = pendingCommit;
          setCommitting(true);
          onCommitRealTransaction({
            label: target.label,
            type: target.type,
            amount: target.amount,
            category: target.category,
            date: todayIso(),
          })
            .then(() => {
              setSavedScenarios((prev) => prev.filter((x) => x.id !== target.id));
              setPendingCommit(null);
            })
            .finally(() => setCommitting(false));
        }}
      />
    </div>
  );
};

// =====================================================================
// 5. FINANCIAL DNA PROFILE
// =====================================================================
interface FinancialDnaViewProps {
  workspace: WorkspaceKind;
  report: FinancialDnaReport;
  onPrimaryAction: () => void;
  primaryActionLabel: string;
}

export const FinancialDnaView: React.FC<FinancialDnaViewProps> = ({
  workspace,
  report,
  onPrimaryAction,
  primaryActionLabel,
}) => {
  const pal = useWorkspacePalette(workspace);

  const exportCsv = () => {
    const csv = buildSafeCsv(
      ['Month', 'Inflow (INR)', 'Outflow (INR)', 'Net (INR)', 'Rate (%)'],
      report.monthlyHistory.map((m) => [m.month, m.inflow, m.outflow, m.net, m.ratePct])
    );
    downloadCsvFile(`velyo-${workspace}-financial-dna-${todayIso()}.csv`, csv);
  };

  return (
    <div className="space-y-8">
      <div className="aether-hairline-b pb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className={`text-[11px] font-medium ${pal.accentText}`}>
            Behavioral profile · {report.dataWindowLabel}
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-[-0.025em] text-[var(--aether-ink)] sm:text-3xl">
            Financial DNA Profile
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-[var(--aether-muted)]">
            Evolving portrait of your financial habits built strictly from real recorded transactions, budgets, and consistency patterns.
          </p>
        </div>

        {report.hasSufficientData && report.monthlyHistory.length > 0 && (
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-sm border border-[var(--aether-line-strong)] px-3.5 text-xs font-medium text-[var(--aether-ink)] hover:bg-black/5 dark:hover:bg-white/5"
          >
            <Download className="h-3.5 w-3.5" /> Export monthly CSV
          </button>
        )}
      </div>

      {!report.hasSufficientData ? (
        <EmptyState
          icon={Sparkles}
          title={report.archetypeTitle}
          description={report.archetypeSummary}
          actionLabel={primaryActionLabel}
          onAction={onPrimaryAction}
          accent={pal.emptyAccent}
        />
      ) : (
        <>
          {/* Archetype headline */}
          <div className="aether-plane rounded-sm p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5 max-w-2xl">
              <p className={`text-[11px] font-medium ${pal.accentText}`}>Current archetype</p>
              <h3 className="font-display text-2xl font-bold tracking-[-0.02em] text-[var(--aether-ink)]">
                {report.archetypeTitle}
              </h3>
              <p className="text-sm leading-relaxed text-[var(--aether-muted)]">{report.archetypeSummary}</p>
            </div>
            {report.compositeIndicator !== null && (
              <div className="sm:text-right shrink-0">
                <p className="text-[11px] text-[var(--aether-muted)]">Habit balance index</p>
                <p className={`font-display text-4xl font-bold tabular-nums ${pal.accentText}`}>
                  {report.compositeIndicator}
                  <span className="text-base font-normal text-[var(--aether-muted)]">/100</span>
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
            {/* Radar Chart */}
            <div className="xl:col-span-6 aether-plane rounded-sm p-5">
              <h3 className="text-sm font-semibold text-[var(--aether-ink)] mb-3">Four behavioral dimensions</h3>
              <div className="h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={report.dimensions}>
                    <PolarGrid stroke="var(--aether-line-strong)" />
                    <PolarAngleAxis dataKey="label" tick={{ fill: 'var(--aether-muted)', fontSize: 11 }} />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                    <Radar
                      dataKey="value"
                      stroke={pal.scenarioHex}
                      fill={pal.scenarioHex}
                      fillOpacity={0.22}
                      strokeWidth={2}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Dimension Meters */}
            <div className="xl:col-span-6 aether-plane-soft rounded-sm p-5 flex flex-col justify-center space-y-5">
              {report.dimensions.map((d) => (
                <div key={d.key} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-[var(--aether-ink)]">{d.label}</span>
                    <span className="font-semibold tabular-nums text-[var(--aether-ink)]">{d.value}/100</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden bg-[var(--aether-line)]">
                    <div
                      className="h-full transition-all duration-500"
                      style={{ width: `${d.value}%`, backgroundColor: pal.scenarioHex }}
                    />
                  </div>
                  <p className="text-[11px] text-[var(--aether-muted)]">{d.detail}</p>
                </div>
              ))}
            </div>
          </div>

          {/* 6-month Evolution */}
          {report.monthlyHistory.length > 0 && (
            <div className="aether-plane rounded-sm p-5 space-y-4">
              <h3 className="text-sm font-semibold text-[var(--aether-ink)]">Monthly cash evolution</h3>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.monthlyHistory} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--aether-line)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: 'var(--aether-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={(v: number) => formatINRCompact(v)} tick={{ fill: 'var(--aether-muted)', fontSize: 11 }} axisLine={false} tickLine={false} width={64} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => formatINR(Number(v))} />
                    <ReferenceLine y={0} stroke="var(--aether-line-strong)" />
                    <Bar dataKey="inflow" name="Inflow" fill={pal.scenarioHex} radius={[2, 2, 0, 0]} />
                    <Bar dataKey="outflow" name="Outflow" fill={pal.neutralHex} radius={[2, 2, 0, 0]} />
                    <Bar dataKey="net" name="Net" fill={pal.conservativeHex} radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Recommendations */}
          {report.recommendations.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[var(--aether-ink)]">Actionable next steps</h3>
              <div className="divide-y divide-[var(--aether-line)] aether-hairline-t aether-hairline-b">
                {report.recommendations.map((rec, idx) => (
                  <p key={idx} className="py-3 text-sm text-[var(--aether-muted)]">
                    <span className={`font-semibold me-2 ${pal.accentText}`}>0{idx + 1}</span>
                    {rec}
                  </p>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
