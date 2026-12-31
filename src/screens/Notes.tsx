import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useStore } from '../store';
import { getTheme } from '../theme';
import { NoteItem, uid } from '../types';
import { cleanText } from '../security';
import { Card, Chip, H, Muted, PrimaryBtn, styles } from '../components';

const COLORS = ['#282e5c', '#3d2c5c', '#1f4d3a', '#5c3a1f', '#5c1f2e', '#1f3a5c'];
export default function Notes() {
  const { data, update, showToast } = useStore();
  const t = getTheme(data.settings);
  const [query, setQuery] = useState(''); const [grid, setGrid] = useState(true);
  const [sort, setSort] = useState<'pinned' | 'recent' | 'title'>('pinned');
  const [editing, setEditing] = useState<NoteItem | null>(null);
  const [deleted, setDeleted] = useState<NoteItem | null>(null);
  const [tagFilter, setTagFilter] = useState<string | null>(null);

  const save = (note: NoteItem) => update((d) => ({
    ...d, notes: d.notes.some((n) => n.id === note.id)
      ? d.notes.map((n) => n.id === note.id ? { ...note, updatedAt: new Date().toISOString() } : n)
      : [{ ...note, updatedAt: new Date().toISOString() }, ...d.notes],
  }));
  const newNote = (kind: 'text' | 'checklist') => setEditing({
    id: uid(), title: '', body: '', kind, items: [], pinned: false,
    color: COLORS[0], tags: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });
  const allTags = Array.from(new Set(data.notes.flatMap((n) => n.tags)));
  let notes = data.notes.filter((n) =>
    (n.title + n.body + n.tags.join(' ')).toLowerCase().includes(query.toLowerCase())
    && (!tagFilter || n.tags.includes(tagFilter)));
  notes = [...notes].sort((a, b) =>
    sort === 'title' ? a.title.localeCompare(b.title)
    : sort === 'recent' ? b.updatedAt.localeCompare(a.updatedAt)
    : Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  const words = (n: NoteItem) => (n.title + ' ' + n.body).trim().split(/\s+/).filter(Boolean).length;

  if (editing) {
    const n = editing;
    const set = (patch: Partial<NoteItem>) => { const next = { ...n, ...patch }; setEditing(next); save(next); };
    return (
      <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <Pressable onPress={() => setEditing(null)}><Text style={{ color: t.accent, fontWeight: '700' }}>← Notes</Text></Pressable>
          <Muted t={t}>{words(n)} words</Muted>
          <Pressable onPress={() => { save(n); setEditing(null); showToast('Note saved'); }}
            style={({ pressed }) => ({
              backgroundColor: t.accent, borderRadius: 999,
              paddingHorizontal: 18, paddingVertical: 8, opacity: pressed ? 0.85 : 1,
            })}>
            <Text style={{ color: t.dark ? '#111113' : '#fff', fontWeight: '800' }}>Save</Text>
          </Pressable>
        </View>
        <TextInput style={[styles.input, { backgroundColor: t.surface, color: t.text, borderColor: t.border, fontSize: 18, fontWeight: '700' }]}
          placeholder="Title" placeholderTextColor={t.muted} value={n.title} maxLength={120}
          onChangeText={(v) => set({ title: v })} />
        {n.kind === 'text' ? (
          <TextInput style={[styles.input, { backgroundColor: t.surface, color: t.text, borderColor: t.border, minHeight: 220, textAlignVertical: 'top' }]}
            placeholder="Write freely…" placeholderTextColor={t.muted} value={n.body} multiline
            onChangeText={(v) => set({ body: v })} />
        ) : (
          <Card t={t}>
            {n.items.map((item) => (
              <View key={item.id} style={[styles.row, { paddingVertical: 6 }]}>
                <Pressable onPress={() => set({ items: n.items.map((i) => i.id === item.id ? { ...i, done: !i.done } : i) })}
                  style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: t.accent, backgroundColor: item.done ? t.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  {item.done && <Text style={{ color: '#fff' }}>✓</Text>}
                </Pressable>
                <Text style={{ color: t.text, flex: 1, textDecorationLine: item.done ? 'line-through' : 'none' }}>{item.title}</Text>
              </View>
            ))}
            <ChecklistAdder t={t} onAdd={(title: string) => set({ items: [...n.items, { id: uid(), title, done: false }] })} />
            <Muted t={t}>{n.items.filter((i) => i.done).length}/{n.items.length} done</Muted>
          </Card>
        )}
        <View style={[styles.row, { flexWrap: 'wrap' }]}>
          {COLORS.map((c) => (
            <Pressable key={c} onPress={() => set({ color: c })}
              style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: c, borderWidth: n.color === c ? 3 : 1, borderColor: t.gold }} />
          ))}
          <Chip t={t} label={n.pinned ? '📌 Pinned' : 'Pin'} active={n.pinned} onPress={() => set({ pinned: !n.pinned })} />
        </View>
        <TextInput style={[styles.input, { backgroundColor: t.surface, color: t.text, borderColor: t.border }]}
          placeholder="Tags, comma separated" placeholderTextColor={t.muted} value={n.tags.join(', ')}
          onChangeText={(v) => set({ tags: v.split(',').map((x) => cleanText(x, 24)).filter(Boolean).slice(0, 6) })} />
        <PrimaryBtn t={t} label="Save note"
          onPress={() => { save(n); setEditing(null); showToast('Note saved'); }} />
      </ScrollView>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <H t={t} size={24}>Notes</H>
        <View style={styles.row}>
          <Chip t={t} label={grid ? 'Grid' : 'List'} active onPress={() => setGrid(!grid)} />
          <Chip t={t} label="+ Note" active={false} onPress={() => newNote('text')} />
          <Chip t={t} label="+ Checklist" active={false} onPress={() => newNote('checklist')} />
        </View>
      </View>
      <TextInput style={[styles.input, { backgroundColor: t.surface, color: t.text, borderColor: t.border }]}
        placeholder="Search notes…" placeholderTextColor={t.muted} value={query} onChangeText={setQuery} />
      <View style={[styles.row, { flexWrap: 'wrap' }]}>
        {(['pinned', 'recent', 'title'] as const).map((srt) =>
          <Chip key={srt} t={t} label={srt} active={sort === srt} onPress={() => setSort(srt)} />)}
        {allTags.map((tag) => (
          <Chip key={tag} t={t} label={`#${tag}`} active={tagFilter === tag}
            onPress={() => setTagFilter(tagFilter === tag ? null : tag)} />
        ))}
      </View>
      {deleted && (
        <Pressable onPress={() => { save(deleted); setDeleted(null); }}>
          <Card t={t}><Text style={{ color: t.accent, textAlign: 'center', fontWeight: '600' }}>Note deleted — tap to undo</Text></Card>
        </Pressable>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {notes.map((n) => (
          <Pressable key={n.id} onPress={() => setEditing(n)} style={{ width: grid ? '48%' : '100%' }}>
            <Card t={t} style={{ backgroundColor: n.color }}>
              <Text style={{ color: '#fff', fontWeight: '700' }}>{n.pinned ? '📌 ' : ''}{n.title || 'Untitled'}</Text>
              <Text style={{ color: '#d8dcff' }} numberOfLines={4}>
                {n.kind === 'checklist' ? `${n.items.filter((i) => i.done).length}/${n.items.length} done` : n.body}
              </Text>
              <Muted t={{ ...t, muted: '#b9c0e8' }} size={11}>{words(n)} words{n.tags.length ? ` · ${n.tags.join(', ')}` : ''}</Muted>
              <Pressable onPress={() => { setDeleted(n); update((d) => ({ ...d, notes: d.notes.filter((x) => x.id !== n.id) })); showToast('Note deleted'); }}>
                <Text style={{ color: '#ffb3b3', marginTop: 6 }}>Delete</Text>
              </Pressable>
            </Card>
          </Pressable>
        ))}
      </View>
      {notes.length === 0 && <Muted t={t}>No notes yet. Tap + Note to write in your free time.</Muted>}
    </ScrollView>
  );
}
function ChecklistAdder({ t, onAdd }: any) {
  const [v, setV] = useState('');
  return (
    <TextInput style={[styles.input, { backgroundColor: t.surface2, color: t.text, borderColor: t.border, marginVertical: 8 }]}
      placeholder="Add item and press enter" placeholderTextColor={t.muted} value={v} onChangeText={setV}
      onSubmitEditing={() => { const c = cleanText(v, 120); if (c) { onAdd(c); setV(''); } }} />
  );
}
