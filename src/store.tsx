import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { emptyData, Profile, todayKey, UserData } from './types';
import { restoreSession } from './auth';

/**
 * Per-user data isolation: each account's data lives under its own key
 * (aimzo:data:<userId>). Switching accounts never mixes data.
 * With Supabase enabled, mirror this object to a `user_data` table with
 * Row Level Security (auth.uid() = user_id) — see SECURITY.md.
 */
const keyFor = (userId: string) => `aimzo:data:${userId}`;

interface Store {
  profile: Profile | null; setProfile: (p: Profile | null) => void;
  data: UserData; update: (fn: (d: UserData) => UserData) => void;
  ready: boolean; toast: string; showToast: (msg: string) => void;
}
const Ctx = createContext<Store>(null as any);
export const useStore = () => useContext(Ctx);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfileState] = useState<Profile | null>(null);
  const [data, setData] = useState<UserData>(emptyData());
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState('');
  const toastTimer = useRef<any>(null);

  useEffect(() => { restoreSession().then(async (p) => {
    if (p) { setProfileState(p); await load(p.id); }
    setReady(true);
  }); }, []);

  async function load(userId: string) {
    try {
      const raw = await AsyncStorage.getItem(keyFor(userId));
      setData(raw ? { ...emptyData(), ...JSON.parse(raw) } : emptyData());
    } catch { setData(emptyData()); }
  }
  const setProfile = (p: Profile | null) => {
    setProfileState(p);
    if (p) load(p.id); else setData(emptyData());
  };
  const update = (fn: (d: UserData) => UserData) => {
    setData((prev) => {
      const next = fn(prev);
      if (profile) AsyncStorage.setItem(keyFor(profile.id), JSON.stringify(next)).catch(() => {});
      return next;
    });
  };
  const showToast = (msg: string) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2600);
  };
  const value = useMemo(() => ({ profile, setProfile, data, update, ready, toast, showToast }),
    [profile, data, ready, toast]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/* ---------- derived stats: score, streak, XP (same rules as web app) ---------- */
export function dayStats(d: UserData, day: string) {
  const tasksDone = d.todos.filter((t) => t.doneAt?.slice(0, 10) === day).length;
  const focusMin = d.sessions.filter((s) => s.endedAt.slice(0, 10) === day).reduce((a, s) => a + s.minutes, 0);
  const urgesWon = d.urges.filter((u) => u.at.slice(0, 10) === day && u.result === 'won').length;
  const slips = d.urges.filter((u) => u.at.slice(0, 10) === day && u.result === 'gavein').length;
  const score = Math.max(0, Math.min(100,
    Math.min(40, tasksDone * 10) + Math.min(40, (focusMin / Math.max(1, d.settings.dailyFocusTarget)) * 40)
    + Math.min(20, urgesWon * 10) - slips * 5));
  return { tasksDone, focusMin, urgesWon, slips, score: Math.round(score) };
}
export function streak(d: UserData): number {
  let n = 0; const cur = new Date();
  // today counts if active; otherwise start from yesterday
  if (dayStats(d, todayKey(cur)).score === 0) cur.setDate(cur.getDate() - 1);
  while (dayStats(d, todayKey(cur)).score > 0) { n++; cur.setDate(cur.getDate() - 1); if (n > 3650) break; }
  return n;
}
export function totalXP(d: UserData): number {
  let xp = 0;
  for (const t of d.todos) if (t.done) xp += t.priority === 'high' ? 30 : t.priority === 'medium' ? 20 : 10;
  xp += d.sessions.reduce((a, s) => a + s.minutes, 0); // +1 XP per focus minute
  xp += d.urges.filter((u) => u.result === 'won').length * 40;
  xp += d.reviews.length * 20;
  xp += d.locks.filter((l) => !l.brokeEarly && l.endedAt).length * 25;
  xp += d.goals.filter((g) => g.done).length * 50;
  const activeDays = new Set([...d.sessions.map((s) => s.endedAt.slice(0, 10)),
    ...d.todos.filter((t) => t.doneAt).map((t) => t.doneAt!.slice(0, 10))]).size;
  xp += activeDays * 10;
  xp += d.claimedChallenges.length * 30;
  return xp;
}
export const levelFor = (xp: number) => Math.floor(Math.sqrt(xp / 100)) + 1;
export const xpForLevel = (level: number) => Math.pow(level - 1, 2) * 100;
export const rankFor = (level: number) =>
  level >= 30 ? 'S' : level >= 22 ? 'A' : level >= 16 ? 'B' : level >= 11 ? 'C' : level >= 6 ? 'D' : 'E';
