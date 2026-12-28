import {
  Customer,
  Invoice,
  Language,
  OperatingExpense,
  OrliResponsePayload,
  PersonalBill,
  PersonalGoal,
  PersonalRecurring,
  PersonalTransaction,
  Product,
  SupplierBill,
} from '../types/models';
import {
  computeBusinessSummary,
  computeCategoryBreakdown,
  computePersonalSummary,
} from './calculations';
import { formatINR, todayIso } from './format';

export function buildPersonalOrliContext(params: {
  transactions: PersonalTransaction[];
  goals: PersonalGoal[];
  bills: PersonalBill[];
  recurring: PersonalRecurring[];
  displayName: string;
}) {
  const refDate = todayIso();
  const summary = computePersonalSummary({
    ...params,
    range: '30d',
    referenceDate: refDate,
  });
  const topExpenseCategories = computeCategoryBreakdown(
    params.transactions.filter((t) => t.type === 'expense').map((t) => ({ category: t.category, amount: t.amount }))
  ).slice(0, 5);
  return {
    workspace: 'personal',
    referenceDate: refDate,
    owner: params.displayName,
    transactionCount: params.transactions.length,
    summary30d: summary,
    topExpenseCategories,
    unpaidBills: params.bills
      .filter((b) => b.status === 'upcoming')
      .map((b) => ({ title: b.title, amount: b.amount, dueDate: b.dueDate, category: b.category })),
    goals: params.goals.map((g) => ({
      name: g.name,
      currentAmount: g.currentAmount,
      targetAmount: g.targetAmount,
      targetDate: g.targetDate,
    })),
  };
}

