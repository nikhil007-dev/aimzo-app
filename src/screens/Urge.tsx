import React, { useEffect, useRef, useState } from 'react';
import {
  Animated, Easing, Modal, Pressable, ScrollView, Text, TextInput, Vibration, View,
} from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { useStore } from '../store';
import { getTheme, Theme } from '../theme';
import { todayKey, uid } from '../types';
import { cleanText } from '../security';
import { quoteOfDay } from '../quotes';
import { Card, CountUp, FadeIn, H, Muted, Pop, styles } from '../components';

const APP_SUGGESTIONS = ['Instagram', 'YouTube', 'Games', 'WhatsApp', 'X / Twitter', 'Reddit'];
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * Floating Urge button + the designed Urge page: status pill, guided
 * breathing countdown ring with tick marks, why-you-started card with the
 * daily quote, honest won/gave-in logging, today stats, biggest pull and
 * the urge log. Floating button animation is deliberately subtle.
 */
export default function Urge({ go }: { go: (page: string) => void }) {
  const { data, update, showToast } = useStore();
  const t = getTheme(data.settings);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(false);
  const [left, setLeft] = useState(60);
  const [gaveInApp, setGaveInApp] = useState('');
  const [error, setError] = useState('');
  const deadline = useRef(0);
  const buzzed = useRef(false);

  useEffect(() => {
    if (!active) return;
    const iv = setInterval(() => {
      const remain = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
      setLeft(remain);
      if (remain <= 0 && !buzzed.current) {
        buzzed.current = true;
        Vibration.vibrate([0, 250, 120, 250]);
      }
    }, 200);
    return () => clearInterval(iv);
  }, [active]);

  const startUrge = () => {
    deadline.current = Date.now() + 60000;
    buzzed.current = false;
    setLeft(60); setGaveInApp(''); setError('');
    setActive(true);
  };
  const openUrge = () => { setOpen(true); startUrge(); };
  const finish = (result: 'won' | 'gavein') => {
    if (result === 'gavein' && !gaveInApp.trim()) {
      setError("Pick the app first — that's the pattern data.");
      return;
    }
    update((d) => ({
      ...d,
      urges: [{
        id: uid(), result,
        app: result === 'gavein' ? cleanText(gaveInApp, 40) : undefined,
        at: new Date().toISOString(),
      }, ...d.urges],
    }));
    setActive(false); setGaveInApp(''); setError('');
    showToast(result === 'won' ? 'Urge defeated. +40 XP' : 'Logged. No shame — next one is yours.');
  };

  const today = todayKey();
  const wonToday = data.urges.filter((u) => u.at.slice(0, 10) === today && u.result === 'won').length;
  const gaveToday = data.urges.filter((u) => u.at.slice(0, 10) === today && u.result === 'gavein').length;
  const wonTotal = data.urges.filter((u) => u.result === 'won').length;
  const total = data.urges.length;
  const counts = new Map<string, number>();
  for (const u of data.urges) if (u.result === 'gavein' && u.app) counts.set(u.app, (counts.get(u.app) || 0) + 1);
  const topPull = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];

  const stage = left > 45 ? 'Hold on. The pull is loudest right now.'
    : left > 30 ? 'This is the peak. It passes from here.'
    : left > 15 ? 'Feel it fading? Most urges die inside a minute.'
    : left > 0 ? 'Almost there. Stay with your why.'
    : 'You held. Now choose, honestly.';
  const breatheIn = Math.floor((60 - left) / 4) % 2 === 0;

  return (
    <>
      <GentleUrgeButton t={t} onPress={openUrge} />
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <ScrollView
          style={{ flex: 1, backgroundColor: t.bg }}
          contentContainerStyle={{ flexGrow: 1, padding: 20, paddingTop: 56, paddingBottom: 48, gap: 14 }}
          keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <FadeIn>
            <View style={[styles.row, { justifyContent: 'space-between' }]}>
              <H t={t} size={28}>Urge button</H>
              <View style={[styles.row, { gap: 8 }]}>
                <View style={{
                  flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999,
                  paddingHorizontal: 12, paddingVertical: 6,
                  backgroundColor: active ? (left > 0 ? t.danger : t.accent) : t.surface,
                  borderWidth: 1, borderColor: active ? 'transparent' : t.border,
                }}>
                  <View style={{
                    width: 8, height: 8, borderRadius: 4,
                    backgroundColor: active ? '#fff' : t.muted,
                  }} />
                  <Text style={{
                    color: active ? '#fff' : t.muted, fontWeight: '800', fontSize: 12,
                  }}>
                    {active ? (left > 0 ? 'Urge' : 'Minute done') : 'Ready when you are'}
                  </Text>
                </View>
                <Pressable onPress={() => setOpen(false)} hitSlop={12}>
                  <Text style={{ color: t.muted, fontSize: 22, fontWeight: '700' }}>✕</Text>
                </Pressable>
              </View>
            </View>
          </FadeIn>

          {active ? (
            <>
              <FadeIn delay={40}>
                <View style={{ alignItems: 'center' }}>
                  <BreathingRing t={t} left={left} breatheIn={breatheIn} />
                  <FadeIn key={stage}>
                    <Text style={{
                      color: t.text, fontSize: 18, fontWeight: '800',
                      textAlign: 'center', marginTop: 10,
                    }}>{stage}</Text>
                  </FadeIn>
                </View>
              </FadeIn>

              <FadeIn delay={90}>
                <Card t={t}>
                  <Text style={{
                    color: t.accent, fontSize: 11, fontWeight: '800',
                    letterSpacing: 1.6, textTransform: 'uppercase',
                  }}>Why you started</Text>
                  <Text style={{ color: t.text, fontSize: 22, fontWeight: '800', lineHeight: 30, marginTop: 6 }}>
                    “{data.why || "You started this for a reason. This scroll isn't it."}”
                  </Text>
                  <Text style={{ color: t.muted, fontStyle: 'italic', marginTop: 10, fontSize: 14, lineHeight: 20 }}>
                    {quoteOfDay()}
                  </Text>
                </Card>
              </FadeIn>

              {left === 0 && (
                <FadeIn delay={60}>
                  <View style={{ gap: 14 }}>
                    <Pressable onPress={() => finish('won')}
                      style={({ pressed }) => ({
                        backgroundColor: t.accent, borderRadius: 24, paddingVertical: 17,
                        alignItems: 'center', opacity: pressed ? 0.88 : 1,
                        transform: [{ scale: pressed ? 0.985 : 1 }],
                      })}>
                      <Text style={{ color: t.dark ? '#111113' : '#fff', fontWeight: '800', fontSize: 16 }}>
                        ✓ Back to focus — I won
                      </Text>
                    </Pressable>
                    <Card t={t}>
                      <Text style={{ color: t.text, fontWeight: '700' }}>Still giving in? Name what pulled you:</Text>
                      <View style={[styles.row, { flexWrap: 'wrap', marginTop: 12 }]}>
                        {[...data.lockApps, ...APP_SUGGESTIONS.filter(
                          (s) => !data.lockApps.some((a) => a.toLowerCase() === s.toLowerCase()),
                        )].map((app, i) => (
                          <FadeIn key={app} delay={i * 40}>
                            <Pressable onPress={() => setGaveInApp(app)}
                              style={({ pressed }) => ({
                                borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8,
                                backgroundColor: gaveInApp === app ? t.danger : t.bg,
                                borderWidth: 1, borderColor: gaveInApp === app ? t.danger : t.border,
                                opacity: pressed ? 0.8 : 1,
                              })}>
                              <Text style={{ color: gaveInApp === app ? '#fff' : t.text, fontWeight: '600' }}>{app}</Text>
                            </Pressable>
                          </FadeIn>
                        ))}
                      </View>
                      <TextInput
                        style={[styles.input, { backgroundColor: t.bg, color: t.text, borderColor: t.border, marginTop: 12 }]}
                        placeholder="Another app…" placeholderTextColor={t.muted}
                        value={gaveInApp && ![...data.lockApps, ...APP_SUGGESTIONS].includes(gaveInApp) ? gaveInApp : ''}
                        onChangeText={setGaveInApp} maxLength={40} />
                      {!!error && <Text style={{ color: t.danger, marginTop: 8, fontWeight: '600' }}>{error}</Text>}
                      <Pressable onPress={() => finish('gavein')}
                        style={({ pressed }) => ({
                          borderRadius: 16, paddingVertical: 13, alignItems: 'center', marginTop: 12,
                          borderWidth: 1, borderColor: t.danger, opacity: pressed ? 0.8 : 1,
                        })}>
                        <Text style={{ color: t.danger, fontWeight: '800' }}>Log it: I gave in</Text>
                      </Pressable>
                    </Card>
                  </View>
                </FadeIn>
              )}
            </>
          ) : (
            <>
              <FadeIn delay={50}>
                <Muted t={t} size={15}>
                  When the pull to scroll hits, tap this instead. 60 seconds with your why —
                  then you choose, honestly, and it's logged either way.
                </Muted>
              </FadeIn>
              <FadeIn delay={100}>
                <Pressable onPress={startUrge}
                  style={({ pressed }) => ({
                    backgroundColor: t.danger, borderRadius: 24, paddingVertical: 20,
                    alignItems: 'center', opacity: pressed ? 0.9 : 1,
                    transform: [{ scale: pressed ? 0.985 : 1 }],
                  })}>
                  <Text style={{ color: '#fff', fontWeight: '800', fontSize: 18 }}>
                    ⚡ I feel the pull — start 60s
                  </Text>
                </Pressable>
              </FadeIn>

              <FadeIn delay={160}>
                <View style={[styles.row, { alignItems: 'stretch' }]}>
                  {[
                    { value: wonToday, label: 'Won today', color: t.accent },
                    { value: gaveToday, label: 'Gave in today', color: t.danger },
                  ].map((s) => (
                    <Card key={s.label} t={t} style={{ flex: 1, alignItems: 'center', paddingVertical: 16 }}>
                      <CountUp value={s.value} style={{ color: s.color, fontSize: 26, fontWeight: '800' }} />
                      <Muted t={t} size={10}>{s.label.toUpperCase()}</Muted>
                    </Card>
                  ))}
                  <Card t={t} style={{ flex: 1, alignItems: 'center', paddingVertical: 16 }}>
                    <Text style={{ color: t.text, fontSize: 26, fontWeight: '800' }}>
                      {total ? `${Math.round((wonTotal / total) * 100)}%` : '—'}
                    </Text>
                    <Muted t={t} size={10}>WIN RATE</Muted>
                  </Card>
                </View>
              </FadeIn>

              {topPull && (
                <FadeIn delay={220}>
                  <Pressable onPress={() => { setOpen(false); go('lock'); }}>
                    <Card t={t} style={{ borderColor: t.danger }}>
                      <View style={styles.row}>
                        <View style={{
                          width: 42, height: 42, borderRadius: 14, backgroundColor: t.bg,
                          alignItems: 'center', justifyContent: 'center',
                        }}>
                          <Text style={{ fontSize: 18 }}>🔒</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: t.text, fontWeight: '800' }}>Biggest pull: {topPull[0]}</Text>
                          <Muted t={t} size={12}>
                            Pulled you {topPull[1]} time{topPull[1] === 1 ? '' : 's'} lately — lock this one first.
                          </Muted>
                        </View>
                        <Text style={{ color: t.muted, fontSize: 20 }}>›</Text>
                      </View>
                    </Card>
                  </Pressable>
                </FadeIn>
              )}

              {data.urges.length > 0 && (
                <FadeIn delay={260}>
                  <Card t={t}>
                    <Text style={{ color: t.text, fontWeight: '800', fontSize: 16 }}>Urge log</Text>
                    {data.urges.slice(0, 10).map((u, i) => (
                      <FadeIn key={u.id} delay={i * 40}>
                        <View style={[styles.row, {
                          paddingVertical: 10,
                          borderTopWidth: i === 0 ? 0 : 1, borderTopColor: t.border,
                        }]}>
                          <View style={{
                            width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
                            backgroundColor: u.result === 'won' ? t.accent : t.danger,
                          }}>
                            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>
                              {u.result === 'won' ? '✓' : '⚡'}
                            </Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: t.text, fontWeight: '600' }}>
                              {u.result === 'won' ? 'Won' : `Gave in · ${u.app || '?'}`}
                            </Text>
                            <Muted t={t} size={11}>
                              {new Date(u.at).toLocaleString(undefined, {
                                day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
                              })}
                            </Muted>
                          </View>
                        </View>
                      </FadeIn>
                    ))}
                  </Card>
                </FadeIn>
              )}
            </>
          )}
        </ScrollView>
      </Modal>
    </>
  );
}

