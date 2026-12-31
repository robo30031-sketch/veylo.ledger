import {
  AuditLogEntry,
  Customer,
  Invoice,
  KhataEntry,
  OperatingExpense,
  PersonalBill,
  PersonalBudget,
  PersonalGoal,
  PersonalRecurring,
  PersonalTransaction,
  Product,
  SupplierBill,
} from '../types/models';
import { addDaysIso, daysBetweenIso, formatINR, formatShortDate } from './format';

// =====================================================================
// 1. FINANCIAL FUTURE SIMULATOR (30 / 60 / 90-day projections)
// =====================================================================
export type ForecastHorizon = 30 | 60 | 90;

export interface FutureScenarioInputs {
  incomeDeltaPct: number; // -50 to +100
  expenseDeltaPct: number; // -50 to +100
  monthlySavingsContribution: number; // extra savings / reserve allocation per 30d
  oneTimeAdjustment: number; // positive windfall or negative shock on day 15
  expectedDuesCollectionPct?: number; // Business: % of customer dues expected over horizon
}

export interface ForecastPoint {
  day: number;
  date: string;
  label: string;
  baseline: number;
  scenario: number;
  conservative: number;
}

export interface FutureProjectionResult {
  hasData: boolean;
  horizonDays: ForecastHorizon;
  startingCash: number;
  historicalDaysObserved: number;
  avgDailyIncomeBaseline: number;
  avgDailyExpenseBaseline: number;
  recurringIncomePer30d: number;
  recurringExpensePer30d: number;
  obligationsDueInHorizon: number;
  baselineEnd: number;
  scenarioEnd: number;
  conservativeEnd: number;
  scenarioDeltaVsBaseline: number;
  estimatedRunwayDays: number | null; // null if cash flow is non-negative
  milestones: Array<{ day: 30 | 60 | 90; baseline: number; scenario: number; conservative: number }>;
  series: ForecastPoint[];
  assumptions: string[];
}

function buildForecastSeries(params: {
  startingCash: number;
  dailyIncomeBase: number;
  dailyExpenseBase: number;
  obligations: Array<{ amount: number; dayOffset: number }>;
  inputs: FutureScenarioInputs;
  horizon: ForecastHorizon;
  referenceDate: string;
  duesBonusTotal: number;
  assumptions: string[];
  historicalDaysObserved: number;
  recurringIncomePer30d: number;
  recurringExpensePer30d: number;
}): FutureProjectionResult {
  const {
    startingCash,
    dailyIncomeBase,
    dailyExpenseBase,
    obligations,
    inputs,
    horizon,
    referenceDate,
    duesBonusTotal,
    assumptions,
    historicalDaysObserved,
    recurringIncomePer30d,
    recurringExpensePer30d,
  } = params;

  const dailyIncomeScenario = Math.max(0, dailyIncomeBase * (1 + inputs.incomeDeltaPct / 100));
  const dailyExpenseScenario = Math.max(0, dailyExpenseBase * (1 + inputs.expenseDeltaPct / 100));
  const dailySavings = Math.max(0, inputs.monthlySavingsContribution) / 30;
  const dailyDuesScenario = Math.max(0, duesBonusTotal) / horizon;

  // Conservative assumes -12% inflow, +10% outflow
  const dailyIncomeCons = Math.max(0, dailyIncomeBase * 0.88);
  const dailyExpenseCons = Math.max(0, dailyExpenseBase * 1.1);

  const series: ForecastPoint[] = [];
  let baseBal = startingCash;
  let scenBal = startingCash;
  let consBal = startingCash;
  let runwayDays: number | null = null;

  const milestonesMap = new Map<number, { baseline: number; scenario: number; conservative: number }>();

  const obByDay = new Map<number, number>();
  let totalOb = 0;
  for (const ob of obligations) {
    if (ob.amount <= 0) continue;
    const clampedDay = Math.max(1, Math.min(horizon, ob.dayOffset));
    obByDay.set(clampedDay, (obByDay.get(clampedDay) || 0) + ob.amount);
    totalOb += ob.amount;
  }

  for (let day = 0; day <= 90; day++) {
    if (day > 0) {
      const obToday = obByDay.get(day) || 0;
      const windfall = day === 15 ? inputs.oneTimeAdjustment : 0;

      baseBal += dailyIncomeBase - dailyExpenseBase - obToday;
      scenBal += dailyIncomeScenario - dailyExpenseScenario - dailySavings + dailyDuesScenario - obToday + windfall;
      consBal += dailyIncomeCons - dailyExpenseCons - obToday;

      if (runwayDays === null && scenBal < 0) {
        runwayDays = day;
      }
    }

    if (day === 30 || day === 60 || day === 90) {
      milestonesMap.set(day, {
        baseline: Math.round(baseBal),
        scenario: Math.round(scenBal),
        conservative: Math.round(consBal),
      });
    }

    if (day <= horizon && (day % 5 === 0 || day === horizon)) {
      const date = addDaysIso(referenceDate, day);
      series.push({
        day,
        date,
        label: day === 0 ? 'Today' : formatShortDate(date),
        baseline: Math.round(baseBal),
        scenario: Math.round(scenBal),
        conservative: Math.round(consBal),
      });
    }
  }

  const endMs = milestonesMap.get(horizon) || {
    baseline: Math.round(startingCash),
    scenario: Math.round(startingCash),
    conservative: Math.round(startingCash),
  };

  return {
    hasData: historicalDaysObserved > 0 || startingCash !== 0 || totalOb > 0 || recurringIncomePer30d > 0 || recurringExpensePer30d > 0,
    horizonDays: horizon,
    startingCash: Math.round(startingCash),
    historicalDaysObserved,
    avgDailyIncomeBaseline: Math.round(dailyIncomeBase),
    avgDailyExpenseBaseline: Math.round(dailyExpenseBase),
    recurringIncomePer30d: Math.round(recurringIncomePer30d),
    recurringExpensePer30d: Math.round(recurringExpensePer30d),
    obligationsDueInHorizon: Math.round(totalOb),
    baselineEnd: endMs.baseline,
    scenarioEnd: endMs.scenario,
    conservativeEnd: endMs.conservative,
    scenarioDeltaVsBaseline: endMs.scenario - endMs.baseline,
    estimatedRunwayDays: runwayDays,
    milestones: ([30, 60, 90] as const).map((d) => ({
      day: d,
      ...(milestonesMap.get(d) || { baseline: 0, scenario: 0, conservative: 0 }),
    })),
    series,
    assumptions,
  };
}

