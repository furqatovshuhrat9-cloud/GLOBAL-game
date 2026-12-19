import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  setPersistence,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
export const firebaseProjectId = firebaseConfig.projectId;

// Best-effort persistence setup (falls back cleanly inside restricted iframes)
void setPersistence(auth, browserLocalPersistence).catch(() =>
  setPersistence(auth, browserSessionPersistence).catch(() => {
    // keep Firebase default in-memory persistence if browser blocks storage
  })
);

export interface AuthErrorDetails {
  code: string;
  title: string;
  message: string;
  hostname: string;
  isUnauthorizedDomain: boolean;
  canTryRedirect: boolean;
  consoleAuthUrl: string;
}

export function isRunningInIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

export function getAuthErrorDetails(err: unknown): AuthErrorDetails {
  const code =
    typeof err === 'object' && err !== null && 'code' in err && typeof (err as { code: unknown }).code === 'string'
      ? (err as { code: string }).code
      : 'unknown';
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
  const consoleAuthUrl = `https://console.firebase.google.com/project/${firebaseProjectId}/authentication/settings`;

  switch (code) {
    case 'auth/unauthorized-domain':
      return {
        code,
        title: 'Ushbu domen Firebase’da ruxsat etilmagan',
        message: `"${hostname}" domeni Firebase Authentication ruxsat etilgan domenlar ro‘yxatiga qo‘shilmagan. Uni quyidagi havola orqali Authorized domains bo‘limiga qo‘shing.`,
        hostname,
        isUnauthorizedDomain: true,
        canTryRedirect: false,
        consoleAuthUrl,
      };
    case 'auth/popup-blocked':
      return {
        code,
        title: 'Brauzer kirish oynasini blokladi',
        message:
          'Brauzeringiz yoki kengaytma Google kirish oynasini (popup) blokladi. "Yangi oynada ochish" yoki "Redirect orqali kirish" tugmasini bosing.',
        hostname,
        isUnauthorizedDomain: false,
        canTryRedirect: true,
        consoleAuthUrl,
      };
    case 'auth/popup-closed-by-user':
      return {
        code,
        title: 'Kirish oynasi yopilib qoldi',
        message:
          'Google oynasi kirish yakunlanishidan oldin yopildi (yoki brauzer/kengaytma aloqani uzdi). Qayta urinib ko‘ring yoki saytni yangi oynada ochib kiring.',
        hostname,
        isUnauthorizedDomain: false,
        canTryRedirect: true,
        consoleAuthUrl,
      };
    case 'auth/cancelled-popup-request':
      return {
        code,
        title: 'Kirish so‘rovi bekor qilindi',
        message:
          'Bir vaqtning o‘zida ikkita kirish oynasi ochildi. Barcha eski oynalarni yoping va "Qayta urinish" tugmasini bir marta bosing.',
        hostname,
        isUnauthorizedDomain: false,
        canTryRedirect: true,
        consoleAuthUrl,
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        title: 'Google orqali kirish o‘chirilgan',
        message:
          'Firebase Console → Authentication → Sign-in method bo‘limida Google provayderini yoqing.',
        hostname,
        isUnauthorizedDomain: false,
        canTryRedirect: false,
        consoleAuthUrl,
      };
    case 'auth/web-storage-unsupported':
      return {
        code,
        title: 'Brauzer xotirasi bloklangan',
        message:
          'Uchinchi tomon cookie yoki localStorage cheklangan. Saytni yangi oynada ochib kirishni sinab ko‘ring.',
        hostname,
        isUnauthorizedDomain: false,
        canTryRedirect: false,
        consoleAuthUrl,
      };
    case 'auth/network-request-failed':
      return {
        code,
        title: 'Tarmoq xatoligi',
        message:
          'Internet aloqasi yoki adblocker Google serveriga ulanishga to‘sqinlik qilmoqda. Qayta urinib ko‘ring.',
        hostname,
        isUnauthorizedDomain: false,
        canTryRedirect: true,
        consoleAuthUrl,
      };
    default:
      return {
        code,
        title: 'Kirishda xatolik yuz berdi',
        message:
          err instanceof Error && err.message
            ? `${err.message} (${code})`
            : `Noma’lum xatolik (${code}). Saytni yangi oynada ochib qayta urinib ko‘ring.`,
        hostname,
        isUnauthorizedDomain: false,
        canTryRedirect: true,
        consoleAuthUrl,
      };
  }
}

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
        auth.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firebase konfiguratsiyasini tekshiring: offline.');
    }
  }
}

export function isSafeDocId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_\-]+$/.test(id);
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.slice(0, 64);
}
