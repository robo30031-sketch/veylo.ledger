import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { AlertCircle, Loader2, RefreshCw, WifiOff } from 'lucide-react';
import { auth, testConnection } from './lib/firebase';
import {
  BusinessCategory,
  BusinessLevel,
  BusinessProfile,
  Language,
  PersonalProfile,
} from './types/models';
import { appText } from './i18n/appText';
import {
  deletePersonalWorkspaceAll,
  getPersonalProfile,
  loadPersonalWorkspace,
  PersonalWorkspaceSnapshot,
  savePersonalProfile,
} from './services/personalRepo';
import {
  BusinessWorkspaceSnapshot,
  deleteBusinessWorkspaceAll,
  getBusinessProfile,
  loadBusinessWorkspace,
  saveBusinessProfile,
} from './services/businessRepo';
import { AuthEntryFlow, EntryScreen } from './components/AuthEntryFlow';
import { PersonalApp, PersonalSection } from './components/PersonalApp';
import { BusinessApp, BusinessSection } from './components/BusinessApp';

const VALID_PERSONAL_SECTIONS: PersonalSection[] = [
  'dashboard',
  'transactions',
  'budgets',
  'goals',
  'bills',
  'recurring',
  'reports',
  'planner',
  'simple',
];

const VALID_BUSINESS_SECTIONS: BusinessSection[] = [
  'dashboard',
  'pos',
  'products',
  'movements',
  'khata',
  'suppliers',
  'bills',
  'invoices',
  'expenses',
  'reports',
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
  'settings',
];

