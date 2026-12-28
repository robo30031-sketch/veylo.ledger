import {
  BusinessBudget,
  Customer,
  DateRangeKey,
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
import { addDaysIso, daysBetweenIso, formatShortDate } from './format';

export function filterByDateRange<T extends { date: string }>(
  items: T[],
  range: DateRangeKey,
  referenceDate: string
): T[] {
  if (range === 'all') return items;
  const maxDays = range === '7d' ? 7 : range === '30d' ? 30 : 90;
  return items.filter((item) => {
    const diff = daysBetweenIso(item.date, referenceDate);
    return diff >= 0 && diff <= maxDays;
  });
}

export function getPreviousPeriodDates<T extends { date: string }>(
  items: T[],
  range: DateRangeKey,
  referenceDate: string
): T[] {
  if (range === 'all') return [];
  const span = range === '7d' ? 7 : range === '30d' ? 30 : 90;
  const start = span + 1;
  const end = span * 2;
  return items.filter((item) => {
    const diff = daysBetweenIso(item.date, referenceDate);
    return diff >= start && diff <= end;
  });
}

// ---------------- PERSONAL CALCULATIONS ----------------
export interface PersonalSummary {
  income: number;
  expenses: number;
  netCashFlow: number;
  totalCashBalance: number;
  goalSaved: number;
  goalTarget: number;
  upcomingBillsTotal: number;
  upcomingBillsCount: number;
  upcomingBills7d: number;
  projectedRecurringIncome30d: number;
  projectedRecurringExpenses30d: number;
  projectedBalanceAfterBills: number;
  transactionCount: number;
}

export function computePersonalSummary(params: {
  transactions: PersonalTransaction[];
  goals: PersonalGoal[];
  bills: PersonalBill[];
  recurring: PersonalRecurring[];
  range: DateRangeKey;
  referenceDate: string;
}): PersonalSummary {
  const { transactions, goals, bills, recurring, range, referenceDate } = params;
  const ranged = filterByDateRange(transactions, range, referenceDate);
  const income = ranged.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expenses = ranged.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  const totalIncome = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpenses = transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const totalCashBalance = totalIncome - totalExpenses;

  const goalSaved = goals.reduce((s, g) => s + g.currentAmount, 0);
  const goalTarget = goals.reduce((s, g) => s + g.targetAmount, 0);

  const unpaidBills = bills.filter((b) => b.status === 'upcoming');
  const upcomingBillsTotal = unpaidBills.reduce((s, b) => s + b.amount, 0);
  const upcomingBills7d = unpaidBills
    .filter((b) => {
      const daysUntil = daysBetweenIso(referenceDate, b.dueDate);
      return daysUntil >= -3 && daysUntil <= 7;
    })
    .reduce((s, b) => s + b.amount, 0);

  let projectedRecurringIncome30d = 0;
  let projectedRecurringExpenses30d = 0;
  for (const r of recurring) {
    if (!r.active) continue;
    const multiplier = r.frequency === 'daily' ? 30 : r.frequency === 'weekly' ? 4 : 1;
    if (r.type === 'income') projectedRecurringIncome30d += r.amount * multiplier;
    else projectedRecurringExpenses30d += r.amount * multiplier;
  }

  const projectedBalanceAfterBills =
    totalCashBalance + projectedRecurringIncome30d - upcomingBillsTotal - projectedRecurringExpenses30d;

  return {
    income,
    expenses,
    netCashFlow: income - expenses,
    totalCashBalance,
    goalSaved,
    goalTarget,
    upcomingBillsTotal,
    upcomingBillsCount: unpaidBills.length,
    upcomingBills7d,
    projectedRecurringIncome30d,
    projectedRecurringExpenses30d,
    projectedBalanceAfterBills,
    transactionCount: ranged.length,
  };
}

export interface CategorySlice {
  category: string;
  amount: number;
  percentage: number;
}

export function computeCategoryBreakdown(
  items: Array<{ category: string; amount: number }>
): CategorySlice[] {
  const totals = new Map<string, number>();
  let grandTotal = 0;
  for (const item of items) {
    if (item.amount <= 0) continue;
    totals.set(item.category, (totals.get(item.category) || 0) + item.amount);
    grandTotal += item.amount;
  }
  if (grandTotal <= 0) return [];
  return Array.from(totals.entries())
    .map(([category, amount]) => ({
      category,
      amount,
      percentage: Math.round((amount / grandTotal) * 100),
    }))
    .sort((a, b) => b.amount - a.amount);
}

export function computePersonalBudgetUsage(
  budgets: PersonalBudget[],
  transactions: PersonalTransaction[],
  range: DateRangeKey,
  referenceDate: string
) {
  const expenses = filterByDateRange(transactions, range, referenceDate).filter((t) => t.type === 'expense');
  return budgets.map((b) => {
    const spent = expenses
      .filter((t) => t.category.toLowerCase() === b.category.toLowerCase())
      .reduce((s, t) => s + t.amount, 0);
    const pct = b.monthlyLimit > 0 ? Math.round((spent / b.monthlyLimit) * 100) : 0;
    return {
      ...b,
      spent,
      remaining: b.monthlyLimit - spent,
      percentage: pct,
      isOver: spent > b.monthlyLimit,
    };
  });
}

export interface CashFlowPoint {
  date: string;
  label: string;
  inflow: number;
  outflow: number;
}

export function computePersonalCashFlowSeries(
  transactions: PersonalTransaction[],
  range: DateRangeKey,
  referenceDate: string
): CashFlowPoint[] {
  const ranged = filterByDateRange(transactions, range, referenceDate);
  if (ranged.length === 0) return [];
  const buckets = new Map<string, { inflow: number; outflow: number }>();
  for (const tx of ranged) {
    const cur = buckets.get(tx.date) || { inflow: 0, outflow: 0 };
    if (tx.type === 'income') cur.inflow += tx.amount;
    else cur.outflow += tx.amount;
    buckets.set(tx.date, cur);
  }
  return Array.from(buckets.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, val]) => ({
      date,
      label: formatShortDate(date),
      inflow: val.inflow,
      outflow: val.outflow,
    }));
}

