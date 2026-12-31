import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBusinessFutureProjection,
  computeFinancialDnaBusiness,
  computeFinancialDnaPersonal,
  computePersonalFutureProjection,
  computeSandboxOutcome,
  runLedgerGuardianBusiness,
  runLedgerGuardianPersonal,
  runLocalBusinessInvestigation,
  runLocalPersonalInvestigation,
  buildPersonalInvestigationContext,
  buildBusinessInvestigationContext,
} from './intelligenceEngine';

const REF = '2026-12-31';

describe('Financial Future Simulator', () => {
  it('handles an empty Personal ledger honestly without inventing values', () => {
    const res = computePersonalFutureProjection({
      transactions: [],
      bills: [],
      recurring: [],
      inputs: { incomeDeltaPct: 0, expenseDeltaPct: 0, monthlySavingsContribution: 0, oneTimeAdjustment: 0 },
      horizon: 30,
      referenceDate: REF,
    });
    assert.equal(res.hasData, false);
    assert.equal(res.startingCash, 0);
    assert.equal(res.baselineEnd, 0);
    assert.equal(res.milestones.length, 3);
  });

  it('projects 30/60/90 days accurately with recurring items and unpaid bills', () => {
    const res = computePersonalFutureProjection({
      transactions: [
        { id: '1', ownerId: 'u', type: 'income', amount: 30000, category: 'Salary', description: 'Sal', date: '2026-12-10', paymentMode: 'Bank' },
        { id: '2', ownerId: 'u', type: 'expense', amount: 10000, category: 'Rent', description: 'Rent', date: '2026-12-12', paymentMode: 'Bank' },
      ],
      bills: [
        { id: 'b1', ownerId: 'u', title: 'Power', category: 'Utilities', amount: 2000, dueDate: '2027-01-10', status: 'upcoming' },
      ],
      recurring: [
        { id: 'r1', ownerId: 'u', title: 'Freelance', type: 'income', amount: 6000, category: 'Work', frequency: 'monthly', nextDueDate: '2027-01-15', paymentMode: 'UPI', active: true },
      ],
      inputs: { incomeDeltaPct: 20, expenseDeltaPct: -10, monthlySavingsContribution: 3000, oneTimeAdjustment: 0 },
      horizon: 90,
      referenceDate: REF,
    });
    assert.equal(res.hasData, true);
    assert.equal(res.startingCash, 20000);
    assert.equal(res.obligationsDueInHorizon, 2000);
    assert.ok(res.scenarioEnd > res.baselineEnd, 'Optimistic scenario should beat baseline');
    assert.ok(res.conservativeEnd < res.baselineEnd, 'Conservative band should be lower than baseline');
  });

  it('incorporates expected customer dues collection in Business forecast', () => {
    const res = computeBusinessFutureProjection({
      invoices: [],
      expenses: [],
      khataEntries: [],
      customers: [{ id: 'c1', ownerId: 'u', name: 'Ravi', phone: '', area: '', outstandingDue: 10000 }],
      supplierBills: [{ id: 's1', ownerId: 'u', supplierId: 'sp', supplierName: 'Depot', referenceNo: '1', category: 'Stock', totalAmount: 4000, paidAmount: 0, dueDate: '2027-01-10', status: 'unpaid' }],
      inputs: { incomeDeltaPct: 0, expenseDeltaPct: 0, monthlySavingsContribution: 0, oneTimeAdjustment: 0, expectedDuesCollectionPct: 50 },
      horizon: 60,
      referenceDate: REF,
    });
    assert.equal(res.obligationsDueInHorizon, 4000);
    assert.equal(res.baselineEnd, -4000);
    assert.equal(res.scenarioEnd, 1000); // 50% of 10,000 dues collected - 4,000 supplier bill
  });
});

