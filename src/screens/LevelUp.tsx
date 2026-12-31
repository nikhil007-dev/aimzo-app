import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  claimXp, dayStats, levelInfo, RANKS, rankFor, streak, taskXp, titleFor,
  totalXP, useStore, weekStartKey, xpBreakdown,
} from '../store';
import { getTheme, Theme } from '../theme';
import { addDays, Priority, todayKey, uid } from '../types';
import { cleanText } from '../security';
import { Card, Chip, CountUp, FadeIn, FillBar, H, Muted, Pop, Ring, styles } from '../components';

type StatKey = 'str' | 'agi' | 'vit' | 'int' | 'focus' | 'discipline';
const STAT_HINTS: Record<StatKey, string> = {
  str: 'Tasks completed',
  agi: 'Sessions & active days',
  vit: 'Lock blocks & endurance',
  int: 'Reviews, notes & goals',
  focus: 'Focus minutes banked',
  discipline: 'Urges beaten & streak',
};
const STAT_ICONS: Record<StatKey, string> = {
  str: '✓', agi: '≋', vit: '♥', int: '▤', focus: '◎', discipline: '⛨',
};
// Older builds stored spent points under display names; map them across.
const OLD_STAT_KEYS: Record<string, StatKey> = {
  Action: 'str', Momentum: 'agi', Endurance: 'vit',
  Mind: 'int', Focus: 'focus', Discipline: 'discipline',
};
const QUEST_ACTIONS: Record<string, { label: string; page: string }> = {
  'focus-25': { label: 'Start focus', page: 'timer' },
  'daily-target': { label: 'Start focus', page: 'timer' },
  'focus-week': { label: 'Start focus', page: 'timer' },
  'tasks-3': { label: 'Open to-do', page: 'todo' },
  'tasks-week': { label: 'Open to-do', page: 'todo' },
  'urge-win': { label: 'Urge button', page: 'urge' },
  'lock-complete': { label: 'Lock apps', page: 'lock' },
  'night-review': { label: 'Night review', page: 'review' },
};
const CONFETTI = [
  { x: -72, y: -58 }, { x: -44, y: -84 }, { x: -12, y: -96 }, { x: 24, y: -90 },
  { x: 58, y: -72 }, { x: 80, y: -40 }, { x: -84, y: -18 }, { x: 86, y: -6 },
];

interface Quest {
  key: string; title: string; detail: string; progress: number; target: number;
  unit: string; rewardXp: number; period: 'daily' | 'weekly';
  complete: boolean; claimed: boolean; periodKey: string;
}

/**
 * Level Up — ported from the designed interface (web LevelUp.tsx):
 * level ring hero with rank ladder, stats grid, daily/weekly challenges
 * with progress + claim, today's synced tasks, XP breakdown, welcome and
 * level-up celebration. All numbers derive from real stored data with the
 * design's XP rules.
 */
