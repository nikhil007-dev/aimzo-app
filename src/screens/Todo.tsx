import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useStore } from '../store';
import { getTheme } from '../theme';
import { addDays, Priority, Repeat, Todo as TodoT, todayKey, uid } from '../types';
import { cleanText } from '../security';
import { Card, Chip, H, Muted, Ring, styles } from '../components';

const CATEGORIES = ['General', 'Work', 'Study', 'Health', 'Personal'];
export default function Todo() {
  const { data, update, showToast } = useStore();
  const t = getTheme(data.settings);
  const today = todayKey();
  const [title, setTitle] = useState(''); const [due, setDue] = useState<string | undefined>(today);
  const [starred, setStarred] = useState(false); const [details, setDetails] = useState(false);
  const [priority, setPriority] = useState<Priority>('medium');
  const [category, setCategory] = useState('General'); const [repeat, setRepeat] = useState<Repeat>('none');
  const [showDone, setShowDone] = useState(false);
  const [lastDeleted, setLastDeleted] = useState<TodoT | null>(null);

  const add = () => {
    const clean = cleanText(title, 160); if (!clean) return;
    update((d) => ({ ...d, todos: [{ id: uid(), title: clean, done: false, priority, due, starred, category, repeat, subtasks: [], createdAt: new Date().toISOString() }, ...d.todos] }));
    setTitle(''); setStarred(false);
  };
  const toggle = (task: TodoT) => update((d) => {
    let todos = d.todos.map((x) => x.id === task.id
      ? { ...x, done: !x.done, doneAt: !x.done ? new Date().toISOString() : undefined } : x);
    if (!task.done && task.repeat !== 'none') {
      const step = task.repeat === 'daily' ? 1 : task.repeat === 'weekly' ? 7 : 30;
      todos = [{ ...task, id: uid(), done: false, doneAt: undefined, due: addDays(task.due || today, step), createdAt: new Date().toISOString() }, ...todos];
      showToast('Done — next one scheduled.');
    }
    return { ...d, todos };
  });
  const remove = (task: TodoT) => {
    setLastDeleted(task);
    update((d) => ({ ...d, todos: d.todos.filter((x) => x.id !== task.id) }));
  };
  const open = data.todos.filter((x) => !x.done);
  const done = data.todos.filter((x) => x.done);
  const groups: [string, TodoT[]][] = [
    ['Overdue', open.filter((x) => x.due && x.due < today)],
    ['Today', open.filter((x) => x.due === today)],
    ['Upcoming', open.filter((x) => x.due && x.due > today)],
    ['Anytime', open.filter((x) => !x.due)],
  ];
  const pct = data.todos.length ? done.length / data.todos.length : 0;
  const flag = (p: Priority) => p === 'high' ? '🔴' : p === 'medium' ? '🟡' : '🔵';

  const renderTask = (task: TodoT) => (
    <Card key={task.id} t={t} style={{ marginBottom: 8, paddingVertical: 12 }}>
      <View style={styles.row}>
        <Pressable onPress={() => toggle(task)} style={{
          width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: t.accent,
          backgroundColor: task.done ? t.accent : 'transparent', alignItems: 'center', justifyContent: 'center',
        }}>{task.done && <Text style={{ color: '#fff', fontWeight: '800' }}>✓</Text>}</Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.text, textDecorationLine: task.done ? 'line-through' : 'none' }}>
            {task.starred ? '⭐ ' : ''}{task.title}
          </Text>
          <Muted t={t} size={11}>{flag(task.priority)} {task.category}{task.due ? ` · ${task.due}` : ''}{task.repeat !== 'none' ? ` · repeats ${task.repeat}` : ''}</Muted>
        </View>
        <Pressable onPress={() => remove(task)}><Text style={{ color: t.danger }}>🗑</Text></Pressable>
      </View>
    </Card>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={styles.screen}>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <H t={t} size={24}>To-do</H>
        <Ring size={56} pct={pct} color={t.success} track={t.surface2}>
          <Text style={{ color: t.text, fontWeight: '800', fontSize: 12 }}>{Math.round(pct * 100)}%</Text>
        </Ring>
      </View>
      <Card t={t}>
        <View style={styles.row}>
          <TextInput style={[styles.input, { flex: 1, backgroundColor: t.surface2, color: t.text, borderColor: t.border }]}
            placeholder="Add a task…" placeholderTextColor={t.muted} value={title} onChangeText={setTitle}
            onSubmitEditing={add} maxLength={160} />
          <Pressable onPress={add} style={{ backgroundColor: t.accent, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 13 }}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>Add</Text>
          </Pressable>
        </View>
        <View style={[styles.row, { marginTop: 10, flexWrap: 'wrap' }]}>
          <Chip t={t} label="No date" active={!due} onPress={() => setDue(undefined)} />
          <Chip t={t} label="Today" active={due === today} onPress={() => setDue(today)} />
          <Chip t={t} label="Tomorrow" active={due === addDays(today, 1)} onPress={() => setDue(addDays(today, 1))} />
          <Chip t={t} label="Next week" active={due === addDays(today, 7)} onPress={() => setDue(addDays(today, 7))} />
        </View>
        <View style={[styles.row, { marginTop: 10 }]}>
          <Chip t={t} label={starred ? '⭐ Starred' : '☆ Star'} active={starred} onPress={() => setStarred(!starred)} />
          <Chip t={t} label={details ? 'Details ▾' : 'Details ▸'} active={details} onPress={() => setDetails(!details)} />
        </View>
        {details && (
          <View style={{ gap: 10, marginTop: 12 }}>
            <View style={[styles.row, { flexWrap: 'wrap' }]}>
              {(['low', 'medium', 'high'] as Priority[]).map((p) =>
                <Chip key={p} t={t} label={`${flag(p)} ${p}`} active={priority === p} onPress={() => setPriority(p)} />)}
            </View>
            <View style={[styles.row, { flexWrap: 'wrap' }]}>
              {CATEGORIES.map((c) => <Chip key={c} t={t} label={c} active={category === c} onPress={() => setCategory(c)} />)}
            </View>
            <View style={[styles.row, { flexWrap: 'wrap' }]}>
              {(['none', 'daily', 'weekly', 'monthly'] as Repeat[]).map((r) =>
                <Chip key={r} t={t} label={r === 'none' ? 'No repeat' : r} active={repeat === r} onPress={() => setRepeat(r)} />)}
            </View>
          </View>
        )}
      </Card>
      {lastDeleted && (
        <Pressable onPress={() => { update((d) => ({ ...d, todos: [lastDeleted, ...d.todos] })); setLastDeleted(null); }}>
          <Card t={t}><Text style={{ color: t.accent, textAlign: 'center', fontWeight: '600' }}>Task deleted — tap to undo</Text></Card>
        </Pressable>
      )}
      {groups.map(([label, tasks]) => tasks.length > 0 && (
        <View key={label}>
          <H t={t} size={16}>{label} · {tasks.length}</H>
          <View style={{ marginTop: 8 }}>{tasks.map(renderTask)}</View>
        </View>
      ))}
      {open.length === 0 && <Muted t={t}>All clear. Add a task above.</Muted>}
      {done.length > 0 && (
        <View>
          <Pressable onPress={() => setShowDone(!showDone)}>
            <H t={t} size={16}>Completed · {done.length} {showDone ? '▾' : '▸'}</H>
          </Pressable>
          {showDone && <View style={{ marginTop: 8 }}>{done.slice(0, 30).map(renderTask)}</View>}
        </View>
      )}
    </ScrollView>
  );
}