describe('Ledger Guardian', () => {
  it('flags duplicates, spending spikes, and overdue bills without mutating input arrays', () => {
    const txs = [
      { id: 't1', ownerId: 'u', type: 'expense' as const, amount: 500, category: 'Food', description: 'Lunch', date: '2026-12-20', paymentMode: 'UPI' as const },
      { id: 't2', ownerId: 'u', type: 'expense' as const, amount: 500, category: 'Food', description: 'Lunch', date: '2026-12-20', paymentMode: 'UPI' as const },
      { id: 't3', ownerId: 'u', type: 'expense' as const, amount: 400, category: 'Food', description: 'Snack', date: '2026-12-10', paymentMode: 'UPI' as const },
      { id: 't4', ownerId: 'u', type: 'expense' as const, amount: 4500, category: 'Food', description: 'Party', date: '2026-12-25', paymentMode: 'Card' as const },
    ];
    const snapshot = JSON.stringify(txs);
    const findings = runLedgerGuardianPersonal({
      transactions: txs,
      budgets: [],
      bills: [{ id: 'b1', ownerId: 'u', title: 'Water', category: 'Utilities', amount: 600, dueDate: '2026-12-20', status: 'upcoming' }],
      referenceDate: REF,
    });
    assert.equal(JSON.stringify(txs), snapshot, 'Guardian must never mutate records');
    assert.ok(findings.some((f) => f.kind === 'duplicate' && f.severity === 'high'));
    assert.ok(findings.some((f) => f.kind === 'unusual_spend'));
    assert.ok(findings.some((f) => f.kind === 'overdue'));
  });

  it('flags missing cost price and below-cost products in Business workspace', () => {
    const findings = runLedgerGuardianBusiness({
      invoices: [],
      expenses: [],
      products: [
        { id: 'p1', ownerId: 'u', name: 'Soap', unit: 'pcs', costPrice: 0, sellingPrice: 40, stock: 5, reorderThreshold: 2, locationId: 'main', department: 'General' },
        { id: 'p2', ownerId: 'u', name: 'Oil', unit: 'L', costPrice: 120, sellingPrice: 100, stock: 5, reorderThreshold: 2, locationId: 'main', department: 'General' },
      ],
      supplierBills: [],
      auditLogs: [],
      referenceDate: REF,
    });
    assert.ok(findings.some((f) => f.id === 'missing-cost-products'));
    assert.ok(findings.some((f) => f.id === 'below-cost-p2' && f.severity === 'high'));
  });
});

describe('Decision Sandbox', () => {
  it('computes shortfall risk on unaffordable purchase and EMI schedule math', () => {
    const cashBuy = computeSandboxOutcome({
      startingCash: 10000,
      monthlyInflow: 15000,
      monthlyOutflow: 12000,
      decision: { id: 'd1', label: 'Laptop', type: 'purchase', amount: 25000, months: 1, annualInterestPct: 0, category: 'Equipment' },
    });
    assert.equal(cashBuy.riskLevel, 'shortfall');
    assert.ok(cashBuy.day30Cash < 0);

    const emiBuy = computeSandboxOutcome({
      startingCash: 10000,
      monthlyInflow: 15000,
      monthlyOutflow: 12000,
      decision: { id: 'd2', label: 'Laptop EMI', type: 'purchase', amount: 24000, months: 12, annualInterestPct: 12, category: 'Equipment' },
    });
    assert.ok(emiBuy.totalInterestOrCost > 0);
    assert.equal(emiBuy.riskLevel, 'comfortable');
  });
});

