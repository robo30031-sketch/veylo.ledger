import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  makeDocId,
  OperationType,
} from '../lib/firebase';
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
  InvoiceLineItem,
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
import { todayIso } from '../utils/format';

const BASE = (uid: string) => `businessProfiles/${uid}`;

export async function getBusinessProfile(uid: string): Promise<BusinessProfile | null> {
  const path = BASE(uid);
  try {
    const snap = await getDoc(doc(db, 'businessProfiles', uid));
    return snap.exists() ? (snap.data() as BusinessProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveBusinessProfile(
  uid: string,
  profile: Omit<BusinessProfile, 'ownerId' | 'createdAt' | 'updatedAt'>,
  isCreate: boolean,
  initialLocations: string[] = [],
  initialDepartments: string[] = []
): Promise<void> {
  const path = BASE(uid);
  try {
    if (isCreate) {
      await setDoc(doc(db, 'businessProfiles', uid), {
        ownerId: uid,
        name: profile.name.trim().slice(0, 140),
        category: profile.category,
        level: profile.level,
        currency: profile.currency.slice(0, 10) || 'INR',
        language: profile.language,
        phone: profile.phone.trim().slice(0, 30),
        gstin: profile.gstin.trim().toUpperCase().slice(0, 20),
        address: profile.address.trim().slice(0, 240),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const batch = writeBatch(db);
      for (const locName of initialLocations.filter(Boolean).slice(0, 10)) {
        const lid = makeDocId('loc');
        batch.set(doc(db, 'businessProfiles', uid, 'locations', lid), {
          ownerId: uid,
          name: locName.trim().slice(0, 140),
          address: profile.address.trim().slice(0, 240),
          manager: 'Owner',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const deptName of initialDepartments.filter(Boolean).slice(0, 10)) {
        const did = makeDocId('dep');
        batch.set(doc(db, 'businessProfiles', uid, 'departments', did), {
          ownerId: uid,
          name: deptName.trim().slice(0, 140),
          code: deptName.trim().replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase() || 'GEN',
          head: 'Owner',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } else {
      await updateDoc(doc(db, 'businessProfiles', uid), {
        name: profile.name.trim().slice(0, 140),
        category: profile.category,
        level: profile.level,
        currency: profile.currency.slice(0, 10) || 'INR',
        language: profile.language,
        phone: profile.phone.trim().slice(0, 30),
        gstin: profile.gstin.trim().toUpperCase().slice(0, 20),
        address: profile.address.trim().slice(0, 240),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

async function listBizSub<T>(uid: string, sub: string, maxRows = 250): Promise<T[]> {
  const path = `${BASE(uid)}/${sub}`;
  try {
    const q = query(
      collection(db, 'businessProfiles', uid, sub),
      where('ownerId', '==', uid),
      limit(maxRows)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) }) as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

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

export async function loadBusinessWorkspace(uid: string): Promise<BusinessWorkspaceSnapshot> {
  const [
    products,
    movements,
    customers,
    khataEntries,
    suppliers,
    supplierBills,
    invoices,
    expenses,
    locations,
    stockTransfers,
    purchaseOrders,
    staff,
    budgets,
    reconciliations,
    departments,
    approvals,
    auditLogs,
    orliMessages,
  ] = await Promise.all([
    listBizSub<Product>(uid, 'products', 250),
    listBizSub<InventoryMovement>(uid, 'inventoryMovements', 250),
    listBizSub<Customer>(uid, 'customers', 200),
    listBizSub<KhataEntry>(uid, 'khataEntries', 250),
    listBizSub<Supplier>(uid, 'suppliers', 100),
    listBizSub<SupplierBill>(uid, 'supplierBills', 150),
    listBizSub<Invoice>(uid, 'invoices', 200),
    listBizSub<OperatingExpense>(uid, 'expenses', 200),
    listBizSub<BusinessLocation>(uid, 'locations', 50),
    listBizSub<StockTransfer>(uid, 'stockTransfers', 100),
    listBizSub<PurchaseOrder>(uid, 'purchaseOrders', 100),
    listBizSub<StaffMember>(uid, 'staff', 50),
    listBizSub<BusinessBudget>(uid, 'budgets', 50),
    listBizSub<ReconciliationRecord>(uid, 'reconciliations', 100),
    listBizSub<Department>(uid, 'departments', 50),
    listBizSub<ApprovalRequest>(uid, 'approvals', 100),
    listBizSub<AuditLogEntry>(uid, 'auditLogs', 150),
    listBizSub<OrliMessage>(uid, 'orliMessages', 100),
  ]);

  invoices.sort((a, b) => b.date.localeCompare(a.date));
  expenses.sort((a, b) => b.date.localeCompare(a.date));
  movements.sort((a, b) => b.date.localeCompare(a.date));
  khataEntries.sort((a, b) => b.date.localeCompare(a.date));
  supplierBills.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  orliMessages.sort((a, b) => {
    const ta = a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt
      ? (a.createdAt as { toMillis: () => number }).toMillis()
      : 0;
    const tb = b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt
      ? (b.createdAt as { toMillis: () => number }).toMillis()
      : 0;
    return ta - tb;
  });

  return {
    products,
    movements,
    customers,
    khataEntries,
    suppliers,
    supplierBills,
    invoices,
    expenses,
    locations,
    stockTransfers,
    purchaseOrders,
    staff,
    budgets,
    reconciliations,
    departments,
    approvals,
    auditLogs,
    orliMessages,
  };
}

function appendAudit(
  batch: ReturnType<typeof writeBatch>,
  uid: string,
  actorName: string,
  action: string,
  entityType: string,
  entityId: string,
  summary: string
) {
  const aid = makeDocId('aud');
  batch.set(doc(db, 'businessProfiles', uid, 'auditLogs', aid), {
    ownerId: uid,
    actorName: actorName.slice(0, 120),
    action: action.slice(0, 60),
    entityType: entityType.slice(0, 60),
    entityId: entityId.slice(0, 128),
    summary: summary.slice(0, 300),
    createdAt: serverTimestamp(),
  });
}

// Products & Inventory
export async function addProduct(
  uid: string,
  actorName: string,
  item: Omit<Product, 'id' | 'ownerId'>
): Promise<Product> {
  const id = makeDocId('prd');
  const path = `${BASE(uid)}/products/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'businessProfiles', uid, 'products', id), {
      ownerId: uid,
      name: item.name.trim().slice(0, 120),
      sku: (item.sku || '').trim().slice(0, 60),
      unit: item.unit.trim().slice(0, 30) || 'unit',
      costPrice: Math.max(0, Number(item.costPrice) || 0),
      sellingPrice: Math.max(0, Number(item.sellingPrice) || 0),
      stock: Math.max(0, Number(item.stock) || 0),
      reorderThreshold: Math.max(0, Number(item.reorderThreshold) || 0),
      locationId: item.locationId || 'main',
      department: item.department || 'General',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (item.stock > 0) {
      const mid = makeDocId('mov');
      batch.set(doc(db, 'businessProfiles', uid, 'inventoryMovements', mid), {
        ownerId: uid,
        productId: id,
        productName: item.name.trim().slice(0, 120),
        type: 'purchase',
        quantityDelta: Number(item.stock),
        reason: 'Opening stock recorded',
        date: todayIso(),
        locationId: item.locationId || 'main',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    appendAudit(batch, uid, actorName, 'create', 'product', id, `Added product ${item.name} (stock ${item.stock})`);
    await batch.commit();
    return { ...item, id, ownerId: uid };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateProduct(
  uid: string,
  actorName: string,
  id: string,
  patch: Omit<Product, 'id' | 'ownerId'>
): Promise<void> {
  const path = `${BASE(uid)}/products/${id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'businessProfiles', uid, 'products', id), {
      name: patch.name.trim().slice(0, 120),
      sku: (patch.sku || '').trim().slice(0, 60),
      unit: patch.unit.trim().slice(0, 30),
      costPrice: Math.max(0, Number(patch.costPrice) || 0),
      sellingPrice: Math.max(0, Number(patch.sellingPrice) || 0),
      stock: Math.max(0, Number(patch.stock) || 0),
      reorderThreshold: Math.max(0, Number(patch.reorderThreshold) || 0),
      locationId: patch.locationId || 'main',
      department: patch.department || 'General',
      updatedAt: serverTimestamp(),
    });
    appendAudit(batch, uid, actorName, 'update', 'product', id, `Updated product ${patch.name}`);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordInventoryMovementAtomic(
  uid: string,
  actorName: string,
  params: {
    productId: string;
    type: 'purchase' | 'return' | 'adjustment';
    quantityDelta: number;
    reason: string;
    date: string;
  }
): Promise<void> {
  const path = `${BASE(uid)}/products/${params.productId}`;
  try {
    await runTransaction(db, async (tx) => {
      const pRef = doc(db, 'businessProfiles', uid, 'products', params.productId);
      const pSnap = await tx.get(pRef);
      if (!pSnap.exists()) throw new Error('Product no longer exists.');
      const prod = pSnap.data() as Product;
      const nextStock = prod.stock + params.quantityDelta;
      if (nextStock < 0) {
        throw new Error(`Stock cannot go below zero. Current stock: ${prod.stock} ${prod.unit}.`);
      }
      const mid = makeDocId('mov');
      tx.update(pRef, { stock: nextStock, updatedAt: serverTimestamp() });
      tx.set(doc(db, 'businessProfiles', uid, 'inventoryMovements', mid), {
        ownerId: uid,
        productId: params.productId,
        productName: prod.name,
        type: params.type,
        quantityDelta: params.quantityDelta,
        reason: params.reason.trim().slice(0, 200) || params.type,
        date: params.date,
        locationId: prod.locationId || 'main',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const aid = makeDocId('aud');
      tx.set(doc(db, 'businessProfiles', uid, 'auditLogs', aid), {
        ownerId: uid,
        actorName: actorName.slice(0, 120),
        action: params.type,
        entityType: 'inventory',
        entityId: params.productId,
        summary: `${prod.name}: ${params.quantityDelta >= 0 ? '+' : ''}${params.quantityDelta} (${params.reason})`.slice(0, 300),
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ATOMIC SALE: verifies stock >= qty, decrements stock, writes movements, writes invoice, updates customer khata if credit
export async function completeSaleAtomic(
  uid: string,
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
  if (params.items.length === 0) throw new Error('Cart is empty.');
  const invId = makeDocId('inv');
  const invNo = `INV-${Math.floor(1000 + Math.random() * 8999)}`;
  const path = `${BASE(uid)}/invoices/${invId}`;

  try {
    return await runTransaction(db, async (tx) => {
      // ALL reads first inside Firestore transaction
      const productSnaps = await Promise.all(
        params.items.map((line) => tx.get(doc(db, 'businessProfiles', uid, 'products', line.productId)))
      );
      const custSnap =
        params.paymentMode === 'Credit' && params.customerId
          ? await tx.get(doc(db, 'businessProfiles', uid, 'customers', params.customerId))
          : null;

      if (params.paymentMode === 'Credit' && (!custSnap || !custSnap.exists())) {
        throw new Error('Select a valid customer account for a credit sale.');
      }

      const lineItems: InvoiceLineItem[] = [];
      let subtotal = 0;
      let cogsTotal = 0;
      let hasCompleteCost = true;

      for (let i = 0; i < params.items.length; i++) {
        const snap = productSnaps[i];
        const req = params.items[i];
        if (!snap.exists()) throw new Error('A product in your cart was removed.');
        const prod = snap.data() as Product;
        if (req.quantity <= 0) throw new Error(`Invalid quantity for ${prod.name}.`);
        if (req.quantity > prod.stock) {
          throw new Error(`Insufficient stock for ${prod.name} (available: ${prod.stock} ${prod.unit}).`);
        }
        const lineTotal = Math.round(prod.sellingPrice * req.quantity * 100) / 100;
        const unitCost = prod.costPrice || 0;
        if (unitCost <= 0) hasCompleteCost = false;
        subtotal += lineTotal;
        cogsTotal += unitCost * req.quantity;
        lineItems.push({
          productId: snap.id,
          name: prod.name,
          quantity: req.quantity,
          unitPrice: prod.sellingPrice,
          unitCost,
          total: lineTotal,
        });
      }

      const discount = Math.min(subtotal, Math.max(0, Number(params.discount) || 0));
      const totalAmount = Math.round((subtotal - discount) * 100) / 100;
      const isCredit = params.paymentMode === 'Credit';
      const paidAmount = isCredit ? 0 : totalAmount;
      const status: Invoice['status'] = isCredit ? 'issued' : 'paid';
      const custData = custSnap && custSnap.exists() ? (custSnap.data() as Customer) : null;

      // ALL writes after reads
      for (let i = 0; i < params.items.length; i++) {
        const snap = productSnaps[i];
        const req = params.items[i];
        const prod = snap.data() as Product;
        tx.update(snap.ref, {
          stock: prod.stock - req.quantity,
          updatedAt: serverTimestamp(),
        });
        const mid = makeDocId('mov');
        tx.set(doc(db, 'businessProfiles', uid, 'inventoryMovements', mid), {
          ownerId: uid,
          productId: snap.id,
          productName: prod.name,
          type: 'sale',
          quantityDelta: -req.quantity,
          reason: `Invoice ${invNo}`,
          date: params.date,
          locationId: prod.locationId || params.locationId,
          refId: invId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (isCredit && custSnap && custData) {
        tx.update(custSnap.ref, {
          outstandingDue: Math.round((custData.outstandingDue + totalAmount) * 100) / 100,
          lastActivityDate: params.date,
          updatedAt: serverTimestamp(),
        });
        const kid = makeDocId('kh');
        tx.set(doc(db, 'businessProfiles', uid, 'khataEntries', kid), {
          ownerId: uid,
          customerId: custSnap.id,
          customerName: custData.name,
          type: 'credit',
          amount: totalAmount,
          paymentMode: 'Credit',
          date: params.date,
          note: `Credit invoice ${invNo}`,
          invoiceId: invId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const invoicePayload: Record<string, unknown> = {
        ownerId: uid,
        invoiceNumber: invNo,
        customerName: custData ? custData.name : `Walk-in (${params.paymentMode})`,
        date: params.date,
        dueDate: params.date,
        subtotal: Math.round(subtotal * 100) / 100,
        discount,
        totalAmount,
        paidAmount,
        cogsTotal: Math.round(cogsTotal * 100) / 100,
        hasCompleteCost,
        status,
        paymentMode: params.paymentMode,
        lineItems,
        locationId: params.locationId || 'main',
        department: params.department || 'General',
        reconciled: !isCredit,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (custSnap) invoicePayload.customerId = custSnap.id;
      if (custData?.phone) invoicePayload.customerPhone = custData.phone;

      tx.set(doc(db, 'businessProfiles', uid, 'invoices', invId), invoicePayload);

      const aid = makeDocId('aud');
      tx.set(doc(db, 'businessProfiles', uid, 'auditLogs', aid), {
        ownerId: uid,
        actorName: actorName.slice(0, 120),
        action: 'sale',
        entityType: 'invoice',
        entityId: invId,
        summary: `Completed ${invNo} (${params.paymentMode}) total ₹${Math.round(totalAmount)}`.slice(0, 300),
        createdAt: serverTimestamp(),
      });

      return {
        id: invId,
        ownerId: uid,
        invoiceNumber: invNo,
        customerId: custSnap?.id,
        customerName: custData ? custData.name : `Walk-in (${params.paymentMode})`,
        customerPhone: custData?.phone,
        date: params.date,
        dueDate: params.date,
        subtotal,
        discount,
        totalAmount,
        paidAmount,
        cogsTotal,
        hasCompleteCost,
        status,
        paymentMode: params.paymentMode,
        lineItems,
        locationId: params.locationId || 'main',
        department: params.department || 'General',
        reconciled: !isCredit,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addCustomer(
  uid: string,
  actorName: string,
  c: { name: string; phone: string; area: string; dueDate: string }
): Promise<Customer> {
  const id = makeDocId('cus');
  const path = `${BASE(uid)}/customers/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'businessProfiles', uid, 'customers', id), {
      ownerId: uid,
      name: c.name.trim().slice(0, 120),
      phone: c.phone.trim().slice(0, 30),
      area: c.area.trim().slice(0, 120),
      outstandingDue: 0,
      dueDate: c.dueDate || todayIso(),
      lastActivityDate: todayIso(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    appendAudit(batch, uid, actorName, 'create', 'customer', id, `Added customer ${c.name}`);
    await batch.commit();
    return {
      id,
      ownerId: uid,
      name: c.name.trim(),
      phone: c.phone.trim(),
      area: c.area.trim(),
      outstandingDue: 0,
      dueDate: c.dueDate || todayIso(),
      lastActivityDate: todayIso(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function recordKhataEntryAtomic(
  uid: string,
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
  const path = `${BASE(uid)}/customers/${params.customerId}`;
  try {
    await runTransaction(db, async (tx) => {
      const cRef = doc(db, 'businessProfiles', uid, 'customers', params.customerId);
      const cSnap = await tx.get(cRef);
      if (!cSnap.exists()) throw new Error('Customer not found.');
      const cust = cSnap.data() as Customer;
      const amt = Math.round(params.amount * 100) / 100;
      if (amt <= 0) throw new Error('Amount must be greater than zero.');
      if (params.type === 'repayment' && amt > cust.outstandingDue) {
        throw new Error(`Repayment exceeds outstanding due (₹${cust.outstandingDue}).`);
      }
      const nextDue =
        params.type === 'credit'
          ? Math.round((cust.outstandingDue + amt) * 100) / 100
          : Math.max(0, Math.round((cust.outstandingDue - amt) * 100) / 100);
      const kid = makeDocId('kh');
      tx.update(cRef, {
        outstandingDue: nextDue,
        lastActivityDate: params.date,
        updatedAt: serverTimestamp(),
      });
      tx.set(doc(db, 'businessProfiles', uid, 'khataEntries', kid), {
        ownerId: uid,
        customerId: params.customerId,
        customerName: cust.name,
        type: params.type,
        amount: amt,
        paymentMode: params.type === 'repayment' ? params.paymentMode : 'Credit',
        date: params.date,
        note: params.note.trim().slice(0, 200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const aid = makeDocId('aud');
      tx.set(doc(db, 'businessProfiles', uid, 'auditLogs', aid), {
        ownerId: uid,
        actorName: actorName.slice(0, 120),
        action: params.type,
        entityType: 'khata',
        entityId: params.customerId,
        summary: `${cust.name}: ${params.type} ₹${amt}`.slice(0, 300),
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addSupplier(
  uid: string,
  sup: Omit<Supplier, 'id' | 'ownerId'>
): Promise<Supplier> {
  const id = makeDocId('sup');
  const path = `${BASE(uid)}/suppliers/${id}`;
  try {
    await setDoc(doc(db, 'businessProfiles', uid, 'suppliers', id), {
      ownerId: uid,
      name: sup.name.trim().slice(0, 140),
      phone: sup.phone.trim().slice(0, 30),
      category: sup.category.trim().slice(0, 80) || 'General',
      address: sup.address.trim().slice(0, 240),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ...sup, id, ownerId: uid };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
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
  const path = `${BASE(uid)}/supplierBills/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'businessProfiles', uid, 'supplierBills', id), {
      ownerId: uid,
      supplierId: bill.supplierId || 'manual',
      supplierName: bill.supplierName.trim().slice(0, 140),
      referenceNo: bill.referenceNo.trim().slice(0, 60) || `BILL-${Date.now().toString().slice(-4)}`,
      category: bill.category.trim().slice(0, 80) || 'Inventory',
      totalAmount: Math.round(bill.totalAmount * 100) / 100,
      paidAmount: 0,
      dueDate: bill.dueDate,
      status: 'unpaid',
      locationId: bill.locationId || 'main',
      department: bill.department || 'General',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    appendAudit(batch, uid, actorName, 'create', 'supplierBill', id, `Supplier bill ${bill.referenceNo} ₹${bill.totalAmount}`);
    await batch.commit();
    return {
      id,
      ownerId: uid,
      supplierId: bill.supplierId || 'manual',
      supplierName: bill.supplierName.trim(),
      referenceNo: bill.referenceNo.trim(),
      category: bill.category.trim(),
      totalAmount: Math.round(bill.totalAmount * 100) / 100,
      paidAmount: 0,
      dueDate: bill.dueDate,
      status: 'unpaid',
      locationId: bill.locationId || 'main',
      department: bill.department || 'General',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function paySupplierBillAtomic(
  uid: string,
  actorName: string,
  billId: string,
  paymentAmount: number
): Promise<void> {
  const path = `${BASE(uid)}/supplierBills/${billId}`;
  try {
    await runTransaction(db, async (tx) => {
      const ref = doc(db, 'businessProfiles', uid, 'supplierBills', billId);
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('Supplier bill not found.');
      const bill = snap.data() as SupplierBill;
      const remaining = Math.round((bill.totalAmount - bill.paidAmount) * 100) / 100;
      const amt = Math.round(paymentAmount * 100) / 100;
      if (amt <= 0) throw new Error('Payment amount must be greater than zero.');
      if (amt > remaining) throw new Error(`Amount exceeds remaining payable balance (₹${remaining}).`);
      const nextPaid = Math.round((bill.paidAmount + amt) * 100) / 100;
      const status: SupplierBill['status'] = nextPaid >= bill.totalAmount ? 'paid' : 'partial';
      tx.update(ref, { paidAmount: nextPaid, status, updatedAt: serverTimestamp() });
      const aid = makeDocId('aud');
      tx.set(doc(db, 'businessProfiles', uid, 'auditLogs', aid), {
        ownerId: uid,
        actorName: actorName.slice(0, 120),
        action: 'payment',
        entityType: 'supplierBill',
        entityId: billId,
        summary: `Paid ₹${amt} toward ${bill.supplierName} (${bill.referenceNo}) → ${status}`.slice(0, 300),
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateInvoiceStatus(
  uid: string,
  actorName: string,
  invoice: Invoice,
  status: Invoice['status'],
  paidAmount?: number
): Promise<void> {
  const path = `${BASE(uid)}/invoices/${invoice.id}`;
  const nextPaid =
    paidAmount !== undefined
      ? Math.min(invoice.totalAmount, Math.max(0, paidAmount))
      : status === 'paid'
        ? invoice.totalAmount
        : invoice.paidAmount;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'businessProfiles', uid, 'invoices', invoice.id), {
      status,
      paidAmount: nextPaid,
      updatedAt: serverTimestamp(),
    });
    appendAudit(batch, uid, actorName, 'update', 'invoice', invoice.id, `${invoice.invoiceNumber} status → ${status}`);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addOperatingExpense(
  uid: string,
  actorName: string,
  exp: Omit<OperatingExpense, 'id' | 'ownerId'>
): Promise<OperatingExpense> {
  const id = makeDocId('exp');
  const path = `${BASE(uid)}/expenses/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'businessProfiles', uid, 'expenses', id), {
      ownerId: uid,
      category: exp.category.trim().slice(0, 80),
      description: exp.description.trim().slice(0, 200),
      amount: Math.round(exp.amount * 100) / 100,
      date: exp.date,
      paymentMode: exp.paymentMode,
      locationId: exp.locationId || 'main',
      department: exp.department || 'General',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    appendAudit(batch, uid, actorName, 'create', 'expense', id, `Expense ${exp.category}: ₹${exp.amount}`);
    await batch.commit();
    return { ...exp, id, ownerId: uid };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteOperatingExpense(uid: string, id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'businessProfiles', uid, 'expenses', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${BASE(uid)}/expenses/${id}`);
  }
}

// Medium & Enterprise collections
export async function addLocation(uid: string, loc: Omit<BusinessLocation, 'id' | 'ownerId'>) {
  const id = makeDocId('loc');
  try {
    await setDoc(doc(db, 'businessProfiles', uid, 'locations', id), {
      ownerId: uid,
      name: loc.name.trim().slice(0, 140),
      address: loc.address.trim().slice(0, 240),
      manager: loc.manager.trim().slice(0, 100) || 'Owner',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${BASE(uid)}/locations/${id}`);
  }
}

export async function recordStockTransferAtomic(
  uid: string,
  actorName: string,
  params: { productId: string; fromLocationId: string; toLocationId: string; quantity: number; note: string }
): Promise<void> {
  const path = `${BASE(uid)}/stockTransfers`;
  try {
    await runTransaction(db, async (tx) => {
      const pRef = doc(db, 'businessProfiles', uid, 'products', params.productId);
      const pSnap = await tx.get(pRef);
      if (!pSnap.exists()) throw new Error('Product not found.');
      const prod = pSnap.data() as Product;
      if (params.quantity <= 0 || params.quantity > prod.stock) {
        throw new Error(`Transfer quantity must be between 1 and ${prod.stock}.`);
      }
      const tid = makeDocId('trf');
      tx.set(doc(db, 'businessProfiles', uid, 'stockTransfers', tid), {
        ownerId: uid,
        productId: params.productId,
        productName: prod.name,
        fromLocationId: params.fromLocationId,
        toLocationId: params.toLocationId,
        quantity: params.quantity,
        date: todayIso(),
        note: params.note.trim().slice(0, 200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const aid = makeDocId('aud');
      tx.set(doc(db, 'businessProfiles', uid, 'auditLogs', aid), {
        ownerId: uid,
        actorName: actorName.slice(0, 120),
        action: 'transfer',
        entityType: 'stockTransfer',
        entityId: tid,
        summary: `Transferred ${params.quantity} ${prod.name} (${params.fromLocationId} → ${params.toLocationId})`.slice(0, 300),
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addPurchaseOrder(
  uid: string,
  po: Omit<PurchaseOrder, 'id' | 'ownerId' | 'poNumber' | 'status'>
) {
  const id = makeDocId('po');
  const poNumber = `PO-${Math.floor(1000 + Math.random() * 8999)}`;
  try {
    await setDoc(doc(db, 'businessProfiles', uid, 'purchaseOrders', id), {
      ownerId: uid,
      poNumber,
      supplierName: po.supplierName.trim().slice(0, 140),
      productId: po.productId,
      productName: po.productName.trim().slice(0, 120),
      quantity: po.quantity,
      unitCost: po.unitCost,
      totalAmount: Math.round(po.quantity * po.unitCost),
      status: 'ordered',
      date: po.date,
      locationId: po.locationId || 'main',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${BASE(uid)}/purchaseOrders/${id}`);
  }
}

export async function receivePurchaseOrderAtomic(
  uid: string,
  actorName: string,
  po: PurchaseOrder
): Promise<void> {
  const path = `${BASE(uid)}/purchaseOrders/${po.id}`;
  try {
    await runTransaction(db, async (tx) => {
      const poRef = doc(db, 'businessProfiles', uid, 'purchaseOrders', po.id);
      const poSnap = await tx.get(poRef);
      if (!poSnap.exists()) throw new Error('PO not found.');
      const curPo = poSnap.data() as PurchaseOrder;
      if (curPo.status === 'received') throw new Error('PO already received.');
      const pRef = doc(db, 'businessProfiles', uid, 'products', po.productId);
      const pSnap = await tx.get(pRef);
      if (pSnap.exists()) {
        const prod = pSnap.data() as Product;
        tx.update(pRef, { stock: prod.stock + po.quantity, updatedAt: serverTimestamp() });
      }
      tx.update(poRef, { status: 'received', updatedAt: serverTimestamp() });
      const mid = makeDocId('mov');
      tx.set(doc(db, 'businessProfiles', uid, 'inventoryMovements', mid), {
        ownerId: uid,
        productId: po.productId,
        productName: po.productName,
        type: 'purchase',
        quantityDelta: po.quantity,
        reason: `Received ${po.poNumber}`,
        date: todayIso(),
        locationId: po.locationId || 'main',
        refId: po.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const aid = makeDocId('aud');
      tx.set(doc(db, 'businessProfiles', uid, 'auditLogs', aid), {
        ownerId: uid,
        actorName: actorName.slice(0, 120),
        action: 'receive_po',
        entityType: 'purchaseOrder',
        entityId: po.id,
        summary: `Received ${po.poNumber}: +${po.quantity} ${po.productName}`.slice(0, 300),
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addStaffMember(uid: string, s: Omit<StaffMember, 'id' | 'ownerId'>) {
  const id = makeDocId('stf');
  try {
    await setDoc(doc(db, 'businessProfiles', uid, 'staff', id), {
      ownerId: uid,
      name: s.name.trim().slice(0, 120),
      role: s.role.slice(0, 40),
      locationId: s.locationId || 'main',
      permissions: s.permissions.slice(0, 10),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${BASE(uid)}/staff/${id}`);
  }
}

export async function addBusinessBudget(uid: string, b: Omit<BusinessBudget, 'id' | 'ownerId'>) {
  const id = makeDocId('bbud');
  try {
    await setDoc(doc(db, 'businessProfiles', uid, 'budgets', id), {
      ownerId: uid,
      category: b.category.trim().slice(0, 80),
      locationId: b.locationId || 'all',
      monthlyLimit: Math.round(b.monthlyLimit),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${BASE(uid)}/budgets/${id}`);
  }
}

export async function addReconciliation(uid: string, r: Omit<ReconciliationRecord, 'id' | 'ownerId'>) {
  const id = makeDocId('rec');
  try {
    await setDoc(doc(db, 'businessProfiles', uid, 'reconciliations', id), {
      ownerId: uid,
      date: r.date,
      reference: r.reference.trim().slice(0, 80),
      amount: Math.round(r.amount * 100) / 100,
      paymentMode: r.paymentMode,
      status: r.matchedInvoiceId ? 'matched' : 'unmatched',
      matchedInvoiceId: r.matchedInvoiceId || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${BASE(uid)}/reconciliations/${id}`);
  }
}

export async function matchReconciliation(uid: string, recId: string, invoiceId: string) {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'businessProfiles', uid, 'reconciliations', recId), {
      status: 'matched',
      matchedInvoiceId: invoiceId,
      updatedAt: serverTimestamp(),
    });
    if (invoiceId) {
      batch.update(doc(db, 'businessProfiles', uid, 'invoices', invoiceId), {
        reconciled: true,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${BASE(uid)}/reconciliations/${recId}`);
  }
}

export async function addDepartment(uid: string, d: Omit<Department, 'id' | 'ownerId'>) {
  const id = makeDocId('dep');
  try {
    await setDoc(doc(db, 'businessProfiles', uid, 'departments', id), {
      ownerId: uid,
      name: d.name.trim().slice(0, 140),
      code: d.code.trim().toUpperCase().slice(0, 12),
      head: d.head.trim().slice(0, 100),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${BASE(uid)}/departments/${id}`);
  }
}

export async function submitApproval(uid: string, actorName: string, a: Omit<ApprovalRequest, 'id' | 'ownerId' | 'status' | 'decisionNote' | 'decidedAt'>) {
  const id = makeDocId('apr');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'businessProfiles', uid, 'approvals', id), {
      ownerId: uid,
      title: a.title.trim().slice(0, 140),
      category: a.category.trim().slice(0, 80),
      amount: Math.round(a.amount * 100) / 100,
      requestedBy: a.requestedBy.trim().slice(0, 100) || actorName,
      department: a.department.trim().slice(0, 80) || 'General',
      status: 'pending',
      date: a.date,
      decisionNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    appendAudit(batch, uid, actorName, 'submit_approval', 'approval', id, `Submitted ${a.title} (₹${a.amount})`);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${BASE(uid)}/approvals/${id}`);
  }
}

export async function decideApprovalAtomic(
  uid: string,
  actorName: string,
  approvalId: string,
  decision: 'approved' | 'rejected',
  decisionNote: string
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'businessProfiles', uid, 'approvals', approvalId), {
      status: decision,
      decisionNote: decisionNote.trim().slice(0, 200),
      decidedAt: todayIso(),
      updatedAt: serverTimestamp(),
    });
    appendAudit(batch, uid, actorName, decision, 'approval', approvalId, `Marked approval ${decision}: ${decisionNote}`);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${BASE(uid)}/approvals/${approvalId}`);
  }
}

export async function saveBusinessOrliMessage(
  uid: string,
  msg: { role: 'user' | 'assistant'; text: string; source?: 'gemini' | 'ledger-assistant' }
): Promise<OrliMessage> {
  const id = makeDocId('bom');
  const path = `${BASE(uid)}/orliMessages/${id}`;
  try {
    const payload: Record<string, unknown> = {
      ownerId: uid,
      workspace: 'business',
      role: msg.role,
      text: msg.text.slice(0, 4000),
      createdAt: serverTimestamp(),
    };
    if (msg.source) payload.source = msg.source;
    await setDoc(doc(db, 'businessProfiles', uid, 'orliMessages', id), payload);
    return { id, ownerId: uid, workspace: 'business', role: msg.role, text: msg.text, source: msg.source };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteBusinessWorkspaceAll(uid: string): Promise<void> {
  const subs = [
    'products',
    'inventoryMovements',
    'customers',
    'khataEntries',
    'suppliers',
    'supplierBills',
    'invoices',
    'expenses',
    'locations',
    'stockTransfers',
    'purchaseOrders',
    'staff',
    'budgets',
    'reconciliations',
    'departments',
    'approvals',
    'auditLogs',
    'orliMessages',
  ];
  try {
    const batch = writeBatch(db);
    for (const sub of subs) {
      const snap = await getDocs(
        query(collection(db, 'businessProfiles', uid, sub), where('ownerId', '==', uid), limit(250))
      );
      snap.docs.forEach((d) => batch.delete(d.ref));
    }
    batch.delete(doc(db, 'businessProfiles', uid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, BASE(uid));
  }
}
