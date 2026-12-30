import React, { useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { StoreProvider, useStore } from './src/store';
import { getTheme } from './src/theme';
import Auth from './src/screens/Auth';
import Home from './src/screens/Home';
import Todo from './src/screens/Todo';
import Timer from './src/screens/Timer';
import Notes from './src/screens/Notes';
import Lock from './src/screens/Lock';
import LevelUp from './src/screens/LevelUp';
import Urge from './src/screens/Urge';
import { DataScreen, GoalsScreen, HowToScreen, NightReviewScreen, Onboarding, ProfileScreen, SettingsScreen } from './src/screens/More';

const TABS: [string, string, string][] = [
  ['home', '🏠', 'Home'], ['todo', '✓', 'To-do'], ['timer', '⏱', 'Timer'], ['notes', '📝', 'Notes'],
];
const MENU: [string, string][] = [
  ['levelup', '⭐ Level Up'], ['lock', '🔒 Lock apps'], ['review', '🌙 Night review'],
  ['profile', '👤 Profile'], ['settings', '⚙️ Settings'], ['data', '📊 Data'], ['howto', '❓ How to use'],
];

function Shell() {
  const { profile, data, ready, toast } = useStore();
  const t = getTheme(data.settings);
  const [page, setPage] = useState('home');
  const [menu, setMenu] = useState(false);
  if (!ready) return (
    <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={t.accent} size="large" />
    </View>
  );
  if (!profile) return <><StatusBar style="light" /><Auth /></>;
  if (!data.onboarded) return <><StatusBar style="light" /><Onboarding done={() => setPage('home')} /></>;
  const go = (p: string) => { setPage(p); setMenu(false); };
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar style={data.settings.theme === 'light' ? 'dark' : 'light'} />
      <View style={{
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 16, paddingTop: 48, paddingBottom: 8,
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Image source={require('./assets/icon.png')} style={{ width: 34, height: 34, borderRadius: 9 }} />
          <Text style={{ color: t.text, fontSize: 20, fontWeight: '800' }}>Aimzo</Text>
        </View>
        <Pressable onPress={() => setMenu(true)} hitSlop={12}>
          <Text style={{ color: t.text, fontSize: 24, fontWeight: '800' }}>⋮</Text>
        </Pressable>
      </View>
      <View style={{ flex: 1 }}>
        {page === 'home' && <Home go={go} />}
        {page === 'todo' && <Todo />}
        {page === 'timer' && <Timer />}
        {page === 'notes' && <Notes />}
        {page === 'lock' && <Lock />}
        {page === 'levelup' && <LevelUp />}
        {page === 'review' && <NightReviewScreen />}
        {page === 'profile' && <ProfileScreen go={go} />}
        {page === 'settings' && <SettingsScreen />}
        {page === 'data' && <DataScreen />}
        {page === 'howto' && <HowToScreen />}
        {page === 'goals-week' && <GoalsScreen period="week" />}
        {page === 'goals-month' && <GoalsScreen period="month" />}
      </View>
      <Urge />
      {!!toast && (
        <View style={{
          position: 'absolute', bottom: 170, alignSelf: 'center', backgroundColor: t.surface2,
          borderRadius: 999, paddingHorizontal: 18, paddingVertical: 10, borderWidth: 1, borderColor: t.border,
        }}>
          <Text style={{ color: t.text, fontWeight: '600' }}>{toast}</Text>
        </View>
      )}
      <View style={{
        flexDirection: 'row', backgroundColor: t.surface, borderTopWidth: 1, borderTopColor: t.border,
        paddingBottom: 22, paddingTop: 8,
      }}>
        {TABS.map(([key, icon, label]) => (
          <Pressable key={key} onPress={() => go(key)} style={{ flex: 1, alignItems: 'center', gap: 2 }}>
            <Text style={{ fontSize: 20, color: page === key ? t.gold : t.muted }}>{icon}</Text>
            <Text style={{ fontSize: 11, fontWeight: page === key ? '800' : '500', color: page === key ? t.text : t.muted }}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <Modal visible={menu} transparent animationType="fade" onRequestClose={() => setMenu(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }} onPress={() => setMenu(false)}>
          <View style={{
            position: 'absolute', top: 84, right: 16, backgroundColor: t.surface, borderRadius: 16,
            padding: 8, minWidth: 210, borderWidth: 1, borderColor: t.border,
          }}>
            {MENU.map(([key, label]) => (
              <Pressable key={key} onPress={() => go(key)} style={{ paddingVertical: 12, paddingHorizontal: 14 }}>
                <Text style={{ color: t.text, fontWeight: '600', fontSize: 15 }}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}
export default function App() {
  return <StoreProvider><Shell /></StoreProvider>;
}
