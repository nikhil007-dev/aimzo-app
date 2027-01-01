import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
const AnimatedPath = Animated.createAnimatedComponent(Path);
import { useStore } from '../store';
import { getTheme } from '../theme';
import { Card, Chip, GhostBtn, H, Muted, Ring, styles } from '../components';

// Animated "How to use" tutorial, matching the designed web version: a mock
// phone screen acts out each step (tap ripples, line charts draw, the timer ring
// drains) while the caption under it explains that step. Steps auto-advance
// every 2.1s and loop; dots jump to a step (and pause); Replay restarts.

type Theme = ReturnType<typeof getTheme>;

type GuideId =
  | 'home' | 'todo' | 'timer' | 'pomodoro' | 'notes' | 'lock' | 'schedule'
  | 'why' | 'score' | 'urge' | 'review' | 'weekly' | 'monthly' | 'week'
  | 'profile' | 'settings' | 'data' | 'levelup';

interface Guide {
  id: GuideId;
  title: string;
  summary: string;
}

const GUIDES: Guide[] = [
  { id: 'home', title: 'Home', summary: 'Score ring, next best move, tasks, last 7 days' },
  { id: 'todo', title: 'To-do', summary: 'Due dates, priorities, stars, steps, swipe to finish' },
  { id: 'timer', title: 'Timer', summary: 'Focus sessions that bank minutes and score' },
  { id: 'pomodoro', title: 'Pomodoro cycle', summary: 'Focus rounds with breaks, auto-switching' },
  { id: 'notes', title: 'Notes', summary: 'Pin, color, tag and checklist notes; saves itself' },
  { id: 'lock', title: 'Lock apps', summary: 'Lock distracting apps away for a set time' },
  { id: 'schedule', title: 'Scheduled blocks', summary: 'Recurring locks that start on their own' },
  { id: 'why', title: 'Why I started', summary: 'Your reason, on Profile and the lock screen' },
  { id: 'score', title: 'Daily score', summary: 'One number out of 100 for today' },
  { id: 'urge', title: 'Urge button', summary: '60 seconds between you and the scroll' },
  { id: 'review', title: 'Night review', summary: "Close the day, set tomorrow's task" },
  { id: 'weekly', title: 'Weekly goals', summary: "This week's goals with graphs" },
  { id: 'monthly', title: 'Monthly goals', summary: "This month's goals with graphs" },
  { id: 'week', title: 'Weekly graph', summary: 'Focus minutes against slips, day by day' },
  { id: 'profile', title: 'Profile', summary: 'Name, email, photo, local profiles' },
  { id: 'settings', title: 'Settings', summary: 'Theme, font, text size and defaults' },
  { id: 'data', title: 'Data', summary: 'Daily, weekly and monthly graphs + insights' },
  { id: 'levelup', title: 'Level Up', summary: 'Levels, XP, ranks and challenges' },
];

const STEPS: Record<GuideId, string[]> = {
  home: [
    'Home opens with your score ring, streak and daily target.',
    'Next best move picks the one action that matters right now — tap it.',
    "Today's tasks sit under it — tick them off, or tap play to focus on one.",
    'Quick actions, your last 7 days and goals are all one tap away.',
  ],
  todo: [
    'Type a task, pick Today or Tomorrow, tap Add. Details adds priority, list and repeat.',
    'Star what matters — tasks group themselves into Overdue, Today, Upcoming and Anytime.',
    'Tap a task to edit it and break it into steps. Tap Focus to take it into the Timer.',
    'Swipe right to finish (undo if it was a slip) — ticking feeds your daily score.',
  ],
  timer: [
    'Pick a length — 25 minutes is a good start.',
    'Tap Start, put the phone down, work on the one task.',
    'The ring drains as you focus. Pause if life interrupts.',
    'Finish and the alarm rings — minutes bank into your score, streak and XP.',
  ],
  pomodoro: [
    'On the Timer page, switch to Pomodoro cycle.',
    'Focus for one round — 25 minutes, phone down.',
    'The break starts on its own. Stand up, look away, no feeds.',
    'After 4 rounds you get a long break. Every round banks minutes.',
  ],
  notes: [
    'Free time and itchy fingers? Open Notes instead of an app.',
    "Tap New note — or the checklist button — and write what's on your mind.",
    'Pin what matters, add a color and tags. It saves itself as you type.',
    'Search, sort or filter by tag to find any note later. Swipe right to pin, left to delete.',
  ],
  lock: [
    'Add the apps that pull you — Instagram, YouTube, games.',
    'Pick how long: 30 minutes, an hour, three hours.',
    'Tap Lock. The screen counts down with your why on it.',
    'Breaking early means typing the real reason. It gets logged.',
  ],
  schedule: [
    'On Lock apps, tap New block under Scheduled blocks.',
    'Name it, pick the days, start and end time, and the apps.',
    "Aimzo shows what's coming next — Study block, 7:00 PM.",
    'When the time comes, opening Aimzo starts the lock by itself.',
  ],
  why: [
    'Open Profile from the menu, then tap Write it under Why I started.',
    'Write it in your own words — the real reason, not a poster.',
    'It stays on your Profile, ready whenever you need it.',
    'It also appears on the lock screen when you want to quit.',
  ],
  score: [
    'Your score is one number out of 100 for today.',
    'Focus minutes earn up to 40, sessions up to 20.',
    'Tasks ticked earn up to 30, staying clean up to 10.',
    'Slips cost points. Beat yesterday, not perfection.',
  ],
  urge: [
    'Feeling the pull to scroll? Tap Urge before the app.',
    'A 60-second countdown starts, with your why on screen.',
    'Breathe. Most urges die inside a minute.',
    'Then choose honestly: defeated, or name the app that won.',
  ],
  review: [
    'Before sleep, open Night review from Home.',
    'Write what got done and what distracted you.',
    "Set tomorrow's one main task.",
    'It waits for you on Home in the morning. Day closed.',
  ],
  weekly: [
    'From Home, tap Weekly goals.',
    "Add this week's goals in your own words.",
    'Tick them off as you finish them.',
    'Graphs below show focus, score and slips for the week.',
  ],
  monthly: [
    'From Home, tap Monthly goals.',
    "Add this month's bigger goals.",
    'Tick them off as the month moves.',
    'Graphs show the whole month, day by day.',
  ],
  week: [
    'The weekly graph puts your daily score against slips.',
    'Score line up: better days, more focus, tasks done.',
    'Slips down: fewer distractions, breaks and urges given in to.',
    'Score climbing and slips shrinking — that is the game.',
  ],
  profile: [
    'Open the ⋮ menu and tap Profile.',
    'Set your name, email and profile picture.',
    'Each person can create their own profile with email + PIN.',
    "Sign in with email and PIN — each profile's data stays separate.",
  ],
  settings: [
    'Open the ⋮ menu and tap Settings.',
    'Pick a theme: previous, light minimal, or dark.',
    'Choose a font and text size that feel right.',
    'Set daily target, timer/lock defaults and Pomodoro lengths, then Save.',
  ],
  data: [
    'Open the ⋮ menu and tap Data.',
    'Switch between Daily, Weekly and Monthly graphs.',
    'Read what went wrong and what is going well.',
    'Follow the improve tips — they come from your own logs.',
  ],
  levelup: [
    'Open the ⋮ menu and tap Level Up.',
    'Your level ring, rank, XP and stats — real work earns the XP.',
    'Tick today\'s tasks here and they tick in To-do and Home too — same data.',
    'Finish daily challenges, claim the bonus XP, spend stat points, rank up E to S.',
  ],
};

