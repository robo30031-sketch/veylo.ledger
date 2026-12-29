import {
  ApprovalRequest,
  InventoryMovement,
  Invoice,
  KhataEntry,
  Language,
  OperatingExpense,
  PersonalBill,
  PersonalBudget,
  PersonalGoal,
  PersonalTransaction,
  Product,
  SupplierBill,
} from '../types/models';
import { daysBetweenIso, formatINR } from './format';

export interface NexusGreeting {
  headline: string;
  message: string;
}

export function getRotatedGreeting(
  name: string,
  workspace: 'personal' | 'business',
  language: Language,
  hasData: boolean,
  hour: number = new Date().getHours(),
  daySeed: number = new Date().getDate()
): NexusGreeting {
  const cleanName = name.trim() || (workspace === 'business' ? 'Partner' : 'Friend');
  const timeBucket = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';

  if (language === 'kn') {
    const greetingsKn = [
      `ಶುಭ ${timeBucket === 'morning' ? 'ಬೆಳಗು' : timeBucket === 'afternoon' ? 'ಮಧ್ಯಾಹ್ನ' : 'ಸಂಜೆ'}, ${cleanName}`,
      `ಸ್ವಾಗತ, ${cleanName}`,
      `ಮತ್ತೆ ಸ್ವಾಗತ, ${cleanName}`,
    ];
    const messagesPersonal = hasData
      ? [
          'ನಿಮ್ಮ ದಾಖಲಿತ ವಹಿವಾಟುಗಳು, ಬಿಲ್‌ಗಳು ಮತ್ತು ಉಳಿತಾಯ ಪ್ರಗತಿ ಒಂದೇ ನೋಟದಲ್ಲಿ ಸಿದ್ಧವಾಗಿದೆ.',
          'ಇಂದಿನ ಹಣದ ಚಲನೆಯನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಮುಂಬರುವ ಬಿಲ್‌ಗಳನ್ನು ಮುಂಚಿತವಾಗಿ ಯೋಜಿಸಿ.',
        ]
      : ['ನಿಮ್ಮ ವೈಯಕ್ತಿಕ ಲೆಡ್ಜರ್ ₹0 ನಿಂದ ಪ್ರಾರಂಭವಾಗುತ್ತದೆ. ಮೊದಲ ಆದಾಯ ಅಥವಾ ಖರ್ಚನ್ನು ದಾಖಲಿಸಿ.'];
    const messagesBiz = hasData
      ? [
          'ನಿಮ್ಮ ಮಾರಾಟ, ದಾಸ್ತಾನು ಮತ್ತು ಗ್ರಾಹಕರ ಬಾಕಿ ಮಾಹಿತಿ ನವೀಕೃತವಾಗಿದೆ.',
          'ಇಂದಿನ ನಗದು ಹರಿವು ಮತ್ತು ಕಡಿಮೆ ದಾಸ್ತಾನು ಎಚ್ಚರಿಕೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.',
        ]
      : ['ನಿಮ್ಮ ವ್ಯವಹಾರ ಲೆಡ್ಜರ್ ₹0 ನಿಂದ ಪ್ರಾರಂಭವಾಗುತ್ತದೆ. ಮೊದಲ ಉತ್ಪನ್ನ ಅಥವಾ ಮಾರಾಟವನ್ನು ಸೇರಿಸಿ.'];
    const msgs = workspace === 'business' ? messagesBiz : messagesPersonal;
    return {
      headline: greetingsKn[daySeed % greetingsKn.length],
      message: msgs[daySeed % msgs.length],
    };
  }

  const headlines =
    timeBucket === 'morning'
      ? [`Good morning, ${cleanName}`, `Fresh start, ${cleanName}`, `Welcome back, ${cleanName}`]
      : timeBucket === 'afternoon'
        ? [`Good afternoon, ${cleanName}`, `Midday check-in, ${cleanName}`, `Welcome back, ${cleanName}`]
        : [`Good evening, ${cleanName}`, `Evening snapshot, ${cleanName}`, `Welcome back, ${cleanName}`];

  const personalMessages = hasData
    ? [
        'Your cash flow, upcoming bills, and savings goals are organized in one calm view.',
        'Every number below comes strictly from your recorded entries — tap any segment to drill in.',
        'Ready to track today’s spending or check what stays left after upcoming bills?',
      ]
    : [
        'Your personal ledger is clean and ready at ₹0. Log your first income or expense to awaken your financial pulse.',
        'No preloaded numbers here — add your first record whenever you are ready.',
      ];

  const businessMessages = hasData
    ? [
        'Live revenue, stock movement, and customer dues are synced from your business ledger.',
        'Tap any metric, chart point, or pulse segment to inspect the underlying records.',
        'Keep margins clear by separating estimated profit from collected cash.',
      ]
    : [
        'Your business ledger is clean and ready at ₹0. Add your first product, customer, or expense to start tracking.',
        'Every report stays grounded strictly in the records you create.',
      ];

  const pool = workspace === 'business' ? businessMessages : personalMessages;
  return {
    headline: headlines[daySeed % headlines.length],
    message: pool[(daySeed + hour) % pool.length],
  };
}

