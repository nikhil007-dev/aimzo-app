import React, { useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, Text, TextInput, Vibration, View } from 'react-native';
import { useStore } from '../store';
import { getTheme } from '../theme';
import { ScheduleBlock, uid } from '../types';
import { cleanText } from '../security';
import { notifyNow, openAndroidOverlay, openAndroidUsageAccess } from '../permissions';
import { Card, Chip, GhostBtn, H, Muted, PrimaryBtn, Ring, styles } from '../components';

const COMMON = ['Instagram', 'YouTube', 'X', 'TikTok', 'WhatsApp', 'Games', 'Browser', 'Netflix'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function Lock() {
  const { data, update, showToast } = useStore();
  const t = getTheme(data.settings);
  const [selected, setSelected] = useState<string[]>(data.lockApps);
  const [minutes, setMinutes] = useState(data.settings.defaultLock);
  const [active, setActive] = useState<{ endsAt: number; apps: string[]; blockName?: string; startedAt: string } | null>(null);
  const [left, setLeft] = useState(0); const [breaking, setBreaking] = useState(false);
  const [reason, setReason] = useState('');
  const [schedName, setSchedName] = useState(''); const [schedStart, setSchedStart] = useState('22:30');
  const [schedEnd, setSchedEnd] = useState('06:00'); const [schedDays, setSchedDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const checked = useRef(false);

  const startLock = (apps: string[], mins: number, blockName?: string) => {
    setActive({ endsAt: Date.now() + mins * 60000, apps, blockName, startedAt: new Date().toISOString() });
    setLeft(mins * 60);
    update((d) => ({ ...d, lockApps: apps }));
  };
  // Scheduled blocks: auto-start if opening Aimzo inside a block window.
  useEffect(() => {
    if (checked.current) return; checked.current = true;
    const now = new Date(); const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    for (const b of data.schedules) {
      if (!b.enabled || !b.days.includes(now.getDay())) continue;
      const overnight = b.end <= b.start;
      const inside = overnight ? (hhmm >= b.start || hhmm < b.end) : (hhmm >= b.start && hhmm < b.end);
      if (inside) {
        const [eh, em] = b.end.split(':').map(Number);
        const end = new Date(now); end.setHours(eh, em, 0, 0);
        if (end <= now) end.setDate(end.getDate() + 1);
        startLock(b.apps, Math.max(1, Math.round((end.getTime() - now.getTime()) / 60000)), b.name);
        showToast(`Scheduled block “${b.name}” is active.`);
        break;
      }
    }
  }, []);
  useEffect(() => {
    if (!active) return;
    const iv = setInterval(() => {
      const remain = Math.max(0, Math.round((active.endsAt - Date.now()) / 1000));
      setLeft(remain);
      if (remain <= 0) {
        clearInterval(iv); Vibration.vibrate([0, 400, 200, 400]);
        update((d) => ({ ...d, locks: [{ id: uid(), apps: active.apps, minutes: Math.round((Date.now() - new Date(active.startedAt).getTime()) / 60000), startedAt: active.startedAt, endedAt: new Date().toISOString(), brokeEarly: false, blockName: active.blockName }, ...d.locks] }));
        notifyNow('Aimzo — lock complete', 'You stayed anchored. +25 XP');
        setActive(null); showToast('Lock complete. +25 XP');
      }
    }, 500);
    return () => clearInterval(iv);
  }, [active]);
  const breakLock = () => {
    if (!active || cleanText(reason, 200).length < 3) { showToast('Type a real reason first.'); return; }
    update((d) => ({ ...d, locks: [{ id: uid(), apps: active.apps, minutes: Math.round((Date.now() - new Date(active.startedAt).getTime()) / 60000), startedAt: active.startedAt, endedAt: new Date().toISOString(), brokeEarly: true, breakReason: cleanText(reason, 200), blockName: active.blockName }, ...d.locks] }));
    setActive(null); setBreaking(false); setReason('');
  };
  const addSchedule = () => {
    const name = cleanText(schedName, 40); if (!name) { showToast('Name the block, e.g. Bedtime'); return; }
    const block: ScheduleBlock = { id: uid(), name, days: schedDays, start: schedStart, end: schedEnd, apps: selected, enabled: true };
    update((d) => ({ ...d, schedules: [...d.schedules, block] })); setSchedName('');
    showToast('Scheduled block saved.');
  };
  const mm = Math.floor(left / 60), ss = String(left % 60).padStart(2, '0');

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={styles.screen}>
      <H t={t} size={24}>Lock apps</H>
      <Card t={t}>
        <H t={t} size={16}>Apps to avoid</H>
        <View style={[styles.row, { flexWrap: 'wrap', marginTop: 10 }]}>
          {COMMON.map((a) => (
            <Chip key={a} t={t} label={a} active={selected.includes(a)}
              onPress={() => setSelected(selected.includes(a) ? selected.filter((x) => x !== a) : [...selected, a])} />
          ))}
        </View>
        <H t={t} size={16}>Duration</H>
        <View style={[styles.row, { flexWrap: 'wrap', marginTop: 10 }]}>
          {[30, 60, 120, 240].map((m) => <Chip key={m} t={t} label={m >= 60 ? `${m / 60}h` : `${m}m`} active={minutes === m} onPress={() => setMinutes(m)} />)}
        </View>
        <View style={{ marginTop: 14 }}>
          <PrimaryBtn t={t} label={`Start lock · ${minutes} min`} disabled={!selected.length}
            onPress={() => startLock(selected, minutes)} />
        </View>
      </Card>
      <Card t={t}>
        <H t={t} size={16}>Scheduled blocks</H>
        <Muted t={t}>Recurring auto-lock, e.g. Bedtime 10:30 PM – 6:00 AM. Opening Aimzo during a block starts the lock.</Muted>
        {data.schedules.map((b) => (
          <View key={b.id} style={[styles.row, { paddingVertical: 8, justifyContent: 'space-between' }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.text, fontWeight: '700' }}>{b.name}</Text>
              <Muted t={t} size={11}>{b.days.map((d) => DAYS[d]).join(' ')} · {b.start}–{b.end} · {b.apps.join(', ')}</Muted>
            </View>
            <Chip t={t} label={b.enabled ? 'On' : 'Off'} active={b.enabled}
              onPress={() => update((d) => ({ ...d, schedules: d.schedules.map((x) => x.id === b.id ? { ...x, enabled: !x.enabled } : x) }))} />
            <Pressable onPress={() => update((d) => ({ ...d, schedules: d.schedules.filter((x) => x.id !== b.id) }))}>
              <Text style={{ color: t.danger }}>🗑</Text>
            </Pressable>
          </View>
        ))}
        <TextInput style={[styles.input, { backgroundColor: t.surface2, color: t.text, borderColor: t.border, marginTop: 10 }]}
          placeholder="Block name (e.g. Bedtime)" placeholderTextColor={t.muted} value={schedName} onChangeText={setSchedName} maxLength={40} />
        <View style={[styles.row, { marginTop: 10 }]}>
          <TextInput style={[styles.input, { flex: 1, backgroundColor: t.surface2, color: t.text, borderColor: t.border }]}
            placeholder="Start HH:MM" placeholderTextColor={t.muted} value={schedStart} onChangeText={setSchedStart} maxLength={5} />
          <TextInput style={[styles.input, { flex: 1, backgroundColor: t.surface2, color: t.text, borderColor: t.border }]}
            placeholder="End HH:MM" placeholderTextColor={t.muted} value={schedEnd} onChangeText={setSchedEnd} maxLength={5} />
        </View>
        <View style={[styles.row, { flexWrap: 'wrap', marginTop: 10 }]}>
          {DAYS.map((d, i) => (
            <Chip key={d} t={t} label={d} active={schedDays.includes(i)}
              onPress={() => setSchedDays(schedDays.includes(i) ? schedDays.filter((x) => x !== i) : [...schedDays, i])} />
          ))}
        </View>
        <View style={{ marginTop: 12 }}><GhostBtn t={t} label="Add scheduled block" onPress={addSchedule} /></View>
      </Card>
      <Card t={t}>
        <H t={t} size={16}>Real app blocking</H>
        {Platform.OS === 'android' ? (
          <>
            <Muted t={t}>For Aimzo to block other apps, Android needs two permissions you grant in system Settings: Usage Access and Display over other apps. Aimzo only uses them during your lock sessions.</Muted>
            <View style={{ gap: 8, marginTop: 10 }}>
              <GhostBtn t={t} label="Grant Usage Access" onPress={openAndroidUsageAccess} />
              <GhostBtn t={t} label="Grant Display over other apps" onPress={openAndroidOverlay} />
            </View>
          </>
        ) : (
          <Muted t={t}>On iPhone, real blocking uses Apple's Screen Time (Family Controls). Until that entitlement is approved, use lock sessions here plus Settings → Screen Time → App Limits.</Muted>
        )}
      </Card>
      {data.locks.length > 0 && (
        <Card t={t}>
          <H t={t} size={16}>Lock history</H>
          {data.locks.slice(0, 8).map((l) => (
            <Muted key={l.id} t={t}>• {l.blockName || 'Lock'} · {l.minutes} min · {l.brokeEarly ? `broke early (${l.breakReason})` : 'completed'}</Muted>
          ))}
        </Card>
      )}
      <Modal visible={!!active} animationType="fade">
        <View style={{ flex: 1, backgroundColor: t.bg, padding: 24, justifyContent: 'center', gap: 16, alignItems: 'center' }}>
          <H t={t} size={22}>{active?.blockName || 'Locked'} 🔒</H>
          <Ring size={210} pct={active ? left / Math.max(1, (active.endsAt - new Date(active.startedAt).getTime()) / 1000) : 0} color={t.accent} track={t.surface2}>
            <Text style={{ color: t.text, fontSize: 42, fontWeight: '800' }}>{mm}:{ss}</Text>
          </Ring>
          <Muted t={t}>Avoiding: {active?.apps.join(', ')}</Muted>
          {!!data.why && <Text style={{ color: t.text, fontStyle: 'italic', textAlign: 'center' }}>“{data.why}”</Text>}
          {!breaking
            ? <GhostBtn t={t} label="Break lock early" onPress={() => setBreaking(true)} />
            : (
              <View style={{ alignSelf: 'stretch', gap: 10 }}>
                <TextInput style={[styles.input, { backgroundColor: t.surface, color: t.text, borderColor: t.border }]}
                  placeholder="Type your reason (it gets logged)" placeholderTextColor={t.muted}
                  value={reason} onChangeText={setReason} maxLength={200} />
                <PrimaryBtn t={t} label="Break lock" onPress={breakLock} />
                <GhostBtn t={t} label="Stay locked" onPress={() => setBreaking(false)} />
              </View>
            )}
        </View>
      </Modal>
    </ScrollView>
  );
}