export function computePersonalFutureProjection(params: {
  transactions: PersonalTransaction[];
  bills: PersonalBill[];
  recurring: PersonalRecurring[];
  inputs: FutureScenarioInputs;
  horizon: ForecastHorizon;
  referenceDate: string;
}): FutureProjectionResult {
  const { transactions, bills, recurring, inputs, horizon, referenceDate } = params;
  const totalIncome = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpense = transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const startingCash = totalIncome - totalExpense;

  const recent90 = transactions.filter((t) => {
    const diff = daysBetweenIso(t.date, referenceDate);
    return diff >= 0 && diff <= 90;
  });
  const distinctDates = new Set(recent90.map((t) => t.date));
  let spanDays = 30;
  if (recent90.length > 0) {
    const oldestDiff = Math.max(...recent90.map((t) => Math.max(1, daysBetweenIso(t.date, referenceDate))));
    spanDays = Math.min(90, Math.max(30, oldestDiff));
  }

  const nonRecRecentIncome = recent90
    .filter((t) => t.type === 'income' && !t.linkedRecurringId)
    .reduce((s, t) => s + t.amount, 0);
  const nonRecRecentExpense = recent90
    .filter((t) => t.type === 'expense' && !t.linkedRecurringId && !t.linkedBillId)
    .reduce((s, t) => s + t.amount, 0);

  let recInc30 = 0;
  let recExp30 = 0;
  for (const r of recurring) {
    if (!r.active) continue;
    const mult = r.frequency === 'daily' ? 30 : r.frequency === 'weekly' ? 4 : 1;
    if (r.type === 'income') recInc30 += r.amount * mult;
    else recExp30 += r.amount * mult;
  }

  const dailyIncomeBase = nonRecRecentIncome / spanDays + recInc30 / 30;
  const dailyExpenseBase = nonRecRecentExpense / spanDays + recExp30 / 30;

  const unpaidBills = bills
    .filter((b) => b.status === 'upcoming')
    .map((b) => ({
      amount: b.amount,
      dayOffset: Math.max(1, daysBetweenIso(referenceDate, b.dueDate)),
    }))
    .filter((b) => b.dayOffset <= horizon);

  const assumptions = [
    `Historical run-rate averages non-recurring entries over a ${spanDays}-day window (${distinctDates.size} active day${distinctDates.size === 1 ? '' : 's'}).`,
    `Active recurring items add ${formatINR(recInc30)} income and ${formatINR(recExp30)} expense per 30 days.`,
    `Unpaid bills due within ${horizon} days are deducted once on their due date.`,
    'Conservative band applies −12% inflow and +10% outflow variance.',
  ];

  return buildForecastSeries({
    startingCash,
    dailyIncomeBase,
    dailyExpenseBase,
    obligations: unpaidBills,
    inputs,
    horizon,
    referenceDate,
    duesBonusTotal: 0,
    assumptions,
    historicalDaysObserved: distinctDates.size,
    recurringIncomePer30d: recInc30,
    recurringExpensePer30d: recExp30,
  });
}

export function computeBusinessFutureProjection(params: {
  invoices: Invoice[];
  expenses: OperatingExpense[];
  khataEntries: KhataEntry[];
  customers: Customer[];
  supplierBills: SupplierBill[];
  inputs: FutureScenarioInputs;
  horizon: ForecastHorizon;
  referenceDate: string;
}): FutureProjectionResult {
  const { invoices, expenses, khataEntries, customers, supplierBills, inputs, horizon, referenceDate } = params;
  const activeInvoices = invoices.filter((i) => i.status !== 'draft');
  const allCashIn =
    activeInvoices.reduce((s, i) => s + i.paidAmount, 0) +
    khataEntries.filter((k) => k.type === 'repayment').reduce((s, k) => s + k.amount, 0);
  const allCashOut =
    expenses.reduce((s, e) => s + e.amount, 0) +
    supplierBills.reduce((s, b) => s + b.paidAmount, 0);
  const startingCash = allCashIn - allCashOut;

  const recentInv = activeInvoices.filter((i) => {
    const d = daysBetweenIso(i.date, referenceDate);
    return d >= 0 && d <= 90;
  });
  const recentExp = expenses.filter((e) => {
    const d = daysBetweenIso(e.date, referenceDate);
    return d >= 0 && d <= 90;
  });
  const recentRep = khataEntries.filter((k) => {
    const d = daysBetweenIso(k.date, referenceDate);
    return k.type === 'repayment' && d >= 0 && d <= 90;
  });

  const activeDates = new Set([
    ...recentInv.map((i) => i.date),
    ...recentExp.map((e) => e.date),
    ...recentRep.map((k) => k.date),
  ]);
  const allDiffs = Array.from(activeDates).map((dt) => Math.max(1, daysBetweenIso(dt, referenceDate)));
  const spanDays = allDiffs.length > 0 ? Math.min(90, Math.max(30, Math.max(...allDiffs))) : 30;

  const collected90 =
    recentInv.reduce((s, i) => s + i.paidAmount, 0) +
    recentRep.reduce((s, k) => s + k.amount, 0);
  const expenses90 = recentExp.reduce((s, e) => s + e.amount, 0);

  const unpaidSupplier = supplierBills
    .filter((b) => b.status !== 'paid')
    .map((b) => ({
      amount: Math.max(0, b.totalAmount - b.paidAmount),
      dayOffset: Math.max(1, daysBetweenIso(referenceDate, b.dueDate)),
    }))
    .filter((b) => b.dayOffset <= horizon);

  const totalDues = customers.reduce((s, c) => s + Math.max(0, c.outstandingDue), 0);
  const duesPct = Math.max(0, Math.min(100, inputs.expectedDuesCollectionPct ?? 35));
  const duesBonusTotal = totalDues * (duesPct / 100);

  const assumptions = [
    `Cash collections average recorded paid invoices and Khata repayments over ${spanDays} days.`,
    `Unpaid supplier bills due within ${horizon} days are deducted once on their due dates.`,
    `Scenario includes ${duesPct}% estimated collection of ${formatINR(totalDues)} customer dues.`,
    'Conservative band applies −12% collections and +10% operating cost variance.',
  ];

  return buildForecastSeries({
    startingCash,
    dailyIncomeBase: collected90 / spanDays,
    dailyExpenseBase: expenses90 / spanDays,
    obligations: unpaidSupplier,
    inputs,
    horizon,
    referenceDate,
    duesBonusTotal,
    assumptions,
    historicalDaysObserved: activeDates.size,
    recurringIncomePer30d: 0,
    recurringExpensePer30d: 0,
  });
}

// =====================================================================
// 2. LEDGER GUARDIAN (Read-only anomaly & integrity monitoring)
// =====================================================================
export type GuardianSeverity = 'high' | 'medium' | 'low';