export function nextRecurringDate(currentIso: string, frequency: 'daily' | 'weekly' | 'monthly'): string {
  if (frequency === 'daily') return addDaysIso(currentIso, 1);
  if (frequency === 'weekly') return addDaysIso(currentIso, 7);
  const [y, m, d] = currentIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m, Math.min(d, 28)));
  return dt.toISOString().slice(0, 10);
}

// ---------------- BUSINESS CALCULATIONS ----------------
export interface BusinessSummary {
  salesRevenue: number;
  cashCollectedFromSales: number;
  repaymentsCollected: number;
  cogsTotal: number;
  hasCompleteCost: boolean;
  operatingExpenses: number;
  supplierPaymentsTotal: number;
  estimatedProfit: number;
  outstandingCustomerDues: number;
  supplierPayables: number;
  availableCash: number;
  lowStockCount: number;
  invoiceCount: number;
}

export function computeBusinessSummary(params: {
  invoices: Invoice[];
  expenses: OperatingExpense[];
  khataEntries: KhataEntry[];
  customers: Customer[];
  supplierBills: SupplierBill[];
  products: Product[];
  range: DateRangeKey;
  referenceDate: string;
  locationFilter?: string;
  departmentFilter?: string;
}): BusinessSummary {
  const {
    invoices,
    expenses,
    khataEntries,
    customers,
    supplierBills,
    products,
    range,
    referenceDate,
    locationFilter,
    departmentFilter,
  } = params;

  const matchLoc = (loc?: string) => !locationFilter || locationFilter === 'all' || loc === locationFilter;
  const matchDept = (dept?: string) => !departmentFilter || departmentFilter === 'all' || dept === departmentFilter;

  const scopedInvoices = invoices.filter(
    (inv) => inv.status !== 'draft' && matchLoc(inv.locationId) && matchDept(inv.department)
  );
  const rangedInvoices = filterByDateRange(scopedInvoices, range, referenceDate);

  const scopedExpenses = expenses.filter((e) => matchLoc(e.locationId) && matchDept(e.department));
  const rangedExpenses = filterByDateRange(scopedExpenses, range, referenceDate);

  const salesRevenue = rangedInvoices.reduce((s, inv) => s + inv.totalAmount, 0);
  const cogsTotal = rangedInvoices.reduce((s, inv) => s + inv.cogsTotal, 0);
  const hasCompleteCost = rangedInvoices.length === 0 ? true : rangedInvoices.every((inv) => inv.hasCompleteCost);
  const operatingExpenses = rangedExpenses.reduce((s, e) => s + e.amount, 0);

  // Profit = Revenue - COGS - Operating Expenses (distinct from cash flow & supplier bill payments!)
  const estimatedProfit = salesRevenue - cogsTotal - operatingExpenses;

  // Cash flow calculation (all-time for available cash balance, avoiding double-counting credit sales or repayments)
  const allCashFromInvoices = scopedInvoices.reduce((s, inv) => s + inv.paidAmount, 0);
  const allRepayments = khataEntries.filter((k) => k.type === 'repayment').reduce((s, k) => s + k.amount, 0);
  const allOpExpenses = scopedExpenses.reduce((s, e) => s + e.amount, 0);
  const allSupplierPaid = supplierBills
    .filter((b) => matchLoc(b.locationId || 'all') && matchDept(b.department || 'all'))
    .reduce((s, b) => s + b.paidAmount, 0);

  const availableCash = allCashFromInvoices + allRepayments - allOpExpenses - allSupplierPaid;

  const cashCollectedFromSales = rangedInvoices.reduce((s, inv) => s + inv.paidAmount, 0);
  const repaymentsCollected = filterByDateRange(khataEntries, range, referenceDate)
    .filter((k) => k.type === 'repayment')
    .reduce((s, k) => s + k.amount, 0);

  const outstandingCustomerDues = customers.reduce((s, c) => s + c.outstandingDue, 0);
  const supplierPayables = supplierBills.reduce((s, b) => s + Math.max(0, b.totalAmount - b.paidAmount), 0);
  const lowStockCount = products.filter((p) => p.stock <= p.reorderThreshold && matchLoc(p.locationId)).length;

  return {
    salesRevenue,
    cashCollectedFromSales,
    repaymentsCollected,
    cogsTotal,
    hasCompleteCost,
    operatingExpenses,
    supplierPaymentsTotal: allSupplierPaid,
    estimatedProfit,
    outstandingCustomerDues,
    supplierPayables,
    availableCash,
    lowStockCount,
    invoiceCount: rangedInvoices.length,
  };
}

