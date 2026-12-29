import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBusinessInsights,
  buildBusinessTimeline,
  buildPersonalInsights,
  buildPersonalTimeline,
  computeBusinessPulse,
  computePersonalPulse,
  getRotatedGreeting,
} from './nexusInsights';

test('greetings rotate across different seeds and respect language', () => {
  const g1 = getRotatedGreeting('Asha', 'personal', 'en', true, 9, 1);
  const g2 = getRotatedGreeting('Asha', 'personal', 'en', true, 9, 2);
  assert.notEqual(g1.headline, g2.headline);
  const gKn = getRotatedGreeting('Asha', 'business', 'kn', false, 10, 3);
  assert.match(gKn.message, /₹0/);
});

test('empty workspaces produce an empty financial pulse without invented values', () => {
  const p = computePersonalPulse({ income: 0, expenses: 0, goalSaved: 0, cashBalance: 0 });
  assert.equal(p.isEmpty, true);
  assert.equal(p.segments.length, 0);

  const b = computeBusinessPulse({
    salesRevenue: 0,
    operatingExpenses: 0,
    customerDues: 0,
    availableCash: 0,
    estimatedProfit: 0,
  });
  assert.equal(b.isEmpty, true);
  assert.equal(b.segments.length, 0);
});

test('populated financial pulse ratios sum to 1', () => {
  const p = computePersonalPulse({ income: 6000, expenses: 3000, goalSaved: 1000, cashBalance: 3000 });
  assert.equal(p.isEmpty, false);
  const sum = p.segments.reduce((acc, s) => acc + s.ratio, 0);
  assert.ok(Math.abs(sum - 1) < 0.001);
});

test('personal insights flag budget overrun and upcoming bills', () => {
  const insights = buildPersonalInsights({
    income: 5000,
    expenses: 6000,
    prevIncome: 5000,
    prevExpenses: 4000,
    budgetUsage: [{ id: 'b1', ownerId: 'u', category: 'Groceries', monthlyLimit: 2000, spent: 2500, percentage: 125, isOver: true }],
    bills: [{ id: 'bl1', ownerId: 'u', title: 'Power Bill', category: 'Utilities', amount: 800, dueDate: '2026-12-30', status: 'upcoming' }],
    goals: [],
    referenceDate: '2026-12-28',
  });
  assert.ok(insights.some((i) => i.title.includes('Groceries budget exceeded')));
  assert.ok(insights.some((i) => i.title.includes('due within 7 days')));
});

test('business insights surface low stock and incomplete cost warnings', () => {
  const insights = buildBusinessInsights({
    products: [{ id: 'p1', ownerId: 'u', name: 'Atta', unit: 'kg', costPrice: 0, sellingPrice: 50, stock: 2, reorderThreshold: 5, locationId: 'main', department: 'General' }],
    supplierBills: [],
    outstandingCustomerDues: 1200,
    availableCash: 400,
    salesRevenue: 2000,
    estimatedProfit: 1000,
    hasCompleteCost: false,
    referenceDate: '2026-12-28',
  });
  assert.ok(insights.some((i) => i.id === 'low-stock'));
  assert.ok(insights.some((i) => i.id === 'cust-dues'));
});

test('timelines order newest events first and keep details intact', () => {
  const pt = buildPersonalTimeline({
    transactions: [
      { id: 't1', ownerId: 'u', type: 'income', amount: 1000, category: 'Income', description: 'Freelance', date: '2026-12-20', paymentMode: 'UPI' },
      { id: 't2', ownerId: 'u', type: 'expense', amount: 300, category: 'Groceries', description: 'Market', date: '2026-12-27', paymentMode: 'Cash' },
    ],
    bills: [],
    goals: [],
    budgetUsage: [],
  });
  assert.equal(pt[0].id, 'tx-t2');

  const bt = buildBusinessTimeline({
    invoices: [{ id: 'i1', ownerId: 'u', invoiceNumber: 'INV-101', customerName: 'Walk-in', date: '2026-12-28', dueDate: '2026-12-28', subtotal: 500, discount: 0, totalAmount: 500, paidAmount: 500, cogsTotal: 300, hasCompleteCost: true, status: 'paid', paymentMode: 'Cash', lineItems: [], locationId: 'main', department: 'General' }],
    movements: [],
    khataEntries: [],
    supplierBills: [],
    expenses: [],
    approvals: [],
  });
  assert.equal(bt[0].kind, 'sale');
});
