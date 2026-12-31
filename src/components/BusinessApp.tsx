import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRightLeft,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Compass,
  Download,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Minus,
  Moon,
  Package,
  PackagePlus,
  Pencil,
  PieChart,
  Plus,
  Receipt,
  Scale,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  Truck,
  Users,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ApprovalRequest,
  AuditLogEntry,
  BusinessBudget,
  BusinessCategory,
  BusinessLevel,
  BusinessLocation,
  BusinessProfile,
  Customer,
  DateRangeKey,
  Department,
  InventoryMovement,
  Invoice,
  KhataEntry,
  Language,
  OperatingExpense,
  OrliMessage,
  OrliProposedEntry,
  PaymentModeBusiness,
  PaymentModePersonal,
  Product,
  PurchaseOrder,
  ReconciliationRecord,
  StaffMember,
  StockTransfer,
  Supplier,
  SupplierBill,
} from '../types/models';
import { AppText, getLanguageMeta } from '../i18n/appText';
import { LanguageSelector } from './LanguageSelector';
import {
  buildSafeCsv,
  computeBusinessCashFlowSeries,
  computeBusinessSummary,
  computeCategoryBreakdown,
  downloadCsvFile,
  filterByDateRange,
  validateSaleCart,
} from '../utils/calculations';
import { answerBusinessOrliLocal, buildBusinessOrliContext } from '../utils/orliIsolated';
import {
  buildBusinessInsights,
  computeBusinessPulse,
  getRotatedGreeting,
} from '../utils/nexusInsights';
import { daysBetweenIso, formatINR, formatShortDate, todayIso } from '../utils/format';
import {
  addBusinessBudget,
  addCustomer,
  addDepartment,
  addLocation,
  addOperatingExpense,
  addProduct,
  addPurchaseOrder,
  addReconciliation,
  addStaffMember,
  addSupplier,
  addSupplierBill,
  completeSaleAtomic,
  decideApprovalAtomic,
  deleteOperatingExpense,
  matchReconciliation,
  paySupplierBillAtomic,
  receivePurchaseOrderAtomic,
  recordInventoryMovementAtomic,
  recordKhataEntryAtomic,
  recordStockTransferAtomic,
  saveBusinessOrliMessage,
  saveBusinessProfile,
  submitApproval,
  updateInvoiceStatus,
  updateProduct,
} from '../services/businessRepo';
import { BusinessEnterpriseViews } from './BusinessEnterpriseViews';
import { BusinessReceipt } from './BusinessReceipt';
import { ConfirmModal } from './ConfirmModal';
import { EmptyState } from './EmptyState';
import { OrliDrawer } from './OrliDrawer';
import { AnimatedNumber } from './AnimatedNumber';
import { CommandCenter, CommandItem } from './CommandCenter';
import { GuidedTourModal, TourStep } from './GuidedTourModal';
import { AetherAwaken, MagneticButton } from './AetherMotion';
import { AetherOrliSymbol } from './AetherOrliSymbol';
import { AetherSpatialRail, RailGlyphs, SpatialNavItem } from './AetherSpatialRail';
import {
  AetherCommitmentTimeline,
  AetherFinancialPulse,
  AetherFlowStreams,
  AetherRadialMap,
  CommitmentItem,
} from './AetherVisualizations';

import {
  buildBusinessInvestigationContext,
  computeBusinessFutureProjection,
  computeFinancialDnaBusiness,
  runLedgerGuardianBusiness,
  runLocalBusinessInvestigation,
} from '../utils/intelligenceEngine';
import {
  DecisionSandboxView,
  FinancialDnaView,
  FutureSimulatorView,
  LedgerGuardianView,
  VeyloIntelligenceView,
} from './IntelligenceSuite';

export type BusinessSection =
  | 'dashboard'
  | 'pos'
  | 'products'
  | 'movements'
  | 'khata'
  | 'suppliers'
  | 'bills'
  | 'invoices'
  | 'expenses'
  | 'reports'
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
  | 'scenarios'
  | 'future'
  | 'guardian'
  | 'intelligence'
  | 'sandbox'
  | 'dna'
  | 'settings';

interface BusinessAppProps {
  uid: string;
  profile: BusinessProfile;
  language: Language;
  theme: 'dark' | 'light';
  t: AppText;
  section: BusinessSection;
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
  onNavigateSection: (s: BusinessSection) => void;
  onRefresh: () => Promise<void>;
  onChangeLanguage: (code: string) => void;
  onToggleTheme: () => void;
  onBackToEntry: () => void;
  onLogout: () => Promise<void>;
  onDeleteWorkspace: () => Promise<void>;
}

const EXPENSE_CATEGORIES = ['Rent', 'Transport', 'Utilities', 'Wages', 'Packaging', 'Maintenance', 'Other'];
const UNITS = ['pcs', 'kg', 'g', 'ltr', 'pack', 'bag', 'box', 'dozen', 'unit'];
const ENTERPRISE_SECTIONS: Array<BusinessEnterpriseViewsSection> = [
  'locations',
  'transfers',
  'purchase-orders',
  'staff',
  'budgets',
  'reconciliation',
  'departments',
  'approvals',
  'consolidated',
  'audit',
  'scenarios',
];
type BusinessEnterpriseViewsSection =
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

function parseUserError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed.error) return parsed.error;
  } catch {
    // Plain error message
  }
  return raw;
}

function MiniSparkline({ values, color }: { values: number[]; color: string }) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = Math.max(max - min, 1);
  const pts = values
    .slice(-10)
    .map((v, i, arr) => {
      const x = (i / Math.max(arr.length - 1, 1)) * 68;
      const y = 20 - ((v - min) / span) * 16 - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg viewBox="0 0 68 22" className="h-5 w-16 shrink-0 opacity-85" aria-hidden="true">
      <polyline fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={pts} />
    </svg>
  );
}

const inputCls =
  'min-h-[42px] w-full rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface-soft)] px-3.5 text-sm text-[var(--aether-ink)] focus:outline-none';
const primaryBtnCls =
  'aether-press min-h-[42px] w-full rounded-sm bg-[#046C4E] text-xs font-semibold text-white hover:bg-[#03543D] disabled:opacity-50 dark:bg-[#18D39E] dark:text-[#060A12] dark:hover:bg-[#3ee0b2]';
const cardCls = 'aether-plane rounded-sm p-5';

