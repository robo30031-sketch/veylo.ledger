import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<{ online: boolean; message?: string }> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { online: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return { online: false, message: 'Unable to reach database while offline.' };
    }
    // Permission denied still confirms live server round-trip succeeded.
    return { online: true };
  }
}

export function makeDocId(prefix: string): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 12) || 'doc';
  const rand = Math.random().toString(36).slice(2, 8);
  return `${safePrefix}_${Date.now().toString(36)}_${rand}`;
}

export function toFriendlyAuthError(error: unknown, language: 'en' | 'kn' = 'en'): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const msg = error instanceof Error ? error.message : String(error);

  if (code === 'auth/popup-closed-by-user') {
    return language === 'kn'
      ? 'ಸೈನ್ ಇನ್ ವಿಂಡೋ ಮುಚ್ಚಲಾಗಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
      : 'Sign-in window was closed before completing. Please try again.';
  }
  if (code === 'auth/popup-blocked') {
    return language === 'kn'
      ? 'ಬ್ರೌಸರ್ ಪಾಪ್-ಅಪ್ ನಿರ್ಬಂಧಿಸಿದೆ. ಪಾಪ್-ಅಪ್ ಅನುಮತಿಸಿ ಮತ್ತು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
      : 'Your browser blocked the sign-in popup. Allow popups for this site and retry.';
  }
  if (code === 'auth/network-request-failed') {
    return language === 'kn'
      ? 'ನೆಟ್‌ವರ್ಕ್ ದೋಷ. ನಿಮ್ಮ ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕವನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
      : 'Authentication service unreachable. Check your connection and retry.';
  }
  if (code === 'auth/operation-not-allowed') {
    return language === 'kn'
      ? 'ಈ ಸೈನ್-ಇನ್ ವಿಧಾನ ಇನ್ನೂ ಸಕ್ರಿಯವಾಗಿಲ್ಲ. ದಯವಿಟ್ಟು Google ಮೂಲಕ ಮುಂದುವರಿಯಿರಿ.'
      : 'Email/password sign-in is not enabled in the Firebase console yet. Use Google sign-in or enable Email/Password under Authentication → Sign-in method.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return language === 'kn'
      ? 'ಇಮೇಲ್ ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್ ಸರಿಯಿಲ್ಲ.'
      : 'Invalid email or password. Double-check your details or reset your password.';
  }
  if (code === 'auth/email-already-in-use') {
    return language === 'kn'
      ? 'ಈ ಇಮೇಲ್‌ನೊಂದಿಗೆ ಈಗಾಗಲೇ ಖಾತೆ ಇದೆ. ದಯವಿಟ್ಟು ಲಾಗ್ ಇನ್ ಮಾಡಿ.'
      : 'An account with this email already exists. Switch to Log in.';
  }
  if (code === 'auth/weak-password') {
    return language === 'kn'
      ? 'ಪಾಸ್‌ವರ್ಡ್ ಕನಿಷ್ಠ 6 ಅಕ್ಷರಗಳಿರಬೇಕು.'
      : 'Password should be at least 6 characters long.';
  }
  if (code === 'auth/invalid-email') {
    return language === 'kn'
      ? 'ಮಾನ್ಯವಾದ ಇಮೇಲ್ ವಿಳಾಸವನ್ನು ನಮೂದಿಸಿ.'
      : 'Enter a valid email address.';
  }
  return language === 'kn'
    ? `ದೃಢೀಕರಣ ದೋಷ: ${msg}`
    : `Authentication failed: ${msg}`;
}

export function isPermissionDeniedError(err: unknown): boolean {
  const txt = err instanceof Error ? err.message : String(err);
  return txt.toLowerCase().includes('permission') || txt.toLowerCase().includes('insufficient');
}

export function isQuotaExceededError(err: unknown): boolean {
  const txt = err instanceof Error ? err.message : String(err);
  return txt.toLowerCase().includes('quota exceeded');
}