export interface PulseSegment {
  id: string;
  label: string;
  value: number;
  displayValue: string;
  color: string;
  ratio: number; // 0..1 share of ring
  target: string;
}

export interface FinancialPulseData {
  isEmpty: boolean;
  centerLabel: string;
  centerValue: string;
  directionLabel: string;
  directionPositive: boolean;
  segments: PulseSegment[];
}

export function computePersonalPulse(params: {
  income: number;
  expenses: number;
  goalSaved: number;
  cashBalance: number;
}): FinancialPulseData {
  const { income, expenses, goalSaved, cashBalance } = params;
  const totalMagnitude = Math.max(0, income) + Math.max(0, expenses) + Math.max(0, goalSaved);
  if (totalMagnitude === 0) {
    return {
      isEmpty: true,
      centerLabel: 'Recorded balance',
      centerValue: formatINR(0),
      directionLabel: 'Waiting for first entry',
      directionPositive: true,
      segments: [],
    };
  }
  const raw: Array<Omit<PulseSegment, 'ratio'>> = [
    { id: 'income', label: 'Income', value: Math.max(0, income), displayValue: formatINR(income), color: '#38D9A5', target: 'income' },
    { id: 'expenses', label: 'Expenses', value: Math.max(0, expenses), displayValue: formatINR(expenses), color: '#886BFF', target: 'expense' },
    { id: 'savings', label: 'Savings goals', value: Math.max(0, goalSaved), displayValue: formatINR(goalSaved), color: '#477BFF', target: 'goals' },
  ].filter((s) => s.value > 0);
  const net = income - expenses;
  return {
    isEmpty: false,
    centerLabel: 'Recorded balance',
    centerValue: formatINR(cashBalance),
    directionLabel: net > 0 ? `Net inflow ${formatINR(net, true)}` : net < 0 ? `Net outflow ${formatINR(net)}` : 'Balanced flow',
    directionPositive: net >= 0,
    segments: raw.map((s) => ({ ...s, ratio: s.value / totalMagnitude })),
  };
}

