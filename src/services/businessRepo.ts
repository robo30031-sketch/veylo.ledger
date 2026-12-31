import { apiFetch, makeDocId } from '../lib/authClient';
import {
  ApprovalRequest,
  AuditLogEntry,
  BusinessBudget,
  BusinessLocation,
  BusinessProfile,
  Customer,
  Department,
  InventoryMovement,
  Invoice,
  KhataEntry,
  OperatingExpense,
  OrliMessage,
  PaymentModeBusiness,
  Product,
  PurchaseOrder,
  ReconciliationRecord,
  StaffMember,
  StockTransfer,
  Supplier,
  SupplierBill,
} from '../types/models';

export interface BusinessWorkspaceSnapshot {
  products: Product[];
  movements: InventoryMovement[];
  customers: Customer[];
  khataEntries: KhataEntry[];
  suppliers: Supplier[];
  supplierBills: SupplierBill[];
  invoices: Invoice[];
  expenses: OperatingExpense[];
  locations: BusinessLocation[];
  stockTransfers: StockTransfer[];
  purchaseOrders: PurchaseOrder[];
  staff: StaffMember[];
  budgets: BusinessBudget[];
  reconciliations: ReconciliationRecord[];
  departments: Department[];
  approvals: ApprovalRequest[];
  auditLogs: AuditLogEntry[];
  orliMessages: OrliMessage[];
}

export async function getBusinessProfile(_uid: string): Promise<BusinessProfile | null> {
  const res = await apiFetch<{ profile: BusinessProfile | null }>('/api/business/profile');
  return res.profile ?? null;
}

export async function saveBusinessProfile(
  _uid: string,
  profile: Omit<BusinessProfile, 'ownerId' | 'createdAt' | 'updatedAt'>,
  isCreate: boolean,
  initialLocations: string[] = [],
  initialDepartments: string[] = []
): Promise<void> {
  await apiFetch('/api/business/profile', {
    method: 'PUT',
    body: JSON.stringify({
      isCreate,
      profile: {
        name: profile.name.trim().slice(0, 140),
        category: profile.category,
        level: profile.level,
        currency: profile.currency.slice(0, 10) || 'INR',
        language: profile.language,
        phone: profile.phone.trim().slice(0, 30),
        gstin: profile.gstin.trim().toUpperCase().slice(0, 20),
        address: profile.address.trim().slice(0, 240),
      },
      initialLocations,
      initialDepartments,
    }),
  });
}

export async function loadBusinessWorkspace(_uid: string): Promise<BusinessWorkspaceSnapshot> {
  return apiFetch<BusinessWorkspaceSnapshot>('/api/business/workspace');
}

export async function addProduct(
  uid: string,
  actorName: string,
  item: Omit<Product, 'id' | 'ownerId'>
): Promise<Product> {
  const id = makeDocId('prd');
  await apiFetch('/api/business/c/products', {
    method: 'POST',
    body: JSON.stringify({
      id,
      name: item.name.trim().slice(0, 120),
      sku: (item.sku || '').trim().slice(0, 60),
      unit: item.unit.trim().slice(0, 30) || 'unit',
      costPrice: Math.max(0, Number(item.costPrice) || 0),
      sellingPrice: Math.max(0, Number(item.sellingPrice) || 0),
      stock: Math.max(0, Number(item.stock) || 0),
      reorderThreshold: Math.max(0, Number(item.reorderThreshold) || 0),
      locationId: item.locationId || 'main',
      department: item.department || 'General',
      _audit: {
        actorName,
        action: 'create',
        entityType: 'product',
        summary: `Added product ${item.name} (stock ${item.stock})`,
      },
    }),
  });
  return { ...item, id, ownerId: uid };
}

