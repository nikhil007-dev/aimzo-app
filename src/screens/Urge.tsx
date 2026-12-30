import React, { useEffect, useState } from 'react';
import { Modal, Pressable, Text, TextInput, View } from 'react-native';
import { useStore } from '../store';
import { getTheme } from '../theme';
import { uid } from '../types';
import { cleanText } from '../security';
import { Card, GhostBtn, H, Muted, PrimaryBtn, Ring, styles } from '../components';

/** Floating Urge button + 60-second breathing pause (label stays "Urge"). */
export default function Urge() {
  const { data, update, showToast } = useStore();
  const t = getTheme(data.settings);
  const [open, setOpen] = useState(false);
  const [left, setLeft] = useState(60); const [app, setApp] = useState('');
  useEffect(() => {
    if (!open) return;
    setLeft(60);
    const iv = setInterval(() => setLeft((v) => Math.max(0, v - 1)), 1000);
    return () => clearInterval(iv);
  }, [open]);
  const finish = (result: 'won' | 'gavein') => {
    update((d) => ({ ...d, urges: [{ id: uid(), result, app: cleanText(app, 40) || undefined, at: new Date().toISOString() }, ...d.urges] }));
    setOpen(false); setApp('');
    showToast(result === 'won' ? 'Urge defeated. +40 XP' : 'Logged. No shame — next one is yours.');
  };
  const won = data.urges.filter((u) => u.result === 'won').length;
  const total = data.urges.length;
  const stage = left > 40 ? 'Breathe in… breathe out…' : left > 20 ? 'The pull is fading.' : left > 0 ? 'Almost there. Stay anchored.' : 'You held. Decide now.';
  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={{
        position: 'absolute', right: 18, bottom: 96, backgroundColor: t.gold, borderRadius: 999,
        paddingHorizontal: 20, paddingVertical: 14, elevation: 6,
        shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 4 },
      }}>
        <Text style={{ color: '#1b1f4b', fontWeight: '800' }}>Urge</Text>
      </Pressable>
      <Modal visible={open} animationType="slide" transparent>
        <View style={{ flex: 1, backgroundColor: t.bg, padding: 24, justifyContent: 'center', gap: 16 }}>
          <H t={t} size={24}>Urge · {left}s</H>
          <View style={{ alignItems: 'center' }}>
            <Ring size={200} pct={left / 60} color={t.gold} track={t.surface2}>
              <Text style={{ color: t.text, fontSize: 44, fontWeight: '800' }}>{left}</Text>
              <Muted t={t}>{stage}</Muted>
            </Ring>
          </View>
          {!!data.why && (
            <Card t={t}><Muted t={t}>Why you started</Muted>
              <Text style={{ color: t.text, fontSize: 17, fontStyle: 'italic' }}>“{data.why}”</Text></Card>
          )}
          <TextInput style={[styles.input, { backgroundColor: t.surface, color: t.text, borderColor: t.border }]}
            placeholder="Which app is pulling you? (optional)" placeholderTextColor={t.muted}
            value={app} onChangeText={setApp} maxLength={40} />
          <Muted t={t}>Win rate: {total ? Math.round((won / total) * 100) : 0}% ({won}/{total})</Muted>
          <PrimaryBtn t={t} label="I won — back to my goal" onPress={() => finish('won')} />
          <GhostBtn t={t} label="I gave in (log it honestly)" onPress={() => finish('gavein')} />
        </View>
      </Modal>
    </>
  );
}
