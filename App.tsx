import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Image, Modal, Pressable, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { StoreProvider, useStore } from './src/store';
import { getTheme } from './src/theme';
import { ensureAlarmChannel, setNightReviewReminder } from './src/permissions';
import { packageForName, syncSchedules } from './src/blocker';
import Auth from './src/screens/Auth';
import Home from './src/screens/Home';
import Todo from './src/screens/Todo';
import Timer from './src/screens/Timer';
import Notes from './src/screens/Notes';
import Lock from './src/screens/Lock';
import LevelUp from './src/screens/LevelUp';
import Urge from './src/screens/Urge';
import { HowToScreen } from './src/screens/Guide';
import Intro, { LineIcon } from './src/screens/Intro';
import { DataScreen, GoalsScreen, NightReviewScreen, Onboarding, ProfileScreen, SettingsScreen } from './src/screens/More';

const TABS: [string, string][] = [
  ['home', 'Home'], ['todo', 'To-do'], ['timer', 'Timer'], ['notes', 'Notes'],
];

/** One professional line-icon set for the tab bar: same 24px grid, 2px
 *  stroke, round caps/joins for Home, To-do, Timer and Notes. */
function TabIcon({ name, color, active }: { name: string; color: string; active: boolean }) {
  const sw = active ? 2.4 : 2;
  const common = {
    stroke: color, strokeWidth: sw, fill: 'none',
    strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const,
  };
  return (
    <Svg width={25} height={25} viewBox="0 0 24 24">
      {name === 'home' && (<>
        <Path d="M4 11.2 12 4l8 7.2" {...common} />
        <Path d="M6 9.6V19a1.6 1.6 0 0 0 1.6 1.6h8.8A1.6 1.6 0 0 0 18 19V9.6" {...common} />
        <Path d="M9.8 20.6v-5h4.4v5" {...common} />
      </>)}
      {name === 'todo' && (<>
        <Rect x={4.5} y={4} width={15} height={16.5} rx={3} {...common} />
        <Path d="m8.2 12.4 2.6 2.6 5-5.4" {...common} />
      </>)}
      {name === 'timer' && (<>
        <Circle cx={12} cy={13} r={7.6} {...common} />
        <Path d="M12 9.4V13l2.6 1.8" {...common} />
        <Path d="M9.4 2.8h5.2M12 2.8v2.6" {...common} />
      </>)}
      {name === 'notes' && (<>
        <Path d="M6 3.8h8.4L19 8.4v11A1.8 1.8 0 0 1 17.2 21.2H6A1.8 1.8 0 0 1 4.2 19.4V5.6A1.8 1.8 0 0 1 6 3.8Z" {...common} />
        <Path d="M14.2 3.8v4.8H19" {...common} />
        <Path d="M7.6 12.6h8.8M7.6 16.4h5.8" {...common} />
      </>)}
    </Svg>
  );
}
const MENU: [string, string, string][] = [
  ['levelup', 'Level Up', 'star'], ['lock', 'Lock apps', 'lock'], ['review', 'Night review', 'moon'],
  ['profile', 'Profile', 'profile'], ['settings', 'Settings', 'settings'], ['data', 'Data', 'data'],
  ['howto', 'How to use', 'help'], ['intro', 'Replay intro', 'replay'],
];