export function computeBusinessPulse(params: {
  salesRevenue: number;
  operatingExpenses: number;
  customerDues: number;
  availableCash: number;
  estimatedProfit: number;
}): FinancialPulseData {
  const { salesRevenue, operatingExpenses, customerDues, availableCash, estimatedProfit } = params;
  const totalMagnitude =
    Math.max(0, salesRevenue) + Math.max(0, operatingExpenses) + Math.max(0, customerDues);
  if (totalMagnitude === 0) {
    return {
      isEmpty: true,
      centerLabel: 'Available cash',
      centerValue: formatINR(availableCash),
      directionLabel: 'Waiting for first sale',
      directionPositive: true,
      segments: [],
    };
  }
  const raw: Array<Omit<PulseSegment, 'ratio'>> = [
    { id: 'sales', label: 'Sales revenue', value: Math.max(0, salesRevenue), displayValue: formatINR(salesRevenue), color: '#38D9A5', target: 'invoices' },
    { id: 'expenses', label: 'Operating costs', value: Math.max(0, operatingExpenses), displayValue: formatINR(operatingExpenses), color: '#FFBD66', target: 'expenses' },
    { id: 'dues', label: 'Customer dues', value: Math.max(0, customerDues), displayValue: formatINR(customerDues), color: '#477BFF', target: 'khata' },
  ].filter((s) => s.value > 0);
  return {
    isEmpty: false,
    centerLabel: 'Available cash',
    centerValue: formatINR(availableCash),
    directionLabel: estimatedProfit >= 0 ? `Est. profit ${formatINR(estimatedProfit, true)}` : `Est. loss ${formatINR(estimatedProfit)}`,
    directionPositive: estimatedProfit >= 0,
    segments: raw.map((s) => ({ ...s, ratio: s.value / totalMagnitude })),
  };
}

export interface SmartInsight {
  id: string;
  tone: 'positive' | 'warning' | 'info';
  title: string;
  reason: string;
  actionLabel: string;
  target: string;
}

export function buildPersonalInsights(params: {
  income: number;
  expenses: number;
  prevIncome: number;
  prevExpenses: number;
  budgetUsage: Array<PersonalBudget & { spent: number; percentage: number; isOver: boolean }>;
  bills: PersonalBill[];
  goals: PersonalGoal[];
  referenceDate: string;
}): SmartInsight[] {
  const insights: SmartInsight[] = [];

  if (params.prevExpenses > 0 && params.expenses > params.prevExpenses * 1.15) {
    const pct = Math.round(((params.expenses - params.prevExpenses) / params.prevExpenses) * 100);
    insights.push({
      id: 'spend-up',
      tone: 'warning',
      title: `Spending rose ${pct}% vs previous period`,
      reason: `Recorded expenses moved from ${formatINR(params.prevExpenses)} to ${formatINR(params.expenses)}.`,
      actionLabel: 'Inspect expenses',
      target: 'transactions:expense',
    });
  } else if (params.prevExpenses > 0 && params.expenses < params.prevExpenses * 0.9) {
    const pct = Math.round(((params.prevExpenses - params.expenses) / params.prevExpenses) * 100);
    insights.push({
      id: 'spend-down',
      tone: 'positive',
      title: `Spending down ${pct}% vs previous period`,
      reason: `Expenses are ${formatINR(params.prevExpenses - params.expenses)} lower than the prior window.`,
      actionLabel: 'View report',
      target: 'reports',
    });
  }

  const overBudget = params.budgetUsage.find((b) => b.isOver);
  if (overBudget) {
    insights.push({
      id: `bud-${overBudget.id}`,
      tone: 'warning',
      title: `${overBudget.category} budget exceeded`,
      reason: `Spent ${formatINR(overBudget.spent)} against a ${formatINR(overBudget.monthlyLimit)} limit (${overBudget.percentage}%).`,
      actionLabel: 'Review budgets',
      target: 'budgets',
    });
  }

  const upcomingSoon = params.bills.filter((b) => {
    if (b.status !== 'upcoming') return false;
    const days = daysBetweenIso(params.referenceDate, b.dueDate);
    return days >= -3 && days <= 7;
  });
  if (upcomingSoon.length > 0) {
    const total = upcomingSoon.reduce((s, b) => s + b.amount, 0);
    insights.push({
      id: 'bills-soon',
      tone: 'warning',
      title: `${upcomingSoon.length} bill${upcomingSoon.length === 1 ? '' : 's'} due within 7 days`,
      reason: `${formatINR(total)} total unpaid across ${upcomingSoon.map((b) => b.title).slice(0, 2).join(', ')}.`,
      actionLabel: 'Open bills',
      target: 'bills',
    });
  }

  const activeGoal = params.goals.find((g) => g.targetAmount > 0 && g.currentAmount < g.targetAmount);
  if (activeGoal) {
    const pct = Math.round((activeGoal.currentAmount / activeGoal.targetAmount) * 100);
    insights.push({
      id: `goal-${activeGoal.id}`,
      tone: 'positive',
      title: `${activeGoal.name} is ${pct}% funded`,
      reason: `${formatINR(activeGoal.currentAmount)} saved toward ${formatINR(activeGoal.targetAmount)}.`,
      actionLabel: 'Add contribution',
      target: 'goals',
    });
  }

  if (insights.length === 0) {
    insights.push({
      id: 'fresh-personal',
      tone: 'info',
      title: params.income + params.expenses === 0 ? 'Add your first entry to unlock insights' : 'Steady spending pace',
      reason:
        params.income + params.expenses === 0
          ? 'Record income, expenses, budgets, or upcoming bills and smart prompts will appear here automatically.'
          : 'No budget overruns or urgent bills detected in your recorded Personal ledger.',
      actionLabel: params.income + params.expenses === 0 ? 'Add income' : 'Open planner',
      target: params.income + params.expenses === 0 ? 'action:income' : 'planner',
    });
  }

  return insights.slice(0, 3);
}

