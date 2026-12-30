import React, { useState } from 'react';
import { Alert, Image, Platform, Pressable, ScrollView, Share, Switch, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { dayStats, useStore } from '../store';
import { getTheme } from '../theme';
import { addDays, emptyData, PeriodGoal, Settings, todayKey, uid } from '../types';
import { cleanText } from '../security';
import { deleteLocalAccount, logout, updateLocalProfile } from '../auth';
import { askNotifications, openAndroidOverlay, openAndroidUsageAccess, openAppSettings } from '../permissions';
import { Card, Chip, GhostBtn, Graph, H, Muted, PrimaryBtn, styles } from '../components';

const wrap = (t: any, children: React.ReactNode) => (
  <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={styles.screen}>{children}</ScrollView>
);
const inputStyle = (t: any) => [styles.input, { backgroundColor: t.surface2, color: t.text, borderColor: t.border }];

export function ProfileScreen({ go }: { go: (p: string) => void }) {
  const { data, update, profile, setProfile, showToast } = useStore();
  const t = getTheme(data.settings);
  const [name, setName] = useState(profile?.name || '');
  const [why, setWhy] = useState(data.why);
  const pickPicture = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { showToast('Photo permission denied.'); return; }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 });
    if (!res.canceled && res.assets[0] && profile) {
      await updateLocalProfile(profile.id, { picture: res.assets[0].uri });
      setProfile({ ...profile, picture: res.assets[0].uri });
    }
  };
  return wrap(t, <>
    <H t={t} size={24}>Profile</H>
    <Card t={t}>
      <View style={{ alignItems: 'center', gap: 10 }}>
        {profile?.picture
          ? <Image source={{ uri: profile.picture }} style={{ width: 88, height: 88, borderRadius: 44 }} />
          : <Image source={require('../../assets/icon.png')} style={{ width: 88, height: 88, borderRadius: 44 }} />}
        <GhostBtn t={t} label="Change profile picture" onPress={pickPicture} />
        <Muted t={t}>{profile?.email}</Muted>
      </View>
      <TextInput style={[...inputStyle(t), { marginTop: 12 }]} value={name} onChangeText={setName} maxLength={60} placeholder="Name" placeholderTextColor={t.muted} />
      <View style={{ marginTop: 10 }}>
        <PrimaryBtn t={t} label="Save name" onPress={async () => {
          if (!profile) return;
          await updateLocalProfile(profile.id, { name }); setProfile({ ...profile, name: cleanText(name, 60) });
          showToast('Saved.');
        }} />
      </View>
    </Card>
    <Card t={t}>
      <H t={t} size={16}>Why you started</H>
      <Muted t={t}>Shown on the lock and urge screens when you need it most.</Muted>
      <TextInput style={[...inputStyle(t), { marginTop: 10, minHeight: 70, textAlignVertical: 'top' }]}
        value={why} onChangeText={setWhy} multiline maxLength={300}
        placeholder="Write why you started…" placeholderTextColor={t.muted} />
      <View style={{ marginTop: 10 }}>
        <PrimaryBtn t={t} label="Save my why" onPress={() => { update((d) => ({ ...d, why: cleanText(why, 300) })); showToast('Why saved.'); }} />
      </View>
    </Card>
    <GhostBtn t={t} label="Log out" onPress={async () => { await logout(); setProfile(null); }} />
    <Pressable onPress={() => Alert.alert('Delete account?', 'Your account and all its data on this device will be permanently deleted.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        if (!profile) return;
        await AsyncStorage.removeItem(`aimzo:data:${profile.id}`);
        await deleteLocalAccount(profile.id); setProfile(null);
      } },
    ])}>
      <Text style={{ color: t.danger, textAlign: 'center', fontWeight: '600' }}>Delete account</Text>
    </Pressable>
  </>);
}

