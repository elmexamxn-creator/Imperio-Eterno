/**
 * Configuración modular de Firebase SDK v10+
 *
 * En AI Studio lee automáticamente `firebase-applet-config.json`.
 * Para subir a GitHub y usar tus propias llaves en `.env.local`,
 * puedes reemplazar el objeto por `import.meta.env.VITE_FIREBASE_*`.
 */
import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  enableNetwork,
  getDocFromServer,
  initializeFirestore,
} from 'firebase/firestore';
import appletConfig from '../../firebase-applet-config.json';

export const REALM_ID = 'realm_alpha';
export const CURRENT_SEASON_ID = 'season_1';

const hasCustomEnvConfig = Boolean(import.meta.env.VITE_FIREBASE_API_KEY);

const firebaseConfig: FirebaseOptions = hasCustomEnvConfig
  ? {
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: import.meta.env.VITE_FIREBASE_APP_ID,
    }
  : {
      apiKey: appletConfig.apiKey,
      authDomain: appletConfig.authDomain,
      projectId: appletConfig.projectId,
      storageBucket: appletConfig.storageBucket,
      messagingSenderId: appletConfig.messagingSenderId,
      appId: appletConfig.appId,
    };

const databaseId = hasCustomEnvConfig
  ? import.meta.env.VITE_FIREBASE_DATABASE_ID || '(default)'
  : appletConfig.firestoreDatabaseId;

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = initializeFirestore(
  app,
  {
    experimentalForceLongPolling: true,
    experimentalLongPollingOptions: {
      timeoutSeconds: 15,
    },
    ignoreUndefinedProperties: true,
  },
  databaseId
);

export function isOfflineError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  const code = (error as { code?: string })?.code || '';
  return code === 'unavailable' || msg.includes('the client is offline') || msg.includes('offline');
}

export async function ensureFirestoreOnline(): Promise<void> {
  try {
    await enableNetwork(db);
  } catch {
    // Ignore transient enableNetwork errors during reconnect
  }
}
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
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Validación de conectividad al iniciar la aplicación.
 * Reintenta una vez tras un breve margen para permitir que el transporte
 * (WebChannel o Long Polling) termine de negociar en entornos iframe/proxy.
 */
export async function testConnection(): Promise<boolean> {
  const attempt = async (): Promise<'ok' | 'offline' | 'reachable'> => {
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
      return 'ok';
    } catch (error) {
      const msg = error instanceof Error ? error.message.toLowerCase() : '';
      const code = (error as { code?: string })?.code || '';
      if (code === 'unavailable' || msg.includes('the client is offline')) {
        return 'offline';
      }
      // permission-denied / not-found confirma que Firestore responde en línea.
      return 'reachable';
    }
  };

  const first = await attempt();
  if (first !== 'offline') return true;

  await new Promise((resolve) => setTimeout(resolve, 1500));
  const second = await attempt();
  if (second !== 'offline') return true;

  console.warn(
    'Firestore no pudo confirmar conexión directa en este momento. Se seguirá intentando mediante sincronización en tiempo real.'
  );
  return false;
}