export const BusinessApp: React.FC<BusinessAppProps> = ({
  uid,
  profile,
  language,
  theme,
  t,
  section,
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
  onNavigateSection,
  onRefresh,
  onChangeLanguage,
  onToggleTheme,
  onBackToEntry,
  onLogout,
  onDeleteWorkspace,
}) => {
  const refDate = todayIso();
  const isDark = theme === 'dark';
  const actorName = profile.name || 'Owner';

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [range, setRange] = useState<DateRangeKey>('30d');
  const [locFilter, setLocFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);
  const [orliOpen, setOrliOpen] = useState(false);
  const [orliPreset, setOrliPreset] = useState<string | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [receiptInvoice, setReceiptInvoice] = useState<Invoice | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteExpenseTarget, setDeleteExpenseTarget] = useState<OperatingExpense | null>(null);

  // POS state
  const [posSearch, setPosSearch] = useState('');
  const [cart, setCart] = useState<Array<{ productId: string; quantity: number }>>([]);
  const [posDiscount, setPosDiscount] = useState('0');
  const [posMode, setPosMode] = useState<PaymentModeBusiness>('Cash');
  const [posCustomerId, setPosCustomerId] = useState('');
  const [posDate, setPosDate] = useState(refDate);

  // Product state
  const [prodSearch, setProdSearch] = useState('');
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [pName, setPName] = useState('');
  const [pSku, setPSku] = useState('');
  const [pUnit, setPUnit] = useState('pcs');
  const [pCost, setPCost] = useState('');
  const [pPrice, setPPrice] = useState('');
  const [pStock, setPStock] = useState('');
  const [pReorder, setPReorder] = useState('5');
  const [pLoc, setPLoc] = useState(locations[0]?.id || 'main');
  const [pDept, setPDept] = useState(departments[0]?.name || 'General');

  // Movement state
  const [movProdId, setMovProdId] = useState('');
  const [movType, setMovType] = useState<'purchase' | 'return' | 'adjustment'>('purchase');
  const [movQty, setMovQty] = useState('');
  const [movReason, setMovReason] = useState('');
  const [movDate, setMovDate] = useState(refDate);

  // Khata state
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cArea, setCArea] = useState('');
  const [kType, setKType] = useState<'credit' | 'repayment'>('repayment');
  const [kAmount, setKAmount] = useState('');
  const [kMode, setKMode] = useState<PaymentModeBusiness>('UPI');
  const [kDate, setKDate] = useState(refDate);
  const [kNote, setKNote] = useState('');

  // Supplier & Supplier Bill state
  const [sName, setSName] = useState('');
  const [sPhone, setSPhone] = useState('');
  const [sCat, setSCat] = useState('Inventory');
  const [sAddr, setSAddr] = useState('');
  const [bSupplierId, setBSupplierId] = useState('');
  const [bRefNo, setBRefNo] = useState('');
  const [bCat, setBCat] = useState('Inventory');
  const [bTotal, setBTotal] = useState('');
  const [bDue, setBDue] = useState(refDate);
  const [payBillAmount, setPayBillAmount] = useState<Record<string, string>>({});

  // Invoices filter
  const [invSearch, setInvSearch] = useState('');
  const [invStatusFilter, setInvStatusFilter] = useState<'all' | Invoice['status']>('all');

  // Expense state
  const [eCat, setECat] = useState('Rent');
  const [eDesc, setEDesc] = useState('');
  const [eAmount, setEAmount] = useState('');
  const [eDate, setEDate] = useState(refDate);
  const [eMode, setEMode] = useState<PaymentModePersonal>('Cash');

  // Reports filter
  const [reportProductFilter, setReportProductFilter] = useState('all');

  // Settings state
  const [setName, setSetName] = useState(profile.name);
  const [setCategory, setSetCategory] = useState<BusinessCategory>(profile.category);
  const [setLevel, setSetLevel] = useState<BusinessLevel>(profile.level);
  const [setPhone, setSetPhone] = useState(profile.phone);
  const [setGstin, setSetGstin] = useState(profile.gstin);
  const [setAddress, setSetAddress] = useState(profile.address);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const notify = (kind: 'ok' | 'err', msg: string) => {
    setToast({ kind, msg });
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 4500);
  };

  const runAction = async (fn: () => Promise<void>, okMsg?: string) => {
    setBusy(true);
    try {
      await fn();
      await onRefresh();
      if (okMsg) notify('ok', okMsg);
    } catch (err) {
      notify('err', parseUserError(err));
    } finally {
      setBusy(false);
    }
  };

  const summary = useMemo(
    () =>
      computeBusinessSummary({
        invoices,
        expenses,
        khataEntries,
        customers,
        supplierBills,
        products,
        range,
        referenceDate: refDate,
        locationFilter: locFilter,
        departmentFilter: deptFilter,
      }),
    [invoices, expenses, khataEntries, customers, supplierBills, products, range, refDate, locFilter, deptFilter]
  );

  const cashFlowSeries = useMemo(
    () => computeBusinessCashFlowSeries(invoices, khataEntries, expenses, range, refDate),
    [invoices, khataEntries, expenses, range, refDate]
  );

  const expenseBreakdown = useMemo(
    () =>
      computeCategoryBreakdown(
        filterByDateRange(expenses, range, refDate).map((e) => ({ category: e.category, amount: e.amount }))
      ),
    [expenses, range, refDate]
  );

  const lowStockProducts = useMemo(
    () => products.filter((p) => p.stock <= p.reorderThreshold),
    [products]
  );

  const pulseData = useMemo(
    () =>
      computeBusinessPulse({
        salesRevenue: summary.salesRevenue,
        operatingExpenses: summary.operatingExpenses,
        customerDues: summary.outstandingCustomerDues,
        availableCash: summary.availableCash,
        estimatedProfit: summary.estimatedProfit,
      }),
    [summary]
  );

  const insights = useMemo(
    () =>
      buildBusinessInsights({
        products,
        supplierBills,
        outstandingCustomerDues: summary.outstandingCustomerDues,
        availableCash: summary.availableCash,
        salesRevenue: summary.salesRevenue,
        estimatedProfit: summary.estimatedProfit,
        hasCompleteCost: summary.hasCompleteCost,
        referenceDate: refDate,
      }),
    [products, supplierBills, summary, refDate]
  );

  const hasBizData = products.length > 0 || invoices.length > 0 || expenses.length > 0 || customers.length > 0;
  const greeting = useMemo(
    () => getRotatedGreeting(profile.name, 'business', language, hasBizData),
    [profile.name, language, hasBizData]
  );

  const operationalCommitments = useMemo<CommitmentItem[]>(() => {
    const items: CommitmentItem[] = [];
    for (const a of approvals) {
      if (a.status !== 'pending') continue;
      items.push({
        id: `apr-${a.id}`,
        title: `Approval: ${a.title}`,
        subtitle: `${a.department} · ${a.requestedBy}`,
        dateLabel: formatShortDate(a.date, language),
        amountLabel: formatINR(a.amount),
        urgent: true,
        actionLabel: 'Review',
        onAction: () => onNavigateSection('approvals'),
        details: [
          { label: 'Category', value: a.category },
          { label: 'Department', value: a.department },
          { label: 'Amount', value: formatINR(a.amount) },
        ],
      });
    }
    for (const b of supplierBills) {
      if (b.status === 'paid') continue;
      const rem = Math.max(0, b.totalAmount - b.paidAmount);
      const days = daysBetweenIso(refDate, b.dueDate);
      items.push({
        id: `sup-${b.id}`,
        title: `Supplier bill: ${b.supplierName}`,
        subtitle: `${b.referenceNo} · ${b.category}`,
        dateLabel: days < 0 ? `Overdue ${Math.abs(days)}d` : formatShortDate(b.dueDate, language),
        amountLabel: formatINR(rem),
        urgent: days <= 7,
        actionLabel: 'Open bills',
        onAction: () => onNavigateSection('bills'),
        details: [
          { label: 'Total', value: formatINR(b.totalAmount) },
          { label: 'Paid', value: formatINR(b.paidAmount) },
          { label: 'Due', value: b.dueDate },
        ],
      });
    }
    for (const p of lowStockProducts.slice(0, 4)) {
      items.push({
        id: `stk-${p.id}`,
        title: `Low stock: ${p.name}`,
        subtitle: `${p.stock} ${p.unit} remaining (threshold ${p.reorderThreshold})`,
        dateLabel: 'Stock alert',
        urgent: true,
        actionLabel: 'Manage stock',
        onAction: () => onNavigateSection('products'),
        details: [
          { label: 'SKU', value: p.sku || '—' },
          { label: 'In stock', value: `${p.stock} ${p.unit}` },
          { label: 'Price', value: formatINR(p.sellingPrice) },
        ],
      });
    }
    return items.slice(0, 8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [approvals, supplierBills, lowStockProducts, refDate, language]);

  const orliContext = useMemo(
    () =>
      buildBusinessOrliContext({
        businessName: profile.name,
        products,
        customers,
        invoices,
        expenses,
        supplierBills,
        khataEntries,
      }),
    [profile.name, products, customers, invoices, expenses, supplierBills, khataEntries]
  );

  const navGroups = useMemo(() => {
    const core = [
      { id: 'dashboard' as BusinessSection, label: t.bDashboard, icon: LayoutDashboard },
      { id: 'pos' as BusinessSection, label: t.bPos, icon: ShoppingCart },
      { id: 'products' as BusinessSection, label: t.bProducts, icon: Package },
      { id: 'movements' as BusinessSection, label: t.bMovements, icon: ArrowRightLeft },
      { id: 'khata' as BusinessSection, label: t.bKhata, icon: BookOpen },
      { id: 'suppliers' as BusinessSection, label: t.bSuppliers, icon: Truck },
      { id: 'bills' as BusinessSection, label: t.bBills, icon: Receipt },
      { id: 'invoices' as BusinessSection, label: t.bInvoices, icon: FileText },
      { id: 'expenses' as BusinessSection, label: t.bExpenses, icon: Scale },
      { id: 'reports' as BusinessSection, label: t.bReports, icon: PieChart },
    ];
    const medium = [
      { id: 'locations' as BusinessSection, label: t.bLocations, icon: MapPin },
      { id: 'transfers' as BusinessSection, label: t.bTransfers, icon: ArrowRightLeft },
      { id: 'purchase-orders' as BusinessSection, label: t.bPurchaseOrders, icon: PackagePlus },
      { id: 'staff' as BusinessSection, label: t.bStaff, icon: ShieldCheck },
      { id: 'budgets' as BusinessSection, label: t.bBudgets, icon: PieChart },
      { id: 'reconciliation' as BusinessSection, label: t.bReconciliation, icon: Scale },
    ];
    const ent = [
      { id: 'departments' as BusinessSection, label: t.bDepartments, icon: Building2 },
      { id: 'approvals' as BusinessSection, label: t.bApprovals, icon: ClipboardCheck },
      { id: 'consolidated' as BusinessSection, label: t.bConsolidated, icon: FileText },
      { id: 'audit' as BusinessSection, label: t.bAudit, icon: History },
      { id: 'scenarios' as BusinessSection, label: t.bScenarios, icon: Sliders },
    ];
    const intelligenceNav = [
      { id: 'future' as BusinessSection, label: 'Future Simulator', icon: Sliders },
      { id: 'guardian' as BusinessSection, label: 'Ledger Guardian', icon: ShieldCheck },
      { id: 'intelligence' as BusinessSection, label: 'Veylo Intelligence', icon: FileText },
      { id: 'sandbox' as BusinessSection, label: 'Decision Sandbox', icon: Scale },
      { id: 'dna' as BusinessSection, label: 'Financial DNA', icon: PieChart },
    ];
    const groups = [{ title: t.smallShop, items: core }];
    if (profile.level === 'business' || profile.level === 'enterprise') {
      groups.push({ title: t.mediumBusiness, items: medium });
    }
    if (profile.level === 'enterprise') {
      groups.push({ title: t.largeEnterprise, items: ent });
    }
    groups.push({ title: 'Intelligence', items: intelligenceNav });
    return groups;
  }, [profile.level, t]);

  const allNavItems = useMemo(() => navGroups.flatMap((g) => g.items), [navGroups]);

  const levelBadgeLabel =
    profile.level === 'enterprise'
      ? t.largeEnterprise
      : profile.level === 'business'
        ? t.mediumBusiness
        : t.smallShop;

  // Command center items strictly isolated to Business workspace
  const commandItems = useMemo<CommandItem[]>(() => [
    ...allNavItems.map((it) => ({
      id: `nav-${it.id}`,
      group: 'Pages',
      label: it.label,
      onSelect: () => onNavigateSection(it.id),
    })),
    {
      id: 'nav-settings',
      group: 'Settings',
      label: 'Settings & Business Level',
      onSelect: () => onNavigateSection('settings'),
    },
    ...products.slice(0, 12).map((p) => ({
      id: `prod-${p.id}`,
      group: 'Products',
      label: p.name,
      subtitle: `${p.stock} ${p.unit} · ${formatINR(p.sellingPrice)}`,
      keywords: p.sku || '',
      onSelect: () => {
        setProdSearch(p.name);
        onNavigateSection('products');
      },
    })),
    ...customers.slice(0, 12).map((c) => ({
      id: `cust-${c.id}`,
      group: 'Customers (Khata)',
      label: c.name,
      subtitle: `Due ${formatINR(c.outstandingDue)}`,
      keywords: c.phone || '',
      onSelect: () => {
        setSelectedCustomerId(c.id);
        onNavigateSection('khata');
      },
    })),
    ...invoices.slice(0, 10).map((inv) => ({
      id: `inv-${inv.id}`,
      group: 'Invoices',
      label: `${inv.invoiceNumber} · ${inv.customerName}`,
      subtitle: `${formatINR(inv.totalAmount)} · ${inv.status}`,
      onSelect: () => setReceiptInvoice(inv),
    })),
  ], [allNavItems, products, customers, invoices]);

  const guardianFindings = useMemo(
    () =>
      runLedgerGuardianBusiness({
        invoices,
        expenses,
        products,
        supplierBills,
        auditLogs,
        referenceDate: refDate,
      }),
    [invoices, expenses, products, supplierBills, auditLogs, refDate]
  );

  const dnaReport = useMemo(
    () =>
      computeFinancialDnaBusiness({
        invoices,
        expenses,
        products,
        supplierBills,
        guardianCount: guardianFindings.length,
        referenceDate: refDate,
      }),
    [invoices, expenses, products, supplierBills, guardianFindings.length, refDate]
  );

  const investigationCtx = useMemo(
    () =>
      buildBusinessInvestigationContext({
        invoices,
        expenses,
        customers,
        supplierBills,
        products,
        referenceDate: refDate,
      }),
    [invoices, expenses, customers, supplierBills, products, refDate]
  );

  const spatialItems: SpatialNavItem[] = useMemo(() => {
    const core: SpatialNavItem[] = [
      { id: 'dashboard', label: t.bDashboard, description: 'Cash, streams, and priorities', group: t.smallShop, symbol: <RailGlyphs.Horizon /> },
      { id: 'pos', label: t.bPos, description: 'Fast billing and receipts', group: t.smallShop, symbol: <RailGlyphs.Terminal /> },
      { id: 'products', label: t.bProducts, description: 'Catalog, pricing, and stock', group: t.smallShop, symbol: <RailGlyphs.Cube />, badgeCount: lowStockProducts.length },
      { id: 'movements', label: t.bMovements, description: 'Purchases, returns, adjustments', group: t.smallShop, symbol: <RailGlyphs.Flow /> },
      { id: 'khata', label: t.bKhata, description: 'Customer credit and repayments', group: t.smallShop, symbol: <RailGlyphs.People /> },
      { id: 'suppliers', label: t.bSuppliers, description: 'Vendor directory', group: t.smallShop, symbol: <RailGlyphs.Supply /> },
      { id: 'bills', label: t.bBills, description: 'Supplier payables and due dates', group: t.smallShop, symbol: <RailGlyphs.Receipt />, badgeCount: supplierBills.filter((b) => b.status !== 'paid').length },
      { id: 'invoices', label: t.bInvoices, description: 'Issued invoices and receipts', group: t.smallShop, symbol: <RailGlyphs.Ledger /> },
      { id: 'expenses', label: t.bExpenses, description: 'Rent, wages, and operating costs', group: t.smallShop, symbol: <RailGlyphs.Outflow /> },
      { id: 'reports', label: t.bReports, description: 'Revenue, COGS, and CSV exports', group: t.smallShop, symbol: <RailGlyphs.Pulse /> },
    ];
    if (profile.level === 'business' || profile.level === 'enterprise') {
      core.push(
        { id: 'locations', label: t.bLocations, description: 'Multi-branch stores & warehouses', group: t.mediumBusiness, symbol: <RailGlyphs.Nodes /> },
        { id: 'transfers', label: t.bTransfers, description: 'Move stock across branches', group: t.mediumBusiness, symbol: <RailGlyphs.Flow /> },
        { id: 'purchase-orders', label: t.bPurchaseOrders, description: 'Draft and receive POs', group: t.mediumBusiness, symbol: <RailGlyphs.Stack /> },
        { id: 'staff', label: t.bStaff, description: 'Team roles and permissions', group: t.mediumBusiness, symbol: <RailGlyphs.Shield /> },
        { id: 'budgets', label: t.bBudgets, description: 'Branch spending limits', group: t.mediumBusiness, symbol: <RailGlyphs.Bands /> },
        { id: 'reconciliation', label: t.bReconciliation, description: 'Match payouts with invoices', group: t.mediumBusiness, symbol: <RailGlyphs.Scale /> }
      );
    }
    if (profile.level === 'enterprise') {
      core.push(
        { id: 'departments', label: t.bDepartments, description: 'Cost centers and leads', group: t.largeEnterprise, symbol: <RailGlyphs.Stack /> },
        { id: 'approvals', label: t.bApprovals, description: 'Spend approval queue', group: t.largeEnterprise, symbol: <RailGlyphs.Shield />, badgeCount: approvals.filter((a) => a.status === 'pending').length },
        { id: 'consolidated', label: t.bConsolidated, description: 'Consolidated roll-up reports', group: t.largeEnterprise, symbol: <RailGlyphs.Ledger /> },
        { id: 'audit', label: t.bAudit, description: 'Timestamped change history', group: t.largeEnterprise, symbol: <RailGlyphs.Orbit /> },
        { id: 'scenarios', label: t.bScenarios, description: 'What-if margin planner', group: t.largeEnterprise, symbol: <RailGlyphs.Compass /> }
      );
    }
    core.push(
      { id: 'future', label: 'Future Simulator', description: '30/60/90-day cash & dues forecast', group: 'Intelligence', symbol: <RailGlyphs.Forecast /> },
      {
        id: 'guardian',
        label: 'Ledger Guardian',
        description: 'Read-only cost & duplicate monitor',
        group: 'Intelligence',
        symbol: <RailGlyphs.Guardian />,
        badgeCount: guardianFindings.length,
      },
      { id: 'intelligence', label: 'Veylo Intelligence', description: 'Groq commercial investigation desk', group: 'Intelligence', symbol: <RailGlyphs.Investigate /> },
      { id: 'sandbox', label: 'Decision Sandbox', description: 'Isolated expense & EMI simulator', group: 'Intelligence', symbol: <RailGlyphs.Sandbox /> },
      { id: 'dna', label: 'Financial DNA', description: 'Margins, collection & audit habits', group: 'Intelligence', symbol: <RailGlyphs.Dna /> },
      { id: 'settings', label: 'Settings', description: 'Business profile & scale level', group: 'Workspace', symbol: <RailGlyphs.Settings /> }
    );
    return core;
  }, [profile.level, t, lowStockProducts.length, supplierBills, approvals, guardianFindings.length]);

  const tourSteps: TourStep[] = [
    {
      title: 'Spatial commercial rail',
      description: 'Hover or click the left rail to open every tool available for your business scale. Change scale anytime in Settings without losing records.',
      actionLabel: 'Open POS',
      onAction: () => onNavigateSection('pos'),
    },
    {
      title: 'Profit vs available cash',
      description: 'Revenue, estimated profit, and collected cash are shown distinctly so customer credit and unpaid bills never distort your cash view.',
      actionLabel: 'View reports',
      onAction: () => onNavigateSection('reports'),
    },
    {
      title: 'Orli intelligence workspace',
      description: 'Click the geometric Orli symbol in the header or rail to inspect customer dues, low stock, or draft an operating expense.',
      actionLabel: 'Open Orli',
      onAction: () => setOrliOpen(true),
    },
  ];

  // Cart totals
  const cartDetails = cart
    .map((line) => {
      const prod = products.find((p) => p.id === line.productId);
      return prod ? { ...line, prod, lineTotal: prod.sellingPrice * line.quantity } : null;
    })
    .filter((x): x is { productId: string; quantity: number; prod: Product; lineTotal: number } => Boolean(x));
  const cartSubtotal = cartDetails.reduce((s, c) => s + c.lineTotal, 0);
  const cartDiscount = Math.min(cartSubtotal, Math.max(0, Number(posDiscount) || 0));
  const cartTotal = Math.max(0, cartSubtotal - cartDiscount);

  const resetProductForm = () => {
    setEditingProductId(null);
    setPName('');
    setPSku('');
    setPUnit('pcs');
    setPCost('');
    setPPrice('');
    setPStock('');
    setPReorder('5');
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) return;
    const payload = {
      name: pName.trim(),
      sku: pSku.trim(),
      unit: pUnit.trim() || 'pcs',
      costPrice: Math.max(0, Number(pCost) || 0),
      sellingPrice: Math.max(0, Number(pPrice) || 0),
      stock: Math.max(0, Number(pStock) || 0),
      reorderThreshold: Math.max(0, Number(pReorder) || 0),
      locationId: pLoc || locations[0]?.id || 'main',
      department: pDept || departments[0]?.name || 'General',
    };
    await runAction(
      async () => {
        if (editingProductId) {
          await updateProduct(uid, actorName, editingProductId, payload);
        } else {
          await addProduct(uid, actorName, payload);
        }
        resetProductForm();
      },
      editingProductId ? 'Product updated.' : 'Product added to catalog.'
    );
  };

  const handleCompleteSale = async () => {
    const check = validateSaleCart(cart, products);
    if (!check.ok) {
      notify('err', check.error || 'Invalid cart.');
      return;
    }
    if (posMode === 'Credit' && !posCustomerId) {
      notify('err', 'Select a customer for a credit sale.');
      return;
    }
    setBusy(true);
    try {
      const inv = await completeSaleAtomic(uid, actorName, {
        items: cart,
        discount: cartDiscount,
        paymentMode: posMode,
        customerId: posMode === 'Credit' ? posCustomerId : undefined,
        date: posDate,
        locationId: locFilter !== 'all' ? locFilter : locations[0]?.id || 'main',
        department: deptFilter !== 'all' ? deptFilter : departments[0]?.name || 'General',
      });
      await onRefresh();
      setCart([]);
      setPosDiscount('0');
      setReceiptInvoice(inv);
      notify('ok', `Invoice ${inv.invoiceNumber} saved.`);
    } catch (err) {
      notify('err', parseUserError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleOrliConfirmProposal = async (entry: OrliProposedEntry) => {
    const proposalAmount = entry.amount;
    if (!proposalAmount || proposalAmount <= 0) return;
    await runAction(async () => {
      await addOperatingExpense(uid, actorName, {
        category: entry.category || 'Other',
        description: entry.description || 'Logged via Orli',
        amount: proposalAmount,
        date: entry.date || refDate,
        paymentMode: (entry.paymentMode === 'Credit' ? 'Cash' : entry.paymentMode || 'Cash') as PaymentModePersonal,
        locationId: locations[0]?.id || 'main',
        department: departments[0]?.name || 'General',
      });
    }, 'Operating expense saved from Orli.');
  };

  const activeCustomer = customers.find((c) => c.id === selectedCustomerId) || null;
  const activeCustomerHistory = activeCustomer
    ? khataEntries.filter((k) => k.customerId === activeCustomer.id)
    : [];

  const isEnterpriseSection = ENTERPRISE_SECTIONS.includes(section as BusinessEnterpriseViewsSection);
  const printHide = receiptInvoice ? 'print:hidden' : '';

  const renderSection = () => {
    if (isEnterpriseSection) {
      return (
        <BusinessEnterpriseViews
          section={section as BusinessEnterpriseViewsSection}
          busy={busy}
          locations={locations}
          products={products}
          stockTransfers={stockTransfers}
          purchaseOrders={purchaseOrders}
          staff={staff}
          budgets={budgets}
          expenses={expenses}
          invoices={invoices}
          reconciliations={reconciliations}
          departments={departments}
          approvals={approvals}
          auditLogs={auditLogs}
          baseSummary={{
            salesRevenue: summary.salesRevenue,
            operatingExpenses: summary.operatingExpenses,
            availableCash: summary.availableCash,
          }}
          onAddLocation={(l) => runAction(() => addLocation(uid, l), 'Location added.')}
          onTransferStock={(tr) =>
            runAction(() => recordStockTransferAtomic(uid, actorName, tr), 'Stock transfer recorded.')
          }
          onAddPO={(po) => runAction(() => addPurchaseOrder(uid, po), 'Purchase order created.')}
          onReceivePO={(po) =>
            runAction(() => receivePurchaseOrderAtomic(uid, actorName, po), `Received ${po.poNumber}.`)
          }
          onAddStaff={(s) => runAction(() => addStaffMember(uid, s), 'Staff record added.')}
          onAddBudget={(b) => runAction(() => addBusinessBudget(uid, b), 'Budget saved.')}
          onAddReconciliation={(r) =>
            runAction(
              () =>
                addReconciliation(uid, {
                  ...r,
                  status: r.matchedInvoiceId ? 'matched' : 'unmatched',
                }),
              'Payment reference logged.'
            )
          }
          onMatchReconciliation={(recId, invId) =>
            runAction(() => matchReconciliation(uid, recId, invId), 'Invoice matched.')
          }
          onAddDepartment={(d) => runAction(() => addDepartment(uid, d), 'Department added.')}
          onSubmitApproval={(a) =>
            runAction(() => submitApproval(uid, actorName, a), 'Approval request submitted.')
          }
          onDecideApproval={(id, dec, note) =>
            runAction(
              () => decideApprovalAtomic(uid, actorName, id, dec, note),
              `Marked request ${dec}.`
            )
          }
        />
      );
    }

    if (section === 'dashboard') {
      const dateFormatted = new Date().toLocaleDateString(getLanguageMeta(language).locale, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
      return (
        <div className="space-y-12">
          {/* Immersive Welcome & Editorial Available Cash Centerpiece (NO 4-card row!) */}
          <AetherAwaken className="border-b border-[var(--aether-line)] pb-10">
            <div className="grid grid-cols-1 items-end gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <p className="text-xs text-[var(--aether-muted)]">
                  {dateFormatted} · {profile.name} · {levelBadgeLabel}
                </p>
                <h1 className="mt-2 text-2xl font-bold tracking-[-0.025em] text-[var(--aether-ink)] sm:text-3xl">
                  {greeting.headline}
                </h1>
                <div className="mt-6">
                  <p className="text-xs font-medium text-[#046C4E] dark:text-[#18D39E]">
                    Available cash (all time) · {range.toUpperCase()} sales{' '}
                    <span className="font-mono tabular-nums">{formatINR(summary.salesRevenue)}</span>
                  </p>
                  <p
                    className="mt-2 font-mono font-bold tracking-[-0.04em] leading-none tabular-nums text-[var(--aether-ink)]"
                    style={{ fontSize: 'clamp(2.5rem, 5.4vw, 4.5rem)' }}
                  >
                    <AnimatedNumber value={summary.availableCash} />
                  </p>
                  <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs tabular-nums text-[var(--aether-muted)]">
                    <span>
                      Est. profit:{' '}
                      <strong className="text-[#046C4E] dark:text-[#18D39E]">
                        {formatINR(summary.estimatedProfit, true)}
                      </strong>
                      {!summary.hasCompleteCost ? ' (missing cost prices)' : ''}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Dues: <strong className="text-[var(--aether-ink)]">{formatINR(summary.outstandingCustomerDues)}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Payables: <strong className="text-[var(--aether-ink)]">{formatINR(summary.supplierPayables)}</strong>
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-start justify-end gap-4 lg:col-span-5 lg:items-end">
                {(locations.length > 0 || departments.length > 0) && (
                  <div className="flex flex-wrap gap-2">
                    {locations.length > 0 && (
                      <select
                        aria-label="Filter by location"
                        value={locFilter}
                        onChange={(e) => setLocFilter(e.target.value)}
                        className="min-h-[34px] rounded-sm border border-[var(--aether-line)] bg-[var(--aether-surface)] px-3 text-xs text-[var(--aether-ink)]"
                      >
                        <option value="all">All locations</option>
                        {locations.map((l) => (
                          <option key={l.id} value={l.id}>{l.name}</option>
                        ))}
                      </select>
                    )}
                    {departments.length > 0 && (
                      <select
                        aria-label="Filter by department"
                        value={deptFilter}
                        onChange={(e) => setDeptFilter(e.target.value)}
                        className="min-h-[34px] rounded-sm border border-[var(--aether-line)] bg-[var(--aether-surface)] px-3 text-xs text-[var(--aether-ink)]"
                      >
                        <option value="all">All departments</option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.name}>{d.name}</option>
                        ))}
                      </select>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  <MagneticButton
                    type="button"
                    onClick={() => onNavigateSection('pos')}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-sm bg-[#046C4E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#03543D] dark:bg-[#18D39E] dark:text-[#060A12] whitespace-nowrap"
                  >
                    <ShoppingCart className="h-3.5 w-3.5" />
                    Record sale
                  </MagneticButton>
                  <MagneticButton
                    type="button"
                    onClick={() => onNavigateSection('products')}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface)] px-4 py-2 text-xs font-semibold text-[var(--aether-ink)] hover:border-[#18D39E] whitespace-nowrap"
                  >
                    <Package className="h-3.5 w-3.5" />
                    Add product
                  </MagneticButton>
                </div>
                <p className="text-[11px] text-[var(--aether-muted)]">
                  {summary.invoiceCount} issued invoices · {summary.lowStockCount} low stock
                </p>
              </div>
            </div>
          </AetherAwaken>

          {/* Living Commercial Cash Flow Streams + Business Pulse */}
          <AetherAwaken delay={1} className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <AetherFlowStreams
                title={`Commercial cash streams · ${range.toUpperCase()}`}
                inflowLabel="Collected sales & repayments"
                outflowLabel="Operating outflows"
                inflowTotal={summary.salesRevenue}
                outflowTotal={summary.operatingExpenses}
                points={cashFlowSeries.map((pt) => ({
                  label: pt.label,
                  inflow: pt.inflow,
                  outflow: pt.outflow,
                }))}
                accent="business"
                onExploreInflow={() => onNavigateSection('invoices')}
                onExploreOutflow={() => onNavigateSection('expenses')}
              />
            </div>
            <div className="border-t border-[var(--aether-line)] pt-6 lg:col-span-5 lg:border-t-0 lg:border-l lg:pl-10 lg:pt-0">
              <AetherFinancialPulse
                data={pulseData}
                accent="business"
                onSegmentSelect={(target) => {
                  if (target === 'invoices' || target === 'expenses' || target === 'khata') {
                    onNavigateSection(target);
                  }
                }}
                onEmptyAction={() => onNavigateSection('pos')}
                emptyActionLabel="Record first sale"
              />
            </div>
          </AetherAwaken>

          {/* Radial Operating Cost Map + Operational Commitments Timeline */}
          <AetherAwaken delay={2} className="grid grid-cols-1 gap-10 border-t border-[var(--aether-line)] pt-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <AetherRadialMap
                title="Operating cost map"
                subtitle="Select a cost category to inspect expenses"
                items={expenseBreakdown.map((b) => ({ name: b.category, value: b.amount }))}
                accent="business"
                emptyLabel="No operating expenses recorded in this period."
                onSelectCategory={() => onNavigateSection('expenses')}
              />
            </div>
            <div className="lg:col-span-7">
              <AetherCommitmentTimeline
                title="Operational commitments & alerts"
                subtitle="Pending approvals, unpaid supplier bills, and low-stock items"
                items={operationalCommitments}
                emptyMessage="No urgent supplier payables, pending approvals, or low-stock alerts."
                accent="business"
              />
            </div>
          </AetherAwaken>

          {/* Contextual Insights Strip */}
          <section className="border-t border-[var(--aether-line)] pt-10" aria-label="Business insights">
            <div className="mb-5 flex items-baseline justify-between gap-4">
              <p className="text-xs font-medium text-[var(--aether-muted)]">Contextual insights</p>
              <button
                type="button"
                onClick={() => setOrliOpen(true)}
                className="text-xs font-semibold text-[#046C4E] hover:underline dark:text-[#18D39E]"
              >
                Ask Orli
              </button>
            </div>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {insights.map((ins) => (
                <div key={ins.id} className="flex flex-col justify-between border-t border-[var(--aether-line-strong)] pt-4">
                  <div>
                    <p
                      className={`text-[11px] font-medium ${
                        ins.tone === 'warning'
                          ? 'text-[#B45309] dark:text-[#F5A623]'
                          : ins.tone === 'positive'
                            ? 'text-[#046C4E] dark:text-[#18D39E]'
                            : 'text-[var(--aether-muted)]'
                      }`}
                    >
                      {ins.tone === 'warning' ? 'Action needed' : ins.tone === 'positive' ? 'Healthy' : 'Note'}
                    </p>
                    <h3 className="mt-1.5 font-display text-base font-semibold text-[var(--aether-ink)]">
                      {ins.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--aether-muted)]">{ins.reason}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (['products', 'khata', 'bills', 'expenses', 'reports'].includes(ins.target)) {
                        onNavigateSection(ins.target as BusinessSection);
                      }
                    }}
                    className="mt-4 w-fit text-xs font-semibold text-[var(--aether-ink)] underline underline-offset-4 hover:opacity-80"
                  >
                    {ins.actionLabel}
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Recent Invoices Ledger */}
          <section className="border-t border-[var(--aether-line)] pt-10">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="text-base font-semibold tracking-[-0.02em] text-[var(--aether-ink)]">Recent invoices</h2>
              <button type="button" onClick={() => onNavigateSection('invoices')} className="text-xs font-semibold text-[#046C4E] hover:underline dark:text-[#18D39E]">
                View all
              </button>
            </div>
            {invoices.length === 0 ? (
              <p className="text-xs text-[var(--aether-muted)]">No invoices yet. Completed sales appear here automatically.</p>
            ) : (
              <div className="divide-y divide-[var(--aether-line)] border-y border-[var(--aether-line)]">
                {invoices.slice(0, 5).map((inv) => (
                  <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
                    <div>
                      <p className="font-medium text-[var(--aether-ink)]">{inv.invoiceNumber} · {inv.customerName}</p>
                      <p className="text-[var(--aether-muted)]">{formatShortDate(inv.date)} · {inv.paymentMode} · <span className="capitalize">{inv.status}</span></p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-mono font-bold tabular-nums">{formatINR(inv.totalAmount)}</span>
                      <button type="button" onClick={() => setReceiptInvoice(inv)} className="font-semibold text-[#046C4E] underline underline-offset-4 dark:text-[#18D39E]">Receipt</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      );
    }

    if (section === 'pos') {
      const filteredProds = products.filter(
        (p) =>
          p.name.toLowerCase().includes(posSearch.toLowerCase()) ||
          (p.sku || '').toLowerCase().includes(posSearch.toLowerCase())
      );
      return (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="font-display text-2xl font-bold text-[#0B1220] dark:text-[#F4F7FF]">{t.bPos}</h1>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  value={posSearch}
                  onChange={(e) => setPosSearch(e.target.value)}
                  placeholder="Search product or SKU..."
                  className="min-h-[38px] rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-xs text-[#0B1220] dark:border-white/15 dark:bg-[#0B1220]/70 dark:text-[#F4F7FF]"
                />
              </div>
            </div>
            {products.length === 0 ? (
              <EmptyState accent="emerald" icon={Package} title="Add a product before billing" description="Point of Sale reads live stock from your Product Catalog and blocks overselling." actionLabel="Go to Product Catalog" onAction={() => onNavigateSection('products')} />
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {filteredProds.map((p) => {
                  const inCart = cart.find((c) => c.productId === p.id)?.quantity || 0;
                  const outOfStock = p.stock <= 0;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={outOfStock || inCart >= p.stock}
                      onClick={() =>
                        setCart((prev) => {
                          const existing = prev.find((c) => c.productId === p.id);
                          if (existing) {
                            return prev.map((c) => (c.productId === p.id ? { ...c, quantity: Math.min(p.stock, c.quantity + 1) } : c));
                          }
                          return [...prev, { productId: p.id, quantity: 1 }];
                        })
                      }
                      className="aether-plane flex items-center justify-between rounded-sm p-4 text-left transition-colors hover:border-[var(--aether-biz)]/50 disabled:opacity-50"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">{p.name}</p>
                        <p className={`text-xs ${p.stock <= p.reorderThreshold ? 'font-medium text-amber-700 dark:text-[#FFBD66]' : 'text-slate-500 dark:text-[#9BAAC0]'}`}>
                          {p.stock} {p.unit} in stock
                        </p>
                      </div>
                      <span className="font-mono text-sm font-bold text-[#067A5F] dark:text-[#38D9A5]">{formatINR(p.sellingPrice)}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className={`${cardCls} h-fit space-y-4 lg:col-span-5`}>
            <h2 className="font-display text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">Current Bill</h2>
            {cartDetails.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-[#9BAAC0]">Tap products on the left to build a receipt.</p>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-white/10">
                {cartDetails.map((line) => (
                  <div key={line.productId} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{line.prod.name}</p>
                      <p className="text-slate-500 dark:text-[#9BAAC0]">{formatINR(line.prod.sellingPrice)} / {line.prod.unit}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button type="button" aria-label={`Decrease quantity for ${line.prod.name}`} onClick={() => setCart((prev) => prev.map((c) => (c.productId === line.productId ? { ...c, quantity: c.quantity - 1 } : c)).filter((c) => c.quantity > 0))} className="rounded-lg border border-slate-200 p-1 dark:border-white/15">
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center font-mono font-semibold">{line.quantity}</span>
                      <button type="button" aria-label={`Increase quantity for ${line.prod.name}`} onClick={() => setCart((prev) => prev.map((c) => (c.productId === line.productId ? { ...c, quantity: Math.min(line.prod.stock, c.quantity + 1) } : c)))} className="rounded-lg border border-slate-200 p-1 dark:border-white/15">
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="w-16 text-right font-mono font-bold tabular-nums">{formatINR(line.lineTotal)}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <label className="space-y-1">
                <span className="font-medium text-slate-600 dark:text-[#9BAAC0]">Discount ₹</span>
                <input type="number" min="0" value={posDiscount} onChange={(e) => setPosDiscount(e.target.value)} className={inputCls} />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600 dark:text-[#9BAAC0]">Date</span>
                <input type="date" value={posDate} onChange={(e) => setPosDate(e.target.value)} className={inputCls} />
              </label>
            </div>

            <div className="space-y-1 text-xs">
              <span className="font-medium text-slate-600 dark:text-[#9BAAC0]">Payment mode</span>
              <div className="grid grid-cols-4 gap-1.5">
                {(['Cash', 'UPI', 'Bank', 'Credit'] as PaymentModeBusiness[]).map((m) => (
                  <button key={m} type="button" onClick={() => setPosMode(m)} className={`min-h-[36px] rounded-xl border text-xs font-semibold ${posMode === m ? 'border-[#067A5F] bg-[#ecfdf5] text-[#067A5F] dark:border-[#38D9A5] dark:bg-[#38D9A5]/15 dark:text-[#38D9A5]' : 'border-slate-200 text-slate-600 dark:border-white/15 dark:text-[#9BAAC0]'}`}>
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {posMode === 'Credit' && (
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-slate-600 dark:text-[#9BAAC0]">Select customer (khata)</span>
                <select value={posCustomerId} onChange={(e) => setPosCustomerId(e.target.value)} className={inputCls}>
                  <option value="">Choose customer...</option>
                  {customers.map((c) => <option key={c.id} value={c.id}>{c.name} (due {formatINR(c.outstandingDue)})</option>)}
                </select>
                {customers.length === 0 && (
                  <button type="button" onClick={() => onNavigateSection('khata')} className="text-[11px] font-semibold text-[#067A5F] underline dark:text-[#38D9A5]">
                    Add a customer in Khata first
                  </button>
                )}
              </label>
            )}

            <div className="space-y-1 border-t border-slate-200 pt-3 text-xs dark:border-white/10">
              <div className="flex justify-between text-slate-500 dark:text-[#9BAAC0]"><span>Subtotal</span><span className="font-mono tabular-nums">{formatINR(cartSubtotal)}</span></div>
              {cartDiscount > 0 && <div className="flex justify-between text-[#067A5F] dark:text-[#38D9A5]"><span>Discount</span><span className="font-mono tabular-nums">-{formatINR(cartDiscount)}</span></div>}
              <div className="flex justify-between text-base font-bold text-[#0B1220] dark:text-[#F4F7FF]"><span>Total</span><span className="font-mono tabular-nums">{formatINR(cartTotal)}</span></div>
            </div>

            <button type="button" disabled={busy || cartDetails.length === 0} onClick={() => void handleCompleteSale()} className={primaryBtnCls}>
              Complete Sale &amp; Issue Receipt
            </button>
          </div>
        </div>
      );
    }

    if (section === 'products') {
      const list = products.filter(
        (p) => p.name.toLowerCase().includes(prodSearch.toLowerCase()) || (p.sku || '').toLowerCase().includes(prodSearch.toLowerCase())
      );
      return (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="font-display text-2xl font-bold text-[#0B1220] dark:text-[#F4F7FF]">{t.bProducts}</h1>
              <input value={prodSearch} onChange={(e) => setProdSearch(e.target.value)} placeholder="Search products..." className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0B1220] dark:border-white/15 dark:bg-[#0B1220]/70 dark:text-[#F4F7FF]" />
            </div>
            {list.length === 0 ? (
              <EmptyState accent="emerald" icon={Package} title="No products in catalog" description="Add your first item with cost price, selling price, and reorder threshold on the right." />
            ) : (
              <div className="space-y-2.5">
                {list.map((p) => (
                  <div key={p.id} className={`aether-plane flex flex-wrap items-center justify-between gap-3 rounded-sm p-4 ${p.stock <= p.reorderThreshold ? 'border-amber-400/70 dark:border-[#FFBD66]/50' : ''}`}>
                    <div>
                      <p className="text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">
                        {p.name} {p.sku && <span className="font-mono text-[11px] text-slate-400">{p.sku}</span>}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-[#9BAAC0]">
                        Cost {formatINR(p.costPrice)} · Sell {formatINR(p.sellingPrice)} · Stock <span className={p.stock <= p.reorderThreshold ? 'font-semibold text-amber-700 dark:text-[#FFBD66]' : ''}>{p.stock} {p.unit}</span> (min {p.reorderThreshold})
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProductId(p.id); setPName(p.name); setPSku(p.sku || ''); setPUnit(p.unit);
                        setPCost(String(p.costPrice)); setPPrice(String(p.sellingPrice)); setPStock(String(p.stock));
                        setPReorder(String(p.reorderThreshold)); setPLoc(p.locationId); setPDept(p.department);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-[#F4F7FF] dark:hover:bg-white/10"
                    >
                      <Pencil className="h-3 w-3" /> Edit
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={handleSaveProduct} className={`${cardCls} h-fit space-y-3 lg:col-span-5`}>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">{editingProductId ? 'Edit product' : 'Add product'}</h2>
              {editingProductId && <button type="button" onClick={resetProductForm} className="text-xs text-slate-500 underline dark:text-[#9BAAC0]">Cancel</button>}
            </div>
            <input required value={pName} onChange={(e) => setPName(e.target.value)} placeholder="Product name" className={inputCls} />
            <div className="grid grid-cols-2 gap-2">
              <input value={pSku} onChange={(e) => setPSku(e.target.value)} placeholder="SKU (optional)" className={inputCls} />
              <select value={pUnit} onChange={(e) => setPUnit(e.target.value)} className={inputCls}>
                {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min="0" step="0.01" value={pCost} onChange={(e) => setPCost(e.target.value)} placeholder="Cost price ₹" className={inputCls} />
              <input type="number" min="0" step="0.01" required value={pPrice} onChange={(e) => setPPrice(e.target.value)} placeholder="Selling price ₹" className={inputCls} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min="0" required value={pStock} onChange={(e) => setPStock(e.target.value)} placeholder="Opening stock" className={inputCls} />
              <input type="number" min="0" value={pReorder} onChange={(e) => setPReorder(e.target.value)} placeholder="Reorder alert at" className={inputCls} />
            </div>
            <button disabled={busy} type="submit" className={primaryBtnCls}>{editingProductId ? 'Save changes' : 'Add product'}</button>
          </form>
        </div>
      );
    }

    if (section === 'movements') {
      return (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <h1 className="font-display text-2xl font-bold text-[#0B1220] dark:text-[#F4F7FF]">{t.bMovements}</h1>
            {movements.length === 0 ? (
              <EmptyState accent="emerald" icon={ArrowRightLeft} title="No stock movements yet" description="Purchases, sales, returns, and adjustments are logged chronologically." />
            ) : (
              <div className="aether-plane divide-y divide-[var(--aether-hairline)] rounded-sm">
                {movements.map((m) => (
                  <div key={m.id} className="flex items-center justify-between px-4 py-3 text-xs">
                    <div>
                      <p className="font-semibold text-[#0B1220] dark:text-[#F4F7FF]">{m.productName}</p>
                      <p className="text-slate-500 dark:text-[#9BAAC0]">{formatShortDate(m.date)} · {m.type} · {m.reason}</p>
                    </div>
                    <span className={`font-mono font-bold ${m.quantityDelta >= 0 ? 'text-[#067A5F] dark:text-[#38D9A5]' : 'text-red-600 dark:text-[#FFBD66]'}`}>
                      {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const pid = movProdId || products[0]?.id;
              const raw = Number(movQty);
              if (!pid || !raw) return;
              const delta = movType === 'adjustment' ? raw : Math.abs(raw);
              void runAction(async () => {
                await recordInventoryMovementAtomic(uid, actorName, { productId: pid, type: movType, quantityDelta: delta, reason: movReason || movType, date: movDate });
                setMovQty(''); setMovReason('');
              }, 'Stock movement recorded.');
            }}
            className={`${cardCls} h-fit space-y-3 lg:col-span-5`}
          >
            <h2 className="font-display text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">Record stock movement</h2>
            <select value={movProdId || products[0]?.id || ''} onChange={(e) => setMovProdId(e.target.value)} className={inputCls}>
              {products.length === 0 ? <option value="">Add a product first</option> : products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.stock} {p.unit})</option>)}
            </select>
            <select value={movType} onChange={(e) => setMovType(e.target.value as 'purchase' | 'return' | 'adjustment')} className={inputCls}>
              <option value="purchase">Purchase (+)</option>
              <option value="return">Customer return (+)</option>
              <option value="adjustment">Adjustment (+/-)</option>
            </select>
            <input type="number" required value={movQty} onChange={(e) => setMovQty(e.target.value)} placeholder="Quantity (use negative for shrinkage)" className={inputCls} />
            <input value={movReason} onChange={(e) => setMovReason(e.target.value)} placeholder="Reason / reference" className={inputCls} />
            <input type="date" value={movDate} onChange={(e) => setMovDate(e.target.value)} className={inputCls} />
            <button disabled={busy || products.length === 0} type="submit" className={primaryBtnCls}>Save movement</button>
          </form>
        </div>
      );
    }

    if (section === 'khata') {
      return (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <h1 className="font-display text-2xl font-bold text-[#0B1220] dark:text-[#F4F7FF]">{t.bKhata}</h1>
            {customers.length === 0 ? (
              <EmptyState accent="emerald" icon={Users} title="No customer accounts yet" description="Add customers to record credit sales, repayments, and chronological khata statements." />
            ) : (
              <div className="space-y-2.5">
                {customers.map((c) => (
                  <button key={c.id} type="button" onClick={() => setSelectedCustomerId(c.id)} className={`aether-plane flex w-full items-center justify-between rounded-sm p-4 text-left transition-colors ${selectedCustomerId === c.id ? 'border-[var(--aether-biz)] bg-[var(--aether-biz)]/5' : 'hover:border-[var(--aether-biz)]/40'}`}>
                    <div>
                      <p className="text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">{c.name}</p>
                      <p className="text-xs text-slate-500 dark:text-[#9BAAC0]">{c.phone || 'No phone'} {c.area ? `· ${c.area}` : ''}</p>
                    </div>
                    <span className={`font-mono text-sm font-bold tabular-nums ${c.outstandingDue > 0 ? 'text-amber-700 dark:text-[#FFBD66]' : 'text-[#067A5F] dark:text-[#38D9A5]'}`}>{formatINR(c.outstandingDue)}</span>
                  </button>
                ))}
              </div>
            )}

            {activeCustomer && (
              <div className={cardCls}>
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">{activeCustomer.name} — Statement</h2>
                    <p className="text-xs text-slate-500 dark:text-[#9BAAC0]">Outstanding due: {formatINR(activeCustomer.outstandingDue)}</p>
                  </div>
                  <button type="button" onClick={() => setSelectedCustomerId(null)} className="text-xs text-slate-500 underline dark:text-[#9BAAC0]">Close</button>
                </div>
                {activeCustomerHistory.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-[#9BAAC0]">No credit or repayment entries for this customer yet.</p>
                ) : (
                  <div className="divide-y divide-slate-200/70 dark:divide-white/10">
                    {activeCustomerHistory.map((k) => (
                      <div key={k.id} className="flex justify-between py-2 text-xs">
                        <div>
                          <p className="font-medium capitalize">{k.type} · {k.paymentMode}</p>
                          <p className="text-slate-500 dark:text-[#9BAAC0]">{formatShortDate(k.date)} {k.note ? `· ${k.note}` : ''}</p>
                        </div>
                        <span className={`font-mono font-bold tabular-nums ${k.type === 'repayment' ? 'text-[#067A5F] dark:text-[#38D9A5]' : 'text-amber-700 dark:text-[#FFBD66]'}`}>
                          {k.type === 'repayment' ? '-' : '+'}{formatINR(k.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="space-y-4 lg:col-span-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!cName.trim()) return;
                void runAction(async () => {
                  const created = await addCustomer(uid, actorName, { name: cName, phone: cPhone, area: cArea, dueDate: refDate });
                  setSelectedCustomerId(created.id); setCName(''); setCPhone(''); setCArea('');
                }, 'Customer added.');
              }}
              className={`${cardCls} space-y-3`}
            >
              <h2 className="font-display text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">Add customer</h2>
              <input required value={cName} onChange={(e) => setCName(e.target.value)} placeholder="Customer name" className={inputCls} />
              <input value={cPhone} onChange={(e) => setCPhone(e.target.value)} placeholder="Phone number" className={inputCls} />
              <input value={cArea} onChange={(e) => setCArea(e.target.value)} placeholder="Area / address (optional)" className={inputCls} />
              <button disabled={busy} type="submit" className="min-h-[40px] w-full rounded-sm bg-[var(--aether-biz)] text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50 dark:text-[#041714]">Add customer</button>
            </form>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const cid = selectedCustomerId || customers[0]?.id;
                const amt = Number(kAmount);
                if (!cid || amt <= 0) return;
                void runAction(async () => {
                  await recordKhataEntryAtomic(uid, actorName, { customerId: cid, type: kType, amount: amt, paymentMode: kMode, date: kDate, note: kNote });
                  setKAmount(''); setKNote('');
                }, kType === 'repayment' ? 'Repayment recorded (dues reduced).' : 'Credit entry added.');
              }}
              className={`${cardCls} space-y-3`}
            >
              <h2 className="font-display text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">Record repayment / credit</h2>
              <select value={selectedCustomerId || customers[0]?.id || ''} onChange={(e) => setSelectedCustomerId(e.target.value)} className={inputCls}>
                {customers.length === 0 ? <option value="">Add customer first</option> : customers.map((c) => <option key={c.id} value={c.id}>{c.name} (due {formatINR(c.outstandingDue)})</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select value={kType} onChange={(e) => setKType(e.target.value as 'credit' | 'repayment')} className={inputCls}>
                  <option value="repayment">Repayment received</option>
                  <option value="credit">Add credit due</option>
                </select>
                <input type="number" min="1" step="0.01" required value={kAmount} onChange={(e) => setKAmount(e.target.value)} placeholder="Amount ₹" className={inputCls} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select value={kMode} onChange={(e) => setKMode(e.target.value as PaymentModeBusiness)} className={inputCls}>
                  <option value="UPI">UPI</option><option value="Cash">Cash</option><option value="Bank">Bank</option>
                </select>
                <input type="date" value={kDate} onChange={(e) => setKDate(e.target.value)} className={inputCls} />
              </div>
              <input value={kNote} onChange={(e) => setKNote(e.target.value)} placeholder="Note (optional)" className={inputCls} />
              <button disabled={busy || customers.length === 0} type="submit" className={primaryBtnCls}>Save entry</button>
            </form>
          </div>
        </div>
      );
    }

    if (section === 'suppliers') {
      return (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <h1 className="font-display text-2xl font-bold text-[#0B1220] dark:text-[#F4F7FF]">{t.bSuppliers}</h1>
            {suppliers.length === 0 ? (
              <EmptyState accent="emerald" icon={Truck} title="No suppliers added" description="Keep supplier contacts and track payables cleanly in Supplier Bills." />
            ) : (
              <div className="space-y-2.5">
                {suppliers.map((s) => {
                  const billCount = supplierBills.filter((b) => b.supplierId === s.id).length;
                  return (
                    <div key={s.id} className="aether-plane flex items-center justify-between rounded-sm p-4">
                      <div>
                        <p className="text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">{s.name}</p>
                        <p className="text-xs text-slate-500 dark:text-[#9BAAC0]">{s.category} · {s.phone || 'No phone'}</p>
                      </div>
                      <span className="text-xs text-slate-500 dark:text-[#9BAAC0]">{billCount} bills</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); if (!sName.trim()) return; void runAction(async () => { await addSupplier(uid, { name: sName, phone: sPhone, category: sCat, address: sAddr }); setSName(''); setSPhone(''); setSAddr(''); }, 'Supplier saved.'); }} className={`${cardCls} h-fit space-y-3 lg:col-span-5`}>
            <h2 className="font-display text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">Add supplier</h2>
            <input required value={sName} onChange={(e) => setSName(e.target.value)} placeholder="Supplier name" className={inputCls} />
            <input value={sPhone} onChange={(e) => setSPhone(e.target.value)} placeholder="Phone" className={inputCls} />
            <input value={sCat} onChange={(e) => setSCat(e.target.value)} placeholder="Category" className={inputCls} />
            <input value={sAddr} onChange={(e) => setSAddr(e.target.value)} placeholder="Address (optional)" className={inputCls} />
            <button disabled={busy} type="submit" className={primaryBtnCls}>Save supplier</button>
          </form>
        </div>
      );
    }

    if (section === 'bills') {
      return (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#0B1220] dark:text-[#F4F7FF]">{t.bBills}</h1>
              <p className="text-xs text-slate-500 dark:text-[#9BAAC0]">Supplier bill payments reduce cash and payables without double-counting as operating expenses.</p>
            </div>
            {supplierBills.length === 0 ? (
              <EmptyState accent="emerald" icon={Receipt} title="No supplier bills recorded" description="Track unpaid, partial, and paid supplier invoices with due dates." />
            ) : (
              <div className="space-y-3">
                {supplierBills.map((b) => {
                  const remaining = Math.max(0, b.totalAmount - b.paidAmount);
                  return (
                    <div key={b.id} className="aether-plane space-y-2.5 rounded-sm p-4">
                      <div className="flex flex-wrap justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">{b.supplierName} · {b.referenceNo}</p>
                          <p className="text-xs text-slate-500 dark:text-[#9BAAC0]">Due {formatShortDate(b.dueDate)} · <span className="capitalize">{b.status}</span></p>
                        </div>
                        <div className="text-right text-xs">
                          <p className="font-mono font-bold tabular-nums">{formatINR(remaining)} due</p>
                          <p className="text-slate-500 dark:text-[#9BAAC0]">Paid {formatINR(b.paidAmount)} / {formatINR(b.totalAmount)}</p>
                        </div>
                      </div>
                      {remaining > 0 && (
                        <div className="flex gap-2">
                          <input type="number" min="1" max={remaining} step="0.01" value={payBillAmount[b.id] ?? ''} onChange={(e) => setPayBillAmount((s) => ({ ...s, [b.id]: e.target.value }))} placeholder={`Amount (max ₹${remaining})`} className="min-h-[36px] flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-white/15 dark:bg-[#0B1220]/70 dark:text-[#F4F7FF]" />
                          <button type="button" disabled={busy} onClick={() => { const amt = Number(payBillAmount[b.id]) || remaining; void runAction(async () => { await paySupplierBillAtomic(uid, actorName, b.id, amt); setPayBillAmount((s) => ({ ...s, [b.id]: '' })); }, 'Supplier payment recorded.'); }} className="min-h-[36px] rounded-sm bg-[var(--aether-biz)] px-3.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 dark:text-[#041714]">
                            Record payment
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const amt = Number(bTotal);
              if (amt <= 0) return;
              const sup = suppliers.find((x) => x.id === bSupplierId);
              void runAction(async () => {
                await addSupplierBill(uid, actorName, { supplierId: sup?.id || 'manual', supplierName: sup?.name || 'Supplier', referenceNo: bRefNo || `BILL-${Date.now().toString().slice(-4)}`, category: bCat, totalAmount: amt, dueDate: bDue, locationId: locations[0]?.id || 'main', department: departments[0]?.name || 'General' });
                setBRefNo(''); setBTotal('');
              }, 'Supplier bill added.');
            }}
            className={`${cardCls} h-fit space-y-3 lg:col-span-5`}
          >
            <h2 className="font-display text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">Add supplier bill</h2>
            <select value={bSupplierId} onChange={(e) => setBSupplierId(e.target.value)} className={inputCls}>
              <option value="">Select supplier (or manual)</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <input value={bRefNo} onChange={(e) => setBRefNo(e.target.value)} placeholder="Bill reference no." className={inputCls} />
            <input type="number" min="1" step="0.01" required value={bTotal} onChange={(e) => setBTotal(e.target.value)} placeholder="Total bill amount ₹" className={inputCls} />
            <input type="date" value={bDue} onChange={(e) => setBDue(e.target.value)} className={inputCls} />
            <button disabled={busy} type="submit" className={primaryBtnCls}>Save supplier bill</button>
          </form>
        </div>
      );
    }

    if (section === 'invoices') {
      const filtered = invoices.filter((i) => {
        const matchQ = i.invoiceNumber.toLowerCase().includes(invSearch.toLowerCase()) || i.customerName.toLowerCase().includes(invSearch.toLowerCase());
        const matchS = invStatusFilter === 'all' || i.status === invStatusFilter;
        return matchQ && matchS;
      });
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="font-display text-2xl font-bold text-[#0B1220] dark:text-[#F4F7FF]">{t.bInvoices}</h1>
            <div className="flex flex-wrap gap-2">
              <input value={invSearch} onChange={(e) => setInvSearch(e.target.value)} placeholder="Search invoice or customer..." className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-white/15 dark:bg-[#0B1220]/70 dark:text-[#F4F7FF]" />
              <select value={invStatusFilter} onChange={(e) => setInvStatusFilter(e.target.value as 'all' | Invoice['status'])} className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-white/15 dark:bg-[#0B1220]/70 dark:text-[#F4F7FF]">
                <option value="all">All statuses</option><option value="draft">Draft</option><option value="issued">Issued</option><option value="partial">Partial</option><option value="paid">Paid</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  const csv = buildSafeCsv(['Invoice', 'Date', 'Customer', 'Mode', 'Total', 'Paid', 'Status'], filtered.map((i) => [i.invoiceNumber, i.date, i.customerName, i.paymentMode, i.totalAmount, i.paidAmount, i.status]));
                  downloadCsvFile(`velyo-business-invoices-${refDate}.csv`, csv);
                }}
                className="aether-plane inline-flex min-h-[38px] items-center gap-1.5 rounded-sm px-3 text-xs font-semibold hover:border-[var(--aether-biz)]/50"
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </button>
            </div>
          </div>
          {filtered.length === 0 ? (
            <EmptyState accent="emerald" icon={FileText} title="No invoices found" description="Complete a sale in Point of Sale to issue printable invoices and receipts." actionLabel="Open Point of Sale" onAction={() => onNavigateSection('pos')} />
          ) : (
            <div className="aether-plane overflow-x-auto rounded-sm">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-b border-slate-200/80 bg-slate-50/70 text-slate-500 dark:border-white/10 dark:bg-[#0B1220]/40 dark:text-[#9BAAC0]">
                  <tr><th className="px-4 py-3">Invoice</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Mode</th><th className="px-4 py-3 text-right">Total</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Receipt</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-white/10">
                  {filtered.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-white/5">
                      <td className="px-4 py-3 font-mono font-semibold">{inv.invoiceNumber}</td>
                      <td className="px-4 py-3 text-slate-500 dark:text-[#9BAAC0]">{formatShortDate(inv.date)}</td>
                      <td className="px-4 py-3">{inv.customerName}</td>
                      <td className="px-4 py-3">{inv.paymentMode}</td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">{formatINR(inv.totalAmount)}</td>
                      <td className="px-4 py-3">
                        <select aria-label={`Status for ${inv.invoiceNumber}`} value={inv.status} onChange={(e) => void runAction(() => updateInvoiceStatus(uid, actorName, inv, e.target.value as Invoice['status']), 'Invoice status updated.')} className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs capitalize dark:border-white/15 dark:bg-[#0B1220]/70 dark:text-[#F4F7FF]">
                          <option value="draft">draft</option><option value="issued">issued</option><option value="partial">partial</option><option value="paid">paid</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button type="button" onClick={() => setReceiptInvoice(inv)} className="font-semibold text-[#067A5F] hover:underline dark:text-[#38D9A5]">View / Print</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      );
    }

    if (section === 'expenses') {
      return (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <h1 className="font-display text-2xl font-bold text-[#0B1220] dark:text-[#F4F7FF]">{t.bExpenses}</h1>
            {expenses.length === 0 ? (
              <EmptyState accent="emerald" icon={Scale} title="No operating expenses yet" description="Record rent, transport, utilities, wages, and maintenance costs here." />
            ) : (
              <div className="aether-plane divide-y divide-[var(--aether-hairline)] rounded-sm">
                {expenses.map((ex) => (
                  <div key={ex.id} className="flex items-center justify-between gap-2 px-4 py-3 text-xs">
                    <div>
                      <p className="font-semibold text-[#0B1220] dark:text-[#F4F7FF]">{ex.category} · {ex.description || 'Expense'}</p>
                      <p className="text-slate-500 dark:text-[#9BAAC0]">{formatShortDate(ex.date)} · {ex.paymentMode}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold tabular-nums">{formatINR(ex.amount)}</span>
                      <button type="button" aria-label={`Delete ${ex.description || ex.category}`} onClick={() => setDeleteExpenseTarget(ex)} className="text-slate-400 hover:text-red-600 dark:hover:text-red-300">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const amt = Number(eAmount);
              if (amt <= 0) return;
              void runAction(async () => {
                await addOperatingExpense(uid, actorName, { category: eCat, description: eDesc.trim() || eCat, amount: amt, date: eDate, paymentMode: eMode, locationId: locations[0]?.id || 'main', department: departments[0]?.name || 'General' });
                setEDesc(''); setEAmount('');
              }, 'Operating expense recorded.');
            }}
            className={`${cardCls} h-fit space-y-3 lg:col-span-5`}
          >
            <h2 className="font-display text-sm font-semibold text-[#0B1220] dark:text-[#F4F7FF]">Record operating expense</h2>
            <select value={eCat} onChange={(e) => setECat(e.target.value)} className={inputCls}>
              {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input value={eDesc} onChange={(e) => setEDesc(e.target.value)} placeholder="Description" className={inputCls} />
            <input type="number" min="1" step="0.01" required value={eAmount} onChange={(e) => setEAmount(e.target.value)} placeholder="Amount ₹" className={inputCls} />
            <div className="grid grid-cols-2 gap-2">
              <select value={eMode} onChange={(e) => setEMode(e.target.value as PaymentModePersonal)} className={inputCls}>
                <option value="Cash">Cash</option><option value="UPI">UPI</option><option value="Bank">Bank</option><option value="Card">Card</option>
              </select>
              <input type="date" value={eDate} onChange={(e) => setEDate(e.target.value)} className={inputCls} />
            </div>
            <button disabled={busy} type="submit" className={primaryBtnCls}>Save expense</button>
          </form>
        </div>
      );
    }

    if (section === 'reports') {
      const rangedInv = filterByDateRange(invoices.filter((i) => i.status !== 'draft'), range, refDate).filter((i) =>
        reportProductFilter === 'all' ? true : i.lineItems.some((l) => l.productId === reportProductFilter)
      );
      const exportCsv = () => {
        const csv = buildSafeCsv(['Invoice', 'Date', 'Revenue', 'COGS', 'Cost Complete', 'Payment Mode'], rangedInv.map((i) => [i.invoiceNumber, i.date, i.totalAmount, i.cogsTotal, i.hasCompleteCost ? 'Yes' : 'No', i.paymentMode]));
        downloadCsvFile(`velyo-business-report-${range}-${refDate}.csv`, csv);
      };
      return (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#0B1220] dark:text-[#F4F7FF]">{t.bReports}</h1>
              <p className="text-xs text-slate-500 dark:text-[#9BAAC0]">Profit = Revenue − COGS − Operating Expenses (separate from available cash).</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <select value={reportProductFilter} onChange={(e) => setReportProductFilter(e.target.value)} className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-white/15 dark:bg-[#0B1220]/70 dark:text-[#F4F7FF]">
                <option value="all">All products</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <button type="button" onClick={exportCsv} className="inline-flex min-h-[38px] items-center gap-1.5 rounded-sm bg-[var(--aether-biz)] px-4 text-xs font-semibold text-white transition-opacity hover:opacity-90 dark:text-[#041714]">
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className={cardCls}><p className="text-xs text-slate-500 dark:text-[#9BAAC0]">Sales revenue</p><p className="mt-1 font-mono text-2xl font-bold tabular-nums">{formatINR(summary.salesRevenue)}</p></div>
            <div className={cardCls}><p className="text-xs text-slate-500 dark:text-[#9BAAC0]">Cost of goods sold (COGS)</p><p className="mt-1 font-mono text-2xl font-bold tabular-nums">{formatINR(summary.cogsTotal)}</p></div>
            <div className={cardCls}><p className="text-xs text-slate-500 dark:text-[#9BAAC0]">Operating expenses</p><p className="mt-1 font-mono text-2xl font-bold tabular-nums">{formatINR(summary.operatingExpenses)}</p></div>
            <div className="rounded-sm border border-[var(--aether-biz)]/35 bg-[var(--aether-biz)]/10 p-5">
              <p className="text-xs font-semibold text-[#067A5F] dark:text-[#38D9A5]">Estimated profit</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#067A5F] dark:text-[#38D9A5]">{formatINR(summary.estimatedProfit, true)}</p>
              {!summary.hasCompleteCost && <p className="mt-1 text-[11px] text-amber-800 dark:text-[#FFBD66]">Incomplete: missing item cost price</p>}
            </div>
          </div>
        </div>
      );
    }

    if (section === 'future') {
      return (
        <FutureSimulatorView
          workspace="business"
          customerDuesAvailable={summary.outstandingCustomerDues}
          computeProjection={(horizon, inputs) =>
            computeBusinessFutureProjection({
              invoices,
              expenses,
              khataEntries,
              customers,
              supplierBills,
              inputs,
              horizon,
              referenceDate: refDate,
            })
          }
          primaryActionLabel="Open POS Sale"
          onPrimaryAction={() => onNavigateSection('pos')}
        />
      );
    }

    if (section === 'guardian') {
      return (
        <LedgerGuardianView
          workspace="business"
          findings={guardianFindings}
          onNavigate={(target) => {
            const valid: BusinessSection[] = ['dashboard', 'pos', 'products', 'movements', 'khata', 'suppliers', 'bills', 'invoices', 'expenses', 'reports', 'audit'];
            onNavigateSection(valid.includes(target as BusinessSection) ? (target as BusinessSection) : 'expenses');
          }}
        />
      );
    }

    if (section === 'intelligence') {
      return (
        <VeyloIntelligenceView
          workspace="business"
          language={language}
          contextSummary={investigationCtx}
          runLocalFallback={(q) => runLocalBusinessInvestigation(q, investigationCtx)}
          suggestedPrompts={[
            'How did sales revenue and operating costs change vs the previous 30 days?',
            'How much cash is currently tied up in Khata customer dues?',
            'Summarize supplier payables and low stock risks.',
          ]}
        />
      );
    }

    if (section === 'sandbox') {
      return (
        <DecisionSandboxView
          workspace="business"
          startingCash={summary.availableCash}
          monthlyInflow={summary.salesRevenue}
          monthlyOutflow={summary.operatingExpenses}
          defaultCategories={EXPENSE_CATEGORIES}
          onCommitRealTransaction={async (payload) => {
            await runAction(async () => {
              await addOperatingExpense(uid, actorName, {
                category: payload.category,
                description: `${payload.label} (from Decision Sandbox)`,
                amount: payload.amount,
                date: payload.date,
                paymentMode: 'Cash',
                locationId: locations[0]?.id || 'main',
                department: departments[0]?.name || 'General',
              });
            }, 'Operating expense recorded in your Business ledger.');
          }}
        />
      );
    }

    if (section === 'dna') {
      return (
        <FinancialDnaView
          workspace="business"
          report={dnaReport}
          primaryActionLabel="Open POS Sale"
          onPrimaryAction={() => onNavigateSection('pos')}
        />
      );
    }

    // Settings & Business Level change without losing records
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!setName.trim()) return;
          void runAction(
            () => saveBusinessProfile(uid, { name: setName.trim(), category: setCategory, level: setLevel, currency: profile.currency || 'INR', language, phone: setPhone.trim(), gstin: setGstin.trim().toUpperCase(), address: setAddress.trim() }, false),
            'Business settings saved. All existing records preserved.'
          );
        }}
        className={`${cardCls} max-w-xl space-y-4`}
      >
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1220] dark:text-[#F4F7FF]">Business Settings &amp; Level</h1>
          <p className="text-xs text-slate-500 dark:text-[#9BAAC0]">Changing your business level unlocks or simplifies navigation without deleting any saved records.</p>
        </div>
        <label className="block space-y-1 text-xs">
          <span className="font-medium text-slate-700 dark:text-[#9BAAC0]">Business name</span>
          <input required value={setName} onChange={(e) => setSetName(e.target.value)} className={inputCls} />
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-700 dark:text-[#9BAAC0]">Category</span>
            <select value={setCategory} onChange={(e) => setSetCategory(e.target.value as BusinessCategory)} className={inputCls}>
              {(['Kirana', 'Clothing', 'Services', 'Wholesale', 'Restaurant', 'Other'] as BusinessCategory[]).map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-700 dark:text-[#9BAAC0]">Business level</span>
            <select value={setLevel} onChange={(e) => setSetLevel(e.target.value as BusinessLevel)} className={inputCls}>
              <option value="shop">{t.smallShop}</option>
              <option value="business">{t.mediumBusiness}</option>
              <option value="enterprise">{t.largeEnterprise}</option>
            </select>
          </label>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-700 dark:text-[#9BAAC0]">Contact phone</span>
            <input value={setPhone} onChange={(e) => setSetPhone(e.target.value)} className={inputCls} />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-700 dark:text-[#9BAAC0]">GSTIN (optional)</span>
            <input value={setGstin} onChange={(e) => setSetGstin(e.target.value)} className={`${inputCls} uppercase`} />
          </label>
        </div>
        <label className="block space-y-1 text-xs">
          <span className="font-medium text-slate-700 dark:text-[#9BAAC0]">Billing address</span>
          <textarea rows={2} value={setAddress} onChange={(e) => setSetAddress(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#0B1220] dark:border-white/15 dark:bg-[#0B1220]/70 dark:text-[#F4F7FF]" />
        </label>
        <button disabled={busy} type="submit" className="min-h-[42px] rounded-sm bg-[var(--aether-biz)] px-5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50 dark:text-[#041714]">
          Save business settings
        </button>
      </form>
    );
  };

  return (
    <div className="relative min-h-screen bg-[var(--aether-bg)] text-[var(--aether-ink)]">
      {/* Lightweight atmospheric emerald-teal lighting wash */}
      <div className="pointer-events-none fixed inset-0 aether-atmosphere-business opacity-75 print:hidden" aria-hidden="true" />

      {/* Reinvented Slim Spatial Navigation Rail */}
      <div className={printHide}>
        <AetherSpatialRail
          workspace="business"
          workspaceName={profile.name}
          workspaceMeta={`${levelBadgeLabel} · ${profile.currency}`}
          activeId={section}
          items={spatialItems}
          mobilePrimaryIds={['dashboard', 'pos', 'products', 'khata']}
          theme={theme}
          language={language}
          onSelect={(id) => onNavigateSection(id as BusinessSection)}
          onGoDashboard={() => onNavigateSection('dashboard')}
          onOpenOrli={() => setOrliOpen(true)}
          onOpenTour={() => setTourOpen(true)}
          onToggleTheme={onToggleTheme}
          onChangeLanguage={onChangeLanguage}
          onBackToEntry={onBackToEntry}
          onLogout={() => void onLogout()}
        />
      </div>

      {/* Main Spatial Viewport */}
      <div className={`relative z-10 flex min-h-screen flex-col lg:ps-[64px] ${printHide}`}>
        <header className="sticky top-0 z-30 flex h-[60px] items-center justify-between gap-4 border-b border-[var(--aether-line)] bg-[var(--aether-bg)]/90 px-4 backdrop-blur-sm md:px-8 lg:px-10">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigateSection('dashboard')}
              className="truncate font-display text-sm font-semibold tracking-tight text-[var(--aether-ink)] whitespace-nowrap"
            >
              {profile.name}
            </button>
            <span className="hidden text-[var(--aether-line-strong)] sm:inline" aria-hidden="true">/</span>
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="hidden sm:inline-flex min-h-[34px] items-center gap-2 rounded-sm border border-[var(--aether-line)] bg-[var(--aether-surface)] px-3 text-xs text-[var(--aether-muted)] transition-colors hover:border-[var(--aether-line-strong)] hover:text-[var(--aether-ink)] whitespace-nowrap"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Search Business</span>
              <kbd className="font-mono text-[10px] opacity-70">⌘K</kbd>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden xl:flex items-center border border-[var(--aether-line)] bg-[var(--aether-surface)]">
              {(['7d', '30d', '90d', 'all'] as DateRangeKey[]).map((rk) => (
                <button
                  key={rk}
                  type="button"
                  onClick={() => setRange(rk)}
                  className={`min-h-[32px] px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    range === rk
                      ? 'bg-[#046C4E] text-white dark:bg-[#18D39E] dark:text-[#060A12]'
                      : 'text-[var(--aether-muted)] hover:text-[var(--aether-ink)]'
                  }`}
                >
                  {rk === '7d' ? t.dateRange7d : rk === '30d' ? t.dateRange30d : rk === '90d' ? t.dateRange90d : t.dateRangeAll}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-sm border border-[var(--aether-line)] bg-[var(--aether-surface)] text-[var(--aether-ink)] hover:border-[var(--aether-line-strong)]"
            >
              {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
            <div className="hidden sm:block">
              <LanguageSelector value={language} onChange={onChangeLanguage} compact />
            </div>
            <button
              type="button"
              onClick={() => setOrliOpen(true)}
              aria-label="Open Orli intelligence"
              className="aether-press inline-flex min-h-[34px] items-center gap-2 rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface)] pl-1.5 pr-3 text-xs font-medium text-[var(--aether-ink)] hover:border-[#18D39E] whitespace-nowrap"
            >
              <AetherOrliSymbol accent="business" size={24} active={orliOpen} />
              <span>Orli</span>
            </button>
          </div>
        </header>

        <main className="aether-route-in mx-auto w-full max-w-[1380px] flex-1 px-4 py-7 pb-24 md:px-8 lg:px-12 lg:pb-14">
          {toast && (
            <div
              role="status"
              className={`mb-5 flex items-center gap-2 rounded-sm border px-4 py-2.5 text-xs font-medium ${
                toast.kind === 'ok'
                  ? 'border-[#18D39E]/40 bg-[#18D39E]/10 text-[#046C4E] dark:text-[#18D39E]'
                  : 'border-red-500/35 bg-red-500/10 text-red-700 dark:text-red-300'
              }`}
            >
              {toast.kind === 'ok' && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
              <span>{toast.msg}</span>
            </div>
          )}

          {/* Mobile / Tablet Date Range */}
          <div className="mb-6 flex items-center gap-1 overflow-x-auto xl:hidden">
            {(['7d', '30d', '90d', 'all'] as DateRangeKey[]).map((rk) => (
              <button
                key={rk}
                type="button"
                onClick={() => setRange(rk)}
                className={`min-h-[32px] rounded-sm px-3 text-xs font-medium whitespace-nowrap ${
                  range === rk
                    ? 'bg-[#046C4E] text-white dark:bg-[#18D39E] dark:text-[#060A12]'
                    : 'border border-[var(--aether-line)] bg-[var(--aether-surface)] text-[var(--aether-muted)]'
                }`}
              >
                {rk === '7d' ? t.dateRange7d : rk === '30d' ? t.dateRange30d : rk === '90d' ? t.dateRange90d : t.dateRangeAll}
              </button>
            ))}
          </div>

          {renderSection()}

          {/* Subtle Architectural Workspace Footer */}
          <footer className="mt-14 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--aether-line)] pt-5 text-xs text-[var(--aether-muted)]">
            <span>{profile.name} · {levelBadgeLabel} · Isolated from Personal · {profile.currency}</span>
            <button type="button" onClick={() => setDeleteConfirmOpen(true)} className="font-medium text-[var(--aether-danger)] hover:underline">
              {t.deleteWorkspace}
            </button>
          </footer>
        </main>
      </div>

      {/* Command Center */}
      <CommandCenter
        open={commandOpen}
        workspaceLabel={profile.name}
        accent="business"
        items={commandItems}
        onClose={() => setCommandOpen(false)}
        onAskOrli={(q) => {
          setOrliPreset(q);
          setOrliOpen(true);
        }}
      />

      {/* Guided Walkthrough */}
      <GuidedTourModal
        open={tourOpen}
        workspaceLabel={profile.name}
        accent="business"
        steps={tourSteps}
        onClose={() => setTourOpen(false)}
      />

      <BusinessReceipt invoice={receiptInvoice} profile={profile} onClose={() => setReceiptInvoice(null)} />

      <OrliDrawer
        open={orliOpen}
        workspace="business"
        workspaceLabel={`${profile.name} (${t.business})`}
        language={language}
        messages={orliMessages}
        suggestions={['Which customers owe money?', 'Which products are low on stock?', 'Summarize my sales and profit vs cash']}
        contextSummary={orliContext}
        presetQuestion={orliPreset}
        onConsumePreset={() => setOrliPreset(null)}
        onClose={() => setOrliOpen(false)}
        onPersistMessage={async (role, text, source) => {
          await saveBusinessOrliMessage(uid, { role, text, source });
          void onRefresh().catch(() => {});
        }}
        onLocalFallback={(q) => answerBusinessOrliLocal(q, orliContext, language)}
        onConfirmProposal={handleOrliConfirmProposal}
      />

      <ConfirmModal
        open={Boolean(deleteExpenseTarget)}
        title="Delete operating expense?"
        body={`Remove "${deleteExpenseTarget?.description || deleteExpenseTarget?.category || ''}" (${formatINR(deleteExpenseTarget?.amount || 0)}) from your Business ledger?`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleteExpenseTarget(null)}
        onConfirm={() => {
          const target = deleteExpenseTarget;
          setDeleteExpenseTarget(null);
          if (!target) return;
          void runAction(() => deleteOperatingExpense(uid, target.id), 'Operating expense deleted.');
        }}
      />

      <ConfirmModal
        open={deleteConfirmOpen}
        title="Delete Business workspace?"
        body="This permanently deletes your Business profile and all products, customers, invoices, supplier bills, expenses, and audit logs for this account. Your Personal workspace (if any) is untouched."
        confirmLabel="Delete Business workspace"
        destructive
        onCancel={() => setDeleteConfirmOpen(false)}
        onConfirm={() => {
          setDeleteConfirmOpen(false);
          void onDeleteWorkspace();
        }}
      />
    </div>
  );
};