export function computeBusinessCashFlowSeries(
  invoices: Invoice[],
  khataEntries: KhataEntry[],
  expenses: OperatingExpense[],
  range: DateRangeKey,
  referenceDate: string
): CashFlowPoint[] {
  const buckets = new Map<string, { inflow: number; outflow: number }>();
  const rangedInv = filterByDateRange(
    invoices.filter((i) => i.status !== 'draft'),
    range,
    referenceDate
  );
  const rangedRepay = filterByDateRange(
    khataEntries.filter((k) => k.type === 'repayment'),
    range,
    referenceDate
  );
  const rangedExp = filterByDateRange(expenses, range, referenceDate);

  for (const inv of rangedInv) {
    if (inv.paidAmount <= 0) continue;
    const c = buckets.get(inv.date) || { inflow: 0, outflow: 0 };
    c.inflow += inv.paidAmount;
    buckets.set(inv.date, c);
  }
  for (const rep of rangedRepay) {
    const c = buckets.get(rep.date) || { inflow: 0, outflow: 0 };
    c.inflow += rep.amount;
    buckets.set(rep.date, c);
  }
  for (const exp of rangedExp) {
    const c = buckets.get(exp.date) || { inflow: 0, outflow: 0 };
    c.outflow += exp.amount;
    buckets.set(exp.date, c);
  }
  return Array.from(buckets.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, val]) => ({
      date,
      label: formatShortDate(date),
      inflow: val.inflow,
      outflow: val.outflow,
    }));
}

export function computeBusinessBudgetUsage(
  budgets: BusinessBudget[],
  expenses: OperatingExpense[],
  range: DateRangeKey,
  referenceDate: string
) {
  const ranged = filterByDateRange(expenses, range, referenceDate);
  return budgets.map((b) => {
    const spent = ranged
      .filter(
        (e) =>
          (b.category === 'All' || e.category.toLowerCase() === b.category.toLowerCase()) &&
          (b.locationId === 'all' || e.locationId === b.locationId)
      )
      .reduce((s, e) => s + e.amount, 0);
    const pct = b.monthlyLimit > 0 ? Math.round((spent / b.monthlyLimit) * 100) : 0;
    return { ...b, spent, percentage: pct, isOver: spent > b.monthlyLimit };
  });
}

export function validateSaleCart(
  cart: Array<{ productId: string; quantity: number }>,
  products: Product[]
): { ok: boolean; error?: string } {
  if (cart.length === 0) return { ok: false, error: 'Add at least one product to complete the sale.' };
  for (const line of cart) {
    const prod = products.find((p) => p.id === line.productId);
    if (!prod) return { ok: false, error: 'A selected product no longer exists in your catalog.' };
    if (!Number.isFinite(line.quantity) || line.quantity <= 0) {
      return { ok: false, error: `Quantity for ${prod.name} must be greater than zero.` };
    }
    if (line.quantity > prod.stock) {
      return {
        ok: false,
        error: `Insufficient stock for ${prod.name}. Available: ${prod.stock} ${prod.unit}.`,
      };
    }
  }
  return { ok: true };
}

export function computeScenarioProjection(params: {
  baseRevenue: number;
  baseExpenses: number;
  baseCash: number;
  salesDeltaPct: number;
  expenseDeltaPct: number;
}) {
  const projectedRevenue = Math.round(params.baseRevenue * (1 + params.salesDeltaPct / 100));
  const projectedExpenses = Math.round(params.baseExpenses * (1 + params.expenseDeltaPct / 100));
  const projectedNet = projectedRevenue - projectedExpenses;
  const projectedCash = params.baseCash + projectedNet;
  return { projectedRevenue, projectedExpenses, projectedNet, projectedCash };
}

// Safe RFC 4180 CSV exporter (guards spreadsheet formula injection)
export function buildSafeCsv(headers: string[], rows: Array<Array<string | number>>): string {
  const escapeCell = (raw: string | number): string => {
    let str = String(raw ?? '');
    if (typeof raw === 'string' && /^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const lines = [headers.map(escapeCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCell).join(','));
  }
  return lines.join('\r\n');
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
