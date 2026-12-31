import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import { useEffect } from 'react';

WebBrowser.maybeCompleteAuthSession();

/**
 * Google (Gmail) sign-in via expo-auth-session.
 *
 * Needs OAuth client IDs from Nikhil's Google Cloud console, pasted into
 * app.json -> expo.extra.googleAuth:
 *   - androidClientId: Android OAuth client (package com.aimzo.app + the
 *     EAS keystore SHA-1 fingerprint)
 *   - webClientId: Web OAuth client (required to receive an ID token)
 * Until those exist, `googleConfigured` is false and the UI says so
 * plainly instead of faking a login.
 *
 * Scope honesty: there is no Aimzo backend yet, so the Google identity
 * creates a per-account profile stored on this device only. Data does
 * not sync across devices until a backend (e.g. Supabase) is connected.
 */
const extra = (Constants.expoConfig?.extra || {}) as {
  googleAuth?: { androidClientId?: string; webClientId?: string; iosClientId?: string };
};
export const googleAuthConfig = extra.googleAuth || {};
export const googleConfigured = !!(
  googleAuthConfig.androidClientId && googleAuthConfig.webClientId
);

export interface GoogleIdentity {
  sub: string; name: string; email: string; picture?: string;
}

function decodeJwtPayload(token: string): Record<string, any> | null {
  try {
    const part = token.split('.')[1];
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(b64).split('').map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join(''),
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/**
 * Returns [ready, signIn]. signIn() opens the Google account picker
 * immediately; on success it calls onIdentity with name/email/photo.
 */
export function useGoogleSignIn(
  onIdentity: (id: GoogleIdentity) => void,
  onError: (message: string) => void,
): [boolean, () => void] {
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    androidClientId: googleAuthConfig.androidClientId || 'not-configured',
    webClientId: googleAuthConfig.webClientId || 'not-configured',
    iosClientId: googleAuthConfig.iosClientId || undefined,
    scopes: ['openid', 'profile', 'email'],
  });
  useEffect(() => {
    if (!response) return;
    if (response.type === 'success') {
      const idToken = response.params.id_token;
      const payload = idToken ? decodeJwtPayload(idToken) : null;
      if (payload?.sub && payload?.email) {
        onIdentity({
          sub: String(payload.sub),
          name: String(payload.name || payload.email.split('@')[0]),
          email: String(payload.email),
          picture: payload.picture ? String(payload.picture) : undefined,
        });
      } else {
        onError('Google sign-in did not return your account details. Please try again.');
      }
    } else if (response.type === 'error') {
      onError('Google sign-in failed. Please try again.');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [response]);
  const signIn = () => {
    if (!googleConfigured) {
      onError(
        'Google sign-in is built but not switched on yet: it needs the Google ' +
        'OAuth client IDs from the Aimzo Google Cloud project (Cosmo has the ' +
        'exact steps). Use email + password below for now.',
      );
      return;
    }
    promptAsync().catch(() => onError('Could not open Google sign-in. Please try again.'));
  };
  return [!!request, signIn];
}
