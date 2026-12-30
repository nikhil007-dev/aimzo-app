import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Theme } from './theme';

export function Ring({ size = 120, pct, color, track, children }: {
  size?: number; pct: number; color: string; track: string; children?: React.ReactNode;
}) {
  const r = (size - 14) / 2, c = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={10} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={10} fill="none"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, pct)))} strokeLinecap="round" />
      </Svg>
      {children}
    </View>
  );
}
export const Card = ({ t, children, style }: any) => (
  <View style={[{ backgroundColor: t.surface, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: t.border }, style]}>{children}</View>
);
export const Chip = ({ t, label, active, onPress }: any) => (
  <Pressable onPress={onPress} style={{
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999,
    backgroundColor: active ? t.accent : t.surface2, borderWidth: 1, borderColor: t.border,
  }}>
    <Text style={{ color: active ? '#fff' : t.text, fontSize: 13, fontWeight: '600' }}>{label}</Text>
  </Pressable>
);
export const PrimaryBtn = ({ t, label, onPress, disabled }: any) => (
  <Pressable onPress={onPress} disabled={disabled} style={{
    backgroundColor: t.accent, borderRadius: 14, paddingVertical: 14, alignItems: 'center', opacity: disabled ? 0.5 : 1,
  }}>
    <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>{label}</Text>
  </Pressable>
);
export const GhostBtn = ({ t, label, onPress }: any) => (
  <Pressable onPress={onPress} style={{
    backgroundColor: t.surface2, borderRadius: 14, paddingVertical: 12, alignItems: 'center',
    borderWidth: 1, borderColor: t.border,
  }}>
    <Text style={{ color: t.text, fontWeight: '600' }}>{label}</Text>
  </Pressable>
);
export const H = ({ t, children, size = 20 }: any) => (
  <Text style={{ color: t.text, fontSize: size, fontWeight: '800', fontFamily: t.font }}>{children}</Text>
);
export const Muted = ({ t, children, size = 13 }: any) => (
  <Text style={{ color: t.muted, fontSize: size, fontFamily: t.font }}>{children}</Text>
);
/** Simple bar/line graph (line = connected dots row, bar = columns). */
export function Graph({ t, values, labels, type }: { t: Theme; values: number[]; labels: string[]; type: 'line' | 'bar' }) {
  const max = Math.max(1, ...values);
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 90, gap: 6 }}>
        {values.map((v, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
            {type === 'bar'
              ? <View style={{ width: '70%', height: Math.max(3, (v / max) * 80), backgroundColor: t.accent, borderRadius: 5 }} />
              : <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: t.gold, marginBottom: (v / max) * 74 }} />}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
        {labels.map((l, i) => <Text key={i} style={{ flex: 1, textAlign: 'center', color: t.muted, fontSize: 10 }}>{l}</Text>)}
      </View>
    </View>
  );
}
export const styles = StyleSheet.create({
  screen: { flex: 1, padding: 16, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, borderWidth: 1 },
});