describe('Financial DNA Profile', () => {
  it('reports insufficient data cleanly below 3 entries', () => {
    const dna = computeFinancialDnaPersonal({
      transactions: [],
      budgets: [],
      bills: [],
      goals: [],
      guardianCount: 0,
      referenceDate: REF,
    });
    assert.equal(dna.hasSufficientData, false);
    assert.equal(dna.compositeIndicator, null);
  });

  it('produces 4 behavioral dimensions and monthly trends for populated ledgers', () => {
    const dna = computeFinancialDnaPersonal({
      transactions: [
        { id: '1', ownerId: 'u', type: 'income', amount: 50000, category: 'Salary', description: '', date: '2026-11-05', paymentMode: 'Bank' },
        { id: '2', ownerId: 'u', type: 'expense', amount: 20000, category: 'Rent', description: '', date: '2026-11-06', paymentMode: 'Bank' },
        { id: '3', ownerId: 'u', type: 'income', amount: 50000, category: 'Salary', description: '', date: '2026-12-05', paymentMode: 'Bank' },
        { id: '4', ownerId: 'u', type: 'expense', amount: 22000, category: 'Rent', description: '', date: '2026-12-06', paymentMode: 'Bank' },
      ],
      budgets: [{ id: 'b1', ownerId: 'u', category: 'Rent', monthlyLimit: 25000 }],
      bills: [{ id: 'bl1', ownerId: 'u', title: 'Wifi', category: 'Utilities', amount: 900, dueDate: '2026-12-10', status: 'paid' }],
      goals: [],
      guardianCount: 0,
      referenceDate: REF,
    });
    assert.equal(dna.hasSufficientData, true);
    assert.equal(dna.dimensions.length, 4);
    assert.equal(dna.monthlyHistory.length, 2);
    assert.ok((dna.compositeIndicator ?? 0) >= 60);

    const bizDna = computeFinancialDnaBusiness({
      invoices: [
        { id: 'i1', ownerId: 'u', invoiceNumber: '1', customerName: 'A', date: '2026-12-10', dueDate: '2026-12-10', subtotal: 5000, discount: 0, totalAmount: 5000, paidAmount: 5000, cogsTotal: 2500, hasCompleteCost: true, status: 'paid', paymentMode: 'Cash', lineItems: [], locationId: 'main', department: 'General' },
        { id: 'i2', ownerId: 'u', invoiceNumber: '2', customerName: 'B', date: '2026-12-15', dueDate: '2026-12-15', subtotal: 4000, discount: 0, totalAmount: 4000, paidAmount: 4000, cogsTotal: 2000, hasCompleteCost: true, status: 'paid', paymentMode: 'UPI', lineItems: [], locationId: 'main', department: 'General' },
      ],
      expenses: [{ id: 'e1', ownerId: 'u', category: 'Power', description: '', amount: 1000, date: '2026-12-20', paymentMode: 'UPI', locationId: 'main', department: 'General' }],
      products: [{ id: 'p1', ownerId: 'u', name: 'Tea', unit: 'kg', costPrice: 200, sellingPrice: 400, stock: 10, reorderThreshold: 2, locationId: 'main', department: 'General' }],
      supplierBills: [],
      guardianCount: 0,
      referenceDate: REF,
    });
    assert.equal(bizDna.hasSufficientData, true);
    assert.equal(bizDna.dimensions.length, 4);
  });
});

describe('Veylo Intelligence local fallback', () => {
  it('computes honest period-over-period comparisons without inventing data', () => {
    const pCtx = buildPersonalInvestigationContext({
      transactions: [
        { id: '1', ownerId: 'u', type: 'expense', amount: 4000, category: 'Groceries', description: '', date: '2026-11-15', paymentMode: 'UPI' },
        { id: '2', ownerId: 'u', type: 'expense', amount: 6000, category: 'Groceries', description: '', date: '2026-12-20', paymentMode: 'UPI' },
      ],
      bills: [],
      goals: [],
      budgets: [],
      referenceDate: REF,
    });
    const pAns = runLocalPersonalInvestigation('Why did spending change?', pCtx);
    assert.equal(pAns.periodComparisons.length, 3);
    assert.ok(pAns.summary.includes('Groceries'));

    const bCtx = buildBusinessInvestigationContext({
      invoices: [],
      expenses: [],
      customers: [],
      supplierBills: [],
      products: [],
      referenceDate: REF,
    });
    const bAns = runLocalBusinessInvestigation('Compare revenue', bCtx);
    assert.ok(bAns.headline.toLowerCase().includes('not enough'));
  });
});