/** Floating button: one gentle breath, nothing more (Nikhil: "a little"). */
function GentleUrgeButton({ t, onPress }: { t: Theme; onPress: () => void }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
    ]));
    a.start();
    return () => a.stop();
  }, [v]);
  return (
    <Animated.View style={{
      position: 'absolute', right: 18, bottom: 96,
      transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) }],
    }}>
      <Pressable onPress={onPress} style={({ pressed }) => ({
        backgroundColor: t.danger, borderRadius: 999,
        paddingHorizontal: 20, paddingVertical: 14, elevation: 6,
        shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 4 },
        transform: [{ scale: pressed ? 0.95 : 1 }],
      })}>
        <Text style={{ color: '#fff', fontWeight: '800' }}>⚡ Urge</Text>
      </Pressable>
    </Animated.View>
  );
}

/** Countdown ring with 60 tick marks + guided breathing (designed page). */
function BreathingRing({ t, left, breatheIn }: { t: Theme; left: number; breatheIn: boolean }) {
  const size = 288, r = 104, circ = 2 * Math.PI * r;
  const progress = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(progress, {
      toValue: (60 - left) / 60, duration: 240,
      easing: Easing.linear, useNativeDriver: false,
    }).start();
  }, [left, progress]);
  useEffect(() => {
    if (left <= 0) return;
    const a = Animated.loop(Animated.sequence([
      Animated.timing(breathe, { toValue: 1, duration: 4000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(breathe, { toValue: 0, duration: 4000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
    ]));
    a.start();
    return () => a.stop();
  }, [left > 0, breathe]); // eslint-disable-line react-hooks/exhaustive-deps
  const ringColor = left > 0 ? t.danger : t.accent;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {left > 0 && (
        <Animated.View pointerEvents="none" style={{
          position: 'absolute', width: size - 72, height: size - 72, borderRadius: (size - 72) / 2,
          backgroundColor: t.danger, opacity: breathe.interpolate({ inputRange: [0, 1], outputRange: [0.05, 0.14] }),
          transform: [{ scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.05] }) }],
        }} />
      )}
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        {Array.from({ length: 60 }, (_, i) => {
          const angle = (i / 60) * Math.PI * 2;
          const major = i % 5 === 0;
          const inner = major ? 130 : 134;
          return (
            <Line key={i}
              x1={144 + inner * Math.sin(angle)} y1={144 - inner * Math.cos(angle)}
              x2={144 + 139 * Math.sin(angle)} y2={144 - 139 * Math.cos(angle)}
              stroke={t.border} strokeWidth={major ? 2 : 1} strokeLinecap="round"
              opacity={major ? 0.9 : 0.55} />
          );
        })}
        <Circle cx={144} cy={144} r={r} fill="none" stroke={t.border} strokeWidth={12}
          transform="rotate(-90 144 144)" />
        <AnimatedCircle cx={144} cy={144} r={r} fill="none" stroke={ringColor} strokeWidth={12}
          strokeLinecap="round" strokeDasharray={circ}
          strokeDashoffset={progress.interpolate({ inputRange: [0, 1], outputRange: [circ, 0] })}
          transform="rotate(-90 144 144)" />
      </Svg>
      {left > 0 ? (
        <View style={{ alignItems: 'center' }}>
          <FadeIn key={breatheIn ? 'in' : 'out'}>
            <Text style={{
              color: t.danger, fontSize: 11, fontWeight: '800',
              letterSpacing: 2, textTransform: 'uppercase',
            }}>{breatheIn ? 'Breathe in…' : 'Breathe out…'}</Text>
          </FadeIn>
          <Text style={{ color: t.text, fontSize: 72, fontWeight: '800', lineHeight: 80 }}>{left}</Text>
          <Muted t={t} size={11}>SECONDS TO HOLD</Muted>
        </View>
      ) : (
        <View style={{ alignItems: 'center', paddingHorizontal: 36 }}>
          <Pop trigger={left}>
            <View style={{
              width: 64, height: 64, borderRadius: 32, backgroundColor: t.accent,
              alignItems: 'center', justifyContent: 'center',
            }}>
              <Text style={{ color: '#fff', fontSize: 30, fontWeight: '800' }}>✓</Text>
            </View>
          </Pop>
          <Text style={{ color: t.text, fontSize: 24, fontWeight: '800', marginTop: 12 }}>60 seconds done.</Text>
          <Muted t={t}>The pull had its minute. You decide now.</Muted>
        </View>
      )}
    </View>
  );
}
