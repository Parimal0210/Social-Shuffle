/**
 * Official Google Authentication & OAuth 2.0 Web Client Integration
 * Primary: Firebase Authentication (signInWithPopup via firebase-applet-config.json)
 * Optional fallback: Google Identity Services (GIS) ONLY when a separate custom
 * VITE_GOOGLE_CLIENT_ID (with registered Authorized JavaScript Origins) is provided.
 *
 * Uses [browserSessionPersistence, inMemoryPersistence] so closing the browser
 * clears the auth session while still working reliably inside restricted iframes
 * and privacy-hardened browsers where sessionStorage may be blocked.
 */

import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  initializeAuth,
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  browserSessionPersistence,
  inMemoryPersistence,
  browserPopupRedirectResolver,
  onAuthStateChanged,
  Auth
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { GoogleUserProfile } from '../types';

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            prompt?: string;
            callback: (response: {
              access_token?: string;
              error?: string;
              error_description?: string;
              expires_in?: number;
              token_type?: string;
              scope?: string;
            }) => void;
            error_callback?: (error: any) => void;
          }) => {
            requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
          };
        };
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string; select_by?: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
          }) => void;
          prompt: (notificationCallback?: (notification: any) => void) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              type?: 'standard' | 'icon';
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              shape?: 'rectangular' | 'pill' | 'circle' | 'square';
              logo_alignment?: 'left' | 'center';
              width?: number | string;
              locale?: string;
            }
          ) => void;
          disableAutoSelect: () => void;
        };
      };
    };
  }
}

const FIREBASE_PROVISIONED_OAUTH_CLIENT_ID: string =
  (firebaseConfig as { oAuthClientId?: string })?.oAuthClientId ||
  '13280287385-p4ts02igubi7r9cvd2dnkbf5t4d4gbpi.apps.googleusercontent.com';

// Official Google OAuth 2.0 Client ID wired from environment or firebase-applet-config.json
export const DEFAULT_GOOGLE_CLIENT_ID: string =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_GOOGLE_CLIENT_ID) ||
  FIREBASE_PROVISIONED_OAUTH_CLIENT_ID;

/**
 * Only treat VITE_GOOGLE_CLIENT_ID as a standalone GIS client if it is explicitly
 * distinct from the Firebase Auth redirect-only OAuth client ID. Calling GIS
 * initTokenClient() with Firebase's redirect-only OAuth client always triggers
 * Google's `Error 400: origin_mismatch` because no JavaScript origins are registered on it.
 */
const CUSTOM_GIS_CLIENT_ID: string | null = (() => {
  const envClientId =
    typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_GOOGLE_CLIENT_ID
      ? String(import.meta.env.VITE_GOOGLE_CLIENT_ID).trim()
      : '';
  if (envClientId && envClientId !== FIREBASE_PROVISIONED_OAUTH_CLIENT_ID) {
    return envClientId;
  }
  return null;
})();

// In-memory cache for Google OAuth access token (never stored in localStorage/sessionStorage)
let cachedGoogleAccessToken: string | null = null;

export function getCachedGoogleAccessToken(): string | null {
  return cachedGoogleAccessToken;
}

let firebaseAppInstance: FirebaseApp | null = null;
let firebaseAuthInstance: Auth | null = null;

export function getFirebaseAuthInstance(): Auth | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!firebaseAppInstance) {
      firebaseAppInstance = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    }
    if (!firebaseAuthInstance) {
      try {
        // Initialize synchronously with session -> memory fallback and explicit popup resolver
        // to avoid unawaited setPersistence() races or storage errors inside iframes.
        firebaseAuthInstance = initializeAuth(firebaseAppInstance, {
          persistence: [browserSessionPersistence, inMemoryPersistence],
          popupRedirectResolver: browserPopupRedirectResolver
        });
      } catch {
        // Auth was already initialized on this FirebaseApp instance (e.g. hot reload)
        firebaseAuthInstance = getAuth(firebaseAppInstance);
      }

      onAuthStateChanged(firebaseAuthInstance, (user) => {
        if (!user) {
          cachedGoogleAccessToken = null;
        }
      });
    }
    return firebaseAuthInstance;
  } catch (err) {
    console.warn('[Firebase Auth Init]', err);
    return null;
  }
}

/**
 * Eagerly initializes Firebase Auth SDK & persistence before the user clicks
 * "Continue with Google" so the account chooser popup opens immediately.
 */
export function prewarmGoogleAuth(): void {
  if (typeof window === 'undefined') return;
  try {
    getFirebaseAuthInstance();
  } catch {
    // Non-fatal prewarm
  }
}

/**
 * Signs out of Firebase Google Auth and clears any in-memory OAuth access token.
 */
export async function signOutGoogle(): Promise<void> {
  cachedGoogleAccessToken = null;
  try {
    const auth = getFirebaseAuthInstance();
    if (auth) {
      await signOut(auth);
    }
  } catch {
    // Ignore sign-out errors if user was logged in locally
  }
}

/**
 * Ensures Google Identity Services client script is loaded on the page (only used if
 * a dedicated standalone GIS OAuth Client ID is explicitly configured).
 */
