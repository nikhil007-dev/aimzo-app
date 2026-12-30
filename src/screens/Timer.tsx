import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, Vibration, View } from 'react-native';
import { Audio } from 'expo-av';
import * as Haptics from 'expo-haptics';
import { useStore } from '../store';
import { getTheme } from '../theme';
import { uid } from '../types';
import { cancelScheduled, notifyNow, scheduleInSeconds } from '../permissions';
import { Card, Chip, GhostBtn, H, Muted, PrimaryBtn, Ring, styles } from '../components';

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
  const endAt = useRef(0); const notifId = useRef<string | null>(null);
  const sound = useRef<Audio.Sound | null>(null);
  const task = data.todos.find((x) => !x.done && x.starred) || data.todos.find((x) => !x.done);
  const todayMin = data.sessions.filter((x) => x.endedAt.slice(0, 10) === new Date().toISOString().slice(0, 10))
    .reduce((a, x) => a + x.minutes, 0);

  async function ringAlarm() {
    Vibration.vibrate([0, 400, 200, 400, 200, 600]);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    try {
      await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
      const { sound: snd } = await Audio.Sound.createAsync(require('../../assets/alarm.wav'), { shouldPlay: true, isLooping: true });
      sound.current = snd;
      setTimeout(() => stopAlarm(), 10000); // ring up to ~10s or until Done
    } catch {}
    notifyNow('Aimzo — time complete', 'Your focus session is done. Well done!');
  }
  async function stopAlarm() {
    try { await sound.current?.stopAsync(); await sound.current?.unloadAsync(); } catch {}
    sound.current = null; Vibration.cancel();
  }
  function bank(mins: number, kind: 'single' | 'pomodoro') {
    update((d) => ({ ...d, sessions: [{ id: uid(), minutes: mins, taskTitle: task?.title, endedAt: new Date().toISOString(), kind }, ...d.sessions] }));
  }
  async function startPhase(p: Phase, mins: number) {
    setPhase(p); setTotal(mins * 60); setLeft(mins * 60); setPaused(false);
    endAt.current = Date.now() + mins * 60000;
    await cancelScheduled(notifId.current);
    notifId.current = await scheduleInSeconds('Aimzo — time complete',
      p === 'focus' ? 'Focus done. Take your break.' : 'Break over. Back to focus.', mins * 60);
  }
  const start = () => startPhase('focus', mode === 'pomodoro' ? s.pomodoroFocus : minutes);
  useEffect(() => {
    if (phase === 'idle' || phase === 'done' || paused) return;
    const iv = setInterval(() => {
      const remain = Math.max(0, Math.round((endAt.current - Date.now()) / 1000));
      setLeft(remain);
      if (remain <= 0) {
        clearInterval(iv); ringAlarm();
        if (phase === 'focus') {
          bank(mode === 'pomodoro' ? s.pomodoroFocus : minutes, mode);
          if (mode === 'pomodoro') {
            if (round >= s.pomodoroRounds) { setPhase('done'); showToast('Pomodoro cycle complete!'); }
            else startPhase('break', s.pomodoroBreak);
          } else setPhase('done');
        } else if (phase === 'break') { setRound(round + 1); startPhase('focus', s.pomodoroFocus); }
        else setPhase('done');
      }
    }, 500);
    return () => clearInterval(iv);
  }, [phase, paused, round, mode, minutes]);
  const endEarly = () => {
    const doneMin = Math.max(0, Math.round((total - left) / 60));
    if (phase === 'focus' && doneMin >= 1) bank(doneMin, mode);
    cancelScheduled(notifId.current); stopAlarm(); setPhase('idle'); setRound(1);
  };
  const mm = String(Math.floor(left / 60)).padStart(2, '0'), ss = String(left % 60).padStart(2, '0');
  const endsAt = new Date(Date.now() + left * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={styles.screen}>
      <H t={t} size={24}>Timer</H>
      <View style={[styles.row, { backgroundColor: t.surface2, borderRadius: 999, padding: 4 }]}>
        {(['single', 'pomodoro'] as const).map((m) => (
          <Pressable key={m} onPress={() => phase === 'idle' && setMode(m)}
            style={{ flex: 1, borderRadius: 999, paddingVertical: 10, backgroundColor: mode === m ? t.accent : 'transparent' }}>
            <Text style={{ textAlign: 'center', color: mode === m ? '#fff' : t.text, fontWeight: '700' }}>
              {m === 'single' ? 'Single session' : 'Pomodoro cycle'}
            </Text>
          </Pressable>
        ))}
      </View>
      {task && phase !== 'done' && <Card t={t}><Muted t={t}>Focusing on</Muted><Text style={{ color: t.text, fontWeight: '700' }}>{task.title}</Text></Card>}
      <Card t={t}>
        <View style={{ alignItems: 'center', gap: 10 }}>
          <Text style={{ color: phase === 'break' ? t.success : t.gold, fontWeight: '800' }}>
            {phase === 'idle' ? 'Ready' : phase === 'done' ? 'Complete 🎉' : phase === 'focus' ? 'FOCUS' : 'BREAK'}
            {mode === 'pomodoro' && phase !== 'idle' ? ` · Round ${round}/${s.pomodoroRounds}` : ''}
          </Text>
          <Ring size={220} pct={total ? 1 - left / total : 0} color={phase === 'break' ? t.success : t.accent} track={t.surface2}>
            <Text style={{ color: t.text, fontSize: 48, fontWeight: '800' }}>
              {phase === 'idle' ? `${mode === 'pomodoro' ? s.pomodoroFocus : minutes}:00` : `${mm}:${ss}`}
            </Text>
            {phase !== 'idle' && phase !== 'done' && <Muted t={t}>ends {endsAt}</Muted>}
          </Ring>
          {mode === 'pomodoro' && (
            <View style={styles.row}>
              {Array.from({ length: s.pomodoroRounds }, (_, i) => (
                <View key={i} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: i < round ? t.gold : t.surface2 }} />
              ))}
            </View>
          )}
          {phase === 'idle' && mode === 'single' && (
            <View style={[styles.row, { flexWrap: 'wrap', justifyContent: 'center' }]}>
              {[10, 25, 45, 60, 90].map((m) => <Chip key={m} t={t} label={`${m} min`} active={minutes === m} onPress={() => setMinutes(m)} />)}
            </View>
          )}
          {phase === 'idle' && <View style={{ alignSelf: 'stretch' }}><PrimaryBtn t={t} label="Start focus" onPress={start} /></View>}
          {(phase === 'focus' || phase === 'break') && (
            <View style={[styles.row, { alignSelf: 'stretch' }]}>
              <View style={{ flex: 1 }}><GhostBtn t={t} label={paused ? 'Resume' : 'Pause'} onPress={() => {
                if (paused) { endAt.current = Date.now() + left * 1000; setPaused(false); } else setPaused(true);
              }} /></View>
              <View style={{ flex: 1 }}><GhostBtn t={t} label="End" onPress={endEarly} /></View>
            </View>
          )}
          {phase === 'done' && (
            <View style={{ alignSelf: 'stretch' }}>
              <PrimaryBtn t={t} label="Done" onPress={() => { stopAlarm(); setPhase('idle'); setRound(1); }} />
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
