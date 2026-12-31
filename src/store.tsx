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
      if (!raw) { setData(emptyData()); return; }
      const parsed = JSON.parse(raw);
      setData({ ...emptyData(), ...parsed,
        settings: { ...emptyData().settings, ...(parsed.settings || {}) } });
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
export const taskXp = (t: { priority: string; starred: boolean }) =>
  Math.min(30, (t.priority === 'high' ? 30 : t.priority === 'medium' ? 20 : t.priority === 'low' ? 15 : 10)
    + (t.starred ? 5 : 0));

/** Challenge claims are stored as "questKey:periodKey:xp" (older flat ids = 30 XP). */
export const claimXp = (id: string) => {
  const parts = id.split(':');
  const n = parts.length >= 3 ? Number(parts[parts.length - 1]) : NaN;
  return Number.isFinite(n) && n > 0 ? n : 30;
};

export function xpBreakdown(d: UserData): { label: string; xp: number }[] {
  const done = d.todos.filter((t) => t.done);
  const focusMinutes = d.sessions.reduce((a, x) => a + x.minutes, 0);
  const activeDays = new Set([...d.sessions.map((x) => x.endedAt.slice(0, 10)),
    ...done.filter((t) => t.doneAt).map((t) => t.doneAt!.slice(0, 10))]).size;
  return [
    { label: 'Tasks completed', xp: done.reduce((a, t) => a + taskXp(t), 0) },
    { label: 'Task steps', xp: d.todos.reduce((a, t) => a + t.subtasks.filter((x) => x.done).length, 0) * 3 },
    { label: 'Focus minutes', xp: focusMinutes },
    { label: 'Focus sessions', xp: d.sessions.length * 5 },
    { label: 'Urges beaten', xp: d.urges.filter((u) => u.result === 'won').length * 40 },
    { label: 'Night reviews', xp: d.reviews.length * 20 },
    { label: 'Lock blocks completed', xp: d.locks.filter((l) => !l.brokeEarly && l.endedAt).length * 25 },
    { label: 'Weekly / monthly goals', xp: d.goals.filter((g) => g.done).length * 50 },
    { label: 'Active days', xp: activeDays * 10 },
    { label: 'Challenge rewards claimed', xp: d.claimedChallenges.reduce((a, id) => a + claimXp(id), 0) },
  ].filter((r) => r.xp > 0);
}
export const totalXP = (d: UserData) => xpBreakdown(d).reduce((a, r) => a + r.xp, 0);

/** Level curve from the design: level L -> L+1 costs 100 + (L-1) x 50 XP. */
export function levelInfo(xp: number) {
  let level = 1, into = xp, need = 100;
  while (into >= need) { into -= need; level += 1; need = 100 + (level - 1) * 50; }
  return { level, xpIntoLevel: into, xpForNextLevel: need, xpToNext: need - into };
}
export const levelFor = (xp: number) => levelInfo(xp).level;
export const xpForLevel = (level: number) => {
  let sum = 0; for (let l = 1; l < level; l++) sum += 100 + (l - 1) * 50; return sum;
};
export const rankFor = (level: number) =>
  level >= 55 ? 'S' : level >= 35 ? 'A' : level >= 20 ? 'B' : level >= 10 ? 'C' : level >= 5 ? 'D' : 'E';
export const titleFor = (level: number) =>
  level >= 55 ? 'Master of focus' : level >= 35 ? 'Deep focus' : level >= 20 ? 'Focused'
  : level >= 10 ? 'Consistent' : level >= 5 ? 'Building momentum' : 'Getting started';
export const RANKS = [
  { rank: 'E', level: 1 }, { rank: 'D', level: 5 }, { rank: 'C', level: 10 },
  { rank: 'B', level: 20 }, { rank: 'A', level: 35 }, { rank: 'S', level: 55 },
];

/** Monday-start week key (design's weekly period). */
export function weekStartKey(day: string): string {
  const d = new Date(day + 'T12:00:00');
  const shift = (d.getDay() + 6) % 7; // Mon = 0
  d.setDate(d.getDate() - shift);
  return todayKey(d);
}
