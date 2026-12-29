import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Moon,
  Store,
  Sun,
  User,
  Users,
} from 'lucide-react';
import { AetherAwaken, AetherBrandMark, MagneticButton } from './AetherMotion';
import { AetherOrliSymbol } from './AetherOrliSymbol';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { auth, googleProvider, toFriendlyAuthError } from '../lib/firebase';
import {
  BusinessCategory,
  BusinessLevel,
  Language,
} from '../types/models';
import { AppText, SORTED_LANGUAGES } from '../i18n/appText';
import { LanguageSelector } from './LanguageSelector';

const PERSONAL_ART = '/src/assets/images/entry_personal_workspace_1798358523436.jpg';
const BUSINESS_ART = '/src/assets/images/entry_business_workspace_1798358523878.jpg';

export type EntryScreen =
  | 'entry'
  | 'personal_auth'
  | 'personal_setup'
  | 'business_level'
  | 'business_auth'
  | 'business_setup';

interface AuthEntryFlowProps {
  screen: EntryScreen;
  language: Language;
  t: AppText;
  theme: 'dark' | 'light';
  selectedBusinessLevel: BusinessLevel;
  defaultDisplayName: string;
  authErrorExternal?: string;
  onNavigate: (path: string) => void;
  onSelectBusinessLevel: (level: BusinessLevel) => void;
  onChangeLanguage: (code: string) => void;
  onToggleTheme: () => void;
  onCompletePersonalSetup: (data: {
    displayName: string;
    language: Language;
    currency: string;
    preferSimpleMode: boolean;
  }) => Promise<void>;
  onCompleteBusinessSetup: (data: {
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
  }) => Promise<void>;
  onRetryConnection?: () => void;
}

