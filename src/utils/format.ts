import { getLanguageMeta } from '../i18n/languages';

export function formatINR(amount: number, showSign = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const rounded = Math.round(safe);
  const abs = Math.abs(rounded);
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(abs);

  if (rounded < 0) {
    return `-₹${formatted}`;
  }
  if (showSign && rounded > 0) {
    return `+₹${formatted}`;
  }
  return `₹${formatted}`;
}

export function formatINRCompact(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const prefix = safe < 0 ? '-₹' : '₹';
  if (abs >= 10000000) {
    return `${prefix}${(abs / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`;
  }
  if (abs >= 100000) {
    return `${prefix}${(abs / 100000).toFixed(1).replace(/\.0$/, '')} L`;
  }
  if (abs >= 1000) {
    return `${prefix}${(abs / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return `${prefix}${Math.round(abs)}`;
}

export function todayIso(baseDate: Date = new Date()): string {
  const year = baseDate.getFullYear();
  const month = String(baseDate.getMonth() + 1).padStart(2, '0');
  const day = String(baseDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysIso(baseIso: string, deltaDays: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(dt.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function daysBetweenIso(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  const fromMs = Date.UTC(fy, fm - 1, fd);
  const toMs = Date.UTC(ty, tm - 1, td);
  return Math.round((toMs - fromMs) / 86400000);
}


export function formatLocaleNumber(amount: number, languageCode = 'en', maxFractionDigits = 0): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const locale = getLanguageMeta(languageCode).locale;
  try {
    return new Intl.NumberFormat(locale, { maximumFractionDigits: maxFractionDigits }).format(safe);
  } catch {
    return new Intl.NumberFormat('en-IN', { maximumFractionDigits: maxFractionDigits }).format(safe);
  }
}

export function formatCurrency(amount: number, currency = 'INR', languageCode = 'en'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (currency === 'INR') return formatINR(safe);
  const locale = getLanguageMeta(languageCode).locale;
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(safe);
  } catch {
    return `${currency} ${Math.round(safe).toLocaleString('en-US')}`;
  }
}

export function formatShortDate(isoDate: string, locale = 'en'): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const bcp47 = getLanguageMeta(locale).locale;
  try {
    return new Intl.DateTimeFormat(bcp47, {
      day: 'numeric',
      month: 'short',
    }).format(dt);
  } catch {
    return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(dt);
  }
}

export function formatMonthYear(isoDate: string, locale = 'en'): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const bcp47 = getLanguageMeta(locale).locale;
  try {
    return new Intl.DateTimeFormat(bcp47, {
      month: 'long',
      year: 'numeric',
    }).format(dt);
  } catch {
    return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(dt);
  }
}

export function clampPercentage(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}
