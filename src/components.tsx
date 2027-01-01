import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { Theme } from './theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Entrance animation matching the web design (fade + rise, ease-out). */
export function FadeIn({ children, delay = 0, style }: any) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.timing(v, {
      toValue: 1, delay, duration: 750,
      easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true,
    });
    a.start();
    return () => a.stop();
  }, []);
  return (
    <Animated.View style={[style, {
      opacity: v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1] }),
      transform: [
        { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) },
        { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.985, 1] }) },
      ],
    }]}>{children}</Animated.View>
  );
}

/** Gentle looping pulse (flame, urge bolt, breathing circle). */
export function Pulse({ children, style, min = 1, max = 1.12, duration = 1600 }: any) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: duration / 2, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: duration / 2, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
    ]));
    a.start();
    return () => a.stop();
  }, []);
  return (
    <Animated.View style={[style, {
      transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [min, max] }) }],
    }]}>{children}</Animated.View>
  );
}

/** Spring pop on mount / when `trigger` changes (checkmarks, badges). */
export function Pop({ children, trigger, style }: any) {
  const v = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    v.setValue(0.5);
    const a = Animated.spring(v, { toValue: 1, stiffness: 260, damping: 13, mass: 0.7, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [trigger]);
  return <Animated.View style={[style, { transform: [{ scale: v }] }]}>{children}</Animated.View>;
}


/**
 * Task completion animation: the circle fills with a spring, the check
 * pops in, a few sparkles burst out and "+XP" floats up, then the real
 * toggle commits (~650ms). Un-completing is instant, no celebration.
 */
export function TaskCheck({ t, done, xp, size = 26, onStart, onToggle }: any) {
  const [playing, setPlaying] = React.useState(false);
  const fill = useRef(new Animated.Value(done ? 1 : 0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (!playing) fill.setValue(done ? 1 : 0); }, [done, playing]);
  const press = () => {
    if (playing) return;
    if (done) { onToggle(); return; }
    setPlaying(true);
    onStart && onStart();
    burst.setValue(0);
    Animated.parallel([
      Animated.spring(fill, { toValue: 1, stiffness: 320, damping: 15, mass: 0.7, useNativeDriver: true }),
      Animated.timing(burst, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start(() => { setPlaying(false); onToggle(); });
  };
  const filled = done || playing;
  return (
    <Pressable onPress={press} hitSlop={8} style={{ width: size, height: size }}>
      <Animated.View style={{
        width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: t.accent,
        alignItems: 'center', justifyContent: 'center',
        transform: [{ scale: fill.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1.18, 1] }) }],
      }}>
        <Animated.View style={{
          position: 'absolute', width: size - 4, height: size - 4, borderRadius: (size - 4) / 2,
          backgroundColor: t.accent, opacity: fill,
          transform: [{ scale: fill.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }],
        }} />
        {filled && (
          <Animated.Text style={{
            color: '#fff', fontWeight: '800', fontSize: size * 0.55, opacity: fill,
            transform: [{ scale: fill.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.2, 1.25, 1] }) }],
          }}>✓</Animated.Text>
        )}
      </Animated.View>
      {playing && (
        <>
          {[0, 60, 120, 180, 240, 300].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <Animated.View key={deg} pointerEvents="none" style={{
                position: 'absolute', left: size / 2 - 2, top: size / 2 - 2,
                width: 4, height: 4, borderRadius: 2, backgroundColor: t.accent,
                opacity: burst.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 0] }),
                transform: [
                  { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(rad) * (size * 0.85)] }) },
                  { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(rad) * (size * 0.85)] }) },
                  { scale: burst.interpolate({ inputRange: [0, 1], outputRange: [1, 0.4] }) },
                ],
              }} />
            );
          })}
          {!!xp && (
            <Animated.Text style={{
              pointerEvents: 'none', position: 'absolute', left: size / 2 - 18, top: -6, width: 36, textAlign: 'center',
              color: t.accent, fontWeight: '800', fontSize: 12,
              opacity: burst.interpolate({ inputRange: [0, 0.2, 0.75, 1], outputRange: [0, 1, 1, 0] }),
              transform: [{ translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, -22] }) }],
            }}>+{xp} XP</Animated.Text>
          )}
        </>
      )}
    </Pressable>
  );
}