function extractReadableError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
    if (parsed.error) {
      return `${parsed.error}${parsed.path ? ` (${parsed.path})` : ''}`;
    }
  } catch {
    // Plain error message
  }
  return raw || 'An unexpected error occurred.';
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: extractReadableError(error) };
  }

  componentDidCatch(error: Error) {
    console.error('VELYO.LEDGER UI ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#faf9f6] p-6 text-[#0d1b2a]">
          <div className="w-full max-w-md rounded-2xl border border-[#e6e3dc] bg-white p-6 text-center shadow-sm">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <AlertCircle className="h-5 w-5" />
            </div>
            <h1 className="mt-3 font-display text-lg font-bold">Something went wrong</h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">{this.state.message}</p>
            <div className="mt-5 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  window.location.href = '/';
                }}
                className="min-h-[40px] rounded-lg bg-[#0d1b2a] px-4 text-xs font-semibold text-white"
              >
                Return to entry page
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[40px] rounded-lg border border-[#e6e3dc] px-4 text-xs font-semibold text-slate-700"
              >
                Reload
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function getInitialLanguage(): Language {
  try {
    const saved = window.localStorage.getItem('velyo_ui_lang');
    if (saved === 'kn' || saved === 'en') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

function getInitialLevel(): BusinessLevel {
  try {
    const saved = window.sessionStorage.getItem('velyo_selected_biz_level');
    if (saved === 'shop' || saved === 'business' || saved === 'enterprise') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'shop';
}

const EMPTY_PERSONAL: PersonalWorkspaceSnapshot = {
  transactions: [],
  budgets: [],
  goals: [],
  bills: [],
  recurring: [],
  orliMessages: [],
};

const EMPTY_BUSINESS: BusinessWorkspaceSnapshot = {
  products: [],
  movements: [],
  customers: [],
  khataEntries: [],
  suppliers: [],
  supplierBills: [],
  invoices: [],
  expenses: [],
  locations: [],
  stockTransfers: [],
  purchaseOrders: [],
  staff: [],
  budgets: [],
  reconciliations: [],
  departments: [],
  approvals: [],
  auditLogs: [],
  orliMessages: [],
};

function VelyoLedgerRoot() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/');
  const [language, setLanguage] = useState<Language>(getInitialLanguage);
  const [selectedBusinessLevel, setSelectedBusinessLevel] = useState<BusinessLevel>(getInitialLevel);

  const [onlineStatus, setOnlineStatus] = useState<{ online: boolean; message?: string }>({ online: true });
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  // Strictly isolated workspace state (never loaded together)
  const [personalProfile, setPersonalProfile] = useState<PersonalProfile | null>(null);
  const [personalData, setPersonalData] = useState<PersonalWorkspaceSnapshot>(EMPTY_PERSONAL);
  const [personalLoadedUid, setPersonalLoadedUid] = useState<string | null>(null);

  const [businessProfile, setBusinessProfile] = useState<BusinessProfile | null>(null);
  const [businessData, setBusinessData] = useState<BusinessWorkspaceSnapshot>(EMPTY_BUSINESS);
  const [businessLoadedUid, setBusinessLoadedUid] = useState<string | null>(null);

  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const t = appText[language];

  const navigate = useCallback((nextPath: string, replace = false) => {
    const clean = nextPath.startsWith('/') ? nextPath : `/${nextPath}`;
    if (window.location.pathname !== clean) {
      if (replace) window.history.replaceState({}, '', clean);
      else window.history.pushState({}, '', clean);
    }
    setPathname(clean);
    setWorkspaceError(null);
  }, []);

  useEffect(() => {
    const onPop = () => {
      setPathname(window.location.pathname || '/');
      setWorkspaceError(null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const checkConnection = useCallback(async () => {
    const res = await testConnection();
    setOnlineStatus(res);
  }, []);

  useEffect(() => {
    void checkConnection();
  }, [checkConnection]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setPersonalProfile(null);
        setPersonalData(EMPTY_PERSONAL);
        setPersonalLoadedUid(null);
        setBusinessProfile(null);
        setBusinessData(EMPTY_BUSINESS);
        setBusinessLoadedUid(null);
        setWorkspaceError(null);
      }
    });
    return () => unsub();
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguage((prev) => {
      const next: Language = prev === 'en' ? 'kn' : 'en';
      try {
        window.localStorage.setItem('velyo_ui_lang', next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const handleSelectBusinessLevel = useCallback((level: BusinessLevel) => {
    setSelectedBusinessLevel(level);
    try {
      window.sessionStorage.setItem('velyo_selected_biz_level', level);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const refreshPersonal = useCallback(async (uid: string) => {
    const [prof, snap] = await Promise.all([getPersonalProfile(uid), loadPersonalWorkspace(uid)]);
    setPersonalProfile(prof);
    if (prof) setPersonalData(snap);
    else setPersonalData(EMPTY_PERSONAL);
    setPersonalLoadedUid(uid);
  }, []);

  const refreshBusiness = useCallback(async (uid: string) => {
    const [prof, snap] = await Promise.all([getBusinessProfile(uid), loadBusinessWorkspace(uid)]);
    setBusinessProfile(prof);
    if (prof) setBusinessData(snap);
    else setBusinessData(EMPTY_BUSINESS);
    setBusinessLoadedUid(uid);
  }, []);

  const isPersonalPath = pathname === '/personal' || pathname.startsWith('/personal/');
  const isBusinessPath = pathname === '/business' || pathname.startsWith('/business/');
  const isPersonalAuth = pathname === '/personal/auth';
  const isPersonalSetup = pathname === '/personal/setup';
  const isBusinessLevel = pathname === '/business/level';
  const isBusinessAuth = pathname === '/business/auth';
  const isBusinessSetup = pathname === '/business/setup';

  const isProtectedPersonal = isPersonalPath && !isPersonalAuth;
  const isProtectedBusiness = isBusinessPath && !isBusinessLevel && !isBusinessAuth;

  // Strict route guard & isolated lazy loading (never loads both areas at once)
  useEffect(() => {
    if (!authReady) return;

    if (isProtectedPersonal && !user) {
      navigate('/personal/auth', true);
      return;
    }
    if (isProtectedBusiness && !user) {
      navigate('/business/auth', true);
      return;
    }

    if (!user) return;

    if (isPersonalAuth) {
      setLoadingWorkspace(true);
      getPersonalProfile(user.uid)
        .then((prof) => {
          setPersonalProfile(prof);
          if (prof) navigate(prof.preferSimpleMode ? '/personal/simple' : '/personal/dashboard', true);
          else navigate('/personal/setup', true);
        })
        .catch((err) => setWorkspaceError(extractReadableError(err)))
        .finally(() => setLoadingWorkspace(false));
      return;
    }

    if (isBusinessAuth) {
      setLoadingWorkspace(true);
      getBusinessProfile(user.uid)
        .then((prof) => {
          setBusinessProfile(prof);
          if (prof) navigate('/business/dashboard', true);
          else navigate('/business/setup', true);
        })
        .catch((err) => setWorkspaceError(extractReadableError(err)))
        .finally(() => setLoadingWorkspace(false));
      return;
    }

    if (isProtectedPersonal && personalLoadedUid !== user.uid) {
      setLoadingWorkspace(true);
      setWorkspaceError(null);
      refreshPersonal(user.uid)
        .catch((err) => setWorkspaceError(extractReadableError(err)))
        .finally(() => setLoadingWorkspace(false));
      return;
    }

    if (isProtectedBusiness && businessLoadedUid !== user.uid) {
      setLoadingWorkspace(true);
      setWorkspaceError(null);
      refreshBusiness(user.uid)
        .catch((err) => setWorkspaceError(extractReadableError(err)))
        .finally(() => setLoadingWorkspace(false));
      return;
    }
  }, [
    authReady,
    user,
    isPersonalAuth,
    isBusinessAuth,
    isProtectedPersonal,
    isProtectedBusiness,
    personalLoadedUid,
    businessLoadedUid,
    navigate,
    refreshPersonal,
    refreshBusiness,
  ]);

  // If signed in without profile on a deep workspace route, force setup screen
  useEffect(() => {
    if (!authReady || !user || loadingWorkspace || workspaceError) return;
    if (isProtectedPersonal && !isPersonalSetup && personalLoadedUid === user.uid && !personalProfile) {
      navigate('/personal/setup', true);
    }
    if (isProtectedBusiness && !isBusinessSetup && businessLoadedUid === user.uid && !businessProfile) {
      navigate('/business/setup', true);
    }
  }, [
    authReady,
    user,
    loadingWorkspace,
    workspaceError,
    isProtectedPersonal,
    isPersonalSetup,
    personalLoadedUid,
    personalProfile,
    isProtectedBusiness,
    isBusinessSetup,
    businessLoadedUid,
    businessProfile,
    navigate,
  ]);

  const handleCompletePersonalSetup = async (data: {
    displayName: string;
    language: Language;
    currency: string;
    preferSimpleMode: boolean;
  }) => {
    if (!user) return;
    setLoadingWorkspace(true);
    setWorkspaceError(null);
    try {
      await savePersonalProfile(user.uid, data, true);
      setLanguage(data.language);
      await refreshPersonal(user.uid);
      navigate(data.preferSimpleMode ? '/personal/simple' : '/personal/dashboard', true);
    } catch (err) {
      setWorkspaceError(extractReadableError(err));
      throw err;
    } finally {
      setLoadingWorkspace(false);
    }
  };

  const handleCompleteBusinessSetup = async (data: {
    name: string;
    category: BusinessCategory;
    level: BusinessLevel;
    currency: string;
    language: Language;
    phone: string;
    gstin: string;
    address: string;
    locations: string[];
    departments: string[];
  }) => {
    if (!user) return;
    setLoadingWorkspace(true);
    setWorkspaceError(null);
    try {
      await saveBusinessProfile(
        user.uid,
        {
          name: data.name,
          category: data.category,
          level: data.level,
          currency: data.currency,
          language: data.language,
          phone: data.phone,
          gstin: data.gstin,
          address: data.address,
        },
        true,
        data.locations,
        data.departments
      );
      setLanguage(data.language);
      handleSelectBusinessLevel(data.level);
      await refreshBusiness(user.uid);
      navigate('/business/dashboard', true);
    } catch (err) {
      setWorkspaceError(extractReadableError(err));
      throw err;
    } finally {
      setLoadingWorkspace(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/', true);
  };

  const handleDeletePersonalWorkspace = async () => {
    if (!user) return;
    setLoadingWorkspace(true);
    try {
      await deletePersonalWorkspaceAll(user.uid);
      setPersonalProfile(null);
      setPersonalData(EMPTY_PERSONAL);
      setPersonalLoadedUid(user.uid);
      navigate('/', true);
    } catch (err) {
      setWorkspaceError(extractReadableError(err));
    } finally {
      setLoadingWorkspace(false);
    }
  };

  const handleDeleteBusinessWorkspace = async () => {
    if (!user) return;
    setLoadingWorkspace(true);
    try {
      await deleteBusinessWorkspaceAll(user.uid);
      setBusinessProfile(null);
      setBusinessData(EMPTY_BUSINESS);
      setBusinessLoadedUid(user.uid);
      navigate('/', true);
    } catch (err) {
      setWorkspaceError(extractReadableError(err));
    } finally {
      setLoadingWorkspace(false);
    }
  };

  const renderOfflineBanner = () =>
    !onlineStatus.online ? (
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-[#fffbeb] px-4 py-2 text-xs text-amber-900">
        <div className="flex items-center gap-2">
          <WifiOff className="h-3.5 w-3.5 text-amber-600" />
          <span>{onlineStatus.message || 'Database appears offline. Changes cannot be synced right now.'}</span>
        </div>
        <button
          type="button"
          onClick={() => void checkConnection()}
          className="inline-flex items-center gap-1 font-semibold underline"
        >
          <RefreshCw className="h-3 w-3" /> Retry
        </button>
      </div>
    ) : null;

  if (!authReady && (isProtectedPersonal || isProtectedBusiness || isPersonalAuth || isBusinessAuth)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#faf9f6] text-[#0d1b2a]">
        <Loader2 className="h-6 w-6 animate-spin text-[#2563eb]" />
        <p className="mt-3 text-xs font-medium text-slate-500">Checking session...</p>
      </div>
    );
  }

  if (workspaceError && (isProtectedPersonal || isProtectedBusiness)) {
    return (
      <div className="min-h-screen bg-[#faf9f6]">
        {renderOfflineBanner()}
        <div className="flex min-h-[85vh] items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl border border-[#e6e3dc] bg-white p-6 text-center shadow-sm">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <AlertCircle className="h-5 w-5" />
            </div>
            <h1 className="mt-3 font-display text-lg font-bold text-[#0d1b2a]">Unable to load workspace</h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">{workspaceError}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setWorkspaceError(null);
                  if (!user) return;
                  if (isProtectedPersonal) {
                    setPersonalLoadedUid(null);
                  } else {
                    setBusinessLoadedUid(null);
                  }
                }}
                className="min-h-[40px] rounded-lg bg-[#0d1b2a] px-4 text-xs font-semibold text-white"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={() => navigate('/', true)}
                className="min-h-[40px] rounded-lg border border-[#e6e3dc] px-4 text-xs font-semibold text-slate-700"
              >
                {t.backToEntry}
              </button>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="min-h-[40px] rounded-lg border border-[#e6e3dc] px-4 text-xs font-semibold text-slate-700"
              >
                {t.logOut}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Entry / Auth / Setup routes
  const resolveEntryScreen = (): EntryScreen | null => {
    if (pathname === '/' || pathname === '') return 'entry';
    if (isPersonalAuth) return 'personal_auth';
    if (isPersonalSetup) return 'personal_setup';
    if (isBusinessLevel) return 'business_level';
    if (isBusinessAuth) return 'business_auth';
    if (isBusinessSetup) return 'business_setup';
    return null;
  };

  const entryScreen = resolveEntryScreen();
  if (entryScreen) {
    return (
      <div className="min-h-screen bg-[#faf9f6]">
        {renderOfflineBanner()}
        <AuthEntryFlow
          screen={entryScreen}
          language={language}
          t={t}
          selectedBusinessLevel={selectedBusinessLevel}
          defaultDisplayName={user?.displayName || ''}
          authErrorExternal={workspaceError || undefined}
          onNavigate={navigate}
          onSelectBusinessLevel={handleSelectBusinessLevel}
          onToggleLanguage={toggleLanguage}
          onCompletePersonalSetup={handleCompletePersonalSetup}
          onCompleteBusinessSetup={handleCompleteBusinessSetup}
          onRetryConnection={() => void checkConnection()}
        />
      </div>
    );
  }

  // Protected Personal Workspace
  if (isProtectedPersonal) {
    if (!user || loadingWorkspace || personalLoadedUid !== user.uid || !personalProfile) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#faf9f6] text-[#0d1b2a]">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563eb]" />
          <p className="mt-3 text-xs font-medium text-slate-500">Loading your Personal workspace...</p>
        </div>
      );
    }

    const rawSub = pathname.replace(/^\/personal\/?/, '').split('/')[0] || 'dashboard';
    const section: PersonalSection = VALID_PERSONAL_SECTIONS.includes(rawSub as PersonalSection)
      ? (rawSub as PersonalSection)
      : 'dashboard';

    return (
      <div className="min-h-screen bg-[#faf9f6]">
        {renderOfflineBanner()}
        <PersonalApp
          uid={user.uid}
          profile={personalProfile}
          language={language}
          t={t}
          section={section}
          transactions={personalData.transactions}
          budgets={personalData.budgets}
          goals={personalData.goals}
          bills={personalData.bills}
          recurring={personalData.recurring}
          orliMessages={personalData.orliMessages}
          onNavigateSection={(s) => navigate(`/personal/${s}`)}
          onRefresh={() => refreshPersonal(user.uid)}
          onToggleLanguage={toggleLanguage}
          onBackToEntry={() => navigate('/')}
          onLogout={handleLogout}
          onDeleteWorkspace={handleDeletePersonalWorkspace}
        />
      </div>
    );
  }

  // Protected Business Workspace
  if (isProtectedBusiness) {
    if (!user || loadingWorkspace || businessLoadedUid !== user.uid || !businessProfile) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#faf9f6] text-[#0d1b2a]">
          <Loader2 className="h-6 w-6 animate-spin text-[#046c4e]" />
          <p className="mt-3 text-xs font-medium text-slate-500">Loading your Business workspace...</p>
        </div>
      );
    }

    const rawSub = pathname.replace(/^\/business\/?/, '').split('/')[0] || 'dashboard';
    const section: BusinessSection = VALID_BUSINESS_SECTIONS.includes(rawSub as BusinessSection)
      ? (rawSub as BusinessSection)
      : 'dashboard';

    return (
      <div className="min-h-screen bg-[#faf9f6]">
        {renderOfflineBanner()}
        <BusinessApp
          uid={user.uid}
          profile={businessProfile}
          language={language}
          t={t}
          section={section}
          products={businessData.products}
          movements={businessData.movements}
          customers={businessData.customers}
          khataEntries={businessData.khataEntries}
          suppliers={businessData.suppliers}
          supplierBills={businessData.supplierBills}
          invoices={businessData.invoices}
          expenses={businessData.expenses}
          locations={businessData.locations}
          stockTransfers={businessData.stockTransfers}
          purchaseOrders={businessData.purchaseOrders}
          staff={businessData.staff}
          budgets={businessData.budgets}
          reconciliations={businessData.reconciliations}
          departments={businessData.departments}
          approvals={businessData.approvals}
          auditLogs={businessData.auditLogs}
          orliMessages={businessData.orliMessages}
          onNavigateSection={(s) => navigate(`/business/${s}`)}
          onRefresh={() => refreshBusiness(user.uid)}
          onToggleLanguage={toggleLanguage}
          onBackToEntry={() => navigate('/')}
          onLogout={handleLogout}
          onDeleteWorkspace={handleDeleteBusinessWorkspace}
        />
      </div>
    );
  }

  // Fallback unknown route -> Entry page
  return (
    <div className="min-h-screen bg-[#faf9f6]">
      {renderOfflineBanner()}
      <AuthEntryFlow
        screen="entry"
        language={language}
        t={t}
        selectedBusinessLevel={selectedBusinessLevel}
        defaultDisplayName={user?.displayName || ''}
        onNavigate={navigate}
        onSelectBusinessLevel={handleSelectBusinessLevel}
        onToggleLanguage={toggleLanguage}
        onCompletePersonalSetup={handleCompletePersonalSetup}
        onCompleteBusinessSetup={handleCompleteBusinessSetup}
        onRetryConnection={() => void checkConnection()}
      />
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <VelyoLedgerRoot />
    </AppErrorBoundary>
  );
}
