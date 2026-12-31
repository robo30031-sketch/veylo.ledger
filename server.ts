import express, { NextFunction, Request, Response } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Groq API configuration (server-side environment variable only)
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_PRIMARY_MODEL = 'llama-3.3-70b-versatile';
const GROQ_FALLBACK_MODEL = 'llama-3.1-8b-instant';
const REQUEST_TIMEOUT_MS = 25000;

// Session & storage configuration
const SESSION_COOKIE_NAME = 'velyo_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'velyo-store.json');

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PERSONAL_COLLECTIONS = new Set([
  'transactions',
  'budgets',
  'goals',
  'bills',
  'recurring',
  'orliMessages',
]);

const BUSINESS_COLLECTIONS = new Set([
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
]);

type Rec = Record<string, unknown>;

interface StoredUser {
  uid: string;
  email: string;
  displayName: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

interface WorkspaceBucket {
  profile: Rec | null;
  collections: Record<string, Rec[]>;
}

interface StoreData {
  users: StoredUser[];
  personal: Record<string, WorkspaceBucket>;
  business: Record<string, WorkspaceBucket>;
}

interface PublicUser {
  uid: string;
  email: string;
  displayName: string;
  createdAt: string;
}

interface AuthedRequest extends Request {
  user?: PublicUser;
  authViaCookie?: boolean;
}

function emptyStore(): StoreData {
  return { users: [], personal: {}, business: {} };
}

function readStore(): StoreData {
  try {
    if (!fs.existsSync(STORE_PATH)) return emptyStore();
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      personal: parsed.personal && typeof parsed.personal === 'object' ? parsed.personal : {},
      business: parsed.business && typeof parsed.business === 'object' ? parsed.business : {},
    };
  } catch (err) {
    console.error('Failed to read store, starting clean:', err instanceof Error ? err.message : err);
    return emptyStore();
  }
}

function writeStore(data: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function makeId(prefix: string): string {
  const clean = prefix.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'rec';
  return `${clean}_${Date.now().toString(36)}_${crypto.randomBytes(7).toString('hex')}`;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function nextRecurringDate(current: string, frequency: string): string {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(current) ? new Date(`${current}T00:00:00Z`) : new Date();
  if (frequency === 'daily') d.setUTCDate(d.getUTCDate() + 1);
  else if (frequency === 'weekly') d.setUTCDate(d.getUTCDate() + 7);
  else d.setUTCMonth(d.getUTCMonth() + 1);
  return d.toISOString().slice(0, 10);
}

function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(storedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function toPublicUser(u: StoredUser): PublicUser {
  return {
    uid: u.uid,
    email: u.email,
    displayName: u.displayName,
    createdAt: u.createdAt,
  };
}

function signSessionToken(uid: string): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = Buffer.from(JSON.stringify({ uid, exp }), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): { uid: string } | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: unknown;
      exp?: unknown;
    };
    if (typeof parsed.uid !== 'string' || typeof parsed.exp !== 'number') return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return { uid: parsed.uid };
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

function isSecureRequest(req: Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  if (proto.includes('https')) return true;
  if (req.secure) return true;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
  return !host.startsWith('localhost') && !host.startsWith('127.0.0.1');
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const secure = isSecureRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (secure) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const secure = isSecureRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (secure) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function resolveRequestUser(req: AuthedRequest): PublicUser | null {
  const authHeader = req.headers.authorization || '';
  let token = '';
  let viaCookie = false;
  if (authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    const cookies = parseCookies(req.headers.cookie);
    if (cookies[SESSION_COOKIE_NAME]) {
      token = cookies[SESSION_COOKIE_NAME];
      viaCookie = true;
    }
  }
  if (!token) return null;
  const verified = verifySessionToken(token);
  if (!verified) return null;
  const store = readStore();
  const found = store.users.find((u) => u.uid === verified.uid);
  if (!found) return null;
  req.authViaCookie = viaCookie;
  return toPublicUser(found);
}

function checkCsrfIfCookie(req: AuthedRequest, res: Response): boolean {
  const method = req.method.toUpperCase();
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) return true;
  if (!req.authViaCookie) return true;
  if (req.headers['x-requested-with'] === 'velyo-client') return true;
  const origin = req.headers.origin;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return true;
    } catch {
      // Invalid origin
    }
  }
  res.status(403).json({
    error: 'CSRF_BLOCKED',
    message: 'Cross-site request blocked for security.',
  });
  return false;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const user = resolveRequestUser(req);
  if (!user) {
    res.status(401).json({
      error: 'UNAUTHORIZED',
      message: 'Please log in to continue.',
    });
    return;
  }
  req.user = user;
  if (!checkCsrfIfCookie(req, res)) return;
  next();
}

// Simple in-memory rate limiter for auth routes
const authAttempts = new Map<string, { count: number; resetAt: number }>();
function checkAuthRateLimit(req: Request, res: Response): boolean {
  const key = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown')
    .split(',')[0]
    .trim();
  const now = Date.now();
  const windowMs = 60_000;
  const maxAttempts = 25;
  const entry = authAttempts.get(key);
  if (!entry || entry.resetAt < now) {
    authAttempts.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxAttempts) {
    res.status(429).json({
      error: 'RATE_LIMITED',
      message: 'Too many authentication attempts. Please wait a minute and try again.',
    });
    return false;
  }
  entry.count += 1;
  return true;
}

function getBucket(store: StoreData, scope: 'personal' | 'business', uid: string): WorkspaceBucket {
  const map = store[scope];
  if (!map[uid]) {
    map[uid] = { profile: null, collections: {} };
  }
  return map[uid];
}

function getCollection(bucket: WorkspaceBucket, name: string): Rec[] {
  if (!Array.isArray(bucket.collections[name])) {
    bucket.collections[name] = [];
  }
  return bucket.collections[name];
}

function appendAuditRecord(
  bucket: WorkspaceBucket,
  uid: string,
  actorName: string,
  action: string,
  entityType: string,
  entityId: string,
  summary: string
): void {
  const logs = getCollection(bucket, 'auditLogs');
  logs.unshift({
    id: makeId('aud'),
    ownerId: uid,
    actorName: String(actorName || 'Owner').slice(0, 120),
    action: String(action).slice(0, 60),
    entityType: String(entityType).slice(0, 60),
    entityId: String(entityId).slice(0, 128),
    summary: String(summary).slice(0, 300),
    createdAt: new Date().toISOString(),
  });
}

function cleanStr(val: unknown, maxLen: number, fallback = ''): string {
  return typeof val === 'string' ? val.trim().slice(0, maxLen) : fallback;
}