/** Title text with an animated strikethrough sweep while completing. */
export function StrikeText({ t, active, done, style, children }: any) {
  const v = useRef(new Animated.Value(done ? 1 : 0)).current;
  useEffect(() => {
    const a = Animated.timing(v, {
      toValue: active || done ? 1 : 0, duration: 380,
      easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: false,
    });
    a.start();
    return () => a.stop();
  }, [active, done]);
  return (
    <View style={{ alignSelf: 'flex-start', maxWidth: '100%' }}>
      <Text style={[{ color: active || done ? t.muted : t.text }, style]}>{children}</Text>
      <Animated.View pointerEvents="none" style={{
        position: 'absolute', left: 0, top: '55%', height: 2, borderRadius: 1,
        backgroundColor: t.accent,
        width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
        opacity: v.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 1, 1] }),
      }} />
    </View>
  );
}

/** Animated number count-up (score ring, level, XP). */
export function CountUp({ value, style }: { value: number; style?: any }) {
  const v = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = React.useState(0);
  useEffect(() => {
    const id = v.addListener(({ value: x }) => setShown(Math.round(x)));
    const a = Animated.timing(v, {
      toValue: value, duration: 900, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: false,
    });
    a.start();
    return () => { a.stop(); v.removeListener(id); };
  }, [value]);
  return <Text style={style}>{shown}</Text>;
}

/** Horizontal fill bar that springs to pct (stat bars, XP bar). */
export function FillBar({ pct, color, track, height = 8, delay = 0 }: any) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.spring(v, {
      toValue: Math.max(0, Math.min(1, pct)), delay, stiffness: 120, damping: 18, useNativeDriver: false,
    });
    a.start();
    return () => a.stop();
  }, [pct]);
  return (
    <View style={{ flex: 1, height, backgroundColor: track, borderRadius: height / 2, overflow: 'hidden' }}>
      <Animated.View style={{
        height, borderRadius: height / 2, backgroundColor: color,
        width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
      }} />
    </View>
  );
}

/** Progress ring that animates to its value (web lyf-*-ring). */
export function Ring({ size = 120, pct, color, track, children }: {
  size?: number; pct: number; color: string; track: string; children?: React.ReactNode;
}) {
  const r = (size - 14) / 2, c = 2 * Math.PI * r;
  const target = Math.max(0, Math.min(1, pct));
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.timing(v, {
      toValue: target, duration: 700,
      easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: false,
    });
    a.start();
    return () => a.stop();
  }, [target]);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={10} fill="none" />
        <AnimatedCircle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={10} fill="none"
          strokeDasharray={c}
          strokeDashoffset={v.interpolate({ inputRange: [0, 1], outputRange: [c, 0] })}
          strokeLinecap="round" />
      </Svg>
      {children}
    </View>
  );
}

export const Card = ({ t, children, style, delay = 0 }: any) => (
  <FadeIn delay={delay}>
    <View style={[{ backgroundColor: t.surface, borderRadius: 20, padding: 18, borderWidth: 1, borderColor: t.border }, style]}>{children}</View>
  </FadeIn>
);
export const Chip = ({ t, label, active, onPress }: any) => (
  <Pressable onPress={onPress} style={({ pressed }) => ({
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999,
    backgroundColor: active ? t.accent : t.surface2, borderWidth: 1, borderColor: active ? t.accent : t.border,
    transform: [{ scale: pressed ? 0.96 : 1 }], opacity: pressed ? 0.85 : 1,
  })}>
    <Text style={{ color: active ? (t.dark ? '#111113' : '#fff') : t.text, fontSize: 13, fontWeight: '600' }}>{label}</Text>
  </Pressable>
);
export const PrimaryBtn = ({ t, label, onPress, disabled }: any) => (
  <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => ({
    backgroundColor: t.accent, borderRadius: 999, paddingVertical: 15, alignItems: 'center',
    opacity: disabled ? 0.5 : pressed ? 0.85 : 1, transform: [{ scale: pressed && !disabled ? 0.985 : 1 }],
  })}>
    <Text style={{ color: t.dark ? '#111113' : '#fff', fontWeight: '700', fontSize: 16 }}>{label}</Text>
  </Pressable>
);
export const GhostBtn = ({ t, label, onPress }: any) => (
  <Pressable onPress={onPress} style={({ pressed }) => ({
    backgroundColor: t.surface2, borderRadius: 999, paddingVertical: 13, alignItems: 'center',
    borderWidth: 1, borderColor: t.border, opacity: pressed ? 0.8 : 1,
    transform: [{ scale: pressed ? 0.985 : 1 }],
  })}>
    <Text style={{ color: t.text, fontWeight: '600' }}>{label}</Text>
  </Pressable>
);
export const H = ({ t, children, size = 20 }: any) => (
  <Text style={{ color: t.text, fontSize: size * (t.textScale || 1), fontWeight: '800', fontFamily: t.font }}>{children}</Text>
);
export const Muted = ({ t, children, size = 13 }: any) => (
  <Text style={{ color: t.muted, fontSize: size * (t.textScale || 1), fontFamily: t.font, lineHeight: size * (t.textScale || 1) * 1.45 }}>{children}</Text>
);

