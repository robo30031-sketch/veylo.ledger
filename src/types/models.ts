export type Language = 'en' | 'kn';
export type DateRangeKey = '7d' | '30d' | '90d' | 'all';
export type PaymentModePersonal = 'Cash' | 'UPI' | 'Bank' | 'Card';
export type PaymentModeBusiness = 'Cash' | 'UPI' | 'Bank' | 'Credit';
export type BusinessLevel = 'shop' | 'business' | 'enterprise';
export type BusinessCategory = 'Kirana' | 'Clothing' | 'Services' | 'Wholesale' | 'Restaurant' | 'Other';

// ---------------- PERSONAL MODELS ----------------
export interface PersonalProfile {
  ownerId: string;
  displayName: string;
  language: Language;
  currency: string;
  preferSimpleMode: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PersonalTransaction {
  id: string;
  ownerId: string;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  description: string;
  date: string; // YYYY-MM-DD
  paymentMode: PaymentModePersonal;
  linkedBillId?: string;
  linkedRecurringId?: string;
}

export interface PersonalBudget {
  id: string;
  ownerId: string;
  category: string;
  monthlyLimit: number;
}

export interface PersonalGoal {
  id: string;
  ownerId: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
}

export interface PersonalBill {
  id: string;
  ownerId: string;
  title: string;
  category: string;
  amount: number;
  dueDate: string;
  status: 'upcoming' | 'paid';
  paymentTxId?: string;
}

export interface PersonalRecurring {
  id: string;
  ownerId: string;
  title: string;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  nextDueDate: string;
  paymentMode: PaymentModePersonal;
  active: boolean;
  lastPostedDate?: string;
}

// ---------------- BUSINESS MODELS ----------------
export interface BusinessProfile {
  ownerId: string;
  name: string;
  category: BusinessCategory;
  level: BusinessLevel;
  currency: string;
  language: Language;
  phone: string;
  gstin: string;
  address: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  ownerId: string;
  name: string;
  sku?: string;
  unit: string;
  costPrice: number;
  sellingPrice: number;
  stock: number;
  reorderThreshold: number;
  locationId: string;
  department: string;
}

export interface InventoryMovement {
  id: string;
  ownerId: string;
  productId: string;
  productName: string;
  type: 'purchase' | 'sale' | 'return' | 'adjustment' | 'transfer_in' | 'transfer_out';
  quantityDelta: number;
  reason: string;
  date: string;
  locationId: string;
  refId?: string;
}

export interface Customer {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  area: string;
  outstandingDue: number;
  dueDate?: string;
  lastActivityDate?: string;
}

export interface KhataEntry {
  id: string;
  ownerId: string;
  customerId: string;
  customerName: string;
  type: 'credit' | 'repayment';
  amount: number;
  paymentMode: PaymentModeBusiness;
  date: string;
  note: string;
  invoiceId?: string;
}

export interface Supplier {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  category: string;
  address: string;
}

export interface SupplierBill {
  id: string;
  ownerId: string;
  supplierId: string;
  supplierName: string;
  referenceNo: string;
  category: string;
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
  status: 'unpaid' | 'partial' | 'paid';
  locationId?: string;
  department?: string;
}

export interface InvoiceLineItem {
  productId?: string;
  name: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  total: number;
}

export interface Invoice {
  id: string;
  ownerId: string;
  invoiceNumber: string;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  date: string;
  dueDate: string;
  subtotal: number;
  discount: number;
  totalAmount: number;
  paidAmount: number;
  cogsTotal: number;
  hasCompleteCost: boolean;
  status: 'draft' | 'issued' | 'partial' | 'paid';
  paymentMode: PaymentModeBusiness;
  lineItems: InvoiceLineItem[];
  locationId: string;
  department: string;
  reconciled?: boolean;
}

export interface OperatingExpense {
  id: string;
  ownerId: string;
  category: string;
  description: string;
  amount: number;
  date: string;
  paymentMode: PaymentModePersonal;
  locationId: string;
  department: string;
}

export interface BusinessLocation {
  id: string;
  ownerId: string;
  name: string;
  address: string;
  manager: string;
}

export interface StockTransfer {
  id: string;
  ownerId: string;
  productId: string;
  productName: string;
  fromLocationId: string;
  toLocationId: string;
  quantity: number;
  date: string;
  note: string;
}

export interface PurchaseOrder {
  id: string;
  ownerId: string;
  poNumber: string;
  supplierName: string;
  productId: string;
  productName: string;
  quantity: number;
  unitCost: number;
  totalAmount: number;
  status: 'draft' | 'ordered' | 'received';
  date: string;
  locationId: string;
}

export interface StaffMember {
  id: string;
  ownerId: string;
  name: string;
  role: string;
  locationId: string;
  permissions: string[];
}

export interface BusinessBudget {
  id: string;
  ownerId: string;
  category: string;
  locationId: string;
  monthlyLimit: number;
}

export interface ReconciliationRecord {
  id: string;
  ownerId: string;
  date: string;
  reference: string;
  amount: number;
  paymentMode: string;
  status: 'matched' | 'unmatched';
  matchedInvoiceId: string;
}

export interface Department {
  id: string;
  ownerId: string;
  name: string;
  code: string;
  head: string;
}

export interface ApprovalRequest {
  id: string;
  ownerId: string;
  title: string;
  category: string;
  amount: number;
  requestedBy: string;
  department: string;
  status: 'pending' | 'approved' | 'rejected';
  date: string;
  decisionNote: string;
  decidedAt?: string;
}

export interface AuditLogEntry {
  id: string;
  ownerId: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt?: unknown;
}

// ---------------- ORLI SHARED STRUCTURE ----------------
export interface OrliFact {
  label: string;
  value: string;
}

export interface OrliEstimate {
  label: string;
  value: string;
  basis: string;
}

export interface OrliProposedEntry {
  hasProposal: boolean;
  workspace?: 'personal' | 'business';
  type?: 'income' | 'expense' | 'sale' | 'operating_cost';
  amount?: number;
  category?: string;
  description?: string;
  date?: string;
  paymentMode?: PaymentModeBusiness | PaymentModePersonal;
  confirmed?: boolean;
  dismissed?: boolean;
}

export interface OrliResponsePayload {
  answer: string;
  facts: OrliFact[];
  estimates: OrliEstimate[];
  missingInfo: string[];
  proposedEntry: OrliProposedEntry;
}

export interface OrliMessage {
  id: string;
  ownerId: string;
  workspace: 'personal' | 'business';
  role: 'user' | 'assistant';
  text: string;
  source?: 'gemini' | 'ledger-assistant';
  payload?: OrliResponsePayload;
  createdAt?: unknown;
}
