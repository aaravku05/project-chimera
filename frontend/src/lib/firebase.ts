/**
 * Firebase SDK Configuration
 * ===========================
 * Initializes Firebase for Google Sign-In on the frontend.
 * Config values come from environment variables (VITE_FIREBASE_*).
 */

import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Only initialize if config is provided
const app = firebaseConfig.apiKey ? initializeApp(firebaseConfig) : null;
const auth = app ? getAuth(app) : null;
const googleProvider = new GoogleAuthProvider();

/**
 * Sign in with Google via Firebase popup.
 * Returns the Firebase ID token for backend verification.
 */
export async function signInWithGoogle(): Promise<string> {
  if (!auth) {
    throw new Error(
      'Firebase is not configured. Please set VITE_FIREBASE_* environment variables.'
    );
  }

  const result = await signInWithPopup(auth, googleProvider);
  const idToken = await result.user.getIdToken();
  return idToken;
}

export { auth };