export interface GuardianFinding {
  id: string;
  severity: GuardianSeverity;
  kind: 'duplicate' | 'unusual_spend' | 'inconsistent' | 'overdue' | 'suspicious_change';
  title: string;
  explanation: string;
  recommendation: string;
  evidence: Array<{ label: string; value: string }>;
  navigateTo: string;
  detectedDate: string;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function runLedgerGuardianPersonal(params: {
  transactions: PersonalTransaction[];
  budgets: PersonalBudget[];
  bills: PersonalBill[];
  referenceDate: string;
}): GuardianFinding[] {
  const { transactions, budgets, bills, referenceDate } = params;
  const findings: GuardianFinding[] = [];

  // 1. Duplicate transaction check (same type, amount, category, within 1 day)
  const seen = new Map<string, PersonalTransaction[]>();
  for (const tx of transactions) {
    const key = `${tx.type}|${Math.round(tx.amount)}|${tx.category.trim().toLowerCase()}`;
    const list = seen.get(key) || [];
    list.push(tx);
    seen.set(key, list);
  }
  for (const [key, list] of seen.entries()) {
    if (list.length < 2) continue;
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      const dayGap = Math.abs(daysBetweenIso(prev.date, curr.date));
      if (dayGap <= 1) {
        findings.push({
          id: `dup-${prev.id}-${curr.id}`,
          severity: 'high',
          kind: 'duplicate',
          title: `Possible duplicate ${curr.type}: ${curr.category}`,
          explanation: `Two ${curr.type} entries of ${formatINR(curr.amount)} were recorded under "${curr.category}" ${dayGap === 0 ? 'on the same day' : 'one day apart'}.`,
          recommendation: 'Verify both receipts in Transactions and remove one only if it was logged twice by mistake.',
          evidence: [
            { label: 'First entry', value: `${prev.date} · ${prev.description || prev.category} (${formatINR(prev.amount)})` },
            { label: 'Second entry', value: `${curr.date} · ${curr.description || curr.category} (${formatINR(curr.amount)})` },
            { label: 'Key', value: key.split('|').slice(0, 2).join(' · ') },
          ],
          navigateTo: 'transactions',
          detectedDate: curr.date,
        });
      }
    }
  }

  // 2. Unusual spending spike within a category (>= 3 entries and amount > 2.2x median)
  const byCategory = new Map<string, PersonalTransaction[]>();
  for (const tx of transactions) {
    if (tx.type !== 'expense' || tx.amount <= 0) continue;
    const cat = tx.category.trim();
    const list = byCategory.get(cat) || [];
    list.push(tx);
    byCategory.set(cat, list);
  }
  for (const [cat, list] of byCategory.entries()) {
    if (list.length < 3) continue;
    const med = median(list.map((t) => t.amount));
    if (med <= 0) continue;
    for (const tx of list) {
      if (tx.amount >= med * 2.2 && tx.amount - med >= 500) {
        const ratio = (tx.amount / med).toFixed(1);
        findings.push({
          id: `spike-${tx.id}`,
          severity: tx.amount >= med * 3.5 ? 'high' : 'medium',
          kind: 'unusual_spend',
          title: `Unusual expense in ${cat} (${ratio}× typical)`,
          explanation: `${formatINR(tx.amount)} on ${tx.date} is significantly higher than your median ${cat} spend of ${formatINR(med)}.`,
          recommendation: 'Confirm whether this was an intentional one-off purchase or a typing error (e.g., an extra zero).',
          evidence: [
            { label: 'Recorded amount', value: formatINR(tx.amount) },
            { label: 'Category median', value: formatINR(med) },
            { label: 'Description', value: tx.description || 'No note added' },
          ],
          navigateTo: 'transactions',
          detectedDate: tx.date,
        });
      }
    }
  }

  // 3. Inconsistent entries (future-dated or zero/negative amount)
  for (const tx of transactions) {
    if (tx.amount <= 0 || !Number.isFinite(tx.amount)) {
      findings.push({
        id: `badamt-${tx.id}`,
        severity: 'high',
        kind: 'inconsistent',
        title: `Zero or invalid amount in ${tx.category}`,
        explanation: `Entry "${tx.description || tx.category}" on ${tx.date} has an amount of ${formatINR(tx.amount)}.`,
        recommendation: 'Edit the entry in Transactions to enter the actual amount, or remove it if accidental.',
        evidence: [
          { label: 'Date', value: tx.date },
          { label: 'Mode', value: tx.paymentMode },
        ],
        navigateTo: 'transactions',
        detectedDate: tx.date,
      });
    } else if (daysBetweenIso(referenceDate, tx.date) > 1) {
      findings.push({
        id: `future-${tx.id}`,
        severity: 'low',
        kind: 'inconsistent',
        title: `Future-dated transaction (${tx.date})`,
        explanation: `Entry "${tx.description || tx.category}" (${formatINR(tx.amount)}) is dated ahead of today (${referenceDate}).`,
        recommendation: 'Use Scheduled Bills or Recurring for upcoming payments so current balances stay accurate.',
        evidence: [
          { label: 'Recorded date', value: tx.date },
          { label: 'Amount', value: formatINR(tx.amount) },
        ],
        navigateTo: 'transactions',
        detectedDate: tx.date,
      });
    }
  }

  // 4. Overdue unpaid bills
  for (const b of bills) {
    if (b.status !== 'upcoming') continue;
    const overdueDays = daysBetweenIso(b.dueDate, referenceDate);
    if (overdueDays > 0) {
      findings.push({
        id: `overdue-bill-${b.id}`,
        severity: overdueDays > 7 ? 'high' : 'medium',
        kind: 'overdue',
        title: `Overdue bill: ${b.title} (${overdueDays}d late)`,
        explanation: `${formatINR(b.amount)} was due on ${b.dueDate} and is still marked upcoming.`,
        recommendation: 'If you already paid it, mark it paid in Bills to keep your balance and reminders accurate.',
        evidence: [
          { label: 'Due date', value: b.dueDate },
          { label: 'Amount', value: formatINR(b.amount) },
        ],
        navigateTo: 'bills',
        detectedDate: b.dueDate,
      });
    }
  }

  // 5. Severe budget overrun (> 125%)
  const monthExpenses = transactions.filter(
    (t) => t.type === 'expense' && daysBetweenIso(t.date, referenceDate) >= 0 && daysBetweenIso(t.date, referenceDate) <= 30
  );
  for (const bud of budgets) {
    if (bud.monthlyLimit <= 0) continue;
    const spent = monthExpenses
      .filter((t) => t.category.toLowerCase() === bud.category.toLowerCase())
      .reduce((s, t) => s + t.amount, 0);
    const pct = Math.round((spent / bud.monthlyLimit) * 100);
    if (pct >= 125) {
      findings.push({
        id: `bud-over-${bud.id}`,
        severity: 'medium',
        kind: 'suspicious_change',
        title: `${bud.category} reached ${pct}% of monthly limit`,
        explanation: `Spent ${formatINR(spent)} against a ${formatINR(bud.monthlyLimit)} cap over the past 30 days.`,
        recommendation: 'Inspect entries in this category or review whether your monthly budget target needs updating.',
        evidence: [
          { label: 'Spent (30d)', value: formatINR(spent) },
          { label: 'Budget limit', value: formatINR(bud.monthlyLimit) },
        ],
        navigateTo: 'budgets',
        detectedDate: referenceDate,
      });
    }
  }

  const order: Record<GuardianSeverity, number> = { high: 0, medium: 1, low: 2 };
  return findings.sort((a, b) => order[a.severity] - order[b.severity] || b.detectedDate.localeCompare(a.detectedDate));
}