function cleanNum(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function cleanPositiveRound(val: unknown): number {
  return Math.round(Math.max(0, cleanNum(val, 0)) * 100) / 100;
}

function validateId(raw: string): string | null {
  return SAFE_ID_RE.test(raw) ? raw : null;
}

function getGroqApiKey(): string {
  return process.env.GROQ_API_KEY?.trim() || '';
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label}_TIMEOUT`));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function parseOrliJson(rawText: string, workspace: 'personal' | 'business') {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (!cleaned) {
    throw new Error('Empty response received from AI model.');
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    return {
      answer: cleaned.slice(0, 3500),
      facts: [],
      estimates: [],
      missingInfo: [],
      proposedEntry: { hasProposal: false },
    };
  }

  const answer =
    typeof parsed.answer === 'string' && parsed.answer.trim()
      ? parsed.answer.trim()
      : '';
  if (!answer) {
    throw new Error('AI response did not include an answer.');
  }

  const facts = Array.isArray(parsed.facts)
    ? parsed.facts
        .filter((f): f is { label: unknown; value: unknown } => Boolean(f && typeof f === 'object'))
        .map((f) => ({ label: String(f.label ?? ''), value: String(f.value ?? '') }))
        .filter((f) => f.label || f.value)
    : [];

  const estimates = Array.isArray(parsed.estimates)
    ? parsed.estimates
        .filter((e): e is { label: unknown; value: unknown; basis: unknown } => Boolean(e && typeof e === 'object'))
        .map((e) => ({
          label: String(e.label ?? ''),
          value: String(e.value ?? ''),
          basis: String(e.basis ?? ''),
        }))
        .filter((e) => e.label || e.value)
    : [];

  const missingInfo = Array.isArray(parsed.missingInfo)
    ? parsed.missingInfo.map((m) => String(m ?? '')).filter(Boolean)
    : [];

  const rawProposal =
    parsed.proposedEntry && typeof parsed.proposedEntry === 'object'
      ? (parsed.proposedEntry as Record<string, unknown>)
      : null;

  const proposedEntry =
    rawProposal && rawProposal.hasProposal === true && Number(rawProposal.amount) > 0
      ? {
          hasProposal: true,
          workspace,
          type:
            rawProposal.type === 'income' ||
            rawProposal.type === 'expense' ||
            rawProposal.type === 'sale' ||
            rawProposal.type === 'operating_cost'
              ? rawProposal.type
              : workspace === 'business'
                ? 'operating_cost'
                : 'expense',
          amount: Number(rawProposal.amount),
          category: typeof rawProposal.category === 'string' ? rawProposal.category : 'General',
          description: typeof rawProposal.description === 'string' ? rawProposal.description : 'Orli entry',
          date:
            typeof rawProposal.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawProposal.date)
              ? rawProposal.date
              : todayIso(),
          paymentMode:
            rawProposal.paymentMode === 'Cash' ||
            rawProposal.paymentMode === 'UPI' ||
            rawProposal.paymentMode === 'Bank' ||
            rawProposal.paymentMode === 'Credit'
              ? rawProposal.paymentMode
              : 'UPI',
        }
      : { hasProposal: false };

  return { answer, facts, estimates, missingInfo, proposedEntry };
}

function parseInvestigationJson(raw: string) {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (!cleaned) {
    throw new Error('Empty response received from AI model.');
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    return {
      headline: 'Financial Investigation Summary',
      summary: cleaned.slice(0, 1200),
      actualFacts: [],
      periodComparisons: [],
      estimates: [],
      missingInfo: ['Response returned unstructured text rather than typed JSON sections.'],
      followUps: [],
    };
  }

  const headline =
    typeof parsed.headline === 'string' && parsed.headline.trim()
      ? parsed.headline.trim().slice(0, 160)
      : 'Financial Investigation Summary';
  const summary =
    typeof parsed.summary === 'string' && parsed.summary.trim()
      ? parsed.summary.trim().slice(0, 1500)
      : '';
  if (!summary) {
    throw new Error('AI investigation response did not include a summary.');
  }

  const actualFacts = Array.isArray(parsed.actualFacts)
    ? parsed.actualFacts
        .filter((f): f is { label: unknown; value: unknown } => Boolean(f && typeof f === 'object'))
        .map((f) => ({ label: String(f.label ?? '').slice(0, 100), value: String(f.value ?? '').slice(0, 120) }))
        .filter((f) => f.label || f.value)
        .slice(0, 10)
    : [];

  const periodComparisons = Array.isArray(parsed.periodComparisons)
    ? parsed.periodComparisons
        .filter((c): c is { metric: unknown; current: unknown; previous: unknown; delta: unknown } => Boolean(c && typeof c === 'object'))
        .map((c) => ({
          metric: String(c.metric ?? '').slice(0, 100),
          current: String(c.current ?? '').slice(0, 80),
          previous: String(c.previous ?? '').slice(0, 80),
          delta: String(c.delta ?? '').slice(0, 80),
        }))
        .filter((c) => c.metric)
        .slice(0, 8)
    : [];

  const estimates = Array.isArray(parsed.estimates)
    ? parsed.estimates
        .filter((e): e is { label: unknown; value: unknown; basis: unknown } => Boolean(e && typeof e === 'object'))
        .map((e) => ({
          label: String(e.label ?? '').slice(0, 100),
          value: String(e.value ?? '').slice(0, 100),
          basis: String(e.basis ?? '').slice(0, 200),
        }))
        .filter((e) => e.label || e.value)
        .slice(0, 6)
    : [];

  const missingInfo = Array.isArray(parsed.missingInfo)
    ? parsed.missingInfo.map((m) => String(m ?? '').trim().slice(0, 220)).filter(Boolean).slice(0, 6)
    : [];

  const followUps = Array.isArray(parsed.followUps)
    ? parsed.followUps.map((q) => String(q ?? '').trim().slice(0, 140)).filter(Boolean).slice(0, 5)
    : [];

  return { headline, summary, actualFacts, periodComparisons, estimates, missingInfo, followUps };
}

function classifyUpstreamError(err: unknown): { status: number; code: string; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('timeout') || lower.includes('abort')) {
    return {
      status: 504,
      code: 'AI_UPSTREAM_TIMEOUT',
      message: 'Orli took too long to respond from Groq. Please try again.',
    };
  }
  if (
    lower.includes('invalid api key') ||
    lower.includes('invalid_api_key') ||
    lower.includes('unauthorized') ||
    lower.includes('forbidden') ||
    lower.includes('401') ||
    lower.includes('403')
  ) {
    return {
      status: 403,
      code: 'AI_AUTH_ERROR',
      message: 'The server Groq API key is invalid or lacks permission. Please verify GROQ_API_KEY in Settings > Secrets.',
    };
  }
  if (lower.includes('rate_limit') || lower.includes('rate limit') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'AI_QUOTA_EXCEEDED',
      message: 'Groq rate limit reached. Wait a moment and retry.',
    };
  }
  if (lower.includes('model_not_found') || lower.includes('404')) {
    return {
      status: 502,
      code: 'AI_MODEL_NOT_FOUND',
      message: 'The configured Groq model is unavailable right now. Please try again shortly.',
    };
  }
  return {
    status: 502,
    code: 'AI_UPSTREAM_ERROR',
    message: 'Unable to reach Groq AI right now. Please try again shortly.',
  };
}

async function runGroqCompletion(
  apiKey: string,
  model: string,
  systemInstruction: string,
  userPrompt: string
): Promise<string> {
  const controller = new AbortController();
  const call = (async () => {
    const response = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: 0.25,
        max_tokens: 900,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    const text = await response.text();
    if (!response.ok) {
      let errMsg = `Groq HTTP ${response.status}`;
      try {
        const parsed = JSON.parse(text) as { error?: { message?: string; code?: string } };
        if (parsed.error?.message) {
          errMsg = `${response.status} ${parsed.error.code || ''}: ${parsed.error.message}`.trim();
        }
      } catch {
        // Keep HTTP status message without exposing raw bodies
      }
      throw new Error(errMsg);
    }

    const json = JSON.parse(text) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return json.choices?.[0]?.message?.content?.trim() || '';
  })();

  try {
    return await withTimeout(call, REQUEST_TIMEOUT_MS, model);
  } catch (err) {
    controller.abort();
    throw err;
  }
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Security headers (no wildcard CORS)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// ---------------- HEALTH ----------------
app.get('/api/health', (_req, res) => {
  res.json({ online: true });
});

// ---------------- AUTHENTICATION ----------------
app.get('/api/auth/me', (req: AuthedRequest, res) => {
  const user = resolveRequestUser(req);
  res.json({ user });
});

app.post('/api/auth/signup', (req, res) => {
  if (!checkAuthRateLimit(req, res)) return;
  const email = cleanStr(req.body?.email, 180).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const displayName = cleanStr(req.body?.displayName, 120) || email.split('@')[0] || 'User';

  if (!email || !EMAIL_RE.test(email)) {
    res.status(400).json({ error: 'INVALID_EMAIL', message: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 6 || password.length > 128) {
    res.status(400).json({ error: 'WEAK_PASSWORD', message: 'Password must be at least 6 characters long.' });
    return;
  }

  const store = readStore();
  if (store.users.some((u) => u.email === email)) {
    res.status(409).json({
      error: 'EMAIL_EXISTS',
      message: 'An account already exists with this email. Try logging in instead.',
    });
    return;
  }

  const uid = makeId('usr');
  const { salt, hash } = hashPassword(password);
  const user: StoredUser = {
    uid,
    email,
    displayName,
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: new Date().toISOString(),
  };
  store.users.push(user);
  writeStore(store);

  const token = signSessionToken(uid);
  setSessionCookie(req, res, token);
  res.status(201).json({ user: toPublicUser(user), token });
});

app.post('/api/auth/login', (req, res) => {
  if (!checkAuthRateLimit(req, res)) return;
  const email = cleanStr(req.body?.email, 180).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !EMAIL_RE.test(email) || !password) {
    res.status(400).json({
      error: 'INVALID_CREDENTIALS',
      message: 'Please enter a valid email and password.',
    });
    return;
  }

  const store = readStore();
  const found = store.users.find((u) => u.email === email);
  if (!found || !verifyPassword(password, found.passwordSalt, found.passwordHash)) {
    res.status(401).json({
      error: 'INVALID_CREDENTIALS',
      message: 'Invalid email or password. Please check your details and try again.',
    });
    return;
  }

  const token = signSessionToken(found.uid);
  setSessionCookie(req, res, token);
  res.json({ user: toPublicUser(found), token });
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.post('/api/auth/reset-password', (req, res) => {
  if (!checkAuthRateLimit(req, res)) return;
  const email = cleanStr(req.body?.email, 180).toLowerCase();
  if (!email || !EMAIL_RE.test(email)) {
    res.status(400).json({ error: 'INVALID_EMAIL', message: 'Please enter a valid email address.' });
    return;
  }
  res.json({
    ok: true,
    message:
      'Password reset emails are unavailable while external email sign-in is disabled. Please create a new account or sign in with your saved password.',
  });
});

// ---------------- PERSONAL WORKSPACE API ----------------
app.get('/api/personal/profile', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const store = readStore();
  const bucket = store.personal[uid];
  res.json({ profile: bucket?.profile || null });
});

app.put('/api/personal/profile', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const body = req.body || {};
  const displayName = cleanStr(body.displayName, 120);
  if (!displayName) {
    res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Display name is required.' });
    return;
  }

  const store = readStore();
  const bucket = getBucket(store, 'personal', uid);
  const now = new Date().toISOString();
  const profile: Rec = {
    ownerId: uid,
    displayName,
    language: cleanStr(body.language, 16, 'en'),
    currency: cleanStr(body.currency, 10, 'INR'),
    preferSimpleMode: Boolean(body.preferSimpleMode),
    createdAt: bucket.profile?.createdAt || now,
    updatedAt: now,
  };
  bucket.profile = profile;
  writeStore(store);
  res.json({ profile });
});

app.get('/api/personal/workspace', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const store = readStore();
  const bucket = getBucket(store, 'personal', uid);
  const transactions = [...getCollection(bucket, 'transactions')].sort((a, b) =>
    String(b.date || '').localeCompare(String(a.date || ''))
  );
  const bills = [...getCollection(bucket, 'bills')].sort((a, b) =>
    String(a.dueDate || '').localeCompare(String(b.dueDate || ''))
  );
  const recurring = [...getCollection(bucket, 'recurring')].sort((a, b) =>
    String(a.nextDueDate || '').localeCompare(String(b.nextDueDate || ''))
  );
  const orliMessages = [...getCollection(bucket, 'orliMessages')].sort((a, b) =>
    String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
  );

  res.json({
    transactions,
    budgets: getCollection(bucket, 'budgets'),
    goals: getCollection(bucket, 'goals'),
    bills,
    recurring,
    orliMessages,
  });
});

app.post('/api/personal/bills/:id/pay', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const billId = validateId(req.params.id);
  if (!billId) {
    res.status(400).json({ error: 'INVALID_ID', message: 'Invalid bill ID.' });
    return;
  }
  const store = readStore();
  const bucket = getBucket(store, 'personal', uid);
  const bills = getCollection(bucket, 'bills');
  const bill = bills.find((b) => b.id === billId && b.ownerId === uid);
  if (!bill) {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Bill not found.' });
    return;
  }
  if (bill.status === 'paid' && bill.paymentTxId) {
    res.status(409).json({ error: 'ALREADY_PAID', message: 'This bill is already marked paid.' });
    return;
  }
  const txId = makeId('ptx');
  const date = todayIso();
  const now = new Date().toISOString();
  const paymentMode = cleanStr(req.body?.paymentMode, 20, 'UPI');

  getCollection(bucket, 'transactions').push({
    id: txId,
    ownerId: uid,
    type: 'expense',
    amount: Math.round(cleanNum(bill.amount, 0)),
    category: cleanStr(bill.category, 60, 'Bills'),
    description: `Bill paid: ${cleanStr(bill.title, 140)}`.slice(0, 200),
    date,
    paymentMode,
    linkedBillId: billId,
    createdAt: now,
    updatedAt: now,
  });
  bill.status = 'paid';
  bill.paymentTxId = txId;
  bill.updatedAt = now;
  writeStore(store);
  res.json({ txId, date });
});

app.post('/api/personal/bills/:id/reverse', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const billId = validateId(req.params.id);
  if (!billId) {
    res.status(400).json({ error: 'INVALID_ID', message: 'Invalid bill ID.' });
    return;
  }
  const store = readStore();
  const bucket = getBucket(store, 'personal', uid);
  const bill = getCollection(bucket, 'bills').find((b) => b.id === billId && b.ownerId === uid);
  if (!bill) {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Bill not found.' });
    return;
  }
  if (bill.paymentTxId) {
    const txs = getCollection(bucket, 'transactions');
    bucket.collections.transactions = txs.filter(
      (t) => !(t.id === bill.paymentTxId && t.ownerId === uid)
    );
  }
  bill.status = 'upcoming';
  bill.paymentTxId = '';
  bill.updatedAt = new Date().toISOString();
  writeStore(store);
  res.json({ ok: true });
});

app.post('/api/personal/recurring/:id/post', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const recId = validateId(req.params.id);
  if (!recId) {
    res.status(400).json({ error: 'INVALID_ID', message: 'Invalid recurring item ID.' });
    return;
  }
  const store = readStore();
  const bucket = getBucket(store, 'personal', uid);
  const rec = getCollection(bucket, 'recurring').find((r) => r.id === recId && r.ownerId === uid);
  if (!rec) {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Recurring item not found.' });
    return;
  }
  const txId = makeId('ptx');
  const date = todayIso();
  const nextDueDate = nextRecurringDate(cleanStr(rec.nextDueDate, 20, date), cleanStr(rec.frequency, 20, 'monthly'));
  const now = new Date().toISOString();
  const tx: Rec = {
    id: txId,
    ownerId: uid,
    type: rec.type === 'income' ? 'income' : 'expense',
    amount: Math.round(cleanNum(rec.amount, 0)),
    category: cleanStr(rec.category, 60, 'General'),
    description: `${cleanStr(rec.title, 120)} (${cleanStr(rec.frequency, 20)})`.slice(0, 200),
    date,
    paymentMode: cleanStr(rec.paymentMode, 20, 'UPI'),
    linkedRecurringId: recId,
    createdAt: now,
    updatedAt: now,
  };
  getCollection(bucket, 'transactions').push(tx);
  rec.lastPostedDate = date;
  rec.nextDueDate = nextDueDate;
  rec.updatedAt = now;
  writeStore(store);
  res.json({ tx, nextDueDate });
});

app.post('/api/personal/c/:collection', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const col = req.params.collection;
  if (!PERSONAL_COLLECTIONS.has(col)) {
    res.status(400).json({ error: 'INVALID_COLLECTION', message: 'Unknown Personal collection.' });
    return;
  }
  const body = req.body && typeof req.body === 'object' ? (req.body as Rec) : {};
  const id = typeof body.id === 'string' && SAFE_ID_RE.test(body.id) ? body.id : makeId(col.slice(0, 3));
  const now = new Date().toISOString();
  const record: Rec = {
    ...body,
    id,
    ownerId: uid,
    createdAt: now,
    updatedAt: now,
  };
  if (col === 'orliMessages') {
    record.workspace = 'personal';
    record.text = cleanStr(body.text, 4000);
  }
  const store = readStore();
  const bucket = getBucket(store, 'personal', uid);
  getCollection(bucket, col).push(record);
  writeStore(store);
  res.status(201).json({ record });
});

app.patch('/api/personal/c/:collection/:id', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const col = req.params.collection;
  const id = validateId(req.params.id);
  if (!PERSONAL_COLLECTIONS.has(col) || !id) {
    res.status(400).json({ error: 'INVALID_REQUEST', message: 'Invalid Personal collection or ID.' });
    return;
  }
  const store = readStore();
  const bucket = getBucket(store, 'personal', uid);
  const list = getCollection(bucket, col);
  const idx = list.findIndex((item) => item.id === id && item.ownerId === uid);
  if (idx === -1) {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Record not found.' });
    return;
  }
  const patch = req.body && typeof req.body === 'object' ? (req.body as Rec) : {};
  const updated: Rec = {
    ...list[idx],
    ...patch,
    id,
    ownerId: uid,
    updatedAt: new Date().toISOString(),
  };
  list[idx] = updated;
  writeStore(store);
  res.json({ record: updated });
});

app.delete('/api/personal/c/:collection/:id', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const col = req.params.collection;
  const id = validateId(req.params.id);
  if (!PERSONAL_COLLECTIONS.has(col) || !id) {
    res.status(400).json({ error: 'INVALID_REQUEST', message: 'Invalid Personal collection or ID.' });
    return;
  }
  const store = readStore();
  const bucket = getBucket(store, 'personal', uid);
  bucket.collections[col] = getCollection(bucket, col).filter(
    (item) => !(item.id === id && item.ownerId === uid)
  );
  writeStore(store);
  res.json({ ok: true });
});

app.delete('/api/personal/workspace', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const store = readStore();
  delete store.personal[uid];
  writeStore(store);
  res.json({ ok: true });
});

// ---------------- BUSINESS WORKSPACE API ----------------
app.get('/api/business/profile', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const store = readStore();
  const bucket = store.business[uid];
  res.json({ profile: bucket?.profile || null });
});

app.put('/api/business/profile', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const body = req.body || {};
  const profileInput = body.profile && typeof body.profile === 'object' ? (body.profile as Rec) : (body as Rec);
  const name = cleanStr(profileInput.name, 140);
  if (!name) {
    res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Business name is required.' });
    return;
  }

  const store = readStore();
  const bucket = getBucket(store, 'business', uid);
  const isCreate = Boolean(body.isCreate) || !bucket.profile;
  const now = new Date().toISOString();
  const levelRaw = cleanStr(profileInput.level, 20, 'shop');
  const level = levelRaw === 'business' || levelRaw === 'enterprise' ? levelRaw : 'shop';

  const profile: Rec = {
    ownerId: uid,
    name,
    category: cleanStr(profileInput.category, 40, 'Kirana'),
    level,
    currency: cleanStr(profileInput.currency, 10, 'INR'),
    language: cleanStr(profileInput.language, 16, 'en'),
    phone: cleanStr(profileInput.phone, 30),
    gstin: cleanStr(profileInput.gstin, 20).toUpperCase(),
    address: cleanStr(profileInput.address, 240),
    createdAt: bucket.profile?.createdAt || now,
    updatedAt: now,
  };
  bucket.profile = profile;

  if (isCreate) {
    const initialLocations = Array.isArray(body.initialLocations) ? body.initialLocations : [];
    const locs = getCollection(bucket, 'locations');
    for (const locName of initialLocations.filter(Boolean).slice(0, 10)) {
      locs.push({
        id: makeId('loc'),
        ownerId: uid,
        name: cleanStr(locName, 140),
        address: profile.address,
        manager: 'Owner',
        createdAt: now,
        updatedAt: now,
      });
    }
    const initialDepartments = Array.isArray(body.initialDepartments) ? body.initialDepartments : [];
    const depts = getCollection(bucket, 'departments');
    for (const deptName of initialDepartments.filter(Boolean).slice(0, 10)) {
      const cleanDept = cleanStr(deptName, 140);
      depts.push({
        id: makeId('dep'),
        ownerId: uid,
        name: cleanDept,
        code: cleanDept.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase() || 'GEN',
        head: 'Owner',
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  writeStore(store);
  res.json({ profile });
});

app.get('/api/business/workspace', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const store = readStore();
  const bucket = getBucket(store, 'business', uid);
  const invoices = [...getCollection(bucket, 'invoices')].sort((a, b) =>
    String(b.date || '').localeCompare(String(a.date || ''))
  );
  const expenses = [...getCollection(bucket, 'expenses')].sort((a, b) =>
    String(b.date || '').localeCompare(String(a.date || ''))
  );
  const movements = [...getCollection(bucket, 'inventoryMovements')].sort((a, b) =>
    String(b.date || '').localeCompare(String(a.date || ''))
  );
  const khataEntries = [...getCollection(bucket, 'khataEntries')].sort((a, b) =>
    String(b.date || '').localeCompare(String(a.date || ''))
  );
  const supplierBills = [...getCollection(bucket, 'supplierBills')].sort((a, b) =>
    String(a.dueDate || '').localeCompare(String(b.dueDate || ''))
  );
  const orliMessages = [...getCollection(bucket, 'orliMessages')].sort((a, b) =>
    String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
  );

  res.json({
    products: getCollection(bucket, 'products'),
    movements,
    customers: getCollection(bucket, 'customers'),
    khataEntries,
    suppliers: getCollection(bucket, 'suppliers'),
    supplierBills,
    invoices,
    expenses,
    locations: getCollection(bucket, 'locations'),
    stockTransfers: getCollection(bucket, 'stockTransfers'),
    purchaseOrders: getCollection(bucket, 'purchaseOrders'),
    staff: getCollection(bucket, 'staff'),
    budgets: getCollection(bucket, 'budgets'),
    reconciliations: getCollection(bucket, 'reconciliations'),
    departments: getCollection(bucket, 'departments'),
    approvals: getCollection(bucket, 'approvals'),
    auditLogs: getCollection(bucket, 'auditLogs'),
    orliMessages,
  });
});

app.post('/api/business/inventory-movements', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const body = req.body || {};
  const productId = validateId(cleanStr(body.productId, 128));
  if (!productId) {
    res.status(400).json({ error: 'INVALID_ID', message: 'Invalid product ID.' });
    return;
  }
  const store = readStore();
  const bucket = getBucket(store, 'business', uid);
  const prod = getCollection(bucket, 'products').find((p) => p.id === productId && p.ownerId === uid);
  if (!prod) {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Product no longer exists.' });
    return;
  }
  const delta = cleanNum(body.quantityDelta, 0);
  const nextStock = cleanNum(prod.stock, 0) + delta;
  if (nextStock < 0) {
    res.status(400).json({
      error: 'INSUFFICIENT_STOCK',
      message: `Stock cannot go below zero. Current stock: ${prod.stock} ${prod.unit}.`,
    });
    return;
  }
  const now = new Date().toISOString();
  const type = cleanStr(body.type, 30, 'adjustment');
  const reason = cleanStr(body.reason, 200, type);
  prod.stock = nextStock;
  prod.updatedAt = now;
  getCollection(bucket, 'inventoryMovements').push({
    id: makeId('mov'),
    ownerId: uid,
    productId,
    productName: prod.name,
    type,
    quantityDelta: delta,
    reason,
    date: cleanStr(body.date, 20, todayIso()),
    locationId: cleanStr(prod.locationId, 80, 'main'),
    createdAt: now,
    updatedAt: now,
  });
  appendAuditRecord(
    bucket,
    uid,
    cleanStr(body.actorName, 120, req.user!.displayName),
    type,
    'inventory',
    productId,
    `${prod.name}: ${delta >= 0 ? '+' : ''}${delta} (${reason})`
  );
  writeStore(store);
  res.json({ ok: true, stock: nextStock });
});

app.post('/api/business/sales', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const body = req.body || {};
  const items = Array.isArray(body.items) ? body.items : [];
  if (items.length === 0) {
    res.status(400).json({ error: 'EMPTY_CART', message: 'Cart is empty.' });
    return;
  }
  const paymentMode = cleanStr(body.paymentMode, 20, 'Cash');
  const isCredit = paymentMode === 'Credit';
  const customerId = cleanStr(body.customerId, 128);
  const date = cleanStr(body.date, 20, todayIso());
  const locationId = cleanStr(body.locationId, 80, 'main');
  const department = cleanStr(body.department, 80, 'General');
  const actorName = cleanStr(body.actorName, 120, req.user!.displayName);

  const store = readStore();
  const bucket = getBucket(store, 'business', uid);
  const products = getCollection(bucket, 'products');
  const customers = getCollection(bucket, 'customers');

  const cust = isCredit && customerId ? customers.find((c) => c.id === customerId && c.ownerId === uid) : null;
  if (isCredit && !cust) {
    res.status(400).json({
      error: 'CUSTOMER_REQUIRED',
      message: 'Select a valid customer account for a credit sale.',
    });
    return;
  }

  const resolvedLines: Array<{ prod: Rec; qty: number; lineTotal: number; unitCost: number }> = [];
  let subtotal = 0;
  let cogsTotal = 0;
  let hasCompleteCost = true;

  for (const item of items) {
    const pid = validateId(cleanStr(item?.productId, 128));
    const qty = cleanNum(item?.quantity, 0);
    if (!pid || qty <= 0) {
      res.status(400).json({ error: 'INVALID_ITEM', message: 'Invalid product or quantity in cart.' });
      return;
    }
    const prod = products.find((p) => p.id === pid && p.ownerId === uid);
    if (!prod) {
      res.status(404).json({ error: 'PRODUCT_NOT_FOUND', message: 'A product in your cart was removed.' });
      return;
    }
    const avail = cleanNum(prod.stock, 0);
    if (qty > avail) {
      res.status(400).json({
        error: 'INSUFFICIENT_STOCK',
        message: `Insufficient stock for ${prod.name} (available: ${avail} ${prod.unit}).`,
      });
      return;
    }
    const sellingPrice = cleanNum(prod.sellingPrice, 0);
    const unitCost = cleanNum(prod.costPrice, 0);
    const lineTotal = Math.round(sellingPrice * qty * 100) / 100;
    if (unitCost <= 0) hasCompleteCost = false;
    subtotal += lineTotal;
    cogsTotal += unitCost * qty;
    resolvedLines.push({ prod, qty, lineTotal, unitCost });
  }

  const discount = Math.min(subtotal, cleanPositiveRound(body.discount));
  const totalAmount = Math.round((subtotal - discount) * 100) / 100;
  const paidAmount = isCredit ? 0 : totalAmount;
  const status = isCredit ? 'issued' : 'paid';
  const invId = makeId('inv');
  const invNo = `INV-${Math.floor(1000 + Math.random() * 8999)}`;
  const now = new Date().toISOString();

  const lineItems = resolvedLines.map(({ prod, qty, lineTotal, unitCost }) => {
    prod.stock = cleanNum(prod.stock, 0) - qty;
    prod.updatedAt = now;
    getCollection(bucket, 'inventoryMovements').push({
      id: makeId('mov'),
      ownerId: uid,
      productId: prod.id,
      productName: prod.name,
      type: 'sale',
      quantityDelta: -qty,
      reason: `Invoice ${invNo}`,
      date,
      locationId: cleanStr(prod.locationId, 80, locationId),
      refId: invId,
      createdAt: now,
      updatedAt: now,
    });
    return {
      productId: prod.id,
      name: prod.name,
      quantity: qty,
      unitPrice: cleanNum(prod.sellingPrice, 0),
      unitCost,
      total: lineTotal,
    };
  });

  if (isCredit && cust) {
    cust.outstandingDue = Math.round((cleanNum(cust.outstandingDue, 0) + totalAmount) * 100) / 100;
    cust.lastActivityDate = date;
    cust.updatedAt = now;
    getCollection(bucket, 'khataEntries').push({
      id: makeId('kh'),
      ownerId: uid,
      customerId: cust.id,
      customerName: cust.name,
      type: 'credit',
      amount: totalAmount,
      paymentMode: 'Credit',
      date,
      note: `Credit invoice ${invNo}`,
      invoiceId: invId,
      createdAt: now,
      updatedAt: now,
    });
  }

  const invoice: Rec = {
    id: invId,
    ownerId: uid,
    invoiceNumber: invNo,
    customerName: cust ? cust.name : `Walk-in (${paymentMode})`,
    date,
    dueDate: date,
    subtotal: Math.round(subtotal * 100) / 100,
    discount,
    totalAmount,
    paidAmount,
    cogsTotal: Math.round(cogsTotal * 100) / 100,
    hasCompleteCost,
    status,
    paymentMode,
    lineItems,
    locationId,
    department,
    reconciled: !isCredit,
    createdAt: now,
    updatedAt: now,
  };
  if (cust) {
    invoice.customerId = cust.id;
    if (cust.phone) invoice.customerPhone = cust.phone;
  }

  getCollection(bucket, 'invoices').push(invoice);
  appendAuditRecord(bucket, uid, actorName, 'sale', 'invoice', invId, `Completed ${invNo} (${paymentMode}) total ₹${Math.round(totalAmount)}`);
  writeStore(store);
  res.status(201).json({ invoice });
});

app.post('/api/business/khata-entries', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const body = req.body || {};
  const customerId = validateId(cleanStr(body.customerId, 128));
  const type = body.type === 'repayment' ? 'repayment' : 'credit';
  const amt = cleanPositiveRound(body.amount);
  if (!customerId || amt <= 0) {
    res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Valid customer and positive amount are required.' });
    return;
  }
  const store = readStore();
  const bucket = getBucket(store, 'business', uid);
  const cust = getCollection(bucket, 'customers').find((c) => c.id === customerId && c.ownerId === uid);
  if (!cust) {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Customer not found.' });
    return;
  }
  const currentDue = cleanNum(cust.outstandingDue, 0);
  if (type === 'repayment' && amt > currentDue) {
    res.status(400).json({
      error: 'EXCEEDS_DUE',
      message: `Repayment exceeds outstanding due (₹${currentDue}).`,
    });
    return;
  }
  const nextDue =
    type === 'credit'
      ? Math.round((currentDue + amt) * 100) / 100
      : Math.max(0, Math.round((currentDue - amt) * 100) / 100);
  const date = cleanStr(body.date, 20, todayIso());
  const now = new Date().toISOString();
  cust.outstandingDue = nextDue;
  cust.lastActivityDate = date;
  cust.updatedAt = now;
  getCollection(bucket, 'khataEntries').push({
    id: makeId('kh'),
    ownerId: uid,
    customerId,
    customerName: cust.name,
    type,
    amount: amt,
    paymentMode: type === 'repayment' ? cleanStr(body.paymentMode, 20, 'Cash') : 'Credit',
    date,
    note: cleanStr(body.note, 200),
    createdAt: now,
    updatedAt: now,
  });
  appendAuditRecord(bucket, uid, cleanStr(body.actorName, 120, req.user!.displayName), type, 'khata', customerId, `${cust.name}: ${type} ₹${amt}`);
  writeStore(store);
  res.json({ ok: true, outstandingDue: nextDue });
});

app.post('/api/business/supplier-bills/:id/pay', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const billId = validateId(req.params.id);
  const amt = cleanPositiveRound(req.body?.paymentAmount);
  if (!billId || amt <= 0) {
    res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Payment amount must be greater than zero.' });
    return;
  }
  const store = readStore();
  const bucket = getBucket(store, 'business', uid);
  const bill = getCollection(bucket, 'supplierBills').find((b) => b.id === billId && b.ownerId === uid);
  if (!bill) {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Supplier bill not found.' });
    return;
  }
  const total = cleanNum(bill.totalAmount, 0);
  const paid = cleanNum(bill.paidAmount, 0);
  const remaining = Math.round((total - paid) * 100) / 100;
  if (amt > remaining) {
    res.status(400).json({
      error: 'EXCEEDS_BALANCE',
      message: `Amount exceeds remaining payable balance (₹${remaining}).`,
    });
    return;
  }
  const nextPaid = Math.round((paid + amt) * 100) / 100;
  const status = nextPaid >= total ? 'paid' : 'partial';
  bill.paidAmount = nextPaid;
  bill.status = status;
  bill.updatedAt = new Date().toISOString();
  appendAuditRecord(
    bucket,
    uid,
    cleanStr(req.body?.actorName, 120, req.user!.displayName),
    'payment',
    'supplierBill',
    billId,
    `Paid ₹${amt} toward ${bill.supplierName} (${bill.referenceNo}) → ${status}`
  );
  writeStore(store);
  res.json({ ok: true, paidAmount: nextPaid, status });
});

app.post('/api/business/stock-transfers', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const body = req.body || {};
  const productId = validateId(cleanStr(body.productId, 128));
  const qty = cleanNum(body.quantity, 0);
  if (!productId || qty <= 0) {
    res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Valid product and positive quantity required.' });
    return;
  }
  const store = readStore();
  const bucket = getBucket(store, 'business', uid);
  const prod = getCollection(bucket, 'products').find((p) => p.id === productId && p.ownerId === uid);
  if (!prod) {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Product not found.' });
    return;
  }
  if (qty > cleanNum(prod.stock, 0)) {
    res.status(400).json({
      error: 'INSUFFICIENT_STOCK',
      message: `Transfer quantity must be between 1 and ${prod.stock}.`,
    });
    return;
  }
  const tid = makeId('trf');
  const fromLocationId = cleanStr(body.fromLocationId, 80, 'main');
  const toLocationId = cleanStr(body.toLocationId, 80, 'main');
  const now = new Date().toISOString();
  getCollection(bucket, 'stockTransfers').push({
    id: tid,
    ownerId: uid,
    productId,
    productName: prod.name,
    fromLocationId,
    toLocationId,
    quantity: qty,
    date: todayIso(),
    note: cleanStr(body.note, 200),
    createdAt: now,
    updatedAt: now,
  });
  appendAuditRecord(
    bucket,
    uid,
    cleanStr(body.actorName, 120, req.user!.displayName),
    'transfer',
    'stockTransfer',
    tid,
    `Transferred ${qty} ${prod.name} (${fromLocationId} → ${toLocationId})`
  );
  writeStore(store);
  res.status(201).json({ ok: true, id: tid });
});

app.post('/api/business/purchase-orders/:id/receive', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const poId = validateId(req.params.id);
  if (!poId) {
    res.status(400).json({ error: 'INVALID_ID', message: 'Invalid purchase order ID.' });
    return;
  }
  const store = readStore();
  const bucket = getBucket(store, 'business', uid);
  const po = getCollection(bucket, 'purchaseOrders').find((p) => p.id === poId && p.ownerId === uid);
  if (!po) {
    res.status(404).json({ error: 'NOT_FOUND', message: 'PO not found.' });
    return;
  }
  if (po.status === 'received') {
    res.status(409).json({ error: 'ALREADY_RECEIVED', message: 'PO already received.' });
    return;
  }
  const now = new Date().toISOString();
  const qty = cleanNum(po.quantity, 0);
  const prod = getCollection(bucket, 'products').find((p) => p.id === po.productId && p.ownerId === uid);
  if (prod) {
    prod.stock = cleanNum(prod.stock, 0) + qty;
    prod.updatedAt = now;
  }
  po.status = 'received';
  po.updatedAt = now;
  getCollection(bucket, 'inventoryMovements').push({
    id: makeId('mov'),
    ownerId: uid,
    productId: po.productId,
    productName: po.productName,
    type: 'purchase',
    quantityDelta: qty,
    reason: `Received ${po.poNumber}`,
    date: todayIso(),
    locationId: cleanStr(po.locationId, 80, 'main'),
    refId: poId,
    createdAt: now,
    updatedAt: now,
  });
  appendAuditRecord(
    bucket,
    uid,
    cleanStr(req.body?.actorName, 120, req.user!.displayName),
    'receive_po',
    'purchaseOrder',
    poId,
    `Received ${po.poNumber}: +${qty} ${po.productName}`
  );
  writeStore(store);
  res.json({ ok: true });
});

app.post('/api/business/approvals/:id/decide', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const approvalId = validateId(req.params.id);
  const decision = req.body?.decision === 'rejected' ? 'rejected' : 'approved';
  const decisionNote = cleanStr(req.body?.decisionNote, 200);
  if (!approvalId) {
    res.status(400).json({ error: 'INVALID_ID', message: 'Invalid approval ID.' });
    return;
  }
  const store = readStore();
  const bucket = getBucket(store, 'business', uid);
  const apr = getCollection(bucket, 'approvals').find((a) => a.id === approvalId && a.ownerId === uid);
  if (!apr) {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Approval request not found.' });
    return;
  }
  apr.status = decision;
  apr.decisionNote = decisionNote;
  apr.decidedAt = todayIso();
  apr.updatedAt = new Date().toISOString();
  appendAuditRecord(
    bucket,
    uid,
    cleanStr(req.body?.actorName, 120, req.user!.displayName),
    decision,
    'approval',
    approvalId,
    `Marked approval ${decision}: ${decisionNote}`
  );
  writeStore(store);
  res.json({ ok: true });
});

app.post('/api/business/c/:collection', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const col = req.params.collection;
  if (!BUSINESS_COLLECTIONS.has(col)) {
    res.status(400).json({ error: 'INVALID_COLLECTION', message: 'Unknown Business collection.' });
    return;
  }
  const body = req.body && typeof req.body === 'object' ? (req.body as Rec) : {};
  const auditMeta = body._audit && typeof body._audit === 'object' ? (body._audit as Rec) : null;
  const recordInput: Rec = { ...body };
  delete recordInput._audit;
  delete recordInput._openingMovement;

  const id = typeof recordInput.id === 'string' && SAFE_ID_RE.test(recordInput.id)
    ? recordInput.id
    : makeId(col.slice(0, 3));
  const now = new Date().toISOString();
  const record: Rec = {
    ...recordInput,
    id,
    ownerId: uid,
    createdAt: now,
    updatedAt: now,
  };
  if (col === 'orliMessages') {
    record.workspace = 'business';
    record.text = cleanStr(recordInput.text, 4000);
  }

  const store = readStore();
  const bucket = getBucket(store, 'business', uid);
  getCollection(bucket, col).push(record);

  if (col === 'products' && cleanNum(record.stock, 0) > 0) {
    getCollection(bucket, 'inventoryMovements').push({
      id: makeId('mov'),
      ownerId: uid,
      productId: id,
      productName: cleanStr(record.name, 120),
      type: 'purchase',
      quantityDelta: cleanNum(record.stock, 0),
      reason: 'Opening stock recorded',
      date: todayIso(),
      locationId: cleanStr(record.locationId, 80, 'main'),
      createdAt: now,
      updatedAt: now,
    });
  }

  if (auditMeta) {
    appendAuditRecord(
      bucket,
      uid,
      cleanStr(auditMeta.actorName, 120, req.user!.displayName),
      cleanStr(auditMeta.action, 60, 'create'),
      cleanStr(auditMeta.entityType, 60, col),
      id,
      cleanStr(auditMeta.summary, 300, `Updated ${col}`)
    );
  }

  writeStore(store);
  res.status(201).json({ record });
});

app.patch('/api/business/c/:collection/:id', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const col = req.params.collection;
  const id = validateId(req.params.id);
  if (!BUSINESS_COLLECTIONS.has(col) || !id) {
    res.status(400).json({ error: 'INVALID_REQUEST', message: 'Invalid Business collection or ID.' });
    return;
  }
  const store = readStore();
  const bucket = getBucket(store, 'business', uid);
  const list = getCollection(bucket, col);
  const idx = list.findIndex((item) => item.id === id && item.ownerId === uid);
  if (idx === -1) {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Record not found.' });
    return;
  }
  const body = req.body && typeof req.body === 'object' ? (req.body as Rec) : {};
  const auditMeta = body._audit && typeof body._audit === 'object' ? (body._audit as Rec) : null;
  const patch: Rec = { ...body };
  delete patch._audit;

  const updated: Rec = {
    ...list[idx],
    ...patch,
    id,
    ownerId: uid,
    updatedAt: new Date().toISOString(),
  };
  list[idx] = updated;

  if (auditMeta) {
    appendAuditRecord(
      bucket,
      uid,
      cleanStr(auditMeta.actorName, 120, req.user!.displayName),
      cleanStr(auditMeta.action, 60, 'update'),
      cleanStr(auditMeta.entityType, 60, col),
      id,
      cleanStr(auditMeta.summary, 300, `Updated ${col}`)
    );
  }

  writeStore(store);
  res.json({ record: updated });
});

app.delete('/api/business/c/:collection/:id', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const col = req.params.collection;
  const id = validateId(req.params.id);
  if (!BUSINESS_COLLECTIONS.has(col) || !id) {
    res.status(400).json({ error: 'INVALID_REQUEST', message: 'Invalid Business collection or ID.' });
    return;
  }
  const store = readStore();
  const bucket = getBucket(store, 'business', uid);
  bucket.collections[col] = getCollection(bucket, col).filter(
    (item) => !(item.id === id && item.ownerId === uid)
  );
  writeStore(store);
  res.json({ ok: true });
});

app.delete('/api/business/workspace', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const store = readStore();
  delete store.business[uid];
  writeStore(store);
  res.json({ ok: true });
});

// ---------------- GROQ AI (ORLI) ----------------
app.get('/api/orli/status', (_req, res) => {
  const hasKey = Boolean(getGroqApiKey());
  res.json({
    liveAiAvailable: hasKey,
    provider: 'groq',
    model: hasKey ? GROQ_PRIMARY_MODEL : null,
  });
});

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface OrliChatRequestBody {
  workspace: 'personal' | 'business';
  question: string;
  language?: string;
  history?: ChatTurn[];
  contextSummary: Record<string, unknown>;
}

app.post('/api/orli/chat', requireAuth, async (req: AuthedRequest, res) => {
  const apiKey = getGroqApiKey();
  if (!apiKey) {
    res.status(503).json({
      liveAiAvailable: false,
      provider: 'groq',
      error: 'GROQ_NOT_CONFIGURED',
      message: 'Live Groq AI is not configured on the server. Add GROQ_API_KEY in Settings > Secrets.',
    });
    return;
  }

  const body = req.body as Partial<OrliChatRequestBody>;
  if (
    !body ||
    typeof body.question !== 'string' ||
    !body.question.trim() ||
    (body.workspace !== 'personal' && body.workspace !== 'business') ||
    typeof body.contextSummary !== 'object' ||
    body.contextSummary === null
  ) {
    res.status(400).json({
      error: 'INVALID_REQUEST',
      message: 'Valid workspace (personal or business), question, and ledger context are required.',
    });
    return;
  }

  const workspace = body.workspace;
  const safeQuestion = body.question.trim().slice(0, 800);
  const rawLang = typeof body.language === 'string' ? body.language.trim().slice(0, 16) : 'en';
  const language = /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,4})?$/.test(rawLang) ? rawLang : 'en';
  const safeHistory = Array.isArray(body.history)
    ? body.history
        .slice(-6)
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string')
        .map((m) => `${m.role === 'user' ? 'User' : 'Orli'}: ${m.text.slice(0, 400)}`)
        .join('\n')
    : '';

  let contextJson = '{}';
  try {
    contextJson = JSON.stringify(body.contextSummary).slice(0, 12000);
  } catch {
    contextJson = '{}';
  }

  const systemInstruction = [
    'You are Orli, the calm, precise financial assistant inside VELYO.LEDGER.',
    `Active workspace: ${workspace}.`,
    language === 'en'
      ? 'Respond in clear, plain English using Indian rupees (₹) and Indian number formatting (e.g., ₹1,24,500).'
      : `Respond in clear, natural language matching BCP 47 code "${language}" (keeping proper nouns, business names, and currency figures accurate).`,
    'Strict truthfulness rules:',
    '- Use ONLY the numbers present in the provided ledger context JSON. Do not invent transactions, balances, or supplier bills.',
    '- Separate exact recorded FACTS from calculated ESTIMATES (label assumptions clearly in basis).',
    '- Strictly stay inside the active workspace. Never reference, compare, or ask for data from the other workspace.',
    '- If the ledger has zero entries, explain clearly what the user should add first.',
    '- Never claim to move real money, send payments, or connect to live banks.',
    '- Keep answer concise (2–4 crisp sentences).',
    '- Only set proposedEntry.hasProposal=true if the user asks to log/record/add a specific transaction with an amount.',
    'Respond ONLY with a valid JSON object matching this exact schema:',
    '{"answer":"string","facts":[{"label":"string","value":"string"}],"estimates":[{"label":"string","value":"string","basis":"string"}],"missingInfo":["string"],"proposedEntry":{"hasProposal":boolean,"workspace":"personal"|"business","type":"income"|"expense"|"sale"|"operating_cost","amount":number,"category":"string","description":"string","date":"YYYY-MM-DD","paymentMode":"Cash"|"UPI"|"Bank"|"Credit"}}',
  ].join('\n');

  const userPrompt = [
    'LEDGER CONTEXT (recorded data for active workspace):',
    contextJson,
    safeHistory ? `\nRECENT CONVERSATION:\n${safeHistory}` : '',
    `\nUSER QUESTION: ${safeQuestion}`,
  ].join('\n');

  const models = [GROQ_PRIMARY_MODEL, GROQ_FALLBACK_MODEL];
  let lastErr: unknown = null;

  for (const model of models) {
    try {
      const raw = await runGroqCompletion(apiKey, model, systemInstruction, userPrompt);
      const payload = parseOrliJson(raw, workspace);
      res.json({
        source: 'groq',
        provider: 'groq',
        model,
        payload,
      });
      return;
    } catch (err: unknown) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`Orli Groq API error (${model}):`, msg);
      const info = classifyUpstreamError(err);
      if (info.code === 'AI_AUTH_ERROR') {
        res.status(info.status).json({ source: 'error', error: info.code, message: info.message });
        return;
      }
    }
  }

  const info = classifyUpstreamError(lastErr);
  res.status(info.status).json({
    source: 'error',
    error: info.code,
    message: info.message,
  });
});

app.post('/api/orli/investigate', requireAuth, async (req: AuthedRequest, res) => {
  const apiKey = getGroqApiKey();
  if (!apiKey) {
    res.status(503).json({
      liveAiAvailable: false,
      provider: 'groq',
      error: 'GROQ_NOT_CONFIGURED',
      message: 'Live Groq AI is not configured on the server. Add GROQ_API_KEY in Settings > Secrets.',
    });
    return;
  }

  const body = req.body as Partial<OrliChatRequestBody>;
  if (
    !body ||
    typeof body.question !== 'string' ||
    !body.question.trim() ||
    (body.workspace !== 'personal' && body.workspace !== 'business') ||
    typeof body.contextSummary !== 'object' ||
    body.contextSummary === null
  ) {
    res.status(400).json({
      error: 'INVALID_REQUEST',
      message: 'Valid workspace (personal or business), question, and ledger context are required.',
    });
    return;
  }

  const workspace = body.workspace;
  const safeQuestion = body.question.trim().slice(0, 800);
  const rawLang = typeof body.language === 'string' ? body.language.trim().slice(0, 16) : 'en';
  const language = /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,4})?$/.test(rawLang) ? rawLang : 'en';

  let contextJson = '{}';
  try {
    contextJson = JSON.stringify(body.contextSummary).slice(0, 14000);
  } catch {
    contextJson = '{}';
  }

  const systemInstruction = [
    'You are VEYLO Intelligence, a rigorous financial investigation assistant powered by Groq inside VELYO.LEDGER.',
    `Active workspace: ${workspace}. Never reference, compare, or infer data from the other workspace.`,
    language === 'en'
      ? 'Respond in clear, plain English using Indian rupees (₹) and Indian number formatting (e.g., ₹1,24,500).'
      : `Respond in clear, natural language matching BCP 47 code "${language}" (keeping numbers and proper nouns accurate).`,
    'Strict truthfulness rules:',
    '- Base EVERY number on the provided authorized ledger context JSON. Never invent transactions, balances, or benchmarks.',
    '- Clearly separate ACTUAL recorded facts (`actualFacts`), 30-day period comparisons (`periodComparisons`), and calculated ESTIMATES (`estimates` with explicit `basis`).',
    '- If the data is sparse or missing history for a previous period, state that honestly inside `missingInfo`.',
    '- Never claim to modify records, send payments, or access live banks.',
    '- Provide 2–3 useful, specific `followUps` the user can investigate next.',
    'Respond ONLY with a valid JSON object matching this exact schema:',
    '{"headline":"string","summary":"string","actualFacts":[{"label":"string","value":"string"}],"periodComparisons":[{"metric":"string","current":"string","previous":"string","delta":"string"}],"estimates":[{"label":"string","value":"string","basis":"string"}],"missingInfo":["string"],"followUps":["string"]}',
  ].join('\n');

  const userPrompt = [
    'AUTHORIZED LEDGER CONTEXT (active workspace only):',
    contextJson,
    `\nINVESTIGATION QUESTION: ${safeQuestion}`,
  ].join('\n');

  const models = [GROQ_PRIMARY_MODEL, GROQ_FALLBACK_MODEL];
  let lastErr: unknown = null;

  for (const model of models) {
    try {
      const raw = await runGroqCompletion(apiKey, model, systemInstruction, userPrompt);
      const investigation = parseInvestigationJson(raw);
      res.json({
        source: 'groq',
        provider: 'groq',
        model,
        investigation,
      });
      return;
    } catch (err: unknown) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`Veylo Intelligence Groq error (${model}):`, msg);
      const info = classifyUpstreamError(err);
      if (info.code === 'AI_AUTH_ERROR') {
        res.status(info.status).json({ source: 'error', error: info.code, message: info.message });
        return;
      }
    }
  }

  const info = classifyUpstreamError(lastErr);
  res.status(info.status).json({
    source: 'error',
    error: info.code,
    message: info.message,
  });
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `VELYO.LEDGER server listening on http://localhost:${PORT} (provider=groq, liveOrli=${Boolean(getGroqApiKey())}, model=${GROQ_PRIMARY_MODEL})`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
