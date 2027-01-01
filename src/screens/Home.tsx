import React, { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import {
  dayStats, levelInfo, rankFor, streak, taskXp, totalXP, useStore,
} from '../store';
import { getTheme } from '../theme';
import { addDays, todayKey } from '../types';
import { quoteOfDay } from '../quotes';
import {
  Card, Chip, CountUp, FadeIn, FillBar, Graph, H, Muted, Pulse, Ring, StrikeText, TaskCheck, styles,
} from '../components';

/**
 * Home — score/streak hero, next best move, quote of the day, quick-start
 * focus presets, level progress, week strip, today's tasks,
 * 7-day line graph, recent activity and
 * goals. Every card is live data and every tap goes somewhere real.
 */
export default function Home({ go }: { go: (page: string) => void }) {
  const { data, profile, update, showToast } = useStore();
  const t = getTheme(data.settings);
  const today = todayKey();
  const stats = dayStats(data, today);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const todays = data.todos.filter((x) => !x.done && (!x.due || x.due <= today))
    .sort((a, b) => Number(b.starred) - Number(a.starred) || a.title.localeCompare(b.title)).slice(0, 5);
  const doneToday = data.todos.filter((x) => x.doneAt?.slice(0, 10) === today).length;
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const streakDays = streak(data);
  const xp = totalXP(data);
  const { level, xpIntoLevel, xpForNextLevel, xpToNext } = levelInfo(xp);

  const nextMove = todays.length === 0 ? { label: 'Add your first task for today', page: 'todo' }
    : stats.focusMin === 0 ? { label: `Start focus on “${todays[0].title}”`, page: 'timer' }
    : !data.reviews.some((r) => r.date === today) && hour >= 19 ? { label: 'Do your night review', page: 'review' }
    : { label: 'Lock distracting apps for 1 hour', page: 'lock' };
  const toggle = (id: string) => update((d) => ({
    ...d, todos: d.todos.map((x) => x.id === id ? { ...x, done: true, doneAt: new Date().toISOString() } : x),
  }));

  const activity = [
    ...data.sessions.slice(0, 6).map((s) => ({
      at: s.endedAt, icon: '⏱', text: `${s.minutes} min focus${s.taskTitle ? ` — ${s.taskTitle}` : ''}`,
    })),
    ...data.urges.slice(0, 6).map((u) => ({
      at: u.at, icon: '⚡', text: u.result === 'won' ? 'Urge defeated' : `Gave in · ${u.app || '?'}`,
    })),
    ...data.locks.slice(0, 4).map((l) => ({
      at: l.endedAt || l.startedAt, icon: '🔒',
      text: `${l.blockName || 'Lock'} ${l.minutes} min${l.brokeEarly ? ' (broke early)' : ' completed'}`,
    })),
    ...data.todos.filter((x) => x.doneAt).slice(0, 6).map((x) => ({
      at: x.doneAt!, icon: '✓', text: `Task done — ${x.title}`,
    })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5);

  const activeLock = data.activeLock && data.activeLock.endsAt > Date.now() ? data.activeLock : null;
  const [, setTick] = useState(0);
  const [completing, setCompleting] = useState<string | null>(null);
  useEffect(() => {
    if (!activeLock) return;
    const iv = setInterval(() => setTick((v) => v + 1), 1000);
    return () => clearInterval(iv);
  }, [activeLock?.endsAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const lockLeft = activeLock ? Math.max(0, Math.round((activeLock.endsAt - Date.now()) / 1000)) : 0;

  const quickStart = (mins: number) => {
    update((d) => ({ ...d, settings: { ...d.settings, defaultTimer: mins } }));
    go('timer');
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={styles.screen}
      keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <FadeIn>
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <View>
            <Muted t={t}>{greeting},</Muted>
            <H t={t} size={26}>{profile?.name || 'Friend'}</H>
            <Muted t={t} size={12}>To-do, timer, block distractions and notes — all in one.</Muted>
          </View>
          <Pressable onPress={() => go('profile')}>
            {profile?.picture
              ? <Image source={{ uri: profile.picture }} style={{ width: 48, height: 48, borderRadius: 24 }} />
              : (
                <View style={{
                  width: 48, height: 48, borderRadius: 24, backgroundColor: t.accent,
                  alignItems: 'center', justifyContent: 'center',
                }}>
                  <Text style={{ color: t.dark ? '#111113' : '#fff', fontSize: 20, fontWeight: '800' }}>
                    {(profile?.name?.trim()[0] || 'A').toUpperCase()}
                  </Text>
                </View>
              )}
          </Pressable>
        </View>
      </FadeIn>

      {activeLock && (
        <FadeIn delay={30}>
          <Pressable onPress={() => go('lock')}>
            <Card t={t} style={{ backgroundColor: t.accent, borderColor: t.accent }}>
              <Text style={{ color: t.dark ? '#111113' : '#fff', fontWeight: '800', fontSize: 16 }}>
                🔒 {activeLock.blockName || 'Lock'} active · {Math.floor(lockLeft / 60)}:{String(lockLeft % 60).padStart(2, '0')} left
              </Text>
              <Text style={{ color: t.dark ? '#2c3a1e' : '#dfe8d8' }}>
                Blocking {activeLock.apps.join(', ')} — tap to manage.
              </Text>
            </Card>
          </Pressable>
        </FadeIn>
      )}

      <FadeIn delay={50}>
        <Card t={t}>
          <View style={[styles.row, { justifyContent: 'space-around' }]}>
            <Ring pct={stats.score / 100} color={t.accent} track={t.surface2}>
              <CountUp value={stats.score} style={{ color: t.text, fontSize: 32, fontWeight: '800' }} />
              <Muted t={t} size={11}>daily score</Muted>
            </Ring>
            <View style={{ gap: 9 }}>
              <View style={styles.row}>
                <Pulse min={1} max={1.12} duration={1800}><Text style={{ fontSize: 18 }}>🔥</Text></Pulse>
                <Text style={{ color: t.text, fontWeight: '800', fontSize: 16 }}>{streakDays} day streak</Text>
              </View>
              <View>
                <Muted t={t} size={12}>{stats.focusMin} / {data.settings.dailyFocusTarget} focus min</Muted>
                <View style={{ marginTop: 4, width: 150 }}>
                  <FillBar pct={stats.focusMin / Math.max(1, data.settings.dailyFocusTarget)}
                    color={t.accent} track={t.surface2} height={7} />
                </View>
              </View>
              <Muted t={t} size={12}>{doneToday} tasks done · {stats.urgesWon} urges defeated</Muted>
            </View>
          </View>
          {/* Week strip */}
          <View style={[styles.row, { justifyContent: 'space-between', marginTop: 16 }]}>
            {week.map((d, i) => {
              const s = dayStats(data, d);
              const isToday = d === today;
              return (
                <View key={d} style={{ alignItems: 'center', gap: 4, flex: 1 }}>
                  <View style={{
                    width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center',
                    backgroundColor: s.score > 0 ? t.accent : t.surface2,
                    borderWidth: isToday ? 2 : 0, borderColor: t.text,
                    opacity: s.score > 0 ? 0.35 + (s.score / 100) * 0.65 : 1,
                  }}>
                    <Text style={{
                      fontSize: 11, fontWeight: '800',
                      color: s.score > 0 ? (t.dark ? '#111113' : '#fff') : t.muted,
                    }}>{s.score || '·'}</Text>
                  </View>
                  <Muted t={t} size={10}>{'SMTWTFS'[new Date(d + 'T12:00:00').getDay()]}</Muted>
                </View>
              );
            })}
          </View>
        </Card>
      </FadeIn>

      <FadeIn delay={90}>
        <Pressable onPress={() => go(nextMove.page)}>
          <Card t={t} style={{ backgroundColor: t.accent, borderColor: t.accent }}>
            <Muted t={{ ...t, muted: t.dark ? '#2c3a1e' : '#dfe8d8' }} size={12}>NEXT BEST MOVE</Muted>
            <Text style={{ color: t.dark ? '#111113' : '#fff', fontSize: 17, fontWeight: '800' }}>{nextMove.label} →</Text>
          </Card>
        </Pressable>
      </FadeIn>

      <FadeIn delay={120}>
        <Card t={t}>
          <Muted t={t} size={11}>QUOTE OF THE DAY</Muted>
          <Text style={{ color: t.text, fontSize: 17, fontWeight: '700', lineHeight: 24, marginTop: 4 }}>
            “{quoteOfDay()}”
          </Text>
          {!!data.why && (
            <Text style={{ color: t.muted, fontStyle: 'italic', marginTop: 8 }}>
              Your why: “{data.why}”
            </Text>
          )}
        </Card>
      </FadeIn>

      <FadeIn delay={150}>
        <Card t={t}>
          <View style={[styles.row, { justifyContent: 'space-between' }]}>
            <H t={t} size={16}>Quick-start focus</H>
            <Muted t={t} size={11}>tap a length, press start</Muted>
          </View>
          <View style={[styles.row, { flexWrap: 'wrap', marginTop: 12 }]}>
            {[10, 25, 45, 60, 90].map((m) => (
              <Chip key={m} t={t} label={`${m} min`} active={data.settings.defaultTimer === m}
                onPress={() => quickStart(m)} />
            ))}
          </View>
          <View style={[styles.row, { flexWrap: 'wrap', marginTop: 12 }]}>
            {[['Lock apps', 'lock'], ['Level Up', 'levelup'], ['Night review', 'review'], ['Data', 'data']]
              .map(([label, page]) => (
                <Pressable key={page} onPress={() => go(page)} style={{ flexGrow: 1 }}>
                  <View style={{
                    backgroundColor: t.surface2, borderRadius: 14, paddingVertical: 11,
                    paddingHorizontal: 8, alignItems: 'center',
                  }}>
                    <Text style={{ color: t.text, fontWeight: '700', fontSize: 13 }}>{label}</Text>
                  </View>
                </Pressable>
              ))}
          </View>
        </Card>
      </FadeIn>

      <FadeIn delay={180}>
        <Pressable onPress={() => go('levelup')}>
          <Card t={t}>
            <View style={styles.row}>
              <Ring size={72} pct={xpIntoLevel / Math.max(1, xpForNextLevel)} color={t.accent} track={t.surface2}>
                <Text style={{ color: t.text, fontSize: 20, fontWeight: '800' }}>{level}</Text>
              </Ring>
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.text, fontWeight: '800', fontSize: 16 }}>
                  Level {level} · Rank {rankFor(level)}
                </Text>
                <Muted t={t} size={12}>{xp.toLocaleString()} XP · {xpToNext} XP to Level {level + 1}</Muted>
                <View style={{ marginTop: 7 }}>
                  <FillBar pct={xpIntoLevel / Math.max(1, xpForNextLevel)} color={t.accent} track={t.surface2} height={7} />
                </View>
              </View>
              <Text style={{ color: t.muted, fontSize: 20 }}>›</Text>
            </View>
          </Card>
        </Pressable>
      </FadeIn>

      <FadeIn delay={210}>
        <Card t={t}>
          <View style={[styles.row, { justifyContent: 'space-between' }]}>
            <H t={t} size={17}>Today's tasks</H>
            <Muted t={t} size={12}>{doneToday} done</Muted>
          </View>
          {todays.length === 0 && <Muted t={t}>Nothing pending. Add a task in To-do.</Muted>}
          {todays.map((task) => (
            <View key={task.id} style={[styles.row, { paddingVertical: 8 }]}>
              <TaskCheck t={t} done={false} xp={taskXp(task)} size={27}
                onStart={() => setCompleting(task.id)}
                onToggle={() => { setCompleting(null); toggle(task.id); showToast('Task done. Well done!'); }} />
              <View style={{ flex: 1 }}>
                <StrikeText t={t} active={completing === task.id} done={false} style={{ fontSize: 15 }}>
                  {task.starred ? '⭐ ' : ''}{task.title}
                </StrikeText>
              </View>
              <Pressable onPress={() => go('timer')}><Text style={{ color: t.accent, fontWeight: '800' }}>▶ Focus</Text></Pressable>
            </View>
          ))}
          <Pressable onPress={() => go('todo')} style={{ marginTop: 6 }}>
            <Text style={{ color: t.accent, fontWeight: '700' }}>Open To-do →</Text>
          </Pressable>
        </Card>
      </FadeIn>

      <FadeIn delay={240}>
        <Card t={t}>
          <View style={[styles.row, { justifyContent: 'space-between' }]}>
            <H t={t} size={17}>Last 7 days</H>
            <Pressable onPress={() => go('data')}>
              <Text style={{ color: t.accent, fontWeight: '700', fontSize: 13 }}>All data →</Text>
            </Pressable>
          </View>
          <Graph t={t}
            values={week.map((d) => dayStats(data, d).focusMin)}
            labels={week.map((d) => 'SMTWTFS'[new Date(d + 'T12:00:00').getDay()])} />
          <Muted t={t} size={11}>
            Focus minutes per day · score today {stats.score} · {stats.slips} slips
          </Muted>
        </Card>
      </FadeIn>

      {activity.length > 0 && (
        <FadeIn delay={270}>
          <Card t={t}>
            <H t={t} size={17}>Recent activity</H>
            {activity.map((a, i) => (
              <View key={i} style={[styles.row, {
                paddingVertical: 8,
                borderTopWidth: i === 0 ? 0 : 1, borderTopColor: t.border,
              }]}>
                <Text style={{ fontSize: 16 }}>{a.icon}</Text>
                <Text numberOfLines={1} style={{ color: t.text, flex: 1 }}>{a.text}</Text>
                <Muted t={t} size={11}>
                  {new Date(a.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                </Muted>
              </View>
            ))}
          </Card>
        </FadeIn>
      )}

      <View style={[styles.row, { alignItems: 'stretch' }]}>
        {(['week', 'month'] as const).map((period, i) => {
          const goals = data.goals.filter((g) => g.period === period);
          const done = goals.filter((g) => g.done).length;
          return (
            <FadeIn key={period} delay={300 + i * 30} style={{ flex: 1 }}>
              <Pressable onPress={() => go(`goals-${period}`)}>
                <Card t={t} style={{ flex: 1 }}>
                  <H t={t} size={16}>{period === 'week' ? 'Weekly' : 'Monthly'} goals</H>
                  <Muted t={t} size={12}>{done}/{goals.length} done</Muted>
                  <View style={{ marginTop: 8 }}>
                    <FillBar pct={goals.length ? done / goals.length : 0}
                      color={t.accent} track={t.surface2} height={7} />
                  </View>
                </Card>
              </Pressable>
            </FadeIn>
          );
        })}
      </View>
    </ScrollView>
  );
}
