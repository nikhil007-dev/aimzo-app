import React, { useEffect, useRef, useState } from 'react';
import {
  Animated, Easing, Image, PanResponder, Pressable, ScrollView, Text, TextInput,
  useWindowDimensions, View,
} from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useStore } from '../store';
import { getTheme } from '../theme';
import { cleanText } from '../security';
import { GhostBtn, H, Muted, PrimaryBtn, styles } from '../components';

/** Professional line icons, same 24px grid / 2px stroke as the tab bar. */
export function LineIcon({ name, color, size = 26 }: { name: string; color: string; size?: number }) {
  const c = {
    stroke: color, strokeWidth: 2, fill: 'none',
    strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const,
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'todo' && (<>
        <Rect x={4.5} y={4} width={15} height={16.5} rx={3} {...c} />
        <Path d="m8.2 12.4 2.6 2.6 5-5.4" {...c} />
      </>)}
      {name === 'timer' && (<>
        <Circle cx={12} cy={13} r={7.6} {...c} />
        <Path d="M12 9.4V13l2.6 1.8M9.4 2.8h5.2M12 2.8v2.6" {...c} />
      </>)}
      {name === 'lock' && (<>
        <Rect x={5} y={10.5} width={14} height={9.5} rx={2.5} {...c} />
        <Path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" {...c} />
        <Circle cx={12} cy={15.2} r={1.4} fill={color} stroke="none" />
      </>)}
      {name === 'notes' && (<>
        <Path d="M6 3.8h8.4L19 8.4v11A1.8 1.8 0 0 1 17.2 21.2H6A1.8 1.8 0 0 1 4.2 19.4V5.6A1.8 1.8 0 0 1 6 3.8Z" {...c} />
        <Path d="M14.2 3.8v4.8H19M7.6 12.6h8.8M7.6 16.4h5.8" {...c} />
      </>)}
      {name === 'star' && (
        <Path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9Z" {...c} />
      )}
      {name === 'moon' && (
        <Path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z" {...c} />
      )}
      {name === 'profile' && (<>
        <Circle cx={12} cy={8} r={3.8} {...c} />
        <Path d="M4.8 20.2a7.4 7.4 0 0 1 14.4 0" {...c} />
      </>)}
      {name === 'settings' && (<>
        <Circle cx={12} cy={12} r={3.2} {...c} />
        <Path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" {...c} />
      </>)}
      {name === 'data' && (<>
        <Path d="M4 4v15.5A.5.5 0 0 0 4.5 20H20" {...c} />
        <Path d="M8 16v-5M12.5 16V8M17 16v-8" {...c} />
      </>)}
      {name === 'help' && (<>
        <Circle cx={12} cy={12} r={8.8} {...c} />
        <Path d="M9.6 9.4A2.6 2.6 0 1 1 12 12.4v1.4" {...c} />
        <Circle cx={12} cy={17} r={1.1} fill={color} stroke="none" />
      </>)}
      {name === 'replay' && (<>
        <Path d="M4.5 9a8 8 0 1 1-.6 6" {...c} />
        <Path d="M4 4.5V9h4.5" {...c} />
      </>)}
      {name === 'bolt' && (
        <Path d="M13 2.8 5.5 13.2H11L9.8 21.2l7.7-10.6H12Z" {...c} />
      )}
      {name === 'score' && (<>
        <Circle cx={12} cy={12} r={8.8} {...c} />
        <Path d="M12 7v5l3.4 2" {...c} />
      </>)}
    </Svg>
  );
}

const SCREENS = [
  {
    icon: 'logo', title: 'Aimzo',
    body: 'To-do, study timer, distraction blocking and notes — all in one place, so you stay on your goals.',
    points: ['Plan your day', 'Focus without scrolling', 'See your progress daily'],
  },
  {
    icon: 'todo', title: 'To-do',
    body: 'Plan your day and tick tasks off. Star what matters, set due dates, break big tasks into steps.',
    points: ['Today, tomorrow, anytime', 'Priorities and repeats', 'Every tick feeds your score'],
  },
  {
    icon: 'timer', title: 'Timer',
    body: 'Study and focus sessions with an alarm when time is up. Pomodoro mode adds breaks automatically.',
    points: ['25-minute focus rounds', 'Alarm + vibration', 'Minutes banked to your score'],
  },
  {
    icon: 'lock', title: 'Lock + Urge',
    body: 'Block distracting apps for a set time. Feeling the pull to scroll? The Urge button gives you 60 seconds to beat it.',
    points: ['Scheduled blocks, like bedtime', 'Your why on the lock screen', 'Urges beaten earn XP'],
  },
  {
    icon: 'notes', title: 'Notes + Score',
    body: 'Write anything, pin what matters. Your daily score and streak show if today moved you forward.',
    points: ['Checklists and tags', 'Score out of 100, every day', 'Night review closes the day'],
  },
];

/**
 * First-login intro: 5 screens explaining what Aimzo does and what each
 * feature is for. Shows once per user (introSeen), replayable from the
 * menu and How to use. Theme, cards and logo match the app exactly.
 */
