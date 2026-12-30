import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

/** Input validation — never trust user input. */
export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim().toLowerCase());
export const passwordProblem = (p: string): string | null => {
  if (p.length < 8) return 'Password must be at least 8 characters.';
  if (!/[A-Za-z]/.test(p) || !/[0-9]/.test(p)) return 'Password needs letters and numbers.';
  return null;
};
export const cleanText = (s: string, max = 500) => s.replace(/[\u0000-\u001F\u007F]/g, '').slice(0, max).trim();

/**
 * Local-mode password hashing: per-user random salt + iterated SHA-256.
 * This protects the on-device registry. Production accounts should use
 * Supabase Auth (server-side bcrypt) — see SECURITY.md. Plaintext passwords
 * are never stored or logged.
 */
export async function hashPassword(password: string, salt: string): Promise<string> {
  let h = salt + ':' + password;
  for (let i = 0; i < 10000; i++) {
    h = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, h);
  }
  return h;
}
export async function makeSalt(): Promise<string> {
  const bytes = await Crypto.getRandomBytesAsync(16);
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}
export async function makeToken(): Promise<string> {
  const bytes = await Crypto.getRandomBytesAsync(32);
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}
/** Constant-time-ish compare to avoid trivial timing leaks. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
/** Secrets (session token, user registry) live in the OS keychain/keystore. */
export const secureGet = (k: string) => SecureStore.getItemAsync(k);
export const secureSet = (k: string, v: string) => SecureStore.setItemAsync(k, v);
export const secureDelete = (k: string) => SecureStore.deleteItemAsync(k);
