export type Priority = 'low' | 'medium' | 'high';
export type Repeat = 'none' | 'daily' | 'weekly' | 'monthly';

export interface Subtask { id: string; title: string; done: boolean; }
export interface Todo {
  id: string; title: string; done: boolean; doneAt?: string;
  priority: Priority; due?: string; // yyyy-mm-dd
  starred: boolean; category: string; note?: string;
  repeat: Repeat; subtasks: Subtask[]; createdAt: string;
}
export interface NoteItem {
  id: string; title: string; body: string; kind: 'text' | 'checklist';
  items: Subtask[]; pinned: boolean; color: string; tags: string[];
  createdAt: string; updatedAt: string;
}
export interface FocusSession { id: string; minutes: number; taskTitle?: string; endedAt: string; kind: 'single' | 'pomodoro'; }
export interface UrgeLog { id: string; result: 'won' | 'gavein'; app?: string; at: string; }
export interface LockSession { id: string; apps: string[]; minutes: number; startedAt: string; endedAt?: string; brokeEarly: boolean; breakReason?: string; blockName?: string; }
export interface ScheduleBlock { id: string; name: string; days: number[]; start: string; end: string; apps: string[]; enabled: boolean; }
export interface PeriodGoal { id: string; period: 'week' | 'month'; title: string; target?: number; done: boolean; createdAt: string; }
export interface NightReview { date: string; reflection: string; tomorrowTask: string; good?: string; wrong?: string; improve?: string; }
export interface ActiveLock {
  apps: string[]; packages: string[]; endsAt: number; startedAt: string;
  blockName?: string; dndOn?: boolean;
}
export interface Settings {
  theme: 'previous' | 'light' | 'dark'; font: 'default' | 'serif' | 'rounded' | 'mono';
  textScale: number; graphType: 'line' | 'bar';
  dailyFocusTarget: number; defaultTimer: number; defaultLock: number;
  pomodoroFocus: number; pomodoroBreak: number; pomodoroRounds: number; pomodoroLongBreak: number;
  notifications: boolean; nightReviewReminder: boolean; dndInFocus: boolean;
}
export interface UserData {
  why: string; todos: Todo[]; notes: NoteItem[]; sessions: FocusSession[];
  urges: UrgeLog[]; locks: LockSession[]; schedules: ScheduleBlock[];
  goals: PeriodGoal[]; reviews: NightReview[]; lockApps: string[]; lockPackages: string[];
  activeLock: ActiveLock | null;
  settings: Settings; claimedChallenges: string[]; spentStatPoints: Record<string, number>;
  onboarded: boolean; introSeen: boolean;
}
export interface Profile { id: string; name: string; email: string; picture?: string; }
export const emptyData = (): UserData => ({
  why: '', todos: [], notes: [], sessions: [], urges: [], locks: [], schedules: [],
  goals: [], reviews: [], lockApps: ['Instagram', 'YouTube'], lockPackages: [], activeLock: null,
  claimedChallenges: [],
  spentStatPoints: {}, onboarded: false, introSeen: false,
  settings: {
    theme: 'previous', font: 'default', textScale: 1, graphType: 'line',
    dailyFocusTarget: 60, defaultTimer: 25, defaultLock: 60,
    pomodoroFocus: 25, pomodoroBreak: 5, pomodoroRounds: 4, pomodoroLongBreak: 20,
    notifications: true, nightReviewReminder: true, dndInFocus: false,
  },
});
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
export const todayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (key: string, n: number) => {
  const d = new Date(key + 'T12:00:00'); d.setDate(d.getDate() + n); return todayKey(d);
};