export default function Intro({ done }: { done: () => void }) {
  const { data, update } = useStore();
  const t = getTheme(data.settings);
  const { width } = useWindowDimensions();
  const [step, setStep] = useState(0);
  const [why, setWhy] = useState(data.why || '');
  const anim = useRef(new Animated.Value(0)).current;
  const dir = useRef(1);

  useEffect(() => {
    anim.setValue(0);
    const a = Animated.timing(anim, {
      toValue: 1, duration: 750, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true,
    });
    a.start();
    return () => a.stop();
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  const goStep = (n: number) => {
    const next = Math.max(0, Math.min(SCREENS.length - 1, n));
    dir.current = next >= step ? 1 : -1;
    setStep(next);
  };
  const finish = (saveWhy: boolean) => {
    update((d) => ({
      ...d, introSeen: true,
      why: saveWhy ? (cleanText(why, 300) || d.why) : d.why,
    }));
    done();
  };
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
    onPanResponderRelease: (_e, g) => {
      if (g.dx < -40) goStep(stepRef.current + 1);
      else if (g.dx > 40) goStep(stepRef.current - 1);
    },
  })).current;
  const stepRef = useRef(step);
  stepRef.current = step;

  const s = SCREENS[step];
  const last = step === SCREENS.length - 1;
  const cardW = Math.min(width - 40, 520);

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }} {...pan.panHandlers}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1, alignItems: 'center', justifyContent: 'center',
          paddingHorizontal: 20, paddingTop: 56, paddingBottom: 28, gap: 18,
        }}
        keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={{ width: cardW, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Muted t={t} size={12}>{step + 1} / {SCREENS.length}</Muted>
          {!last && (
            <Pressable onPress={() => finish(false)} hitSlop={10}
              style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, padding: 6 })}>
              <Text style={{ color: t.muted, fontWeight: '700', fontSize: 14 }}>Skip</Text>
            </Pressable>
          )}
        </View>

        <Animated.View key={step} style={{
          width: cardW, backgroundColor: t.surface, borderRadius: 24, padding: 26,
          borderWidth: 1, borderColor: t.border, alignItems: 'center', gap: 14,
          opacity: anim,
          transform: [
            { translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [36 * dir.current, 0] }) },
            { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) },
          ],
        }}>
          {s.icon === 'logo'
            ? <Image source={require('../../assets/icon.png')}
              style={{ width: 96, height: 96, borderRadius: 24 }} />
            : (
              <View style={{
                width: 84, height: 84, borderRadius: 42, backgroundColor: t.surface2,
                borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center',
              }}>
                <LineIcon name={s.icon} color={t.accent} size={42} />
              </View>
            )}
          <H t={t} size={28}>{s.title}</H>
          <Text style={{
            color: t.muted, fontSize: 15, lineHeight: 22, textAlign: 'center', fontFamily: t.font,
          }}>{s.body}</Text>
          <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 4 }}>
            {s.points.map((p, i) => (
              <Animated.View key={p} style={{
                flexDirection: 'row', alignItems: 'center', gap: 10,
                backgroundColor: t.surface2, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14,
                opacity: anim.interpolate({
                  inputRange: [0.25 + i * 0.18, 0.75 + i * 0.18, 1], outputRange: [0, 1, 1],
                }),
                transform: [{
                  translateY: anim.interpolate({
                    inputRange: [0.25 + i * 0.18, 1], outputRange: [12, 0],
                  }),
                }],
              }}>
                <Text style={{ color: t.accent, fontWeight: '800' }}>✓</Text>
                <Text style={{ color: t.text, fontWeight: '600', fontSize: 14, flex: 1 }}>{p}</Text>
              </Animated.View>
            ))}
          </View>
          {last && (
            <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 6 }}>
              <Text style={{ color: t.text, fontWeight: '800', fontSize: 16 }}>Set your why</Text>
              <Muted t={t} size={12}>Your reason shows on lock and urge screens, when distraction hits.</Muted>
              <TextInput
                style={[styles.input, {
                  backgroundColor: t.surface2, color: t.text, borderColor: t.border,
                  minHeight: 64, textAlignVertical: 'top',
                }]}
                value={why} onChangeText={setWhy} multiline maxLength={300}
                placeholder="I want to…" placeholderTextColor={t.muted} />
            </View>
          )}
        </Animated.View>

        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          {SCREENS.map((_, i) => (
            <Pressable key={i} onPress={() => goStep(i)} hitSlop={10}
              accessibilityLabel={`Intro screen ${i + 1}`}>
              <View style={{
                width: i === step ? 28 : 10, height: 10, borderRadius: 5,
                backgroundColor: i === step ? t.accent : t.border,
              }} />
            </Pressable>
          ))}
        </View>

        <View style={{ width: cardW, flexDirection: 'row', gap: 10 }}>
          {step > 0 && (
            <View style={{ flex: 1 }}><GhostBtn t={t} label="← Back" onPress={() => goStep(step - 1)} /></View>
          )}
          <View style={{ flex: 1 }}>
            <PrimaryBtn t={t} label={last ? 'Start using Aimzo' : 'Next →'}
              onPress={() => (last ? finish(true) : goStep(step + 1))} />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