/* ------------------------------------------------------------------ */
/* Small animated primitives                                           */
/* ------------------------------------------------------------------ */

const txt = (
  t: Theme,
  size = 14,
  weight: TextStyle['fontWeight'] = '400',
  color?: string,
): TextStyle => ({
  color: color ?? t.text,
  fontSize: size,
  fontWeight: weight,
  fontFamily: t.font,
});

/** Row that slides up and fades in, staggered by `delay`. */
function FadeSlide({
  delay = 0,
  style,
  children,
}: {
  delay?: number;
  style?: ViewStyle;
  children: ReactNode;
}) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.timing(v, {
      toValue: 1,
      duration: 420,
      delay,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [v, delay]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: v,
          transform: [
            { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Looping tap ripple: an expanding, fading circle. Parent must be relative. */
function Tap({ t, style }: { t: Theme; style?: ViewStyle }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.timing(v, { toValue: 1, duration: 950, useNativeDriver: true }),
    );
    anim.start();
    return () => anim.stop();
  }, [v]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          width: 36,
          height: 36,
          borderRadius: 18,
          borderWidth: 3,
          borderColor: t.accent,
          zIndex: 10,
          opacity: v.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.95, 0.5, 0] }),
          transform: [
            { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1.5] }) },
          ],
        },
        style,
      ]}
    />
  );
}

/** Gentle looping pulse, for the button being tapped this step. */
function Pulse({
  active = true,
  children,
}: {
  active?: boolean;
  children: ReactNode;
}) {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!active) return;
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1.045, duration: 520, useNativeDriver: true }),
        Animated.timing(v, { toValue: 1, duration: 520, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [v, active]);
  return <Animated.View style={{ transform: [{ scale: v }] }}>{children}</Animated.View>;
}

/** One-shot spring pop, for checkmarks and avatars. */
function Pop({ children }: { children: ReactNode }) {
  const v = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const anim = Animated.spring(v, {
      toValue: 1,
      friction: 5,
      tension: 140,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [v]);
  return <Animated.View style={{ transform: [{ scale: v }] }}>{children}</Animated.View>;
}

/** Animate a plain number from `from` to `to` (ring pct, score count-up). */
function useAnimatedNumber(from: number, to: number, duration = 1100): number {
  const [value, setValue] = useState(from);
  useEffect(() => {
    const a = new Animated.Value(from);
    const id = a.addListener(({ value: next }) => setValue(next));
    const anim = Animated.timing(a, { toValue: to, duration, useNativeDriver: false });
    anim.start();
    return () => {
      anim.stop();
      a.removeListener(id);
    };
  }, [from, to, duration]);
  return value;
}

/** Ring whose fill animates from `from` to `pct` when the step mounts. */
function AnimatedRing({
  t,
  size = 148,
  from,
  pct,
  color,
  children,
}: {
  t: Theme;
  size?: number;
  from: number;
  pct: number;
  color?: string;
  children?: ReactNode;
}) {
  const animated = useAnimatedNumber(from, pct, 1300);
  return (
    <Ring size={size} pct={animated} color={color ?? t.accent} track={t.border}>
      {children}
    </Ring>
  );
}

/** Animated line chart demo (all Aimzo graphs are line charts). */
function Bars({
  values,
  color,
  height = 92,
  down = false,
}: {
  values: number[];
  color: string;
  height?: number;
  down?: boolean;
}) {
  const [w, setW] = useState(0);
  const v = useRef(new Animated.Value(0)).current;
  const key = values.join(',');
  useEffect(() => {
    v.setValue(0);
    const anim = Animated.timing(v, {
      toValue: 1, duration: 900, easing: Easing.bezier(0.22, 1, 0.36, 1),
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [v, key, w]);
  const pad = 8;
  const pts = values.map((value, i) => ({
    x: pad + (values.length <= 1 ? (w - pad * 2) / 2 : (i / (values.length - 1)) * (w - pad * 2)),
    y: down ? 6 + (value / 100) * (height - 14) : height - 6 - (value / 100) * (height - 14),
  }));
  let d = pts.length ? `M ${pts[0].x} ${pts[0].y}` : '';
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    d += ` C ${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6},`
      + ` ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6}, ${p2.x} ${p2.y}`;
  }
  const len = Math.max(1, w * 1.6);
  return (
    <View style={{ height }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && (
        <Svg width={w} height={height}>
          <AnimatedPath d={d} fill="none" stroke={color} strokeWidth={2.6}
            strokeLinecap="round" strokeLinejoin="round" strokeDasharray={len}
            strokeDashoffset={v.interpolate({ inputRange: [0, 1], outputRange: [len, 0] })} />
          {pts.map((p, i) => (
            <Circle key={i} cx={p.x} cy={p.y} r={i === pts.length - 1 ? 4.4 : 3}
              fill="#fff" stroke={color} strokeWidth={2} />
          ))}
        </Svg>
      )}
    </View>
  );
}

/** Progress track whose fill animates to `pct` percent. */
function FillBar({
  t,
  pct,
  color,
  height = 7,
}: {
  t: Theme;
  pct: number;
  color?: string;
  height?: number;
}) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.timing(v, {
      toValue: pct,
      duration: 900,
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [v, pct]);
  return (
    <View
      style={{
        height,
        borderRadius: height / 2,
        backgroundColor: t.border,
        overflow: 'hidden',
      }}
    >
      <Animated.View
        style={{
          height: '100%',
          borderRadius: height / 2,
          backgroundColor: color ?? t.accent,
          width: v.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }),
        }}
      />
    </View>
  );
}

/** Text that types itself out, like the web guide's typing effect. */
function Typed({ text, style }: { text: string; style?: StyleProp<TextStyle> }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    setCount(0);
    const timer = setInterval(() => {
      setCount((c) => {
        if (c >= text.length) {
          clearInterval(timer);
          return c;
        }
        return c + 1;
      });
    }, 34);
    return () => clearInterval(timer);
  }, [text]);
  return <Text style={style}>{text.slice(0, count) || ' '}</Text>;
}

/** A countdown that actually ticks down once a second. */
function Ticking({
  from,
  mode,
  style,
}: {
  from: number;
  mode: 'plain' | 'clock' | 'hclock';
  style?: StyleProp<TextStyle>;
}) {
  const [left, setLeft] = useState(from);
  useEffect(() => {
    setLeft(from);
    const timer = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [from]);
  const pad = (n: number) => String(n).padStart(2, '0');
  const label =
    mode === 'plain'
      ? String(left)
      : mode === 'clock'
        ? `${pad(Math.floor(left / 60))}:${pad(left % 60)}`
        : `${Math.floor(left / 3600)}:${pad(Math.floor((left % 3600) / 60))}:${pad(left % 60)}`;
  return <Text style={style}>{label}</Text>;
}

/** Slow breathing circle behind the urge countdown. */
function BreathingCircle({ t }: { t: Theme }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 1600, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 1600, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [v]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: 158,
        height: 158,
        borderRadius: 79,
        borderWidth: 2,
        borderColor: t.accent2,
        backgroundColor: t.surface2,
        opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.8] }),
        transform: [
          { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1.08] }) },
        ],
      }}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Mock phone building blocks                                          */