export async function updateProduct(
  _uid: string,
  actorName: string,
  id: string,
  patch: Omit<Product, 'id' | 'ownerId'>
): Promise<void> {
  await apiFetch(`/api/business/c/products/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({
      name: patch.name.trim().slice(0, 120),
      sku: (patch.sku || '').trim().slice(0, 60),
      unit: patch.unit.trim().slice(0, 30),
      costPrice: Math.max(0, Number(patch.costPrice) || 0),
      sellingPrice: Math.max(0, Number(patch.sellingPrice) || 0),
      stock: Math.max(0, Number(patch.stock) || 0),
      reorderThreshold: Math.max(0, Number(patch.reorderThreshold) || 0),
      locationId: patch.locationId || 'main',
      department: patch.department || 'General',
      _audit: {
        actorName,
        action: 'update',
        entityType: 'product',
        summary: `Updated product ${patch.name}`,
      },
    }),
  });
}

export async function recordInventoryMovementAtomic(
  _uid: string,
  actorName: string,
  params: {
    productId: string;
    type: 'purchase' | 'return' | 'adjustment';
    quantityDelta: number;
    reason: string;
    date: string;
  }
): Promise<void> {
  await apiFetch('/api/business/inventory-movements', {
    method: 'POST',
    body: JSON.stringify({ ...params, actorName }),
  });
}

export async function completeSaleAtomic(
  _uid: string,
  actorName: string,
  params: {
    items: Array<{ productId: string; quantity: number }>;
    discount: number;
    paymentMode: PaymentModeBusiness;
    customerId?: string;
    date: string;
    locationId: string;
    department: string;
  }
): Promise<Invoice> {
  const res = await apiFetch<{ invoice: Invoice }>('/api/business/sales', {
    method: 'POST',
    body: JSON.stringify({ ...params, actorName }),
  });
  return res.invoice;
}

export async function addCustomer(
  uid: string,
  actorName: string,
  c: { name: string; phone: string; area: string; dueDate: string }
): Promise<Customer> {
  const id = makeDocId('cus');
  const today = new Date().toISOString().slice(0, 10);
  await apiFetch('/api/business/c/customers', {
    method: 'POST',
    body: JSON.stringify({
      id,
      name: c.name.trim().slice(0, 120),
      phone: c.phone.trim().slice(0, 30),
      area: c.area.trim().slice(0, 120),
      outstandingDue: 0,
      dueDate: c.dueDate || today,
      lastActivityDate: today,
      _audit: {
        actorName,
        action: 'create',
        entityType: 'customer',
        summary: `Added customer ${c.name}`,
      },
    }),
  });
  return {
    id,
    ownerId: uid,
    name: c.name.trim(),
    phone: c.phone.trim(),
    area: c.area.trim(),
    outstandingDue: 0,
    dueDate: c.dueDate || today,
    lastActivityDate: today,
  };
}

export async function recordKhataEntryAtomic(
  _uid: string,
  actorName: string,
  params: {
    customerId: string;
    type: 'credit' | 'repayment';
    amount: number;
    paymentMode: PaymentModeBusiness;
    date: string;
    note: string;
  }
): Promise<void> {
  await apiFetch('/api/business/khata-entries', {
    method: 'POST',
    body: JSON.stringify({ ...params, actorName }),
  });
}

export async function addSupplier(
  uid: string,
  sup: Omit<Supplier, 'id' | 'ownerId'>
): Promise<Supplier> {
  const id = makeDocId('sup');
  await apiFetch('/api/business/c/suppliers', {
    method: 'POST',
    body: JSON.stringify({
      id,
      name: sup.name.trim().slice(0, 140),
      phone: sup.phone.trim().slice(0, 30),
      category: sup.category.trim().slice(0, 80) || 'General',
      address: sup.address.trim().slice(0, 240),
    }),
  });
  return { ...sup, id, ownerId: uid };
}

export async function addSupplierBill(
  uid: string,
  actorName: string,
  bill: {
    supplierId: string;
    supplierName: string;
    referenceNo: string;
    category: string;
    totalAmount: number;
    dueDate: string;
    locationId?: string;
    department?: string;
  }
): Promise<SupplierBill> {
  const id = makeDocId('sbl');
  const referenceNo = bill.referenceNo.trim().slice(0, 60) || `BILL-${Date.now().toString().slice(-4)}`;
  const totalAmount = Math.round(bill.totalAmount * 100) / 100;
  await apiFetch('/api/business/c/supplierBills', {
    method: 'POST',
    body: JSON.stringify({
      id,
      supplierId: bill.supplierId || 'manual',
      supplierName: bill.supplierName.trim().slice(0, 140),
      referenceNo,
      category: bill.category.trim().slice(0, 80) || 'Inventory',
      totalAmount,
      paidAmount: 0,
      dueDate: bill.dueDate,
      status: 'unpaid',
      locationId: bill.locationId || 'main',
      department: bill.department || 'General',
      _audit: {
        actorName,
        action: 'create',
        entityType: 'supplierBill',
        summary: `Supplier bill ${referenceNo} ₹${totalAmount}`,
      },
    }),
  });
  return {
    id,
    ownerId: uid,
    supplierId: bill.supplierId || 'manual',
    supplierName: bill.supplierName.trim(),
    referenceNo,
    category: bill.category.trim(),
    totalAmount,
    paidAmount: 0,
    dueDate: bill.dueDate,
    status: 'unpaid',
    locationId: bill.locationId || 'main',
    department: bill.department || 'General',
  };
}

export async function paySupplierBillAtomic(
  _uid: string,
  actorName: string,
  billId: string,
  paymentAmount: number
): Promise<void> {
  await apiFetch(`/api/business/supplier-bills/${encodeURIComponent(billId)}/pay`, {
    method: 'POST',
    body: JSON.stringify({ paymentAmount, actorName }),
  });
}

export async function updateInvoiceStatus(
  _uid: string,
  actorName: string,
  invoice: Invoice,
  status: Invoice['status'],
  paidAmount?: number
): Promise<void> {
  const nextPaid =
    paidAmount !== undefined
      ? Math.min(invoice.totalAmount, Math.max(0, paidAmount))
      : status === 'paid'
        ? invoice.totalAmount
        : invoice.paidAmount;
  await apiFetch(`/api/business/c/invoices/${encodeURIComponent(invoice.id)}`, {
    method: 'PATCH',
    body: JSON.stringify({
      status,
      paidAmount: nextPaid,
      _audit: {
        actorName,
        action: 'update',
        entityType: 'invoice',
        summary: `${invoice.invoiceNumber} status → ${status}`,
      },
    }),
  });
}

export async function addOperatingExpense(
  uid: string,
  actorName: string,
  exp: Omit<OperatingExpense, 'id' | 'ownerId'>
): Promise<OperatingExpense> {
  const id = makeDocId('exp');
  await apiFetch('/api/business/c/expenses', {
    method: 'POST',
    body: JSON.stringify({
      id,
      category: exp.category.trim().slice(0, 80),
      description: exp.description.trim().slice(0, 200),
      amount: Math.round(exp.amount * 100) / 100,
      date: exp.date,
      paymentMode: exp.paymentMode,
      locationId: exp.locationId || 'main',
      department: exp.department || 'General',
      _audit: {
        actorName,
        action: 'create',
        entityType: 'expense',
        summary: `Expense ${exp.category}: ₹${exp.amount}`,
      },
    }),
  });
  return { ...exp, id, ownerId: uid };
}

export async function deleteOperatingExpense(_uid: string, id: string): Promise<void> {
  await apiFetch(`/api/business/c/expenses/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function addLocation(_uid: string, loc: Omit<BusinessLocation, 'id' | 'ownerId'>) {
  await apiFetch('/api/business/c/locations', {
    method: 'POST',
    body: JSON.stringify({
      id: makeDocId('loc'),
      name: loc.name.trim().slice(0, 140),
      address: loc.address.trim().slice(0, 240),
      manager: loc.manager.trim().slice(0, 100) || 'Owner',
    }),
  });
}

export async function recordStockTransferAtomic(
  _uid: string,
  actorName: string,
  params: { productId: string; fromLocationId: string; toLocationId: string; quantity: number; note: string }
): Promise<void> {
  await apiFetch('/api/business/stock-transfers', {
    method: 'POST',
    body: JSON.stringify({ ...params, actorName }),
  });
}

export async function addPurchaseOrder(
  _uid: string,
  po: Omit<PurchaseOrder, 'id' | 'ownerId' | 'poNumber' | 'status'>
) {
  await apiFetch('/api/business/c/purchaseOrders', {
    method: 'POST',
    body: JSON.stringify({
      id: makeDocId('po'),
      poNumber: `PO-${Math.floor(1000 + Math.random() * 8999)}`,
      supplierName: po.supplierName.trim().slice(0, 140),
      productId: po.productId,
      productName: po.productName.trim().slice(0, 120),
      quantity: po.quantity,
      unitCost: po.unitCost,
      totalAmount: Math.round(po.quantity * po.unitCost),
      status: 'ordered',
      date: po.date,
      locationId: po.locationId || 'main',
    }),
  });
}

export async function receivePurchaseOrderAtomic(
  _uid: string,
  actorName: string,
  po: PurchaseOrder
): Promise<void> {
  await apiFetch(`/api/business/purchase-orders/${encodeURIComponent(po.id)}/receive`, {
    method: 'POST',
    body: JSON.stringify({ actorName }),
  });
}

export async function addStaffMember(_uid: string, s: Omit<StaffMember, 'id' | 'ownerId'>) {
  await apiFetch('/api/business/c/staff', {
    method: 'POST',
    body: JSON.stringify({
      id: makeDocId('stf'),
      name: s.name.trim().slice(0, 120),
      role: s.role.slice(0, 40),
      locationId: s.locationId || 'main',
      permissions: s.permissions.slice(0, 10),
    }),
  });
}

export async function addBusinessBudget(_uid: string, b: Omit<BusinessBudget, 'id' | 'ownerId'>) {
  await apiFetch('/api/business/c/budgets', {
    method: 'POST',
    body: JSON.stringify({
      id: makeDocId('bbud'),
      category: b.category.trim().slice(0, 80),
      locationId: b.locationId || 'all',
      monthlyLimit: Math.round(b.monthlyLimit),
    }),
  });
}

export async function addReconciliation(_uid: string, r: Omit<ReconciliationRecord, 'id' | 'ownerId'>) {
  await apiFetch('/api/business/c/reconciliations', {
    method: 'POST',
    body: JSON.stringify({
      id: makeDocId('rec'),
      date: r.date,
      reference: r.reference.trim().slice(0, 80),
      amount: Math.round(r.amount * 100) / 100,
      paymentMode: r.paymentMode,
      status: r.matchedInvoiceId ? 'matched' : 'unmatched',
      matchedInvoiceId: r.matchedInvoiceId || '',
    }),
  });
}

export async function matchReconciliation(_uid: string, recId: string, invoiceId: string) {
  await apiFetch(`/api/business/c/reconciliations/${encodeURIComponent(recId)}`, {
    method: 'PATCH',
    body: JSON.stringify({
      status: 'matched',
      matchedInvoiceId: invoiceId,
    }),
  });
  if (invoiceId) {
    await apiFetch(`/api/business/c/invoices/${encodeURIComponent(invoiceId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ reconciled: true }),
    });
  }
}

export async function addDepartment(_uid: string, d: Omit<Department, 'id' | 'ownerId'>) {
  await apiFetch('/api/business/c/departments', {
    method: 'POST',
    body: JSON.stringify({
      id: makeDocId('dep'),
      name: d.name.trim().slice(0, 140),
      code: d.code.trim().toUpperCase().slice(0, 12),
      head: d.head.trim().slice(0, 100),
    }),
  });
}

export async function submitApproval(
  _uid: string,
  actorName: string,
  a: Omit<ApprovalRequest, 'id' | 'ownerId' | 'status' | 'decisionNote' | 'decidedAt'>
) {
  await apiFetch('/api/business/c/approvals', {
    method: 'POST',
    body: JSON.stringify({
      id: makeDocId('apr'),
      title: a.title.trim().slice(0, 140),
      category: a.category.trim().slice(0, 80),
      amount: Math.round(a.amount * 100) / 100,
      requestedBy: a.requestedBy.trim().slice(0, 100) || actorName,
      department: a.department.trim().slice(0, 80) || 'General',
      status: 'pending',
      date: a.date,
      decisionNote: '',
      _audit: {
        actorName,
        action: 'submit_approval',
        entityType: 'approval',
        summary: `Submitted ${a.title} (₹${a.amount})`,
      },
    }),
  });
}

export async function decideApprovalAtomic(
  _uid: string,
  actorName: string,
  approvalId: string,
  decision: 'approved' | 'rejected',
  decisionNote: string
): Promise<void> {
  await apiFetch(`/api/business/approvals/${encodeURIComponent(approvalId)}/decide`, {
    method: 'POST',
    body: JSON.stringify({ decision, decisionNote, actorName }),
  });
}

export async function saveBusinessOrliMessage(
  uid: string,
  msg: { role: 'user' | 'assistant'; text: string; source?: 'groq' | 'ledger-assistant' }
): Promise<OrliMessage> {
  const id = makeDocId('bom');
  const payload: Record<string, unknown> = {
    id,
    workspace: 'business',
    role: msg.role,
    text: msg.text.slice(0, 4000),
  };
  if (msg.source) payload.source = msg.source;
  await apiFetch('/api/business/c/orliMessages', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return { id, ownerId: uid, workspace: 'business', role: msg.role, text: msg.text, source: msg.source };
}

export async function deleteBusinessWorkspaceAll(_uid: string): Promise<void> {
  await apiFetch('/api/business/workspace', { method: 'DELETE' });
}