export function SettingsScreen() {
  const { data, update, showToast } = useStore();
  const t = getTheme(data.settings); const s = data.settings;
  const set = (patch: Partial<Settings>) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
  const num = (label: string, value: number, apply: (n: number) => void, min: number, max: number) => (
    <View style={[styles.row, { justifyContent: 'space-between', paddingVertical: 6 }]}>
      <Text style={{ color: t.text, flex: 1 }}>{label}</Text>
      <Chip t={t} label="−" active={false} onPress={() => apply(Math.max(min, value - 5))} />
      <Text style={{ color: t.text, fontWeight: '700', width: 44, textAlign: 'center' }}>{value}</Text>
      <Chip t={t} label="+" active={false} onPress={() => apply(Math.min(max, value + 5))} />
    </View>
  );
  return wrap(t, <>
    <H t={t} size={24}>Settings</H>
    <Card t={t}>
      <H t={t} size={16}>Theme</H>
      <View style={[styles.row, { flexWrap: 'wrap', marginTop: 10 }]}>
        {(['previous', 'light', 'dark'] as const).map((th) =>
          <Chip key={th} t={t} label={th === 'previous' ? 'Aimzo' : th} active={s.theme === th} onPress={() => set({ theme: th })} />)}
      </View>
      <H t={t} size={16}>Font</H>
      <View style={[styles.row, { flexWrap: 'wrap', marginTop: 10 }]}>
        {(['default', 'serif', 'rounded', 'mono'] as const).map((f) =>
          <Chip key={f} t={t} label={f} active={s.font === f} onPress={() => set({ font: f })} />)}
      </View>
      <H t={t} size={16}>Graph type</H>
      <View style={[styles.row, { marginTop: 10 }]}>
        {(['line', 'bar'] as const).map((g) =>
          <Chip key={g} t={t} label={g} active={s.graphType === g} onPress={() => set({ graphType: g })} />)}
      </View>
    </Card>
    <Card t={t}>
      <H t={t} size={16}>Focus</H>
      {num('Daily focus target (min)', s.dailyFocusTarget, (n) => set({ dailyFocusTarget: n }), 10, 600)}
      {num('Default timer (min)', s.defaultTimer, (n) => set({ defaultTimer: n }), 5, 180)}
      {num('Default lock (min)', s.defaultLock, (n) => set({ defaultLock: n }), 10, 720)}
      {num('Pomodoro focus (min)', s.pomodoroFocus, (n) => set({ pomodoroFocus: n }), 5, 120)}
      {num('Pomodoro break (min)', s.pomodoroBreak, (n) => set({ pomodoroBreak: n }), 1, 60)}
      {num('Pomodoro rounds', s.pomodoroRounds, (n) => set({ pomodoroRounds: Math.max(1, Math.min(12, n)) }), 1, 12)}
    </Card>
    <Card t={t}>
      <H t={t} size={16}>Permissions</H>
      <View style={[styles.row, { justifyContent: 'space-between', paddingVertical: 8 }]}>
        <Text style={{ color: t.text, flex: 1 }}>Notifications (alarm, blocks, review)</Text>
        <Switch value={s.notifications} onValueChange={async (v) => { set({ notifications: v }); if (v) await askNotifications(); }} />
      </View>
      <View style={[styles.row, { justifyContent: 'space-between', paddingVertical: 8 }]}>
        <Text style={{ color: t.text, flex: 1 }}>Night review reminder</Text>
        <Switch value={s.nightReviewReminder} onValueChange={(v) => set({ nightReviewReminder: v })} />
      </View>
      {Platform.OS === 'android' && (
        <View style={{ gap: 8, marginTop: 8 }}>
          <GhostBtn t={t} label="Android: Usage Access (app blocking)" onPress={openAndroidUsageAccess} />
          <GhostBtn t={t} label="Android: Display over other apps" onPress={openAndroidOverlay} />
        </View>
      )}
      <View style={{ marginTop: 8 }}><GhostBtn t={t} label="Open system app settings" onPress={openAppSettings} /></View>
    </Card>
  </>);
}

