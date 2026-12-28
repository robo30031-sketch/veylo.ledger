import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Download,
  Globe,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  Pause,
  Pencil,
  PieChart,
  Play,
  Plus,
  Repeat,
  Search,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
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
import { AppText } from '../i18n/appText';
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
import { formatINR, formatINRCompact, formatShortDate, todayIso } from '../utils/format';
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

export type PersonalSection =
  | 'dashboard'
  | 'transactions'
  | 'budgets'
  | 'goals'
  | 'bills'
  | 'recurring'
  | 'reports'
  | 'planner'
  | 'simple';

interface PersonalAppProps {
  uid: string;
  profile: PersonalProfile;
  language: Language;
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
  onToggleLanguage: () => void;
  onBackToEntry: () => void;
  onLogout: () => Promise<void>;
  onDeleteWorkspace: () => Promise<void>;
}

const PERSONAL_CATEGORIES = ['Groceries', 'Housing', 'Transport', 'Utilities', 'Health', 'Education', 'Family', 'Income', 'Daily Earnings', 'Other'];

export const PersonalApp: React.FC<PersonalAppProps> = ({
  uid,
  profile,
  language,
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
  onToggleLanguage,
  onBackToEntry,
  onLogout,
  onDeleteWorkspace,
}) => {
  const refDate = todayIso();
  const [dateRange, setDateRange] = useState<DateRangeKey>('30d');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [orliOpen, setOrliOpen] = useState(false);
  const [orliPreset, setOrliPreset] = useState<string | null>(null);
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

  const runAction = async (fn: () => Promise<void>) => {
    if (busy) return;
    setActionError('');
    setBusy(true);
    try {
      await fn();
      await onRefresh();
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
    });
  };

  const handleExportCsv = () => {
    const csv = buildSafeCsv(
      ['Date', 'Type', 'Category', 'Description', 'Payment Mode', 'Amount (INR)'],
      filteredTx.map((tx) => [tx.date, tx.type, tx.category, tx.description, tx.paymentMode, tx.amount])
    );
    downloadCsvFile(`velyo-personal-${refDate}.csv`, csv);
  };

  const navItems: Array<{ id: PersonalSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: t.pDashboard, icon: LayoutDashboard },
    { id: 'transactions', label: t.pTransactions, icon: ListOrdered },
    { id: 'budgets', label: t.pBudgets, icon: PieChart },
    { id: 'goals', label: t.pGoals, icon: Target },
    { id: 'bills', label: t.pBills, icon: CalendarClock },
    { id: 'recurring', label: t.pRecurring, icon: Repeat },
    { id: 'reports', label: t.pReports, icon: TrendingUp },
    { id: 'planner', label: t.pPlanner, icon: Wallet },
  ];

  const isSimple = section === 'simple';

  return (
    <div className="flex min-h-screen bg-[#faf9f6] text-[#0d1b2a]">
      {/* Dedicated Personal Sidebar (NO Business switcher, NO Owner Overview) */}
      <aside
        className={`hidden md:flex sticky top-0 h-screen flex-col shrink-0 bg-[#0d1b2a] text-slate-200 transition-all duration-200 ${
          sidebarCollapsed ? 'w-[76px]' : 'w-[244px]'
        }`}
        aria-label="Personal navigation"
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
          {!sidebarCollapsed && (
            <div className="min-w-0">
              <span className="block font-display text-base font-bold tracking-tight text-white">VELYO.LEDGER</span>
              <span className="block text-[11px] text-[#93c5fd]">{t.personal}</span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
          >
            {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigateSection(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`flex min-h-[42px] w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active ? 'bg-[#2563eb] text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'
                } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="space-y-1.5 border-t border-white/10 p-3">
          <button
            type="button"
            onClick={() => onNavigateSection(isSimple ? 'dashboard' : 'simple')}
            className={`flex min-h-[38px] w-full items-center gap-2.5 rounded-lg bg-white/10 px-3 text-xs font-medium text-white hover:bg-white/20 ${
              sidebarCollapsed ? 'justify-center px-0' : ''
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            {!sidebarCollapsed && <span>{isSimple ? t.fullDashboard : t.simpleMode}</span>}
          </button>
          <button
            type="button"
            onClick={onBackToEntry}
            className={`flex min-h-[38px] w-full items-center gap-2.5 rounded-lg px-3 text-xs text-slate-300 hover:bg-white/10 hover:text-white ${
              sidebarCollapsed ? 'justify-center px-0' : ''
            }`}
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
            {!sidebarCollapsed && <span>{t.backToEntry}</span>}
          </button>
          <button
            type="button"
            onClick={() => void onLogout()}
            className={`flex min-h-[38px] w-full items-center gap-2.5 rounded-lg px-3 text-xs text-slate-300 hover:bg-white/10 hover:text-white ${
              sidebarCollapsed ? 'justify-center px-0' : ''
            }`}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!sidebarCollapsed && <span>{t.logOut}</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-[#0d1b2a]/50" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 flex h-full w-72 flex-col bg-[#0d1b2a] p-4 text-white">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <p className="font-display text-base font-bold">VELYO.LEDGER</p>
                <p className="text-[11px] text-[#93c5fd]">{t.personal}</p>
              </div>
              <button type="button" onClick={() => setMobileMenuOpen(false)} className="p-2 text-slate-400">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 flex-1 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onNavigateSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 text-sm font-medium ${
                      section === item.id ? 'bg-[#2563eb] text-white' : 'text-slate-300'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="space-y-2 border-t border-white/10 pt-3">
              <button type="button" onClick={() => { setMobileMenuOpen(false); onToggleLanguage(); }} className="flex min-h-[40px] w-full items-center gap-2 rounded-lg bg-white/10 px-3 text-xs">
                <Globe className="h-4 w-4" /> {language === 'en' ? 'ಕನ್ನಡ' : 'English'}
              </button>
              <button type="button" onClick={() => { setMobileMenuOpen(false); onBackToEntry(); }} className="flex min-h-[40px] w-full items-center gap-2 px-3 text-xs text-slate-300">
                <ArrowLeft className="h-4 w-4" /> {t.backToEntry}
              </button>
              <button type="button" onClick={() => { setMobileMenuOpen(false); void onLogout(); }} className="flex min-h-[40px] w-full items-center gap-2 px-3 text-xs text-slate-300">
                <LogOut className="h-4 w-4" /> {t.logOut}
              </button>
              <button type="button" onClick={() => { setMobileMenuOpen(false); setConfirmDeleteWs(true); }} className="flex min-h-[40px] w-full items-center gap-2 px-3 text-xs text-red-300">
                <Trash2 className="h-4 w-4" /> {t.deleteWorkspace}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#e6e3dc] bg-white/95 px-4 backdrop-blur-xs md:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button type="button" onClick={() => setMobileMenuOpen(true)} aria-label="Open menu" className="rounded-lg p-2 text-slate-700 md:hidden">
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#2563eb]">
                {t.personal} · {profile.displayName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center rounded-lg border border-[#e6e3dc] bg-white p-0.5">
              {(['7d', '30d', '90d', 'all'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setDateRange(k)}
                  className={`min-h-[30px] rounded-md px-2.5 text-xs font-medium ${
                    dateRange === k ? 'bg-[#0d1b2a] text-white' : 'text-slate-600'
                  }`}
                >
                  {k === '7d' ? t.dateRange7d : k === '30d' ? t.dateRange30d : k === '90d' ? t.dateRange90d : t.dateRangeAll}
                </button>
              ))}
            </div>
            <button type="button" onClick={onToggleLanguage} className="hidden sm:inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#e6e3dc] px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
              <Globe className="h-3.5 w-3.5" /> {language === 'en' ? 'ಕನ್ನಡ' : 'English'}
            </button>
            <button
              type="button"
              onClick={() => setOrliOpen(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0d1b2a] px-3.5 text-xs font-semibold text-white hover:bg-[#1a2f46]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#93c5fd]" /> {t.askOrli}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 pb-20 md:px-8 md:pb-10">
          {actionError && (
            <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              <span>{actionError}</span>
              <button type="button" onClick={() => setActionError('')} className="p-1"><X className="h-3.5 w-3.5" /></button>
            </div>
          )}

          {/* SIMPLE MODE */}
          {section === 'simple' && (
            <div className="mx-auto max-w-xl space-y-6">
              <div className="flex items-center justify-between">
                <h1 className="font-display text-2xl font-bold text-[#0d1b2a]">{t.simpleMode}</h1>
                <button type="button" onClick={() => onNavigateSection('dashboard')} className="rounded-lg border border-[#e6e3dc] bg-white px-3.5 py-2 text-xs font-semibold text-[#0d1b2a]">
                  {t.fullDashboard}
                </button>
              </div>
              <div className="rounded-2xl border border-[#e6e3dc] bg-white p-6 text-center">
                <p className="text-xs font-medium text-slate-500">Current cash balance</p>
                <p className="mt-1 font-mono text-4xl font-bold tabular-nums text-[#0d1b2a]">
                  {formatINR(summary.totalCashBalance)}
                </p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => openNewTx('income', 'Daily Earnings')}
                  className="flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-2xl bg-[#059669] p-6 text-white shadow-sm hover:bg-[#047857]"
                >
                  <ArrowDownLeft className="h-8 w-8" />
                  <span className="font-display text-lg font-bold">{t.moneyReceived}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openNewTx('expense', 'Groceries')}
                  className="flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-2xl bg-[#2563eb] p-6 text-white shadow-sm hover:bg-[#1d4ed8]"
                >
                  <ArrowUpRight className="h-8 w-8" />
                  <span className="font-display text-lg font-bold">{t.moneySpent}</span>
                </button>
              </div>
            </div>
          )}

          {/* DASHBOARD */}
          {section === 'dashboard' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-display text-2xl font-bold text-[#0d1b2a]">{t.pDashboard}</h1>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => openNewTx('income', 'Daily Earnings')} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#ecfdf5] px-3.5 text-xs font-semibold text-[#047857] hover:bg-[#d1fae5]">
                    <ArrowDownLeft className="h-4 w-4" /> {t.moneyReceived}
                  </button>
                  <button type="button" onClick={() => openNewTx('expense', 'Groceries')} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#2563eb] px-3.5 text-xs font-semibold text-white hover:bg-[#1d4ed8]">
                    <ArrowUpRight className="h-4 w-4" /> {t.moneySpent}
                  </button>
                </div>
              </div>

              {/* 4 clickable KPI cards */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <button type="button" onClick={() => { setTxTypeFilter('income'); onNavigateSection('transactions'); }} className="rounded-xl border border-[#e6e3dc] bg-white p-5 text-left hover:border-[#2563eb]/40">
                  <p className="text-xs font-medium text-slate-500">Income ({dateRange.toUpperCase()})</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#059669]">{formatINR(summary.income)}</p>
                </button>
                <button type="button" onClick={() => { setTxTypeFilter('expense'); onNavigateSection('transactions'); }} className="rounded-xl border border-[#e6e3dc] bg-white p-5 text-left hover:border-[#2563eb]/40">
                  <p className="text-xs font-medium text-slate-500">Expenses ({dateRange.toUpperCase()})</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#0d1b2a]">{formatINR(summary.expenses)}</p>
                </button>
                <button type="button" onClick={() => onNavigateSection('planner')} className="rounded-xl border border-[#e6e3dc] bg-white p-5 text-left hover:border-[#2563eb]/40">
                  <p className="text-xs font-medium text-slate-500">Net Cash Flow</p>
                  <p className={`mt-2 font-mono text-2xl font-bold tabular-nums ${summary.netCashFlow >= 0 ? 'text-[#059669]' : 'text-red-600'}`}>{formatINR(summary.netCashFlow, true)}</p>
                  <p className="mt-1 text-[11px] text-slate-500">Balance: {formatINR(summary.totalCashBalance)}</p>
                </button>
                <button type="button" onClick={() => onNavigateSection('goals')} className="rounded-xl border border-[#e6e3dc] bg-white p-5 text-left hover:border-[#2563eb]/40">
                  <p className="text-xs font-medium text-slate-500">Savings Goals</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#2563eb]">{formatINR(summary.goalSaved)}</p>
                  <p className="mt-1 text-[11px] text-slate-500">Target: {formatINR(summary.goalTarget)}</p>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <section className="rounded-xl border border-[#e6e3dc] bg-white p-5 lg:col-span-7">
                  <h2 className="text-sm font-semibold text-[#0d1b2a]">Cash Flow</h2>
                  {cashFlowSeries.length === 0 ? (
                    <div className="mt-4">
                      <EmptyState icon={Wallet} title="No transactions yet" description="Add your first income or expense to unlock cash-flow charts." actionLabel="Add your first income" onAction={() => openNewTx('income')} />
                    </div>
                  ) : (
                    <div className="mt-4 h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={cashFlowSeries}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#efede8" />
                          <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                          <YAxis tickFormatter={(v) => formatINRCompact(Number(v))} tick={{ fontSize: 11 }} stroke="#94a3b8" width={54} />
                          <Tooltip formatter={(val) => formatINR(Number(val))} />
                          <Area type="monotone" dataKey="inflow" name="Income" stroke="#2563eb" fill="#dbeafe" strokeWidth={2} isAnimationActive={false} />
                          <Area type="monotone" dataKey="outflow" name="Expenses" stroke="#d97706" fill="transparent" strokeDasharray="4 4" strokeWidth={2} isAnimationActive={false} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </section>

                <section className="rounded-xl border border-[#e6e3dc] bg-white p-5 lg:col-span-5">
                  <h2 className="text-sm font-semibold text-[#0d1b2a]">Spending Breakdown</h2>
                  {expenseBreakdown.length === 0 ? (
                    <p className="mt-6 text-xs text-slate-500">Record an expense to see category percentages. Clicking any category opens matching transactions.</p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {expenseBreakdown.map((slice) => (
                        <button
                          key={slice.category}
                          type="button"
                          onClick={() => {
                            setTxTypeFilter('expense');
                            setTxCatFilter(slice.category);
                            onNavigateSection('transactions');
                          }}
                          className="block w-full text-left hover:opacity-85"
                        >
                          <div className="flex justify-between text-xs">
                            <span className="font-medium text-[#0d1b2a]">{slice.category}</span>
                            <span className="font-mono tabular-nums text-slate-600">{formatINR(slice.amount)} · {slice.percentage}%</span>
                          </div>
                          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#f3f1ec]">
                            <div className="h-full rounded-full bg-[#2563eb]" style={{ width: `${Math.min(100, slice.percentage)}%` }} />
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {/* TRANSACTIONS */}
          {section === 'transactions' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-display text-2xl font-bold text-[#0d1b2a]">{t.pTransactions}</h1>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={handleExportCsv} className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#e6e3dc] bg-white px-3 text-xs font-medium">
                    <Download className="h-3.5 w-3.5" /> CSV
                  </button>
                  <button type="button" onClick={() => openNewTx('income')} className="min-h-[38px] rounded-lg bg-[#ecfdf5] px-3 text-xs font-semibold text-[#047857]">+ Income</button>
                  <button type="button" onClick={() => openNewTx('expense')} className="min-h-[38px] rounded-lg bg-[#2563eb] px-3 text-xs font-semibold text-white">+ Expense</button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#e6e3dc] bg-white p-3">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input type="text" value={txSearch} onChange={(e) => { setTxSearch(e.target.value); setTxPage(1); }} placeholder="Search description or category..." className="min-h-[38px] w-full rounded-lg border border-[#e6e3dc] pl-8 pr-3 text-xs" />
                </div>
                <select value={txTypeFilter} onChange={(e) => { setTxTypeFilter(e.target.value as 'all' | 'income' | 'expense'); setTxPage(1); }} className="min-h-[38px] rounded-lg border border-[#e6e3dc] bg-white px-2.5 text-xs">
                  <option value="all">All types</option>
                  <option value="income">Income</option>
                  <option value="expense">Expense</option>
                </select>
                <select value={txCatFilter} onChange={(e) => { setTxCatFilter(e.target.value); setTxPage(1); }} className="min-h-[38px] rounded-lg border border-[#e6e3dc] bg-white px-2.5 text-xs">
                  <option value="all">All categories</option>
                  {PERSONAL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <button type="button" onClick={() => setTxSortDesc((s) => !s)} className="min-h-[38px] rounded-lg border border-[#e6e3dc] px-3 text-xs font-medium">
                  Date {txSortDesc ? '↓' : '↑'}
                </button>
              </div>

              {pagedTx.length === 0 ? (
                <EmptyState icon={ListOrdered} title="No transactions found" description="Add your first income or expense, or adjust your active filters." actionLabel="Add your first income" onAction={() => openNewTx('income')} />
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#e6e3dc] bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#e6e3dc] bg-[#faf9f6] text-slate-500">
                      <tr>
                        <th className="px-4 py-3 font-medium">Date</th>
                        <th className="px-4 py-3 font-medium">Description</th>
                        <th className="px-4 py-3 font-medium">Category</th>
                        <th className="px-4 py-3 font-medium">Mode</th>
                        <th className="px-4 py-3 text-right font-medium">Amount</th>
                        <th className="px-4 py-3 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#efede8]">
                      {pagedTx.map((tx) => (
                        <tr key={tx.id}>
                          <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatShortDate(tx.date, language)}</td>
                          <td className="px-4 py-3 font-medium text-[#0d1b2a]">{tx.description}</td>
                          <td className="px-4 py-3 text-slate-600">{tx.category}</td>
                          <td className="px-4 py-3 text-slate-500">{tx.paymentMode}</td>
                          <td className={`whitespace-nowrap px-4 py-3 text-right font-mono font-semibold tabular-nums ${tx.type === 'income' ? 'text-[#059669]' : 'text-[#0d1b2a]'}`}>
                            {tx.type === 'income' ? '+' : '-'}{formatINR(tx.amount)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            <button type="button" onClick={() => openEditTx(tx)} aria-label="Edit" className="mr-1 rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#0d1b2a]"><Pencil className="h-3.5 w-3.5" /></button>
                            <button type="button" onClick={() => setDeleteTxTarget(tx)} aria-label="Delete" className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-3.5 w-3.5" /></button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between border-t border-[#e6e3dc] px-4 py-2.5 text-xs text-slate-500">
                      <span>Page {txPage} of {totalPages}</span>
                      <div className="flex gap-2">
                        <button type="button" disabled={txPage <= 1} onClick={() => setTxPage((p) => p - 1)} className="rounded border px-2 py-1 disabled:opacity-40">Prev</button>
                        <button type="button" disabled={txPage >= totalPages} onClick={() => setTxPage((p) => p + 1)} className="rounded border px-2 py-1 disabled:opacity-40">Next</button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* BUDGETS */}
          {section === 'budgets' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <h1 className="font-display text-2xl font-bold text-[#0d1b2a]">{t.pBudgets}</h1>
                {budgetUsage.length === 0 ? (
                  <EmptyState icon={PieChart} title="No budgets yet" description="Set a monthly category limit to track spending and catch overspending early." />
                ) : (
                  <div className="space-y-3">
                    {budgetUsage.map((b) => (
                      <div key={b.id} className="rounded-xl border border-[#e6e3dc] bg-white p-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-semibold text-[#0d1b2a]">{b.category}</p>
                            <p className={`text-xs ${b.isOver ? 'font-semibold text-red-600' : 'text-slate-500'}`}>
                              {formatINR(b.spent)} spent of {formatINR(b.monthlyLimit)} ({b.percentage}%){b.isOver ? ' · Over budget' : ''}
                            </p>
                          </div>
                          <button type="button" onClick={() => void runAction(() => deletePersonalBudget(uid, b.id))} className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#f3f1ec]">
                          <div className={`h-full rounded-full ${b.isOver ? 'bg-red-600' : 'bg-[#2563eb]'}`} style={{ width: `${Math.min(100, b.percentage)}%` }} />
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
                  });
                }}
                className="h-fit space-y-3 rounded-xl border border-[#e6e3dc] bg-white p-5 lg:col-span-5"
              >
                <h2 className="text-sm font-semibold text-[#0d1b2a]">Set monthly budget</h2>
                <select value={budCat} onChange={(e) => setBudCat(e.target.value)} className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] bg-white px-3 text-sm">
                  {PERSONAL_CATEGORIES.filter((c) => c !== 'Income' && c !== 'Daily Earnings').map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input type="number" min="1" required value={budLimit} onChange={(e) => setBudLimit(e.target.value)} placeholder="Monthly limit (₹)" className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] px-3 font-mono text-sm" />
                <button type="submit" disabled={busy} className="min-h-[42px] w-full rounded-lg bg-[#2563eb] text-sm font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50">Save budget</button>
              </form>
            </div>
          )}

          {/* SAVINGS GOALS */}
          {section === 'goals' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <h1 className="font-display text-2xl font-bold text-[#0d1b2a]">{t.pGoals}</h1>
                {goals.length === 0 ? (
                  <EmptyState icon={Target} title="No savings goals yet" description="Create a goal with a target amount and date to track contributions." />
                ) : (
                  <div className="space-y-3">
                    {goals.map((g) => {
                      const pct = g.targetAmount > 0 ? Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100)) : 0;
                      return (
                        <div key={g.id} className="rounded-xl border border-[#e6e3dc] bg-white p-4 space-y-3">
                          <div className="flex items-start justify-between">
                            <div>
                              <h3 className="text-sm font-semibold text-[#0d1b2a]">{g.name}</h3>
                              <p className="text-xs text-slate-500">{formatINR(g.currentAmount)} of {formatINR(g.targetAmount)} ({pct}%) · Target {formatShortDate(g.targetDate, language)}</p>
                            </div>
                            <button type="button" onClick={() => void runAction(() => deletePersonalGoal(uid, g.id))} className="p-1 text-slate-400 hover:text-red-600"><Trash2 className="h-3.5 w-3.5" /></button>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[#f3f1ec]">
                            <div className="h-full rounded-full bg-[#059669]" style={{ width: `${pct}%` }} />
                          </div>
                          <div className="flex gap-2">
                            <input type="number" min="1" value={contribAmounts[g.id] || ''} onChange={(e) => setContribAmounts((s) => ({ ...s, [g.id]: e.target.value }))} placeholder="Amount ₹" className="min-h-[38px] flex-1 rounded-lg border border-[#e6e3dc] px-3 font-mono text-xs" />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                const amt = Number(contribAmounts[g.id]);
                                if (!Number.isFinite(amt) || amt <= 0) return;
                                void runAction(async () => {
                                  await contributePersonalGoal(uid, g, amt);
                                  setContribAmounts((s) => ({ ...s, [g.id]: '' }));
                                });
                              }}
                              className="min-h-[38px] rounded-lg bg-[#059669] px-3 text-xs font-semibold text-white"
                            >
                              Add
                            </button>
                          </div>
                        </div>
                      );
                    })}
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
                  });
                }}
                className="h-fit space-y-3 rounded-xl border border-[#e6e3dc] bg-white p-5 lg:col-span-5"
              >
                <h2 className="text-sm font-semibold text-[#0d1b2a]">New savings goal</h2>
                <input type="text" required value={goalName} onChange={(e) => setGoalName(e.target.value)} placeholder="e.g. Emergency fund" className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] px-3 text-sm" />
                <input type="number" min="1" required value={goalTarget} onChange={(e) => setGoalTarget(e.target.value)} placeholder="Target amount (₹)" className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] px-3 font-mono text-sm" />
                <input type="date" required value={goalDate} onChange={(e) => setGoalDate(e.target.value)} className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] px-3 text-sm" />
                <button type="submit" disabled={busy} className="min-h-[42px] w-full rounded-lg bg-[#2563eb] text-sm font-semibold text-white disabled:opacity-50">Create goal</button>
              </form>
            </div>
          )}

          {/* BILLS CALENDAR */}
          {section === 'bills' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <h1 className="font-display text-2xl font-bold text-[#0d1b2a]">{t.pBills}</h1>
                {bills.length === 0 ? (
                  <EmptyState icon={CalendarClock} title="No bills scheduled" description="Add upcoming bills so marking them paid creates one linked transaction without double-counting." />
                ) : (
                  <div className="space-y-3">
                    {bills.map((b) => (
                      <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e6e3dc] bg-white p-4">
                        <div>
                          <p className="text-sm font-semibold text-[#0d1b2a]">{b.title}</p>
                          <p className="text-xs text-slate-500">{b.category} · Due {formatShortDate(b.dueDate, language)} · {b.status === 'paid' ? 'Paid (linked)' : 'Upcoming'}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-sm font-semibold tabular-nums">{formatINR(b.amount)}</span>
                          {b.status === 'upcoming' ? (
                            <button type="button" disabled={busy} onClick={() => void runAction(() => markPersonalBillPaidAtomic(uid, b, 'UPI').then(() => undefined))} className="min-h-[36px] rounded-lg bg-[#2563eb] px-3 text-xs font-semibold text-white">Mark paid</button>
                          ) : (
                            <button type="button" disabled={busy} onClick={() => void runAction(() => reversePersonalBillPaymentAtomic(uid, b))} className="min-h-[36px] rounded-lg border border-[#e6e3dc] px-3 text-xs font-medium text-slate-700">Reverse</button>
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
                  });
                }}
                className="h-fit space-y-3 rounded-xl border border-[#e6e3dc] bg-white p-5 lg:col-span-5"
              >
                <h2 className="text-sm font-semibold text-[#0d1b2a]">Add bill</h2>
                <input type="text" required value={billTitle} onChange={(e) => setBillTitle(e.target.value)} placeholder="e.g. Electricity bill" className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] px-3 text-sm" />
                <select value={billCat} onChange={(e) => setBillCat(e.target.value)} className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] bg-white px-3 text-sm">
                  {PERSONAL_CATEGORIES.filter((c) => c !== 'Income').map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input type="number" min="1" required value={billAmount} onChange={(e) => setBillAmount(e.target.value)} placeholder="Amount (₹)" className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] px-3 font-mono text-sm" />
                <input type="date" required value={billDue} onChange={(e) => setBillDue(e.target.value)} className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] px-3 text-sm" />
                <button type="submit" disabled={busy} className="min-h-[42px] w-full rounded-lg bg-[#2563eb] text-sm font-semibold text-white disabled:opacity-50">Save bill</button>
              </form>
            </div>
          )}

          {/* RECURRING ENTRIES (confirmation required before posting) */}
          {section === 'recurring' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <h1 className="font-display text-2xl font-bold text-[#0d1b2a]">{t.pRecurring}</h1>
                {recurring.length === 0 ? (
                  <EmptyState icon={Repeat} title="No recurring schedules yet" description="Add salary, rent, or subscriptions. Each entry requires your confirmation before posting." />
                ) : (
                  <div className="space-y-3">
                    {recurring.map((r) => (
                      <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e6e3dc] bg-white p-4">
                        <div>
                          <p className="text-sm font-semibold text-[#0d1b2a]">{r.title}</p>
                          <p className="text-xs text-slate-500 capitalize">{r.frequency} · {r.category} · Next {formatShortDate(r.nextDueDate, language)} · {r.active ? 'Active' : 'Paused'}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`font-mono text-sm font-semibold tabular-nums ${r.type === 'income' ? 'text-[#059669]' : 'text-[#0d1b2a]'}`}>
                            {r.type === 'income' ? '+' : '-'}{formatINR(r.amount)}
                          </span>
                          <button type="button" onClick={() => setConfirmRecPost(r)} className="min-h-[34px] rounded-lg bg-[#2563eb] px-3 text-xs font-semibold text-white">Post</button>
                          <button type="button" onClick={() => void runAction(() => togglePersonalRecurring(uid, r.id, !r.active))} aria-label={r.active ? 'Pause' : 'Resume'} className="rounded-lg border border-[#e6e3dc] p-2">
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
                  });
                }}
                className="h-fit space-y-3 rounded-xl border border-[#e6e3dc] bg-white p-5 lg:col-span-5"
              >
                <h2 className="text-sm font-semibold text-[#0d1b2a]">Add recurring schedule</h2>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#f3f1ec] p-1">
                  <button type="button" onClick={() => setRecType('expense')} className={`min-h-[34px] rounded text-xs font-semibold ${recType === 'expense' ? 'bg-white shadow-xs' : 'text-slate-600'}`}>Expense</button>
                  <button type="button" onClick={() => setRecType('income')} className={`min-h-[34px] rounded text-xs font-semibold ${recType === 'income' ? 'bg-white shadow-xs' : 'text-slate-600'}`}>Income</button>
                </div>
                <input type="text" required value={recTitle} onChange={(e) => setRecTitle(e.target.value)} placeholder="e.g. Monthly salary or rent" className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] px-3 text-sm" />
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" min="1" required value={recAmount} onChange={(e) => setRecAmount(e.target.value)} placeholder="Amount ₹" className="min-h-[42px] rounded-lg border border-[#e6e3dc] px-3 font-mono text-sm" />
                  <select value={recFreq} onChange={(e) => setRecFreq(e.target.value as 'daily' | 'weekly' | 'monthly')} className="min-h-[42px] rounded-lg border border-[#e6e3dc] bg-white px-3 text-sm">
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select value={recCat} onChange={(e) => setRecCat(e.target.value)} className="min-h-[42px] rounded-lg border border-[#e6e3dc] bg-white px-3 text-sm">
                    {PERSONAL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <select value={recMode} onChange={(e) => setRecMode(e.target.value as PaymentModePersonal)} className="min-h-[42px] rounded-lg border border-[#e6e3dc] bg-white px-3 text-sm">
                    <option value="Bank">Bank</option><option value="UPI">UPI</option><option value="Cash">Cash</option><option value="Card">Card</option>
                  </select>
                </div>
                <input type="date" required value={recNext} onChange={(e) => setRecNext(e.target.value)} className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] px-3 text-sm" />
                <button type="submit" disabled={busy} className="min-h-[42px] w-full rounded-lg bg-[#2563eb] text-sm font-semibold text-white disabled:opacity-50">Save schedule</button>
              </form>
            </div>
          )}

          {/* MONTHLY REPORTS */}
          {section === 'reports' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-display text-2xl font-bold text-[#0d1b2a]">{t.pReports}</h1>
                <button type="button" onClick={handleExportCsv} className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#2563eb] px-4 text-xs font-semibold text-white">
                  <Download className="h-3.5 w-3.5" /> Export CSV
                </button>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-[#e6e3dc] bg-white p-5">
                  <p className="text-xs font-semibold text-[#2563eb]">Current period ({dateRange.toUpperCase()})</p>
                  <dl className="mt-3 space-y-2 text-sm">
                    <div className="flex justify-between"><dt className="text-slate-600">Income</dt><dd className="font-mono font-semibold text-[#059669]">{formatINR(summary.income)}</dd></div>
                    <div className="flex justify-between"><dt className="text-slate-600">Expenses</dt><dd className="font-mono font-semibold">{formatINR(summary.expenses)}</dd></div>
                    <div className="flex justify-between border-t pt-2"><dt className="font-semibold">Net</dt><dd className="font-mono font-bold">{formatINR(summary.netCashFlow, true)}</dd></div>
                  </dl>
                </div>
                <div className="rounded-xl border border-[#e6e3dc] bg-white p-5">
                  <p className="text-xs font-semibold text-slate-500">Previous period comparison</p>
                  <dl className="mt-3 space-y-2 text-sm">
                    <div className="flex justify-between"><dt className="text-slate-600">Income</dt><dd className="font-mono font-semibold">{formatINR(prevPeriodSummary.income)}</dd></div>
                    <div className="flex justify-between"><dt className="text-slate-600">Expenses</dt><dd className="font-mono font-semibold">{formatINR(prevPeriodSummary.expenses)}</dd></div>
                    <div className="flex justify-between border-t pt-2"><dt className="font-semibold">Net</dt><dd className="font-mono font-bold">{formatINR(prevPeriodSummary.income - prevPeriodSummary.expenses, true)}</dd></div>
                  </dl>
                </div>
              </div>
            </div>
          )}

          {/* CASH-FLOW PLANNER */}
          {section === 'planner' && (
            <div className="space-y-5">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#0d1b2a]">{t.pPlanner}</h1>
                <p className="mt-1 text-xs text-slate-500">Projection only — calculated strictly from recorded transactions, unpaid bills, and active recurring schedules.</p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-[#e6e3dc] bg-white p-5">
                  <p className="text-xs text-slate-500">Recorded cash balance</p>
                  <p className="mt-2 font-mono text-2xl font-bold">{formatINR(summary.totalCashBalance)}</p>
                </div>
                <div className="rounded-xl border border-[#e6e3dc] bg-white p-5">
                  <p className="text-xs text-slate-500">+ Est. recurring income (30d)</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-[#059669]">{formatINR(summary.projectedRecurringIncome30d)}</p>
                </div>
                <div className="rounded-xl border border-[#e6e3dc] bg-white p-5">
                  <p className="text-xs text-slate-500">− Bills &amp; recurring expenses</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-amber-700">{formatINR(summary.upcomingBillsTotal + summary.projectedRecurringExpenses30d)}</p>
                </div>
                <div className="rounded-xl border border-[#dbeafe] bg-[#eff6ff] p-5">
                  <p className="text-xs font-semibold text-[#1d4ed8]">Projected balance (30d)</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-[#0d1b2a]">{formatINR(summary.projectedBalanceAfterBills)}</p>
                </div>
              </div>
              <div className="rounded-xl border border-[#e6e3dc] bg-white p-5 text-xs leading-relaxed text-slate-600">
                <p className="font-semibold text-[#0d1b2a]">Assumptions used in this projection</p>
                <p className="mt-1">Daily recurring items multiply by 30, weekly by 4, and monthly by 1. Unpaid bills are subtracted once. External bank balances, taxes, and unrecorded cash are excluded.</p>
              </div>
            </div>
          )}

          {/* Subtle Workspace Management Footer */}
          <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#e6e3dc] pt-5 text-xs text-slate-500">
            <span>Personal workspace · Isolated from Business · Currency: {profile.currency}</span>
            <button type="button" onClick={() => setConfirmDeleteWs(true)} className="font-medium text-red-600 hover:underline">
              {t.deleteWorkspace}
            </button>
          </div>
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-[#e6e3dc] bg-white px-1 py-1.5 md:hidden">
        <button type="button" onClick={() => onNavigateSection('dashboard')} className={`flex flex-1 flex-col items-center py-1 text-[10px] font-medium ${section === 'dashboard' ? 'text-[#2563eb]' : 'text-slate-500'}`}><LayoutDashboard className="h-4 w-4" /> Home</button>
        <button type="button" onClick={() => onNavigateSection('transactions')} className={`flex flex-1 flex-col items-center py-1 text-[10px] font-medium ${section === 'transactions' ? 'text-[#2563eb]' : 'text-slate-500'}`}><ListOrdered className="h-4 w-4" /> Ledger</button>
        <button type="button" onClick={() => onNavigateSection('bills')} className={`flex flex-1 flex-col items-center py-1 text-[10px] font-medium ${section === 'bills' ? 'text-[#2563eb]' : 'text-slate-500'}`}><CalendarClock className="h-4 w-4" /> Bills</button>
        <button type="button" onClick={() => setOrliOpen(true)} className="flex flex-1 flex-col items-center py-1 text-[10px] font-medium text-[#2563eb]"><Sparkles className="h-4 w-4" /> Orli</button>
      </nav>

      {/* Add / Edit Transaction Modal */}
      {txModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d1b2a]/50 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleSaveTx} className="w-full max-w-md space-y-4 rounded-xl border border-[#e6e3dc] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#0d1b2a]">{editingTx ? 'Edit transaction' : txType === 'income' ? t.moneyReceived : t.moneySpent}</h2>
              <button type="button" onClick={() => setTxModalOpen(false)} className="p-1 text-slate-400"><X className="h-4 w-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#f3f1ec] p-1">
              <button type="button" onClick={() => setTxType('income')} className={`min-h-[36px] rounded text-xs font-semibold ${txType === 'income' ? 'bg-[#059669] text-white' : 'text-slate-600'}`}>{t.moneyReceived}</button>
              <button type="button" onClick={() => setTxType('expense')} className={`min-h-[36px] rounded text-xs font-semibold ${txType === 'expense' ? 'bg-[#2563eb] text-white' : 'text-slate-600'}`}>{t.moneySpent}</button>
            </div>
            <input type="number" min="0.01" step="0.01" required value={txAmount} onChange={(e) => setTxAmount(e.target.value)} placeholder="Amount (₹)" className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] px-3 font-mono text-sm" />
            <input type="text" required value={txDesc} onChange={(e) => setTxDesc(e.target.value)} placeholder="Description" className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] px-3 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <select value={txCat} onChange={(e) => setTxCat(e.target.value)} className="min-h-[42px] rounded-lg border border-[#e6e3dc] bg-white px-3 text-sm">
                {PERSONAL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={txMode} onChange={(e) => setTxMode(e.target.value as PaymentModePersonal)} className="min-h-[42px] rounded-lg border border-[#e6e3dc] bg-white px-3 text-sm">
                <option value="UPI">UPI</option><option value="Cash">Cash</option><option value="Bank">Bank</option><option value="Card">Card</option>
              </select>
            </div>
            <input type="date" required value={txDate} onChange={(e) => setTxDate(e.target.value)} className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] px-3 text-sm" />
            <button type="submit" disabled={busy} className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#2563eb] text-sm font-semibold text-white disabled:opacity-50">
              <Plus className="h-4 w-4" /> {editingTx ? 'Save changes' : 'Save entry'}
            </button>
          </form>
        </div>
      )}

      {/* Orli strictly scoped to Personal */}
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
          await onRefresh();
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
        }}
      />

      <ConfirmModal
        open={Boolean(deleteTxTarget)}
        title="Delete transaction?"
        body={`Remove "${deleteTxTarget?.description || ''}" from your Personal ledger?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (deleteTxTarget) void runAction(async () => { await deletePersonalTransaction(uid, deleteTxTarget.id); setDeleteTxTarget(null); });
        }}
        onCancel={() => setDeleteTxTarget(null)}
      />

      <ConfirmModal
        open={Boolean(confirmRecPost)}
        title="Post recurring entry?"
        body={`Post "${confirmRecPost?.title || ''}" (${formatINR(confirmRecPost?.amount || 0)}) to your Personal transactions and advance its next due date?`}
        confirmLabel="Confirm & post"
        onConfirm={() => {
          if (confirmRecPost) void runAction(async () => { await confirmPostRecurringAtomic(uid, confirmRecPost); setConfirmRecPost(null); });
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