export const AuthEntryFlow: React.FC<AuthEntryFlowProps> = ({
  screen,
  language,
  t,
  theme,
  selectedBusinessLevel,
  defaultDisplayName,
  authErrorExternal,
  onNavigate,
  onSelectBusinessLevel,
  onChangeLanguage,
  onToggleTheme,
  onCompletePersonalSetup,
  onCompleteBusinessSetup,
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Personal setup
  const [displayName, setDisplayName] = useState(defaultDisplayName || '');
  const [perLang, setPerLang] = useState<Language>(language);
  const [perCurrency, setPerCurrency] = useState('INR');
  const [perSimple, setPerSimple] = useState(false);

  // Business setup
  const [bizName, setBizName] = useState('');
  const [bizCategory, setBizCategory] = useState<BusinessCategory>('Kirana');
  const [bizLevel, setBizLevel] = useState<BusinessLevel>(selectedBusinessLevel);
  const [bizCurrency, setBizCurrency] = useState('INR');
  const [bizPhone, setBizPhone] = useState('');
  const [bizGstin, setBizGstin] = useState('');
  const [bizAddress, setBizAddress] = useState('');
  const [locationsText, setLocationsText] = useState('');
  const [deptsText, setDeptsText] = useState('');

  const handleGoogleSignIn = async (target: 'personal' | 'business') => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onNavigate(target === 'personal' ? '/personal/dashboard' : '/business/dashboard');
    } catch (err) {
      setError(toFriendlyAuthError(err, language));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent, target: 'personal' | 'business') => {
    e.preventDefault();
    setError('');
    setNotice('');
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError(t.errEnterEmail);
      return;
    }

    if (authMode === 'reset') {
      setBusy(true);
      try {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setNotice(t.errResetSent);
      } catch (err) {
        setError(toFriendlyAuthError(err, language));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (password.length < 6) {
      setError(t.errPasswordLength);
      return;
    }
    if (authMode === 'signup' && password !== confirmPassword) {
      setError(t.errPasswordMismatch);
      return;
    }

    setBusy(true);
    try {
      if (authMode === 'signup') {
        await createUserWithEmailAndPassword(auth, trimmedEmail, password);
      } else {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      }
      onNavigate(target === 'personal' ? '/personal/dashboard' : '/business/dashboard');
    } catch (err) {
      setError(toFriendlyAuthError(err, language));
    } finally {
      setBusy(false);
    }
  };

  const handlePersonalSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      setError(t.errDisplayNameRequired);
      return;
    }
    setError('');
    setBusy(true);
    try {
      await onCompletePersonalSetup({
        displayName: displayName.trim(),
        language: perLang,
        currency: perCurrency,
        preferSimpleMode: perSimple,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile. Please retry.');
    } finally {
      setBusy(false);
    }
  };

  const handleBusinessSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bizName.trim()) {
      setError(t.errBusinessNameRequired);
      return;
    }
    setError('');
    setBusy(true);
    try {
      const locs = locationsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const depts = deptsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await onCompleteBusinessSetup({
        name: bizName.trim(),
        category: bizCategory,
        level: bizLevel,
        currency: bizCurrency,
        language,
        phone: bizPhone.trim(),
        gstin: bizGstin.trim().toUpperCase(),
        address: bizAddress.trim(),
        locations: locs.length > 0 ? locs : [bizName.trim()],
        departments: depts,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create business workspace. Please retry.');
    } finally {
      setBusy(false);
    }
  };

  const isDarkGreen = screen === 'business_setup';
  const isBizScreen = screen === 'business_level' || screen === 'business_auth' || isDarkGreen;
  const combinedError = error || authErrorExternal || '';

  return (
    <div
      className={`relative min-h-screen overflow-x-clip transition-colors ${
        isDarkGreen
          ? 'bg-[#041714] text-[#ECF1FC]'
          : 'bg-[var(--aether-bg)] text-[var(--aether-ink)]'
      }`}
    >
      {/* Lightweight atmospheric field + subtle geometric coordinate grid */}
      <div
        className={`pointer-events-none fixed inset-0 ${
          isDarkGreen
            ? 'bg-[radial-gradient(60%_45%_at_18%_0%,rgba(24,211,158,0.18),transparent_70%),radial-gradient(45%_38%_at_88%_10%,rgba(15,118,110,0.22),transparent_70%)]'
            : isBizScreen
              ? 'aether-atmosphere-business'
              : 'aether-atmosphere-personal'
        }`}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed inset-0 aether-grid-bg opacity-[0.42] [mask-image:radial-gradient(ellipse_75%_60%_at_50%_20%,#000_20%,transparent_80%)]"
        aria-hidden="true"
      />

      {/* Minimal Architectural Header */}
      <header
        className={`relative z-40 mx-auto flex max-w-7xl items-center justify-between gap-6 px-5 py-5 md:px-10 ${
          isDarkGreen ? 'text-white' : 'text-[var(--aether-ink)]'
        }`}
      >
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="text-start focus-visible:outline-2 rounded-sm whitespace-nowrap shrink-0"
          aria-label="VELYO.LEDGER home"
        >
          <AetherBrandMark accent={isBizScreen ? 'business' : 'personal'} />
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? t.switchThemeLight : t.switchThemeDark}
            className={`aether-press inline-flex h-[40px] w-[40px] items-center justify-center rounded-sm border transition-colors ${
              isDarkGreen
                ? 'border-white/20 bg-white/5 text-white hover:bg-white/10'
                : 'border-[var(--aether-line)] bg-[var(--aether-surface)] text-[var(--aether-ink)] hover:border-[var(--aether-line-strong)]'
            }`}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <LanguageSelector
            value={language}
            onChange={(code) => {
              onChangeLanguage(code);
              setPerLang(code);
            }}
            inverted={isDarkGreen}
          />
        </div>
      </header>

      {/* ENTRY PORTAL */}
      {screen === 'entry' && (
        <main className="relative z-10 mx-auto max-w-7xl px-5 pb-16 pt-2 md:px-10 md:pt-4">
          <AetherAwaken className="relative border-b border-[var(--aether-line)] pb-7">
            <div className="max-w-3xl">
              <p className="text-xs font-medium text-[var(--aether-muted)]">
                {t.heroEyebrow}
              </p>
              <h1
                className="mt-3 font-bold tracking-[-0.03em] leading-[1.05] text-[var(--aether-ink)]"
                style={{ fontSize: 'clamp(2.25rem, 4.6vw, 3.85rem)' }}
              >
                {t.tagline}
              </h1>
              <p className="mt-3 max-w-2xl text-sm font-normal leading-relaxed text-[var(--aether-muted)] md:text-[15px]">
                {t.heroSupport}
              </p>
            </div>
          </AetherAwaken>

          {/* Subtle abstract horizon line sweeping across */}
          <div className="pointer-events-none relative -mt-px mb-6 h-5 w-full overflow-hidden" aria-hidden="true">
            <svg viewBox="0 0 1200 24" className="h-6 w-full" preserveAspectRatio="none">
              <path
                d="M0 1 L360 1 L400 18 L780 18 L820 1 L1200 1"
                pathLength={1200}
                fill="none"
                stroke="#4D7CFF"
                strokeOpacity="0.45"
                strokeWidth="1.2"
                className="aether-line-draw"
              />
            </svg>
          </div>

          {/* Asymmetric Architectural Portal Panels */}
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
            {/* Personal Portal (slightly wider primary editorial weight) */}
            <AetherAwaken delay={1} className="lg:col-span-6">
              <section className="aether-plane group flex h-full flex-col overflow-hidden rounded-sm transition-colors hover:border-[#4D7CFF]/50">
                <div className="relative h-52 w-full overflow-hidden bg-[#0D1628] sm:h-60">
                  <img
                    src={PERSONAL_ART}
                    alt="Personal financial workspace illustration"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060A12]/92 via-[#060A12]/48 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-6 text-white">
                    <div>
                      <p className="text-[11px] font-medium tracking-[0.04em] text-[#B8CCFF]">
                        {t.personalEyebrow}
                      </p>
                      <h2 className="mt-1 text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
                        {t.personal}
                      </h2>
                    </div>
                    <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-[#060A12]/60">
                      <AetherOrliSymbol accent="personal" size={30} />
                    </div>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                  <p className="max-w-md text-sm leading-relaxed text-[var(--aether-muted)]">
                    {t.personalDesc}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--aether-line)] pt-4">
                    <span className="text-xs text-[var(--aether-muted)]">
                      {t.personalHighlights}
                    </span>
                    <MagneticButton
                      type="button"
                      onClick={() => onNavigate('/personal/auth')}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-sm bg-[#2453D6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1d44b4] dark:bg-[#4D7CFF] dark:hover:bg-[#6690ff] whitespace-nowrap"
                    >
                      {t.enterPersonal} <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                    </MagneticButton>
                  </div>
                </div>
              </section>
            </AetherAwaken>

            {/* Business Portal */}
            <AetherAwaken delay={2} className="lg:col-span-6">
              <section className="aether-plane group flex h-full flex-col overflow-hidden rounded-sm transition-colors hover:border-[#18D39E]/50">
                <div className="relative h-52 w-full overflow-hidden bg-[#061C18] sm:h-60">
                  <img
                    src={BUSINESS_ART}
                    alt="Business commercial workspace illustration"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#041714]/92 via-[#041714]/50 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-6 text-white">
                    <div>
                      <p className="text-[11px] font-medium tracking-[0.04em] text-[#8EF5D6]">
                        {t.businessEyebrow}
                      </p>
                      <h2 className="mt-1 text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
                        {t.business}
                      </h2>
                    </div>
                    <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-[#041714]/65">
                      <AetherOrliSymbol accent="business" size={30} />
                    </div>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                  <p className="max-w-md text-sm leading-relaxed text-[var(--aether-muted)]">
                    {t.businessDesc}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--aether-line)] pt-4">
                    <span className="text-xs text-[var(--aether-muted)]">
                      {t.businessHighlights}
                    </span>
                    <MagneticButton
                      type="button"
                      onClick={() => onNavigate('/business/level')}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-sm bg-[#046C4E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#03543D] dark:bg-[#18D39E] dark:text-[#060A12] dark:hover:bg-[#3ee0b2] whitespace-nowrap"
                    >
                      {t.enterBusiness} <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                    </MagneticButton>
                  </div>
                </div>
              </section>
            </AetherAwaken>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--aether-line)] pt-6 text-xs text-[var(--aether-muted)]">
            <p>{t.emptyLedgerNote}</p>
            <p>{t.footerIsolationNote}</p>
          </div>
        </main>
      )}

      {/* BUSINESS LEVEL SELECTOR */}
      {screen === 'business_level' && (
        <main className="aether-route-in relative z-10 mx-auto max-w-6xl px-5 pb-20 pt-4 md:px-10">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-medium text-[var(--aether-muted)] hover:text-[var(--aether-ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" /> {t.backToEntry}
          </button>

          <div className="mt-6 max-w-2xl border-b border-[var(--aether-line)] pb-8">
            <p className="text-xs font-medium text-[#046C4E] dark:text-[#18D39E]">{t.business}</p>
            <h1 className="mt-2 text-3xl font-bold tracking-[-0.025em] text-[var(--aether-ink)] sm:text-4xl">
              {t.chooseLevelTitle}
            </h1>
            <p className="mt-2 text-sm text-[var(--aether-muted)]">{t.chooseLevelSubtitle}</p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {(
              [
                { id: 'shop' as BusinessLevel, index: '01', title: t.smallShop, desc: t.smallShopDesc, icon: Store },
                { id: 'business' as BusinessLevel, index: '02', title: t.mediumBusiness, desc: t.mediumBusinessDesc, icon: Users },
                { id: 'enterprise' as BusinessLevel, index: '03', title: t.largeEnterprise, desc: t.largeEnterpriseDesc, icon: Building2 },
              ]
            ).map((card) => {
              const Icon = card.icon;
              const selected = selectedBusinessLevel === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    onSelectBusinessLevel(card.id);
                    setBizLevel(card.id);
                  }}
                  aria-pressed={selected}
                  className={`aether-press relative flex flex-col overflow-hidden rounded-sm border p-7 text-start transition-colors ${
                    selected
                      ? 'border-[#046C4E] bg-[#046C4E]/6 dark:border-[#18D39E] dark:bg-[#18D39E]/10'
                      : 'border-[var(--aether-line)] bg-[var(--aether-surface)] hover:border-[var(--aether-line-strong)]'
                  }`}
                >
                  {selected && (
                    <span
                      className="absolute inset-x-0 top-0 h-[2px] bg-[#046C4E] dark:bg-[#18D39E]"
                      aria-hidden="true"
                    />
                  )}
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-[var(--aether-muted)]">{card.index}</span>
                    {selected ? (
                      <Check className="h-4 w-4 text-[#046C4E] dark:text-[#18D39E]" />
                    ) : (
                      <Icon className="h-4 w-4 text-[var(--aether-muted)]" />
                    )}
                  </div>
                  <h2 className="mt-8 text-xl font-semibold tracking-[-0.02em] text-[var(--aether-ink)]">
                    {card.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--aether-muted)]">
                    {card.desc}
                  </p>
                  <span className="mt-8 inline-flex items-center gap-1 text-xs font-medium text-[#046C4E] dark:text-[#18D39E]">
                    {selected ? t.selectedLabel : t.selectScaleLabel} <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-4">
            <MagneticButton
              type="button"
              onClick={() => onNavigate('/business/auth')}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-sm bg-[#046C4E] px-7 py-3 text-sm font-semibold text-white hover:bg-[#03543D] dark:bg-[#18D39E] dark:text-[#060A12] dark:hover:bg-[#3ee0b2]"
            >
              {t.signInTitle} <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </MagneticButton>
          </div>
        </main>
      )}

      {/* AUTH SCREEN (PERSONAL OR BUSINESS) */}
      {(screen === 'personal_auth' || screen === 'business_auth') && (
        <main className="aether-route-in relative z-10 mx-auto max-w-md px-5 pb-20 pt-4">
          <button
            type="button"
            onClick={() => onNavigate(screen === 'business_auth' ? '/business/level' : '/')}
            className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-medium text-[var(--aether-muted)] hover:text-[var(--aether-ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" /> {t.backToEntry}
          </button>

          <div className="aether-plane mt-5 rounded-sm p-7 sm:p-8">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--aether-line)] pb-5">
              <div>
                <p
                  className={`text-xs font-medium ${
                    screen === 'business_auth'
                      ? 'text-[#046C4E] dark:text-[#18D39E]'
                      : 'text-[#2453D6] dark:text-[#4D7CFF]'
                  }`}
                >
                  {screen === 'business_auth'
                    ? `${t.business} · ${selectedBusinessLevel === 'shop' ? t.smallShop : selectedBusinessLevel === 'business' ? t.mediumBusiness : t.largeEnterprise}`
                    : t.personal}
                </p>
                <h1 className="mt-1 text-2xl font-bold tracking-[-0.02em] text-[var(--aether-ink)]">
                  {authMode === 'reset' ? t.resetPassword : authMode === 'signup' ? t.signUp : t.logIn}
                </h1>
              </div>
              <div className="flex h-10 w-10 items-center justify-center border border-[var(--aether-line)] text-[var(--aether-muted)]">
                {screen === 'business_auth' ? <Store className="h-4 w-4" /> : <User className="h-4 w-4" />}
              </div>
            </div>

            <p className="mt-3 text-xs text-[var(--aether-muted)]">{t.emptyLedgerNote}</p>

            {/* Primary Firebase Auth provider: Google */}
            <button
              type="button"
              disabled={busy}
              onClick={() => handleGoogleSignIn(screen === 'business_auth' ? 'business' : 'personal')}
              className="aether-press mt-5 flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--aether-ink)] transition-colors hover:opacity-90 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>{t.continueWithGoogle}</span>
            </button>

            <div className="my-5 flex items-center gap-3 text-[11px] font-medium text-[var(--aether-muted)]">
              <span className="h-px flex-1 bg-[var(--aether-line)]" />
              <span>{t.orDivider}</span>
              <span className="h-px flex-1 bg-[var(--aether-line)]" />
            </div>

            {authMode !== 'reset' && (
              <div className="mb-5 grid grid-cols-2 border border-[var(--aether-line)]">
                <button
                  type="button"
                  onClick={() => { setAuthMode('login'); setError(''); setNotice(''); }}
                  className={`min-h-[38px] text-xs font-semibold transition-colors ${
                    authMode === 'login'
                      ? 'bg-[var(--aether-ink)] text-[var(--aether-surface)]'
                      : 'text-[var(--aether-muted)] hover:text-[var(--aether-ink)]'
                  }`}
                >
                  {t.logIn}
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthMode('signup'); setError(''); setNotice(''); }}
                  className={`min-h-[38px] text-xs font-semibold transition-colors ${
                    authMode === 'signup'
                      ? 'bg-[var(--aether-ink)] text-[var(--aether-surface)]'
                      : 'text-[var(--aether-muted)] hover:text-[var(--aether-ink)]'
                  }`}
                >
                  {t.signUp}
                </button>
              </div>
            )}

            <form
              onSubmit={(e) => handleEmailAuth(e, screen === 'business_auth' ? 'business' : 'personal')}
              className="space-y-4"
            >
              <div>
                <label htmlFor="auth-email" className="mb-1.5 block text-xs font-normal text-[var(--aether-muted)]">
                  {t.emailLabel}
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="min-h-[44px] w-full rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface-soft)] px-3.5 text-sm text-[var(--aether-ink)] focus:outline-none"
                />
              </div>

              {authMode !== 'reset' && (
                <div>
                  <label htmlFor="auth-pw" className="mb-1.5 block text-xs font-normal text-[var(--aether-muted)]">
                    {t.passwordLabel}
                  </label>
                  <div className="relative">
                    <input
                      id="auth-pw"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t.passwordPlaceholder}
                      className="min-h-[44px] w-full rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface-soft)] ps-3.5 pe-11 text-sm text-[var(--aether-ink)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? t.hidePassword : t.showPassword}
                      className="absolute end-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[var(--aether-muted)] hover:text-[var(--aether-ink)]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              )}

              {authMode === 'signup' && (
                <div>
                  <label htmlFor="auth-pw2" className="mb-1.5 block text-xs font-normal text-[var(--aether-muted)]">
                    {t.confirmPasswordLabel}
                  </label>
                  <input
                    id="auth-pw2"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={t.passwordPlaceholder}
                    className="min-h-[44px] w-full rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface-soft)] px-3.5 text-sm text-[var(--aether-ink)] focus:outline-none"
                  />
                </div>
              )}

              {combinedError && (
                <p role="alert" className="border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
                  {combinedError}
                </p>
              )}
              {notice && (
                <p role="status" className="border border-[#18D39E]/40 bg-[#18D39E]/10 px-3.5 py-2.5 text-xs font-medium text-[#046C4E] dark:text-[#18D39E]">
                  {notice}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className={`aether-press min-h-[46px] w-full rounded-sm px-4 py-3 text-sm font-semibold transition-colors disabled:opacity-60 ${
                  screen === 'business_auth'
                    ? 'bg-[#046C4E] text-white hover:bg-[#03543D] dark:bg-[#18D39E] dark:text-[#060A12]'
                    : 'bg-[#2453D6] text-white hover:bg-[#1d44b4] dark:bg-[#4D7CFF]'
                }`}
              >
                {busy ? 'Please wait...' : authMode === 'reset' ? t.resetPassword : authMode === 'signup' ? t.signUp : t.logIn}
              </button>
            </form>

            <div className="mt-5 text-center">
              {authMode === 'reset' ? (
                <button
                  type="button"
                  onClick={() => { setAuthMode('login'); setError(''); setNotice(''); }}
                  className="text-xs font-medium text-[var(--aether-muted)] underline underline-offset-4 hover:text-[var(--aether-ink)]"
                >
                  {t.backToLogin}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => { setAuthMode('reset'); setError(''); setNotice(''); }}
                  className="text-xs font-medium text-[var(--aether-muted)] underline underline-offset-4 hover:text-[var(--aether-ink)]"
                >
                  {t.forgotPassword}
                </button>
              )}
            </div>
          </div>
        </main>
      )}

      {/* PERSONAL SETUP */}
      {screen === 'personal_setup' && (
        <main className="aether-route-in relative z-10 mx-auto max-w-md px-5 pb-20 pt-4">
          <div className="aether-plane rounded-sm p-7 sm:p-8">
            <p className="text-xs font-medium text-[#2453D6] dark:text-[#4D7CFF]">{t.personal}</p>
            <h1 className="mt-1.5 text-2xl font-bold tracking-[-0.02em] text-[var(--aether-ink)]">
              {t.personalSetupTitle}
            </h1>
            <p className="mt-1.5 text-xs text-[var(--aether-muted)]">{t.emptyLedgerNote}</p>
            <form onSubmit={handlePersonalSetupSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="p-name" className="mb-1.5 block text-xs font-normal text-[var(--aether-muted)]">
                  {t.displayNameLabel} *
                </label>
                <input
                  id="p-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={t.displayNameLabel}
                  className="min-h-[44px] w-full rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface-soft)] px-3.5 text-sm text-[var(--aether-ink)] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="p-lang" className="mb-1.5 block text-xs font-normal text-[var(--aether-muted)]">
                    {t.languageLabel}
                  </label>
                  <select
                    id="p-lang"
                    value={perLang}
                    onChange={(e) => {
                      const next = e.target.value;
                      setPerLang(next);
                      onChangeLanguage(next);
                    }}
                    className="min-h-[44px] w-full rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface-soft)] px-3 text-sm text-[var(--aether-ink)] focus:outline-none"
                  >
                    {SORTED_LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.nativeName} — {lang.englishName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="p-curr" className="mb-1.5 block text-xs font-normal text-[var(--aether-muted)]">
                    {t.currencyLabel}
                  </label>
                  <select
                    id="p-curr"
                    value={perCurrency}
                    onChange={(e) => setPerCurrency(e.target.value)}
                    className="min-h-[44px] w-full rounded-sm border border-[var(--aether-line-strong)] bg-[var(--aether-surface-soft)] px-3 text-sm text-[var(--aether-ink)] focus:outline-none"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="AED">AED (د.إ)</option>
                    <option value="JPY">JPY (¥)</option>
                  </select>
                </div>
              </div>
              <label className="flex items-start gap-3 border border-[var(--aether-line)] bg-[var(--aether-surface-soft)] p-3.5 text-xs text-[var(--aether-ink)]">
                <input
                  type="checkbox"
                  checked={perSimple}
                  onChange={(e) => setPerSimple(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#4D7CFF]"
                />
                <span>{t.simpleModeToggleLabel}</span>
              </label>
              {combinedError && (
                <p role="alert" className="border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
                  {combinedError}
                </p>
              )}
              <button
                type="submit"
                disabled={busy}
                className="aether-press min-h-[46px] w-full rounded-sm bg-[#2453D6] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1d44b4] disabled:opacity-60 dark:bg-[#4D7CFF]"
              >
                {busy ? '...' : t.createPersonalBtn}
              </button>
            </form>
          </div>
        </main>
      )}

      {/* BUSINESS SETUP (DARK EMERALD ENVIRONMENT, HIGH-CONTRAST FORM SHEET) */}
      {screen === 'business_setup' && (
        <main className="aether-route-in relative z-10 mx-auto max-w-2xl px-5 pb-20 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('/business/level')}
            className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-medium text-emerald-100/80 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" /> Back
          </button>
          <div className="mt-6 border-b border-white/12 pb-6">
            <p className="text-xs font-medium text-[#18D39E]">
              {t.business}
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-[-0.025em] text-white">
              {t.businessSetupTitle}
            </h1>
            <p className="mt-1.5 text-sm text-emerald-100/75">
              {t.businessSetupSubtitle}
            </p>
          </div>
          <form
            onSubmit={handleBusinessSetupSubmit}
            className="mt-6 rounded-sm border border-emerald-900/60 bg-white p-6 text-[#0B111E] shadow-2xl sm:p-8"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="b-name" className="mb-1.5 block text-xs font-normal text-slate-700">
                  Business or shop name *
                </label>
                <input
                  id="b-name"
                  type="text"
                  required
                  value={bizName}
                  onChange={(e) => setBizName(e.target.value)}
                  placeholder="Enter your business name"
                  className="min-h-[44px] w-full rounded-sm border border-slate-300 px-3.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="b-cat" className="mb-1.5 block text-xs font-normal text-slate-700">
                  Business category
                </label>
                <select
                  id="b-cat"
                  value={bizCategory}
                  onChange={(e) => setBizCategory(e.target.value as BusinessCategory)}
                  className="min-h-[44px] w-full rounded-sm border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="Kirana">Kirana / Provision shop</option>
                  <option value="Clothing">Clothing &amp; textiles</option>
                  <option value="Services">Services</option>
                  <option value="Wholesale">Wholesale</option>
                  <option value="Restaurant">Restaurant / Cafe</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label htmlFor="b-lvl" className="mb-1.5 block text-xs font-normal text-slate-700">
                  Business level
                </label>
                <select
                  id="b-lvl"
                  value={bizLevel}
                  onChange={(e) => setBizLevel(e.target.value as BusinessLevel)}
                  className="min-h-[44px] w-full rounded-sm border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="shop">{t.smallShop}</option>
                  <option value="business">{t.mediumBusiness}</option>
                  <option value="enterprise">{t.largeEnterprise}</option>
                </select>
              </div>
              <div>
                <label htmlFor="b-curr" className="mb-1.5 block text-xs font-normal text-slate-700">
                  Currency
                </label>
                <select
                  id="b-curr"
                  value={bizCurrency}
                  onChange={(e) => setBizCurrency(e.target.value)}
                  className="min-h-[44px] w-full rounded-sm border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="AED">AED (د.إ)</option>
                  <option value="JPY">JPY (¥)</option>
                </select>
              </div>
              <div>
                <label htmlFor="b-phone" className="mb-1.5 block text-xs font-normal text-slate-700">
                  Contact phone (optional)
                </label>
                <input
                  id="b-phone"
                  type="tel"
                  value={bizPhone}
                  onChange={(e) => setBizPhone(e.target.value)}
                  placeholder="+91"
                  className="min-h-[44px] w-full rounded-sm border border-slate-300 px-3.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="b-gst" className="mb-1.5 block text-xs font-normal text-slate-700">
                  GSTIN (optional)
                </label>
                <input
                  id="b-gst"
                  type="text"
                  value={bizGstin}
                  onChange={(e) => setBizGstin(e.target.value)}
                  className="min-h-[44px] w-full rounded-sm border border-slate-300 px-3.5 font-mono text-sm uppercase"
                />
              </div>
              <div>
                <label htmlFor="b-addr" className="mb-1.5 block text-xs font-normal text-slate-700">
                  Billing address (optional)
                </label>
                <input
                  id="b-addr"
                  type="text"
                  value={bizAddress}
                  onChange={(e) => setBizAddress(e.target.value)}
                  className="min-h-[44px] w-full rounded-sm border border-slate-300 px-3.5 text-sm"
                />
              </div>
              {(bizLevel === 'business' || bizLevel === 'enterprise') && (
                <>
                  <div>
                    <label htmlFor="b-locs" className="mb-1.5 block text-xs font-normal text-slate-700">
                      Branches / locations (comma-separated)
                    </label>
                    <input
                      id="b-locs"
                      type="text"
                      value={locationsText}
                      onChange={(e) => setLocationsText(e.target.value)}
                      placeholder="Main Branch, Warehouse"
                      className="min-h-[44px] w-full rounded-sm border border-slate-300 px-3.5 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="b-depts" className="mb-1.5 block text-xs font-normal text-slate-700">
                      Departments / cost centers (comma-separated)
                    </label>
                    <input
                      id="b-depts"
                      type="text"
                      value={deptsText}
                      onChange={(e) => setDeptsText(e.target.value)}
                      placeholder="Operations, Retail, Procurement"
                      className="min-h-[44px] w-full rounded-sm border border-slate-300 px-3.5 text-sm"
                    />
                  </div>
                </>
              )}
            </div>
            {combinedError && (
              <p role="alert" className="mt-4 border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {combinedError}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="aether-press mt-6 min-h-[48px] w-full rounded-sm bg-[#046C4E] px-5 py-3 text-sm font-semibold text-white hover:bg-[#03543D] disabled:opacity-60"
            >
              {busy ? '...' : t.createBusinessBtn}
            </button>
          </form>
        </main>
      )}
    </div>
  );
};