export function runLedgerGuardianBusiness(params: {
  invoices: Invoice[];
  expenses: OperatingExpense[];
  products: Product[];
  supplierBills: SupplierBill[];
  auditLogs: AuditLogEntry[];
  referenceDate: string;
}): GuardianFinding[] {
  const { invoices, expenses, products, supplierBills, auditLogs, referenceDate } = params;
  const findings: GuardianFinding[] = [];

  // 1. Duplicate operating expenses
  const expGroups = new Map<string, OperatingExpense[]>();
  for (const e of expenses) {
    const key = `${Math.round(e.amount)}|${e.category.trim().toLowerCase()}`;
    const list = expGroups.get(key) || [];
    list.push(e);
    expGroups.set(key, list);
  }
  for (const list of expGroups.values()) {
    if (list.length < 2) continue;
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
    for (let i = 1; i < sorted.length; i++) {
      const gap = Math.abs(daysBetweenIso(sorted[i - 1].date, sorted[i].date));
      if (gap <= 1) {
        findings.push({
          id: `bdup-${sorted[i - 1].id}-${sorted[i].id}`,
          severity: 'high',
          kind: 'duplicate',
          title: `Possible duplicate expense: ${sorted[i].category}`,
          explanation: `Two operating expenses of ${formatINR(sorted[i].amount)} were recorded ${gap === 0 ? 'on the same day' : 'one day apart'}.`,
          recommendation: 'Cross-check supplier vouchers in Expenses before removing any duplicate record.',
          evidence: [
            { label: 'First', value: `${sorted[i - 1].date} · ${sorted[i - 1].description || sorted[i - 1].category}` },
            { label: 'Second', value: `${sorted[i].date} · ${sorted[i].description || sorted[i].category}` },
          ],
          navigateTo: 'expenses',
          detectedDate: sorted[i].date,
        });
      }
    }
  }

  // 2. Duplicate same-day identical invoices
  const invGroups = new Map<string, Invoice[]>();
  for (const inv of invoices) {
    const key = `${inv.date}|${Math.round(inv.totalAmount)}|${inv.customerName.trim().toLowerCase()}`;
    const list = invGroups.get(key) || [];
    list.push(inv);
    invGroups.set(key, list);
  }
  for (const list of invGroups.values()) {
    if (list.length >= 2) {
      findings.push({
        id: `invdup-${list[0].id}-${list[1].id}`,
        severity: 'high',
        kind: 'duplicate',
        title: `Identical same-day invoices (${formatINR(list[0].totalAmount)})`,
        explanation: `${list.length} invoices for "${list[0].customerName}" have the exact same total on ${list[0].date}.`,
        recommendation: 'Review these invoices to ensure a sale was not billed twice.',
        evidence: list.slice(0, 3).map((inv) => ({ label: inv.invoiceNumber, value: `${inv.status} · ${formatINR(inv.totalAmount)}` })),
        navigateTo: 'invoices',
        detectedDate: list[0].date,
      });
    }
  }

  // 3. Unusual operating cost spike
  if (expenses.length >= 3) {
    const med = median(expenses.map((e) => e.amount));
    for (const e of expenses) {
      if (med > 0 && e.amount >= med * 2.5 && e.amount - med >= 1000) {
        findings.push({
          id: `bexp-spike-${e.id}`,
          severity: 'medium',
          kind: 'unusual_spend',
          title: `Unusual operating expense: ${e.category}`,
          explanation: `${formatINR(e.amount)} on ${e.date} is ${(e.amount / med).toFixed(1)}× your typical expense median (${formatINR(med)}).`,
          recommendation: 'Confirm whether this represents a bulk payment, annual charge, or entry error.',
          evidence: [
            { label: 'Amount', value: formatINR(e.amount) },
            { label: 'Median expense', value: formatINR(med) },
          ],
          navigateTo: 'expenses',
          detectedDate: e.date,
        });
      }
    }
  }

  // 4. Incomplete product cost pricing or selling below cost
  const missingCost = products.filter((p) => p.costPrice <= 0);
  if (missingCost.length > 0) {
    findings.push({
      id: 'missing-cost-products',
      severity: 'medium',
      kind: 'inconsistent',
      title: `${missingCost.length} product${missingCost.length === 1 ? '' : 's'} missing cost price`,
      explanation: 'Items without a cost price inflate estimated profit calculations in Reports.',
      recommendation: 'Update unit cost prices in Products for accurate gross margin and profit reporting.',
      evidence: missingCost.slice(0, 4).map((p) => ({ label: p.name, value: `Sell ${formatINR(p.sellingPrice)} · Cost ₹0` })),
      navigateTo: 'products',
      detectedDate: referenceDate,
    });
  }
  const belowCost = products.filter((p) => p.costPrice > 0 && p.sellingPrice < p.costPrice);
  for (const p of belowCost) {
    findings.push({
      id: `below-cost-${p.id}`,
      severity: 'high',
      kind: 'inconsistent',
      title: `${p.name} priced below cost`,
      explanation: `Selling price (${formatINR(p.sellingPrice)}) is below cost price (${formatINR(p.costPrice)}).`,
      recommendation: 'Verify pricing in Products so unintended losses are prevented during billing.',
      evidence: [
        { label: 'Selling price', value: formatINR(p.sellingPrice) },
        { label: 'Cost price', value: formatINR(p.costPrice) },
      ],
      navigateTo: 'products',
      detectedDate: referenceDate,
    });
  }

  // 5. Overdue supplier bills
  for (const sb of supplierBills) {
    if (sb.status === 'paid') continue;
    const overdue = daysBetweenIso(sb.dueDate, referenceDate);
    if (overdue > 0) {
      const rem = Math.max(0, sb.totalAmount - sb.paidAmount);
      findings.push({
        id: `overdue-sup-${sb.id}`,
        severity: overdue > 7 ? 'high' : 'medium',
        kind: 'overdue',
        title: `Overdue supplier bill: ${sb.supplierName}`,
        explanation: `${formatINR(rem)} remaining unpaid since ${sb.dueDate} (${overdue}d overdue).`,
        recommendation: 'Record a partial or full payment in Supplier Bills once settled.',
        evidence: [
          { label: 'Reference', value: sb.referenceNo },
          { label: 'Remaining', value: formatINR(rem) },
        ],
        navigateTo: 'bills',
        detectedDate: sb.dueDate,
      });
    }
  }

  // 6. Frequent manual stock adjustments
  const adjustments = auditLogs.filter((l) => l.action === 'adjustment');
  if (adjustments.length >= 4) {
    findings.push({
      id: 'many-adjustments',
      severity: 'low',
      kind: 'suspicious_change',
      title: `${adjustments.length} manual inventory adjustments logged`,
      explanation: 'Frequent manual stock changes can indicate shrinkage, unrecorded sales, or miscounts.',
      recommendation: 'Review Inventory Movements and perform a physical shelf count on adjusted SKUs.',
      evidence: adjustments.slice(0, 3).map((a) => ({ label: a.actorName, value: a.summary })),
      navigateTo: 'movements',
      detectedDate: referenceDate,
    });
  }

  const order: Record<GuardianSeverity, number> = { high: 0, medium: 1, low: 2 };
  return findings.sort((a, b) => order[a.severity] - order[b.severity] || b.detectedDate.localeCompare(a.detectedDate));
}

// =====================================================================
// 3. DECISION SANDBOX (Isolated what-if simulator; zero ledger mutation)
// =====================================================================
export type SandboxDecisionType = 'purchase' | 'expense' | 'savings' | 'repayment';

export interface SandboxDecisionInput {
  id: string;
  label: string;
  type: SandboxDecisionType;
  amount: number;
  months: number; // installments / duration in months (1 = one-time)
  annualInterestPct: number; // optional for purchase EMI / repayment
  category: string;
}