/* ------------------------------------------------------------------ */

function MockCard({
  t,
  children,
  style,
}: {
  t: Theme;
  children: ReactNode;
  style?: ViewStyle;
}) {
  return (
    <View
      style={[
        {
          backgroundColor: t.surface,
          borderWidth: 1,
          borderColor: t.border,
          borderRadius: 14,
          paddingHorizontal: 12,
          paddingVertical: 10,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

function MockBtn({
  t,
  label,
  pulse = false,
  color,
}: {
  t: Theme;
  label: string;
  pulse?: boolean;
  color?: string;
}) {
  return (
    <Pulse active={pulse}>
      <View
        style={{
          backgroundColor: color ?? t.accent,
          borderRadius: 13,
          paddingVertical: 12,
          paddingHorizontal: 12,
          alignItems: 'center',
        }}
      >
        <Text style={[txt(t, 14, '700', '#fff'), { textAlign: 'center' }]}>{label}</Text>
      </View>
    </Pulse>
  );
}

function Check({ t, done, round = false }: { t: Theme; done: boolean; round?: boolean }) {
  const box = (
    <View
      style={{
        width: 21,
        height: 21,
        borderRadius: round ? 11 : 6,
        borderWidth: done ? 0 : 1.5,
        borderColor: t.border,
        backgroundColor: done ? t.accent : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {done ? <Text style={txt(t, 12, '800', '#fff')}>✓</Text> : null}
    </View>
  );
  return done ? <Pop>{box}</Pop> : box;
}

function TaskRow({
  t,
  label,
  done = false,
  round = false,
  right,
}: {
  t: Theme;
  label: string;
  done?: boolean;
  round?: boolean;
  right?: ReactNode;
}) {
  return (
    <MockCard t={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
      <Check t={t} done={done} round={round} />
      <Text
        numberOfLines={1}
        style={[
          txt(t, 14, '500', done ? t.muted : t.text),
          { flex: 1, textDecorationLine: done ? 'line-through' : 'none' },
        ]}
      >
        {label}
      </Text>
      {right}
    </MockCard>
  );
}

function ChipRow({ children }: { children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>{children}</View>
  );
}

function SceneTitle({ t, children }: { t: Theme; children: string }) {
  return <Text style={txt(t, 18, '800')}>{children}</Text>;
}

function StruckApps({ t, apps, struck }: { t: Theme; apps: string[]; struck: boolean }) {
  return (
    <ChipRow>
      {apps.map((app) => (
        <View
          key={app}
          style={{
            borderWidth: 1,
            borderColor: struck ? t.danger : t.border,
            backgroundColor: t.surface,
            borderRadius: 999,
            paddingHorizontal: 11,
            paddingVertical: 6,
          }}
        >
          <Text
            style={[
              txt(t, 12, '700', struck ? t.danger : t.text),
              { textDecorationLine: struck ? 'line-through' : 'none' },
            ]}
          >
            {app}
          </Text>
        </View>
      ))}
    </ChipRow>
  );
}

function ToggleMock({ t }: { t: Theme }) {
  return (
    <View
      style={{
        width: 46,
        height: 27,
        borderRadius: 14,
        backgroundColor: t.accent,
        justifyContent: 'center',
        paddingHorizontal: 3,
        alignItems: 'flex-end',
      }}
    >
      <View
        style={{ width: 21, height: 21, borderRadius: 11, backgroundColor: '#fff' }}
      />
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Animated mock scenes, one per guide, changing with the step         */
/* ------------------------------------------------------------------ */

function Scene({ t, id, step }: { t: Theme; id: GuideId; step: number }) {
  const col: ViewStyle = { gap: 11 };

  switch (id) {
    case 'home':
      return (
        <View style={col}>
          <FadeSlide>
            <SceneTitle t={t}>One thing at a time.</SceneTitle>
          </FadeSlide>
          <FadeSlide delay={80} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <AnimatedRing
              t={t}
              size={92}
              from={0.3}
              pct={step >= 2 ? 0.72 : 0.45}
            >
              <Text style={txt(t, 26, '800')}>{step >= 2 ? 72 : 45}</Text>
            </AnimatedRing>
            <View style={{ gap: 2 }}>
              <Text style={txt(t, 13, '600', t.muted)}>score today</Text>
              <Text style={txt(t, 13, '700', t.gold)}>3-day streak</Text>
              <Text style={txt(t, 13, '600', t.muted)}>target 100 min</Text>
            </View>
            {step === 0 && <Tap t={t} style={{ left: 22, top: 22 }} />}
          </FadeSlide>
          <FadeSlide delay={160}>
            <MockCard
              t={t}
              style={step === 1 ? { borderColor: t.accent, borderWidth: 1.5 } : undefined}
            >
              <Text style={txt(t, 11, '800', t.accent)}>NEXT BEST MOVE</Text>
              <Text style={[txt(t, 15, '700'), { marginTop: 2 }]}>
                Focus 25 min on Study chapter 4
              </Text>
            </MockCard>
            {step === 1 && <Tap t={t} style={{ right: 26, top: -6 }} />}
          </FadeSlide>
          <FadeSlide delay={240}>
            <TaskRow t={t} label="Study chapter 4" done={step >= 2} />
            {step === 2 && <Tap t={t} style={{ left: 2, top: 0 }} />}
          </FadeSlide>
          <FadeSlide delay={320}>
            <MockBtn t={t} label="Start 25 min focus" pulse={step === 3} />
            {step === 3 && <Tap t={t} style={{ right: 30, top: -8 }} />}
          </FadeSlide>
        </View>
      );

    case 'todo':
      return (
        <View style={col}>
          <FadeSlide>
            <MockCard t={t}>
              {step === 0 ? (
                <Typed text="Finish maths homework" style={txt(t, 14, '500')} />
              ) : (
                <Text style={txt(t, 14, '500')}>Finish maths homework</Text>
              )}
            </MockCard>
            {step === 0 && <Tap t={t} style={{ right: 18, top: -6 }} />}
          </FadeSlide>
          {['Finish maths homework', 'Gym — legs', 'Call home'].map((task, i) => (
            <FadeSlide key={task} delay={100 + i * 90}>
              <TaskRow
                t={t}
                label={task}
                done={step === 3 && i === 0}
                right={
                  i === 0 && step === 1 ? (
                    <Chip t={t} label="★ Today" active />
                  ) : i === 0 ? (
                    <Chip t={t} label="Focus" active={step >= 2} />
                  ) : i === 1 && step >= 1 ? (
                    <Chip t={t} label="High" active={false} />
                  ) : undefined
                }
              />
              {step === 1 && i === 0 && <Tap t={t} style={{ right: 10, top: -4 }} />}
              {step === 3 && i === 0 && <Tap t={t} style={{ left: 2, top: 0 }} />}
            </FadeSlide>
          ))}
          {step === 2 && (
            <FadeSlide delay={120}>
              <MockBtn t={t} label="Timer · Finish maths homework" pulse />
              <Tap t={t} style={{ right: 26, top: -8 }} />
            </FadeSlide>
          )}
        </View>
      );

    case 'timer': {
      const pcts = [1, 0.9, 0.68, 1];
      const froms = [1, 1, 0.92, 0.05];
      return (
        <View style={[col, { alignItems: 'center' }]}>
          <FadeSlide>
            <ChipRow>
              {[25, 50, 90].map((m) => (
                <Chip key={m} t={t} label={`${m}m`} active={m === 25} />
              ))}
            </ChipRow>
            {step === 0 && <Tap t={t} style={{ left: 4, top: -8 }} />}
          </FadeSlide>
          <FadeSlide delay={80}>
            <AnimatedRing
              t={t}
              from={froms[step]}
              pct={pcts[step]}
              color={step === 3 ? t.success : t.accent}
            >
              <Text style={txt(t, 32, '800')}>
                {step === 3 ? '00:00' : step >= 2 ? '18:24' : '25:00'}
              </Text>
              <Text style={txt(t, 10, '700', t.muted)}>
                {step === 3 ? 'DONE' : step >= 1 ? 'FOCUSING' : 'READY'}
              </Text>
            </AnimatedRing>
          </FadeSlide>
          <FadeSlide delay={160} style={{ alignSelf: 'stretch' }}>
            <MockBtn
              t={t}
              label={step === 3 ? '+25 min banked ✓' : step >= 1 ? 'Pause' : 'Start'}
              pulse={step === 1}
              color={step === 3 ? t.success : undefined}
            />
            {step === 1 && <Tap t={t} style={{ right: 38, top: -8 }} />}
          </FadeSlide>
        </View>
      );
    }

    case 'pomodoro': {
      const phase = step === 2 ? 'BREAK' : step === 3 ? 'LONG BREAK' : 'FOCUS';
      const clock = step === 0 ? '25:00' : step === 1 ? '14:32' : step === 2 ? '04:18' : '19:45';
      const round = step === 3 ? 4 : 1;
      const pcts = [1, 0.55, 0.72, 0.82];
      const froms = [1, 0.95, 0.95, 0.95];
      return (
        <View style={[col, { alignItems: 'center' }]}>
          <FadeSlide>
            <View
              style={{
                flexDirection: 'row',
                backgroundColor: t.surface,
                borderWidth: 1,
                borderColor: t.border,
                borderRadius: 999,
                padding: 4,
                gap: 4,
              }}
            >
              <View style={{ paddingHorizontal: 13, paddingVertical: 6, borderRadius: 999 }}>
                <Text style={txt(t, 12, '700', t.muted)}>Single</Text>
              </View>
              <View
                style={{
                  paddingHorizontal: 13,
                  paddingVertical: 6,
                  borderRadius: 999,
                  backgroundColor: t.text,
                }}
              >
                <Text style={txt(t, 12, '700', t.bg)}>Pomodoro</Text>
              </View>
            </View>
            {step === 0 && <Tap t={t} style={{ right: 16, top: -10 }} />}
          </FadeSlide>
          <FadeSlide
            delay={80}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
          >
            {[1, 2, 3, 4].map((r) => (
              <View
                key={r}
                style={{
                  width: r === round && step < 3 ? 24 : 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor:
                    r < round || (step === 3 && r === 4) || r === round
                      ? t.accent
                      : t.border,
                }}
              />
            ))}
            <Text style={[txt(t, 12, '600', t.muted), { marginLeft: 4 }]}>
              Round {round} of 4
            </Text>
          </FadeSlide>
          <FadeSlide delay={140}>
            <AnimatedRing
              t={t}
              from={froms[step]}
              pct={pcts[step]}
              color={phase === 'FOCUS' ? t.accent : t.success}
            >
              <Text style={txt(t, 32, '800')}>{clock}</Text>
              <Text style={txt(t, 10, '700', phase === 'FOCUS' ? t.muted : t.success)}>
                {phase}
              </Text>
            </AnimatedRing>
          </FadeSlide>
          <FadeSlide delay={200} style={{ alignSelf: 'stretch' }}>
            <MockBtn
              t={t}
              label={
                step === 0
                  ? 'Start round 1'
                  : step === 1
                    ? 'Pause'
                    : step === 2
                      ? 'Break — no feeds'
                      : '+100 min banked ✓'
              }
              pulse={step === 1}
              color={step >= 2 ? t.success : undefined}
            />
            {step === 0 && <Tap t={t} style={{ right: 38, top: -8 }} />}
          </FadeSlide>
        </View>
      );
    }

    case 'notes':
      return (
        <View style={col}>
          <FadeSlide
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <SceneTitle t={t}>Notes</SceneTitle>
            <View>
              <Chip t={t} label="+ New note" active />
              {step === 0 && <Tap t={t} style={{ right: 2, top: -12 }} />}
            </View>
          </FadeSlide>
          {step >= 1 ? (
            <>
              <FadeSlide delay={80}>
                <Text style={txt(t, 16, '800')}>Ideas for the weekend</Text>
                {step === 1 ? (
                  <Typed
                    text="Ride to the lake, no phone…"
                    style={[txt(t, 14, '400', t.muted), { marginTop: 5 }]}
                  />
                ) : (
                  <Text style={[txt(t, 14, '400', t.muted), { marginTop: 5, lineHeight: 20 }]}>
                    Ride to the lake, no phone. Cook something new.
                  </Text>
                )}
              </FadeSlide>
              <FadeSlide delay={170}>
                {step >= 2 ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                    <Chip t={t} label="Pinned" active />
                    <Chip t={t} label="#ideas" active={false} />
                    <Text style={txt(t, 12, '700', t.success)}>Saved ✓</Text>
                  </View>
                ) : (
                  <Text style={txt(t, 12, '600', t.muted)}>Saving…</Text>
                )}
              </FadeSlide>
              {step === 3 && (
                <FadeSlide delay={120}>
                  <MockCard t={t}>
                    <Text style={txt(t, 14, '500', t.muted)}>Search: weekend</Text>
                  </MockCard>
                  <Tap t={t} style={{ left: 26, top: -6 }} />
                </FadeSlide>
              )}
            </>
          ) : (
            ['Ideas for the weekend', 'Book list'].map((note, i) => (
              <FadeSlide key={note} delay={100 + i * 90}>
                <MockCard t={t}>
                  <Text style={txt(t, 15, '700')}>{note}</Text>
                  <Text style={[txt(t, 12, '400', t.muted), { marginTop: 2 }]}>Yesterday</Text>
                </MockCard>
              </FadeSlide>
            ))
          )}
        </View>
      );

    case 'lock':
      return (
        <View style={col}>
          <FadeSlide>
            <StruckApps t={t} apps={['Instagram', 'YouTube', 'Games']} struck={step >= 2} />
            {step === 0 && <Tap t={t} style={{ left: 20, top: -10 }} />}
          </FadeSlide>
          <FadeSlide delay={100}>
            <ChipRow>
              {['30m', '1h', '3h'].map((m) => (
                <Chip key={m} t={t} label={m} active={m === '1h'} />
              ))}
            </ChipRow>
            {step === 1 && <Tap t={t} style={{ left: 54, top: -10 }} />}
          </FadeSlide>
          {step >= 2 ? (
            <FadeSlide delay={80} style={{ alignItems: 'center', paddingVertical: 8 }}>
              <Text style={txt(t, 11, '800', t.danger)}>LOCKED</Text>
              <Ticking from={3552} mode="clock" style={txt(t, 52, '800')} />
              <Text
                style={[txt(t, 16, '700'), { marginTop: 8, textAlign: 'center' }]}
              >
                “I want my evenings back.”
              </Text>
              {step === 3 && (
                <MockCard t={t} style={{ alignSelf: 'stretch', marginTop: 16 }}>
                  <Text style={txt(t, 12, '600', t.muted)}>Why are you breaking it?</Text>
                  <Typed
                    text="Just bored, honestly…"
                    style={[txt(t, 14, '500'), { marginTop: 4 }]}
                  />
                </MockCard>
              )}
            </FadeSlide>
          ) : (
            <FadeSlide delay={200}>
              <MockBtn t={t} label="Lock for 1h" pulse={step === 1} />
            </FadeSlide>
          )}
        </View>
      );

    case 'schedule':
      return (
        <View style={col}>
          <FadeSlide
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <SceneTitle t={t}>Scheduled blocks</SceneTitle>
            <View>
              <Chip t={t} label="+ New block" active />
              {step === 0 && <Tap t={t} style={{ right: 2, top: -12 }} />}
            </View>
          </FadeSlide>
          {step === 1 ? (
            <>
              <FadeSlide delay={60}>
                <MockCard t={t}>
                  <Text style={txt(t, 12, '600', t.muted)}>Name</Text>
                  <Typed text="Study" style={[txt(t, 16, '700'), { marginTop: 2 }]} />
                </MockCard>
              </FadeSlide>
              <FadeSlide delay={140}>
                <ChipRow>
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                    <Chip
                      key={d}
                      t={t}
                      label={d}
                      active={d !== 'Sat' && d !== 'Sun'}
                    />
                  ))}
                </ChipRow>
                <Tap t={t} style={{ left: 32, top: -10 }} />
              </FadeSlide>
              <FadeSlide delay={220} style={{ flexDirection: 'row', gap: 9 }}>
                <MockCard t={t} style={{ flex: 1 }}>
                  <Text style={txt(t, 12, '600', t.muted)}>Starts</Text>
                  <Text style={[txt(t, 16, '800'), { marginTop: 2 }]}>7:00 PM</Text>
                </MockCard>
                <MockCard t={t} style={{ flex: 1 }}>
                  <Text style={txt(t, 12, '600', t.muted)}>Ends</Text>
                  <Text style={[txt(t, 16, '800'), { marginTop: 2 }]}>10:00 PM</Text>
                </MockCard>
              </FadeSlide>
              <FadeSlide delay={300}>
                <MockBtn t={t} label="Create block" pulse />
              </FadeSlide>
            </>
          ) : step === 3 ? (
            <FadeSlide delay={60} style={{ alignItems: 'center', paddingVertical: 6 }}>
              <Text style={txt(t, 11, '800', t.danger)}>STUDY BLOCK · LOCKED</Text>
              <Ticking from={9669} mode="hclock" style={txt(t, 48, '800')} />
              <Text
                style={[
                  txt(t, 13, '500', t.muted),
                  { marginTop: 8, marginBottom: 10, textAlign: 'center' },
                ]}
              >
                until 10:00 PM, these apps don&apos;t exist:
              </Text>
              <StruckApps t={t} apps={['Instagram', 'YouTube']} struck />
              <Text style={[txt(t, 16, '700'), { marginTop: 16, textAlign: 'center' }]}>
                “I want my evenings back.”
              </Text>
            </FadeSlide>
          ) : (
            <>
              <FadeSlide delay={80}>
                <MockCard t={t}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={txt(t, 16, '800')}>Study</Text>
                      <Text style={[txt(t, 12, '600', t.muted), { marginTop: 2 }]}>
                        {step === 2 ? 'Starts today · 7:00 PM' : 'Mon–Fri · 7:00 – 10:00 PM'}
                      </Text>
                    </View>
                    <ToggleMock t={t} />
                  </View>
                  <Text style={[txt(t, 12, '400', t.muted), { marginTop: 6 }]}>
                    Instagram, YouTube · 3h
                  </Text>
                </MockCard>
              </FadeSlide>
              {step === 2 && (
                <FadeSlide delay={180}>
                  <MockCard t={t}>
                    <Text style={txt(t, 14, '600')}>Next: Study block starts 7:00 PM</Text>
                  </MockCard>
                  <Tap t={t} style={{ right: 26, top: -6 }} />
                </FadeSlide>
              )}
              {step === 0 && (
                <FadeSlide delay={180}>
                  <MockCard t={t}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: 10,
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={txt(t, 16, '800')}>Bedtime</Text>
                        <Text style={[txt(t, 12, '600', t.muted), { marginTop: 2 }]}>
                          Every day · 10:30 PM – 6:00 AM
                        </Text>
                      </View>
                      <ToggleMock t={t} />
                    </View>
                    <Text style={[txt(t, 12, '400', t.muted), { marginTop: 6 }]}>
                      Instagram, Games · 7h 30m
                    </Text>
                  </MockCard>
                </FadeSlide>
              )}
            </>
          )}
        </View>
      );

    case 'why':
      return (
        <View style={[col, { paddingTop: 10 }]}>
          {step === 0 && (
            <FadeSlide>
              <MockCard t={t}>
                <Text style={txt(t, 12, '800', t.accent)}>WHY I STARTED</Text>
                <Text style={[txt(t, 17, '700'), { marginTop: 4 }]}>Write it ›</Text>
              </MockCard>
              <Tap t={t} style={{ left: 34, top: 16 }} />
            </FadeSlide>
          )}
          {step === 1 && (
            <>
              <FadeSlide>
                <MockCard t={t} style={{ paddingVertical: 16 }}>
                  <Typed
                    text="I want my evenings back."
                    style={txt(t, 19, '800')}
                  />
                </MockCard>
              </FadeSlide>
              <FadeSlide delay={160}>
                <MockBtn t={t} label="Save my why" pulse />
              </FadeSlide>
            </>
          )}
          {step >= 2 && (
            <FadeSlide style={{ alignItems: 'center', paddingTop: 26 }}>
              {step === 3 && (
                <Text style={[txt(t, 11, '800', t.danger), { marginBottom: 10 }]}>
                  LOCKED · 42:10
                </Text>
              )}
              <Pop>
                <Text
                  style={[
                    txt(t, 24, '800'),
                    { textAlign: 'center', lineHeight: 32 },
                  ]}
                >
                  “I want my evenings back.”
                </Text>
              </Pop>
              <Text style={[txt(t, 12, '600', t.muted), { marginTop: 12 }]}>
                {step === 2 ? 'On your Profile' : 'On the lock screen, when it matters'}
              </Text>
            </FadeSlide>
          )}
        </View>
      );

    case 'score':
      return <ScoreScene t={t} step={step} />;

    case 'urge':
      return (
        <View style={[col, { alignItems: 'center' }]}>
          {step === 0 && (
            <FadeSlide style={{ alignItems: 'center', paddingTop: 34 }}>
              <Pulse>
                <View
                  style={{
                    borderWidth: 1.5,
                    borderColor: t.danger,
                    backgroundColor: t.surface,
                    borderRadius: 999,
                    paddingHorizontal: 22,
                    paddingVertical: 12,
                  }}
                >
                  <Text style={txt(t, 16, '800', t.danger)}>Urge?</Text>
                </View>
              </Pulse>
              <Tap t={t} style={{ right: -16, top: 22 }} />
              <Text style={[txt(t, 14, '500', t.muted), { marginTop: 18 }]}>
                Before you open the app…
              </Text>
            </FadeSlide>
          )}
          {(step === 1 || step === 2) && (
            <FadeSlide style={{ alignItems: 'center', alignSelf: 'stretch' }}>
              <View
                style={{
                  height: 190,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <BreathingCircle t={t} />
                <Ticking
                  from={step === 1 ? 60 : 23}
                  mode="plain"
                  style={txt(t, 60, '800')}
                />
                <Text style={txt(t, 12, '600', t.muted)}>seconds — breathe</Text>
              </View>
              <Text style={[txt(t, 16, '700'), { textAlign: 'center' }]}>
                “I want my evenings back.”
              </Text>
              <View style={{ alignSelf: 'stretch', marginTop: 16, paddingHorizontal: 18 }}>
                <FillBar t={t} pct={step === 1 ? 100 : 38} color={t.danger} />
              </View>
            </FadeSlide>
          )}
          {step === 3 && (
            <View style={[col, { alignSelf: 'stretch', paddingTop: 22 }]}>
              <FadeSlide>
                <MockBtn t={t} label="I defeated it ✓" pulse color={t.success} />
                <Tap t={t} style={{ right: 32, top: -8 }} />
              </FadeSlide>
              <FadeSlide delay={140}>
                <MockCard t={t} style={{ alignItems: 'center', paddingVertical: 13 }}>
                  <Text style={txt(t, 14, '600')}>It pulled me in</Text>
                </MockCard>
              </FadeSlide>
            </View>
          )}
        </View>
      );

    case 'review':
      return (
        <View style={col}>
          <FadeSlide>
            <SceneTitle t={t}>Night review</SceneTitle>
          </FadeSlide>
          <FadeSlide delay={80}>
            <MockCard t={t}>
              <Text style={txt(t, 12, '600', t.muted)}>
                What got done? What distracted you?
              </Text>
              {step >= 1 ? (
                <Typed
                  text="Studied 2h. Instagram at lunch."
                  style={[txt(t, 14, '500'), { marginTop: 5 }]}
                />
              ) : (
                <Text style={[txt(t, 14, '400', t.muted), { marginTop: 5 }]}>
                  Write honestly…
                </Text>
              )}
            </MockCard>
          </FadeSlide>
          <FadeSlide delay={160}>
            <MockCard t={t}>
              <Text style={txt(t, 12, '600', t.muted)}>Tomorrow&apos;s main task</Text>
              <Text
                style={[
                  txt(t, 14, '600', step >= 2 ? t.text : t.muted),
                  { marginTop: 5 },
                ]}
              >
                {step >= 2 ? 'Finish chapter 5' : 'One thing…'}
              </Text>
            </MockCard>
          </FadeSlide>
          <FadeSlide delay={240}>
            <MockBtn
              t={t}
              label={step === 3 ? 'Day closed ✓' : 'Close the day'}
              pulse={step === 3}
              color={step === 3 ? t.success : undefined}
            />
            {step === 0 && <Tap t={t} style={{ right: 32, top: -8 }} />}
          </FadeSlide>
        </View>
      );

    case 'weekly':
    case 'monthly': {
      const weekly = id === 'weekly';
      const goals = weekly
        ? ['Study 5 days', 'Gym 3 times']
        : ['Finish the course', 'Save ₹5,000'];
      return (
        <View style={col}>
          <FadeSlide>
            <SceneTitle t={t}>{weekly ? 'Weekly goals' : 'Monthly goals'}</SceneTitle>
          </FadeSlide>
          {goals.map((goal, i) => (
            <FadeSlide key={goal} delay={80 + i * 90}>
              <TaskRow t={t} label={goal} done={step >= 2 && i === 0} />
              {step === 2 && i === 0 && <Tap t={t} style={{ left: 2, top: 0 }} />}
            </FadeSlide>
          ))}
          {step === 1 && (
            <FadeSlide delay={100}>
              <MockCard t={t}>
                <Typed
                  text={weekly ? 'Read 20 pages a day' : 'Build the portfolio'}
                  style={txt(t, 14, '500')}
                />
              </MockCard>
              <Tap t={t} style={{ right: 18, top: -6 }} />
            </FadeSlide>
          )}
          {step === 3 && (
            <FadeSlide delay={80}>
              <Bars
                values={
                  weekly
                    ? [30, 55, 40, 70, 62, 85, 95]
                    : [20, 35, 30, 50, 45, 65, 60, 80, 75, 95]
                }
                color={t.accent}
              />
              <Text
                style={[txt(t, 12, '600', t.muted), { marginTop: 6, textAlign: 'center' }]}
              >
                daily score
              </Text>
            </FadeSlide>
          )}
          {step === 0 && (
            <FadeSlide delay={220}>
              <MockBtn
                t={t}
                label={weekly ? "This week's goals" : "This month's goals"}
                pulse
              />
              <Tap t={t} style={{ right: 32, top: -8 }} />
            </FadeSlide>
          )}
        </View>
      );
    }

    case 'week':
      return (
        <View style={col}>
          <FadeSlide>
            <SceneTitle t={t}>Weekly graph</SceneTitle>
          </FadeSlide>
          <FadeSlide delay={80}>
            <Text style={[txt(t, 12, '800'), { marginBottom: 6 }]}>Daily score</Text>
            <Bars values={[35, 50, 42, 68, 60, 82, 95]} color={t.accent} />
            {step === 1 && <Tap t={t} style={{ right: 14, top: 6 }} />}
          </FadeSlide>
          <FadeSlide delay={200}>
            <Text style={[txt(t, 12, '800', t.danger), { marginBottom: 6 }]}>Slips</Text>
            <Bars
              values={[70, 55, 62, 40, 45, 25, 15]}
              color={t.danger}
              height={56}
              down
            />
            {step === 2 && <Tap t={t} style={{ left: 14, top: 10 }} />}
          </FadeSlide>
          <FadeSlide delay={320}>
            <Text
              style={[txt(t, 12, '600', t.muted), { textAlign: 'center' }]}
            >
              {step >= 3 ? 'Score up, slips down — winning.' : 'Mon → Sun'}
            </Text>
          </FadeSlide>
        </View>
      );

    case 'profile':
      return (
        <View style={col}>
          <FadeSlide style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
            <Pop>
              <View
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 28,
                  backgroundColor: t.accent,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={txt(t, 22, '800', '#fff')}>N</Text>
              </View>
            </Pop>
            <View>
              <Text style={txt(t, 17, '800')}>Nikhil</Text>
              <Text style={[txt(t, 12, '400', t.muted), { marginTop: 2 }]}>
                nikhil@example.com
              </Text>
            </View>
            {step === 1 && <Tap t={t} style={{ left: 8, top: -6 }} />}
          </FadeSlide>
          {step === 0 && (
            <FadeSlide delay={120}>
              <MockCard t={t}>
                <Text style={txt(t, 15, '700')}>⋮ Menu → Profile</Text>
                <Text style={[txt(t, 12, '400', t.muted), { marginTop: 2 }]}>
                  Top corner of every page
                </Text>
              </MockCard>
              <Tap t={t} style={{ right: 16, top: -6 }} />
            </FadeSlide>
          )}
          {step === 1 && (
            <FadeSlide delay={140}>
              <MockCard t={t}>
                <Text style={txt(t, 12, '600', t.muted)}>Name</Text>
                <Typed text="Nikhil" style={[txt(t, 15, '700'), { marginTop: 3 }]} />
              </MockCard>
            </FadeSlide>
          )}
          {step >= 2 && (
            <>
              {[
                { initial: 'N', name: 'Nikhil', email: 'nikhil@example.com' },
                { initial: 'A', name: 'Asha', email: 'asha@example.com' },
              ].map((person, i) => (
                <FadeSlide key={person.email} delay={80 + i * 90}>
                  <MockCard
                    t={t}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}
                  >
                    <View
                      style={{
                        width: 37,
                        height: 37,
                        borderRadius: 19,
                        backgroundColor: t.surface2,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text style={txt(t, 15, '800', t.accent)}>{person.initial}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={txt(t, 14, '700')}>{person.name}</Text>
                      <Text style={txt(t, 11, '400', t.muted)}>{person.email}</Text>
                    </View>
                    <Chip
                      t={t}
                      label={i === 0 && step === 3 ? 'Active' : 'Switch'}
                      active={i === 0 && step === 3}
                    />
                  </MockCard>
                  {step === 3 && i === 1 && <Tap t={t} style={{ right: 16, top: -4 }} />}
                </FadeSlide>
              ))}
              {step === 2 && (
                <FadeSlide delay={260}>
                  <MockBtn t={t} label="+ Create profile" pulse />
                  <Tap t={t} style={{ right: 32, top: -8 }} />
                </FadeSlide>
              )}
            </>
          )}
        </View>
      );

    case 'settings':
      return (
        <View style={col}>
          <FadeSlide>
            <SceneTitle t={t}>Settings</SceneTitle>
          </FadeSlide>
          <FadeSlide delay={60}>
            <Text style={[txt(t, 12, '700'), { marginBottom: 7 }]}>Theme</Text>
            <ChipRow>
              {['Previous', 'Light', 'Dark'].map((name) => (
                <Chip
                  key={name}
                  t={t}
                  label={name}
                  active={step >= 1 ? name === 'Dark' : name === 'Previous'}
                />
              ))}
            </ChipRow>
            {step === 1 && <Tap t={t} style={{ right: 26, top: 14 }} />}
          </FadeSlide>
          <FadeSlide delay={140}>
            <Text style={[txt(t, 12, '700'), { marginBottom: 7 }]}>Font</Text>
            <ChipRow>
              {['Default', 'Serif', 'Rounded', 'Mono'].map((name) => (
                <Chip
                  key={name}
                  t={t}
                  label={name}
                  active={step >= 2 && name === 'Rounded'}
                />
              ))}
            </ChipRow>
            {step === 2 && <Tap t={t} style={{ left: 132, top: 14 }} />}
          </FadeSlide>
          <FadeSlide delay={220}>
            <Text style={[txt(t, 12, '700'), { marginBottom: 7 }]}>Text size</Text>
            <ChipRow>
              {['Small', 'Medium', 'Large'].map((name) => (
                <Chip key={name} t={t} label={name} active={name === 'Medium'} />
              ))}
            </ChipRow>
          </FadeSlide>
          <FadeSlide delay={300}>
            <MockBtn
              t={t}
              label={step === 3 ? 'Saved ✓' : 'Save settings'}
              pulse={step === 3}
              color={step === 3 ? t.success : undefined}
            />
            {step === 0 && <Tap t={t} style={{ right: 32, top: -8 }} />}
          </FadeSlide>
        </View>
      );

    case 'data':
      return (
        <View style={col}>
          <FadeSlide>
            <SceneTitle t={t}>Data</SceneTitle>
          </FadeSlide>
          <FadeSlide delay={60}>
            <ChipRow>
              {['Daily', 'Weekly', 'Monthly'].map((name, i) => (
                <Chip
                  key={name}
                  t={t}
                  label={name}
                  active={step === 1 ? i === 1 : i === 0}
                />
              ))}
            </ChipRow>
            {step === 1 && <Tap t={t} style={{ left: 82, top: -10 }} />}
          </FadeSlide>
          <FadeSlide delay={140}>
            <Bars
              values={
                step === 1
                  ? [40, 65, 50, 80, 70, 90, 100]
                  : [30, 45, 60, 52, 78, 88, 95]
              }
              color={t.accent}
            />
            <Text
              style={[txt(t, 12, '600', t.muted), { marginTop: 6, textAlign: 'center' }]}
            >
              daily score
            </Text>
          </FadeSlide>
          {step >= 2 && (
            <FadeSlide delay={200}>
              <MockCard t={t}>
                <Text style={txt(t, 14, '800')}>
                  {step === 2 ? 'What went wrong' : 'How to improve'}
                </Text>
                <Text
                  style={[
                    txt(t, 12, '400', t.muted),
                    { marginTop: 4, lineHeight: 17 },
                  ]}
                >
                  {step === 2
                    ? 'Most slips happen around 10 PM, mostly Instagram.'
                    : 'Lock Instagram from 9:30 PM. One 25-min session before dinner.'}
                </Text>
              </MockCard>
            </FadeSlide>
          )}
          {step === 0 && (
            <FadeSlide delay={220}>
              <MockCard t={t}>
                <Text style={txt(t, 15, '700')}>⋮ Menu → Data</Text>
              </MockCard>
              <Tap t={t} style={{ right: 16, top: -6 }} />
            </FadeSlide>
          )}
        </View>
      );

    case 'levelup':
      return (
        <View style={col}>
          <FadeSlide
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <SceneTitle t={t}>Level Up</SceneTitle>
            <Chip t={t} label="Rank E" active />
          </FadeSlide>
          <FadeSlide delay={80}>
            <MockCard t={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
              <AnimatedRing
                t={t}
                size={72}
                from={step >= 3 ? 0.72 : 0.25}
                pct={step >= 3 ? 0.24 : step >= 2 ? 0.77 : 0.62}
                color={t.gold}
              >
                <Text style={txt(t, 24, '800')}>{step >= 3 ? 6 : 5}</Text>
              </AnimatedRing>
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={txt(t, 16, '800')}>Level {step >= 3 ? 6 : 5}</Text>
                <FillBar t={t} pct={step >= 3 ? 24 : step >= 2 ? 77 : 62} color={t.gold} />
                <Text style={txt(t, 11, '600', t.muted)}>
                  {step >= 3
                    ? '+3 stat points to spend'
                    : 'Building momentum · XP to next level'}
                </Text>
              </View>
            </MockCard>
            {step === 3 && <Tap t={t} style={{ left: 16, top: 8 }} />}
          </FadeSlide>
          <FadeSlide delay={160}>
            <TaskRow
              t={t}
              label="Study chapter 4"
              done={step >= 2}
              round
              right={<Text style={txt(t, 13, '800', t.gold)}>+20 XP</Text>}
            />
            {step === 2 && <Tap t={t} style={{ left: 2, top: 0 }} />}
          </FadeSlide>
          {step === 0 && (
            <FadeSlide delay={220}>
              <MockCard t={t}>
                <Text style={txt(t, 15, '700')}>⋮ Menu → Level Up</Text>
              </MockCard>
              <Tap t={t} style={{ right: 16, top: -6 }} />
            </FadeSlide>
          )}
          {step === 1 && (
            <FadeSlide delay={220} style={{ flexDirection: 'row', gap: 8 }}>
              {['Action 14', 'Focus 18', 'Mind 12'].map((stat) => (
                <MockCard key={stat} t={t} style={{ flex: 1, alignItems: 'center' }}>
                  <Text style={txt(t, 12, '800')}>{stat}</Text>
                </MockCard>
              ))}
            </FadeSlide>
          )}
          {step === 3 && (
            <FadeSlide delay={220}>
              <MockBtn t={t} label="Claim bonus XP" pulse color={t.gold} />
            </FadeSlide>
          )}
        </View>
      );
  }
}

function ScoreScene({ t, step }: { t: Theme; step: number }) {
  const target = step === 0 ? 45 : step === 1 ? 63 : step === 2 ? 85 : 72;
  const shown = useAnimatedNumber(Math.max(0, target - 28), target, 900);
  const rows: { label: string; value: string; pct: number; danger?: boolean }[] = [
    { label: 'Focus minutes', value: '32 / 40', pct: 80 },
    { label: 'Sessions', value: '15 / 20', pct: 75 },
    { label: 'Tasks ticked', value: '30 / 30', pct: 100 },
    {
      label: 'Staying clean',
      value: step === 3 ? '4 / 10' : '10 / 10',
      pct: step === 3 ? 40 : 100,
      danger: step === 3,
    },
  ];
  return (
    <View style={{ gap: 11 }}>
      <FadeSlide style={{ alignItems: 'center' }}>
        <Text style={txt(t, 62, '800')}>{Math.round(shown)}</Text>
        <Text style={txt(t, 12, '600', t.muted)}>score today / 100</Text>
        {step === 0 && <Tap t={t} style={{ right: 52, top: 10 }} />}
      </FadeSlide>
      {rows.map((row, i) => (
        <FadeSlide key={row.label} delay={i * 90}>
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              marginBottom: 5,
            }}
          >
            <Text style={txt(t, 12, '700')}>{row.label}</Text>
            <Text style={txt(t, 12, '600', t.muted)}>{row.value}</Text>
          </View>
          <FillBar
            t={t}
            pct={row.pct}
            color={row.danger ? t.danger : t.accent}
            height={6}
          />
        </FadeSlide>
      ))}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Screen: guide list, then the animated demo for the tapped guide     */
/* ------------------------------------------------------------------ */

const STEP_MS = 2100;

export function HowToScreen({ go }: { go?: (page: string) => void }) {
  const { data } = useStore();
  const t = getTheme(data.settings);
  const [guide, setGuide] = useState<Guide | null>(null);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [replayNonce, setReplayNonce] = useState(0);
  const scrollRef = useRef<ScrollView>(null);

  const steps = guide ? STEPS[guide.id] : [];

  useEffect(() => {
    if (!guide || !playing) return;
    const timer = setInterval(
      () => setStep((s) => (s + 1) % STEPS[guide.id].length),
      STEP_MS,
    );
    return () => clearInterval(timer);
  }, [guide, playing]);

  const scrollTop = () => scrollRef.current?.scrollTo({ y: 0, animated: false });

  const openGuide = (next: Guide) => {
    setGuide(next);
    setStep(0);
    setPlaying(true);
    setReplayNonce((n) => n + 1);
    scrollTop();
  };

  const jumpToStep = (index: number) => {
    setStep(index);
    setPlaying(false);
  };

  const replay = () => {
    setStep(0);
    setPlaying(true);
    setReplayNonce((n) => n + 1);
  };

  return (
    <ScrollView
      ref={scrollRef}
      style={{ flex: 1, backgroundColor: t.bg }}
      contentContainerStyle={styles.screen}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {!guide ? (
        <>
          <View style={{ gap: 6 }}>
            <H t={t} size={26}>
              How to use Aimzo
            </H>
            <Muted t={t} size={14}>
              Tap a feature to watch it act itself out, step by step.
            </Muted>
          </View>
          {!!go && (
            <Pressable onPress={() => go('intro')} accessibilityRole="button"
              accessibilityLabel="Replay the Aimzo intro">
              <Card t={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderColor: t.accent }}>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={txt(t, 16, '800')}>Replay intro</Text>
                  <Muted t={t} size={13}>What Aimzo does, feature by feature, in 5 screens.</Muted>
                </View>
                <Text style={txt(t, 20, '700', t.accent)}>›</Text>
              </Card>
            </Pressable>
          )}
          {GUIDES.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => openGuide(item)}
              accessibilityRole="button"
              accessibilityLabel={`How to use ${item.title}: ${item.summary}`}
            >
              <Card t={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={txt(t, 16, '800')}>{item.title}</Text>
                  <Muted t={t} size={13}>
                    {item.summary}
                  </Muted>
                </View>
                <Text style={txt(t, 20, '700', t.accent)}>›</Text>
              </Card>
            </Pressable>
          ))}
        </>
      ) : (
        <>
          <GhostBtn
            t={t}
            label="← All guides"
            onPress={() => {
              setGuide(null);
              scrollTop();
            }}
          />
          <View style={{ gap: 4, alignItems: 'center' }}>
            <H t={t} size={24}>
              {guide.title}
            </H>
            <Muted t={t} size={13}>
              {guide.summary}
            </Muted>
          </View>

          {/* Mock phone */}
          <View
            style={[
              local.phone,
              { backgroundColor: t.bg, borderColor: t.border },
            ]}
            accessibilityLabel={`Animated demo: how to use ${guide.title}. Step ${step + 1} of ${steps.length}: ${steps[step]}`}
          >
            <View style={[local.notch, { backgroundColor: t.border }]} />
            <View style={local.scene}>
              <Scene
                key={`${guide.id}-${step}-${replayNonce}`}
                t={t}
                id={guide.id}
                step={step}
              />
            </View>
          </View>

          <Text
            style={[
              txt(t, 15, '500'),
              { textAlign: 'center', lineHeight: 21, minHeight: 44 },
            ]}
          >
            <Text style={txt(t, 15, '800', t.accent)}>
              {step + 1}/{steps.length}{'  '}
            </Text>
            {steps[step]}
          </Text>

          <View style={local.controls}>
            {steps.map((caption, i) => (
              <Pressable
                key={caption}
                onPress={() => jumpToStep(i)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={`Guide step ${i + 1}: ${caption}`}
                accessibilityState={{ selected: i === step }}
                style={{
                  width: i === step ? 28 : 10,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: i === step ? t.accent : t.border,
                }}
              />
            ))}
            <View style={{ width: 6 }} />
            <Chip t={t} label={playing ? 'Pause' : 'Play'} active={false} onPress={() => setPlaying((p) => !p)} />
            <Chip t={t} label="↻ Replay" active={false} onPress={replay} />
          </View>

          <View style={{ gap: 9, paddingHorizontal: 4 }}>
            {steps.map((caption, i) => (
              <Pressable
                key={caption}
                onPress={() => jumpToStep(i)}
                accessibilityRole="button"
                accessibilityLabel={`Guide step ${i + 1}: ${caption}`}
                style={{ flexDirection: 'row', gap: 10 }}
              >
                <Text style={txt(t, 14, '800', t.accent)}>{i + 1}.</Text>
                <Text
                  style={[
                    txt(
                      t,
                      14,
                      i === step ? '700' : '400',
                      i === step ? t.text : t.muted,
                    ),
                    { flex: 1, lineHeight: 20 },
                  ]}
                >
                  {caption}
                </Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const local = StyleSheet.create({
  phone: {
    width: '100%',
    maxWidth: 320,
    alignSelf: 'center',
    borderWidth: 1,
    borderRadius: 28,
    padding: 16,
  },
  notch: {
    alignSelf: 'center',
    width: 64,
    height: 6,
    borderRadius: 3,
    marginBottom: 16,
  },
  scene: {
    minHeight: 308,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
});
