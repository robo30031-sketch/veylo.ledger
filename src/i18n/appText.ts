import { Language } from '../types/models';

export interface AppText {
  tagline: string;
  backToEntry: string;
  logOut: string;
  personal: string;
  business: string;
  personalDesc: string;
  businessDesc: string;
  enterPersonal: string;
  enterBusiness: string;
  chooseLevelTitle: string;
  chooseLevelSubtitle: string;
  smallShop: string;
  smallShopDesc: string;
  mediumBusiness: string;
  mediumBusinessDesc: string;
  largeEnterprise: string;
  largeEnterpriseDesc: string;
  signInTitle: string;
  signUp: string;
  logIn: string;
  continueWithGoogle: string;
  orDivider: string;
  resetPassword: string;
  askOrli: string;
  simpleMode: string;
  fullDashboard: string;
  moneyReceived: string;
  moneySpent: string;
  deleteWorkspace: string;
  emptyLedgerNote: string;
  dateRange7d: string;
  dateRange30d: string;
  dateRange90d: string;
  dateRangeAll: string;
  // Personal nav
  pDashboard: string;
  pTransactions: string;
  pBudgets: string;
  pGoals: string;
  pBills: string;
  pRecurring: string;
  pReports: string;
  pPlanner: string;
  // Business nav
  bDashboard: string;
  bPos: string;
  bProducts: string;
  bMovements: string;
  bKhata: string;
  bSuppliers: string;
  bBills: string;
  bInvoices: string;
  bExpenses: string;
  bReports: string;
  bLocations: string;
  bTransfers: string;
  bPurchaseOrders: string;
  bStaff: string;
  bBudgets: string;
  bReconciliation: string;
  bDepartments: string;
  bApprovals: string;
  bConsolidated: string;
  bAudit: string;
  bScenarios: string;
}

const en: AppText = {
  tagline: 'One ledger. Every scale.',
  backToEntry: 'Back to entry page',
  logOut: 'Log out',
  personal: 'Personal',
  business: 'Business',
  personalDesc: 'Manage income, spending, budgets, bills and savings.',
  businessDesc: 'Manage sales, stock, customers, suppliers and business finances.',
  enterPersonal: 'Open Personal',
  enterBusiness: 'Choose business level',
  chooseLevelTitle: 'Select your business level',
  chooseLevelSubtitle: 'You can adjust your level anytime in Settings without losing records.',
  smallShop: 'Small shop',
  smallShopDesc: 'Kirana stores, vendors and single-location shops.',
  mediumBusiness: 'Medium business',
  mediumBusinessDesc: 'Growing businesses with staff, suppliers and multiple locations.',
  largeEnterprise: 'Large enterprise',
  largeEnterpriseDesc: 'Organizations with departments, branches and approval workflows.',
  signInTitle: 'Sign in securely',
  signUp: 'Sign up',
  logIn: 'Log in',
  continueWithGoogle: 'Continue with Google',
  orDivider: 'or use email',
  resetPassword: 'Reset password',
  askOrli: 'Ask Orli',
  simpleMode: 'Simple Mode',
  fullDashboard: 'Full Dashboard',
  moneyReceived: 'Money received',
  moneySpent: 'Money spent',
  deleteWorkspace: 'Delete workspace',
  emptyLedgerNote: 'Fresh workspace · Starts at ₹0 with zero preloaded data',
  dateRange7d: '7D',
  dateRange30d: '30D',
  dateRange90d: '90D',
  dateRangeAll: 'All',
  pDashboard: 'Dashboard',
  pTransactions: 'Transactions',
  pBudgets: 'Budgets',
  pGoals: 'Savings Goals',
  pBills: 'Bills Calendar',
  pRecurring: 'Recurring',
  pReports: 'Monthly Reports',
  pPlanner: 'Cash-Flow Planner',
  bDashboard: 'Dashboard',
  bPos: 'Point of Sale',
  bProducts: 'Product Catalog',
  bMovements: 'Stock Movements',
  bKhata: 'Customer Khata',
  bSuppliers: 'Suppliers',
  bBills: 'Supplier Bills',
  bInvoices: 'Invoices & Receipts',
  bExpenses: 'Operating Expenses',
  bReports: 'Sales & Profit Reports',
  bLocations: 'Locations',
  bTransfers: 'Stock Transfers',
  bPurchaseOrders: 'Purchase Orders',
  bStaff: 'Staff & Roles',
  bBudgets: 'Business Budgets',
  bReconciliation: 'Reconciliation',
  bDepartments: 'Departments',
  bApprovals: 'Approvals',
  bConsolidated: 'Consolidated',
  bAudit: 'Audit History',
  bScenarios: 'Scenario Planner',
};

