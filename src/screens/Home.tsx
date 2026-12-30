import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { dayStats, streak, useStore } from '../store';
import { getTheme } from '../theme';
import { addDays, todayKey } from '../types';
import { Card, Graph, H, Muted, Ring, styles } from '../components';

export default function Home({ go }: { go: (page: string) => void }) {
  const { data, profile, update, showToast } = useStore();
  const t = getTheme(data.settings);
  const today = todayKey();
  const stats = dayStats(data, today);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const todays = data.todos.filter((x) => !x.done && (!x.due || x.due <= today))
    .sort((a, b) => Number(b.starred) - Number(a.starred) || a.title.localeCompare(b.title)).slice(0, 5);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const nextMove = todays.length === 0 ? { label: 'Add your first task for today', page: 'todo' }
    : stats.focusMin === 0 ? { label: `Start focus on “${todays[0].title}”`, page: 'timer' }
    : !data.reviews.some((r) => r.date === today) && hour >= 19 ? { label: 'Do your night review', page: 'review' }
    : { label: 'Lock distracting apps for 1 hour', page: 'lock' };
  const toggle = (id: string) => update((d) => ({
    ...d, todos: d.todos.map((x) => x.id === id ? { ...x, done: true, doneAt: new Date().toISOString() } : x),
  }));
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={styles.screen}>
      <View>
        <Muted t={t}>{greeting},</Muted>
        <H t={t} size={26}>{profile?.name || 'Friend'}</H>
      </View>
      <Card t={t}>
        <View style={[styles.row, { justifyContent: 'space-around' }]}>
          <Ring pct={stats.score / 100} color={t.gold} track={t.surface2}>
            <Text style={{ color: t.text, fontSize: 30, fontWeight: '800' }}>{stats.score}</Text>
            <Muted t={t} size={11}>daily score</Muted>
          </Ring>
          <View style={{ gap: 8 }}>
            <Text style={{ color: t.text, fontWeight: '700' }}>🔥 {streak(data)} day streak</Text>
            <Muted t={t}>{stats.focusMin} / {data.settings.dailyFocusTarget} focus min</Muted>
            <Muted t={t}>{stats.tasksDone} tasks done · {stats.urgesWon} urges defeated</Muted>
          </View>
        </View>
      </Card>
      <Pressable onPress={() => go(nextMove.page)}>
        <Card t={t} style={{ backgroundColor: t.accent }}>
          <Muted t={{ ...t, muted: '#dfe4ff' }}>Next best move</Muted>
          <Text style={{ color: '#fff', fontSize: 17, fontWeight: '700' }}>{nextMove.label} →</Text>
        </Card>
      </Pressable>
      <View style={[styles.row, { flexWrap: 'wrap' }]}>
        {[['⏱ 25 min focus', 'timer'], ['🔒 Lock apps', 'lock'], ['⭐ Level Up', 'levelup'], ['🌙 Night review', 'review']].map(([label, page]) => (
          <Pressable key={page} onPress={() => go(page)} style={{ flexGrow: 1 }}>
            <Card t={t}><Text style={{ color: t.text, fontWeight: '600', textAlign: 'center' }}>{label}</Text></Card>
          </Pressable>
        ))}
      </View>
      <Card t={t}>
        <H t={t} size={17}>Today's tasks</H>
        {todays.length === 0 && <Muted t={t}>Nothing pending. Add a task in To-do.</Muted>}
        {todays.map((task) => (
          <View key={task.id} style={[styles.row, { paddingVertical: 8 }]}>
            <Pressable onPress={() => { toggle(task.id); showToast('Task done. Well done!'); }}
              style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: t.accent }} />
            <Text style={{ color: t.text, flex: 1 }}>{task.starred ? '⭐ ' : ''}{task.title}</Text>
            <Pressable onPress={() => go('timer')}><Text style={{ color: t.accent, fontWeight: '700' }}>▶ Focus</Text></Pressable>
          </View>
        ))}
      </Card>
      <Card t={t}>
        <H t={t} size={17}>Last 7 days</H>
        <Graph t={t} type={data.settings.graphType}
          values={week.map((d) => dayStats(data, d).focusMin)}
          labels={week.map((d) => d.slice(8))} />
        <Muted t={t} size={11}>Focus minutes per day</Muted>
      </Card>
      <View style={styles.row}>
        <Pressable style={{ flex: 1 }} onPress={() => go('goals-week')}><Card t={t}><H t={t} size={16}>Weekly goals</H><Muted t={t}>{data.goals.filter((g) => g.period === 'week' && g.done).length}/{data.goals.filter((g) => g.period === 'week').length} done</Muted></Card></Pressable>
        <Pressable style={{ flex: 1 }} onPress={() => go('goals-month')}><Card t={t}><H t={t} size={16}>Monthly goals</H><Muted t={t}>{data.goals.filter((g) => g.period === 'month' && g.done).length}/{data.goals.filter((g) => g.period === 'month').length} done</Muted></Card></Pressable>
      </View>
    </ScrollView>
  );
}
