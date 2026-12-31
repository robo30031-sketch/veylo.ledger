import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Download,
  ListOrdered,
  Moon,
  Pause,
  Pencil,
  PieChart as PieChartIcon,
  Play,
  Plus,
  Repeat,
  Search,
  Sun,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import {
  DateRangeKey,
  Language,
  OrliMessage,
  OrliProposedEntry,
  PaymentModePersonal,
  PersonalBill,
  PersonalBudget,
  PersonalGoal,
  PersonalProfile,
  PersonalRecurring,
  PersonalTransaction,
} from '../types/models';
import { AppText, getLanguageMeta } from '../i18n/appText';
import { LanguageSelector } from './LanguageSelector';
import {
  buildSafeCsv,
  computeCategoryBreakdown,
  computePersonalBudgetUsage,
  computePersonalCashFlowSeries,
  computePersonalSummary,
  downloadCsvFile,
  filterByDateRange,
  getPreviousPeriodDates,
} from '../utils/calculations';
import { answerPersonalOrliLocal, buildPersonalOrliContext } from '../utils/orliIsolated';
import {
  buildPersonalInsights,
  computePersonalPulse,
  getRotatedGreeting,
} from '../utils/nexusInsights';
import { daysBetweenIso, formatINR, formatShortDate, todayIso } from '../utils/format';
import {
  addPersonalBill,
  addPersonalGoal,
  addPersonalRecurring,
  addPersonalTransaction,
  confirmPostRecurringAtomic,
  contributePersonalGoal,
  deletePersonalBudget,
  deletePersonalGoal,
  deletePersonalTransaction,
  markPersonalBillPaidAtomic,
  reversePersonalBillPaymentAtomic,
  savePersonalOrliMessage,
  togglePersonalRecurring,
  updatePersonalTransaction,
  upsertPersonalBudget,
} from '../services/personalRepo';
import { EmptyState } from './EmptyState';
import { OrliDrawer } from './OrliDrawer';
import { ConfirmModal } from './ConfirmModal';
import { AnimatedNumber } from './AnimatedNumber';
import { CommandCenter, CommandItem } from './CommandCenter';
import { GuidedTourModal, TourStep } from './GuidedTourModal';
import { AetherAwaken, MagneticButton } from './AetherMotion';
import { AetherOrliSymbol } from './AetherOrliSymbol';
import { AetherSpatialRail, RailGlyphs, SpatialNavItem } from './AetherSpatialRail';
import {
  AetherCommitmentTimeline,
  AetherFinancialPulse,
  AetherFlowStreams,
  AetherGoalStructures,
  AetherRadialMap,
  CommitmentItem,
} from './AetherVisualizations';

import {
  buildPersonalInvestigationContext,
  computeFinancialDnaPersonal,
  computePersonalFutureProjection,
  runLedgerGuardianPersonal,
  runLocalPersonalInvestigation,
} from '../utils/intelligenceEngine';
import {
  DecisionSandboxView,
  FinancialDnaView,
  FutureSimulatorView,
  LedgerGuardianView,
  VeyloIntelligenceView,
} from './IntelligenceSuite';

export type PersonalSection =
  | 'dashboard'
  | 'transactions'
  | 'budgets'
  | 'goals'
  | 'bills'
  | 'recurring'
  | 'reports'
  | 'planner'
  | 'future'
  | 'guardian'
  | 'intelligence'
  | 'sandbox'
  | 'dna'
  | 'simple';

interface PersonalAppProps {
  uid: string;
  profile: PersonalProfile;
  language: Language;
  theme: 'dark' | 'light';
  t: AppText;
  section: PersonalSection;
  transactions: PersonalTransaction[];
  budgets: PersonalBudget[];
  goals: PersonalGoal[];
  bills: PersonalBill[];
  recurring: PersonalRecurring[];
  orliMessages: OrliMessage[];
  onNavigateSection: (s: PersonalSection) => void;
  onRefresh: () => Promise<void>;
  onChangeLanguage: (code: string) => void;
  onToggleTheme: () => void;
  onBackToEntry: () => void;
  onLogout: () => Promise<void>;
  onDeleteWorkspace: () => Promise<void>;
}

const PERSONAL_CATEGORIES = [
  'Groceries',
  'Housing',
  'Transport',
  'Utilities',
  'Health',
  'Education',
  'Family',
  'Income',
  'Daily Earnings',
  'Other',
];