const kn: AppText = {
  tagline: 'ಒಂದು ಲೆಡ್ಜರ್. ಪ್ರತಿಯೊಂದು ಮಟ್ಟಕ್ಕೂ.',
  backToEntry: 'ಮುಖ್ಯ ಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ',
  logOut: 'ಲಾಗ್ ಔಟ್',
  personal: 'ವೈಯಕ್ತಿಕ',
  business: 'ವ್ಯವಹಾರ',
  personalDesc: 'ಆದಾಯ, ವೆಚ್ಚ, ಬಜೆಟ್, ಬಿಲ್‌ಗಳು ಮತ್ತು ಉಳಿತಾಯವನ್ನು ನಿರ್ವಹಿಸಿ.',
  businessDesc: 'ಮಾರಾಟ, ದಾಸ್ತಾನು, ಗ್ರಾಹಕರು, ಪೂರೈಕೆದಾರರು ಮತ್ತು ಹಣಕಾಸು ನಿರ್ವಹಿಸಿ.',
  enterPersonal: 'ವೈಯಕ್ತಿಕ ತೆರೆಯಿರಿ',
  enterBusiness: 'ವ್ಯವಹಾರ ಮಟ್ಟ ಆಯ್ಕೆಮಾಡಿ',
  chooseLevelTitle: 'ನಿಮ್ಮ ವ್ಯವಹಾರದ ಮಟ್ಟವನ್ನು ಆಯ್ಕೆಮಾಡಿ',
  chooseLevelSubtitle: 'ದಾಖಲೆಗಳನ್ನು ಕಳೆದುಕೊಳ್ಳದೆ ನಂತರ ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ ಬದಲಾಯಿಸಬಹುದು.',
  smallShop: 'ಸಣ್ಣ ಅಂಗಡಿ',
  smallShopDesc: 'ಕಿರಾಣಿ ಅಂಗಡಿಗಳು, ವ್ಯಾಪಾರಿಗಳು ಮತ್ತು ಒಂದೇ ಸ್ಥಳದ ಅಂಗಡಿಗಳು.',
  mediumBusiness: 'ಮಧ್ಯಮ ವ್ಯವಹಾರ',
  mediumBusinessDesc: 'ಸಿಬ್ಬಂದಿ, ಪೂರೈಕೆದಾರರು ಮತ್ತು ಬಹು ಸ್ಥಳಗಳಿರುವ ಬೆಳೆಯುತ್ತಿರುವ ವ್ಯವಹಾರಗಳು.',
  largeEnterprise: 'ದೊಡ್ಡ ಸಂಸ್ಥೆ',
  largeEnterpriseDesc: 'ವಿಭಾಗಗಳು, ಶಾಖೆಗಳು ಮತ್ತು ಅನುಮೋದನೆ ಪ್ರಕ್ರಿಯೆಗಳಿರುವ ಸಂಸ್ಥೆಗಳು.',
  signInTitle: 'ಸುರಕ್ಷಿತವಾಗಿ ಸೈನ್ ಇನ್ ಮಾಡಿ',
  signUp: 'ಸೈನ್ ಅಪ್',
  logIn: 'ಲಾಗ್ ಇನ್',
  continueWithGoogle: 'Google ಮೂಲಕ ಮುಂದುವರಿಯಿರಿ',
  orDivider: 'ಅಥವಾ ಇಮೇಲ್ ಬಳಸಿ',
  resetPassword: 'ಪಾಸ್‌ವರ್ಡ್ ಮರುಹೊಂದಿಸಿ',
  askOrli: 'ಓರ್ಲಿ ಕೇಳಿ',
  simpleMode: 'ಸರಳ ಮೋಡ್',
  fullDashboard: 'ಪೂರ್ಣ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
  moneyReceived: 'ಹಣ ಸ್ವೀಕರಿಸಲಾಗಿದೆ',
  moneySpent: 'ಹಣ ಖರ್ಚಾಗಿದೆ',
  deleteWorkspace: 'ಕಾರ್ಯಸ್ಥಳ ಅಳಿಸಿ',
  emptyLedgerNote: 'ಹೊಸ ಕಾರ್ಯಸ್ಥಳ · ಯಾವುದೇ ಪೂರ್ವಭಾವಿ ಡೇಟಾ ಇಲ್ಲದೆ ₹0 ನಿಂದ ಪ್ರಾರಂಭ',
  dateRange7d: '7ದಿ',
  dateRange30d: '30ದಿ',
  dateRange90d: '90ದಿ',
  dateRangeAll: 'ಎಲ್ಲಾ',
  pDashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
  pTransactions: 'ವಹಿವಾಟುಗಳು',
  pBudgets: 'ಬಜೆಟ್‌ಗಳು',
  pGoals: 'ಉಳಿತಾಯ ಗುರಿಗಳು',
  pBills: 'ಬಿಲ್‌ಗಳ ಕ್ಯಾಲೆಂಡರ್',
  pRecurring: 'ಪುನರಾವರ್ತಿತ',
  pReports: 'ಮಾಸಿಕ ವರದಿಗಳು',
  pPlanner: 'ನಗದು ಹರಿವು ಯೋಜಕ',
  bDashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
  bPos: 'ಬಿಲ್ಲಿಂಗ್ (POS)',
  bProducts: 'ಉತ್ಪನ್ನ ಪಟ್ಟಿ',
  bMovements: 'ದಾಸ್ತಾನು ಚಲನೆ',
  bKhata: 'ಗ್ರಾಹಕರ ಖಾತಾ',
  bSuppliers: 'ಪೂರೈಕೆದಾರರು',
  bBills: 'ಪೂರೈಕೆದಾರರ ಬಿಲ್‌ಗಳು',
  bInvoices: 'ಇನ್‌ವಾಯ್ಸ್‌ಗಳು',
  bExpenses: 'ಕಾರ್ಯಾಚರಣಾ ವೆಚ್ಚ',
  bReports: 'ಮಾರಾಟ ಮತ್ತು ಲಾಭ',
  bLocations: 'ಸ್ಥಳಗಳು',
  bTransfers: 'ದಾಸ್ತಾನು ವರ್ಗಾವಣೆ',
  bPurchaseOrders: 'ಖರೀದಿ ಆದೇಶಗಳು',
  bStaff: 'ಸಿಬ್ಬಂದಿ ಮತ್ತು ಪಾತ್ರಗಳು',
  bBudgets: 'ವ್ಯವಹಾರ ಬಜೆಟ್',
  bReconciliation: 'ಹೊಂದಾಣಿಕೆ',
  bDepartments: 'ವಿಭಾಗಗಳು',
  bApprovals: 'ಅನುಮೋದನೆಗಳು',
  bConsolidated: 'ಸಂಯೋಜಿತ ವರದಿ',
  bAudit: 'ಆಡಿಟ್ ಇತಿಹಾಸ',
  bScenarios: 'ಸನ್ನಿವೇಶ ಯೋಜಕ',
};

export const appText: Record<Language, AppText> = { en, kn };
