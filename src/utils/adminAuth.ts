import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const ADMIN_SCOPES = [
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
];

const firebaseApp = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);

// In-memory only OAuth access token (never stored in localStorage / sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export function initAdminFirebaseAuth(
  onUserSignedIn?: (user: User, idToken: string) => void,
  onUserSignedOut?: () => void
): () => void {
  return onAuthStateChanged(auth, async (user) => {
    if (user) {
      if (isSigningIn) return;
      try {
        const idToken = await user.getIdToken();
        if (onUserSignedIn) {
          onUserSignedIn(user, idToken);
        }
      } catch {
        cachedAccessToken = null;
        if (onUserSignedOut) onUserSignedOut();
      }
    } else {
      cachedAccessToken = null;
      if (onUserSignedOut) onUserSignedOut();
    }
  });
}

export async function adminGoogleSignIn(): Promise<{
  user: User;
  idToken: string;
  accessToken: string | null;
}> {
  const provider = new GoogleAuthProvider();
  for (const scope of ADMIN_SCOPES) {
    provider.addScope(scope);
  }
  // Always let the owner explicitly pick which Google account to sign in with
  provider.setCustomParameters({ prompt: 'select_account' });

  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const accessToken = credential?.accessToken || null;
    cachedAccessToken = accessToken;
    const idToken = await result.user.getIdToken(true);
    return {
      user: result.user,
      idToken,
      accessToken,
    };
  } finally {
    isSigningIn = false;
  }
}

export function getInMemoryAdminOAuthToken(): string | null {
  return cachedAccessToken;
}

export async function adminGoogleLogout(): Promise<void> {
  cachedAccessToken = null;
  try {
    await auth.signOut();
  } catch {
    // Ignore sign-out errors if Firebase user already cleared
  }
}