export function answerPersonalOrliLocal(
  question: string,
  ctx: ReturnType<typeof buildPersonalOrliContext>,
  language: Language
): OrliResponsePayload {
  const q = question.toLowerCase();
  const refDate = ctx.referenceDate;

  // Entry proposal detection ("log ₹450 spent on groceries")
  const amtMatch = question.match(/₹?\s*([\d,]+(?:\.\d{1,2})?)/);
  if (/(log|record|add|spent|paid|received|earned)/i.test(question) && amtMatch) {
    const amount = Number(amtMatch[1].replace(/,/g, ''));
    if (Number.isFinite(amount) && amount > 0) {
      const isIncome = /(received|earned|salary|income)/i.test(question);
      const category = isIncome
        ? 'Income'
        : /grocer/i.test(q)
          ? 'Groceries'
          : /rent/i.test(q)
            ? 'Housing'
            : /travel|fuel|bus|uber|auto/i.test(q)
              ? 'Transport'
              : /bill|electric|water|recharge/i.test(q)
                ? 'Utilities'
                : 'General';
      return {
        answer:
          language === 'kn'
            ? `ಈ ${isIncome ? 'ಆದಾಯ' : 'ಖರ್ಚು'} ದಾಖಲೆಯನ್ನು ಉಳಿಸುವ ಮೊದಲು ಕೆಳಗೆ ಪರಿಶೀಲಿಸಿ ಮತ್ತು ದೃಢೀಕರಿಸಿ.`
            : `I prepared a ${isIncome ? 'income' : 'expense'} draft for ${formatINR(amount)} in your Personal workspace. Review and confirm before saving.`,
        facts: [{ label: 'Workspace', value: 'Personal' }],
        estimates: [],
        missingInfo: [],
        proposedEntry: {
          hasProposal: true,
          workspace: 'personal',
          type: isIncome ? 'income' : 'expense',
          amount,
          category,
          description: question.trim().slice(0, 120),
          date: refDate,
          paymentMode: /cash/i.test(q) ? 'Cash' : /bank/i.test(q) ? 'Bank' : 'UPI',
        },
      };
    }
  }

  if (ctx.transactionCount === 0 && ctx.unpaidBills.length === 0 && ctx.goals.length === 0) {
    return {
      answer:
        language === 'kn'
          ? 'ನಿಮ್ಮ ವೈಯಕ್ತಿಕ ಲೆಡ್ಜರ್ ಇನ್ನೂ ಖಾಲಿಯಾಗಿದೆ. ಖರ್ಚು ಮತ್ತು ಬಿಲ್‌ಗಳ ವಿಶ್ಲೇಷಣೆಗಾಗಿ ಮೊದಲು ಆದಾಯ, ಖರ್ಚು ಅಥವಾ ಮುಂಬರುವ ಬಿಲ್ ಅನ್ನು ಸೇರಿಸಿ.'
          : 'Your Personal ledger is empty right now. Add your first income, expense, or upcoming bill so I can explain your spending and calculate what is left.',
      facts: [{ label: 'Recorded entries', value: '0' }],
      estimates: [],
      missingInfo: [
        language === 'kn' ? 'ಇನ್ನೂ ಯಾವುದೇ ಆದಾಯ ಅಥವಾ ವೆಚ್ಚ ದಾಖಲಾಗಿಲ್ಲ.' : 'No income, expenses, or bills recorded yet.',
      ],
      proposedEntry: { hasProposal: false },
    };
  }

  if (/spend|most|category|where|ಖರ್ಚು/.test(q)) {
    const top = ctx.topExpenseCategories[0];
    if (!top) {
      return {
        answer:
          language === 'kn'
            ? 'ಇನ್ನೂ ಯಾವುದೇ ವೆಚ್ಚ ದಾಖಲಾಗಿಲ್ಲ. ನಿಮ್ಮ ಖರ್ಚುಗಳನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಲು ಮೊದಲ ವೆಚ್ಚವನ್ನು ಸೇರಿಸಿ.'
            : 'No expenses have been recorded yet. Add your first expense to see your top spending categories.',
        facts: [{ label: 'Total expenses (30d)', value: formatINR(0) }],
        estimates: [],
        missingInfo: [],
        proposedEntry: { hasProposal: false },
      };
    }
    return {
      answer:
        language === 'kn'
          ? `ನಿಮ್ಮ ಅತಿ ಹೆಚ್ಚು ಖರ್ಚು ${top.category} (${formatINR(top.amount)}, ಒಟ್ಟು ಖರ್ಚಿನ ${top.percentage}%).`
          : `Your highest recorded spending category is ${top.category} at ${formatINR(top.amount)} (${top.percentage}% of recorded expenses).`,
      facts: ctx.topExpenseCategories.slice(0, 4).map((c) => ({
        label: c.category,
        value: `${formatINR(c.amount)} (${c.percentage}%)`,
      })),
      estimates: [],
      missingInfo: ['Based strictly on entries recorded in this Personal workspace.'],
      proposedEntry: { hasProposal: false },
    };
  }

  if (/bill|left|cover|upcoming|ಬಿಲ್|ಶಿಲ್ಕು/.test(q)) {
    const left = ctx.summary30d.totalCashBalance - ctx.summary30d.upcomingBillsTotal;
    return {
      answer:
        language === 'kn'
          ? `ದಾಖಲಿತ ಶಿಲ್ಕು ${formatINR(ctx.summary30d.totalCashBalance)} ಮತ್ತು ಮುಂಬರುವ ಬಿಲ್‌ಗಳು ${formatINR(ctx.summary30d.upcomingBillsTotal)}. ಬಿಲ್‌ಗಳ ನಂತರ ಅಂದಾಜು ${formatINR(left)} ಉಳಿಯುತ್ತದೆ.`
          : `With a recorded cash balance of ${formatINR(ctx.summary30d.totalCashBalance)} and ${formatINR(ctx.summary30d.upcomingBillsTotal)} in upcoming unpaid bills, you have an estimated ${formatINR(left)} remaining.`,
      facts: [
        { label: 'Recorded cash balance', value: formatINR(ctx.summary30d.totalCashBalance) },
        { label: 'Upcoming unpaid bills', value: `${formatINR(ctx.summary30d.upcomingBillsTotal)} (${ctx.summary30d.upcomingBillsCount})` },
      ],
      estimates: [
        {
          label: 'Remaining after recorded bills',
          value: formatINR(left),
          basis: 'Recorded income − recorded expenses − unpaid bills',
        },
      ],
      missingInfo: ['Unrecorded cash in hand or external bank balances are not connected.'],
      proposedEntry: { hasProposal: false },
    };
  }

  return {
    answer:
      language === 'kn'
        ? `ಕಳೆದ 30 ದಿನಗಳಲ್ಲಿ ಆದಾಯ ${formatINR(ctx.summary30d.income)}, ವೆಚ್ಚ ${formatINR(ctx.summary30d.expenses)}, ನಿವ್ವಳ ಹರಿವು ${formatINR(ctx.summary30d.netCashFlow)}.`
        : `Over the last 30 days in your Personal workspace, recorded income is ${formatINR(ctx.summary30d.income)}, expenses are ${formatINR(ctx.summary30d.expenses)}, and net cash flow is ${formatINR(ctx.summary30d.netCashFlow, true)}.`,
    facts: [
      { label: 'Income (30d)', value: formatINR(ctx.summary30d.income) },
      { label: 'Expenses (30d)', value: formatINR(ctx.summary30d.expenses) },
      { label: 'Net cash flow (30d)', value: formatINR(ctx.summary30d.netCashFlow, true) },
      { label: 'Unpaid bills', value: formatINR(ctx.summary30d.upcomingBillsTotal) },
    ],
    estimates: [
      {
        label: 'Projected balance after bills & active recurring',
        value: formatINR(ctx.summary30d.projectedBalanceAfterBills),
        basis: 'Current cash + 30d active recurring − unpaid bills',
      },
    ],
    missingInfo: ['Demo ledger assistant active — external bank accounts are not connected.'],
    proposedEntry: { hasProposal: false },
  };
}