export function DataScreen() {
  const { data, update, profile, showToast } = useStore();
  const t = getTheme(data.settings);
  const [tab, setTab] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const days = tab === 'daily' ? 1 : tab === 'weekly' ? 7 : 30;
  const keys = Array.from({ length: days }, (_, i) => addDays(todayKey(), i - days + 1));
  const stats = keys.map((k) => dayStats(data, k));
  const active = stats.filter((s) => s.score > 0).length;
  const totalFocus = stats.reduce((a, s) => a + s.focusMin, 0);
  const slips = stats.reduce((a, s) => a + s.slips, 0);
  const won = stats.reduce((a, s) => a + s.urgesWon, 0);
  const best = Math.max(0, ...stats.map((s) => s.score));
  const exportData = async () => {
    await Share.share({ title: 'Aimzo backup', message: JSON.stringify({ app: 'aimzo', version: 1, data }) });
  };
  return wrap(t, <>
    <H t={t} size={24}>Data</H>
    <View style={styles.row}>
      {(['daily', 'weekly', 'monthly'] as const).map((x) =>
        <Chip key={x} t={t} label={x} active={tab === x} onPress={() => setTab(x)} />)}
    </View>
    <Card t={t}>
      <H t={t} size={16}>Focus minutes</H>
      <Graph t={t} type={data.settings.graphType}
        values={stats.map((s) => s.focusMin)}
        labels={keys.map((k) => tab === 'monthly' ? '' : k.slice(8))} />
      <Muted t={t}>{totalFocus} focus min · best score {best} · {won} urges defeated · {slips} slips</Muted>
    </Card>
    <Card t={t}>
      <H t={t} size={16}>What is good</H>
      <Muted t={t}>{active < 3 ? 'Not enough data yet — use Aimzo for 3+ days.' : `Active ${active}/${days} days, ${totalFocus} focus minutes banked.`}</Muted>
      <H t={t} size={16}>What went wrong</H>
      <Muted t={t}>{active < 3 ? 'Not enough data yet.' : slips > won ? 'More slips than urges defeated — tap Urge earlier, before opening the app.' : 'Slips are under control. Keep the streak alive.'}</Muted>
      <H t={t} size={16}>How to improve</H>
      <Muted t={t}>{active < 3 ? 'Start with one 25-minute focus session today.' : 'Lock distracting apps during your weakest hours and set a Bedtime scheduled block.'}</Muted>
    </Card>
    <GhostBtn t={t} label="Export backup (share JSON)" onPress={exportData} />
    <Pressable onPress={() => Alert.alert('Clear all data?', 'Tasks, notes, sessions and history for this account will be deleted.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: () => { update(() => ({ ...emptyData(), onboarded: true })); showToast('Data cleared.'); } },
    ])}>
      <Text style={{ color: t.danger, textAlign: 'center', fontWeight: '600' }}>Clear all my data</Text>
    </Pressable>
  </>);
}