export function buildBusinessInsights(params: {
  products: Product[];
  supplierBills: SupplierBill[];
  outstandingCustomerDues: number;
  availableCash: number;
  salesRevenue: number;
  estimatedProfit: number;
  hasCompleteCost: boolean;
  referenceDate: string;
}): SmartInsight[] {
  const insights: SmartInsight[] = [];
  const lowStock = params.products.filter((p) => p.stock <= p.reorderThreshold);
  if (lowStock.length > 0) {
    insights.push({
      id: 'low-stock',
      tone: 'warning',
      title: `${lowStock.length} item${lowStock.length === 1 ? '' : 's'} near reorder level`,
      reason: `Check ${lowStock.slice(0, 2).map((p) => p.name).join(', ')} to avoid running out during billing.`,
      actionLabel: 'Manage stock',
      target: 'products',
    });
  }

  if (params.outstandingCustomerDues > 0) {
    insights.push({
      id: 'cust-dues',
      tone: 'info',
      title: `${formatINR(params.outstandingCustomerDues)} pending in Customer Khata`,
      reason: 'Recording repayments collects cash and reduces dues without double-counting sales.',
      actionLabel: 'Open khata',
      target: 'khata',
    });
  }

  const dueSupplierBills = params.supplierBills.filter((b) => {
    if (b.status === 'paid') return false;
    const days = daysBetweenIso(params.referenceDate, b.dueDate);
    return days <= 7;
  });
  if (dueSupplierBills.length > 0) {
    const rem = dueSupplierBills.reduce((s, b) => s + Math.max(0, b.totalAmount - b.paidAmount), 0);
    insights.push({
      id: 'sup-due',
      tone: 'warning',
      title: `${dueSupplierBills.length} supplier bill${dueSupplierBills.length === 1 ? '' : 's'} due soon`,
      reason: `${formatINR(rem)} remaining payable within 7 days.`,
      actionLabel: 'Review bills',
      target: 'bills',
    });
  }

  if (params.availableCash < 0) {
    insights.push({
      id: 'cash-neg',
      tone: 'warning',
      title: 'Available cash is negative',
      reason: `Recorded outflows exceed collected sales and repayments by ${formatINR(Math.abs(params.availableCash))}.`,
      actionLabel: 'Check expenses',
      target: 'expenses',
    });
  } else if (params.salesRevenue > 0 && !params.hasCompleteCost) {
    insights.push({
      id: 'cost-gap',
      tone: 'info',
      title: 'Incomplete cost prices detected',
      reason: 'One or more sold items lack a cost price, so estimated profit may be overstated.',
      actionLabel: 'Edit products',
      target: 'products',
    });
  } else if (params.salesRevenue > 0 && params.estimatedProfit >= 0) {
    insights.push({
      id: 'margin-ok',
      tone: 'positive',
      title: `Estimated profit at ${Math.round((params.estimatedProfit / params.salesRevenue) * 100)}% of sales`,
      reason: `Based on ${formatINR(params.salesRevenue)} revenue minus recorded COGS and operating costs.`,
      actionLabel: 'View reports',
      target: 'reports',
    });
  }

  if (insights.length === 0) {
    insights.push({
      id: 'fresh-biz',
      tone: 'info',
      title: 'Business insights ready for your first record',
      reason: 'Add products, complete sales, or log expenses to activate stock alerts and cash-flow reminders.',
      actionLabel: 'Add product',
      target: 'products',
    });
  }

  return insights.slice(0, 3);
}