export async function ensureGoogleScriptLoaded(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (window.google?.accounts?.oauth2 || window.google?.accounts?.id) {
    return true;
  }

  return new Promise((resolve) => {
    const existing = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => resolve(Boolean(window.google?.accounts));
      script.onerror = () => resolve(false);
      document.head.appendChild(script);
    } else {
      let attempts = 0;
      const interval = setInterval(() => {
        attempts++;
        if (window.google?.accounts) {
          clearInterval(interval);
          resolve(true);
        } else if (attempts > 30) {
          clearInterval(interval);
          resolve(false);
        }
      }, 100);
    }
  });
}

/**
 * Decodes standard Google Identity JWT (OpenID Connect ID Token)
 */
export function decodeGoogleJwt(jwtToken: string): GoogleUserProfile | null {
  try {
    const parts = jwtToken.split('.');
    if (parts.length !== 3) return null;
    const payloadBase64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(payloadBase64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const data = JSON.parse(jsonPayload);
    if (!data.email) return null;

    return {
      email: data.email.toLowerCase(),
      name: data.name || data.given_name || 'Google User',
      avatar: data.picture,
      googleId: data.sub,
      idToken: jwtToken
    };
  } catch (err) {
    console.error('Failed to parse Google JWT payload:', err);
    return null;
  }
}

/**
 * Calls Google's official UserInfo API (https://www.googleapis.com/oauth2/v3/userinfo)
 * using the OAuth access token returned by Google Identity Services / Firebase.
 */
export async function fetchGoogleUserInfo(accessToken: string): Promise<GoogleUserProfile> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('Google UserInfo request timed out.')), 6000);
  try {
    const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json'
      }
    });

    if (!response.ok) {
      throw new Error(`Google UserInfo API returned status ${response.status}`);
    }

    const data = await response.json();
    if (!data.email) {
      throw new Error('Google did not return an email address for this account.');
    }

    return {
      email: data.email.toLowerCase(),
      name: data.name || `${data.given_name || ''} ${data.family_name || ''}`.trim() || 'Google User',
      avatar: data.picture,
      googleId: data.sub,
      accessToken
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Standalone GIS OAuth 2.0 Account Chooser Popup.
 * Only used when an explicit non-Firebase GIS client ID with registered JavaScript
 * origins is supplied (never with Firebase's redirect-only OAuth client ID).
 */
async function promptGisAccountChooser(options: {
  clientId: string;
  prompt?: 'select_account' | 'consent' | 'none';
  extraScopes?: string[];
}): Promise<GoogleUserProfile> {
  const isLoaded = await ensureGoogleScriptLoaded();
  if (!isLoaded || !window.google?.accounts?.oauth2) {
    throw new Error('Google Identity Services is currently unavailable. Please check your internet connection.');
  }

  const scopes = ['openid', 'email', 'profile', ...(options.extraScopes || [])].join(' ');

  return new Promise((resolve, reject) => {
    let resolved = false;

    try {
      const tokenClient = window.google!.accounts.oauth2.initTokenClient({
        client_id: options.clientId,
        scope: scopes,
        prompt: options.prompt || 'select_account',
        callback: async (tokenResponse) => {
          if (resolved) return;
          if (tokenResponse.error) {
            resolved = true;
            reject(new Error(tokenResponse.error_description || tokenResponse.error));
            return;
          }

          if (!tokenResponse.access_token) {
            resolved = true;
            reject(new Error('Google did not provide an access token.'));
            return;
          }

          cachedGoogleAccessToken = tokenResponse.access_token;

          try {
            const profile = await fetchGoogleUserInfo(tokenResponse.access_token);
            resolved = true;
            resolve(profile);
          } catch (err: any) {
            resolved = true;
            reject(err);
          }
        },
        error_callback: (err: any) => {
          if (resolved) return;
          resolved = true;
          const msg = err?.message || 'Google Sign-In popup was closed or blocked.';
          reject(new Error(msg));
        }
      });

      tokenClient.requestAccessToken({ prompt: options.prompt || 'select_account' });
    } catch (err: any) {
      reject(new Error(err?.message || 'Failed to initialize Google Account Chooser.'));
    }
  });
}

/**
 * Invokes Google Authentication via Firebase Auth (signInWithPopup) wired with
 * firebase-applet-config.json (which uses Firebase's authorized redirect handler
 * rather than GIS JavaScript origin checks, avoiding Error 400: origin_mismatch).
 */
export async function promptGoogleAccountChooser(options?: {
  clientId?: string;
  prompt?: 'select_account' | 'consent' | 'none';
  extraScopes?: string[];
}): Promise<GoogleUserProfile> {
  const auth = getFirebaseAuthInstance();
  const explicitCustomGisClient =
    options?.clientId && options.clientId !== FIREBASE_PROVISIONED_OAUTH_CLIENT_ID
      ? options.clientId
      : CUSTOM_GIS_CLIENT_ID;

  if (!auth) {
    if (explicitCustomGisClient) {
      return await promptGisAccountChooser({
        clientId: explicitCustomGisClient,
        prompt: options?.prompt,
        extraScopes: options?.extraScopes
      });
    }
    throw new Error('Google Sign-In could not initialize in this browser. Please refresh the page or sign in with your email and password.');
  }

  try {
    const provider = new GoogleAuthProvider();
    provider.addScope('email');
    provider.addScope('profile');
    if (options?.extraScopes) {
      options.extraScopes.forEach(scope => provider.addScope(scope));
    }
    provider.setCustomParameters({
      prompt: options?.prompt || 'select_account'
    });

    const result = await signInWithPopup(auth, provider, browserPopupRedirectResolver);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const accessToken = credential?.accessToken;
    const googleOidcIdToken = credential?.idToken;
    const firebaseIdToken = await result.user.getIdToken(false).catch(() => undefined);
    if (accessToken) {
      cachedGoogleAccessToken = accessToken;
    }

    const user = result.user;
    const email = (user.email || user.providerData?.[0]?.email || '').toLowerCase();
    if (!email) {
      throw new Error('Google did not return an email address for this account.');
    }

    return {
      email,
      name: user.displayName || user.providerData?.[0]?.displayName || email.split('@')[0] || 'Google User',
      avatar: user.photoURL || user.providerData?.[0]?.photoURL || undefined,
      googleId: user.uid,
      accessToken,
      idToken: googleOidcIdToken || firebaseIdToken,
      firebaseIdToken
    };
  } catch (err: any) {
    const code = err?.code || '';

    // User closed or cancelled popup — return clean cancellation message immediately
    if (
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request'
    ) {
      throw new Error('Google Sign-In popup was closed before completing sign-in.');
    }

    if (code === 'auth/popup-blocked') {
      throw new Error('Popup was blocked by your browser. Please allow popups for this site and click again.');
    }

    if (code === 'auth/unauthorized-domain') {
      // Only fall back to GIS if a separate standalone GIS OAuth Client ID was explicitly configured
      if (explicitCustomGisClient) {
        return await promptGisAccountChooser({
          clientId: explicitCustomGisClient,
          prompt: options?.prompt,
          extraScopes: options?.extraScopes
        });
      }
      const currentHost = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      const projectId = (firebaseConfig as { projectId?: string })?.projectId || 'Firebase project';
      throw new Error(
        `Google Sign-In is not yet enabled for "${currentHost}". Add "${currentHost}" under Firebase Console (${projectId}) -> Authentication -> Settings -> Authorized domains, or sign in with Email & Password.`
      );
    }

    if (
      code === 'auth/operation-not-supported-in-this-environment' ||
      code === 'auth/internal-error'
    ) {
      console.warn(`[Firebase Auth] ${code} on ${typeof window !== 'undefined' ? window.location.origin : 'unknown'}:`, err);
      throw new Error(
        'Google Sign-In popup was interrupted by browser storage or iframe restrictions. Please allow popups/cookies for this site, try again, or open the app in a new tab.'
      );
    }

    throw new Error(err?.message || 'Unable to complete Google sign-in.');
  }
}

/**
 * Explicitly authorizes Gmail Send scope via Google OAuth for Admin mail dispatch.
 */
export async function requestGoogleGmailScopeAccess(): Promise<{
  email: string;
  accessToken: string;
}> {
  const profile = await promptGoogleAccountChooser({
    prompt: 'consent',
    extraScopes: ['https://www.googleapis.com/auth/gmail.send']
  });
  if (!profile.accessToken) {
    throw new Error('Google did not issue a Gmail OAuth access token.');
  }
  return {
    email: profile.email,
    accessToken: profile.accessToken
  };
}

/**
 * Initializes and renders the official Google Sign-In HTML5 button inside a container
 * when a standalone GIS OAuth Client ID is explicitly provided.
 */
export async function renderOfficialGoogleButton(
  container: HTMLElement,
  onSuccess: (profile: GoogleUserProfile) => void,
  onError: (error: string) => void,
  options?: {
    clientId?: string;
    text?: 'continue_with' | 'signin_with' | 'signup_with';
    theme?: 'outline' | 'filled_blue' | 'filled_black';
    width?: number | string;
  }
): Promise<boolean> {
  const clientId = options?.clientId || CUSTOM_GIS_CLIENT_ID;
  if (!clientId || clientId === FIREBASE_PROVISIONED_OAUTH_CLIENT_ID) {
    return false;
  }

  const isLoaded = await ensureGoogleScriptLoaded();
  if (!isLoaded || !window.google?.accounts?.id) {
    return false;
  }

  try {
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: (credentialResponse) => {
        if (!credentialResponse?.credential) {
          onError('No credential received from Google.');
          return;
        }
        const profile = decodeGoogleJwt(credentialResponse.credential);
        if (profile) {
          onSuccess(profile);
        } else {
          onError('Failed to decode profile from Google.');
        }
      }
    });

    window.google.accounts.id.renderButton(container, {
      type: 'standard',
      theme: options?.theme || 'outline',
      size: 'large',
      text: options?.text || 'continue_with',
      shape: 'rectangular',
      logo_alignment: 'left',
      width: options?.width || '100%'
    });

    return true;
  } catch (err: any) {
    console.warn('Could not render official Google button:', err);
    return false;
  }
}