export function buildBusinessOrliContext(params: {
  businessName: string;
  products: Product[];
  customers: Customer[];
  invoices: Invoice[];
  expenses: OperatingExpense[];
  supplierBills: SupplierBill[];
  khataEntries: Array<{ type: 'credit' | 'repayment'; amount: number; date: string }>;
}) {
  const refDate = todayIso();
  const summary = computeBusinessSummary({
    invoices: params.invoices,
    expenses: params.expenses,
    khataEntries: params.khataEntries as never[],
    customers: params.customers,
    supplierBills: params.supplierBills,
    products: params.products,
    range: '30d',
    referenceDate: refDate,
  });
  const lowStock = params.products
    .filter((p) => p.stock <= p.reorderThreshold)
    .map((p) => ({ name: p.name, stock: p.stock, reorderThreshold: p.reorderThreshold, unit: p.unit }));
  const dues = params.customers
    .filter((c) => c.outstandingDue > 0)
    .sort((a, b) => b.outstandingDue - a.outstandingDue)
    .map((c) => ({ name: c.name, outstandingDue: c.outstandingDue, phone: c.phone }));
  return {
    workspace: 'business',
    businessName: params.businessName,
    referenceDate: refDate,
    counts: {
      products: params.products.length,
      customers: params.customers.length,
      invoices: params.invoices.length,
      expenses: params.expenses.length,
      supplierBills: params.supplierBills.length,
    },
    summary30d: summary,
    lowStockProducts: lowStock.slice(0, 10),
    outstandingCustomers: dues.slice(0, 10),
  };
}