export interface TimelineEvent {
  id: string;
  date: string;
  kind: 'income' | 'expense' | 'bill' | 'goal' | 'budget' | 'sale' | 'stock' | 'repayment' | 'invoice' | 'supplier' | 'approval';
  title: string;
  subtitle: string;
  amountLabel?: string;
  positive?: boolean;
  details: Array<{ label: string; value: string }>;
}

export function buildPersonalTimeline(params: {
  transactions: PersonalTransaction[];
  bills: PersonalBill[];
  goals: PersonalGoal[];
  budgetUsage: Array<PersonalBudget & { spent: number; percentage: number; isOver: boolean }>;
}): TimelineEvent[] {
  const events: TimelineEvent[] = [];

  for (const tx of params.transactions) {
    if (tx.linkedBillId) {
      events.push({
        id: `billpay-${tx.id}`,
        date: tx.date,
        kind: 'bill',
        title: `Bill paid: ${tx.description}`,
        subtitle: `${tx.category} · ${tx.paymentMode}`,
        amountLabel: `-${formatINR(tx.amount)}`,
        positive: false,
        details: [
          { label: 'Category', value: tx.category },
          { label: 'Payment mode', value: tx.paymentMode },
          { label: 'Date', value: tx.date },
        ],
      });
    } else {
      events.push({
        id: `tx-${tx.id}`,
        date: tx.date,
        kind: tx.type,
        title: tx.description || (tx.type === 'income' ? 'Income received' : 'Expense recorded'),
        subtitle: `${tx.category} · ${tx.paymentMode}`,
        amountLabel: tx.type === 'income' ? `+${formatINR(tx.amount)}` : `-${formatINR(tx.amount)}`,
        positive: tx.type === 'income',
        details: [
          { label: 'Type', value: tx.type === 'income' ? 'Income received' : 'Expense recorded' },
          { label: 'Category', value: tx.category },
          { label: 'Payment mode', value: tx.paymentMode },
          { label: 'Date', value: tx.date },
        ],
      });
    }
  }

  for (const g of params.goals) {
    if (g.currentAmount > 0) {
      const pct = g.targetAmount > 0 ? Math.round((g.currentAmount / g.targetAmount) * 100) : 0;
      events.push({
        id: `goal-${g.id}`,
        date: g.targetDate || '9999-12-31',
        kind: 'goal',
        title: `Savings progress: ${g.name}`,
        subtitle: `${pct}% of ${formatINR(g.targetAmount)} target`,
        amountLabel: formatINR(g.currentAmount),
        positive: true,
        details: [
          { label: 'Saved so far', value: formatINR(g.currentAmount) },
          { label: 'Target amount', value: formatINR(g.targetAmount) },
          { label: 'Target date', value: g.targetDate },
        ],
      });
    }
  }

  for (const b of params.budgetUsage) {
    if (b.percentage >= 80) {
      events.push({
        id: `bud-${b.id}`,
        date: new Date().toISOString().slice(0, 10),
        kind: 'budget',
        title: b.isOver ? `${b.category} exceeded limit` : `${b.category} reached ${b.percentage}% of budget`,
        subtitle: `${formatINR(b.spent)} of ${formatINR(b.monthlyLimit)}`,
        amountLabel: `${b.percentage}%`,
        positive: !b.isOver,
        details: [
          { label: 'Spent', value: formatINR(b.spent) },
          { label: 'Monthly limit', value: formatINR(b.monthlyLimit) },
          { label: 'Status', value: b.isOver ? 'Over budget' : 'Approaching limit' },
        ],
      });
    }
  }

  return events.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 24);
}

