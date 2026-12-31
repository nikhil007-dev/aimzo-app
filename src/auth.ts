import { Profile, uid } from './types';
import { cleanText, hashPassword, makeSalt, makeToken, passwordProblem, safeEqual, secureDelete, secureGet, secureSet, validEmail } from './security';
import { getSupabase, supabaseEnabled } from './supabase';

/**
 * Auth architecture:
 * - If Supabase env keys are set: real email+password accounts (Supabase Auth),
 *   session token in OS secure storage, per-user data keyed by auth user id.
 * - Otherwise: secure local mode — registry (salt+hash only) in SecureStore,
 *   random session token in SecureStore, per-user data isolation on device.
 * Either way: no plaintext passwords, no secrets in code.
 */
interface LocalUser { id: string; name: string; email: string; salt: string; hash: string; picture?: string; provider?: 'local' | 'google'; }
const REGISTRY = 'aimzo.users.v1';
const SESSION = 'aimzo.session.v1';

async function loadUsers(): Promise<LocalUser[]> {
  try { const raw = await secureGet(REGISTRY); return raw ? JSON.parse(raw) : []; } catch { return []; }
}
async function saveUsers(u: LocalUser[]) { await secureSet(REGISTRY, JSON.stringify(u)); }
const toProfile = (u: LocalUser): Profile => ({ id: u.id, name: u.name, email: u.email, picture: u.picture });

export async function register(name: string, email: string, password: string): Promise<Profile> {
  name = cleanText(name, 60); email = email.trim().toLowerCase();
  if (!name) throw new Error('Enter your name.');
  if (!validEmail(email)) throw new Error('Enter a valid email.');
  const problem = passwordProblem(password); if (problem) throw new Error(problem);
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name } } });
    if (error) throw new Error(error.message);
    if (!data.user) throw new Error('Check your email to confirm your account, then log in.');
    return { id: data.user.id, name, email };
  }
  const users = await loadUsers();
  if (users.some((u) => u.email === email)) throw new Error('Account already exists. Log in instead.');
  const salt = await makeSalt();
  const user: LocalUser = { id: uid(), name, email, salt, hash: await hashPassword(password, salt) };
  users.push(user); await saveUsers(users);
  await secureSet(SESSION, JSON.stringify({ userId: user.id, token: await makeToken() }));
  return toProfile(user);
}

export async function login(email: string, password: string): Promise<Profile> {
  email = email.trim().toLowerCase();
  if (!validEmail(email)) throw new Error('Enter a valid email.');
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw new Error('Wrong email or password.');
    return { id: data.user.id, name: (data.user.user_metadata?.name as string) || email.split('@')[0], email };
  }
  const users = await loadUsers();
  const user = users.find((u) => u.email === email);
  // Generic error: never reveal whether the email exists.
  if (!user || !safeEqual(await hashPassword(password, user.salt), user.hash)) {
    throw new Error('Wrong email or password.');
  }
  await secureSet(SESSION, JSON.stringify({ userId: user.id, token: await makeToken() }));
  return toProfile(user);
}

export async function restoreSession(): Promise<Profile | null> {
  const sb = getSupabase();
  if (sb) {
    const { data } = await sb.auth.getSession();
    if (!data.session) return null;
    const u = data.session.user;
    return { id: u.id, name: (u.user_metadata?.name as string) || (u.email || '').split('@')[0], email: u.email || '' };
  }
  try {
    const raw = await secureGet(SESSION); if (!raw) return null;
    const { userId } = JSON.parse(raw);
    const user = (await loadUsers()).find((u) => u.id === userId);
    return user ? toProfile(user) : null;
  } catch { return null; }
}

export async function logout() {
  const sb = getSupabase(); if (sb) await sb.auth.signOut();
  await secureDelete(SESSION);
}

export async function updateLocalProfile(id: string, patch: Partial<Profile>) {
  if (supabaseEnabled) return; // profile fields sync via Supabase user_metadata in production
  const users = await loadUsers();
  const u = users.find((x) => x.id === id); if (!u) return;
  if (patch.name) u.name = cleanText(patch.name, 60);
  if (patch.picture !== undefined) u.picture = patch.picture;
  await saveUsers(users);
}

export async function deleteLocalAccount(id: string) {
  const users = (await loadUsers()).filter((u) => u.id !== id);
  await saveUsers(users); await secureDelete(SESSION);
}
export { supabaseEnabled };

/**
 * Sign in (or create) the Aimzo profile for a Google identity. The
 * account and its data live on this device, separated per Google
 * account id, until a backend is connected for cross-device sync.
 */
export async function loginWithGoogleIdentity(id: {
  sub: string; name: string; email: string; picture?: string;
}): Promise<Profile> {
  const userId = `google:${id.sub}`;
  const users = await loadUsers();
  let user = users.find((u) => u.id === userId);
  if (!user) {
    user = {
      id: userId, name: cleanText(id.name, 60), email: id.email.toLowerCase(),
      salt: '', hash: '', picture: id.picture, provider: 'google',
    };
    users.push(user);
  } else {
    user.name = cleanText(id.name, 60) || user.name;
    user.email = id.email.toLowerCase();
    if (id.picture && !user.picture?.startsWith('file:')) user.picture = id.picture;
  }
  await saveUsers(users);
  await secureSet(SESSION, JSON.stringify({ userId, token: await makeToken() }));
  return toProfile(user);
}