export function GoalsScreen({ period }: { period: 'week' | 'month' }) {
  const { data, update } = useStore();
  const t = getTheme(data.settings);
  const [title, setTitle] = useState(''); const [target, setTarget] = useState('');
  const goals = data.goals.filter((g) => g.period === period);
  const days = period === 'week' ? 7 : 30;
  const keys = Array.from({ length: days }, (_, i) => addDays(todayKey(), i - days + 1));
  const add = () => {
    const clean = cleanText(title, 120); if (!clean) return;
    const goal: PeriodGoal = { id: uid(), period, title: clean, target: target ? Number(target) || undefined : undefined, done: false, createdAt: new Date().toISOString() };
    update((d) => ({ ...d, goals: [goal, ...d.goals] })); setTitle(''); setTarget('');
  };
  return wrap(t, <>
    <H t={t} size={24}>{period === 'week' ? 'Weekly' : 'Monthly'} goals</H>
    <Card t={t}>
      <TextInput style={inputStyle(t)} placeholder="Goal (e.g. Finish chapter 4)" placeholderTextColor={t.muted}
        value={title} onChangeText={setTitle} maxLength={120} />
      <TextInput style={[...inputStyle(t), { marginTop: 10 }]} placeholder="Target number (optional)"
        placeholderTextColor={t.muted} value={target} onChangeText={setTarget} keyboardType="numeric" />
      <View style={{ marginTop: 10 }}><PrimaryBtn t={t} label="Add goal" onPress={add} /></View>
    </Card>
    {goals.map((g) => (
      <Card key={g.id} t={t}>
        <View style={styles.row}>
          <Pressable onPress={() => update((d) => ({ ...d, goals: d.goals.map((x) => x.id === g.id ? { ...x, done: !x.done } : x) }))}
            style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: t.accent, backgroundColor: g.done ? t.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
            {g.done && <Text style={{ color: '#fff', fontWeight: '800' }}>✓</Text>}
          </Pressable>
          <Text style={{ color: t.text, flex: 1, textDecorationLine: g.done ? 'line-through' : 'none' }}>
            {g.title}{g.target ? ` · target ${g.target}` : ''}
          </Text>
          <Pressable onPress={() => update((d) => ({ ...d, goals: d.goals.filter((x) => x.id !== g.id) }))}>
            <Text style={{ color: t.danger }}>🗑</Text>
          </Pressable>
        </View>
      </Card>
    ))}
    {goals.length === 0 && <Muted t={t}>No goals yet for this {period}.</Muted>}
    <Card t={t}>
      <H t={t} size={16}>Focus this {period}</H>
      <Graph t={t} type={data.settings.graphType}
        values={keys.map((k) => dayStats(data, k).focusMin)}
        labels={keys.map((k) => period === 'month' ? '' : k.slice(8))} />
    </Card>
  </>);
}

export function NightReviewScreen() {
  const { data, update, showToast } = useStore();
  const t = getTheme(data.settings);
  const today = todayKey(); const stats = dayStats(data, today);
  const existing = data.reviews.find((r) => r.date === today);
  const [reflection, setReflection] = useState(existing?.reflection || '');
  const [tomorrow, setTomorrow] = useState(existing?.tomorrowTask || '');
  return wrap(t, <>
    <H t={t} size={24}>Night review 🌙</H>
    <Card t={t}>
      <Muted t={t}>Today: score {stats.score} · {stats.focusMin} focus min · {stats.tasksDone} tasks done · {stats.urgesWon} urges defeated · {stats.slips} slips</Muted>
    </Card>
    <Card t={t}>
      <H t={t} size={16}>How did today go?</H>
      <TextInput style={[...inputStyle(t), { marginTop: 10, minHeight: 90, textAlignVertical: 'top' }]}
        value={reflection} onChangeText={setReflection} multiline maxLength={1000}
        placeholder="What went well? What pulled you away?" placeholderTextColor={t.muted} />
      <H t={t} size={16}>Tomorrow's first task</H>
      <TextInput style={[...inputStyle(t), { marginTop: 10 }]} value={tomorrow} onChangeText={setTomorrow}
        maxLength={160} placeholder="One clear task for tomorrow" placeholderTextColor={t.muted} />
      <View style={{ marginTop: 12 }}>
        <PrimaryBtn t={t} label="Save night review (+20 XP)" onPress={() => {
          update((d) => ({
            ...d,
            reviews: [{ date: today, reflection: cleanText(reflection, 1000), tomorrowTask: cleanText(tomorrow, 160) },
              ...d.reviews.filter((r) => r.date !== today)],
            todos: cleanText(tomorrow, 160) && !existing
              ? [{ id: uid(), title: cleanText(tomorrow, 160), done: false, priority: 'high' as const, due: addDays(today, 1), starred: true, category: 'General', repeat: 'none' as const, subtasks: [], createdAt: new Date().toISOString() }, ...d.todos]
              : d.todos,
          }));
          showToast('Night review saved. Sleep well.');
        }} />
      </View>
    </Card>
  </>);
}

