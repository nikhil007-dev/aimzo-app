import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert, AppState, Modal, Platform, Pressable, ScrollView, Switch, Text, TextInput, Vibration, View,
} from 'react-native';
import { useStore } from '../store';
import { getTheme } from '../theme';
import { ScheduleBlock, uid } from '../types';
import { cleanText } from '../security';
import { notifyNow } from '../permissions';
import {
  blockerAvailable, blockerStatus, BlockerStatus, installedApps, InstalledApp,
  openBlockerSettings, packageForName, setDnd, startNativeBlocking, stopNativeBlocking,
  syncSchedules,
} from '../blocker';
import { Card, Chip, FadeIn, GhostBtn, H, Muted, PrimaryBtn, Ring, styles } from '../components';

const COMMON = ['Instagram', 'YouTube', 'X', 'TikTok', 'WhatsApp', 'Reddit', 'Netflix', 'Facebook'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function Lock({ go }: { go: (page: string) => void }) {
  const { data, update, showToast } = useStore();
  const t = getTheme(data.settings);
  const [selected, setSelected] = useState<string[]>(data.lockApps);
  const [selectedPkgs, setSelectedPkgs] = useState<string[]>(data.lockPackages);
  const [minutes, setMinutes] = useState(data.settings.defaultLock);
  const [left, setLeft] = useState(0);
  const [breaking, setBreaking] = useState(false);
  const [reason, setReason] = useState('');
  const [showLockScreen, setShowLockScreen] = useState(false);
  const [status, setStatus] = useState<BlockerStatus | null>(null);
  const [apps, setApps] = useState<InstalledApp[]>([]);
  const [appQuery, setAppQuery] = useState('');
  const [showAllApps, setShowAllApps] = useState(false);
  const [showPerms, setShowPerms] = useState(false);
  const [schedName, setSchedName] = useState(''); const [schedStart, setSchedStart] = useState('22:30');
  const [schedEnd, setSchedEnd] = useState('06:00'); const [schedDays, setSchedDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const checked = useRef(false);

  const active = data.activeLock && data.activeLock.endsAt > Date.now() ? data.activeLock : null;
  const realBlocking = blockerAvailable && !!status?.usageAccess && !!status?.overlay;

  const refreshStatus = useCallback(async () => {
    setStatus(await blockerStatus());
  }, []);
  useEffect(() => {
    refreshStatus();
    if (blockerAvailable) installedApps().then(setApps);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') refreshStatus(); });
    return () => sub.remove();
  }, [refreshStatus]);

  const packagesFor = useCallback((names: string[], pkgs: string[] = selectedPkgs) => {
    const fromNames = names.map(packageForName).filter(Boolean);
    return Array.from(new Set([...pkgs, ...fromNames]));
  }, [selectedPkgs]);

  const finishLock = useCallback((brokeEarly: boolean, breakReason?: string) => {
    const lock = data.activeLock;
    if (!lock) return;
    stopNativeBlocking();
    if (lock.dndOn) setDnd(false);
    update((d) => ({
      ...d,
      activeLock: null,
      locks: [{
        id: uid(), apps: lock.apps,
        minutes: Math.max(0, Math.round((Date.now() - new Date(lock.startedAt).getTime()) / 60000)),
        startedAt: lock.startedAt, endedAt: new Date().toISOString(),
        brokeEarly, breakReason, blockName: lock.blockName,
      }, ...d.locks],
    }));
    setShowLockScreen(false); setBreaking(false); setReason('');
    if (!brokeEarly) {
      Vibration.vibrate([0, 400, 200, 400]);
      notifyNow('Aimzo — lock complete', 'You stayed anchored. +25 XP');
      showToast('Lock complete. +25 XP');
    } else {
      showToast('Lock broken. Logged honestly.');
    }
    refreshStatus();
  }, [data.activeLock, update, showToast, refreshStatus]);

  const startLock = useCallback(async (
    names: string[], pkgs: string[], mins: number, blockName?: string,
  ) => {
    const endsAt = Date.now() + mins * 60000;
    const allPkgs = packagesFor(names, pkgs);
    let dndOn = false;
    if (data.settings.dndInFocus && blockerAvailable) {
      dndOn = await setDnd(true);
    }
    const native = await startNativeBlocking(allPkgs, names, endsAt, data.why, blockName || '');
    update((d) => ({
      ...d, lockApps: names, lockPackages: pkgs,
      activeLock: {
        apps: names, packages: allPkgs, endsAt,
        startedAt: new Date().toISOString(), blockName, dndOn,
      },
    }));
    setLeft(mins * 60);
    setShowLockScreen(true);
    showToast(native
      ? `Lock on — ${names.length} app${names.length === 1 ? '' : 's'} really blocked.`
      : 'Lock session started (in-app only until blocking permissions are granted).');
    refreshStatus();
  }, [data.settings.dndInFocus, data.why, packagesFor, update, showToast, refreshStatus]);

  // Scheduled blocks: auto-start if opening Aimzo inside a block window
  // (native alarms also start them in the background once synced).
  useEffect(() => {
    if (checked.current) return; checked.current = true;
    if (data.activeLock && data.activeLock.endsAt > Date.now()) {
      setLeft(Math.round((data.activeLock.endsAt - Date.now()) / 1000));
      return;
    }
    if (data.activeLock) { // expired while away: log as completed
      const lock = data.activeLock;
      update((d) => ({
        ...d, activeLock: null,
        locks: [{
          id: uid(), apps: lock.apps,
          minutes: Math.round((lock.endsAt - new Date(lock.startedAt).getTime()) / 60000),
          startedAt: lock.startedAt, endedAt: new Date(lock.endsAt).toISOString(),
          brokeEarly: false, blockName: lock.blockName,
        }, ...d.locks],
      }));
      stopNativeBlocking();
    }
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    for (const b of data.schedules) {
      if (!b.enabled || !b.days.includes(now.getDay())) continue;
      const overnight = b.end <= b.start;
      const inside = overnight ? (hhmm >= b.start || hhmm < b.end) : (hhmm >= b.start && hhmm < b.end);
      if (inside) {
        const [eh, em] = b.end.split(':').map(Number);
        const end = new Date(now); end.setHours(eh, em, 0, 0);
        if (end <= now) end.setDate(end.getDate() + 1);
        startLock(b.apps, packagesFor(b.apps), Math.max(1, Math.round((end.getTime() - now.getTime()) / 60000)), b.name);
        break;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep native scheduled-block alarms in sync with the schedule list.
  useEffect(() => {
    syncSchedules(data.schedules, (names) => packagesFor(names), data.why);
  }, [data.schedules, data.why, packagesFor]);

  useEffect(() => {
    if (!active) return;
    const iv = setInterval(() => {
      const remain = Math.max(0, Math.round((active.endsAt - Date.now()) / 1000));
      setLeft(remain);
      if (remain <= 0) { clearInterval(iv); finishLock(false); }
    }, 500);
    return () => clearInterval(iv);
  }, [active?.endsAt, finishLock]); // eslint-disable-line react-hooks/exhaustive-deps

  const breakLock = () => {
    if (cleanText(reason, 200).length < 3) { showToast('Type a real reason first.'); return; }
    finishLock(true, cleanText(reason, 200));
  };

  const toggleCommon = (name: string) => {
    const pkg = packageForName(name);
    if (selected.includes(name)) {
      setSelected(selected.filter((x) => x !== name));
      if (pkg) setSelectedPkgs(selectedPkgs.filter((x) => x !== pkg));
    } else {
      setSelected([...selected, name]);
      if (pkg && !selectedPkgs.includes(pkg)) setSelectedPkgs([...selectedPkgs, pkg]);
    }
  };
  const toggleInstalled = (app: InstalledApp) => {
    if (selectedPkgs.includes(app.packageName)) {
      setSelectedPkgs(selectedPkgs.filter((x) => x !== app.packageName));
      setSelected(selected.filter((x) => x !== app.name));
    } else {
      setSelectedPkgs([...selectedPkgs, app.packageName]);
      if (!selected.includes(app.name)) setSelected([...selected, app.name]);
    }
  };

  const addSchedule = () => {
    const name = cleanText(schedName, 40); if (!name) { showToast('Name the block, e.g. Bedtime'); return; }
    if (!/^\d{2}:\d{2}$/.test(schedStart) || !/^\d{2}:\d{2}$/.test(schedEnd)) { showToast('Use HH:MM times, e.g. 22:30'); return; }
    if (editingId) {
      update((d) => ({ ...d, schedules: d.schedules.map((x) => x.id === editingId ? { ...x, name, days: schedDays, start: schedStart, end: schedEnd, apps: selected } : x) }));
      setEditingId(null); showToast('Scheduled block updated.');
    } else {
      const block: ScheduleBlock = { id: uid(), name, days: schedDays, start: schedStart, end: schedEnd, apps: selected, enabled: true };
      update((d) => ({ ...d, schedules: [...d.schedules, block] }));
      showToast('Scheduled block saved.');
    }
    setSchedName('');
  };

  const confirmStart = () => {
    if (blockerAvailable && !realBlocking) {
      Alert.alert(
        'Real blocking is off',
        'Usage Access and Display over other apps are not both granted, so this lock will only run inside Aimzo — other apps will still open. Grant both below for real blocking, or start anyway.',
        [
          { text: 'Grant permissions', onPress: () => openBlockerSettings(!status?.usageAccess ? 'usage' : 'overlay') },
          { text: 'Start anyway', onPress: () => startLock(selected, selectedPkgs, minutes) },
          { text: 'Cancel', style: 'cancel' },
        ],
      );
      return;
    }
    startLock(selected, selectedPkgs, minutes);
  };

  const mm = Math.floor(left / 60), ss = String(left % 60).padStart(2, '0');
  const filteredApps = apps.filter((a) => a.name.toLowerCase().includes(appQuery.toLowerCase()));
  const visibleApps = showAllApps || appQuery ? filteredApps : filteredApps.slice(0, 12);

  const permRow = (label: string, ok: boolean | undefined, kind: 'usage' | 'overlay' | 'dnd', hint: string) => (
    <View style={[styles.row, { paddingVertical: 8, justifyContent: 'space-between' }]}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.text, fontWeight: '700' }}>{ok ? '✅' : '⬜'} {label}</Text>
        <Muted t={t} size={11}>{hint}</Muted>
      </View>
      {!ok && <Chip t={t} label="Grant" active onPress={() => openBlockerSettings(kind)} />}
    </View>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <H t={t} size={24}>Lock apps</H>
        <Chip t={t} label="← Home" active={false} onPress={() => go('home')} />
      </View>

      {active && (
        <FadeIn>
          <Pressable onPress={() => setShowLockScreen(true)}>
            <Card t={t} style={{ backgroundColor: t.accent, borderColor: t.accent }}>
              <Text style={{ color: t.dark ? '#111113' : '#fff', fontWeight: '800', fontSize: 16 }}>
                🔒 {active.blockName || 'Lock'} active · {mm}:{ss} left
              </Text>
              <Text style={{ color: t.dark ? '#2c3a1e' : '#dfe8d8' }}>
                Blocking {active.apps.join(', ')} — tap to open the lock screen.
              </Text>
            </Card>
          </Pressable>
        </FadeIn>
      )}

      {Platform.OS === 'android' && blockerAvailable && status
        && !(status.usageAccess && status.overlay && status.dndAccess) && (
        <Card t={t} style={{ paddingVertical: 12 }}>
          <Pressable onPress={() => setShowPerms(!showPerms)}
            style={[styles.row, { justifyContent: 'space-between' }]}>
            <Text style={{ color: t.text, fontWeight: '700', flex: 1 }}>
              ⚠️ Real blocking needs {[!status.usageAccess && 'Usage Access',
                !status.overlay && 'Display over other apps',
                !status.dndAccess && 'DND access'].filter(Boolean).join(', ')}
            </Text>
            <Text style={{ color: t.accent, fontWeight: '800' }}>{showPerms ? 'Hide' : 'Grant'}</Text>
          </Pressable>
          {showPerms && (
            <View style={{ marginTop: 6 }}>
              {permRow('Usage Access', status.usageAccess, 'usage', 'Lets Aimzo see which app is in front')}
              {permRow('Display over other apps', status.overlay, 'overlay', 'Shows the lock screen over blocked apps')}
              {permRow('Do Not Disturb access', status.dndAccess, 'dnd', 'Optional — silence notifications in focus/lock')}
            </View>
          )}
        </Card>
      )}
      {Platform.OS !== 'android' && (
        <Card t={t} style={{ paddingVertical: 12 }}>
          <Muted t={t}>On iPhone, real blocking uses Apple's Screen Time. Until that entitlement is approved, use lock sessions here plus Settings → Screen Time → App Limits.</Muted>
        </Card>
      )}

      <Card t={t}>
        <H t={t} size={16}>Apps to block</H>
        <View style={[styles.row, { flexWrap: 'wrap', marginTop: 10 }]}>
          {COMMON.map((a) => (
            <Chip key={a} t={t} label={a} active={selected.includes(a)} onPress={() => toggleCommon(a)} />
          ))}
        </View>
        {apps.length > 0 && (
          <>
            <TextInput style={[styles.input, { backgroundColor: t.surface2, color: t.text, borderColor: t.border, marginTop: 14 }]}
              placeholder="Search all installed apps…" placeholderTextColor={t.muted}
              value={appQuery} onChangeText={setAppQuery} />
            <View style={{ marginTop: 6 }}>
              {visibleApps.map((app) => {
                const on = selectedPkgs.includes(app.packageName);
                return (
                  <Pressable key={app.packageName} onPress={() => toggleInstalled(app)}
                    style={[styles.row, { paddingVertical: 9, justifyContent: 'space-between' }]}>
                    <Text style={{ color: t.text, flex: 1, fontWeight: on ? '700' : '500' }}>{app.name}</Text>
                    <View style={{
                      width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: t.accent,
                      backgroundColor: on ? t.accent : 'transparent', alignItems: 'center', justifyContent: 'center',
                    }}>
                      {on && <Text style={{ color: '#fff', fontWeight: '800' }}>✓</Text>}
                    </View>
                  </Pressable>
                );
              })}
              {!appQuery && filteredApps.length > 12 && (
                <Pressable onPress={() => setShowAllApps(!showAllApps)} style={{ paddingVertical: 8 }}>
                  <Text style={{ color: t.accent, fontWeight: '700', textAlign: 'center' }}>
                    {showAllApps ? 'Show fewer apps' : `Show all ${filteredApps.length} apps`}
                  </Text>
                </Pressable>
              )}
            </View>
          </>
        )}
        <Muted t={t} size={11}>
          {selected.length ? `Selected: ${selected.join(', ')}` : 'Pick at least one app to block.'}
        </Muted>
        <H t={t} size={16}>Duration</H>
        <View style={[styles.row, { flexWrap: 'wrap', marginTop: 10 }]}>
          {[30, 60, 120, 240].map((m) => <Chip key={m} t={t} label={m >= 60 ? `${m / 60}h` : `${m}m`} active={minutes === m} onPress={() => setMinutes(m)} />)}
        </View>
        <View style={[styles.row, { justifyContent: 'space-between', marginTop: 12 }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.text, fontWeight: '700' }}>🔕 Do Not Disturb during lock</Text>
            <Muted t={t} size={11}>Silence notifications until the lock ends</Muted>
          </View>
          <Switch value={data.settings.dndInFocus}
            onValueChange={async (v) => {
              update((d) => ({ ...d, settings: { ...d.settings, dndInFocus: v } }));
              if (v && blockerAvailable && !status?.dndAccess) openBlockerSettings('dnd');
            }} />
        </View>
        <View style={{ marginTop: 14 }}>
          <PrimaryBtn t={t} label={active ? 'Lock already running' : `Start lock · ${minutes} min`}
            disabled={!selected.length || !!active} onPress={confirmStart} />
        </View>
      </Card>

      <Card t={t}>
        <H t={t} size={16}>Scheduled blocks</H>
        <Muted t={t}>Recurring auto-lock, e.g. Bedtime 10:30 PM – 6:00 AM. With blocking permissions granted, these start by themselves — even if Aimzo is closed.</Muted>
        {data.schedules.map((b) => (
          <View key={b.id} style={[styles.row, { paddingVertical: 8, justifyContent: 'space-between' }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.text, fontWeight: '700' }}>{b.name}</Text>
              <Muted t={t} size={11}>{b.days.map((d) => DAYS[d]).join(' ')} · {b.start}–{b.end} · {b.apps.join(', ')}</Muted>
            </View>
            <Chip t={t} label="Edit" active={editingId === b.id}
              onPress={() => { setEditingId(b.id); setSchedName(b.name); setSchedStart(b.start); setSchedEnd(b.end); setSchedDays(b.days); setSelected(b.apps); }} />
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
        <View style={{ marginTop: 12 }}><GhostBtn t={t} label={editingId ? 'Save block changes' : 'Add scheduled block'} onPress={addSchedule} /></View>
      </Card>

      {data.locks.length > 0 && (
        <Card t={t}>
          <H t={t} size={16}>Lock history</H>
          {data.locks.slice(0, 8).map((l) => (
            <Muted key={l.id} t={t}>• {l.blockName || 'Lock'} · {l.minutes} min · {l.brokeEarly ? `broke early (${l.breakReason})` : 'completed'}</Muted>
          ))}
        </Card>
      )}

      <Modal visible={showLockScreen && !!active} animationType="fade"
        onRequestClose={() => setShowLockScreen(false)}>
        <View style={{ flex: 1, backgroundColor: t.bg, padding: 24, justifyContent: 'center', gap: 16, alignItems: 'center' }}>
          <H t={t} size={22}>{active?.blockName || 'Locked'} 🔒</H>
          <Ring size={210}
            pct={active ? left / Math.max(1, (active.endsAt - new Date(active.startedAt).getTime()) / 1000) : 0}
            color={t.accent} track={t.surface2}>
            <Text style={{ color: t.text, fontSize: 42, fontWeight: '800' }}>{mm}:{ss}</Text>
          </Ring>
          <Muted t={t}>Blocking: {active?.apps.join(', ')}</Muted>
          {!!data.why && <Text style={{ color: t.text, fontStyle: 'italic', textAlign: 'center', fontSize: 16 }}>“{data.why}”</Text>}
          <View style={{ alignSelf: 'stretch', gap: 10 }}>
            <PrimaryBtn t={t} label="← Back to Aimzo home"
              onPress={() => { setShowLockScreen(false); go('home'); }} />
            <Muted t={t} size={11}>
              The lock keeps running in the background — blocked apps stay blocked until the timer ends.
            </Muted>
            {!breaking
              ? <GhostBtn t={t} label="Break lock early" onPress={() => setBreaking(true)} />
              : (
                <View style={{ gap: 10 }}>
                  <TextInput style={[styles.input, { backgroundColor: t.surface, color: t.text, borderColor: t.border }]}
                    placeholder="Type your reason (it gets logged)" placeholderTextColor={t.muted}
                    value={reason} onChangeText={setReason} maxLength={200} />
                  <PrimaryBtn t={t} label="Break lock" onPress={breakLock} />
                  <GhostBtn t={t} label="Stay locked" onPress={() => setBreaking(false)} />
                </View>
              )}
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
