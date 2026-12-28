import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Store,
  User,
  Users,
} from 'lucide-react';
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
import { AppText } from '../i18n/appText';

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
  selectedBusinessLevel: BusinessLevel;
  defaultDisplayName: string;
  authErrorExternal?: string;
  onNavigate: (path: string) => void;
  onSelectBusinessLevel: (level: BusinessLevel) => void;
  onToggleLanguage: () => void;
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
  selectedBusinessLevel,
  defaultDisplayName,
  authErrorExternal,
  onNavigate,
  onSelectBusinessLevel,
  onToggleLanguage,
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
      setError(language === 'kn' ? 'ಮಾನ್ಯವಾದ ಇಮೇಲ್ ವಿಳಾಸವನ್ನು ನಮೂದಿಸಿ.' : 'Enter a valid email address.');
      return;
    }

    if (authMode === 'reset') {
      setBusy(true);
      try {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setNotice(
          language === 'kn'
            ? 'ಪಾಸ್‌ವರ್ಡ್ ಮರುಹೊಂದಿಸುವ ಲಿಂಕ್ ಅನ್ನು ನಿಮ್ಮ ಇಮೇಲ್‌ಗೆ ಕಳುಹಿಸಲಾಗಿದೆ.'
            : 'Password reset link sent to your email address.'
        );
      } catch (err) {
        setError(toFriendlyAuthError(err, language));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (password.length < 6) {
      setError(
        language === 'kn'
          ? 'ಪಾಸ್‌ವರ್ಡ್ ಕನಿಷ್ಠ 6 ಅಕ್ಷರಗಳಿರಬೇಕು.'
          : 'Password must be at least 6 characters long.'
      );
      return;
    }
    if (authMode === 'signup' && password !== confirmPassword) {
      setError(language === 'kn' ? 'ಪಾಸ್‌ವರ್ಡ್‌ಗಳು ಹೊಂದಾಣಿಕೆಯಾಗುತ್ತಿಲ್ಲ.' : 'Passwords do not match.');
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
      setError(language === 'kn' ? 'ನಿಮ್ಮ ಹೆಸರನ್ನು ನಮೂದಿಸಿ.' : 'Enter your display name to continue.');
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
      setError(language === 'kn' ? 'ವ್ಯವಹಾರ ಅಥವಾ ಅಂಗಡಿಯ ಹೆಸರು ಅಗತ್ಯವಿದೆ.' : 'Business or shop name is required.');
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
  const combinedError = error || authErrorExternal || '';

  return (
    <div className={`min-h-screen transition-colors ${isDarkGreen ? 'bg-[#062b24]' : 'bg-[#faf9f6]'}`}>
      <header
        className={`mx-auto flex max-w-6xl items-center justify-between px-5 py-5 md:px-8 ${
          isDarkGreen ? 'text-white' : 'text-[#0d1b2a]'
        }`}
      >
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="text-left focus:outline-none focus:ring-2 focus:ring-[#2563eb] rounded-md"
        >
          <span className="font-display text-xl font-bold tracking-tight whitespace-nowrap">
            VELYO.LEDGER
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleLanguage}
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
            isDarkGreen
              ? 'border-white/20 bg-white/10 text-white hover:bg-white/20'
              : 'border-[#e6e3dc] bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Globe className="h-3.5 w-3.5" />
          <span>{language === 'en' ? 'ಕನ್ನಡ' : 'English'}</span>
        </button>
      </header>

      {/* ENTRY PAGE */}
      {screen === 'entry' && (
        <main className="mx-auto max-w-6xl px-5 pb-16 pt-4 md:px-8 md:pt-8">
          <div className="max-w-2xl">
            <h1 className="font-display text-4xl font-bold tracking-tight text-[#0d1b2a] sm:text-5xl">
              {t.tagline}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-slate-600 sm:text-lg">
              {language === 'kn'
                ? 'ವೈಯಕ್ತಿಕ ಮತ್ತು ವ್ಯವಹಾರ ಲೆಡ್ಜರ್‌ಗಳು ಸಂಪೂರ್ಣವಾಗಿ ಪ್ರತ್ಯೇಕವಾಗಿವೆ. ಪ್ರಾರಂಭಿಸಲು ಒಂದು ಕ್ಷೇತ್ರವನ್ನು ಆಯ್ಕೆಮಾಡಿ.'
                : 'Two completely separate ledgers under one platform. Select Personal or Business to sign in securely — each starts fresh at ₹0 with Orli ready inside.'}
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-stretch">
            {/* Personal Card */}
            <section className="group flex flex-col overflow-hidden rounded-2xl border border-[#e6e3dc] bg-white transition-shadow hover:shadow-lg">
              <div className="relative h-56 w-full overflow-hidden bg-[#eff6ff] sm:h-64">
                <img
                  src={PERSONAL_ART}
                  alt="Personal workspace illustration"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                />
              </div>
              <div className="flex flex-1 flex-col p-6 sm:p-8">
                <p className="text-xs font-semibold text-[#2563eb]">
                  {language === 'kn' ? 'ವೈಯಕ್ತಿಕ ಖಾತೆ' : 'Individual ledger'}
                </p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-[#0d1b2a]">
                  {t.personal}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{t.personalDesc}</p>
                <div className="mt-auto flex flex-wrap items-center gap-3 pt-7">
                  <button
                    type="button"
                    onClick={() => onNavigate('/personal/auth')}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#2563eb] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1d4ed8]"
                  >
                    {t.enterPersonal} <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </section>

            {/* Business Card */}
            <section className="group flex flex-col overflow-hidden rounded-2xl border border-[#e6e3dc] bg-white transition-shadow hover:shadow-lg">
              <div className="relative h-56 w-full overflow-hidden bg-[#f0fdfa] sm:h-64">
                <img
                  src={BUSINESS_ART}
                  alt="Business shop workspace illustration"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                />
              </div>
              <div className="flex flex-1 flex-col p-6 sm:p-8">
                <p className="text-xs font-semibold text-[#046c4e]">
                  {language === 'kn' ? 'ವ್ಯಾಪಾರ ಖಾತೆ' : 'Commercial ledger'}
                </p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-[#0d1b2a]">
                  {t.business}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{t.businessDesc}</p>
                <div className="mt-auto flex flex-wrap items-center gap-3 pt-7">
                  <button
                    type="button"
                    onClick={() => onNavigate('/business/level')}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#046c4e] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#03543f]"
                  >
                    {t.enterBusiness} <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </section>
          </div>
          <p className="mt-8 text-xs text-slate-500">
            {t.emptyLedgerNote} ·{' '}
            {language === 'kn'
              ? 'Firebase ದೃಢೀಕರಣ ಮತ್ತು ಕಟ್ಟುನಿಟ್ಟಾದ ಪ್ರತ್ಯೇಕ ಡೇಟಾಬೇಸ್ ನಿಯಮಗಳಿಂದ ರಕ್ಷಿತವಾಗಿದೆ.'
              : 'Protected by Firebase Authentication and strict server-enforced database isolation.'}
          </p>
        </main>
      )}

      {/* BUSINESS LEVEL SELECTOR */}
      {screen === 'business_level' && (
        <main className="mx-auto max-w-5xl px-5 pb-16 pt-4 md:px-8">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0d1b2a]"
          >
            <ArrowLeft className="h-4 w-4" /> {t.backToEntry}
          </button>

          <div className="mt-6 max-w-2xl">
            <p className="text-xs font-semibold text-[#046c4e]">{t.business}</p>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#0d1b2a]">
              {t.chooseLevelTitle}
            </h1>
            <p className="mt-2 text-sm text-slate-600">{t.chooseLevelSubtitle}</p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
            {(
              [
                { id: 'shop' as BusinessLevel, title: t.smallShop, desc: t.smallShopDesc, icon: Store },
                { id: 'business' as BusinessLevel, title: t.mediumBusiness, desc: t.mediumBusinessDesc, icon: Users },
                { id: 'enterprise' as BusinessLevel, title: t.largeEnterprise, desc: t.largeEnterpriseDesc, icon: Building2 },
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
                  className={`flex flex-col rounded-2xl border p-6 text-left transition-all ${
                    selected
                      ? 'border-[#046c4e] bg-[#ecfdf5]/70 ring-2 ring-[#046c4e]/20'
                      : 'border-[#e6e3dc] bg-white hover:border-[#046c4e]/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${selected ? 'bg-[#046c4e] text-white' : 'bg-[#f0fdfa] text-[#046c4e]'}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    {selected && <Check className="h-5 w-5 text-[#046c4e]" />}
                  </div>
                  <h2 className="mt-5 font-display text-lg font-semibold text-[#0d1b2a]">{card.title}</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{card.desc}</p>
                </button>
              );
            })}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/business/auth')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#046c4e] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#03543f]"
            >
              {t.signInTitle} <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </main>
      )}

      {/* AUTH SCREEN (PERSONAL OR BUSINESS) */}
      {(screen === 'personal_auth' || screen === 'business_auth') && (
        <main className="mx-auto max-w-md px-5 pb-16 pt-4">
          <button
            type="button"
            onClick={() => onNavigate(screen === 'business_auth' ? '/business/level' : '/')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0d1b2a]"
          >
            <ArrowLeft className="h-4 w-4" /> {t.backToEntry}
          </button>

          <div className="mt-5 rounded-2xl border border-[#e6e3dc] bg-white p-6 shadow-xs sm:p-8">
            <div className="flex items-center gap-2">
              <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${screen === 'business_auth' ? 'bg-[#ecfdf5] text-[#046c4e]' : 'bg-[#eff6ff] text-[#2563eb]'}`}>
                {screen === 'business_auth' ? <Store className="h-4 w-4" /> : <User className="h-4 w-4" />}
              </div>
              <p className={`text-xs font-semibold ${screen === 'business_auth' ? 'text-[#046c4e]' : 'text-[#2563eb]'}`}>
                {screen === 'business_auth'
                  ? `${t.business} · ${selectedBusinessLevel === 'shop' ? t.smallShop : selectedBusinessLevel === 'business' ? t.mediumBusiness : t.largeEnterprise}`
                  : t.personal}
              </p>
            </div>
            <h1 className="mt-3 font-display text-2xl font-bold text-[#0d1b2a]">
              {authMode === 'reset' ? t.resetPassword : authMode === 'signup' ? t.signUp : t.logIn}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              {t.emptyLedgerNote}
            </p>

            {/* Primary provisioned Firebase Auth provider: Google */}
            <button
              type="button"
              disabled={busy}
              onClick={() => handleGoogleSignIn(screen === 'business_auth' ? 'business' : 'personal')}
              className="mt-5 flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-lg border border-[#d4d0c7] bg-white px-4 py-2.5 text-sm font-semibold text-[#0d1b2a] transition-colors hover:bg-slate-50 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>{t.continueWithGoogle}</span>
            </button>

            <div className="my-5 flex items-center gap-3 text-[11px] font-medium text-slate-400">
              <span className="h-px flex-1 bg-[#e6e3dc]" />
              <span>{t.orDivider}</span>
              <span className="h-px flex-1 bg-[#e6e3dc]" />
            </div>

            {authMode !== 'reset' && (
              <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-[#f3f1ec] p-1">
                <button
                  type="button"
                  onClick={() => { setAuthMode('login'); setError(''); setNotice(''); }}
                  className={`min-h-[36px] rounded-md text-xs font-semibold ${authMode === 'login' ? 'bg-white text-[#0d1b2a] shadow-xs' : 'text-slate-600'}`}
                >
                  {t.logIn}
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthMode('signup'); setError(''); setNotice(''); }}
                  className={`min-h-[36px] rounded-md text-xs font-semibold ${authMode === 'signup' ? 'bg-white text-[#0d1b2a] shadow-xs' : 'text-slate-600'}`}
                >
                  {t.signUp}
                </button>
              </div>
            )}

            <form
              onSubmit={(e) => handleEmailAuth(e, screen === 'business_auth' ? 'business' : 'personal')}
              className="space-y-3.5"
            >
              <div>
                <label htmlFor="auth-email" className="mb-1 block text-xs font-medium text-slate-700">
                  Email address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] px-3 text-sm focus:border-[#2563eb] focus:outline-none"
                />
              </div>

              {authMode !== 'reset' && (
                <div>
                  <label htmlFor="auth-pw" className="mb-1 block text-xs font-medium text-slate-700">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="auth-pw"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] pl-3 pr-10 text-sm focus:border-[#2563eb] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              )}

              {authMode === 'signup' && (
                <div>
                  <label htmlFor="auth-pw2" className="mb-1 block text-xs font-medium text-slate-700">
                    Confirm password
                  </label>
                  <input
                    id="auth-pw2"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] px-3 text-sm focus:border-[#2563eb] focus:outline-none"
                  />
                </div>
              )}

              {combinedError && (
                <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {combinedError}
                </p>
              )}
              {notice && (
                <p role="status" className="rounded-lg bg-[#ecfdf5] px-3 py-2 text-xs font-medium text-[#046c4e]">
                  {notice}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className={`min-h-[44px] w-full rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-60 ${
                  screen === 'business_auth' ? 'bg-[#046c4e] hover:bg-[#03543f]' : 'bg-[#2563eb] hover:bg-[#1d4ed8]'
                }`}
              >
                {busy ? 'Please wait...' : authMode === 'reset' ? t.resetPassword : authMode === 'signup' ? t.signUp : t.logIn}
              </button>
            </form>

            <div className="mt-4 text-center">
              {authMode === 'reset' ? (
                <button
                  type="button"
                  onClick={() => { setAuthMode('login'); setError(''); setNotice(''); }}
                  className="text-xs font-medium text-slate-600 hover:underline"
                >
                  Back to {t.logIn}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => { setAuthMode('reset'); setError(''); setNotice(''); }}
                  className="text-xs font-medium text-slate-500 hover:text-[#0d1b2a] hover:underline"
                >
                  Forgot password?
                </button>
              )}
            </div>
          </div>
        </main>
      )}

      {/* PERSONAL SETUP */}
      {screen === 'personal_setup' && (
        <main className="mx-auto max-w-md px-5 pb-16 pt-4">
          <div className="rounded-2xl border border-[#e6e3dc] bg-white p-6 shadow-xs sm:p-8">
            <p className="text-xs font-semibold text-[#2563eb]">{t.personal} setup</p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[#0d1b2a]">
              Set up your personal ledger
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              {t.emptyLedgerNote}
            </p>
            <form onSubmit={handlePersonalSetupSubmit} className="mt-5 space-y-4">
              <div>
                <label htmlFor="p-name" className="mb-1 block text-xs font-medium text-slate-700">
                  Display name *
                </label>
                <input
                  id="p-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your name"
                  className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="p-lang" className="mb-1 block text-xs font-medium text-slate-700">
                    Language
                  </label>
                  <select
                    id="p-lang"
                    value={perLang}
                    onChange={(e) => setPerLang(e.target.value as Language)}
                    className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] bg-white px-3 text-sm"
                  >
                    <option value="en">English</option>
                    <option value="kn">ಕನ್ನಡ (Kannada)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="p-curr" className="mb-1 block text-xs font-medium text-slate-700">
                    Currency
                  </label>
                  <select
                    id="p-curr"
                    value={perCurrency}
                    onChange={(e) => setPerCurrency(e.target.value)}
                    className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] bg-white px-3 text-sm"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
              </div>
              <label className="flex items-start gap-2.5 rounded-lg bg-[#eff6ff] p-3 text-xs text-[#1e3a8a]">
                <input
                  type="checkbox"
                  checked={perSimple}
                  onChange={(e) => setPerSimple(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded"
                />
                <span>Start in <strong>{t.simpleMode}</strong> (large Money received &amp; Money spent buttons)</span>
              </label>
              {combinedError && (
                <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {combinedError}
                </p>
              )}
              <button
                type="submit"
                disabled={busy}
                className="min-h-[44px] w-full rounded-lg bg-[#2563eb] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-60"
              >
                {busy ? 'Creating...' : 'Create Personal workspace'}
              </button>
            </form>
          </div>
        </main>
      )}

      {/* BUSINESS SETUP (DARK EMERALD, EMPTY LEDGER) */}
      {screen === 'business_setup' && (
        <main className="mx-auto max-w-2xl px-5 pb-16 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('/business/level')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-100/80 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
          <div className="mt-5">
            <p className="text-xs font-semibold text-emerald-300">
              Business setup · Starts empty at ₹0
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold text-white">
              Set up your business workspace
            </h1>
            <p className="mt-1.5 text-sm text-emerald-100/80">
              No sample products or balances are preloaded. You add your own real records once created.
            </p>
          </div>
          <form
            onSubmit={handleBusinessSetupSubmit}
            className="mt-6 rounded-2xl border border-emerald-800/60 bg-white p-6 shadow-2xl sm:p-8"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="b-name" className="mb-1 block text-xs font-semibold text-slate-700">
                  Business or shop name *
                </label>
                <input
                  id="b-name"
                  type="text"
                  required
                  value={bizName}
                  onChange={(e) => setBizName(e.target.value)}
                  placeholder="Enter your business name"
                  className="min-h-[44px] w-full rounded-lg border border-[#e6e3dc] px-3.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="b-cat" className="mb-1 block text-xs font-medium text-slate-700">
                  Business category
                </label>
                <select
                  id="b-cat"
                  value={bizCategory}
                  onChange={(e) => setBizCategory(e.target.value as BusinessCategory)}
                  className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] bg-white px-3 text-sm"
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
                <label htmlFor="b-lvl" className="mb-1 block text-xs font-medium text-slate-700">
                  Business level
                </label>
                <select
                  id="b-lvl"
                  value={bizLevel}
                  onChange={(e) => setBizLevel(e.target.value as BusinessLevel)}
                  className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] bg-white px-3 text-sm"
                >
                  <option value="shop">{t.smallShop}</option>
                  <option value="business">{t.mediumBusiness}</option>
                  <option value="enterprise">{t.largeEnterprise}</option>
                </select>
              </div>
              <div>
                <label htmlFor="b-curr" className="mb-1 block text-xs font-medium text-slate-700">
                  Currency
                </label>
                <select
                  id="b-curr"
                  value={bizCurrency}
                  onChange={(e) => setBizCurrency(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] bg-white px-3 text-sm"
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                </select>
              </div>
              <div>
                <label htmlFor="b-phone" className="mb-1 block text-xs font-medium text-slate-700">
                  Contact phone (optional)
                </label>
                <input
                  id="b-phone"
                  type="tel"
                  value={bizPhone}
                  onChange={(e) => setBizPhone(e.target.value)}
                  placeholder="+91"
                  className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="b-gst" className="mb-1 block text-xs font-medium text-slate-700">
                  GSTIN (optional)
                </label>
                <input
                  id="b-gst"
                  type="text"
                  value={bizGstin}
                  onChange={(e) => setBizGstin(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] px-3 font-mono text-sm uppercase"
                />
              </div>
              <div>
                <label htmlFor="b-addr" className="mb-1 block text-xs font-medium text-slate-700">
                  Billing address (optional)
                </label>
                <input
                  id="b-addr"
                  type="text"
                  value={bizAddress}
                  onChange={(e) => setBizAddress(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] px-3 text-sm"
                />
              </div>
              {(bizLevel === 'business' || bizLevel === 'enterprise') && (
                <>
                  <div>
                    <label htmlFor="b-locs" className="mb-1 block text-xs font-medium text-slate-700">
                      Branches / locations (optional, comma-separated)
                    </label>
                    <input
                      id="b-locs"
                      type="text"
                      value={locationsText}
                      onChange={(e) => setLocationsText(e.target.value)}
                      placeholder="Main Branch, Warehouse"
                      className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="b-depts" className="mb-1 block text-xs font-medium text-slate-700">
                      Departments / cost centers (optional, comma-separated)
                    </label>
                    <input
                      id="b-depts"
                      type="text"
                      value={deptsText}
                      onChange={(e) => setDeptsText(e.target.value)}
                      placeholder="Operations, Retail, Procurement"
                      className="min-h-[42px] w-full rounded-lg border border-[#e6e3dc] px-3 text-sm"
                    />
                  </div>
                </>
              )}
            </div>
            {combinedError && (
              <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {combinedError}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="mt-6 min-h-[46px] w-full rounded-lg bg-[#046c4e] px-5 py-3 text-sm font-semibold text-white hover:bg-[#03543f] disabled:opacity-60"
            >
              {busy ? 'Creating workspace...' : 'Create business workspace'}
            </button>
          </form>
        </main>
      )}
    </div>
  );
};
