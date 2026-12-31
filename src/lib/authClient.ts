// Client helper for VELYO.LEDGER server-side authentication and workspace API requests.
// Session credentials are kept strictly in JavaScript memory (plus HttpOnly cookie issued by the server),
// never written to localStorage or sessionStorage.

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
  createdAt?: string;
}

let memoryToken: string | null = null;

export function setSessionToken(token: string | null): void {
  memoryToken = token;
}

export function clearSessionToken(): void {
  memoryToken = null;
}

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('X-Requested-With')) {
    headers.set('X-Requested-With', 'velyo-client');
  }
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = {};
    }
  }

  if (!res.ok) {
    const msg =
      typeof data.message === 'string' && data.message.trim()
        ? data.message
        : `Request failed (HTTP ${res.status}).`;
    const code = typeof data.error === 'string' ? data.error : 'API_ERROR';
    throw new ApiError(msg, res.status, code);
  }

  return data as T;
}

interface AuthResponse {
  user: AuthUser;
  token?: string;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    const res = await apiFetch<{ user: AuthUser | null }>('/api/auth/me', {
      method: 'GET',
    });
    return res.user ?? null;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      clearSessionToken();
      return null;
    }
    throw err;
  }
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName?: string
): Promise<AuthUser> {
  const res = await apiFetch<AuthResponse>('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ email, password, displayName }),
  });
  if (res.token) setSessionToken(res.token);
  return res.user;
}

export async function logInWithEmail(
  email: string,
  password: string
): Promise<AuthUser> {
  const res = await apiFetch<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  if (res.token) setSessionToken(res.token);
  return res.user;
}

export async function logOutSession(): Promise<void> {
  try {
    await apiFetch('/api/auth/logout', { method: 'POST' });
  } finally {
    clearSessionToken();
  }
}

export async function requestPasswordReset(email: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function testConnection(): Promise<{ online: boolean; message?: string }> {
  try {
    const res = await fetch('/api/health', { credentials: 'include' });
    if (!res.ok) {
      return {
        online: false,
        message: 'Unable to reach the ledger server right now. Check your connection and retry.',
      };
    }
    return { online: true };
  } catch {
    return {
      online: false,
      message: 'Unable to reach the ledger server right now. Check your connection and retry.',
    };
  }
}

export function makeDocId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'rec';
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 16);
  return `${cleanPrefix}_${Date.now().toString(36)}_${rand}`;
}

export function isPermissionDeniedError(error: unknown): boolean {
  if (error instanceof ApiError) return error.status === 401 || error.status === 403;
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return msg.includes('permission') || msg.includes('unauthorized') || msg.includes('forbidden');
}

export function isQuotaExceededError(error: unknown): boolean {
  if (error instanceof ApiError) return error.status === 429;
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return msg.includes('quota') || msg.includes('rate limit');
}

export function toFriendlyAuthError(err: unknown, language: string): string {
  const code = err instanceof ApiError ? err.code : '';
  const message = err instanceof Error ? err.message : '';

  if (code === 'EMAIL_EXISTS') {
    return language === 'kn'
      ? 'ಈ ಇಮೇಲ್‌ನಲ್ಲಿ ಈಗಾಗಲೇ ಖಾತೆ ಇದೆ. ದಯವಿಟ್ಟು ಲಾಗ್ ಇನ್ ಮಾಡಿ.'
      : 'An account already exists with this email. Try logging in instead.';
  }
  if (code === 'INVALID_CREDENTIALS') {
    return language === 'kn'
      ? 'ಇಮೇಲ್ ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್ ತಪ್ಪಾಗಿದೆ.'
      : 'Invalid email or password. Please check your details and try again.';
  }
  if (code === 'WEAK_PASSWORD') {
    return language === 'kn'
      ? 'ಪಾಸ್‌ವರ್ಡ್ ಕನಿಷ್ಠ 6 ಅಕ್ಷರಗಳಾಗಿರಬೇಕು.'
      : 'Password should be at least 6 characters long.';
  }
  if (code === 'INVALID_EMAIL') {
    return language === 'kn'
      ? 'ದಯವಿಟ್ಟು ಸರಿಯಾದ ಇಮೇಲ್ ವಿಳಾಸ ನಮೂದಿಸಿ.'
      : 'Please enter a valid email address.';
  }
  if (code === 'RATE_LIMITED') {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  return message || 'Authentication failed. Please check your details and retry.';
}