const AnimatedPath = Animated.createAnimatedComponent(Path);

/**
 * Line chart (all graphs in Aimzo are line charts): smooth curve with a
 * soft area fill, animated draw-in, dots on every point and the latest
 * value called out. Width is measured so it fills its card exactly.
 */
export function Graph({ t, values, labels, color, height = 110 }: {
  t: Theme; values: number[]; labels: string[]; color?: string; height?: number; type?: string;
}) {
  const [w, setW] = React.useState(0);
  const stroke = color || t.accent;
  const max = Math.max(1, ...values);
  const padX = 10, padTop = 16, padBot = 8;
  const iw = Math.max(1, w - padX * 2), ih = height - padTop - padBot;
  const pts = values.map((v, i) => ({
    x: padX + (values.length <= 1 ? iw / 2 : (i / (values.length - 1)) * iw),
    y: padTop + ih - (v / max) * ih, v,
  }));
  // Catmull-Rom -> cubic bezier for a fluid curve through every point.
  let d = pts.length ? `M ${pts[0].x} ${pts[0].y}` : '';
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1x = p1.x + (p2.x - p0.x) / 6, c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6, c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  const area = pts.length
    ? `${d} L ${pts[pts.length - 1].x} ${height - padBot} L ${pts[0].x} ${height - padBot} Z` : '';
  const approxLen = Math.max(1, iw * 1.6);
  const draw = useRef(new Animated.Value(0)).current;
  const key = values.join(',');
  useEffect(() => {
    draw.setValue(0);
    const a = Animated.timing(draw, {
      toValue: 1, duration: 950, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: false,
    });
    a.start();
    return () => a.stop();
  }, [key, w]);
  const gid = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const last = pts[pts.length - 1];
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && (
        <Svg width={w} height={height}>
          <Defs>
            <LinearGradient id={`g${gid}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={stroke} stopOpacity={0.32} />
              <Stop offset="1" stopColor={stroke} stopOpacity={0.02} />
            </LinearGradient>
          </Defs>
          {[0.25, 0.55, 0.85].map((f) => (
            <Path key={f} d={`M ${padX} ${padTop + ih * f} L ${w - padX} ${padTop + ih * f}`}
              stroke={t.border} strokeWidth={1} strokeDasharray="3 5" />
          ))}
          <AnimatedPath d={area} fill={`url(#g${gid})`}
            opacity={draw.interpolate({ inputRange: [0, 1], outputRange: [0, 1] })} />
          <AnimatedPath d={d} fill="none" stroke={stroke} strokeWidth={2.6}
            strokeLinecap="round" strokeLinejoin="round" strokeDasharray={approxLen}
            strokeDashoffset={draw.interpolate({ inputRange: [0, 1], outputRange: [approxLen, 0] })} />
          {pts.map((p, i) => (
            <Circle key={i} cx={p.x} cy={p.y} r={i === pts.length - 1 ? 4.6 : 3}
              fill={t.surface} stroke={stroke} strokeWidth={2} />
          ))}
        </Svg>
      )}
      {last && (
        <Text style={{ position: 'absolute', right: 2, top: 0, color: stroke, fontWeight: '800', fontSize: 13 }}>
          {last.v}
        </Text>
      )}
      <View style={{ flexDirection: 'row', marginTop: 2 }}>
        {labels.map((l, i) => (
          <Text key={i} style={{ flex: 1, textAlign: 'center', color: t.muted, fontSize: 10 }}>{l}</Text>
        ))}
      </View>
    </View>
  );
}

export const styles = StyleSheet.create({
  // flexGrow (not flex) so content taller than the screen can actually
  // scroll; paddingBottom keeps the last card clear of the Urge button.
  screen: { flexGrow: 1, padding: 16, paddingBottom: 120, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, borderWidth: 1 },
});
