import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const FIREBASE_PROVIDERS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;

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

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function mapFirebaseAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Bu kirish usuli Firebase Console’da yoqilmagan. Authentication → Sign-in method bo‘limida Email/Password va Anonymous tugmalarini Enable qiling.';
    case 'auth/popup-closed-by-user':
      return 'Google oynasi yopildi — qayta urinib ko‘ring yoki Email / Tezkor kirishdan foydalaning.';
    case 'auth/cancelled-popup-request':
      return 'Oldingi kirish oynasi bekor qilindi. Iltimos, qayta urinib ko‘ring.';
    case 'auth/popup-blocked':
      return 'Brauzer Google oynasini blokladi. Pop-up ruxsatini yoqing yoki Tezkor / Email kirishdan foydalaning.';
    case 'auth/unauthorized-domain':
      return 'Ushbu domen Firebase Authentication → Authorized domains ro‘yxatiga qo‘shilmagan.';
    case 'auth/email-already-in-use':
      return 'Bu email allaqachon ro‘yxatdan o‘tgan. Kirish bo‘limiga o‘ting.';
    case 'auth/invalid-email':
      return 'Email manzili noto‘g‘ri formatda.';
    case 'auth/weak-password':
      return 'Parol juda oddiy — kamida 6 ta belgi kiriting.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email yoki parol noto‘g‘ri.';
    case 'auth/too-many-requests':
      return 'Juda ko‘p urinish. Biroz kutib, qayta urinib ko‘ring.';
    case 'auth/network-request-failed':
      return 'Internet aloqasi bilan muammo. Ulanishni tekshiring.';
    default:
      return err instanceof Error ? err.message : 'Kirishda xatolik yuz berdi.';
  }
}

export async function signInWithGoogle() {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function registerWithEmail(displayName: string, email: string, password: string) {
  const cleanName = displayName.trim().slice(0, 40);
  const cleanEmail = email.trim().slice(0, 160);
  const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
  if (cleanName) {
    await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
  }
  return { user: cred.user, displayName: cleanName };
}

export async function signInWithEmail(email: string, password: string) {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function signInQuickAnonymous(displayName: string) {
  const cleanName = displayName.trim().slice(0, 40);
  const cred = await signInAnonymously(auth);
  if (cleanName) {
    await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
  }
  return { user: cred.user, displayName: cleanName };
}

export async function firebaseSignOut() {
  await fbSignOut(auth);
}
