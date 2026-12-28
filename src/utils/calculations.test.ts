import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSafeCsv,
  computeBusinessSummary,
  computePersonalBudgetUsage,
  computePersonalSummary,
  computeScenarioProjection,
  nextRecurringDate,
  validateSaleCart,
} from './calculations.ts';
import {
  answerBusinessOrliLocal,
  answerPersonalOrliLocal,
  buildBusinessOrliContext,
  buildPersonalOrliContext,
} from './orliIsolated.ts';

test('empty Personal workspace reports exact zeros and empty Orli guidance', () => {
  const summary = computePersonalSummary({
    transactions: [],
    goals: [],
    bills: [],
    recurring: [],
    range: '30d',
    referenceDate: '2026-12-27',
  });
  assert.equal(summary.income, 0);
  assert.equal(summary.expenses, 0);
  assert.equal(summary.netCashFlow, 0);
  assert.equal(summary.totalCashBalance, 0);
  assert.equal(summary.projectedBalanceAfterBills, 0);

  const ctx = buildPersonalOrliContext({
    transactions: [],
    goals: [],
    bills: [],
    recurring: [],
    displayName: 'Test User',
  });
  const reply = answerPersonalOrliLocal('Where did I spend the most?', ctx, 'en');
  assert.match(reply.answer, /empty/i);
  assert.equal(reply.proposedEntry.hasProposal, false);
});

test('Personal budget flags overspending accurately', () => {
  const usage = computePersonalBudgetUsage(
    [{ id: 'b1', ownerId: 'u1', category: 'Groceries', monthlyLimit: 2000 }],
    [
      {
        id: 't1',
        ownerId: 'u1',
        type: 'expense',
        amount: 2500,
        category: 'Groceries',
        description: 'Monthly rations',
        date: '2026-12-20',
        paymentMode: 'UPI',
      },
    ],
    '30d',
    '2026-12-27'
  );
  assert.equal(usage[0].spent, 2500);
  assert.equal(usage[0].isOver, true);
  assert.equal(usage[0].remaining, -500);
});

test('Business credit sale increases dues (not cash), repayment increases cash (not sales)', () => {
  const invoices = [
    {
      id: 'i1',
      ownerId: 'u1',
      invoiceNumber: 'INV-1001',
      customerId: 'c1',
      customerName: 'Asha',
      date: '2026-12-20',
      dueDate: '2026-12-20',
      subtotal: 1000,
      discount: 0,
      totalAmount: 1000,
      paidAmount: 0, // credit sale
      cogsTotal: 600,
      hasCompleteCost: true,
      status: 'issued' as const,
      paymentMode: 'Credit' as const,
      lineItems: [],
      locationId: 'main',
      department: 'General',
    },
  ];
  const customers = [
    { id: 'c1', ownerId: 'u1', name: 'Asha', phone: '', area: '', outstandingDue: 600 },
  ];
  const khataEntries = [
    { id: 'k1', ownerId: 'u1', customerId: 'c1', customerName: 'Asha', type: 'credit' as const, amount: 1000, paymentMode: 'Credit' as const, date: '2026-12-20', note: '' },
    { id: 'k2', ownerId: 'u1', customerId: 'c1', customerName: 'Asha', type: 'repayment' as const, amount: 400, paymentMode: 'Cash' as const, date: '2026-12-22', note: '' },
  ];
  const summary = computeBusinessSummary({
    invoices,
    expenses: [],
    khataEntries,
    customers,
    supplierBills: [],
    products: [],
    range: '30d',
    referenceDate: '2026-12-27',
  });
  assert.equal(summary.salesRevenue, 1000);
  assert.equal(summary.cogsTotal, 600);
  assert.equal(summary.estimatedProfit, 400);
  assert.equal(summary.availableCash, 400); // only the repayment entered cash!
  assert.equal(summary.outstandingCustomerDues, 600);
});

test('Supplier partial payment lowers payables and cash without changing operating expenses or profit', () => {
  const summary = computeBusinessSummary({
    invoices: [
      {
        id: 'i1', ownerId: 'u1', invoiceNumber: 'INV-1', customerName: 'Walk-in',
        date: '2026-12-25', dueDate: '2026-12-25', subtotal: 5000, discount: 0,
        totalAmount: 5000, paidAmount: 5000, cogsTotal: 3000, hasCompleteCost: true,
        status: 'paid', paymentMode: 'UPI', lineItems: [], locationId: 'main', department: 'General',
      },
    ],
    expenses: [{ id: 'e1', ownerId: 'u1', category: 'Rent', description: 'Shop rent', amount: 500, date: '2026-12-25', paymentMode: 'Bank', locationId: 'main', department: 'General' }],
    khataEntries: [],
    customers: [],
    supplierBills: [
      {
        id: 'sb1', ownerId: 'u1', supplierId: 's1', supplierName: 'ABC Mills',
        referenceNo: 'B-1', category: 'Inventory', totalAmount: 2000, paidAmount: 750,
        dueDate: '2026-12-30', status: 'partial', locationId: 'main', department: 'General',
      },
    ],
    products: [],
    range: '30d',
    referenceDate: '2026-12-27',
  });
  assert.equal(summary.operatingExpenses, 500);
  assert.equal(summary.estimatedProfit, 1500); // 5000 - 3000 - 500
  assert.equal(summary.supplierPayables, 1250); // 2000 - 750
  assert.equal(summary.availableCash, 3750); // 5000 - 500 - 750
});

test('validateSaleCart rejects selling more than available stock', () => {
  const products = [
    {
      id: 'p1', ownerId: 'u1', name: 'Atta', unit: 'bag',
      costPrice: 350, sellingPrice: 440, stock: 2, reorderThreshold: 3,
      locationId: 'main', department: 'General',
    },
  ];
  assert.equal(validateSaleCart([{ productId: 'p1', quantity: 2 }], products).ok, true);
  assert.equal(validateSaleCart([{ productId: 'p1', quantity: 3 }], products).ok, false);
});

test('Business Orli explains empty ledger honestly and Scenario projection works', () => {
  const ctx = buildBusinessOrliContext({
    businessName: 'Empty Shop',
    products: [],
    customers: [],
    invoices: [],
    expenses: [],
    supplierBills: [],
    khataEntries: [],
  });
  const reply = answerBusinessOrliLocal('Which customers owe money?', ctx, 'en');
  assert.match(reply.answer, /empty/i);

  const proj = computeScenarioProjection({
    baseRevenue: 10000,
    baseExpenses: 6000,
    baseCash: 4000,
    salesDeltaPct: 20,
    expenseDeltaPct: 10,
  });
  assert.equal(proj.projectedRevenue, 12000);
  assert.equal(proj.projectedExpenses, 6600);
  assert.equal(proj.projectedNet, 5400);
  assert.equal(proj.projectedCash, 9400);
});

test('recurring date advances and CSV escapes formulas safely', () => {
  assert.equal(nextRecurringDate('2026-12-27', 'weekly'), '2027-01-03');
  assert.equal(nextRecurringDate('2026-12-27', 'daily'), '2026-12-28');
  const csv = buildSafeCsv(['Note', 'Amount'], [['=SUM(A1:A2)', 500]]);
  assert.ok(csv.includes("'=SUM(A1:A2),500"));
});