export function buildBusinessTimeline(params: {
  invoices: Invoice[];
  movements: InventoryMovement[];
  khataEntries: KhataEntry[];
  supplierBills: SupplierBill[];
  expenses: OperatingExpense[];
  approvals: ApprovalRequest[];
}): TimelineEvent[] {
  const events: TimelineEvent[] = [];

  for (const inv of params.invoices) {
    events.push({
      id: `inv-${inv.id}`,
      date: inv.date,
      kind: inv.status === 'paid' ? 'sale' : 'invoice',
      title: `${inv.status === 'paid' ? 'Sale completed' : 'Invoice created'}: ${inv.invoiceNumber}`,
      subtitle: `${inv.customerName} · ${inv.paymentMode}`,
      amountLabel: formatINR(inv.totalAmount),
      positive: true,
      details: [
        { label: 'Customer', value: inv.customerName },
        { label: 'Payment mode', value: inv.paymentMode },
        { label: 'Paid', value: formatINR(inv.paidAmount) },
        { label: 'Status', value: inv.status },
      ],
    });
  }

  for (const mov of params.movements.slice(0, 20)) {
    if (mov.type === 'sale') continue; // Already represented by invoice
    events.push({
      id: `mov-${mov.id}`,
      date: mov.date,
      kind: 'stock',
      title: `Stock updated: ${mov.productName}`,
      subtitle: `${mov.type} · ${mov.reason}`,
      amountLabel: `${mov.quantityDelta >= 0 ? '+' : ''}${mov.quantityDelta}`,
      positive: mov.quantityDelta >= 0,
      details: [
        { label: 'Product', value: mov.productName },
        { label: 'Movement', value: mov.type },
        { label: 'Reason', value: mov.reason },
      ],
    });
  }

  for (const k of params.khataEntries) {
    if (k.type !== 'repayment') continue;
    events.push({
      id: `rep-${k.id}`,
      date: k.date,
      kind: 'repayment',
      title: `Customer repayment: ${k.customerName}`,
      subtitle: `${k.paymentMode}${k.note ? ` · ${k.note}` : ''}`,
      amountLabel: `+${formatINR(k.amount)}`,
      positive: true,
      details: [
        { label: 'Customer', value: k.customerName },
        { label: 'Mode', value: k.paymentMode },
        { label: 'Note', value: k.note || 'Khata repayment' },
      ],
    });
  }

  for (const b of params.supplierBills) {
    if (b.paidAmount > 0) {
      events.push({
        id: `sup-${b.id}`,
        date: b.dueDate,
        kind: 'supplier',
        title: `Supplier payment: ${b.supplierName}`,
        subtitle: `${b.referenceNo} · ${b.status}`,
        amountLabel: `-${formatINR(b.paidAmount)}`,
        positive: false,
        details: [
          { label: 'Total bill', value: formatINR(b.totalAmount) },
          { label: 'Paid amount', value: formatINR(b.paidAmount) },
          { label: 'Status', value: b.status },
        ],
      });
    }
  }

  for (const a of params.approvals) {
    if (a.status !== 'pending') {
      events.push({
        id: `apr-${a.id}`,
        date: a.decidedAt || a.date,
        kind: 'approval',
        title: `Approval ${a.status}: ${a.title}`,
        subtitle: `${a.department} · ${a.requestedBy}`,
        amountLabel: formatINR(a.amount),
        positive: a.status === 'approved',
        details: [
          { label: 'Department', value: a.department },
          { label: 'Decision', value: a.status },
          { label: 'Note', value: a.decisionNote || 'Recorded decision' },
        ],
      });
    }
  }

  return events.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 24);
}
