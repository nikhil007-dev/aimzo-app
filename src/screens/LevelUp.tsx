import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { dayStats, levelFor, rankFor, totalXP, useStore, xpForLevel } from '../store';
import { getTheme } from '../theme';
import { todayKey } from '../types';
import { Card, Chip, H, Muted, Ring, styles } from '../components';

/** Calm Aimzo-style Level Up (not gaming): levels/XP/ranks/challenges, synced tasks. */
export default function LevelUp() {
  const { data, update, showToast, profile } = useStore();
  const t = getTheme(data.settings);
  const xp = totalXP(data); const level = levelFor(xp); const rank = rankFor(level);
  const cur = xpForLevel(level), next = xpForLevel(level + 1);
  const pct = (xp - cur) / Math.max(1, next - cur);
  const today = dayStats(data, todayKey());
  const statPoints = (level - 1) * 3 - Object.values(data.spentStatPoints).reduce((a, b) => a + b, 0);
  const base: Record<string, number> = {
    Action: 10 + data.todos.filter((x) => x.done).length,
    Momentum: 10 + data.sessions.length,
    Endurance: 10 + data.locks.filter((l) => !l.brokeEarly && l.endedAt).length * 2,
    Mind: 10 + data.notes.length + data.reviews.length,
    Focus: 10 + Math.floor(data.sessions.reduce((a, s) => a + s.minutes, 0) / 25),
    Discipline: 10 + data.urges.filter((u) => u.result === 'won').length * 2,
  };
  const challenges = [
    { id: `d-tasks-${todayKey()}`, label: 'Complete 3 tasks today', done: today.tasksDone >= 3 },
    { id: `d-focus-${todayKey()}`, label: 'Focus 25 minutes today', done: today.focusMin >= 25 },
    { id: `d-urge-${todayKey()}`, label: 'Defeat 1 urge today', done: today.urgesWon >= 1 },
    { id: `d-review-${todayKey()}`, label: 'Write tonight\'s review', done: data.reviews.some((r) => r.date === todayKey()) },
  ];
  const todays = data.todos.filter((x) => !x.due || x.due <= todayKey()).slice(0, 8);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={styles.screen}>
      <H t={t} size={24}>Level Up</H>
      <Card t={t}>
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Ring size={150} pct={pct} color={t.gold} track={t.surface2}>
            <Text style={{ color: t.text, fontSize: 34, fontWeight: '800' }}>{level}</Text>
            <Muted t={t} size={11}>level</Muted>
          </Ring>
          <Text style={{ color: t.text, fontWeight: '700' }}>{profile?.name} · Rank {rank}</Text>
          <Muted t={t}>{xp} XP · {next - xp} XP to level {level + 1}</Muted>
          <View style={styles.row}>
            {['E', 'D', 'C', 'B', 'A', 'S'].map((r) => (
              <View key={r} style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: r === rank ? t.gold : t.surface2 }}>
                <Text style={{ fontWeight: '800', color: r === rank ? '#1b1f4b' : t.muted }}>{r}</Text>
              </View>
            ))}
          </View>
        </View>
      </Card>
      <Card t={t}>
        <H t={t} size={16}>Stats {statPoints > 0 ? `· ${statPoints} points to spend` : ''}</H>
        {Object.entries(base).map(([name, v]) => (
          <View key={name} style={[styles.row, { paddingVertical: 6 }]}>
            <Text style={{ color: t.text, flex: 1 }}>{name}</Text>
            <View style={{ flex: 2, height: 8, backgroundColor: t.surface2, borderRadius: 4 }}>
              <View style={{ width: `${Math.min(100, v * 2)}%`, height: 8, backgroundColor: t.accent, borderRadius: 4 }} />
            </View>
            <Text style={{ color: t.text, fontWeight: '700', width: 36, textAlign: 'right' }}>{v + (data.spentStatPoints[name] || 0)}</Text>
            {statPoints > 0 && (
              <Pressable onPress={() => update((d) => ({ ...d, spentStatPoints: { ...d.spentStatPoints, [name]: (d.spentStatPoints[name] || 0) + 1 } }))}>
                <Text style={{ color: t.gold, fontWeight: '800', fontSize: 18 }}>+</Text>
              </Pressable>
            )}
          </View>
        ))}
      </Card>
      <Card t={t}>
        <H t={t} size={16}>Daily challenges</H>
        {challenges.map((c) => {
          const claimed = data.claimedChallenges.includes(c.id);
          return (
            <View key={c.id} style={[styles.row, { paddingVertical: 7 }]}>
              <Text style={{ color: t.text, flex: 1 }}>{c.done ? '✅' : '⬜'} {c.label}</Text>
              {c.done && !claimed && (
                <Chip t={t} label="Claim +30 XP" active onPress={() => {
                  update((d) => ({ ...d, claimedChallenges: [...d.claimedChallenges, c.id] }));
                  showToast('+30 XP claimed');
                }} />
              )}
              {claimed && <Muted t={t}>Claimed</Muted>}
            </View>
          );
        })}
      </Card>
      <Card t={t}>
        <H t={t} size={16}>Today's tasks</H>
        <Muted t={t} size={11}>Ticking here ticks in To-do/Home too — same data.</Muted>
        {todays.map((task) => (
          <View key={task.id} style={[styles.row, { paddingVertical: 7 }]}>
            <Pressable onPress={() => update((d) => ({
              ...d, todos: d.todos.map((x) => x.id === task.id
                ? { ...x, done: !x.done, doneAt: !x.done ? new Date().toISOString() : undefined } : x),
            }))} style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: t.accent, backgroundColor: task.done ? t.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
              {task.done && <Text style={{ color: '#fff', fontWeight: '800' }}>✓</Text>}
            </Pressable>
            <Text style={{ color: t.text, flex: 1, textDecorationLine: task.done ? 'line-through' : 'none' }}>{task.title}</Text>
            <Muted t={t} size={11}>+{task.priority === 'high' ? 30 : task.priority === 'medium' ? 20 : 10} XP</Muted>
          </View>
        ))}
        {todays.length === 0 && <Muted t={t}>No tasks today. Add one in To-do.</Muted>}
      </Card>
    </ScrollView>
  );
}