export default function LevelUp({ go }: { go: (page: string) => void }) {
  const { data, update, showToast, profile } = useStore();
  const t = getTheme(data.settings);
  const today = todayKey();
  const xp = totalXP(data);
  const { level, xpIntoLevel, xpForNextLevel, xpToNext } = levelInfo(xp);
  const rank = rankFor(level);
  const title = titleFor(level);
  const xpPct = xpIntoLevel / Math.max(1, xpForNextLevel);
  const streakDays = streak(data);
  const [welcome, setWelcome] = useState(false);
  const [celebration, setCelebration] = useState<{ from: number; to: number } | null>(null);
  const [newTask, setNewTask] = useState('');
  const [taskError, setTaskError] = useState('');
  const prevXp = useRef<number | null>(null);

  const levelKey = `aimzo-hunter-level-${profile?.id || 'local'}`;
  useEffect(() => {
    AsyncStorage.getItem(levelKey).then((raw) => {
      const stored = raw == null ? null : Number(raw);
      if (stored == null || Number.isNaN(stored)) {
        AsyncStorage.setItem(levelKey, String(level)).catch(() => {});
        setWelcome(true);
      } else if (level > stored) {
        setCelebration({ from: stored, to: level });
      } else if (level < stored) {
        AsyncStorage.setItem(levelKey, String(level)).catch(() => {});
      }
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, levelKey]);
  useEffect(() => {
    if (prevXp.current != null && xp > prevXp.current) {
      showToast(`+${xp - prevXp.current} XP`);
    }
    prevXp.current = xp;
  }, [xp, showToast]);

  const doneTodos = data.todos.filter((x) => x.done);
  const focusMinutes = data.sessions.reduce((a, s) => a + s.minutes, 0);
  const urgesWon = data.urges.filter((u) => u.result === 'won').length;
  const locksCompleted = data.locks.filter((l) => !l.brokeEarly && l.endedAt).length;
  const goalsDone = data.goals.filter((g) => g.done).length;
  const activeDays = new Set([...data.sessions.map((s) => s.endedAt.slice(0, 10)),
    ...doneTodos.filter((x) => x.doneAt).map((x) => x.doneAt!.slice(0, 10))]).size;

  const bonuses: Record<StatKey, number> = { str: 0, agi: 0, vit: 0, int: 0, focus: 0, discipline: 0 };
  for (const [k, v] of Object.entries(data.spentStatPoints)) {
    const key = (OLD_STAT_KEYS[k] || k) as StatKey;
    if (key in bonuses) bonuses[key] += v;
  }
  const stats: { key: StatKey; label: string; value: number; bonus: number }[] = [
    { key: 'str', label: 'Action', value: 10 + Math.floor(doneTodos.length / 2) + bonuses.str, bonus: bonuses.str },
    { key: 'agi', label: 'Momentum', value: 10 + Math.floor(data.sessions.length / 2) + Math.floor(activeDays / 3) + bonuses.agi, bonus: bonuses.agi },
    { key: 'vit', label: 'Endurance', value: 10 + locksCompleted * 2 + Math.floor(activeDays / 2) + bonuses.vit, bonus: bonuses.vit },
    { key: 'int', label: 'Mind', value: 10 + data.reviews.length * 2 + Math.floor(data.notes.length / 2) + goalsDone * 3 + bonuses.int, bonus: bonuses.int },
    { key: 'focus', label: 'Focus', value: 10 + Math.floor(focusMinutes / 30) + bonuses.focus, bonus: bonuses.focus },
    { key: 'discipline', label: 'Discipline', value: 10 + urgesWon * 3 + streakDays * 2 + locksCompleted + bonuses.discipline, bonus: bonuses.discipline },
  ];
  const statPointsAvailable = Math.max(
    0, (level - 1) * 3 - Object.values(bonuses).reduce((a, b) => a + b, 0));

  const weekStart = weekStartKey(today);
  const inWeek = (key?: string) => !!key && key >= weekStart && key <= addDays(weekStart, 6);
  const todayStats = dayStats(data, today);
  const locksToday = data.locks.filter(
    (l) => l.endedAt?.slice(0, 10) === today && !l.brokeEarly).length;
  const focusWeek = data.sessions
    .filter((s) => inWeek(s.endedAt.slice(0, 10))).reduce((a, s) => a + s.minutes, 0);
  const tasksWeek = doneTodos.filter((x) => inWeek(x.doneAt?.slice(0, 10))).length;
  const questDefs: Omit<Quest, 'complete' | 'claimed' | 'periodKey'>[] = [
    { key: 'focus-25', title: 'Focus 25 minutes', detail: 'Focus for 25 minutes today', progress: todayStats.focusMin, target: 25, unit: 'min', rewardXp: 30, period: 'daily' },
    { key: 'tasks-3', title: 'Finish 3 tasks', detail: 'Complete 3 tasks today', progress: todayStats.tasksDone, target: 3, unit: 'tasks', rewardXp: 40, period: 'daily' },
    { key: 'urge-win', title: 'Beat an urge', detail: 'Beat 1 urge today', progress: todayStats.urgesWon, target: 1, unit: 'urges', rewardXp: 30, period: 'daily' },
    { key: 'lock-complete', title: 'Complete a lock block', detail: 'Complete 1 lock block today', progress: locksToday, target: 1, unit: 'blocks', rewardXp: 30, period: 'daily' },
    { key: 'night-review', title: 'Night review', detail: "Write tonight's review", progress: data.reviews.some((r) => r.date === today) ? 1 : 0, target: 1, unit: 'review', rewardXp: 20, period: 'daily' },
    { key: 'daily-target', title: "Hit today's target", detail: `Hit your ${data.settings.dailyFocusTarget} minute focus target`, progress: todayStats.focusMin, target: Math.max(1, data.settings.dailyFocusTarget), unit: 'min', rewardXp: 50, period: 'daily' },
    { key: 'focus-week', title: 'Focus 300 minutes', detail: 'Focus 300 minutes this week', progress: focusWeek, target: 300, unit: 'min', rewardXp: 150, period: 'weekly' },
    { key: 'tasks-week', title: 'Finish 15 tasks', detail: 'Complete 15 tasks this week', progress: tasksWeek, target: 15, unit: 'tasks', rewardXp: 120, period: 'weekly' },
  ];
  const quests: Quest[] = questDefs.map((q) => {
    const periodKey = q.period === 'weekly' ? weekStart : today;
    return {
      ...q, periodKey,
      progress: Math.min(q.progress, q.target),
      complete: q.progress >= q.target,
      claimed: data.claimedChallenges.includes(`${q.key}:${periodKey}:${q.rewardXp}`),
    };
  });
  const claimable = quests.filter((q) => q.complete && !q.claimed).length;
  const todayXp =
    doneTodos.filter((x) => x.doneAt?.slice(0, 10) === today).reduce((a, x) => a + taskXp(x), 0)
    + todayStats.focusMin
    + data.sessions.filter((s) => s.endedAt.slice(0, 10) === today).length * 5
    + todayStats.urgesWon * 40 + locksToday * 25
    + (data.reviews.some((r) => r.date === today) ? 20 : 0)
    + data.claimedChallenges
      .filter((id) => id.includes(`:${today}:`) || id.includes(`:${weekStart}:`))
      .reduce((a, id) => a + claimXp(id), 0);

  const taskQuests = data.todos
    .filter((x) => (!x.done && (!x.due || x.due <= today)) || (x.done && x.doneAt?.slice(0, 10) === today))
    .sort((a, b) => Number(a.done) - Number(b.done)
      || ({ high: 3, medium: 2, low: 1 }[b.priority] - { high: 3, medium: 2, low: 1 }[a.priority]))
    .slice(0, 12);
  const clearedToday = taskQuests.filter((x) => x.done).length;
  const breakdown = xpBreakdown(data);

  const claim = (q: Quest) => {
    update((d) => ({ ...d, claimedChallenges: [...d.claimedChallenges, `${q.key}:${q.periodKey}:${q.rewardXp}`] }));
    showToast(`+${q.rewardXp} XP claimed`);
  };
  const addTask = () => {
    const titleText = cleanText(newTask, 160);
    if (!titleText) { setTaskError('Write the task first.'); return; }
    setTaskError('');
    update((d) => ({
      ...d,
      todos: [{
        id: uid(), title: titleText, done: false, priority: 'medium' as Priority,
        due: today, starred: false, category: 'General', repeat: 'none' as const,
        subtasks: [], createdAt: new Date().toISOString(),
      }, ...d.todos],
    }));
    setNewTask('');
  };

  const renderQuest = (q: Quest, i: number) => {
    const action = QUEST_ACTIONS[q.key];
    return (
      <FadeIn key={q.key} delay={i * 50}>
        <Card t={t} style={{ paddingVertical: 14 }}>
          <View style={[styles.row, { alignItems: 'flex-start' }]}>
            <View style={{ flex: 1 }}>
              <View style={[styles.row, { flexWrap: 'wrap', gap: 6 }]}>
                <Text style={{ color: t.text, fontWeight: '800', fontSize: 15 }}>{q.title}</Text>
                {q.complete && !q.claimed && (
                  <View style={{ backgroundColor: t.accent, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
                    <Text style={{ color: t.dark ? '#111113' : '#fff', fontSize: 11, fontWeight: '800' }}>Done</Text>
                  </View>
                )}
                {q.claimed && (
                  <View style={{ borderWidth: 1, borderColor: t.border, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
                    <Text style={{ color: t.muted, fontSize: 11, fontWeight: '600' }}>Claimed ✓</Text>
                  </View>
                )}
              </View>
              <Muted t={t} size={13}>{q.detail}</Muted>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ color: t.accent, fontWeight: '800' }}>+{q.rewardXp} XP</Text>
              <Muted t={t} size={12}>{q.progress}/{q.target} {q.unit}</Muted>
            </View>
          </View>
          <View style={{ marginTop: 10 }}>
            <FillBar pct={q.progress / Math.max(1, q.target)} color={t.accent} track={t.border} height={8} delay={i * 60} />
          </View>
          {q.complete && !q.claimed ? (
            <Pressable onPress={() => claim(q)}
              style={({ pressed }) => ({
                backgroundColor: t.accent, borderRadius: 999, paddingVertical: 11,
                alignItems: 'center', marginTop: 12, opacity: pressed ? 0.88 : 1,
              })}>
              <Text style={{ color: t.dark ? '#111113' : '#fff', fontWeight: '800' }}>Claim +{q.rewardXp} XP</Text>
            </Pressable>
          ) : !q.claimed && action ? (
            <Pressable onPress={() => go(action.page)} style={{ marginTop: 8 }}>
              <Text style={{ color: t.accent, fontWeight: '700' }}>{action.label} →</Text>
            </Pressable>
          ) : null}
        </Card>
      </FadeIn>
    );
  };

  const sectionHead = (label: string, right: string) => (
    <View style={[styles.row, { justifyContent: 'space-between', marginTop: 22 }]}>
      <H t={t} size={20}>{label}</H>
      <Muted t={t} size={13}>{right}</Muted>
    </View>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={styles.screen}
      keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <FadeIn>
        <View style={[styles.row, { justifyContent: 'space-between', alignItems: 'flex-start' }]}>
          <View style={{ flex: 1 }}>
            <H t={t} size={28}>Level Up</H>
            <Muted t={t}>Your progress, levelled up. Real work earns the XP.</Muted>
          </View>
          <Chip t={t} label="← Home" active={false} onPress={() => go('home')} />
        </View>
      </FadeIn>

      {welcome && (
        <FadeIn delay={40}>
          <Card t={t} style={{ backgroundColor: t.accent, borderColor: t.accent, padding: 20 }}>
            <Text style={{ color: t.dark ? '#111113' : '#fff', fontSize: 20, fontWeight: '800' }}>Welcome to Level Up</Text>
            <Text style={{ color: t.dark ? '#2c3a1e' : '#e4eedd', marginTop: 4, lineHeight: 20 }}>
              Your past work already counts — you start at Level {level}, Rank {rank}.
              Finish tasks, focus sessions and challenges to level up.
            </Text>
            <Pressable onPress={() => setWelcome(false)}
              style={({ pressed }) => ({
                alignSelf: 'flex-start', backgroundColor: t.dark ? '#111113' : '#fff',
                borderRadius: 999, paddingHorizontal: 20, paddingVertical: 9, marginTop: 14,
                opacity: pressed ? 0.85 : 1,
              })}>
              <Text style={{ color: t.dark ? t.accent : t.accent, fontWeight: '800' }}>Got it</Text>
            </Pressable>
          </Card>
        </FadeIn>
      )}

      {/* Level hero */}
      <FadeIn delay={60}>
        <Card t={t} style={{ padding: 20 }}>
          <View style={[styles.row, { gap: 20 }]}>
            <Ring size={116} pct={xpPct} color={t.accent} track={t.border}>
              <Muted t={t} size={10}>LEVEL</Muted>
              <CountUp value={level} style={{ color: t.text, fontSize: 40, fontWeight: '800', lineHeight: 44 }} />
            </Ring>
            <View style={{ flex: 1 }}>
              <View style={styles.row}>
                {profile?.picture
                  ? <Image source={{ uri: profile.picture }} style={{ width: 44, height: 44, borderRadius: 22 }} />
                  : (
                    <View style={{
                      width: 44, height: 44, borderRadius: 22, backgroundColor: t.accent,
                      alignItems: 'center', justifyContent: 'center',
                    }}>
                      <Text style={{ color: t.dark ? '#111113' : '#fff', fontSize: 18, fontWeight: '800' }}>
                        {(profile?.name?.trim()[0] || 'A').toUpperCase()}
                      </Text>
                    </View>
                  )}
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ color: t.text, fontSize: 19, fontWeight: '800' }}>
                    {profile?.name || 'You'}
                  </Text>
                  <Muted t={t} size={13}>{title}</Muted>
                </View>
              </View>
              <View style={[styles.row, { flexWrap: 'wrap', marginTop: 12, gap: 6 }]}>
                <View style={{ backgroundColor: t.accent, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 }}>
                  <Text style={{ color: t.dark ? '#111113' : '#fff', fontWeight: '800', fontSize: 13 }}>Rank {rank}</Text>
                </View>
                {streakDays > 0 && (
                  <View style={{ backgroundColor: t.bg, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 }}>
                    <Text style={{ color: t.text, fontWeight: '600', fontSize: 13 }}>🔥 {streakDays}-day streak</Text>
                  </View>
                )}
                <View style={{ backgroundColor: t.bg, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 }}>
                  <Text style={{ color: t.text, fontWeight: '600', fontSize: 13 }}>+{todayXp} XP today</Text>
                </View>
              </View>
            </View>
          </View>
          <View style={{ marginTop: 18 }}>
            <View style={[styles.row, { justifyContent: 'space-between' }]}>
              <Muted t={t} size={12}>XP {xpIntoLevel.toLocaleString()} / {xpForNextLevel.toLocaleString()}</Muted>
              <Text style={{ color: t.text, fontSize: 12, fontWeight: '700' }}>
                {xpToNext.toLocaleString()} XP to Level {level + 1}
              </Text>
            </View>
            <View style={{ marginTop: 6 }}>
              <FillBar pct={xpPct} color={t.accent} track={t.border} height={8} />
            </View>
            <Muted t={t} size={12}>{xp.toLocaleString()} XP total</Muted>
          </View>
          <View style={[styles.row, { justifyContent: 'space-between', marginTop: 14 }]}>
            {RANKS.map((r) => {
              const reached = level >= r.level;
              const current = rank === r.rank;
              return (
                <View key={r.rank} style={{ alignItems: 'center', gap: 3, flex: 1 }}>
                  <View style={{
                    width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
                    backgroundColor: current ? t.accent : 'transparent',
                    borderWidth: current ? 0 : reached ? 2 : 1,
                    borderColor: reached ? t.accent : t.border,
                  }}>
                    <Text style={{
                      fontWeight: '800', fontSize: 14,
                      color: current ? (t.dark ? '#111113' : '#fff') : reached ? t.accent : t.muted,
                    }}>{r.rank}</Text>
                  </View>
                  <Muted t={t} size={10}>Lv {r.level}</Muted>
                </View>
              );
            })}
          </View>
        </Card>
      </FadeIn>

      {!!data.why && (
        <FadeIn delay={80}>
          <Text style={{ color: t.muted, fontStyle: 'italic', textAlign: 'center', fontSize: 14 }}>
            “{data.why}”
          </Text>
        </FadeIn>
      )}

      {/* Stats */}
      {sectionHead('Stats', statPointsAvailable > 0
        ? `${statPointsAvailable} point${statPointsAvailable === 1 ? '' : 's'} to spend`
        : '+3 points every level')}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {stats.map((stat, i) => (
          <FadeIn key={stat.key} delay={i * 45} style={{ width: '48.5%' }}>
            <Card t={t} style={{ paddingVertical: 14 }}>
              <View style={[styles.row, { justifyContent: 'space-between' }]}>
                <Text style={{ color: t.text, fontWeight: '800', fontSize: 14 }}>
                  <Text style={{ color: t.accent }}>{STAT_ICONS[stat.key]} </Text>{stat.label}
                </Text>
                <View style={[styles.row, { gap: 6 }]}>
                  <CountUp value={stat.value} style={{ color: t.text, fontSize: 18, fontWeight: '800' }} />
                  {statPointsAvailable > 0 && (
                    <Pressable
                      onPress={() => update((d) => ({
                        ...d,
                        spentStatPoints: { ...d.spentStatPoints, [stat.key]: (d.spentStatPoints[stat.key] || 0) + 1 },
                      }))}
                      style={({ pressed }) => ({
                        width: 28, height: 28, borderRadius: 14, backgroundColor: t.accent,
                        alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1,
                      })}>
                      <Text style={{ color: t.dark ? '#111113' : '#fff', fontWeight: '800', fontSize: 16 }}>+</Text>
                    </Pressable>
                  )}
                </View>
              </View>
              <View style={{ marginTop: 10 }}>
                <FillBar pct={stat.value / (stat.value + 40)} color={t.accent} track={t.border} height={6} delay={i * 60} />
              </View>
              <Muted t={t} size={11}>
                {STAT_HINTS[stat.key]}
                {stat.bonus > 0 ? ` · +${stat.bonus} from points` : ''}
              </Muted>
            </Card>
          </FadeIn>
        ))}
      </View>

      {/* Daily challenges */}
      {sectionHead('Daily challenges', claimable > 0
        ? `${claimable} reward${claimable === 1 ? '' : 's'} ready` : 'Reset at midnight')}
      {quests.filter((q) => q.period === 'daily').map(renderQuest)}

      {/* Today's tasks */}
      {sectionHead("Today's tasks", `${clearedToday} done today`)}
      <Muted t={t} size={13}>Your real tasks — ticking one here ticks it in To-do and Home too.</Muted>
      <View style={styles.row}>
        <TextInput
          style={[styles.input, { flex: 1, backgroundColor: t.surface, color: t.text, borderColor: t.border }]}
          placeholder="Add a task… e.g. Finish chapter 4" placeholderTextColor={t.muted}
          value={newTask} onChangeText={setNewTask} maxLength={160}
          onSubmitEditing={addTask} returnKeyType="done" />
        <Pressable onPress={addTask}
          style={({ pressed }) => ({
            backgroundColor: t.accent, borderRadius: 14, paddingHorizontal: 20, paddingVertical: 13,
            opacity: pressed ? 0.88 : 1,
          })}>
          <Text style={{ color: t.dark ? '#111113' : '#fff', fontWeight: '800' }}>Add</Text>
        </Pressable>
      </View>
      {!!taskError && <Text style={{ color: t.danger, fontWeight: '600' }}>{taskError}</Text>}
      {taskQuests.length === 0 ? (
        <Card t={t}><Muted t={t}>Nothing on today's list. Add a task above to earn your first XP.</Muted></Card>
      ) : taskQuests.map((task, i) => {
        const xpValue = taskXp(task);
        return (
          <FadeIn key={task.id} delay={i * 40}>
            <Card t={t} style={{ paddingVertical: 13 }}>
              <View style={styles.row}>
                <Pressable
                  onPress={() => update((d) => ({
                    ...d,
                    todos: d.todos.map((x) => x.id === task.id
                      ? { ...x, done: !x.done, doneAt: !x.done ? new Date().toISOString() : undefined } : x),
                  }))}
                  style={({ pressed }) => ({
                    width: 32, height: 32, borderRadius: 16, borderWidth: 2,
                    borderColor: task.done ? t.accent : t.border,
                    backgroundColor: task.done ? t.accent : 'transparent',
                    alignItems: 'center', justifyContent: 'center',
                    transform: [{ scale: pressed ? 0.9 : 1 }],
                  })}>
                  {task.done && <Text style={{ color: '#fff', fontWeight: '800' }}>✓</Text>}
                </Pressable>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{
                    color: task.done ? t.muted : t.text, fontWeight: '600', fontSize: 15,
                    textDecorationLine: task.done ? 'line-through' : 'none',
                  }}>
                    {task.starred ? '★ ' : ''}{task.title}
                  </Text>
                  <Muted t={t} size={11}>
                    {task.priority === 'high' ? 'High priority' : task.priority === 'medium' ? 'Medium priority' : 'Low priority'}
                    {task.category ? ` · ${task.category}` : ''}
                    {!task.done && task.due && task.due < today ? ' · overdue' : ''}
                  </Muted>
                </View>
                <Text style={{ color: task.done ? t.muted : t.accent, fontWeight: '800' }}>+{xpValue} XP</Text>
              </View>
            </Card>
          </FadeIn>
        );
      })}

      {/* Weekly challenges */}
      {sectionHead('Weekly challenges', 'Bigger rewards')}
      {quests.filter((q) => q.period === 'weekly').map(renderQuest)}

      {/* XP breakdown */}
      <FadeIn delay={60}>
        <Card t={t} style={{ padding: 20, marginTop: 22 }}>
          <H t={t} size={17}>Where your XP came from</H>
          {breakdown.length === 0 ? (
            <Muted t={t}>No XP yet. Tick a task or finish a focus session to begin.</Muted>
          ) : (
            <>
              {breakdown.map((row) => (
                <View key={row.label} style={[styles.row, { justifyContent: 'space-between', paddingVertical: 4 }]}>
                  <Muted t={t} size={14}>{row.label}</Muted>
                  <Text style={{ color: t.text, fontWeight: '700' }}>{row.xp.toLocaleString()} XP</Text>
                </View>
              ))}
              <View style={[styles.row, {
                justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: t.border,
                paddingTop: 10, marginTop: 6,
              }]}>
                <Text style={{ color: t.text, fontWeight: '700' }}>Total</Text>
                <Text style={{ color: t.accent, fontSize: 18, fontWeight: '800' }}>{xp.toLocaleString()} XP</Text>
              </View>
            </>
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
            {[
              [`${doneTodos.length}`, 'tasks done'],
              [`${focusMinutes}m`, 'focused'],
              [`${urgesWon}`, 'urges beaten'],
              [`${locksCompleted}`, 'lock blocks'],
              [`${data.reviews.length}`, 'night reviews'],
              [`${activeDays}`, 'active days'],
            ].map(([value, label]) => (
              <View key={label} style={{
                width: '31.5%', backgroundColor: t.bg, borderRadius: 16,
                paddingVertical: 10, alignItems: 'center',
              }}>
                <Text style={{ color: t.text, fontWeight: '800', fontSize: 15 }}>{value}</Text>
                <Muted t={t} size={9}>{label.toUpperCase()}</Muted>
              </View>
            ))}
          </View>
          <Muted t={t} size={11}>
            How XP works: task +10–30 by priority (★ +5, capped at 30), task step +3, focus +1 per
            minute and +5 per session, urge beaten +40, night review +20, lock block +25,
            weekly/monthly goal +50, active day +10, plus challenge rewards. Un-ticking a task
            adjusts its XP back automatically.
          </Muted>
        </Card>
      </FadeIn>

      {/* Level-up celebration */}
      <Modal visible={!!celebration} transparent animationType="fade">
        <View style={{
          flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center',
          justifyContent: 'center', padding: 22,
        }}>
          <FadeIn style={{ width: '100%', maxWidth: 380 }}>
            <Card t={t} style={{ alignItems: 'center', paddingVertical: 30, paddingHorizontal: 24 }}>
              <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                {CONFETTI.map((piece, i) => (
                  <ConfettiDot key={i} t={t} x={piece.x} y={piece.y} delay={i * 35} />
                ))}
                <Pop trigger={celebration?.to}>
                  <Ring size={128} pct={xpPct} color={t.accent} track={t.border}>
                    <Muted t={t} size={10}>LEVEL</Muted>
                    <Text style={{ color: t.text, fontSize: 44, fontWeight: '800', lineHeight: 48 }}>
                      {celebration?.to}
                    </Text>
                  </Ring>
                </Pop>
              </View>
              <Text style={{ color: t.text, fontSize: 26, fontWeight: '800', marginTop: 16 }}>Level up!</Text>
              <Muted t={t}>
                Level {celebration?.from} → Level {celebration?.to} · Rank {rank} · {title}
              </Muted>
              <Muted t={t} size={13}>
                +{celebration ? 3 * (celebration.to - celebration.from) : 0} stat points
                {statPointsAvailable > 0 ? ` · ${statPointsAvailable} ready to spend in Stats` : ''}
              </Muted>
              <Pressable
                onPress={() => {
                  AsyncStorage.setItem(levelKey, String(level)).catch(() => {});
                  setCelebration(null);
                }}
                style={({ pressed }) => ({
                  backgroundColor: t.accent, borderRadius: 999, paddingVertical: 14,
                  alignSelf: 'stretch', alignItems: 'center', marginTop: 18,
                  opacity: pressed ? 0.88 : 1,
                })}>
                <Text style={{ color: t.dark ? '#111113' : '#fff', fontWeight: '800', fontSize: 16 }}>
                  Nice, keep going
                </Text>
              </Pressable>
            </Card>
          </FadeIn>
        </View>
      </Modal>
    </ScrollView>
  );
}

function ConfettiDot({ t, x, y, delay }: { t: Theme; x: number; y: number; delay: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.timing(v, {
      toValue: 1, duration: 850, delay,
      easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true,
    });
    a.start();
    return () => a.stop();
  }, [v, delay]);
  const colors = [t.accent, t.danger, t.accent2, t.gold];
  return (
    <Animated.View pointerEvents="none" style={{
      position: 'absolute', width: 8, height: 8, borderRadius: 4,
      backgroundColor: colors[Math.abs(x + y) % colors.length],
      opacity: v.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0, 1, 0] }),
      transform: [
        { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, x] }) },
        { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, y] }) },
        { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
      ],
    }} />
  );
}