function Shell() {
  const { profile, data, ready, toast } = useStore();
  const t = getTheme(data.settings);
  const [page, setPage] = useState('home');
  const [menu, setMenu] = useState(false);
  const [launched, setLaunched] = useState(false);
  const [showMain, setShowMain] = useState(false);
  const pageAnim = useRef(new Animated.Value(1)).current;
  const toastAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => { ensureAlarmChannel(); }, []);
  // Mount Home as the splash starts fading (~1.8s) so its 750ms card
  // stagger is actually seen, instead of finishing hidden under splash.
  useEffect(() => {
    const id = setTimeout(() => setShowMain(true), 1800);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    if (profile && data.onboarded) {
      syncSchedules(data.schedules,
        (names) => Array.from(new Set([
          ...data.lockPackages,
          ...names.map(packageForName).filter(Boolean),
        ])), data.why);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id, data.onboarded, data.schedules]);
  useEffect(() => {
    if (profile && data.onboarded) setNightReviewReminder(data.settings.nightReviewReminder && data.settings.notifications);
  }, [profile?.id, data.onboarded, data.settings.nightReviewReminder, data.settings.notifications]);
  useEffect(() => {
    pageAnim.setValue(0);
    Animated.timing(pageAnim, {
      toValue: 1, duration: 750, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true,
    }).start();
  }, [page]);
  useEffect(() => {
    Animated.timing(toastAnim, {
      toValue: toast ? 1 : 0, duration: 280,
      easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true,
    }).start();
  }, [toast]);

  if (!ready) return (
    <View style={{ flex: 1, backgroundColor: '#0E140D', alignItems: 'center', justifyContent: 'center' }}>
      <Image source={require('./assets/icon.png')} style={{ width: 96, height: 96, borderRadius: 24 }} />
    </View>
  );
  if (!profile) return <><StatusBar style={t.dark ? 'light' : 'dark'} /><Auth /></>;
  if (!data.introSeen) return <><StatusBar style={t.dark ? 'light' : 'dark'} /><Intro done={() => setPage('home')} /></>;
  if (!data.onboarded) return <><StatusBar style={t.dark ? 'light' : 'dark'} /><Onboarding done={() => setPage('home')} /></>;
  const go = (p: string) => { setPage(p); setMenu(false); };
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      {!launched && <LaunchOverlay onDone={() => setLaunched(true)} />}
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      {showMain && (<>
      <View style={{
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 16, paddingTop: 48, paddingBottom: 8,
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Image source={require('./assets/icon.png')} style={{ width: 34, height: 34, borderRadius: 9 }} />
          <Text style={{ color: t.text, fontSize: 20, fontWeight: '800' }}>Aimzo</Text>
        </View>
        <Pressable onPress={() => setMenu(true)} hitSlop={12}
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, paddingHorizontal: 6 })}>
          <Text style={{ color: t.text, fontSize: 24, fontWeight: '800' }}>⋮</Text>
        </Pressable>
      </View>
      <Animated.View style={{
        flex: 1, opacity: pageAnim,
        transform: [{ translateY: pageAnim.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
      }}>
        {page === 'home' && <Home go={go} />}
        {page === 'todo' && <Todo go={go} />}
        {page === 'timer' && <Timer />}
        {page === 'notes' && <Notes />}
        {page === 'lock' && <Lock go={go} />}
        {page === 'levelup' && <LevelUp go={go} />}
        {page === 'review' && <NightReviewScreen />}
        {page === 'profile' && <ProfileScreen go={go} />}
        {page === 'settings' && <SettingsScreen />}
        {page === 'data' && <DataScreen />}
        {page === 'howto' && <HowToScreen go={go} />}
        {page === 'intro' && <Intro done={() => go('home')} />}
        {page === 'goals-week' && <GoalsScreen period="week" />}
        {page === 'goals-month' && <GoalsScreen period="month" />}
      </Animated.View>
      <Urge go={go} />
      {!!toast && (
        <Animated.View pointerEvents="none" style={{
          position: 'absolute', bottom: 170, alignSelf: 'center', backgroundColor: t.surface,
          borderRadius: 999, paddingHorizontal: 18, paddingVertical: 10, borderWidth: 1, borderColor: t.border,
          opacity: toastAnim,
          transform: [{ translateY: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }],
        }}>
          <Text style={{ color: t.text, fontWeight: '600' }}>{toast}</Text>
        </Animated.View>
      )}
      <View style={{
        flexDirection: 'row', backgroundColor: t.surface, borderTopWidth: 1, borderTopColor: t.border,
        paddingBottom: 22, paddingTop: 8,
      }}>
        {TABS.map(([key, label]) => {
          const activeTab = page === key;
          return (
            <Pressable key={key} onPress={() => go(key)}
              style={({ pressed }) => ({
                flex: 1, alignItems: 'center', gap: 3, paddingTop: 2,
                opacity: pressed ? 0.65 : 1,
                transform: [{ scale: pressed ? 0.92 : 1 }],
              })}>
              <View style={{
                paddingHorizontal: 16, paddingVertical: 4, borderRadius: 999,
                backgroundColor: activeTab ? t.surface2 : 'transparent',
              }}>
                <TabIcon name={key} color={activeTab ? t.accent : t.muted} active={activeTab} />
              </View>
              <Text style={{
                fontSize: 11, fontWeight: activeTab ? '800' : '500',
                color: activeTab ? t.text : t.muted,
              }}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Modal visible={menu} transparent animationType="fade" onRequestClose={() => setMenu(false)}>
        <View style={{ flex: 1 }}>
          <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)' }}
            onPress={() => setMenu(false)} />
          <View style={{
            position: 'absolute', top: 84, right: 16, backgroundColor: t.surface, borderRadius: 16,
            padding: 8, minWidth: 210, borderWidth: 1, borderColor: t.border,
          }}>
            {MENU.map(([key, label, icon]) => (
              <Pressable key={key} onPress={() => go(key)}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 10, backgroundColor: pressed ? t.surface2 : 'transparent' })}>
                <LineIcon name={icon} color={t.accent} size={21} />
                <Text style={{ color: t.text, fontWeight: '600', fontSize: 15 }}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
      </>)}
    </View>
  );
}
export default function App() {
  return <StoreProvider><Shell /></StoreProvider>;
}

/**
 * Fluid app-open sequence: Anchor-Y logo reveal with a drawing ring,
 * staggered wordmark, tagline, then a smooth fade/scale into Home.
 * Calm by design (~2.2s) and only on cold start.
 */
function LaunchOverlay({ onDone }: { onDone: () => void }) {
  const logo = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;
  const word = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const seq = Animated.sequence([
      Animated.parallel([
        Animated.timing(logo, { toValue: 1, duration: 950, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true }),
        Animated.timing(ring, { toValue: 1, duration: 1100, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true }),
        Animated.timing(word, { toValue: 1, duration: 900, delay: 350, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true }),
      ]),
      Animated.delay(550),
      Animated.timing(out, { toValue: 1, duration: 550, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true }),
    ]);
    seq.start(({ finished }) => { if (finished) onDone(); });
    return () => seq.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Animated.View pointerEvents="none" style={{
      position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 100,
      backgroundColor: '#0E140D', alignItems: 'center', justifyContent: 'center',
      opacity: out.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
      transform: [{ scale: out.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }],
    }}>
      <View style={{ alignItems: 'center', justifyContent: 'center', width: 168, height: 168 }}>
        <Animated.View style={{
          position: 'absolute', width: 168, height: 168, borderRadius: 84,
          borderWidth: 2, borderColor: '#A8D97A',
          opacity: ring.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0.85, 0.35] }),
          transform: [
            { scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1.04] }) },
            { rotate: ring.interpolate({ inputRange: [0, 1], outputRange: ['-40deg', '25deg'] }) },
          ],
          borderTopColor: 'transparent', borderRightColor: 'transparent',
        }} />
        <Animated.Image source={require('./assets/icon.png')} style={{
          width: 112, height: 112, borderRadius: 28,
          opacity: logo.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 1] }),
          transform: [
            { scale: logo.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) },
            { translateY: logo.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) },
          ],
        }} />
      </View>
      <View style={{ flexDirection: 'row', marginTop: 26 }}>
        {'Aimzo'.split('').map((ch, i) => (
          <Animated.Text key={i} style={{
            color: '#F4F4F5', fontSize: 38, fontWeight: '800', letterSpacing: 0.5,
            opacity: word.interpolate({
              inputRange: [i * 0.12, i * 0.12 + 0.45, 1], outputRange: [0, 1, 1],
            }),
            transform: [{
              translateY: word.interpolate({
                inputRange: [i * 0.12, i * 0.12 + 0.45, 1], outputRange: [16, 0, 0],
              }),
            }],
          }}>{ch}</Animated.Text>
        ))}
      </View>
      <Animated.Text style={{
        color: '#A8D97A', fontSize: 14, fontWeight: '600', marginTop: 8, letterSpacing: 0.4,
        opacity: word.interpolate({ inputRange: [0.55, 1], outputRange: [0, 1] }),
        transform: [{ translateY: word.interpolate({ inputRange: [0.55, 1], outputRange: [10, 0] }) }],
      }}>
        Stay anchored to your why
      </Animated.Text>
    </Animated.View>
  );
}