const GUIDES: [string, string][] = [
  ['Home', 'Your score, streak, next best move and today\'s tasks. Start here every morning.'],
  ['To-do', 'Add tasks with date chips, star, priority, category and repeat. Tick to complete; repeating tasks reschedule themselves.'],
  ['Timer & Pomodoro', 'Single session or Pomodoro cycle (25/5 ×4). Alarm chime + vibration ring when time completes.'],
  ['Notes', 'Write freely or make checklists. Pin, colour, tag and search your notes.'],
  ['Urge button', 'Feeling pulled to scroll? Tap Urge, breathe for 60 seconds, read your why, then decide. Wins earn XP.'],
  ['Lock apps', 'Pick apps to avoid and lock for a duration. Breaking early needs a typed reason. Add scheduled blocks like Bedtime.'],
  ['Level Up', 'Earn XP from real work, level up, climb ranks E→S, spend stat points, claim daily challenges.'],
  ['Goals', 'Weekly and monthly goals with targets and focus graphs, from Home.'],
  ['Night review', 'End the day: reflect, set tomorrow\'s first task, earn XP.'],
  ['Data', 'Daily/weekly/monthly graphs plus what is good, what went wrong, how to improve. Export a backup anytime.'],
];
export function HowToScreen() {
  const { data } = useStore(); const t = getTheme(data.settings);
  const [open, setOpen] = useState<string | null>(null);
  return wrap(t, <>
    <H t={t} size={24}>How to use Aimzo</H>
    {GUIDES.map(([title, body]) => (
      <Pressable key={title} onPress={() => setOpen(open === title ? null : title)}>
        <Card t={t}>
          <Text style={{ color: t.text, fontWeight: '700' }}>{title} {open === title ? '▾' : '▸'}</Text>
          {open === title && <Muted t={t}>{body}</Muted>}
        </Card>
      </Pressable>
    ))}
  </>);
}

export function Onboarding({ done }: { done: () => void }) {
  const { data, update } = useStore(); const t = getTheme(data.settings);
  const [step, setStep] = useState(0); const [why, setWhy] = useState('');
  const finish = () => { update((d) => ({ ...d, why: cleanText(why, 300) || d.why, onboarded: true })); done(); };
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, padding: 24, justifyContent: 'center', gap: 16 }}>
      <Image source={require('../../assets/icon.png')} style={{ width: 88, height: 88, borderRadius: 22, alignSelf: 'center' }} />
      {step === 0 && <>
        <H t={t} size={26}>Welcome to Aimzo</H>
        <Muted t={t}>Focus, tasks, goals and an urge button that fights distraction with you. First, Aimzo needs notification permission for the timer alarm, scheduled blocks and night-review reminder.</Muted>
        <PrimaryBtn t={t} label="Allow notifications" onPress={async () => { await askNotifications(); setStep(1); }} />
        <GhostBtn t={t} label="Skip for now" onPress={() => setStep(1)} />
      </>}
      {step === 1 && <>
        <H t={t} size={24}>Why did you start?</H>
        <Muted t={t}>This shows on lock and urge screens. Write it in your own words.</Muted>
        <TextInput style={[...inputStyle(t), { minHeight: 80, textAlignVertical: 'top' }]}
          value={why} onChangeText={setWhy} multiline maxLength={300}
          placeholder="I want to…" placeholderTextColor={t.muted} />
        <PrimaryBtn t={t} label="Continue" onPress={() => setStep(2)} />
      </>}
      {step === 2 && <>
        <H t={t} size={24}>App blocking permission</H>
        <Muted t={t}>{Platform.OS === 'android'
          ? 'To block distracting apps during lock sessions, Android needs Usage Access + Display over other apps. You grant these in system Settings; Aimzo uses them only during your locks. You can also do this later from Lock apps.'
          : 'On iPhone, real blocking uses Apple Screen Time. For now use lock sessions plus Settings → Screen Time → App Limits.'}</Muted>
        {Platform.OS === 'android' && <>
          <GhostBtn t={t} label="Grant Usage Access" onPress={openAndroidUsageAccess} />
          <GhostBtn t={t} label="Grant Display over other apps" onPress={openAndroidOverlay} />
        </>}
        <PrimaryBtn t={t} label="Start using Aimzo" onPress={finish} />
      </>}
    </View>
  );
}