export interface SandboxOutcome {
  label: string;
  type: SandboxDecisionType;
  startingCash: number;
  monthlyImpact: number;
  day30Cash: number;
  day60Cash: number;
  day90Cash: number;
  totalInterestOrCost: number;
  totalOutflowOverTerm: number;
  riskLevel: 'comfortable' | 'tight' | 'shortfall';
  explanation: string;
  monthlySurplusAfter: number;
  canConvertToReal: boolean;
}

function calcEmi(principal: number, annualRatePct: number, months: number): number {
  const n = Math.max(1, Math.round(months));
  if (annualRatePct <= 0) return principal / n;
  const r = annualRatePct / 100 / 12;
  const factor = Math.pow(1 + r, n);
  return (principal * r * factor) / (factor - 1);
}

export function computeSandboxOutcome(params: {
  startingCash: number;
  monthlyInflow: number;
  monthlyOutflow: number;
  decision: SandboxDecisionInput;
}): SandboxOutcome {
  const { startingCash, monthlyInflow, monthlyOutflow, decision } = params;
  const amt = Math.max(0, decision.amount);
  const months = Math.max(1, Math.round(decision.months));
  const baseNetMonthly = monthlyInflow - monthlyOutflow;

  let monthlyImpact = 0; // negative reduces cash
  let immediateDrop = 0;
  let totalInterestOrCost = 0;
  let totalOutflowOverTerm = 0;
  let explanation = '';

  if (decision.type === 'purchase') {
    if (months === 1) {
      immediateDrop = amt;
      totalOutflowOverTerm = amt;
      explanation = `One-time purchase of ${formatINR(amt)} reduces cash immediately.`;
    } else {
      const emi = calcEmi(amt, decision.annualInterestPct, months);
      monthlyImpact = -emi;
      totalOutflowOverTerm = emi * months;
      totalInterestOrCost = Math.max(0, totalOutflowOverTerm - amt);
      explanation = `Financed over ${months} months at ${decision.annualInterestPct}% p.a. (${formatINR(emi)}/mo, est. interest ${formatINR(totalInterestOrCost)}).`;
    }
  } else if (decision.type === 'expense') {
    monthlyImpact = -amt;
    totalOutflowOverTerm = amt * months;
    explanation = `Adds ${formatINR(amt)}/month in recurring cost across ${months} month${months === 1 ? '' : 's'}.`;
  } else if (decision.type === 'savings') {
    monthlyImpact = -amt;
    totalOutflowOverTerm = amt * months;
    explanation = `Sets aside ${formatINR(amt)}/month, accumulating ${formatINR(amt * months)} over ${months} month${months === 1 ? '' : 's'}.`;
  } else {
    // repayment
    const monthlyPay = months === 1 ? amt : calcEmi(amt, decision.annualInterestPct, months);
    if (months === 1) {
      immediateDrop = amt;
      totalOutflowOverTerm = amt;
      explanation = `Lump-sum repayment clears ${formatINR(amt)} immediately without ongoing interest.`;
    } else {
      monthlyImpact = -monthlyPay;
      totalOutflowOverTerm = monthlyPay * months;
      totalInterestOrCost = Math.max(0, totalOutflowOverTerm - amt);
      explanation = `Repayment plan of ${formatINR(monthlyPay)}/month for ${months} months (est. interest ${formatINR(totalInterestOrCost)}).`;
    }
  }

  const day30Cash = Math.round(startingCash - immediateDrop + baseNetMonthly + monthlyImpact);
  const day60Cash = Math.round(day30Cash + baseNetMonthly + (months >= 2 ? monthlyImpact : 0));
  const day90Cash = Math.round(day60Cash + baseNetMonthly + (months >= 3 ? monthlyImpact : 0));
  const monthlySurplusAfter = Math.round(baseNetMonthly + (months > 1 || decision.type === 'expense' || decision.type === 'savings' ? monthlyImpact : 0));

  const minCash = Math.min(day30Cash, day60Cash, day90Cash);
  const riskLevel: SandboxOutcome['riskLevel'] =
    minCash < 0 ? 'shortfall' : monthlySurplusAfter < 0 ? 'tight' : 'comfortable';

  return {
    label: decision.label,
    type: decision.type,
    startingCash: Math.round(startingCash),
    monthlyImpact: Math.round(monthlyImpact),
    day30Cash,
    day60Cash,
    day90Cash,
    totalInterestOrCost: Math.round(totalInterestOrCost),
    totalOutflowOverTerm: Math.round(totalOutflowOverTerm),
    riskLevel,
    explanation,
    monthlySurplusAfter,
    canConvertToReal: amt > 0 && (decision.type === 'purchase' || decision.type === 'expense' || decision.type === 'repayment'),
  };
}

// =====================================================================
// 4. FINANCIAL DNA PROFILE (Behavioral analysis from real records)
// =====================================================================
export interface DnaDimension {
  key: string;
  label: string;
  value: number; // 0..100
  detail: string;
}

export interface MonthlyDnaPoint {
  month: string; // YYYY-MM
  label: string;
  inflow: number;
  outflow: number;
  net: number;
  ratePct: number;
}

export interface FinancialDnaReport {
  hasSufficientData: boolean;
  archetypeTitle: string;
  archetypeSummary: string;
  dimensions: DnaDimension[];
  monthlyHistory: MonthlyDnaPoint[];
  recommendations: string[];
  dataWindowLabel: string;
  compositeIndicator: number | null; // null when insufficient data
}

function monthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' });
}

