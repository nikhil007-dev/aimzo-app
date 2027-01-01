import React, { useState } from 'react';
import { Alert, Image, Platform, Pressable, ScrollView, Share, Switch, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import { blockerAvailable, openBlockerSettings } from '../blocker';
import { dayStats, levelInfo, rankFor, streak, taskXp, totalXP, useStore } from '../store';
import { getTheme } from '../theme';
import { addDays, emptyData, PeriodGoal, Settings, todayKey, uid } from '../types';
import { cleanText } from '../security';
import { deleteLocalAccount, logout, updateLocalProfile } from '../auth';
import { askNotifications, openAndroidOverlay, openAndroidUsageAccess, openAppSettings, setNightReviewReminder } from '../permissions';
import { Card, Chip, CountUp, FadeIn, FillBar, GhostBtn, Graph, H, Muted, PrimaryBtn, Ring, styles } from '../components';

const wrap = (t: any, children: React.ReactNode) => (
  <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>
);
const inputStyle = (t: any) => [styles.input, { backgroundColor: t.surface2, color: t.text, borderColor: t.border }];

export function ProfileScreen({ go }: { go: (p: string) => void }) {
  const { data, update, profile, setProfile, showToast } = useStore();
  const t = getTheme(data.settings);
  const [name, setName] = useState(profile?.name || '');
  const [why, setWhy] = useState(data.why);
  const [picking, setPicking] = useState(false);
  const pickPicture = async () => {
    if (!profile || picking) return;
    setPicking(true);
    try {
      // Android's photo picker needs no permission; only older Android
      // does. Never dead-end on a denied permission: try launching, and
      // only if that fails offer the Settings route.
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync().catch(() => null);
      let res: ImagePicker.ImagePickerResult;
      try {
        res = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8,
        });
      } catch (e) {
        if (perm && !perm.granted) {
          Alert.alert('Photo permission needed',
            'Aimzo needs photo access to set your profile picture. Allow it in Android Settings → Apps → Aimzo → Permissions → Photos.',
            [{ text: 'Open Settings', onPress: () => openAppSettings() }, { text: 'Cancel', style: 'cancel' }]);
        } else {
          Alert.alert('Could not open photos', 'Something went wrong opening your photo library. Please try again.');
        }
        return;
      }
      if (res.canceled || !res.assets[0]) return;
      // The picker returns a temporary cache URI that Android can clear —
      // copy the photo into Aimzo's permanent storage so it survives
      // restarts, keyed per profile.
      const dir = `${FileSystem.documentDirectory}profile-photos/`;
      await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
      const dest = `${dir}${profile.id}.jpg`;
      await FileSystem.copyAsync({ from: res.assets[0].uri, to: dest });
      const uri = `${dest}?v=${Date.now()}`; // cache-bust so the new photo shows at once
      await updateLocalProfile(profile.id, { picture: uri });
      setProfile({ ...profile, picture: uri });
      showToast('Profile photo updated.');
    } catch (e) {
      Alert.alert('Photo not saved', 'Aimzo could not save that photo. Please try another one.');
    } finally {
      setPicking(false);
    }
  };
  const removePicture = async () => {
    if (!profile) return;
    try {
      const dest = `${FileSystem.documentDirectory}profile-photos/${profile.id}.jpg`;
      await FileSystem.deleteAsync(dest, { idempotent: true });
    } catch {}
    await updateLocalProfile(profile.id, { picture: undefined });
    setProfile({ ...profile, picture: undefined });
    showToast('Profile photo removed.');
  };
  return wrap(t, <>
    <H t={t} size={24}>Profile</H>
    <Card t={t}>
      <View style={{ alignItems: 'center', gap: 10 }}>
        {profile?.picture
          ? <Image source={{ uri: profile.picture }} style={{ width: 88, height: 88, borderRadius: 44 }} />
          : <Image source={require('../../assets/icon.png')} style={{ width: 88, height: 88, borderRadius: 44 }} />}
        <GhostBtn t={t} label={picking ? 'Opening photos…' : 'Change profile picture'} onPress={pickPicture} />
        {!!profile?.picture && (
          <Pressable onPress={removePicture}>
            <Text style={{ color: t.danger, fontWeight: '600' }}>Remove photo</Text>
          </Pressable>
        )}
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
  const [openSection, setOpenSection] = useState<string>('appearance');

  const section = (id: string, icon: string, title: string, subtitle: string, body: React.ReactNode, delay: number) => {
    const open = openSection === id;
    return (
      <FadeIn delay={delay}>
        <Card t={t} style={{ paddingVertical: 6 }}>
          <Pressable onPress={() => setOpenSection(open ? '' : id)}
            style={({ pressed }) => [styles.row, { paddingVertical: 12, opacity: pressed ? 0.75 : 1 }]}>
            <View style={{
              width: 40, height: 40, borderRadius: 13, backgroundColor: t.surface2,
              alignItems: 'center', justifyContent: 'center',
            }}>
              <Text style={{ fontSize: 18 }}>{icon}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.text, fontWeight: '800', fontSize: 16 }}>{title}</Text>
              <Muted t={t} size={12}>{subtitle}</Muted>
            </View>
            <Text style={{ color: t.muted, fontSize: 18, fontWeight: '700' }}>{open ? '⌃' : '›'}</Text>
          </Pressable>
          {open && <FadeIn><View style={{ paddingBottom: 12 }}>{body}</View></FadeIn>}
        </Card>
      </FadeIn>
    );
  };
  const label = (text: string) => (
    <Text style={{ color: t.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1.2, marginTop: 14, marginBottom: 8 }}>
      {text.toUpperCase()}
    </Text>
  );
  const segmented = <T extends string>(options: { value: T; label: string }[], value: T, apply: (v: T) => void) => (
    <View style={[styles.row, { backgroundColor: t.surface2, borderRadius: 999, padding: 4, gap: 4 }]}>
      {options.map((o) => (
        <Pressable key={o.value} onPress={() => apply(o.value)}
          style={({ pressed }) => ({
            flex: 1, borderRadius: 999, paddingVertical: 9, alignItems: 'center',
            backgroundColor: value === o.value ? t.accent : 'transparent',
            opacity: pressed ? 0.85 : 1,
            transform: [{ scale: pressed ? 0.97 : 1 }],
          })}>
          <Text style={{
            fontWeight: '700', fontSize: 13,
            color: value === o.value ? (t.dark ? '#111113' : '#fff') : t.text,
          }}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
  const stepper = (text: string, value: number, unit: string, apply: (n: number) => void, min: number, max: number, step = 5) => (
    <View style={[styles.row, { justifyContent: 'space-between', paddingVertical: 9 }]}>
      <Text style={{ color: t.text, flex: 1, fontSize: 15 }}>{text}</Text>
      <View style={[styles.row, { gap: 8 }]}>
        <Pressable onPress={() => apply(Math.max(min, value - step))}
          style={({ pressed }) => ({
            width: 34, height: 34, borderRadius: 17, backgroundColor: t.surface2,
            alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1,
          })}>
          <Text style={{ color: t.text, fontWeight: '800', fontSize: 17 }}>−</Text>
        </Pressable>
        <Text style={{ color: t.text, fontWeight: '800', width: 62, textAlign: 'center', fontSize: 15 }}>
          {value}{unit}
        </Text>
        <Pressable onPress={() => apply(Math.min(max, value + step))}
          style={({ pressed }) => ({
            width: 34, height: 34, borderRadius: 17, backgroundColor: t.accent,
            alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1,
          })}>
          <Text style={{ color: t.dark ? '#111113' : '#fff', fontWeight: '800', fontSize: 17 }}>+</Text>
        </Pressable>
      </View>
    </View>
  );
  const toggleRow = (text: string, hint: string, value: boolean, apply: (v: boolean) => void) => (
    <View style={[styles.row, { justifyContent: 'space-between', paddingVertical: 10 }]}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={{ color: t.text, fontSize: 15, fontWeight: '600' }}>{text}</Text>
        <Muted t={t} size={12}>{hint}</Muted>
      </View>
      <Switch value={value} onValueChange={apply}
        trackColor={{ false: t.border, true: t.accent }}
        thumbColor={value ? '#fff' : t.surface} />
    </View>
  );
  const linkRow = (text: string, hint: string, onPress: () => void) => (
    <Pressable onPress={onPress}
      style={({ pressed }) => [styles.row, { paddingVertical: 11, opacity: pressed ? 0.7 : 1 }]}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.text, fontSize: 15, fontWeight: '600' }}>{text}</Text>
        <Muted t={t} size={12}>{hint}</Muted>
      </View>
      <Text style={{ color: t.muted, fontSize: 18 }}>›</Text>
    </Pressable>
  );

  return wrap(t, <>
    <FadeIn>
      <H t={t} size={28}>Settings</H>
      <Muted t={t}>Make Aimzo yours. Everything saves instantly.</Muted>
    </FadeIn>

    {section('appearance', '🎨', 'Appearance',
      `${s.theme === 'previous' ? 'Aimzo theme' : s.theme} · ${s.font} font`,
      <>
        {label('Theme')}
        {segmented(
          [{ value: 'previous', label: 'Aimzo' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }] as const,
          s.theme, (v) => set({ theme: v }))}
        {label('Font')}
        {segmented(
          [{ value: 'default', label: 'Default' }, { value: 'serif', label: 'Serif' },
           { value: 'rounded', label: 'Rounded' }, { value: 'mono', label: 'Mono' }] as const,
          s.font, (v) => set({ font: v }))}
        {label('Text size')}
        <View style={[styles.row, { flexWrap: 'wrap' }]}>
          {([['Small', 0.9], ['Normal', 1], ['Large', 1.15], ['XL', 1.3]] as [string, number][]).map(([l, v]) => (
            <Chip key={l} t={t} label={l} active={(s.textScale || 1) === v} onPress={() => set({ textScale: v })} />
          ))}
        </View>
        {label('Graphs')}
        <View style={[styles.row, { justifyContent: 'space-between', paddingVertical: 4 }]}>
          <Text style={{ color: t.text, fontSize: 15 }}>Chart style</Text>
          <View style={{ backgroundColor: t.surface2, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 }}>
            <Text style={{ color: t.accent, fontWeight: '800', fontSize: 13 }}>∿ Line charts</Text>
          </View>
        </View>
        <Muted t={t} size={12}>All Aimzo graphs are smooth line charts — switch metrics and ranges inside Data.</Muted>
      </>, 40)}

    {section('focus', '⏱', 'Focus & Pomodoro',
      `${s.dailyFocusTarget} min daily target · ${s.pomodoroFocus}/${s.pomodoroBreak} pomodoro`,
      <>
        {stepper('Daily focus target', s.dailyFocusTarget, ' min', (n) => set({ dailyFocusTarget: n }), 10, 600)}
        {stepper('Default timer', s.defaultTimer, ' min', (n) => set({ defaultTimer: n }), 5, 180)}
        {stepper('Default lock', s.defaultLock, ' min', (n) => set({ defaultLock: n }), 10, 720, 10)}
        {label('Pomodoro cycle')}
        {stepper('Focus round', s.pomodoroFocus, ' min', (n) => set({ pomodoroFocus: n }), 5, 120)}
        {stepper('Short break', s.pomodoroBreak, ' min', (n) => set({ pomodoroBreak: n }), 1, 60, 1)}
        {stepper('Long break', s.pomodoroLongBreak, ' min', (n) => set({ pomodoroLongBreak: n }), 5, 90)}
        {stepper('Rounds before long break', s.pomodoroRounds, '', (n) => set({ pomodoroRounds: n }), 1, 12, 1)}
      </>, 90)}

    {section('notifications', '🔔', 'Notifications & reminders',
      s.notifications ? 'Alarm, blocks and night review on' : 'Notifications off',
      <>
        {toggleRow('Notifications', 'Timer alarm, scheduled blocks, night review', s.notifications,
          async (v) => { set({ notifications: v }); if (v) await askNotifications(); await setNightReviewReminder(v && s.nightReviewReminder); })}
        {toggleRow('Night review reminder', 'A gentle 9 PM nudge to close the day', s.nightReviewReminder,
          async (v) => { set({ nightReviewReminder: v }); if (v) await askNotifications(); await setNightReviewReminder(v && s.notifications); })}
        {toggleRow('Do Not Disturb in focus & lock', 'Silence notifications while you focus; restored after', s.dndInFocus,
          (v) => { set({ dndInFocus: v }); if (v && blockerAvailable) openBlockerSettings('dnd'); })}
      </>, 140)}

    {section('blocking', '🔒', 'App blocking & permissions',
      'Usage Access, overlay and DND access',
      Platform.OS === 'android' ? (
        <>
          {linkRow('Usage Access', 'Lets Aimzo see which app is in front', openAndroidUsageAccess)}
          {linkRow('Display over other apps', 'Shows the lock screen over blocked apps', openAndroidOverlay)}
          {linkRow('Do Not Disturb access', 'Allows Aimzo to silence notifications in focus', () => openBlockerSettings('dnd'))}
          {linkRow('System app settings', 'All Android permissions for Aimzo', openAppSettings)}
        </>
      ) : (
        <Muted t={t}>On iPhone, blocking uses Apple Screen Time. Manage it in Settings → Screen Time.</Muted>
      ), 190)}

    <FadeIn delay={240}>
      <Muted t={t} size={12}>Aimzo v1.1.0 · Stay anchored to your why.</Muted>
    </FadeIn>
  </>);
}

type Metric = 'focus' | 'score' | 'tasks' | 'urges' | 'slips';
const METRICS: { key: Metric; label: string; unit: string }[] = [
  { key: 'focus', label: 'Focus min', unit: 'min' },
  { key: 'score', label: 'Score', unit: '' },
  { key: 'tasks', label: 'Tasks', unit: '' },
  { key: 'urges', label: 'Urges beaten', unit: '' },
  { key: 'slips', label: 'Slips', unit: '' },
];

export function DataScreen() {
  const { data, update, profile, showToast } = useStore();
  const t = getTheme(data.settings);
  const [tab, setTab] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [metric, setMetric] = useState<Metric>('focus');
  const days = tab === 'daily' ? 7 : tab === 'weekly' ? 14 : 30;
  const keys = Array.from({ length: days }, (_, i) => addDays(todayKey(), i - days + 1));
  const stats = keys.map((k) => dayStats(data, k));
  const metricValue = (s: ReturnType<typeof dayStats>) =>
    metric === 'focus' ? s.focusMin : metric === 'score' ? s.score
    : metric === 'tasks' ? s.tasksDone : metric === 'urges' ? s.urgesWon : s.slips;
  const values = stats.map(metricValue);
  const labels = keys.map((k, i) =>
    tab === 'monthly' ? (i % 5 === 0 ? k.slice(8) : '')
    : 'SMTWTFS'[new Date(k + 'T12:00:00').getDay()]);
  const totalFocus = stats.reduce((a, s) => a + s.focusMin, 0);
  const slips = stats.reduce((a, s) => a + s.slips, 0);
  const won = stats.reduce((a, s) => a + s.urgesWon, 0);
  const tasksDone = stats.reduce((a, s) => a + s.tasksDone, 0);
  const active = stats.filter((s) => s.score > 0).length;
  const bestIdx = stats.reduce((bi, s, i) => (s.score > stats[bi].score ? i : bi), 0);
  const best = stats[bestIdx];
  const avgScore = Math.round(stats.reduce((a, s) => a + s.score, 0) / Math.max(1, days));
  const sessionsInRange = data.sessions.filter((s) => keys.includes(s.endedAt.slice(0, 10)));
  const winRate = won + slips ? Math.round((won / (won + slips)) * 100) : null;
  const streakDays = streak(data);
  // Best focus hour from real session end times.
  const hourBuckets = new Array(24).fill(0);
  for (const s of data.sessions) hourBuckets[new Date(s.endedAt).getHours()] += s.minutes;
  const bestHour = hourBuckets.indexOf(Math.max(...hourBuckets));
  const hasData = data.sessions.length + data.todos.filter((x) => x.done).length + data.urges.length > 0;
  const exportData = async () => {
    await Share.share({ title: 'Aimzo backup', message: JSON.stringify({ app: 'aimzo', version: 1, data }) });
  };
  const fmtDay = (k: string) => new Date(k + 'T12:00:00')
    .toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  const tile = (value: string, label: string, color?: string) => (
    <View style={{ width: '31.5%', backgroundColor: t.bg, borderRadius: 16, paddingVertical: 12, alignItems: 'center' }}>
      <Text style={{ color: color || t.text, fontWeight: '800', fontSize: 18 }}>{value}</Text>
      <Muted t={t} size={9}>{label.toUpperCase()}</Muted>
    </View>
  );
  return wrap(t, <>
    <FadeIn>
      <H t={t} size={24}>Data</H>
      <Muted t={t}>Your focus story, from your real logs.</Muted>
    </FadeIn>

    <FadeIn delay={40}>
      <Card t={t}>
        <View style={[styles.row, { justifyContent: 'space-around' }]}>
          <Ring pct={avgScore / 100} color={t.accent} track={t.surface2}>
            <CountUp value={avgScore} style={{ color: t.text, fontSize: 30, fontWeight: '800' }} />
            <Muted t={t} size={10}>avg score</Muted>
          </Ring>
          <View style={{ gap: 7 }}>
            <Text style={{ color: t.text, fontWeight: '800', fontSize: 16 }}>🔥 {streakDays} day streak</Text>
            <Muted t={t} size={12}>{totalFocus} focus min · {sessionsInRange.length} sessions</Muted>
            <Muted t={t} size={12}>{active}/{days} active days · {tasksDone} tasks done</Muted>
            <Muted t={t} size={12}>
              {winRate == null ? 'No urges logged yet' : `${won} urges beaten · ${winRate}% win rate`}
            </Muted>
          </View>
        </View>
      </Card>
    </FadeIn>

    <FadeIn delay={80}>
      <View style={[styles.row, { backgroundColor: t.surface2, borderRadius: 999, padding: 4 }]}>
        {(['daily', 'weekly', 'monthly'] as const).map((x) => (
          <Pressable key={x} onPress={() => setTab(x)}
            style={{ flex: 1, borderRadius: 999, paddingVertical: 9, backgroundColor: tab === x ? t.accent : 'transparent' }}>
            <Text style={{ textAlign: 'center', fontWeight: '800', textTransform: 'capitalize', color: tab === x ? (t.dark ? '#111113' : '#fff') : t.text }}>{x}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
        {METRICS.map((m) => (
          <Chip key={m.key} t={t} label={m.label} active={metric === m.key} onPress={() => setMetric(m.key)} />
        ))}
      </ScrollView>
    </FadeIn>

    <FadeIn key={`${tab}-${metric}`} delay={30}>
      <Card t={t}>
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <H t={t} size={16}>{METRICS.find((m) => m.key === metric)?.label}</H>
          <Muted t={t} size={12}>
            {tab === 'daily' ? 'last 7 days' : tab === 'weekly' ? 'last 14 days' : 'last 30 days'}
            {' · total '}{values.reduce((a, v) => a + v, 0)}{METRICS.find((m) => m.key === metric)?.unit}
          </Muted>
        </View>
        <Graph t={t} values={values} labels={labels}
          color={metric === 'slips' ? t.danger : t.accent} height={150} />
        {!hasData && (
          <Muted t={t}>Nothing logged yet — finish one focus session or task and this graph comes alive.</Muted>
        )}
      </Card>
    </FadeIn>

    <FadeIn delay={120}>
      <Card t={t}>
        <H t={t} size={16}>Highlights</H>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          {tile(best && best.score > 0 ? String(best.score) : '—', 'best score', t.accent)}
          {tile(`${Math.round(totalFocus / Math.max(1, days))}m`, 'focus / day avg')}
          {tile(winRate == null ? '—' : `${winRate}%`, 'urge win rate', t.accent)}
          {tile(String(sessionsInRange.length), 'sessions')}
          {tile(String(tasksDone), 'tasks done')}
          {tile(String(slips), 'slips', slips > won ? t.danger : undefined)}
        </View>
        <View style={{ marginTop: 12, gap: 5 }}>
          <Muted t={t} size={13}>
            🏆 Best day: {best && best.score > 0
              ? `${fmtDay(keys[bestIdx])} — score ${best.score}, ${best.focusMin} focus min`
              : 'not yet — today can be it'}
          </Muted>
          <Muted t={t} size={13}>
            🕐 Strongest focus hour: {data.sessions.length
              ? `${bestHour % 12 === 0 ? 12 : bestHour % 12} ${bestHour < 12 ? 'AM' : 'PM'} — protect that hour`
              : 'finish a few sessions and Aimzo will spot your pattern'}
          </Muted>
          <Muted t={t} size={13}>
            🎯 Daily target hit: {stats.filter((s) => s.focusMin >= data.settings.dailyFocusTarget).length}/{days} days
            ({data.settings.dailyFocusTarget} min)
          </Muted>
        </View>
        <View style={{ marginTop: 10 }}>
          <FillBar pct={active / days} color={t.accent} track={t.surface2} height={8} />
          <Muted t={t} size={11}>Consistency: active {active} of {days} days</Muted>
        </View>
      </Card>
    </FadeIn>

    <FadeIn delay={160}>
      <Card t={t}>
        <H t={t} size={16}>What is good</H>
        <Muted t={t}>{active < 3 ? 'Not enough data yet — use Aimzo for 3+ days.'
          : `Active ${active}/${days} days, ${totalFocus} focus minutes banked${winRate != null && winRate >= 60 ? `, and you beat ${winRate}% of urges` : ''}.`}</Muted>
        <H t={t} size={16}>What went wrong</H>
        <Muted t={t}>{active < 3 ? 'Not enough data yet.'
          : slips > won ? 'More slips than urges defeated — tap Urge earlier, before opening the app.'
          : 'Slips are under control. Keep the streak alive.'}</Muted>
        <H t={t} size={16}>How to improve</H>
        <Muted t={t}>{active < 3 ? 'Start with one 25-minute focus session today.'
          : data.sessions.length
            ? `Lock distracting apps around ${bestHour % 12 === 0 ? 12 : bestHour % 12} ${bestHour < 12 ? 'AM' : 'PM'} is working — add a scheduled block for your weakest hours too.`
            : 'Lock distracting apps during your weakest hours and set a Bedtime scheduled block.'}</Muted>
      </Card>
    </FadeIn>

    {sessionsInRange.length > 0 && (
      <FadeIn delay={200}>
        <Card t={t}>
          <H t={t} size={16}>Recent sessions</H>
          {sessionsInRange.slice(0, 6).map((s, i) => (
            <View key={s.id} style={[styles.row, {
              paddingVertical: 8, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: t.border,
            }]}>
              <Text style={{ fontSize: 16 }}>⏱</Text>
              <Text numberOfLines={1} style={{ color: t.text, flex: 1 }}>
                {s.minutes} min{s.taskTitle ? ` — ${s.taskTitle}` : ''} ({s.kind})
              </Text>
              <Muted t={t} size={11}>{fmtDay(s.endedAt.slice(0, 10))}</Muted>
            </View>
          ))}
        </Card>
      </FadeIn>
    )}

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
      <Graph t={t} values={keys.map((k) => dayStats(data, k).focusMin)}
        labels={keys.map((k) => period === 'month' ? '' : k.slice(8))} />
    </Card>
  </>);
}

export function NightReviewScreen() {
  const { data, update, showToast } = useStore();
  const t = getTheme(data.settings);
  const today = todayKey(); const stats = dayStats(data, today);
  const yesterday = dayStats(data, addDays(today, -1));
  const existing = data.reviews.find((r) => r.date === today);
  const [step, setStep] = useState(0);
  const [good, setGood] = useState(existing?.good || '');
  const [wrong, setWrong] = useState(existing?.wrong || '');
  const [improve, setImprove] = useState(existing?.improve || '');
  const [reflection, setReflection] = useState(existing?.reflection || '');
  const [tomorrow, setTomorrow] = useState(existing?.tomorrowTask || '');
  const [saved, setSaved] = useState(false);

  const sessionsToday = data.sessions.filter((x) => x.endedAt.slice(0, 10) === today);
  const bestSession = sessionsToday.reduce((m, x) => Math.max(m, x.minutes), 0);
  const plannedToday = data.todos.filter((x) => x.due === today).length
    + data.todos.filter((x) => x.doneAt?.slice(0, 10) === today && x.due !== today).length;
  const locksToday = data.locks.filter((l) => (l.endedAt || l.startedAt).slice(0, 10) === today);
  const lockMin = locksToday.reduce((a, l) => a + l.minutes, 0);
  const urgeTotal = stats.urgesWon + stats.slips;
  const xpToday = data.todos.filter((x) => x.doneAt?.slice(0, 10) === today)
      .reduce((a, x) => a + taskXp(x), 0)
    + stats.focusMin + sessionsToday.length * 5 + stats.urgesWon * 40
    + locksToday.filter((l) => !l.brokeEarly && l.endedAt).length * 25
    + (stats.score > 0 ? 10 : 0) + (existing ? 20 : 0);
  const xp = totalXP(data); const { level, xpToNext } = levelInfo(xp);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const scoreDelta = stats.score - yesterday.score;
  const verdict = stats.score >= 80 ? 'Outstanding day. Protect this rhythm.'
    : stats.score >= 55 ? 'Strong day. Small push tomorrow.'
    : stats.score >= 30 ? 'Progress counts. Tomorrow, one clear win first.'
    : stats.score > 0 ? 'A start is a start. Make tomorrow easier to win.'
    : 'Quiet day. Tomorrow is a fresh page — plan one small win.';

  const tile = (label: string, value: React.ReactNode, hint: string, delay: number) => (
    <FadeIn delay={delay} style={{ flex: 1 }}>
      <View style={{ backgroundColor: t.surface2, borderRadius: 16, padding: 14, flex: 1 }}>
        <Muted t={t} size={11}>{label}</Muted>
        <Text style={{ color: t.text, fontSize: 22, fontWeight: '800', marginTop: 2 }}>{value}</Text>
        <Muted t={t} size={11}>{hint}</Muted>
      </View>
    </FadeIn>
  );
  const save = () => {
    update((d) => ({
      ...d,
      reviews: [{
        date: today, reflection: cleanText(reflection, 1000),
        tomorrowTask: cleanText(tomorrow, 160),
        good: cleanText(good, 500), wrong: cleanText(wrong, 500),
        improve: cleanText(improve, 500),
      }, ...d.reviews.filter((r) => r.date !== today)],
      todos: cleanText(tomorrow, 160) && !existing
        ? [{ id: uid(), title: cleanText(tomorrow, 160), done: false, priority: 'high' as const, due: addDays(today, 1), starred: true, category: 'General', repeat: 'none' as const, subtasks: [], createdAt: new Date().toISOString() }, ...d.todos]
        : d.todos,
    }));
    setSaved(true);
    showToast(existing ? 'Night review updated.' : 'Night review saved (+20 XP). Sleep well.');
  };

  return wrap(t, <>
    <FadeIn>
      <H t={t} size={24}>Night review 🌙</H>
      <Muted t={t}>{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</Muted>
    </FadeIn>
    {/* Step progress */}
    <FadeIn delay={40}>
      <View style={[styles.row, { alignItems: 'center' }]}>
        {['Your day', 'Reflect', 'Tomorrow'].map((label, i) => (
          <Pressable key={label} onPress={() => setStep(i)} style={{ flex: 1 }}>
            <View style={{
              height: 5, borderRadius: 3,
              backgroundColor: i <= step ? t.accent : t.surface2,
            }} />
            <Text style={{
              marginTop: 5, fontSize: 11, fontWeight: i === step ? '800' : '600',
              color: i === step ? t.text : t.muted,
            }}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </FadeIn>

    {step === 0 && (
      <View key="day" style={{ gap: 14 }}>
        <FadeIn delay={60}>
          <Card t={t}>
            <View style={[styles.row, { justifyContent: 'space-around' }]}>
              <Ring pct={stats.score / 100} color={t.accent} track={t.surface2}>
                <CountUp value={stats.score} style={{ color: t.text, fontSize: 32, fontWeight: '800' }} />
                <Muted t={t} size={11}>day score</Muted>
              </Ring>
              <View style={{ gap: 8, flex: 1 }}>
                <Text style={{ color: t.text, fontWeight: '800', fontSize: 16 }}>
                  🔥 {streak(data)} day streak
                </Text>
                <Muted t={t} size={12}>
                  {scoreDelta === 0 ? 'Same score as yesterday'
                    : `${scoreDelta > 0 ? '▲' : '▼'} ${Math.abs(scoreDelta)} vs yesterday (${yesterday.score})`}
                </Muted>
                <Muted t={t} size={12}>Level {level} · Rank {rankFor(level)} · {xpToNext} XP to next level</Muted>
                <Text style={{ color: t.accent, fontWeight: '700' }}>{verdict}</Text>
              </View>
            </View>
          </Card>
        </FadeIn>
        <View style={[styles.row, { alignItems: 'stretch' }]}>
          {tile('FOCUS', <><CountUp value={stats.focusMin} style={{ color: t.text, fontSize: 22, fontWeight: '800' }} /> min</>,
            `of ${data.settings.dailyFocusTarget} target · ${sessionsToday.length} sessions`, 110)}
          {tile('TASKS', `${stats.tasksDone}/${Math.max(plannedToday, stats.tasksDone)}`,
            stats.tasksDone >= plannedToday && plannedToday > 0 ? 'All planned tasks done 🎉' : 'done vs planned today', 150)}
        </View>
        <FadeIn delay={190}>
          <Card t={t}>
            <View style={[styles.row, { justifyContent: 'space-between' }]}>
              <Muted t={t} size={12}>Focus target</Muted>
              <Muted t={t} size={12}>{Math.min(100, Math.round((stats.focusMin / Math.max(1, data.settings.dailyFocusTarget)) * 100))}%</Muted>
            </View>
            <View style={{ marginTop: 6 }}>
              <FillBar pct={stats.focusMin / Math.max(1, data.settings.dailyFocusTarget)}
                color={t.accent} track={t.surface2} height={9} />
            </View>
            <Muted t={t} size={12}>
              Best focus block {bestSession} min · 🔒 {lockMin} min locked
              {locksToday.length ? ` (${locksToday.length} lock${locksToday.length > 1 ? 's' : ''})` : ''}
            </Muted>
          </Card>
        </FadeIn>
        <View style={[styles.row, { alignItems: 'stretch' }]}>
          {tile('URGES', `${stats.urgesWon} won`,
            urgeTotal ? `${stats.slips} gave in · ${Math.round((stats.urgesWon / urgeTotal) * 100)}% win rate` : 'No urges logged today', 230)}
          {tile('XP EARNED TODAY', <><Text style={{ color: t.accent }}>+</Text><CountUp value={xpToday} style={{ color: t.text, fontSize: 22, fontWeight: '800' }} /></>,
            existing ? 'includes +20 night review' : '+20 more for this review', 270)}
        </View>
        <FadeIn delay={310}>
          <Card t={t}>
            <H t={t} size={16}>Last 7 days · score</H>
            <Graph t={t}
              values={week.map((d) => dayStats(data, d).score)}
              labels={week.map((d) => 'SMTWTFS'[new Date(d + 'T12:00:00').getDay()])} />
          </Card>
        </FadeIn>
        <FadeIn delay={350}>
          <PrimaryBtn t={t} label="Reflect on today →" onPress={() => setStep(1)} />
        </FadeIn>
      </View>
    )}

    {step === 1 && (
      <View key="reflect" style={{ gap: 14 }}>
        {([
          ['✅ What went well?', good, setGood, 'One win, however small…'],
          ['⚠️ What went wrong?', wrong, setWrong, 'What pulled you away?'],
          ['🎯 How will you improve?', improve, setImprove, 'One change for tomorrow…'],
        ] as const).map(([label, value, setter, ph], i) => (
          <FadeIn key={label} delay={60 + i * 70}>
            <Card t={t}>
              <H t={t} size={16}>{label}</H>
              <TextInput style={[...inputStyle(t), { marginTop: 10, minHeight: 64, textAlignVertical: 'top' }]}
                value={value} onChangeText={setter} multiline maxLength={500}
                placeholder={ph} placeholderTextColor={t.muted} />
            </Card>
          </FadeIn>
        ))}
        <FadeIn delay={280}>
          <Card t={t}>
            <H t={t} size={16}>Anything else on your mind?</H>
            <TextInput style={[...inputStyle(t), { marginTop: 10, minHeight: 80, textAlignVertical: 'top' }]}
              value={reflection} onChangeText={setReflection} multiline maxLength={1000}
              placeholder="Free-write it out of your head…" placeholderTextColor={t.muted} />
          </Card>
        </FadeIn>
        <FadeIn delay={340}>
          <View style={[styles.row]}>
            <View style={{ flex: 1 }}><GhostBtn t={t} label="← Your day" onPress={() => setStep(0)} /></View>
            <View style={{ flex: 1 }}><PrimaryBtn t={t} label="Plan tomorrow →" onPress={() => setStep(2)} /></View>
          </View>
        </FadeIn>
      </View>
    )}

    {step === 2 && (
      <View key="tomorrow" style={{ gap: 14 }}>
        <FadeIn delay={60}>
          <Card t={t}>
            <H t={t} size={16}>Tomorrow's first task ⭐</H>
            <Muted t={t} size={12}>One clear task. It lands in To-do, starred, due tomorrow.</Muted>
            <TextInput style={[...inputStyle(t), { marginTop: 10 }]} value={tomorrow}
              onChangeText={setTomorrow} maxLength={160}
              placeholder="One clear task for tomorrow" placeholderTextColor={t.muted} />
          </Card>
        </FadeIn>
        <FadeIn delay={130}>
          <Card t={t}>
            <H t={t} size={16}>Tonight's summary</H>
            <Muted t={t}>
              Score {stats.score} · {stats.focusMin} focus min · {stats.tasksDone} tasks ·{' '}
              {stats.urgesWon} urges beaten · +{xpToday + (existing ? 0 : 20)} XP today
            </Muted>
            {!!data.why && (
              <Text style={{ color: t.muted, fontStyle: 'italic', marginTop: 8 }}>
                Your why: “{data.why}”
              </Text>
            )}
          </Card>
        </FadeIn>
        <FadeIn delay={200}>
          <View style={{ gap: 10 }}>
            <PrimaryBtn t={t}
              label={saved ? 'Saved ✓ — update review' : existing ? 'Update night review' : 'Save night review (+20 XP)'}
              onPress={save} />
            <GhostBtn t={t} label="← Back to reflect" onPress={() => setStep(1)} />
          </View>
        </FadeIn>
      </View>
    )}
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
        <PrimaryBtn t={t} label="Start using Aimzo" onPress={finish} />
      </>}
    </View>
  );
}
