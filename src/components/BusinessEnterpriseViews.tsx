import React, { useState } from 'react';
import {
  ArrowRightLeft,
  Building2,
  ClipboardCheck,
  Download,
  History,
  MapPin,
  PackagePlus,
  PieChart,
  Scale,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import {
  ApprovalRequest,
  AuditLogEntry,
  BusinessBudget,
  BusinessLocation,
  Department,
  Invoice,
  OperatingExpense,
  Product,
  PurchaseOrder,
  ReconciliationRecord,
  StaffMember,
  StockTransfer,
} from '../types/models';
import {
  buildSafeCsv,
  computeBusinessBudgetUsage,
  computeScenarioProjection,
  downloadCsvFile,
} from '../utils/calculations';
import { formatINR, formatShortDate, todayIso } from '../utils/format';
import { EmptyState } from './EmptyState';

export interface BusinessEnterpriseProps {
  section:
    | 'locations'
    | 'transfers'
    | 'purchase-orders'
    | 'staff'
    | 'budgets'
    | 'reconciliation'
    | 'departments'
    | 'approvals'
    | 'consolidated'
    | 'audit'
    | 'scenarios';
  busy: boolean;
  locations: BusinessLocation[];
  products: Product[];
  stockTransfers: StockTransfer[];
  purchaseOrders: PurchaseOrder[];
  staff: StaffMember[];
  budgets: BusinessBudget[];
  expenses: OperatingExpense[];
  invoices: Invoice[];
  reconciliations: ReconciliationRecord[];
  departments: Department[];
  approvals: ApprovalRequest[];
  auditLogs: AuditLogEntry[];
  baseSummary: { salesRevenue: number; operatingExpenses: number; availableCash: number };
  onAddLocation: (l: { name: string; address: string; manager: string }) => Promise<void>;
  onTransferStock: (t: { productId: string; fromLocationId: string; toLocationId: string; quantity: number; note: string }) => Promise<void>;
  onAddPO: (po: { supplierName: string; productId: string; productName: string; quantity: number; unitCost: number; totalAmount: number; date: string; locationId: string }) => Promise<void>;
  onReceivePO: (po: PurchaseOrder) => Promise<void>;
  onAddStaff: (s: { name: string; role: string; locationId: string; permissions: string[] }) => Promise<void>;
  onAddBudget: (b: { category: string; locationId: string; monthlyLimit: number }) => Promise<void>;
  onAddReconciliation: (r: { date: string; reference: string; amount: number; paymentMode: string; matchedInvoiceId: string }) => Promise<void>;
  onMatchReconciliation: (recId: string, invoiceId: string) => Promise<void>;
  onAddDepartment: (d: { name: string; code: string; head: string }) => Promise<void>;
  onSubmitApproval: (a: { title: string; category: string; amount: number; requestedBy: string; department: string; date: string }) => Promise<void>;
  onDecideApproval: (id: string, decision: 'approved' | 'rejected', note: string) => Promise<void>;
}

const inputCls =
  'min-h-[42px] w-full rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface-soft)] px-3.5 text-sm text-[var(--aether-ink)] focus:outline-none';
const primaryBtnCls =
  'aether-press min-h-[42px] w-full rounded-sm bg-[#046C4E] text-xs font-semibold text-white hover:bg-[#03543D] disabled:opacity-50 dark:bg-[#18D39E] dark:text-[#060A12] dark:hover:bg-[#3ee0b2]';
const cardCls = 'aether-plane rounded-sm p-5';
const itemCardCls = 'aether-plane rounded-sm p-4 transition-colors hover:border-[#18D39E]/45';

export const BusinessEnterpriseViews: React.FC<BusinessEnterpriseProps> = (props) => {
  const refDate = todayIso();
  const [locName, setLocName] = useState('');
  const [locAddr, setLocAddr] = useState('');
  const [locMgr, setLocMgr] = useState('');

  const [trProd, setTrProd] = useState(props.products[0]?.id || '');
  const [trFrom, setTrFrom] = useState(props.locations[0]?.id || 'main');
  const [trTo, setTrTo] = useState(props.locations[1]?.id || '');
  const [trQty, setTrQty] = useState('1');
  const [trNote, setTrNote] = useState('');

  const [poSup, setPoSup] = useState('');
  const [poProd, setPoProd] = useState(props.products[0]?.id || '');
  const [poQty, setPoQty] = useState('10');
  const [poCost, setPoCost] = useState('');

  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState('Cashier');
  const [staffPerms, setStaffPerms] = useState<string[]>(['billing']);

  const [budCat, setBudCat] = useState('All');
  const [budLoc, setBudLoc] = useState('all');
  const [budLim, setBudLim] = useState('');

  const [recRef, setRecRef] = useState('');
  const [recAmt, setRecAmt] = useState('');
  const [recInv, setRecInv] = useState('');

  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [deptHead, setDeptHead] = useState('');

  const [aprTitle, setAprTitle] = useState('');
  const [aprAmt, setAprAmt] = useState('');
  const [aprDept, setAprDept] = useState(props.departments[0]?.name || 'General');
  const [aprNote, setAprNote] = useState<Record<string, string>>({});

  const [salesDelta, setSalesDelta] = useState(10);
  const [expDelta, setExpDelta] = useState(0);

  if (props.section === 'locations') {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <h1 className="font-display text-2xl font-bold text-[#0B1220] dark:text-[#F4F7FF]">Locations</h1>
          {props.locations.length === 0 ? (
            <EmptyState accent="emerald" icon={MapPin} title="No locations added" description="Add branches or warehouses to track stock and expenses by location." />
          ) : (
            <div className="space-y-3">
              {props.locations.map((l) => {
                const locSales = props.invoices.filter((i) => i.locationId === l.id).reduce((s, i) => s + i.totalAmount, 0);
                const locStock = props.products.filter((p) => p.locationId === l.id).reduce((s, p) => s + p.stock, 0);
                return (
                  <div key={l.id} className={itemCardCls}>
                    <div className="flex justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">{l.name}</h3>
                        <p className="text-xs text-slate-500 dark:text-[#9BAAC0]">{l.address || 'No address'} · Manager: {l.manager}</p>
                      </div>
                      <div className="text-right text-xs">
                        <p className="font-mono font-semibold tabular-nums text-[#067A5F] dark:text-[#38D9A5]">{formatINR(locSales)}</p>
                        <p className="text-slate-500 dark:text-[#9BAAC0]">{locStock} units in stock</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); if (!locName.trim()) return; void props.onAddLocation({ name: locName, address: locAddr, manager: locMgr }).then(() => { setLocName(''); setLocAddr(''); setLocMgr(''); }); }} className={`${cardCls} h-fit space-y-3 lg:col-span-5`}>
          <h2 className="font-display text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">Add branch / location</h2>
          <input required value={locName} onChange={(e) => setLocName(e.target.value)} placeholder="Location name" className={inputCls} />
          <input value={locAddr} onChange={(e) => setLocAddr(e.target.value)} placeholder="Address" className={inputCls} />
          <input value={locMgr} onChange={(e) => setLocMgr(e.target.value)} placeholder="Manager name" className={inputCls} />
          <button disabled={props.busy} type="submit" className={primaryBtnCls}>Save location</button>
        </form>
      </div>
    );
  }

  if (props.section === 'transfers') {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <h1 className="font-display text-2xl font-bold text-[#0B1220] dark:text-[#F4F7FF]">Stock Transfers</h1>
          {props.stockTransfers.length === 0 ? (
            <EmptyState accent="emerald" icon={ArrowRightLeft} title="No transfers recorded" description="Record traceable stock transfers between branches or warehouses." />
          ) : (
            <div className="space-y-2.5">
              {props.stockTransfers.map((tr) => (
                <div key={tr.id} className={`${itemCardCls} text-xs`}>
                  <p className="font-semibold text-[#0B1220] dark:text-[#F4F7FF]">{tr.productName} × {tr.quantity}</p>
                  <p className="text-slate-500 dark:text-[#9BAAC0]">{tr.fromLocationId} → {tr.toLocationId} · {formatShortDate(tr.date)} {tr.note ? `· ${tr.note}` : ''}</p>
                </div>
              ))}
            </div>
          )}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); const p = trProd || props.products[0]?.id; if (!p) return; void props.onTransferStock({ productId: p, fromLocationId: trFrom || 'main', toLocationId: trTo || 'secondary', quantity: Number(trQty) || 1, note: trNote }).then(() => setTrNote('')); }} className={`${cardCls} h-fit space-y-3 lg:col-span-5`}>
          <h2 className="font-display text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">Record stock transfer</h2>
          <select value={trProd} onChange={(e) => setTrProd(e.target.value)} className={inputCls}>
            {props.products.length === 0 ? <option value="">No products yet</option> : props.products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.stock} avail)</option>)}
          </select>
          <input value={trFrom} onChange={(e) => setTrFrom(e.target.value)} placeholder="From location" className={inputCls} />
          <input value={trTo} onChange={(e) => setTrTo(e.target.value)} placeholder="To location" className={inputCls} />
          <input type="number" min="1" value={trQty} onChange={(e) => setTrQty(e.target.value)} placeholder="Quantity" className={inputCls} />
          <input value={trNote} onChange={(e) => setTrNote(e.target.value)} placeholder="Reason / note" className={inputCls} />
          <button disabled={props.busy || props.products.length === 0} type="submit" className={primaryBtnCls}>Transfer stock</button>
        </form>
      </div>
    );
  }

  if (props.section === 'purchase-orders') {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <h1 className="font-display text-2xl font-bold text-[#0B1220] dark:text-[#F4F7FF]">Purchase Orders</h1>
          {props.purchaseOrders.length === 0 ? (
            <EmptyState accent="emerald" icon={PackagePlus} title="No purchase orders yet" description="Create purchase orders and receive stock directly into inventory when shipments arrive." />
          ) : (
            <div className="space-y-3">
              {props.purchaseOrders.map((po) => (
                <div key={po.id} className={`${itemCardCls} flex flex-wrap items-center justify-between gap-3`}>
                  <div>
                    <p className="text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">{po.poNumber} · {po.productName} × {po.quantity}</p>
                    <p className="text-xs text-slate-500 dark:text-[#9BAAC0]">{po.supplierName} · {formatINR(po.totalAmount)} · <span className="capitalize">{po.status}</span></p>
                  </div>
                  {po.status !== 'received' && (
                    <button disabled={props.busy} type="button" onClick={() => void props.onReceivePO(po)} className="min-h-[36px] rounded-sm bg-[var(--aether-biz)] px-3.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 dark:text-[#041714]">Receive stock</button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const prod = props.products.find((x) => x.id === (poProd || props.products[0]?.id));
            if (!prod) return;
            const qty = Number(poQty) || 1;
            const cost = Number(poCost) || prod.costPrice || 0;
            void props.onAddPO({ supplierName: poSup || 'Supplier', productId: prod.id, productName: prod.name, quantity: qty, unitCost: cost, totalAmount: qty * cost, date: refDate, locationId: prod.locationId || 'main' }).then(() => { setPoSup(''); setPoCost(''); });
          }}
          className={`${cardCls} h-fit space-y-3 lg:col-span-5`}
        >
          <h2 className="font-display text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">Create purchase order</h2>
          <input required value={poSup} onChange={(e) => setPoSup(e.target.value)} placeholder="Supplier name" className={inputCls} />
          <select value={poProd} onChange={(e) => setPoProd(e.target.value)} className={inputCls}>
            {props.products.length === 0 ? <option value="">Add a product first</option> : props.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input type="number" min="1" required value={poQty} onChange={(e) => setPoQty(e.target.value)} placeholder="Qty" className={inputCls} />
            <input type="number" min="0" value={poCost} onChange={(e) => setPoCost(e.target.value)} placeholder="Unit cost ₹" className={inputCls} />
          </div>
          <button disabled={props.busy || props.products.length === 0} type="submit" className={primaryBtnCls}>Create PO</button>
        </form>
      </div>
    );
  }

  if (props.section === 'staff') {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0B1220] dark:text-[#F4F7FF]">Staff &amp; Roles</h1>
            <p className="mt-2 rounded-xl border border-amber-300/60 bg-[#fffbeb] px-3 py-2 text-xs text-amber-900 dark:border-[#FFBD66]/25 dark:bg-[#FFBD66]/10 dark:text-[#FFBD66]">
              Preview note: Database rules currently enforce single-owner access. Assign team role labels here; multi-user member invites require server-side role provisioning.
            </p>
          </div>
          {props.staff.length === 0 ? (
            <EmptyState accent="emerald" icon={ShieldCheck} title="No staff records yet" description="Add team members and label their billing, inventory, or reports access." />
          ) : (
            <div className="space-y-2.5">
              {props.staff.map((s) => (
                <div key={s.id} className={itemCardCls}>
                  <p className="text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">{s.name}</p>
                  <p className="text-xs text-slate-500 dark:text-[#9BAAC0]">{s.role} · {s.permissions.join(', ')}</p>
                </div>
              ))}
            </div>
          )}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); if (!staffName.trim()) return; void props.onAddStaff({ name: staffName, role: staffRole, locationId: props.locations[0]?.id || 'main', permissions: staffPerms }).then(() => setStaffName('')); }} className={`${cardCls} h-fit space-y-3 lg:col-span-5`}>
          <h2 className="font-display text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">Add staff member</h2>
          <input required value={staffName} onChange={(e) => setStaffName(e.target.value)} placeholder="Staff name" className={inputCls} />
          <select value={staffRole} onChange={(e) => setStaffRole(e.target.value)} className={inputCls}>
            <option value="Cashier">Cashier</option><option value="Store Manager">Store Manager</option><option value="Accountant">Accountant</option>
          </select>
          <div className="flex flex-wrap gap-2 text-xs">
            {['billing', 'inventory', 'reports'].map((perm) => (
              <label key={perm} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 py-1.5 capitalize dark:border-white/15">
                <input type="checkbox" checked={staffPerms.includes(perm)} onChange={(e) => setStaffPerms((prev) => e.target.checked ? [...prev, perm] : prev.filter((x) => x !== perm))} className="accent-[#067A5F] dark:accent-[#38D9A5]" />
                {perm}
              </label>
            ))}
          </div>
          <button disabled={props.busy} type="submit" className={primaryBtnCls}>Save staff role</button>
        </form>
      </div>
    );
  }

  if (props.section === 'budgets') {
    const usage = computeBusinessBudgetUsage(props.budgets, props.expenses, '30d', refDate);
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <h1 className="font-display text-2xl font-bold text-[#0B1220] dark:text-[#F4F7FF]">Business Budgets</h1>
          {usage.length === 0 ? (
            <EmptyState accent="emerald" icon={PieChart} title="No business budgets yet" description="Set category or location budgets to monitor operating expenses." />
          ) : (
            <div className="space-y-3">
              {usage.map((b) => (
                <div key={b.id} className={itemCardCls}>
                  <p className="text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">{b.category} ({b.locationId})</p>
                  <p className={`text-xs ${b.isOver ? 'font-semibold text-red-600 dark:text-[#FFBD66]' : 'text-slate-500 dark:text-[#9BAAC0]'}`}>{formatINR(b.spent)} / {formatINR(b.monthlyLimit)} ({b.percentage}%)</p>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200/70 dark:bg-white/10">
                    <div className={`h-full rounded-full ${b.isOver ? 'bg-amber-500 dark:bg-[#FFBD66]' : 'bg-[#067A5F] dark:bg-[#38D9A5]'}`} style={{ width: `${Math.min(100, b.percentage)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); const lim = Number(budLim); if (lim <= 0) return; void props.onAddBudget({ category: budCat, locationId: budLoc, monthlyLimit: lim }).then(() => setBudLim('')); }} className={`${cardCls} h-fit space-y-3 lg:col-span-5`}>
          <h2 className="font-display text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">Set budget</h2>
          <select value={budCat} onChange={(e) => setBudCat(e.target.value)} className={inputCls}>
            <option value="All">All categories</option><option value="Rent">Rent</option><option value="Transport">Transport</option><option value="Utilities">Utilities</option><option value="Wages">Wages</option>
          </select>
          <select value={budLoc} onChange={(e) => setBudLoc(e.target.value)} className={inputCls}>
            <option value="all">All locations</option>
            {props.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          <input type="number" min="1" required value={budLim} onChange={(e) => setBudLim(e.target.value)} placeholder="Monthly limit ₹" className={`${inputCls} font-mono`} />
          <button disabled={props.busy} type="submit" className={primaryBtnCls}>Save budget</button>
        </form>
      </div>
    );
  }

  if (props.section === 'reconciliation') {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <h1 className="font-display text-2xl font-bold text-[#0B1220] dark:text-[#F4F7FF]">Payment Reconciliation</h1>
          {props.reconciliations.length === 0 ? (
            <EmptyState accent="emerald" icon={Scale} title="No payment entries to reconcile" description="Log incoming bank or UPI references and match them against issued invoices." />
          ) : (
            <div className="space-y-2.5">
              {props.reconciliations.map((r) => (
                <div key={r.id} className={`${itemCardCls} flex flex-wrap items-center justify-between gap-2 text-xs`}>
                  <div>
                    <p className="font-semibold text-[#0B1220] dark:text-[#F4F7FF]">{r.reference} · {formatINR(r.amount)}</p>
                    <p className={r.status === 'matched' ? 'text-[#067A5F] dark:text-[#38D9A5]' : 'text-amber-700 dark:text-[#FFBD66]'}>{formatShortDate(r.date)} · {r.status}</p>
                  </div>
                  {r.status === 'unmatched' && props.invoices.length > 0 && (
                    <select defaultValue="" onChange={(e) => e.target.value && void props.onMatchReconciliation(r.id, e.target.value)} className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/15 dark:bg-[#0B1220]/70 dark:text-[#F4F7FF]">
                      <option value="">Match invoice...</option>
                      {props.invoices.map((i) => <option key={i.id} value={i.id}>{i.invoiceNumber} ({formatINR(i.totalAmount)})</option>)}
                    </select>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); const amt = Number(recAmt); if (!recRef.trim() || amt <= 0) return; void props.onAddReconciliation({ date: refDate, reference: recRef, amount: amt, paymentMode: 'UPI', matchedInvoiceId: recInv }).then(() => { setRecRef(''); setRecAmt(''); setRecInv(''); }); }} className={`${cardCls} h-fit space-y-3 lg:col-span-5`}>
          <h2 className="font-display text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">Record payment reference</h2>
          <input required value={recRef} onChange={(e) => setRecRef(e.target.value)} placeholder="Bank/UPI UTR reference" className={inputCls} />
          <input type="number" min="1" required value={recAmt} onChange={(e) => setRecAmt(e.target.value)} placeholder="Amount ₹" className={`${inputCls} font-mono`} />
          <select value={recInv} onChange={(e) => setRecInv(e.target.value)} className={inputCls}>
            <option value="">Leave unmatched (flag)</option>
            {props.invoices.map((i) => <option key={i.id} value={i.id}>{i.invoiceNumber} ({formatINR(i.totalAmount)})</option>)}
          </select>
          <button disabled={props.busy} type="submit" className={primaryBtnCls}>Save reference</button>
        </form>
      </div>
    );
  }

  if (props.section === 'departments') {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <h1 className="font-display text-2xl font-bold text-[#0B1220] dark:text-[#F4F7FF]">Departments &amp; Cost Centers</h1>
          {props.departments.length === 0 ? (
            <EmptyState accent="emerald" icon={Building2} title="No departments yet" description="Create departments to filter operating expenses and consolidated reports." />
          ) : (
            <div className="space-y-2.5">
              {props.departments.map((d) => {
                const spend = props.expenses.filter((e) => e.department === d.name).reduce((s, e) => s + e.amount, 0);
                return (
                  <div key={d.id} className={`${itemCardCls} flex justify-between`}>
                    <div><p className="text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">{d.name} ({d.code})</p><p className="text-xs text-slate-500 dark:text-[#9BAAC0]">Head: {d.head}</p></div>
                    <p className="font-mono text-sm font-semibold tabular-nums text-[#0B1220] dark:text-[#F4F7FF]">{formatINR(spend)}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); if (!deptName.trim()) return; void props.onAddDepartment({ name: deptName, code: deptCode || deptName.slice(0, 4), head: deptHead || 'Owner' }).then(() => { setDeptName(''); setDeptCode(''); setDeptHead(''); }); }} className={`${cardCls} h-fit space-y-3 lg:col-span-5`}>
          <h2 className="font-display text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">Add department</h2>
          <input required value={deptName} onChange={(e) => setDeptName(e.target.value)} placeholder="Department name" className={inputCls} />
          <input value={deptCode} onChange={(e) => setDeptCode(e.target.value)} placeholder="Cost center code" className={inputCls} />
          <input value={deptHead} onChange={(e) => setDeptHead(e.target.value)} placeholder="Head name" className={inputCls} />
          <button disabled={props.busy} type="submit" className={primaryBtnCls}>Save department</button>
        </form>
      </div>
    );
  }

  if (props.section === 'approvals') {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0B1220] dark:text-[#F4F7FF]">Approval Workflows</h1>
            <p className="mt-2 rounded-xl border border-amber-300/60 bg-[#fffbeb] px-3 py-2 text-xs text-amber-900 dark:border-[#FFBD66]/25 dark:bg-[#FFBD66]/10 dark:text-[#FFBD66]">
              Preview workflow: Single-owner approvals are recorded and locked against edits once decided; multi-approver hierarchies require server-side IAM roles.
            </p>
          </div>
          {props.approvals.length === 0 ? (
            <EmptyState accent="emerald" icon={ClipboardCheck} title="No approval requests" description="Submit an expense or purchase request to record an auditable approval decision." />
          ) : (
            <div className="space-y-3">
              {props.approvals.map((a) => (
                <div key={a.id} className={`${itemCardCls} space-y-2.5`}>
                  <div className="flex justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">{a.title}</p>
                      <p className="text-xs text-slate-500 dark:text-[#9BAAC0]">{a.department} · {formatShortDate(a.date)} · <span className="capitalize font-semibold">{a.status}</span></p>
                    </div>
                    <p className="font-mono text-sm font-semibold tabular-nums text-[#0B1220] dark:text-[#F4F7FF]">{formatINR(a.amount)}</p>
                  </div>
                  {a.status === 'pending' ? (
                    <div className="flex flex-wrap gap-2">
                      <input value={aprNote[a.id] || ''} onChange={(e) => setAprNote((s) => ({ ...s, [a.id]: e.target.value }))} placeholder="Decision note" className="min-h-[36px] flex-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs dark:border-white/15 dark:bg-[#0B1220]/70 dark:text-[#F4F7FF]" />
                      <button disabled={props.busy} type="button" onClick={() => void props.onDecideApproval(a.id, 'approved', aprNote[a.id] || 'Approved')} className="rounded-sm bg-[var(--aether-biz)] px-3.5 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 dark:text-[#041714]">Approve</button>
                      <button disabled={props.busy} type="button" onClick={() => void props.onDecideApproval(a.id, 'rejected', aprNote[a.id] || 'Rejected')} className="rounded-xl border border-red-300/60 px-3.5 py-1.5 text-xs font-semibold text-red-600 dark:border-red-500/30 dark:text-red-300">Reject</button>
                    </div>
                  ) : (
                    a.decisionNote && <p className="text-xs text-slate-500 dark:text-[#9BAAC0]">Decision note: {a.decisionNote}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); const amt = Number(aprAmt); if (!aprTitle.trim() || amt <= 0) return; void props.onSubmitApproval({ title: aprTitle, category: 'Purchase', amount: amt, requestedBy: 'Owner', department: aprDept, date: refDate }).then(() => { setAprTitle(''); setAprAmt(''); }); }} className={`${cardCls} h-fit space-y-3 lg:col-span-5`}>
          <h2 className="font-display text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">Submit approval request</h2>
          <input required value={aprTitle} onChange={(e) => setAprTitle(e.target.value)} placeholder="Request title" className={inputCls} />
          <input type="number" min="1" required value={aprAmt} onChange={(e) => setAprAmt(e.target.value)} placeholder="Amount ₹" className={`${inputCls} font-mono`} />
          <input value={aprDept} onChange={(e) => setAprDept(e.target.value)} placeholder="Department" className={inputCls} />
          <button disabled={props.busy} type="submit" className={primaryBtnCls}>Submit request</button>
        </form>
      </div>
    );
  }

  if (props.section === 'consolidated') {
    const handleExport = () => {
      const csv = buildSafeCsv(
        ['Invoice', 'Date', 'Location', 'Department', 'Total', 'Paid', 'Status'],
        props.invoices.map((i) => [i.invoiceNumber, i.date, i.locationId, i.department, i.totalAmount, i.paidAmount, i.status])
      );
      downloadCsvFile(`velyo-business-consolidated-${refDate}.csv`, csv);
    };
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0B1220] dark:text-[#F4F7FF]">Consolidated Reporting</h1>
            <p className="text-xs text-slate-500 dark:text-[#9BAAC0]">Aggregates your recorded Business locations and departments (no external or Personal data).</p>
          </div>
          <button type="button" onClick={handleExport} className="inline-flex min-h-[38px] items-center gap-1.5 rounded-sm bg-[var(--aether-biz)] px-4 text-xs font-semibold text-white transition-opacity hover:opacity-90 dark:text-[#041714]">
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className={cardCls}><p className="text-xs text-slate-500 dark:text-[#9BAAC0]">Total invoiced revenue</p><p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#067A5F] dark:text-[#38D9A5]">{formatINR(props.baseSummary.salesRevenue)}</p></div>
          <div className={cardCls}><p className="text-xs text-slate-500 dark:text-[#9BAAC0]">Total operating expenses</p><p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0B1220] dark:text-[#F4F7FF]">{formatINR(props.baseSummary.operatingExpenses)}</p></div>
          <div className={cardCls}><p className="text-xs text-slate-500 dark:text-[#9BAAC0]">Available cash</p><p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0B1220] dark:text-[#F4F7FF]">{formatINR(props.baseSummary.availableCash)}</p></div>
        </div>
      </div>
    );
  }

  if (props.section === 'audit') {
    return (
      <div className="space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#0B1220] dark:text-[#F4F7FF]">Audit History</h1>
        <p className="text-xs text-slate-500 dark:text-[#9BAAC0]">Append-only record log (updates and deletes blocked by Firestore security rules).</p>
        {props.auditLogs.length === 0 ? (
          <EmptyState accent="emerald" icon={History} title="No audit events yet" description="Actions such as creating products, completing sales, repayments, and approvals are logged automatically." />
        ) : (
          <div className="aether-plane divide-y divide-[var(--aether-hairline)] rounded-sm">
            {props.auditLogs.map((log) => (
              <div key={log.id} className="px-5 py-3.5 text-xs">
                <p className="font-semibold text-[#0B1220] dark:text-[#F4F7FF]">{log.summary}</p>
                <p className="text-slate-500 dark:text-[#9BAAC0]">{log.actorName} · {log.action} · {log.entityType}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Scenario planner
  const proj = computeScenarioProjection({
    baseRevenue: props.baseSummary.salesRevenue,
    baseExpenses: props.baseSummary.operatingExpenses,
    baseCash: props.baseSummary.availableCash,
    salesDeltaPct: salesDelta,
    expenseDeltaPct: expDelta,
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0B1220] dark:text-[#F4F7FF]">Scenario Planner</h1>
        <p className="text-xs text-slate-500 dark:text-[#9BAAC0]">Estimate-only projection comparing changes to your recorded 30-day baseline.</p>
      </div>
      <div className={`${cardCls} grid grid-cols-1 gap-5 sm:grid-cols-2`}>
        <label className="text-xs font-semibold text-slate-700 dark:text-[#F4F7FF]">
          <span className="flex justify-between"><span>Sales change</span><span className="font-mono text-[#067A5F] dark:text-[#38D9A5]">{salesDelta >= 0 ? `+${salesDelta}%` : `${salesDelta}%`}</span></span>
          <input type="range" min="-50" max="100" step="5" value={salesDelta} onChange={(e) => setSalesDelta(Number(e.target.value))} className="mt-2 w-full accent-[#067A5F] dark:accent-[#38D9A5]" />
        </label>
        <label className="text-xs font-semibold text-slate-700 dark:text-[#F4F7FF]">
          <span className="flex justify-between"><span>Expense change</span><span className="font-mono text-amber-700 dark:text-[#FFBD66]">{expDelta >= 0 ? `+${expDelta}%` : `${expDelta}%`}</span></span>
          <input type="range" min="-50" max="100" step="5" value={expDelta} onChange={(e) => setExpDelta(Number(e.target.value))} className="mt-2 w-full accent-amber-600 dark:accent-[#FFBD66]" />
        </label>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className={cardCls}><p className="text-xs text-slate-500 dark:text-[#9BAAC0]">Projected sales</p><p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#067A5F] dark:text-[#38D9A5]">{formatINR(proj.projectedRevenue)}</p></div>
        <div className={cardCls}><p className="text-xs text-slate-500 dark:text-[#9BAAC0]">Projected expenses</p><p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0B1220] dark:text-[#F4F7FF]">{formatINR(proj.projectedExpenses)}</p></div>
        <div className="rounded-sm border border-[var(--aether-biz)]/35 bg-[var(--aether-biz)]/10 p-5"><p className="text-xs font-semibold text-[var(--aether-biz)]">Projected cash after net</p><p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--aether-text)]">{formatINR(proj.projectedCash)}</p></div>
      </div>
      <div className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-[#9BAAC0]"><Sliders className="h-3.5 w-3.5" /> Assumes linear scaling from recorded 30-day revenue and operating expenses.</div>
    </div>
  );
};
