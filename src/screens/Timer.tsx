import React, { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Easing, Platform, Pressable, ScrollView, Text, Vibration, View } from 'react-native';
import { Audio } from 'expo-av';
import * as Haptics from 'expo-haptics';
import { useStore } from '../store';
import { getTheme } from '../theme';
import { uid } from '../types';
import { askNotifications, cancelScheduled, notifyNow, scheduleInSeconds } from '../permissions';
import { blockerAvailable, blockerStatus, openBlockerSettings, setDnd } from '../blocker';
import { Card, Chip, GhostBtn, H, Muted, PrimaryBtn, Pulse, Ring, styles } from '../components';

type Phase = 'idle' | 'focus' | 'break' | 'longbreak' | 'done';
export default function Timer() {
  const { data, update, showToast } = useStore();
  const t = getTheme(data.settings);
  const s = data.settings;
  const [mode, setMode] = useState<'single' | 'pomodoro'>('single');
  const [minutes, setMinutes] = useState(s.defaultTimer);
  const [phase, setPhase] = useState<Phase>('idle');
  const [round, setRound] = useState(1);
  const [left, setLeft] = useState(0); const [total, setTotal] = useState(0);
  const [paused, setPaused] = useState(false);
  const [ringing, setRinging] = useState(false);
  const endAt = useRef(0); const notifId = useRef<string | null>(null);
  const sound = useRef<Audio.Sound | null>(null);
  const alarmStopTimer = useRef<any>(null);
  const phaseRef = useRef<Phase>('idle'); phaseRef.current = phase;
  const [dndAccess, setDndAccess] = useState<boolean | null>(null);
  const [dndLive, setDndLive] = useState(false);
  const dndApplied = useRef(false);
  useEffect(() => {
    const refresh = () => blockerStatus().then((st) => {
      setDndAccess(st ? st.dndAccess : null); setDndLive(!!st?.dndOn);
    });
    refresh();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') refresh(); });
    return () => sub.remove();
  }, []);
  const applyDnd = async (on: boolean) => {
    if (!blockerAvailable) return;
    const ok = await setDnd(on);
    if (ok) { dndApplied.current = on; setDndLive(on); }
    else if (on) openBlockerSettings('dnd');
  };
  const restoreDnd = () => { if (dndApplied.current) applyDnd(false); };
  const pausedRef = useRef(false); pausedRef.current = paused;
  const task = data.todos.find((x) => !x.done && x.starred) || data.todos.find((x) => !x.done);
  const todayMin = data.sessions.filter((x) => x.endedAt.slice(0, 10) === new Date().toISOString().slice(0, 10))
    .reduce((a, x) => a + x.minutes, 0);

  /** Preload the alarm at session start so it rings instantly at zero. */
  async function preloadAlarm() {
    try {
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
        shouldDuckAndroid: false,
        playThroughEarpieceAndroid: false,
      });
      if (!sound.current) {
        const { sound: snd } = await Audio.Sound.createAsync(
          require('../../assets/alarm.wav'),
          { shouldPlay: false, isLooping: true, volume: 1 });
        sound.current = snd;
      }
    } catch {}
  }
  async function ringAlarm() {
    setRinging(true);
    Vibration.vibrate([0, 500, 250, 500, 250, 800], true); // repeats until stopped
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    try {
      await preloadAlarm();
      await sound.current?.setPositionAsync(0);
      await sound.current?.playAsync();
    } catch {}
    clearTimeout(alarmStopTimer.current);
    alarmStopTimer.current = setTimeout(() => stopAlarm(), 60000); // ring up to 60s
    notifyNow('Aimzo — time complete ⏰', 'Your focus session is done. Well done!');
  }
  async function stopAlarm() {
    setRinging(false);
    clearTimeout(alarmStopTimer.current);
    try { await sound.current?.stopAsync(); } catch {}
    Vibration.cancel();
  }
  useEffect(() => () => { // leaving the page never leaves the alarm looping
    clearTimeout(alarmStopTimer.current);
    sound.current?.unloadAsync().catch(() => {});
    Vibration.cancel();
  }, []);

  function bank(mins: number, kind: 'single' | 'pomodoro') {
    update((d) => ({ ...d, sessions: [{ id: uid(), minutes: mins, taskTitle: task?.title, endedAt: new Date().toISOString(), kind }, ...d.sessions] }));
  }
  async function scheduleAlarmNotif(p: Phase, secs: number) {
    await cancelScheduled(notifId.current);
    notifId.current = s.notifications
      ? await scheduleInSeconds('Aimzo — time complete ⏰',
          p === 'focus' ? 'Focus done. Take your break.' : 'Break over. Back to focus.', secs)
      : null;
  }
  async function startPhase(p: Phase, mins: number) {
    setPhase(p); setTotal(mins * 60); setLeft(mins * 60); setPaused(false);
    endAt.current = Date.now() + mins * 60000;
    await scheduleAlarmNotif(p, mins * 60);
  }
  const start = async () => {
    if (s.notifications) await askNotifications();
    if (s.dndInFocus) await applyDnd(true);
    await preloadAlarm();
    startPhase('focus', mode === 'pomodoro' ? s.pomodoroFocus : minutes);
  };

  function completePhase() {
    ringAlarm();
    if (phaseRef.current === 'focus') {
      bank(mode === 'pomodoro' ? s.pomodoroFocus : minutes, mode);
      if (mode === 'pomodoro') {
        if (round >= s.pomodoroRounds) { showToast('Pomodoro cycle complete — long break!'); startPhase('longbreak', s.pomodoroLongBreak); }
        else startPhase('break', s.pomodoroBreak);
      } else { setPhase('done'); restoreDnd(); }
    } else if (phaseRef.current === 'break') { setRound(round + 1); startPhase('focus', s.pomodoroFocus); }
    else { setPhase('done'); restoreDnd(); } // long break finished
  }
  useEffect(() => {
    if (phase === 'idle' || phase === 'done' || paused) return;
    const iv = setInterval(() => {
      const remain = Math.max(0, Math.round((endAt.current - Date.now()) / 1000));
      setLeft(remain);
      if (remain <= 0) { clearInterval(iv); completePhase(); }
    }, 500);
    return () => clearInterval(iv);
  }, [phase, paused, round, mode, minutes]);
  // If the phone was locked/backgrounded past zero, ring on return.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active' && phaseRef.current !== 'idle' && phaseRef.current !== 'done'
        && !pausedRef.current && endAt.current && Date.now() >= endAt.current) {
        setLeft(0); completePhase();
      }
    });
    return () => sub.remove();
  }, [round, mode, minutes]);

  const togglePause = async () => {
    if (paused) {
      endAt.current = Date.now() + left * 1000;
      setPaused(false);
      await scheduleAlarmNotif(phase, left);
    } else {
      setPaused(true);
      await cancelScheduled(notifId.current); // no alarm while paused
      notifId.current = null;
    }
  };
  const endEarly = () => {
    const doneMin = Math.max(0, Math.round((total - left) / 60));
    if (phase === 'focus' && doneMin >= 1) bank(doneMin, mode);
    cancelScheduled(notifId.current); stopAlarm(); restoreDnd(); setPhase('idle'); setRound(1);
  };
  const mm = String(Math.floor(left / 60)).padStart(2, '0'), ss = String(left % 60).padStart(2, '0');
  const endsAt = new Date(Date.now() + left * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const running = (phase === 'focus' || phase === 'break' || phase === 'longbreak') && !paused;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={styles.screen}
      keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <H t={t} size={24}>Timer</H>
        {Platform.OS === 'android' && blockerAvailable && (
          <Pressable
            onPress={() => (dndAccess === false ? openBlockerSettings('dnd') : applyDnd(!dndLive))}
            accessibilityLabel={dndLive ? 'Turn Do Not Disturb off' : 'Turn Do Not Disturb on'}
            style={({ pressed }) => ({
              flexDirection: 'row', alignItems: 'center', gap: 5,
              paddingHorizontal: 11, paddingVertical: 7, borderRadius: 999,
              backgroundColor: dndLive ? t.accent : t.surface2,
              borderWidth: 1, borderColor: dndLive ? t.accent : t.border,
              opacity: pressed ? 0.85 : 1,
              transform: [{ scale: pressed ? 0.94 : 1 }],
            })}>
            <View style={{
              width: 6, height: 6, borderRadius: 3,
              backgroundColor: dndLive ? (t.dark ? '#111113' : '#fff') : t.muted,
              opacity: dndLive ? 1 : 0.5,
            }} />
            <Text style={{
              fontSize: 12, fontWeight: '700', letterSpacing: 0.4,
              color: dndLive ? (t.dark ? '#111113' : '#fff') : t.muted,
            }}>DND</Text>
          </Pressable>
        )}
      </View>
      <View style={[styles.row, { backgroundColor: t.surface2, borderRadius: 999, padding: 4 }]}>
        {(['single', 'pomodoro'] as const).map((m) => (
          <Pressable key={m} onPress={() => phase === 'idle' && setMode(m)}
            style={{ flex: 1, borderRadius: 999, paddingVertical: 10, backgroundColor: mode === m ? t.accent : 'transparent' }}>
            <Text style={{ textAlign: 'center', color: mode === m ? (t.dark ? '#111113' : '#fff') : t.text, fontWeight: '700' }}>
              {m === 'single' ? 'Single session' : 'Pomodoro cycle'}
            </Text>
          </Pressable>
        ))}
      </View>
      {task && phase !== 'done' && <Card t={t}><Muted t={t}>Focusing on</Muted><Text style={{ color: t.text, fontWeight: '700' }}>{task.title}</Text></Card>}
      <Card t={t}>
        <View style={{ alignItems: 'center', gap: 10 }}>
          <Text style={{ color: phase === 'break' || phase === 'longbreak' ? t.accent2 : t.gold, fontWeight: '800' }}>
            {phase === 'idle' ? 'Ready' : phase === 'done' ? 'Complete 🎉' : phase === 'focus' ? 'FOCUS' : phase === 'longbreak' ? 'LONG BREAK' : 'BREAK'}
            {mode === 'pomodoro' && phase !== 'idle' && phase !== 'done' ? ` · Round ${round}/${s.pomodoroRounds}` : ''}
            {paused ? ' · Paused' : ''}
          </Text>
          <View style={{ alignItems: 'center', justifyContent: 'center' }}>
            {running && <Halo color={phase === 'focus' ? t.accent : t.accent2} />}
            <Pulse min={1} max={running ? 1.018 : 1} duration={3200}>
              <Ring size={220} pct={total ? 1 - left / total : 0} color={phase === 'break' || phase === 'longbreak' ? t.accent2 : t.accent} track={t.surface2}>
                <Text style={{ color: t.text, fontSize: 48, fontWeight: '800' }}>
                  {phase === 'idle' ? `${mode === 'pomodoro' ? s.pomodoroFocus : minutes}:00` : `${mm}:${ss}`}
                </Text>
                {phase !== 'idle' && phase !== 'done' && <Muted t={t}>ends {endsAt}</Muted>}
              </Ring>
            </Pulse>
          </View>
          {mode === 'pomodoro' && (
            <View style={styles.row}>
              {Array.from({ length: s.pomodoroRounds }, (_, i) => (
                <View key={i} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: i < round ? t.gold : t.surface2 }} />
              ))}
            </View>
          )}
          {phase === 'idle' && mode === 'single' && (
            <>
              <View style={[styles.row, { flexWrap: 'wrap', justifyContent: 'center' }]}>
                {[10, 25, 45, 60, 90].map((m) => <Chip key={m} t={t} label={`${m} min`} active={minutes === m} onPress={() => setMinutes(m)} />)}
              </View>
              <View style={styles.row}>
                <Chip t={t} label="−5" active={false} onPress={() => setMinutes(Math.max(1, minutes - 5))} />
                <Text style={{ color: t.text, fontWeight: '700' }}>{minutes} min</Text>
                <Chip t={t} label="+5" active={false} onPress={() => setMinutes(Math.min(240, minutes + 5))} />
              </View>
            </>
          )}
          {phase === 'idle' && (
            <View style={{ alignSelf: 'stretch', gap: 10 }}>
              <PrimaryBtn t={t} label="Start focus" onPress={start} />
              <GhostBtn t={t} label={ringing ? 'Stop alarm test' : '🔔 Test alarm'}
                onPress={() => (ringing ? stopAlarm() : ringAlarm())} />
            </View>
          )}
          {(phase === 'focus' || phase === 'break' || phase === 'longbreak') && (
            <View style={[styles.row, { alignSelf: 'stretch' }]}>
              <View style={{ flex: 1 }}><GhostBtn t={t} label={paused ? 'Resume' : 'Pause'} onPress={togglePause} /></View>
              <View style={{ flex: 1 }}><GhostBtn t={t} label="End" onPress={endEarly} /></View>
            </View>
          )}
          {ringing && phase !== 'idle' && (
            <View style={{ alignSelf: 'stretch' }}>
              <PrimaryBtn t={t} label="Stop alarm" onPress={stopAlarm} />
            </View>
          )}
          {phase === 'done' && (
            <View style={{ alignSelf: 'stretch' }}>
              <PrimaryBtn t={t} label="Done" onPress={() => { stopAlarm(); restoreDnd(); setPhase('idle'); setRound(1); }} />
            </View>
          )}
        </View>
      </Card>
      <Card t={t}>
        <H t={t} size={16}>Today</H>
        <Muted t={t}>{todayMin} / {s.dailyFocusTarget} focus minutes · {data.sessions.length} sessions total</Muted>
        {data.sessions.slice(0, 5).map((x) => (
          <Muted key={x.id} t={t}>• {x.minutes} min{x.taskTitle ? ` — ${x.taskTitle}` : ''} ({x.kind})</Muted>
        ))}
      </Card>
    </ScrollView>
  );
}

/** Expanding halo behind the ring while running (web lyf-timer-halo). */
function Halo({ color }: { color: string }) {
  const v = React.useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.timing(v, {
      toValue: 1, duration: 2400, easing: Easing.out(Easing.ease), useNativeDriver: true,
    }));
    a.start();
    return () => a.stop();
  }, []);
  return (
    <Animated.View pointerEvents="none" style={{
      position: 'absolute', width: 220, height: 220, borderRadius: 110,
      borderWidth: 2, borderColor: color,
      opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] }),
      transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1.14] }) }],
    }} />
  );
}