export const PersonalApp: React.FC<PersonalAppProps> = ({
  uid,
  profile,
  language,
  theme,
  t,
  section,
  transactions,
  budgets,
  goals,
  bills,
  recurring,
  orliMessages,
  onNavigateSection,
  onRefresh,
  onChangeLanguage,
  onToggleTheme,
  onBackToEntry,
  onLogout,
  onDeleteWorkspace,
}) => {
  const refDate = todayIso();
  const isDark = theme === 'dark';
  const [dateRange, setDateRange] = useState<DateRangeKey>('30d');
  const [orliOpen, setOrliOpen] = useState(false);
  const [orliPreset, setOrliPreset] = useState<string | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);

  // Filters for Transactions
  const [txSearch, setTxSearch] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [txCatFilter, setTxCatFilter] = useState<string>('all');
  const [txSortDesc, setTxSortDesc] = useState(true);
  const [txPage, setTxPage] = useState(1);

  // Modal / form state
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<PersonalTransaction | null>(null);
  const [txType, setTxType] = useState<'income' | 'expense'>('income');
  const [txAmount, setTxAmount] = useState('');
  const [txCat, setTxCat] = useState('Income');
  const [txDesc, setTxDesc] = useState('');
  const [txDate, setTxDate] = useState(refDate);
  const [txMode, setTxMode] = useState<PaymentModePersonal>('UPI');

  // Budget form
  const [budCat, setBudCat] = useState('Groceries');
  const [budLimit, setBudLimit] = useState('');

  // Goal form
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalDate, setGoalDate] = useState(refDate);
  const [contribAmounts, setContribAmounts] = useState<Record<string, string>>({});

  // Bill form
  const [billTitle, setBillTitle] = useState('');
  const [billCat, setBillCat] = useState('Utilities');
  const [billAmount, setBillAmount] = useState('');
  const [billDue, setBillDue] = useState(refDate);

  // Recurring form
  const [recTitle, setRecTitle] = useState('');
  const [recType, setRecType] = useState<'income' | 'expense'>('expense');
  const [recAmount, setRecAmount] = useState('');
  const [recCat, setRecCat] = useState('Housing');
  const [recFreq, setRecFreq] = useState<'daily' | 'weekly' | 'monthly'>('monthly');
  const [recNext, setRecNext] = useState(refDate);
  const [recMode, setRecMode] = useState<PaymentModePersonal>('Bank');

  // Confirmations
  const [deleteTxTarget, setDeleteTxTarget] = useState<PersonalTransaction | null>(null);
  const [confirmRecPost, setConfirmRecPost] = useState<PersonalRecurring | null>(null);
  const [confirmDeleteWs, setConfirmDeleteWs] = useState(false);

  // Global Ctrl+K / Cmd+K shortcut for Command Center
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  const summary = useMemo(
    () => computePersonalSummary({ transactions, goals, bills, recurring, range: dateRange, referenceDate: refDate }),
    [transactions, goals, bills, recurring, dateRange, refDate]
  );

  const cashFlowSeries = useMemo(
    () => computePersonalCashFlowSeries(transactions, dateRange, refDate),
    [transactions, dateRange, refDate]
  );

  const expenseBreakdown = useMemo(() => {
    const ranged = filterByDateRange(transactions, dateRange, refDate).filter((tx) => tx.type === 'expense');
    return computeCategoryBreakdown(ranged.map((tx) => ({ category: tx.category, amount: tx.amount })));
  }, [transactions, dateRange, refDate]);

  const budgetUsage = useMemo(
    () => computePersonalBudgetUsage(budgets, transactions, dateRange, refDate),
    [budgets, transactions, dateRange, refDate]
  );

  const prevPeriodSummary = useMemo(() => {
    const prev = getPreviousPeriodDates(transactions, dateRange, refDate);
    return {
      income: prev.filter((x) => x.type === 'income').reduce((s, x) => s + x.amount, 0),
      expenses: prev.filter((x) => x.type === 'expense').reduce((s, x) => s + x.amount, 0),
    };
  }, [transactions, dateRange, refDate]);

  const pulseData = useMemo(
    () =>
      computePersonalPulse({
        income: summary.income,
        expenses: summary.expenses,
        goalSaved: summary.goalSaved,
        cashBalance: summary.totalCashBalance,
      }),
    [summary.income, summary.expenses, summary.goalSaved, summary.totalCashBalance]
  );

  const insights = useMemo(
    () =>
      buildPersonalInsights({
        income: summary.income,
        expenses: summary.expenses,
        prevIncome: prevPeriodSummary.income,
        prevExpenses: prevPeriodSummary.expenses,
        budgetUsage,
        bills,
        goals,
        referenceDate: refDate,
      }),
    [summary.income, summary.expenses, prevPeriodSummary, budgetUsage, bills, goals, refDate]
  );

  const hasPersonalData = transactions.length > 0 || bills.length > 0 || goals.length > 0 || budgets.length > 0;
  const greeting = useMemo(
    () => getRotatedGreeting(profile.displayName, 'personal', language, hasPersonalData),
    [profile.displayName, language, hasPersonalData]
  );

  const upcomingCommitments = useMemo<CommitmentItem[]>(() => {
    const list: CommitmentItem[] = [];
    for (const b of bills) {
      if (b.status !== 'upcoming') continue;
      const days = daysBetweenIso(refDate, b.dueDate);
      list.push({
        id: `bill-${b.id}`,
        title: b.title,
        subtitle: b.category,
        dateLabel: days < 0 ? `Overdue ${Math.abs(days)}d` : days === 0 ? 'Due today' : formatShortDate(b.dueDate, language),
        amountLabel: formatINR(b.amount),
        urgent: days <= 5,
        actionLabel: 'Mark paid',
        onAction: () => {
          void runAction(() => markPersonalBillPaidAtomic(uid, b, 'UPI').then(() => undefined), 'Bill marked paid');
        },
        details: [
          { label: 'Category', value: b.category },
          { label: 'Due', value: b.dueDate },
          { label: 'Amount', value: formatINR(b.amount) },
        ],
      });
    }
    for (const r of recurring) {
      if (!r.active) continue;
      list.push({
        id: `rec-${r.id}`,
        title: r.title,
        subtitle: `${r.frequency} · ${r.category}`,
        dateLabel: formatShortDate(r.nextDueDate, language),
        amountLabel: `${r.type === 'income' ? '+' : '-'}${formatINR(r.amount)}`,
        urgent: r.type === 'expense' && daysBetweenIso(refDate, r.nextDueDate) <= 3,
        actionLabel: 'Post entry',
        onAction: () => setConfirmRecPost(r),
        details: [
          { label: 'Cadence', value: r.frequency },
          { label: 'Mode', value: r.paymentMode },
          { label: 'Next date', value: r.nextDueDate },
        ],
      });
    }
    return list.slice(0, 8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bills, recurring, refDate, language, uid]);

  const filteredTx = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return filterByDateRange(transactions, dateRange, refDate)
      .filter((tx) => (txTypeFilter === 'all' ? true : tx.type === txTypeFilter))
      .filter((tx) => (txCatFilter === 'all' ? true : tx.category === txCatFilter))
      .filter((tx) => (!q ? true : tx.description.toLowerCase().includes(q) || tx.category.toLowerCase().includes(q)))
      .sort((a, b) => (txSortDesc ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
  }, [transactions, dateRange, refDate, txTypeFilter, txCatFilter, txSearch, txSortDesc]);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filteredTx.length / pageSize));
  const pagedTx = filteredTx.slice((txPage - 1) * pageSize, txPage * pageSize);

  const orliContext = useMemo(
    () =>
      buildPersonalOrliContext({
        transactions,
        goals,
        bills,
        recurring,
        displayName: profile.displayName,
      }),
    [transactions, goals, bills, recurring, profile.displayName]
  );

  const openNewTx = (type: 'income' | 'expense', category?: string) => {
    setEditingTx(null);
    setTxType(type);
    setTxCat(category || (type === 'income' ? 'Income' : 'Groceries'));
    setTxAmount('');
    setTxDesc('');
    setTxDate(refDate);
    setTxMode('UPI');
    setActionError('');
    setTxModalOpen(true);
  };

  const openEditTx = (tx: PersonalTransaction) => {
    setEditingTx(tx);
    setTxType(tx.type);
    setTxCat(tx.category);
    setTxAmount(String(tx.amount));
    setTxDesc(tx.description);
    setTxDate(tx.date);
    setTxMode(tx.paymentMode);
    setActionError('');
    setTxModalOpen(true);
  };

  const runAction = async (fn: () => Promise<void>, successMessage?: string) => {
    if (busy) return;
    setActionError('');
    setBusy(true);
    try {
      await fn();
      await onRefresh();
      if (successMessage) showToast(successMessage);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to save changes. Please retry.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveTx = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(txAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setActionError('Enter a valid amount greater than ₹0.');
      return;
    }
    if (!txDesc.trim()) {
      setActionError('Enter a short description.');
      return;
    }
    await runAction(async () => {
      if (editingTx) {
        await updatePersonalTransaction(uid, editingTx.id, {
          type: txType,
          amount: amt,
          category: txCat,
          description: txDesc.trim(),
          date: txDate,
          paymentMode: txMode,
        });
      } else {
        await addPersonalTransaction(uid, {
          type: txType,
          amount: amt,
          category: txCat,
          description: txDesc.trim(),
          date: txDate,
          paymentMode: txMode,
        });
      }
      setTxModalOpen(false);
    }, editingTx ? 'Transaction updated' : 'Entry saved to Personal ledger');
  };

  const handleExportCsv = () => {
    const csv = buildSafeCsv(
      ['Date', 'Type', 'Category', 'Description', 'Payment Mode', 'Amount (INR)'],
      filteredTx.map((tx) => [tx.date, tx.type, tx.category, tx.description, tx.paymentMode, tx.amount])
    );
    downloadCsvFile(`velyo-personal-${refDate}.csv`, csv);
    showToast('CSV exported');
  };

  const guardianFindings = useMemo(
    () =>
      runLedgerGuardianPersonal({
        transactions,
        budgets,
        bills,
        referenceDate: refDate,
      }),
    [transactions, budgets, bills, refDate]
  );

  const dnaReport = useMemo(
    () =>
      computeFinancialDnaPersonal({
        transactions,
        budgets,
        bills,
        goals,
        guardianCount: guardianFindings.length,
        referenceDate: refDate,
      }),
    [transactions, budgets, bills, goals, guardianFindings.length, refDate]
  );

  const investigationCtx = useMemo(
    () =>
      buildPersonalInvestigationContext({
        transactions,
        bills,
        goals,
        budgets,
        referenceDate: refDate,
      }),
    [transactions, bills, goals, budgets, refDate]
  );

  const spatialItems: SpatialNavItem[] = useMemo(
    () => [
      { id: 'dashboard', label: t.pDashboard, description: 'Balance, streams, and commitments', group: 'Overview', symbol: <RailGlyphs.Horizon /> },
      { id: 'transactions', label: t.pTransactions, description: 'Searchable income & expense ledger', group: 'Overview', symbol: <RailGlyphs.Ledger /> },
      { id: 'budgets', label: t.pBudgets, description: 'Monthly limits per category', group: 'Planning', symbol: <RailGlyphs.Bands /> },
      { id: 'goals', label: t.pGoals, description: 'Target-based savings structures', group: 'Planning', symbol: <RailGlyphs.Steps /> },
      {
        id: 'bills',
        label: t.pBills,
        description: 'Scheduled obligations and payments',
        group: 'Planning',
        symbol: <RailGlyphs.Orbit />,
        badgeCount: bills.filter((b) => b.status === 'upcoming').length,
      },
      { id: 'recurring', label: t.pRecurring, description: 'Repeating salary, rent, and plans', group: 'Planning', symbol: <RailGlyphs.Flow /> },
      { id: 'reports', label: t.pReports, description: 'Period comparisons and CSV export', group: 'Insights', symbol: <RailGlyphs.Pulse /> },
      { id: 'planner', label: t.pPlanner, description: '30-day forward cash projection', group: 'Insights', symbol: <RailGlyphs.Compass /> },
      { id: 'future', label: 'Future Simulator', description: '30/60/90-day scenario curves', group: 'Intelligence', symbol: <RailGlyphs.Forecast /> },
      {
        id: 'guardian',
        label: 'Ledger Guardian',
        description: 'Read-only anomaly & duplicate monitor',
        group: 'Intelligence',
        symbol: <RailGlyphs.Guardian />,
        badgeCount: guardianFindings.length,
      },
      { id: 'intelligence', label: 'Veylo Intelligence', description: 'Groq investigation & period analysis', group: 'Intelligence', symbol: <RailGlyphs.Investigate /> },
      { id: 'sandbox', label: 'Decision Sandbox', description: 'Isolated purchase & EMI simulator', group: 'Intelligence', symbol: <RailGlyphs.Sandbox /> },
      { id: 'dna', label: 'Financial DNA', description: 'Behavioral habits & monthly evolution', group: 'Intelligence', symbol: <RailGlyphs.Dna /> },
    ],
    [t, bills, guardianFindings.length]
  );

  const commandItems = useMemo<CommandItem[]>(
    () => [
      ...spatialItems.map((it) => ({
        id: `nav-${it.id}`,
        group: 'Destinations',
        label: it.label,
        subtitle: it.description,
        onSelect: () => onNavigateSection(it.id as PersonalSection),
      })),
      {
        id: 'act-income',
        group: 'Quick actions',
        label: t.moneyReceived,
        subtitle: 'Record new income',
        onSelect: () => openNewTx('income', 'Daily Earnings'),
      },
      {
        id: 'act-expense',
        group: 'Quick actions',
        label: t.moneySpent,
        subtitle: 'Record new expense',
        onSelect: () => openNewTx('expense', 'Groceries'),
      },
      {
        id: 'act-simple',
        group: 'Modes',
        label: section === 'simple' ? t.fullDashboard : t.simpleMode,
        onSelect: () => onNavigateSection(section === 'simple' ? 'dashboard' : 'simple'),
      },
      {
        id: 'act-export',
        group: 'Reports',
        label: 'Export transactions CSV',
        onSelect: handleExportCsv,
      },
      ...transactions.slice(0, 12).map((tx) => ({
        id: `tx-${tx.id}`,
        group: 'Transactions',
        label: tx.description,
        subtitle: `${tx.category} · ${formatINR(tx.amount)}`,
        keywords: `${tx.category} ${tx.paymentMode} ${tx.date}`,
        onSelect: () => {
          setTxSearch(tx.description);
          onNavigateSection('transactions');
        },
      })),
      ...goals.map((g) => ({
        id: `goal-${g.id}`,
        group: 'Savings goals',
        label: g.name,
        subtitle: `${formatINR(g.currentAmount)} of ${formatINR(g.targetAmount)}`,
        onSelect: () => onNavigateSection('goals'),
      })),
      ...bills.map((b) => ({
        id: `bill-${b.id}`,
        group: 'Bills',
        label: b.title,
        subtitle: `${formatINR(b.amount)} · ${b.status}`,
        onSelect: () => onNavigateSection('bills'),
      })),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [spatialItems, transactions, goals, bills, section, t]
  );

  const tourSteps: TourStep[] = [
    {
      title: 'Spatial navigation rail',
      description: 'Hover or click the slim left rail to reveal every Personal view with its description. Press Ctrl+K / ⌘K anytime to jump directly.',
      actionLabel: 'Open ledger',
      onAction: () => onNavigateSection('transactions'),
    },
    {
      title: 'Living financial streams',
      description: 'Your dashboard stays strictly at ₹0 until you record real entries. Once added, your income and expense streams flow dynamically from your saved records.',
      actionLabel: 'Add income',
      onAction: () => openNewTx('income', 'Daily Earnings'),
    },
    {
      title: 'Orli intelligence workspace',
      description: 'Click the geometric Orli symbol in the header or rail to ask questions about your Personal records. Orli always asks before saving any entry.',
      actionLabel: 'Open Orli',
      onAction: () => setOrliOpen(true),
    },
  ];

  const isSimple = section === 'simple';
  const inputCls =
    'min-h-[44px] w-full rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface-soft)] px-3.5 text-sm text-[var(--aether-ink)] focus:outline-none';
  const selectCls =
    'min-h-[44px] w-full rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface-soft)] px-3 text-sm text-[var(--aether-ink)] focus:outline-none';

  const dateFormatted = new Date().toLocaleDateString(getLanguageMeta(language).locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const formatDelta = (curr: number, prev: number) => {
    if (prev <= 0) return curr > 0 ? 'First recorded period' : 'No prior period data';
    const pct = Math.round(((curr - prev) / prev) * 100);
    return `${pct >= 0 ? '+' : ''}${pct}% vs prior period`;
  };

  return (
    <div className="relative min-h-screen bg-[var(--aether-bg)] text-[var(--aether-ink)]">
      {/* Subtle lightweight atmosphere */}
      <div className="pointer-events-none fixed inset-0 aether-atmosphere-personal opacity-75" aria-hidden="true" />

      {/* Reinvented Slim Spatial Navigation Rail */}
      <AetherSpatialRail
        workspace="personal"
        workspaceName={profile.displayName}
        workspaceMeta={`${t.personal} · ${profile.currency}`}
        activeId={section}
        items={spatialItems}
        mobilePrimaryIds={['dashboard', 'transactions', 'bills', 'goals']}
        theme={theme}
        language={language}
        extraAction={{
          label: isSimple ? t.fullDashboard : t.simpleMode,
          description: isSimple ? 'Return to full AETHER overview' : 'Large buttons for quick entry',
          onClick: () => onNavigateSection(isSimple ? 'dashboard' : 'simple'),
        }}
        onSelect={(id) => onNavigateSection(id as PersonalSection)}
        onGoDashboard={() => onNavigateSection('dashboard')}
        onOpenOrli={() => setOrliOpen(true)}
        onOpenTour={() => setTourOpen(true)}
        onToggleTheme={onToggleTheme}
        onChangeLanguage={onChangeLanguage}
        onBackToEntry={onBackToEntry}
        onLogout={() => void onLogout()}
      />

      {/* Main Spatial Viewport */}
      <div className="relative z-10 flex min-h-screen flex-col lg:ps-[64px]">
        {/* Minimal Architectural Command Header */}
        <header className="print:hidden sticky top-0 z-30 flex h-[60px] items-center justify-between gap-4 border-b border-[var(--aether-line)] bg-[var(--aether-bg)]/90 px-4 backdrop-blur-sm md:px-8 lg:px-10">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigateSection('dashboard')}
              className="truncate font-display text-sm font-semibold tracking-tight text-[var(--aether-ink)] whitespace-nowrap"
            >
              {t.personal}
            </button>
            <span className="hidden text-[var(--aether-line-strong)] sm:inline" aria-hidden="true">/</span>
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="hidden sm:inline-flex min-h-[34px] items-center gap-2 rounded-sm border border-[var(--aether-line)] bg-[var(--aether-surface)] px-3 text-xs text-[var(--aether-muted)] transition-colors hover:border-[var(--aether-line-strong)] hover:text-[var(--aether-ink)] whitespace-nowrap"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Search or jump</span>
              <kbd className="font-mono text-[10px] opacity-70">⌘K</kbd>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden md:flex items-center border border-[var(--aether-line)] bg-[var(--aether-surface)]">
              {(['7d', '30d', '90d', 'all'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setDateRange(k)}
                  className={`min-h-[32px] px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    dateRange === k
                      ? 'bg-[#2453D6] text-white dark:bg-[#4D7CFF]'
                      : 'text-[var(--aether-muted)] hover:text-[var(--aether-ink)]'
                  }`}
                >
                  {k === '7d' ? t.dateRange7d : k === '30d' ? t.dateRange30d : k === '90d' ? t.dateRange90d : t.dateRangeAll}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex h-[34px] w-[34px] items-center justify-center rounded-sm border border-[var(--aether-line)] bg-[var(--aether-surface)] text-[var(--aether-ink)] hover:border-[var(--aether-line-strong)]"
            >
              {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
            <div className="hidden sm:block">
              <LanguageSelector value={language} onChange={onChangeLanguage} compact />
            </div>
            <button
              type="button"
              onClick={() => setOrliOpen(true)}
              aria-label="Open Orli intelligence"
              className="aether-press inline-flex min-h-[34px] items-center gap-2 rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface)] pl-1.5 pr-3 text-xs font-medium text-[var(--aether-ink)] hover:border-[#4D7CFF] whitespace-nowrap"
            >
              <AetherOrliSymbol accent="personal" size={24} active={orliOpen} />
              <span>Orli</span>
            </button>
          </div>
        </header>

        <main className="aether-route-in mx-auto w-full max-w-[1380px] flex-1 px-4 py-7 pb-24 md:px-8 lg:px-12 lg:pb-14">
          {actionError && (
            <div role="alert" className="mb-5 flex items-center justify-between gap-3 border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-700 dark:text-red-300">
              <span>{actionError}</span>
              <button type="button" onClick={() => setActionError('')} aria-label="Dismiss error" className="p-1">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Mobile Date Filter */}
          <div className="mb-6 flex items-center gap-1 overflow-x-auto md:hidden">
            {(['7d', '30d', '90d', 'all'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setDateRange(k)}
                className={`min-h-[32px] rounded-sm px-3 text-xs font-medium whitespace-nowrap ${
                  dateRange === k
                    ? 'bg-[#2453D6] text-white dark:bg-[#4D7CFF]'
                    : 'border border-[var(--aether-line)] bg-[var(--aether-surface)] text-[var(--aether-muted)]'
                }`}
              >
                {k === '7d' ? t.dateRange7d : k === '30d' ? t.dateRange30d : k === '90d' ? t.dateRange90d : t.dateRangeAll}
              </button>
            ))}
          </div>

          {/* SIMPLE MODE */}
          {section === 'simple' && (
            <div className="mx-auto max-w-2xl space-y-8 py-4">
              <div className="flex items-end justify-between border-b border-[var(--aether-line)] pb-5">
                <div>
                  <p className="text-xs font-medium text-[#2453D6] dark:text-[#4D7CFF]">{t.personal}</p>
                  <h1 className="mt-1 text-3xl font-bold tracking-[-0.025em] text-[var(--aether-ink)]">{t.simpleMode}</h1>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateSection('dashboard')}
                  className="text-xs font-semibold text-[var(--aether-muted)] underline underline-offset-4 hover:text-[var(--aether-ink)]"
                >
                  {t.fullDashboard}
                </button>
              </div>
              <div className="py-6 text-center">
                <p className="text-xs text-[var(--aether-muted)]">Available balance</p>
                <p className="mt-2 font-mono text-5xl font-bold tracking-tight tabular-nums text-[var(--aether-ink)] sm:text-6xl">
                  <AnimatedNumber value={summary.totalCashBalance} />
                </p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <MagneticButton
                  type="button"
                  onClick={() => openNewTx('income', 'Daily Earnings')}
                  className="flex min-h-[140px] flex-col items-center justify-center gap-3 rounded-sm bg-[#046C4E] p-6 text-white hover:bg-[#03543D] dark:bg-[#18D39E] dark:text-[#060A12]"
                >
                  <ArrowDownLeft className="h-8 w-8" />
                  <span className="font-display text-xl font-semibold">{t.moneyReceived}</span>
                </MagneticButton>
                <MagneticButton
                  type="button"
                  onClick={() => openNewTx('expense', 'Groceries')}
                  className="flex min-h-[140px] flex-col items-center justify-center gap-3 rounded-sm bg-[#2453D6] p-6 text-white hover:bg-[#1d44b4] dark:bg-[#4D7CFF]"
                >
                  <ArrowUpRight className="h-8 w-8" />
                  <span className="font-display text-xl font-semibold">{t.moneySpent}</span>
                </MagneticButton>
              </div>
            </div>
          )}

          {/* AETHER PERSONAL DASHBOARD (No 4-card row!) */}
          {section === 'dashboard' && (
            <div className="space-y-12">
              {/* Zone 0: Immersive Welcome Environment & Editorial Balance Centerpiece */}
              <AetherAwaken className="relative overflow-hidden border-b border-[var(--aether-line)] pb-10">
                <div className="grid grid-cols-1 items-end gap-8 lg:grid-cols-12">
                  <div className="lg:col-span-7">
                    <p className="text-xs text-[var(--aether-muted)]">
                      {dateFormatted} · {profile.displayName}
                    </p>
                    <h1 className="mt-2 text-2xl font-bold tracking-[-0.025em] text-[var(--aether-ink)] sm:text-3xl">
                      {greeting.headline}
                    </h1>
                    <div className="mt-6">
                      <p className="text-xs font-medium text-[#2453D6] dark:text-[#4D7CFF]">
                        Available balance · {dateRange.toUpperCase()} net{' '}
                        <span className="font-mono tabular-nums">{formatINR(summary.netCashFlow, true)}</span>
                      </p>
                      <p
                        className="mt-2 font-mono font-bold tracking-[-0.04em] leading-none tabular-nums text-[var(--aether-ink)]"
                        style={{ fontSize: 'clamp(2.5rem, 5.4vw, 4.5rem)' }}
                      >
                        <AnimatedNumber value={summary.totalCashBalance} />
                      </p>
                      <p className="mt-3 max-w-lg text-xs leading-relaxed text-[var(--aether-muted)]">
                        {greeting.message}
                      </p>
                    </div>
                  </div>

                  {/* Right Side: Subtle Architectural Horizon Graphic + Quick Entry Actions */}
                  <div className="flex flex-col items-start justify-end gap-5 lg:col-span-5 lg:items-end">
                    <div className="hidden w-full max-w-[340px] lg:block" aria-hidden="true">
                      <svg viewBox="0 0 340 60" className="h-[54px] w-full">
                        <path
                          d="M0 44 Q60 12 120 34 T240 22 T340 10"
                          fill="none"
                          stroke="#4D7CFF"
                          strokeOpacity="0.45"
                          strokeWidth="1.5"
                          className="aether-line-draw"
                        />
                        <path
                          d="M0 52 Q90 36 180 46 T340 30"
                          fill="none"
                          stroke="#8F75FF"
                          strokeOpacity="0.35"
                          strokeWidth="1.2"
                          strokeDasharray="4 6"
                        />
                        <circle cx="240" cy="22" r="3" fill="#18D39E" />
                      </svg>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <MagneticButton
                        type="button"
                        onClick={() => openNewTx('income', 'Daily Earnings')}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-sm bg-[#2453D6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1d44b4] dark:bg-[#4D7CFF] whitespace-nowrap"
                      >
                        <ArrowDownLeft className="h-3.5 w-3.5" />
                        {t.moneyReceived}
                      </MagneticButton>
                      <MagneticButton
                        type="button"
                        onClick={() => openNewTx('expense', 'Groceries')}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface)] px-4 py-2 text-xs font-semibold text-[var(--aether-ink)] hover:border-[#4D7CFF] whitespace-nowrap"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                        {t.moneySpent}
                      </MagneticButton>
                    </div>
                    <p className="font-mono text-[11px] tabular-nums text-[var(--aether-muted)]">
                      {formatDelta(summary.income, prevPeriodSummary.income)} · Savings{' '}
                      <span className="text-[var(--aether-ink)]">{formatINR(summary.goalSaved)}</span>
                    </p>
                  </div>
                </div>
              </AetherAwaken>

              {/* Zone A & B/C: Living Income/Expense Streams + Financial Pulse */}
              <AetherAwaken delay={1} className="grid grid-cols-1 gap-10 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <AetherFlowStreams
                    title={`Income & expense streams · ${dateRange.toUpperCase()}`}
                    inflowLabel="Income stream"
                    outflowLabel="Expense stream"
                    inflowTotal={summary.income}
                    outflowTotal={summary.expenses}
                    points={cashFlowSeries.map((pt) => ({
                      label: pt.label,
                      inflow: pt.inflow,
                      outflow: pt.outflow,
                    }))}
                    accent="personal"
                    onExploreInflow={() => {
                      setTxTypeFilter('income');
                      onNavigateSection('transactions');
                    }}
                    onExploreOutflow={() => {
                      setTxTypeFilter('expense');
                      onNavigateSection('transactions');
                    }}
                  />
                </div>
                <div className="border-t border-[var(--aether-line)] pt-6 lg:col-span-5 lg:border-t-0 lg:border-l lg:pl-10 lg:pt-0">
                  <AetherFinancialPulse
                    data={pulseData}
                    accent="personal"
                    onSegmentSelect={(target) => {
                      if (target === 'income') {
                        setTxTypeFilter('income');
                        onNavigateSection('transactions');
                      } else if (target === 'expense') {
                        setTxTypeFilter('expense');
                        onNavigateSection('transactions');
                      } else {
                        onNavigateSection('goals');
                      }
                    }}
                    onEmptyAction={() => openNewTx('income', 'Daily Earnings')}
                    emptyActionLabel="Log first income"
                  />
                </div>
              </AetherAwaken>

              {/* Zone D & E: Radial Spending Map + Upcoming Commitments Timeline */}
              <AetherAwaken delay={2} className="grid grid-cols-1 gap-10 border-t border-[var(--aether-line)] pt-10 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <AetherRadialMap
                    title="Spending map"
                    subtitle="Select any arc or category to filter transactions"
                    items={expenseBreakdown.map((b) => ({ name: b.category, value: b.amount }))}
                    accent="personal"
                    emptyLabel="Record an expense to illuminate category distribution."
                    onSelectCategory={(cat) => {
                      setTxTypeFilter('expense');
                      setTxCatFilter(cat);
                      onNavigateSection('transactions');
                    }}
                  />
                </div>
                <div className="lg:col-span-7">
                  <AetherCommitmentTimeline
                    title="Upcoming commitments"
                    subtitle="Unpaid bills and active recurring schedules"
                    items={upcomingCommitments}
                    emptyMessage="No bills or recurring schedules pending. Add one from Bills or Recurring."
                    accent="personal"
                  />
                </div>
              </AetherAwaken>

              {/* Zone F: Contextual Financial Insights Strip */}
              <section className="border-t border-[var(--aether-line)] pt-10" aria-label="Financial insights">
                <div className="mb-5 flex items-baseline justify-between gap-4">
                  <p className="text-xs font-medium text-[var(--aether-muted)]">Contextual insights</p>
                  <button
                    type="button"
                    onClick={() => setOrliOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2453D6] hover:underline dark:text-[#4D7CFF]"
                  >
                    Discuss with Orli <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                  {insights.map((ins) => (
                    <div
                      key={ins.id}
                      className="flex flex-col justify-between border-t border-[var(--aether-line-strong)] pt-4"
                    >
                      <div>
                        <p
                          className={`text-[11px] font-medium ${
                            ins.tone === 'warning'
                              ? 'text-[#B45309] dark:text-[#F5A623]'
                              : ins.tone === 'positive'
                                ? 'text-[#046C4E] dark:text-[#18D39E]'
                                : 'text-[#2453D6] dark:text-[#4D7CFF]'
                          }`}
                        >
                          {ins.tone === 'warning' ? 'Needs attention' : ins.tone === 'positive' ? 'On track' : 'Observation'}
                        </p>
                        <h3 className="mt-1.5 font-display text-base font-semibold text-[var(--aether-ink)]">
                          {ins.title}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--aether-muted)]">{ins.reason}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (ins.target === 'transactions:expense') {
                            setTxTypeFilter('expense');
                            onNavigateSection('transactions');
                          } else if (ins.target === 'action:income') {
                            openNewTx('income', 'Daily Earnings');
                          } else if (['budgets', 'bills', 'goals', 'reports', 'planner'].includes(ins.target)) {
                            onNavigateSection(ins.target as PersonalSection);
                          }
                        }}
                        className="mt-4 inline-flex w-fit items-center gap-1 text-xs font-semibold text-[var(--aether-ink)] underline underline-offset-4 hover:opacity-80"
                      >
                        {ins.actionLabel} <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              {/* Compact Goal Structures Band (only when goals exist) */}
              {goals.length > 0 && (
                <section className="border-t border-[var(--aether-line)] pt-10">
                  <div className="mb-5 flex items-baseline justify-between">
                    <p className="text-xs font-medium text-[var(--aether-muted)]">Savings structures</p>
                    <button
                      type="button"
                      onClick={() => onNavigateSection('goals')}
                      className="text-xs font-semibold text-[#2453D6] hover:underline dark:text-[#4D7CFF]"
                    >
                      Manage goals
                    </button>
                  </div>
                  <AetherGoalStructures
                    goals={goals.slice(0, 3).map((g) => ({
                      id: g.id,
                      name: g.name,
                      saved: g.currentAmount,
                      target: g.targetAmount,
                      targetDate: formatShortDate(g.targetDate, language),
                    }))}
                    onContribute={() => onNavigateSection('goals')}
                  />
                </section>
              )}
            </div>
          )}

          {/* TRANSACTIONS */}
          {section === 'transactions' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--aether-line)] pb-5">
                <div>
                  <p className="text-xs font-medium text-[#2453D6] dark:text-[#4D7CFF]">{t.personal}</p>
                  <h1 className="mt-1 text-3xl font-bold tracking-[-0.025em] text-[var(--aether-ink)]">{t.pTransactions}</h1>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface)] px-3.5 text-xs font-semibold text-[var(--aether-ink)]"
                  >
                    <Download className="h-3.5 w-3.5" /> CSV
                  </button>
                  <button type="button" onClick={() => openNewTx('income')} className="aether-press min-h-[40px] rounded-sm bg-[#046C4E] px-4 text-xs font-semibold text-white dark:bg-[#18D39E] dark:text-[#060A12]">
                    + Income
                  </button>
                  <button type="button" onClick={() => openNewTx('expense')} className="aether-press min-h-[40px] rounded-sm bg-[#2453D6] px-4 text-xs font-semibold text-white dark:bg-[#4D7CFF]">
                    + Expense
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--aether-muted)]" />
                  <input
                    type="text"
                    value={txSearch}
                    onChange={(e) => { setTxSearch(e.target.value); setTxPage(1); }}
                    placeholder="Search description or category..."
                    className="min-h-[40px] w-full rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface)] pl-9 pr-3 text-xs text-[var(--aether-ink)] focus:outline-none"
                  />
                </div>
                <select value={txTypeFilter} onChange={(e) => { setTxTypeFilter(e.target.value as 'all' | 'income' | 'expense'); setTxPage(1); }} className="min-h-[40px] rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface)] px-3 text-xs text-[var(--aether-ink)]">
                  <option value="all">All types</option>
                  <option value="income">Income</option>
                  <option value="expense">Expense</option>
                </select>
                <select value={txCatFilter} onChange={(e) => { setTxCatFilter(e.target.value); setTxPage(1); }} className="min-h-[40px] rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface)] px-3 text-xs text-[var(--aether-ink)]">
                  <option value="all">All categories</option>
                  {PERSONAL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <button type="button" onClick={() => setTxSortDesc((s) => !s)} className="min-h-[40px] rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface)] px-3 text-xs font-medium text-[var(--aether-ink)]">
                  Date {txSortDesc ? '↓' : '↑'}
                </button>
              </div>

              {pagedTx.length === 0 ? (
                <EmptyState icon={ListOrdered} title="No transactions found" description="Add your first income or expense, or adjust your active filters." actionLabel="Add your first income" onAction={() => openNewTx('income')} />
              ) : (
                <div className="aether-plane overflow-x-auto rounded-sm">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--aether-line)] bg-[var(--aether-surface-soft)] text-[var(--aether-muted)]">
                      <tr>
                        <th className="px-4 py-3 font-medium">Date</th>
                        <th className="px-4 py-3 font-medium">Description</th>
                        <th className="px-4 py-3 font-medium">Category</th>
                        <th className="px-4 py-3 font-medium">Mode</th>
                        <th className="px-4 py-3 text-right font-medium">Amount</th>
                        <th className="px-4 py-3 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--aether-line)]">
                      {pagedTx.map((tx) => (
                        <tr key={tx.id} className="transition-colors hover:bg-black/3 dark:hover:bg-white/3">
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-[var(--aether-muted)]">{formatShortDate(tx.date, language)}</td>
                          <td className="px-4 py-3 font-medium text-[var(--aether-ink)]">{tx.description}</td>
                          <td className="px-4 py-3 text-[var(--aether-muted)]">{tx.category}</td>
                          <td className="px-4 py-3 text-[var(--aether-muted)]">{tx.paymentMode}</td>
                          <td className={`whitespace-nowrap px-4 py-3 text-right font-mono font-bold tabular-nums ${tx.type === 'income' ? 'text-[#046C4E] dark:text-[#18D39E]' : 'text-[var(--aether-ink)]'}`}>
                            {tx.type === 'income' ? '+' : '-'}{formatINR(tx.amount)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            <button type="button" onClick={() => openEditTx(tx)} aria-label={`Edit ${tx.description}`} className="mr-1 rounded-sm p-1.5 text-[var(--aether-muted)] hover:bg-black/5 hover:text-[var(--aether-ink)] dark:hover:bg-white/5"><Pencil className="h-3.5 w-3.5" /></button>
                            <button type="button" onClick={() => setDeleteTxTarget(tx)} aria-label={`Delete ${tx.description}`} className="rounded-sm p-1.5 text-[var(--aether-muted)] hover:bg-red-500/10 hover:text-[var(--aether-danger)]"><Trash2 className="h-3.5 w-3.5" /></button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {totalPages > 1 && (
                    <div className="aether-hairline-t flex items-center justify-between px-4 py-2.5 text-xs text-[var(--aether-muted)]">
                      <span>Page {txPage} of {totalPages}</span>
                      <div className="flex gap-2">
                        <button type="button" disabled={txPage <= 1} onClick={() => setTxPage((p) => p - 1)} className="rounded-sm border border-[var(--aether-line-strong)] px-3 py-1 disabled:opacity-40">Prev</button>
                        <button type="button" disabled={txPage >= totalPages} onClick={() => setTxPage((p) => p + 1)} className="rounded-sm border border-[var(--aether-line-strong)] px-3 py-1 disabled:opacity-40">Next</button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* BUDGETS */}
          {section === 'budgets' && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-7">
                <div className="border-b border-[var(--aether-line)] pb-4">
                  <p className="text-xs font-medium text-[#2453D6] dark:text-[#4D7CFF]">{t.personal}</p>
                  <h1 className="mt-1 text-3xl font-bold tracking-[-0.025em] text-[var(--aether-ink)]">{t.pBudgets}</h1>
                </div>
                {budgetUsage.length === 0 ? (
                  <EmptyState icon={PieChartIcon} title="No budgets yet" description="Set a monthly category limit to track spending and catch overspending early." />
                ) : (
                  <div className="divide-y divide-[var(--aether-line)] border-b border-[var(--aether-line)]">
                    {budgetUsage.map((b) => (
                      <div key={b.id} className="py-5">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-display text-base font-semibold text-[var(--aether-ink)]">{b.category}</p>
                            <p className={`mt-0.5 font-mono text-xs tabular-nums ${b.isOver ? 'text-[#B45309] dark:text-[#F5A623]' : 'text-[var(--aether-muted)]'}`}>
                              {formatINR(b.spent)} / {formatINR(b.monthlyLimit)} · {b.percentage}%{b.isOver ? ' · Over limit' : ''}
                            </p>
                          </div>
                          <button type="button" onClick={() => void runAction(() => deletePersonalBudget(uid, b.id), 'Budget removed')} aria-label={`Delete ${b.category} budget`} className="rounded-sm p-2 text-[var(--aether-muted)] hover:bg-red-500/10 hover:text-[var(--aether-danger)]">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="mt-3 h-2 w-full bg-[var(--aether-line)]">
                          <div
                            className="h-full transition-all"
                            style={{
                              width: `${Math.min(100, b.percentage)}%`,
                              backgroundColor: b.isOver ? '#F5A623' : '#4D7CFF',
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const lim = Number(budLimit);
                  if (!Number.isFinite(lim) || lim <= 0) {
                    setActionError('Enter a valid monthly budget limit.');
                    return;
                  }
                  const existing = budgets.find((b) => b.category === budCat);
                  void runAction(async () => {
                    await upsertPersonalBudget(uid, existing?.id || null, budCat, lim);
                    setBudLimit('');
                  }, 'Budget saved');
                }}
                className="aether-plane h-fit space-y-4 rounded-sm p-6 lg:col-span-5"
              >
                <h2 className="font-display text-base font-semibold text-[var(--aether-ink)]">Set monthly budget</h2>
                <select value={budCat} onChange={(e) => setBudCat(e.target.value)} className={selectCls}>
                  {PERSONAL_CATEGORIES.filter((c) => c !== 'Income' && c !== 'Daily Earnings').map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input type="number" min="1" required value={budLimit} onChange={(e) => setBudLimit(e.target.value)} placeholder="Monthly limit (₹)" className={`${inputCls} font-mono`} />
                <button type="submit" disabled={busy} className="aether-press min-h-[44px] w-full rounded-sm bg-[#2453D6] text-xs font-semibold text-white hover:bg-[#1d44b4] disabled:opacity-50 dark:bg-[#4D7CFF]">Save budget</button>
              </form>
            </div>
          )}

          {/* SAVINGS GOALS */}
          {section === 'goals' && (
            <div className="space-y-8">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--aether-line)] pb-4">
                <div>
                  <p className="text-xs font-medium text-[#2453D6] dark:text-[#4D7CFF]">{t.personal}</p>
                  <h1 className="mt-1 text-3xl font-bold tracking-[-0.025em] text-[var(--aether-ink)]">{t.pGoals}</h1>
                </div>
                <p className="font-mono text-xs tabular-nums text-[var(--aether-muted)]">
                  Saved {formatINR(summary.goalSaved)} / {formatINR(summary.goalTarget)}
                </p>
              </div>

              {goals.length > 0 && (
                <AetherGoalStructures
                  goals={goals.map((g) => ({
                    id: g.id,
                    name: g.name,
                    saved: g.currentAmount,
                    target: g.targetAmount,
                    targetDate: formatShortDate(g.targetDate, language),
                  }))}
                />
              )}

              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-7">
                  {goals.length === 0 ? (
                    <EmptyState icon={Target} title="No savings goals yet" description="Create a goal with a target amount and date to build your first savings structure." />
                  ) : (
                    <div className="divide-y divide-[var(--aether-line)] border-y border-[var(--aether-line)]">
                      {goals.map((g) => (
                        <div key={g.id} className="space-y-3 py-4">
                          <div className="flex items-start justify-between">
                            <div>
                              <h3 className="font-display text-sm font-semibold text-[var(--aether-ink)]">{g.name}</h3>
                              <p className="font-mono text-[11px] text-[var(--aether-muted)]">{formatINR(g.currentAmount)} of {formatINR(g.targetAmount)} · Target {formatShortDate(g.targetDate, language)}</p>
                            </div>
                            <button type="button" onClick={() => void runAction(() => deletePersonalGoal(uid, g.id), 'Goal deleted')} aria-label={`Delete ${g.name}`} className="rounded-sm p-1.5 text-[var(--aether-muted)] hover:bg-red-500/10 hover:text-[var(--aether-danger)]"><Trash2 className="h-3.5 w-3.5" /></button>
                          </div>
                          <div className="flex gap-2">
                            <input type="number" min="1" value={contribAmounts[g.id] || ''} onChange={(e) => setContribAmounts((s) => ({ ...s, [g.id]: e.target.value }))} placeholder="Contribution amount ₹" className="min-h-[40px] flex-1 rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface-soft)] px-3 font-mono text-xs text-[var(--aether-ink)]" />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                const amt = Number(contribAmounts[g.id]);
                                if (!Number.isFinite(amt) || amt <= 0) return;
                                void runAction(async () => {
                                  await contributePersonalGoal(uid, g, amt);
                                  setContribAmounts((s) => ({ ...s, [g.id]: '' }));
                                }, 'Contribution added');
                              }}
                              className="aether-press min-h-[40px] rounded-sm bg-[#046C4E] px-4 text-xs font-semibold text-white dark:bg-[#18D39E] dark:text-[#060A12]"
                            >
                              Add funds
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const tgt = Number(goalTarget);
                    if (!goalName.trim() || !Number.isFinite(tgt) || tgt <= 0) return;
                    void runAction(async () => {
                      await addPersonalGoal(uid, { name: goalName.trim(), targetAmount: tgt, targetDate: goalDate });
                      setGoalName(''); setGoalTarget('');
                    }, 'Savings goal created');
                  }}
                  className="aether-plane h-fit space-y-4 rounded-sm p-6 lg:col-span-5"
                >
                  <h2 className="font-display text-base font-semibold text-[var(--aether-ink)]">New savings goal</h2>
                  <input type="text" required value={goalName} onChange={(e) => setGoalName(e.target.value)} placeholder="e.g. Emergency fund" className={inputCls} />
                  <input type="number" min="1" required value={goalTarget} onChange={(e) => setGoalTarget(e.target.value)} placeholder="Target amount (₹)" className={`${inputCls} font-mono`} />
                  <input type="date" required value={goalDate} onChange={(e) => setGoalDate(e.target.value)} className={inputCls} />
                  <button type="submit" disabled={busy} className="aether-press min-h-[44px] w-full rounded-sm bg-[#2453D6] text-xs font-semibold text-white disabled:opacity-50 dark:bg-[#4D7CFF]">Create goal</button>
                </form>
              </div>
            </div>
          )}

          {/* BILLS */}
          {section === 'bills' && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-7">
                <div className="border-b border-[var(--aether-line)] pb-4">
                  <p className="text-xs font-medium text-[#2453D6] dark:text-[#4D7CFF]">{t.personal}</p>
                  <h1 className="mt-1 text-3xl font-bold tracking-[-0.025em] text-[var(--aether-ink)]">{t.pBills}</h1>
                </div>
                {bills.length === 0 ? (
                  <EmptyState icon={CalendarClock} title="No bills scheduled" description="Add upcoming bills so marking them paid creates one linked transaction without double-counting." />
                ) : (
                  <div className="divide-y divide-[var(--aether-line)] border-b border-[var(--aether-line)]">
                    {bills.map((b) => (
                      <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                        <div>
                          <p className="text-sm font-medium text-[var(--aether-ink)]">{b.title}</p>
                          <p className="text-xs text-[var(--aether-muted)]">{b.category} · Due {formatShortDate(b.dueDate, language)} · {b.status === 'paid' ? 'Paid (linked)' : 'Upcoming'}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-sm font-bold tabular-nums text-[var(--aether-ink)]">{formatINR(b.amount)}</span>
                          {b.status === 'upcoming' ? (
                            <button type="button" disabled={busy} onClick={() => void runAction(() => markPersonalBillPaidAtomic(uid, b, 'UPI').then(() => undefined), 'Bill marked paid')} className="aether-press min-h-[36px] rounded-sm bg-[#2453D6] px-3.5 text-xs font-semibold text-white dark:bg-[#4D7CFF]">Mark paid</button>
                          ) : (
                            <button type="button" disabled={busy} onClick={() => void runAction(() => reversePersonalBillPaymentAtomic(uid, b), 'Payment reversed')} className="min-h-[36px] rounded-sm border border-[var(--aether-line-strong)] px-3 text-xs font-medium text-[var(--aether-ink)]">Reverse</button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const amt = Number(billAmount);
                  if (!billTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;
                  void runAction(async () => {
                    await addPersonalBill(uid, { title: billTitle.trim(), category: billCat, amount: amt, dueDate: billDue });
                    setBillTitle(''); setBillAmount('');
                  }, 'Bill scheduled');
                }}
                className="aether-plane h-fit space-y-4 rounded-sm p-6 lg:col-span-5"
              >
                <h2 className="font-display text-base font-semibold text-[var(--aether-ink)]">Add bill</h2>
                <input type="text" required value={billTitle} onChange={(e) => setBillTitle(e.target.value)} placeholder="e.g. Electricity bill" className={inputCls} />
                <select value={billCat} onChange={(e) => setBillCat(e.target.value)} className={selectCls}>
                  {PERSONAL_CATEGORIES.filter((c) => c !== 'Income').map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input type="number" min="1" required value={billAmount} onChange={(e) => setBillAmount(e.target.value)} placeholder="Amount (₹)" className={`${inputCls} font-mono`} />
                <input type="date" required value={billDue} onChange={(e) => setBillDue(e.target.value)} className={inputCls} />
                <button type="submit" disabled={busy} className="aether-press min-h-[44px] w-full rounded-sm bg-[#2453D6] text-xs font-semibold text-white disabled:opacity-50 dark:bg-[#4D7CFF]">Save bill</button>
              </form>
            </div>
          )}

          {/* RECURRING */}
          {section === 'recurring' && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-7">
                <div className="border-b border-[var(--aether-line)] pb-4">
                  <p className="text-xs font-medium text-[#2453D6] dark:text-[#4D7CFF]">{t.personal}</p>
                  <h1 className="mt-1 text-3xl font-bold tracking-[-0.025em] text-[var(--aether-ink)]">{t.pRecurring}</h1>
                </div>
                {recurring.length === 0 ? (
                  <EmptyState icon={Repeat} title="No recurring schedules yet" description="Add salary, rent, or subscriptions. Each entry requires your confirmation before posting." />
                ) : (
                  <div className="divide-y divide-[var(--aether-line)] border-b border-[var(--aether-line)]">
                    {recurring.map((r) => (
                      <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                        <div>
                          <p className="text-sm font-medium text-[var(--aether-ink)]">{r.title}</p>
                          <p className="text-xs capitalize text-[var(--aether-muted)]">{r.frequency} · {r.category} · Next {formatShortDate(r.nextDueDate, language)} · {r.active ? 'Active' : 'Paused'}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`font-mono text-sm font-bold tabular-nums ${r.type === 'income' ? 'text-[#046C4E] dark:text-[#18D39E]' : 'text-[var(--aether-ink)]'}`}>
                            {r.type === 'income' ? '+' : '-'}{formatINR(r.amount)}
                          </span>
                          <button type="button" onClick={() => setConfirmRecPost(r)} className="aether-press min-h-[34px] rounded-sm bg-[#2453D6] px-3 text-xs font-semibold text-white dark:bg-[#4D7CFF]">Post</button>
                          <button type="button" onClick={() => void runAction(() => togglePersonalRecurring(uid, r.id, !r.active), r.active ? 'Schedule paused' : 'Schedule resumed')} aria-label={r.active ? `Pause ${r.title}` : `Resume ${r.title}`} className="rounded-sm border border-[var(--aether-line-strong)] p-2">
                            {r.active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const amt = Number(recAmount);
                  if (!recTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;
                  void runAction(async () => {
                    await addPersonalRecurring(uid, { title: recTitle.trim(), type: recType, amount: amt, category: recCat, frequency: recFreq, nextDueDate: recNext, paymentMode: recMode });
                    setRecTitle(''); setRecAmount('');
                  }, 'Recurring schedule saved');
                }}
                className="aether-plane h-fit space-y-4 rounded-sm p-6 lg:col-span-5"
              >
                <h2 className="font-display text-base font-semibold text-[var(--aether-ink)]">Add recurring schedule</h2>
                <div className="grid grid-cols-2 border border-[var(--aether-line)]">
                  <button type="button" onClick={() => setRecType('expense')} className={`min-h-[36px] text-xs font-semibold ${recType === 'expense' ? 'bg-[var(--aether-ink)] text-[var(--aether-surface)]' : 'text-[var(--aether-muted)]'}`}>Expense</button>
                  <button type="button" onClick={() => setRecType('income')} className={`min-h-[36px] text-xs font-semibold ${recType === 'income' ? 'bg-[var(--aether-ink)] text-[var(--aether-surface)]' : 'text-[var(--aether-muted)]'}`}>Income</button>
                </div>
                <input type="text" required value={recTitle} onChange={(e) => setRecTitle(e.target.value)} placeholder="e.g. Monthly salary or rent" className={inputCls} />
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" min="1" required value={recAmount} onChange={(e) => setRecAmount(e.target.value)} placeholder="Amount ₹" className={`${inputCls} font-mono`} />
                  <select value={recFreq} onChange={(e) => setRecFreq(e.target.value as 'daily' | 'weekly' | 'monthly')} className={selectCls}>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select value={recCat} onChange={(e) => setRecCat(e.target.value)} className={selectCls}>
                    {PERSONAL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <select value={recMode} onChange={(e) => setRecMode(e.target.value as PaymentModePersonal)} className={selectCls}>
                    <option value="Bank">Bank</option><option value="UPI">UPI</option><option value="Cash">Cash</option><option value="Card">Card</option>
                  </select>
                </div>
                <input type="date" required value={recNext} onChange={(e) => setRecNext(e.target.value)} className={inputCls} />
                <button type="submit" disabled={busy} className="aether-press min-h-[44px] w-full rounded-sm bg-[#2453D6] text-xs font-semibold text-white disabled:opacity-50 dark:bg-[#4D7CFF]">Save schedule</button>
              </form>
            </div>
          )}

          {/* REPORTS */}
          {section === 'reports' && (
            <div className="space-y-8">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--aether-line)] pb-4">
                <div>
                  <p className="text-xs font-medium text-[#2453D6] dark:text-[#4D7CFF]">{t.personal}</p>
                  <h1 className="mt-1 text-3xl font-bold tracking-[-0.025em] text-[var(--aether-ink)]">{t.pReports}</h1>
                </div>
                <button type="button" onClick={handleExportCsv} className="aether-press inline-flex min-h-[40px] items-center gap-1.5 rounded-sm bg-[#2453D6] px-4 text-xs font-semibold text-white dark:bg-[#4D7CFF]">
                  <Download className="h-3.5 w-3.5" /> Export CSV
                </button>
              </div>
              <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
                <div className="aether-plane rounded-sm p-6">
                  <p className="text-xs font-medium text-[#2453D6] dark:text-[#4D7CFF]">Current period ({dateRange.toUpperCase()})</p>
                  <dl className="mt-5 space-y-3 text-sm">
                    <div className="flex justify-between"><dt className="text-[var(--aether-muted)]">Income</dt><dd className="font-mono font-bold tabular-nums text-[#046C4E] dark:text-[#18D39E]">{formatINR(summary.income)}</dd></div>
                    <div className="flex justify-between"><dt className="text-[var(--aether-muted)]">Expenses</dt><dd className="font-mono font-bold tabular-nums">{formatINR(summary.expenses)}</dd></div>
                    <div className="flex justify-between border-t border-[var(--aether-line)] pt-3"><dt className="font-semibold">Net cash flow</dt><dd className="font-mono text-lg font-bold tabular-nums">{formatINR(summary.netCashFlow, true)}</dd></div>
                  </dl>
                </div>
                <div className="aether-plane rounded-sm p-6">
                  <p className="text-xs font-medium text-[var(--aether-muted)]">Previous period comparison</p>
                  <dl className="mt-5 space-y-3 text-sm">
                    <div className="flex justify-between"><dt className="text-[var(--aether-muted)]">Income</dt><dd className="font-mono font-bold tabular-nums">{formatINR(prevPeriodSummary.income)}</dd></div>
                    <div className="flex justify-between"><dt className="text-[var(--aether-muted)]">Expenses</dt><dd className="font-mono font-bold tabular-nums">{formatINR(prevPeriodSummary.expenses)}</dd></div>
                    <div className="flex justify-between border-t border-[var(--aether-line)] pt-3"><dt className="font-semibold">Net cash flow</dt><dd className="font-mono text-lg font-bold tabular-nums">{formatINR(prevPeriodSummary.income - prevPeriodSummary.expenses, true)}</dd></div>
                  </dl>
                </div>
              </div>
            </div>
          )}

          {/* CASH-FLOW PLANNER */}
          {section === 'planner' && (
            <div className="space-y-8">
              <div className="border-b border-[var(--aether-line)] pb-5">
                <p className="text-xs font-medium text-[#2453D6] dark:text-[#4D7CFF]">{t.personal}</p>
                <h1 className="mt-1 text-3xl font-bold tracking-[-0.025em] text-[var(--aether-ink)]">{t.pPlanner}</h1>
                <p className="mt-1.5 text-xs text-[var(--aether-muted)]">
                  Projection calculated strictly from recorded transactions, unpaid bills, and active recurring schedules.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-8 border-b border-[var(--aether-line)] pb-8 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <p className="text-xs font-medium text-[#2453D6] dark:text-[#4D7CFF]">Projected balance (30 days)</p>
                  <p className="mt-2 font-mono text-4xl font-bold tracking-tight tabular-nums text-[var(--aether-ink)] sm:text-5xl">
                    {formatINR(summary.projectedBalanceAfterBills)}
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-3 lg:col-span-7">
                  <div className="border-t border-[var(--aether-line-strong)] pt-3">
                    <p className="text-[11px] text-[var(--aether-muted)]">Recorded cash balance</p>
                    <p className="mt-1 font-mono text-xl font-bold tabular-nums">{formatINR(summary.totalCashBalance)}</p>
                  </div>
                  <div className="border-t border-[#18D39E]/50 pt-3">
                    <p className="text-[11px] text-[var(--aether-muted)]">+ Est. recurring income</p>
                    <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#046C4E] dark:text-[#18D39E]">{formatINR(summary.projectedRecurringIncome30d)}</p>
                  </div>
                  <div className="border-t border-[#F5A623]/50 pt-3">
                    <p className="text-[11px] text-[var(--aether-muted)]">− Bills &amp; recurring spend</p>
                    <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#B45309] dark:text-[#F5A623]">{formatINR(summary.upcomingBillsTotal + summary.projectedRecurringExpenses30d)}</p>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="max-w-2xl text-xs leading-relaxed text-[var(--aether-muted)]">
                  Assumptions: daily recurring items multiply by 30, weekly by 4, and monthly by 1. Unpaid bills are subtracted once. External bank balances, taxes, and unrecorded cash are excluded.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateSection('future')}
                  className="aether-press min-h-[38px] rounded-sm border border-[#2453D6] px-4 text-xs font-semibold text-[#2453D6] hover:bg-[#2453D6]/10 dark:border-[#4D7CFF] dark:text-[#4D7CFF]"
                >
                  Open 30/60/90-day Simulator
                </button>
              </div>
            </div>
          )}

          {section === 'future' && (
            <FutureSimulatorView
              workspace="personal"
              computeProjection={(horizon, inputs) =>
                computePersonalFutureProjection({
                  transactions,
                  bills,
                  recurring,
                  inputs,
                  horizon,
                  referenceDate: refDate,
                })
              }
              primaryActionLabel="Add Transaction"
              onPrimaryAction={() => openNewTx('expense')}
            />
          )}

          {section === 'guardian' && (
            <LedgerGuardianView
              workspace="personal"
              findings={guardianFindings}
              onNavigate={(target) => {
                const valid: PersonalSection[] = ['dashboard', 'transactions', 'budgets', 'goals', 'bills', 'recurring', 'reports', 'planner'];
                onNavigateSection(valid.includes(target as PersonalSection) ? (target as PersonalSection) : 'transactions');
              }}
            />
          )}

          {section === 'intelligence' && (
            <VeyloIntelligenceView
              workspace="personal"
              language={language}
              contextSummary={investigationCtx}
              runLocalFallback={(q) => runLocalPersonalInvestigation(q, investigationCtx)}
              suggestedPrompts={[
                'Which spending category changed the most over the last 30 days?',
                'How do my unpaid bills affect next month’s cash flow?',
                'Compare my income and expenses against the previous 30 days.',
              ]}
            />
          )}

          {section === 'sandbox' && (
            <DecisionSandboxView
              workspace="personal"
              startingCash={summary.totalCashBalance}
              monthlyInflow={summary.income}
              monthlyOutflow={summary.expenses}
              defaultCategories={PERSONAL_CATEGORIES}
              onCommitRealTransaction={async (payload) => {
                await runAction(async () => {
                  await addPersonalTransaction(uid, {
                    type: 'expense',
                    amount: payload.amount,
                    category: payload.category,
                    description: `${payload.label} (from Decision Sandbox)`,
                    date: payload.date,
                    paymentMode: 'UPI',
                  });
                }, 'Transaction recorded in your Personal ledger.');
              }}
            />
          )}

          {section === 'dna' && (
            <FinancialDnaView
              workspace="personal"
              report={dnaReport}
              primaryActionLabel="Add Transaction"
              onPrimaryAction={() => openNewTx('expense')}
            />
          )}

          {/* Subtle Architectural Workspace Footer */}
          <footer className="mt-14 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--aether-line)] pt-5 text-xs text-[var(--aether-muted)]">
            <span>Personal workspace · Isolated from Business · Currency: {profile.currency}</span>
            <button type="button" onClick={() => setConfirmDeleteWs(true)} className="font-medium text-[var(--aether-danger)] hover:underline">
              {t.deleteWorkspace}
            </button>
          </footer>
        </main>
      </div>

      {/* Toast Feedback */}
      {toast && (
        <div role="status" className="print:hidden fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-sm border border-[var(--aether-line-strong)] bg-[#060A12] px-4 py-2 text-xs font-medium text-white shadow-xl lg:bottom-6">
          <CheckCircle2 className="h-3.5 w-3.5 text-[#18D39E]" />
          <span>{toast}</span>
        </div>
      )}

      {/* Command Center (Ctrl+K / Cmd+K) */}
      <CommandCenter
        open={commandOpen}
        workspaceLabel={t.personal}
        accent="personal"
        items={commandItems}
        onClose={() => setCommandOpen(false)}
        onAskOrli={(q) => {
          setOrliPreset(q);
          setOrliOpen(true);
        }}
      />

      {/* Guided Walkthrough */}
      <GuidedTourModal
        open={tourOpen}
        workspaceLabel={t.personal}
        accent="personal"
        steps={tourSteps}
        onClose={() => setTourOpen(false)}
      />

      {/* Add / Edit Transaction Modal */}
      {txModalOpen && (
        <div className="print:hidden fixed inset-0 z-50 flex items-center justify-center bg-[#060A12]/70 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleSaveTx} className="aether-plane-float aether-route-in w-full max-w-md space-y-4 rounded-sm p-6">
            <div className="flex items-center justify-between border-b border-[var(--aether-line)] pb-3">
              <h2 className="text-lg font-semibold tracking-[-0.02em] text-[var(--aether-ink)]">{editingTx ? 'Edit transaction' : txType === 'income' ? t.moneyReceived : t.moneySpent}</h2>
              <button type="button" onClick={() => setTxModalOpen(false)} aria-label="Close modal" className="rounded-sm p-1 text-[var(--aether-muted)] hover:text-[var(--aether-ink)]"><X className="h-4 w-4" /></button>
            </div>
            <div className="grid grid-cols-2 border border-[var(--aether-line)]">
              <button type="button" onClick={() => setTxType('income')} className={`min-h-[38px] text-xs font-semibold ${txType === 'income' ? 'bg-[#046C4E] text-white dark:bg-[#18D39E] dark:text-[#060A12]' : 'text-[var(--aether-muted)]'}`}>{t.moneyReceived}</button>
              <button type="button" onClick={() => setTxType('expense')} className={`min-h-[38px] text-xs font-semibold ${txType === 'expense' ? 'bg-[#2453D6] text-white dark:bg-[#4D7CFF]' : 'text-[var(--aether-muted)]'}`}>{t.moneySpent}</button>
            </div>
            <input type="number" min="0.01" step="0.01" required value={txAmount} onChange={(e) => setTxAmount(e.target.value)} placeholder="Amount (₹)" className={`${inputCls} font-mono`} />
            <input type="text" required value={txDesc} onChange={(e) => setTxDesc(e.target.value)} placeholder="Description" className={inputCls} />
            <div className="grid grid-cols-2 gap-2">
              <select value={txCat} onChange={(e) => setTxCat(e.target.value)} className={selectCls}>
                {PERSONAL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={txMode} onChange={(e) => setTxMode(e.target.value as PaymentModePersonal)} className={selectCls}>
                <option value="UPI">UPI</option><option value="Cash">Cash</option><option value="Bank">Bank</option><option value="Card">Card</option>
              </select>
            </div>
            <input type="date" required value={txDate} onChange={(e) => setTxDate(e.target.value)} className={inputCls} />
            <button type="submit" disabled={busy} className="aether-press inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-sm bg-[#2453D6] text-sm font-semibold text-white hover:bg-[#1d44b4] disabled:opacity-50 dark:bg-[#4D7CFF]">
              <Plus className="h-4 w-4" /> {editingTx ? 'Save changes' : 'Save entry'}
            </button>
          </form>
        </div>
      )}

      {/* Orli — Aether Intelligence (strictly scoped to Personal) */}
      <OrliDrawer
        open={orliOpen}
        workspace="personal"
        workspaceLabel={t.personal}
        language={language}
        messages={orliMessages}
        suggestions={
          language === 'kn'
            ? ['ಈ ತಿಂಗಳು ಅತಿ ಹೆಚ್ಚು ಖರ್ಚು ಎಲ್ಲಿ ಆಯಿತು?', 'ಮುಂಬರುವ ಬಿಲ್‌ಗಳ ನಂತರ ಎಷ್ಟು ಉಳಿಯುತ್ತದೆ?']
            : ['Where did I spend the most this month?', 'How much is left after my upcoming bills?', 'Log ₹450 spent on groceries via UPI']
        }
        contextSummary={orliContext as unknown as Record<string, unknown>}
        presetQuestion={orliPreset}
        onConsumePreset={() => setOrliPreset(null)}
        onClose={() => setOrliOpen(false)}
        onPersistMessage={async (role, text, source) => {
          await savePersonalOrliMessage(uid, { role, text, source });
          void onRefresh().catch(() => {});
        }}
        onLocalFallback={(q) => answerPersonalOrliLocal(q, orliContext, language)}
        onConfirmProposal={async (entry: OrliProposedEntry) => {
          if (!entry.amount || entry.amount <= 0) return;
          await addPersonalTransaction(uid, {
            type: entry.type === 'income' ? 'income' : 'expense',
            amount: entry.amount,
            category: entry.category || 'General',
            description: entry.description || 'Orli entry',
            date: entry.date || refDate,
            paymentMode: (entry.paymentMode as PaymentModePersonal) || 'UPI',
          });
          await onRefresh();
          showToast('Orli entry saved to ledger');
        }}
      />

      <ConfirmModal
        open={Boolean(deleteTxTarget)}
        title="Delete transaction?"
        body={`Remove "${deleteTxTarget?.description || ''}" from your Personal ledger?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (deleteTxTarget) void runAction(async () => { await deletePersonalTransaction(uid, deleteTxTarget.id); setDeleteTxTarget(null); }, 'Transaction deleted');
        }}
        onCancel={() => setDeleteTxTarget(null)}
      />

      <ConfirmModal
        open={Boolean(confirmRecPost)}
        title="Post recurring entry?"
        body={`Post "${confirmRecPost?.title || ''}" (${formatINR(confirmRecPost?.amount || 0)}) to your Personal transactions and advance its next due date?`}
        confirmLabel="Confirm & post"
        onConfirm={() => {
          if (confirmRecPost) void runAction(async () => { await confirmPostRecurringAtomic(uid, confirmRecPost); setConfirmRecPost(null); }, 'Recurring entry posted');
        }}
        onCancel={() => setConfirmRecPost(null)}
      />

      <ConfirmModal
        open={confirmDeleteWs}
        title="Delete Personal workspace?"
        body="This permanently deletes your Personal profile, transactions, budgets, goals, bills, and recurring schedules. Business records (if any) are completely separate and unaffected."
        confirmLabel="Delete Personal workspace"
        destructive
        onConfirm={() => {
          setConfirmDeleteWs(false);
          void onDeleteWorkspace();
        }}
        onCancel={() => setConfirmDeleteWs(false)}
      />
    </div>
  );
};