function clamp100(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function computeFinancialDnaPersonal(params: {
  transactions: PersonalTransaction[];
  budgets: PersonalBudget[];
  bills: PersonalBill[];
  goals: PersonalGoal[];
  guardianCount: number;
  referenceDate: string;
}): FinancialDnaReport {
  const { transactions, budgets, bills, goals, guardianCount, referenceDate } = params;
  if (transactions.length < 3) {
    return {
      hasSufficientData: false,
      archetypeTitle: 'Profile Initializing',
      archetypeSummary: 'Record at least 3 transactions so VEYLO can analyze your real spending rhythm, saving habits, and bill consistency.',
      dimensions: [],
      monthlyHistory: [],
      recommendations: [
        'Log your primary income and daily expenses to unlock behavioral insights.',
        'Add at least one monthly budget and upcoming bill to measure discipline.',
      ],
      dataWindowLabel: `${transactions.length} recorded entr${transactions.length === 1 ? 'y' : 'ies'}`,
      compositeIndicator: null,
    };
  }

  const byMonth = new Map<string, { inflow: number; outflow: number }>();
  for (const tx of transactions) {
    const ym = tx.date.slice(0, 7);
    const cur = byMonth.get(ym) || { inflow: 0, outflow: 0 };
    if (tx.type === 'income') cur.inflow += tx.amount;
    else cur.outflow += tx.amount;
    byMonth.set(ym, cur);
  }
  const monthlyHistory: MonthlyDnaPoint[] = Array.from(byMonth.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-6)
    .map(([month, v]) => ({
      month,
      label: monthLabel(month),
      inflow: Math.round(v.inflow),
      outflow: Math.round(v.outflow),
      net: Math.round(v.inflow - v.outflow),
      ratePct: v.inflow > 0 ? Math.round(((v.inflow - v.outflow) / v.inflow) * 100) : 0,
    }));

  const totalInc = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExp = transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const savingsRate = totalInc > 0 ? ((totalInc - totalExp) / totalInc) * 100 : 0;
  const savingsScore = totalInc > 0 ? clamp100(savingsRate * 2.5 + 30) : 20;

  // Spending consistency from expense variance
  const expAmounts = transactions.filter((t) => t.type === 'expense').map((t) => t.amount);
  const expMean = expAmounts.length > 0 ? expAmounts.reduce((a, b) => a + b, 0) / expAmounts.length : 0;
  const expStd =
    expAmounts.length > 1
      ? Math.sqrt(expAmounts.reduce((s, x) => s + Math.pow(x - expMean, 2), 0) / expAmounts.length)
      : 0;
  const cv = expMean > 0 ? expStd / expMean : 0;
  const consistencyScore = expAmounts.length >= 2 ? clamp100(100 - cv * 38) : 60;

  // Budget & bill discipline
  const paidBills = bills.filter((b) => b.status === 'paid').length;
  const overdueBills = bills.filter((b) => b.status === 'upcoming' && daysBetweenIso(b.dueDate, referenceDate) > 0).length;
  const billScore = bills.length > 0 ? clamp100(((paidBills + (bills.length - paidBills - overdueBills) * 0.7) / bills.length) * 100) : 65;

  let budgetAdherence = 70;
  if (budgets.length > 0) {
    const recent30Exp = transactions.filter((t) => t.type === 'expense' && daysBetweenIso(t.date, referenceDate) <= 30);
    const within = budgets.filter((b) => {
      const s = recent30Exp.filter((t) => t.category.toLowerCase() === b.category.toLowerCase()).reduce((a, x) => a + x.amount, 0);
      return s <= b.monthlyLimit;
    }).length;
    budgetAdherence = clamp100((within / budgets.length) * 100);
  }
  const disciplineScore = clamp100(billScore * 0.5 + budgetAdherence * 0.5);

  const hygieneScore = clamp100(100 - guardianCount * 14);
  const composite = Math.round((savingsScore + consistencyScore + disciplineScore + hygieneScore) / 4);

  const archetypeTitle =
    savingsRate >= 25 && disciplineScore >= 75
      ? 'Disciplined Builder'
      : savingsRate >= 10
        ? 'Steady Balancer'
        : totalInc === 0
          ? 'Tracking Foundation'
          : 'Cash-Flow Rebuilder';

  const archetypeSummary =
    archetypeTitle === 'Disciplined Builder'
      ? `Saving ${Math.round(savingsRate)}% of recorded income with strong bill and budget control.`
      : archetypeTitle === 'Steady Balancer'
        ? `Maintaining a positive net rate (${Math.round(savingsRate)}%) with room to tighten spending variance.`
        : archetypeTitle === 'Tracking Foundation'
          ? 'Expenses are logged cleanly — add income entries to measure your true savings consistency.'
          : 'Recorded outflows are close to or above inflows. Focus on the top category leaks first.';

  const recs: string[] = [];
  if (savingsRate < 15 && totalInc > 0) recs.push(`Target increasing net surplus from ${Math.round(savingsRate)}% toward 20% by reviewing top expense categories.`);
  if (overdueBills > 0) recs.push(`Clear or update ${overdueBills} overdue bill${overdueBills === 1 ? '' : 's'} to keep obligations current.`);
  if (guardianCount > 0) recs.push(`Inspect ${guardianCount} open Ledger Guardian alert${guardianCount === 1 ? '' : 's'} to improve record cleanliness.`);
  if (goals.length === 0) recs.push('Create a savings goal so surplus cash is allocated intentionally.');
  if (recs.length === 0) recs.push('Keep recording entries consistently — your monthly behavioral trend is healthy.');

  return {
    hasSufficientData: true,
    archetypeTitle,
    archetypeSummary,
    dimensions: [
      { key: 'savings', label: 'Saving consistency', value: savingsScore, detail: totalInc > 0 ? `${Math.round(savingsRate)}% net surplus ratio` : 'No income recorded yet' },
      { key: 'consistency', label: 'Spending stability', value: consistencyScore, detail: `Coefficient of variation: ${cv.toFixed(2)}` },
      { key: 'discipline', label: 'Financial discipline', value: disciplineScore, detail: `${budgets.length} budget${budgets.length === 1 ? '' : 's'} · ${overdueBills} overdue bill${overdueBills === 1 ? '' : 's'}` },
      { key: 'hygiene', label: 'Record clarity', value: hygieneScore, detail: `${guardianCount} open Guardian notice${guardianCount === 1 ? '' : 's'}` },
    ],
    monthlyHistory,
    recommendations: recs.slice(0, 4),
    dataWindowLabel: `${transactions.length} entries across ${monthlyHistory.length} month${monthlyHistory.length === 1 ? '' : 's'}`,
    compositeIndicator: composite,
  };
}

export function computeFinancialDnaBusiness(params: {
  invoices: Invoice[];
  expenses: OperatingExpense[];
  products: Product[];
  supplierBills: SupplierBill[];
  guardianCount: number;
  referenceDate: string;
}): FinancialDnaReport {
  const { invoices, expenses, products, supplierBills, guardianCount, referenceDate } = params;
  const activeInvoices = invoices.filter((i) => i.status !== 'draft');
  const totalEntries = activeInvoices.length + expenses.length;

  if (totalEntries < 3) {
    return {
      hasSufficientData: false,
      archetypeTitle: 'Commercial DNA Initializing',
      archetypeSummary: 'Record at least 3 invoices or operating expenses to build your business behavioral profile.',
      dimensions: [],
      monthlyHistory: [],
      recommendations: [
        'Add products with accurate cost prices so gross margins stay reliable.',
        'Record sales and operating costs consistently across the month.',
      ],
      dataWindowLabel: `${totalEntries} commercial entr${totalEntries === 1 ? 'y' : 'ies'}`,
      compositeIndicator: null,
    };
  }

  const byMonth = new Map<string, { inflow: number; outflow: number }>();
  for (const inv of activeInvoices) {
    const ym = inv.date.slice(0, 7);
    const cur = byMonth.get(ym) || { inflow: 0, outflow: 0 };
    cur.inflow += inv.totalAmount;
    byMonth.set(ym, cur);
  }
  for (const exp of expenses) {
    const ym = exp.date.slice(0, 7);
    const cur = byMonth.get(ym) || { inflow: 0, outflow: 0 };
    cur.outflow += exp.amount;
    byMonth.set(ym, cur);
  }
  const monthlyHistory: MonthlyDnaPoint[] = Array.from(byMonth.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-6)
    .map(([month, v]) => ({
      month,
      label: monthLabel(month),
      inflow: Math.round(v.inflow),
      outflow: Math.round(v.outflow),
      net: Math.round(v.inflow - v.outflow),
      ratePct: v.inflow > 0 ? Math.round(((v.inflow - v.outflow) / v.inflow) * 100) : 0,
    }));

  const rev = activeInvoices.reduce((s, i) => s + i.totalAmount, 0);
  const cogs = activeInvoices.reduce((s, i) => s + i.cogsTotal, 0);
  const opEx = expenses.reduce((s, e) => s + e.amount, 0);
  const netMargin = rev > 0 ? ((rev - cogs - opEx) / rev) * 100 : 0;
  const marginScore = rev > 0 ? clamp100(netMargin * 2.2 + 35) : 25;

  const collected = activeInvoices.reduce((s, i) => s + i.paidAmount, 0);
  const collectionRatio = rev > 0 ? (collected / rev) * 100 : 60;
  const overdueSup = supplierBills.filter((b) => b.status !== 'paid' && daysBetweenIso(b.dueDate, referenceDate) > 0).length;
  const disciplineScore = clamp100(collectionRatio * 0.6 + (overdueSup === 0 ? 40 : Math.max(0, 40 - overdueSup * 12)));

  const completeCostRatio =
    products.length > 0 ? (products.filter((p) => p.costPrice > 0).length / products.length) * 100 : 75;
  const consistencyScore = clamp100(completeCostRatio);
  const hygieneScore = clamp100(100 - guardianCount * 14);
  const composite = Math.round((marginScore + disciplineScore + consistencyScore + hygieneScore) / 4);

  const archetypeTitle =
    netMargin >= 20 && collectionRatio >= 80
      ? 'High-Margin Operator'
      : netMargin >= 5
        ? 'Steady Growth Shop'
        : 'Cash-Cycle Watch';

  const recs: string[] = [];
  if (collectionRatio < 75 && rev > 0) recs.push(`Collection ratio is ${Math.round(collectionRatio)}% — follow up on open Khata credit balances.`);
  if (completeCostRatio < 100 && products.length > 0) recs.push('Add missing product cost prices to make gross profit reports exact.');
  if (overdueSup > 0) recs.push(`Resolve ${overdueSup} overdue supplier bill${overdueSup === 1 ? '' : 's'} to protect vendor credit.`);
  if (guardianCount > 0) recs.push(`Review ${guardianCount} open Ledger Guardian item${guardianCount === 1 ? '' : 's'}.`);
  if (recs.length === 0) recs.push('Operations show clean record discipline and balanced cash collection.');

  return {
    hasSufficientData: true,
    archetypeTitle,
    archetypeSummary: `Operating at ${Math.round(netMargin)}% estimated net margin with ${Math.round(collectionRatio)}% immediate sales collection.`,
    dimensions: [
      { key: 'margin', label: 'Margin health', value: marginScore, detail: `${Math.round(netMargin)}% estimated net margin` },
      { key: 'discipline', label: 'Cash discipline', value: disciplineScore, detail: `${Math.round(collectionRatio)}% collected · ${overdueSup} overdue bills` },
      { key: 'consistency', label: 'Cost completeness', value: consistencyScore, detail: `${Math.round(completeCostRatio)}% products priced with cost` },
      { key: 'hygiene', label: 'Audit clarity', value: hygieneScore, detail: `${guardianCount} open Guardian notice${guardianCount === 1 ? '' : 's'}` },
    ],
    monthlyHistory,
    recommendations: recs.slice(0, 4),
    dataWindowLabel: `${totalEntries} records across ${monthlyHistory.length} month${monthlyHistory.length === 1 ? '' : 's'}`,
    compositeIndicator: composite,
  };
}

// =====================================================================
// 5. VEYLO INTELLIGENCE (Period comparisons & investigation payloads)
// =====================================================================
export interface InvestigationResponse {
  headline: string;
  summary: string;
  actualFacts: Array<{ label: string; value: string }>;
  periodComparisons: Array<{ metric: string; current: string; previous: string; delta: string }>;
  estimates: Array<{ label: string; value: string; basis: string }>;
  missingInfo: string[];
  followUps: string[];
}

export function buildPersonalInvestigationContext(params: {
  transactions: PersonalTransaction[];
  bills: PersonalBill[];
  goals: PersonalGoal[];
  budgets: PersonalBudget[];
  referenceDate: string;
}) {
  const { transactions, bills, goals, budgets, referenceDate } = params;
  const cur30 = transactions.filter((t) => {
    const d = daysBetweenIso(t.date, referenceDate);
    return d >= 0 && d <= 30;
  });
  const prev30 = transactions.filter((t) => {
    const d = daysBetweenIso(t.date, referenceDate);
    return d > 30 && d <= 60;
  });

  const sumBy = (list: PersonalTransaction[], type: 'income' | 'expense') =>
    list.filter((t) => t.type === type).reduce((s, t) => s + t.amount, 0);

  const curInc = sumBy(cur30, 'income');
  const prevInc = sumBy(prev30, 'income');
  const curExp = sumBy(cur30, 'expense');
  const prevExp = sumBy(prev30, 'expense');

  const catDelta = new Map<string, { cur: number; prev: number }>();
  for (const t of cur30.filter((x) => x.type === 'expense')) {
    const c = catDelta.get(t.category) || { cur: 0, prev: 0 };
    c.cur += t.amount;
    catDelta.set(t.category, c);
  }
  for (const t of prev30.filter((x) => x.type === 'expense')) {
    const c = catDelta.get(t.category) || { cur: 0, prev: 0 };
    c.prev += t.amount;
    catDelta.set(t.category, c);
  }

  return {
    workspace: 'personal',
    referenceDate,
    counts: { transactions: transactions.length, bills: bills.length, goals: goals.length, budgets: budgets.length },
    current30d: { income: Math.round(curInc), expenses: Math.round(curExp), net: Math.round(curInc - curExp) },
    previous30d: { income: Math.round(prevInc), expenses: Math.round(prevExp), net: Math.round(prevInc - prevExp) },
    categoryChanges: Array.from(catDelta.entries())
      .map(([category, v]) => ({ category, current30d: Math.round(v.cur), previous30d: Math.round(v.prev), delta: Math.round(v.cur - v.prev) }))
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
      .slice(0, 6),
    unpaidBillsTotal: Math.round(bills.filter((b) => b.status === 'upcoming').reduce((s, b) => s + b.amount, 0)),
    goalsSavedTotal: Math.round(goals.reduce((s, g) => s + g.currentAmount, 0)),
  };
}

export function buildBusinessInvestigationContext(params: {
  invoices: Invoice[];
  expenses: OperatingExpense[];
  customers: Customer[];
  supplierBills: SupplierBill[];
  products: Product[];
  referenceDate: string;
}) {
  const { invoices, expenses, customers, supplierBills, products, referenceDate } = params;
  const activeInv = invoices.filter((i) => i.status !== 'draft');
  const inWin = <T extends { date: string }>(arr: T[], min: number, max: number) =>
    arr.filter((x) => {
      const d = daysBetweenIso(x.date, referenceDate);
      return d >= min && d <= max;
    });

  const curInv = inWin(activeInv, 0, 30);
  const prevInv = inWin(activeInv, 31, 60);
  const curExp = inWin(expenses, 0, 30);
  const prevExp = inWin(expenses, 31, 60);

  return {
    workspace: 'business',
    referenceDate,
    counts: {
      invoices: activeInv.length,
      expenses: expenses.length,
      products: products.length,
      customers: customers.length,
      supplierBills: supplierBills.length,
    },
    current30d: {
      salesRevenue: Math.round(curInv.reduce((s, i) => s + i.totalAmount, 0)),
      operatingExpenses: Math.round(curExp.reduce((s, e) => s + e.amount, 0)),
      cogs: Math.round(curInv.reduce((s, i) => s + i.cogsTotal, 0)),
    },
    previous30d: {
      salesRevenue: Math.round(prevInv.reduce((s, i) => s + i.totalAmount, 0)),
      operatingExpenses: Math.round(prevExp.reduce((s, e) => s + e.amount, 0)),
      cogs: Math.round(prevInv.reduce((s, i) => s + i.cogsTotal, 0)),
    },
    customerDuesTotal: Math.round(customers.reduce((s, c) => s + c.outstandingDue, 0)),
    supplierPayablesTotal: Math.round(supplierBills.reduce((s, b) => s + Math.max(0, b.totalAmount - b.paidAmount), 0)),
    lowStockCount: products.filter((p) => p.stock <= p.reorderThreshold).length,
  };
}

function fmtDelta(cur: number, prev: number): string {
  const diff = cur - prev;
  if (prev === 0) return diff === 0 ? 'No change' : `${formatINR(diff, true)} (new)`;
  const pct = Math.round((diff / prev) * 100);
  return `${formatINR(diff, true)} (${pct >= 0 ? `+${pct}` : pct}%)`;
}

export function runLocalPersonalInvestigation(
  question: string,
  ctx: ReturnType<typeof buildPersonalInvestigationContext>
): InvestigationResponse {
  if (ctx.counts.transactions === 0 && ctx.counts.bills === 0) {
    return {
      headline: 'Not enough Personal records to investigate yet',
      summary: 'Add income, expenses, or bills so VEYLO Intelligence can compare periods and surface evidence-backed drivers.',
      actualFacts: [{ label: 'Recorded entries', value: '0' }],
      periodComparisons: [],
      estimates: [],
      missingInfo: ['No Personal transactions or bills recorded.'],
      followUps: ['How do I start tracking monthly spending?'],
    };
  }
  const topDriver = ctx.categoryChanges[0];
  return {
    headline: `Investigation: ${question.slice(0, 72)}`,
    summary: topDriver
      ? `Last 30 days net flow is ${formatINR(ctx.current30d.net, true)} vs ${formatINR(ctx.previous30d.net, true)} in the prior 30 days. Largest category movement: ${topDriver.category} (${fmtDelta(topDriver.current30d, topDriver.previous30d)}).`
      : `Last 30 days recorded ${formatINR(ctx.current30d.income)} income and ${formatINR(ctx.current30d.expenses)} expenses (net ${formatINR(ctx.current30d.net, true)}).`,
    actualFacts: [
      { label: 'Unpaid bills', value: formatINR(ctx.unpaidBillsTotal) },
      { label: 'Total saved in goals', value: formatINR(ctx.goalsSavedTotal) },
      { label: 'Entries analyzed', value: String(ctx.counts.transactions) },
    ],
    periodComparisons: [
      { metric: 'Income (30d)', current: formatINR(ctx.current30d.income), previous: formatINR(ctx.previous30d.income), delta: fmtDelta(ctx.current30d.income, ctx.previous30d.income) },
      { metric: 'Expenses (30d)', current: formatINR(ctx.current30d.expenses), previous: formatINR(ctx.previous30d.expenses), delta: fmtDelta(ctx.current30d.expenses, ctx.previous30d.expenses) },
      { metric: 'Net flow (30d)', current: formatINR(ctx.current30d.net, true), previous: formatINR(ctx.previous30d.net, true), delta: fmtDelta(ctx.current30d.net, ctx.previous30d.net) },
    ],
    estimates: [
      {
        label: 'Next 30d run-rate estimate',
        value: formatINR(ctx.current30d.net - ctx.unpaidBillsTotal, true),
        basis: 'Current 30d net flow minus unpaid bills (local summary)',
      },
    ],
    missingInfo: ['Live Groq AI is not configured yet — showing exact deterministic ledger comparisons.'],
    followUps: ['Which category changed the most?', 'How do unpaid bills affect my runway?'],
  };
}

export function runLocalBusinessInvestigation(
  question: string,
  ctx: ReturnType<typeof buildBusinessInvestigationContext>
): InvestigationResponse {
  if (ctx.counts.invoices === 0 && ctx.counts.expenses === 0) {
    return {
      headline: 'Not enough Business records to investigate yet',
      summary: 'Complete a sale or record an operating expense to compare 30-day windows and uncover margin drivers.',
      actualFacts: [{ label: 'Products tracked', value: String(ctx.counts.products) }],
      periodComparisons: [],
      estimates: [],
      missingInfo: ['No invoices or operating expenses recorded yet.'],
      followUps: ['What records should I add first?'],
    };
  }
  const curProfit = ctx.current30d.salesRevenue - ctx.current30d.cogs - ctx.current30d.operatingExpenses;
  const prevProfit = ctx.previous30d.salesRevenue - ctx.previous30d.cogs - ctx.previous30d.operatingExpenses;
  return {
    headline: `Investigation: ${question.slice(0, 72)}`,
    summary: `Sales moved from ${formatINR(ctx.previous30d.salesRevenue)} to ${formatINR(ctx.current30d.salesRevenue)} while operating costs moved from ${formatINR(ctx.previous30d.operatingExpenses)} to ${formatINR(ctx.current30d.operatingExpenses)}.`,
    actualFacts: [
      { label: 'Customer dues (Khata)', value: formatINR(ctx.customerDuesTotal) },
      { label: 'Supplier payables', value: formatINR(ctx.supplierPayablesTotal) },
      { label: 'Low stock items', value: String(ctx.lowStockCount) },
    ],
    periodComparisons: [
      { metric: 'Sales revenue (30d)', current: formatINR(ctx.current30d.salesRevenue), previous: formatINR(ctx.previous30d.salesRevenue), delta: fmtDelta(ctx.current30d.salesRevenue, ctx.previous30d.salesRevenue) },
      { metric: 'Operating costs (30d)', current: formatINR(ctx.current30d.operatingExpenses), previous: formatINR(ctx.previous30d.operatingExpenses), delta: fmtDelta(ctx.current30d.operatingExpenses, ctx.previous30d.operatingExpenses) },
      { metric: 'Est. profit (30d)', current: formatINR(curProfit, true), previous: formatINR(prevProfit, true), delta: fmtDelta(curProfit, prevProfit) },
    ],
    estimates: [
      {
        label: 'Receivables vs payables spread',
        value: formatINR(ctx.customerDuesTotal - ctx.supplierPayablesTotal, true),
        basis: 'Recorded Khata dues minus remaining supplier bills',
      },
    ],
    missingInfo: ['Live Groq AI is not configured yet — showing exact deterministic ledger comparisons.'],
    followUps: ['How much cash is tied up in dues?', 'Which costs grew vs last month?'],
  };
}