export function answerBusinessOrliLocal(
  question: string,
  ctx: ReturnType<typeof buildBusinessOrliContext>,
  language: Language
): OrliResponsePayload {
  const q = question.toLowerCase();
  const totalRecords =
    ctx.counts.products + ctx.counts.customers + ctx.counts.invoices + ctx.counts.expenses + ctx.counts.supplierBills;

  if (totalRecords === 0) {
    return {
      answer:
        language === 'kn'
          ? 'ನಿಮ್ಮ ವ್ಯವಹಾರ ಲೆಡ್ಜರ್ ಇನ್ನೂ ಖಾಲಿಯಾಗಿದೆ. ಮಾರಾಟ, ದಾಸ್ತಾನು ಮತ್ತು ಬಾಕಿ ವಿಶ್ಲೇಷಣೆಗಾಗಿ ಮೊದಲು ಉತ್ಪನ್ನ, ಗ್ರಾಹಕ ಅಥವಾ ಖರ್ಚನ್ನು ಸೇರಿಸಿ.'
          : 'Your Business ledger is empty right now. Create your first product, add a customer, or record an operating expense so I can analyze sales, stock, and dues.',
      facts: [{ label: 'Business records', value: '0' }],
      estimates: [],
      missingInfo: ['No products, invoices, customers, or supplier bills recorded yet.'],
      proposedEntry: { hasProposal: false },
    };
  }

  if (/owe|due|customer|khata|ಬಾಕಿ|ಗ್ರಾಹಕ/.test(q)) {
    if (ctx.outstandingCustomers.length === 0) {
      return {
        answer:
          language === 'kn'
            ? 'ಯಾವುದೇ ಗ್ರಾಹಕರ ಬಾಕಿ ದಾಖಲಾಗಿಲ್ಲ.'
            : 'No customers currently have an outstanding balance in your khata ledger.',
        facts: [{ label: 'Total customer dues', value: formatINR(0) }],
        estimates: [],
        missingInfo: [],
        proposedEntry: { hasProposal: false },
      };
    }
    return {
      answer:
        language === 'kn'
          ? `${ctx.outstandingCustomers.length} ಗ್ರಾಹಕರಿಂದ ಒಟ್ಟು ${formatINR(ctx.summary30d.outstandingCustomerDues)} ಬಾಕಿ ಇದೆ.`
          : `${ctx.outstandingCustomers.length} customer${ctx.outstandingCustomers.length === 1 ? '' : 's'} owe a total of ${formatINR(ctx.summary30d.outstandingCustomerDues)}. Top balance: ${ctx.outstandingCustomers[0].name} (${formatINR(ctx.outstandingCustomers[0].outstandingDue)}).`,
      facts: ctx.outstandingCustomers.slice(0, 5).map((c) => ({
        label: c.name,
        value: formatINR(c.outstandingDue),
      })),
      estimates: [],
      missingInfo: ['Repayments reduce dues and increase cash without re-counting the original sale.'],
      proposedEntry: { hasProposal: false },
    };
  }

  if (/low|stock|reorder|inventory|ದಾಸ್ತಾನು/.test(q)) {
    if (ctx.lowStockProducts.length === 0) {
      return {
        answer:
          language === 'kn'
            ? 'ಎಲ್ಲಾ ದಾಖಲಿತ ಉತ್ಪನ್ನಗಳು ಮರು-ಆರ್ಡರ್ ಮಟ್ಟಕ್ಕಿಂತ ಮೇಲಿವೆ.'
            : 'All recorded products are currently above their reorder threshold.',
        facts: [{ label: 'Products tracked', value: String(ctx.counts.products) }],
        estimates: [],
        missingInfo: [],
        proposedEntry: { hasProposal: false },
      };
    }
    return {
      answer:
        language === 'kn'
          ? `${ctx.lowStockProducts.length} ಉತ್ಪನ್ನಗಳು ಕಡಿಮೆ ದಾಸ್ತಾನಿನಲ್ಲಿವೆ.`
          : `${ctx.lowStockProducts.length} product${ctx.lowStockProducts.length === 1 ? ' is' : 's are'} at or below the reorder threshold.`,
      facts: ctx.lowStockProducts.slice(0, 6).map((p) => ({
        label: p.name,
        value: `${p.stock} ${p.unit} (min ${p.reorderThreshold})`,
      })),
      estimates: [],
      missingInfo: [],
      proposedEntry: { hasProposal: false },
    };
  }

  return {
    answer:
      language === 'kn'
        ? `ಕಳೆದ 30 ದಿನಗಳಲ್ಲಿ ಮಾರಾಟ ${formatINR(ctx.summary30d.salesRevenue)}, ಅಂದಾಜು ಲಾಭ ${formatINR(ctx.summary30d.estimatedProfit)}, ಲಭ್ಯ ನಗದು ${formatINR(ctx.summary30d.availableCash)}.`
        : `In ${ctx.businessName} (30d): recorded sales are ${formatINR(ctx.summary30d.salesRevenue)}, operating expenses are ${formatINR(ctx.summary30d.operatingExpenses)}, estimated profit is ${formatINR(ctx.summary30d.estimatedProfit, true)}${ctx.summary30d.hasCompleteCost ? '' : ' (incomplete: some items missing cost price)'}, and available cash is ${formatINR(ctx.summary30d.availableCash)}.`,
    facts: [
      { label: 'Sales revenue (30d)', value: formatINR(ctx.summary30d.salesRevenue) },
      { label: 'Cost of goods sold (30d)', value: formatINR(ctx.summary30d.cogsTotal) },
      { label: 'Operating expenses (30d)', value: formatINR(ctx.summary30d.operatingExpenses) },
      { label: 'Available cash (distinct from profit)', value: formatINR(ctx.summary30d.availableCash) },
      { label: 'Customer dues', value: formatINR(ctx.summary30d.outstandingCustomerDues) },
      { label: 'Supplier payables', value: formatINR(ctx.summary30d.supplierPayables) },
    ],
    estimates: [
      {
        label: 'Estimated profit (30d)',
        value: formatINR(ctx.summary30d.estimatedProfit, true),
        basis: ctx.summary30d.hasCompleteCost
          ? 'Revenue − COGS − Operating expenses'
          : 'Incomplete: one or more sold items had ₹0 cost price',
      },
    ],
    missingInfo: ['External bank balances are not connected; figures reflect recorded entries only.'],
    proposedEntry: { hasProposal: false },
  };
}
