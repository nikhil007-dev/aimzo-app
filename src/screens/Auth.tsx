import React, { useEffect, useState } from 'react';
import { AppState, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { login, loginWithGoogleIdentity, register } from '../auth';
import { googleConfigured, useGoogleSignIn } from '../googleAuth';
import { FadeIn } from '../components';
import { useStore } from '../store';
import { getTheme } from '../theme';
import { emptyData } from '../types';
import { Card, GhostBtn, H, Muted, PrimaryBtn, styles } from '../components';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { blockerAvailable, blockerStatus, openBlockerSettings } from '../blocker';
import type { Profile } from '../types';

export default function Auth() {
  const { setProfile } = useStore();
  const t = getTheme(emptyData().settings);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState(''); const [email, setEmail] = useState('');
  const [password, setPassword] = useState(''); const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // After login / account creation, ask once for the three Android
  // permissions Aimzo needs (Usage Access + Display over other apps for
  // real app blocking, Do Not Disturb access for focus mode). Skippable;
  // shortcuts stay in Settings and on the Lock page.
  const [pendingProfile, setPendingProfile] = useState<Profile | null>(null);
  const [permStatus, setPermStatus] = useState<{ usageAccess: boolean; overlay: boolean; dndAccess: boolean } | null>(null);
  const finishLogin = async (p: Profile) => {
    if (Platform.OS === 'android' && blockerAvailable) {
      const [st, asked] = await Promise.all([
        blockerStatus(), AsyncStorage.getItem('aimzo.permsAsked').catch(() => null),
      ]);
      if (st && !(st.usageAccess && st.overlay && st.dndAccess) && !asked) {
        setPermStatus(st); setPendingProfile(p); return;
      }
    }
    setProfile(p);
  };
  useEffect(() => {
    if (!pendingProfile) return;
    const check = () => blockerStatus().then((st) => { if (st) setPermStatus(st); });
    check();
    const sub = AppState.addEventListener('change', (st: string) => { if (st === 'active') check(); });
    return () => sub.remove();
  }, [pendingProfile]);
  const closePermAsk = () => {
    AsyncStorage.setItem('aimzo.permsAsked', '1').catch(() => {});
    if (pendingProfile) setProfile(pendingProfile);
  };
  const input = [styles.input, { backgroundColor: t.surface2, color: t.text, borderColor: t.border }];
  const [, googleSignIn] = useGoogleSignIn(
    async (identity) => {
      setBusy(true); setError('');
      try { await finishLogin(await loginWithGoogleIdentity(identity)); }
      catch { setError('Google sign-in worked, but Aimzo could not create your profile. Try again.'); }
      setBusy(false);
    },
    (message) => setError(message),
  );
  const submit = async () => {
    setError(''); setBusy(true);
    try {
      const p = mode === 'register' ? await register(name, email, password) : await login(email, password);
      await finishLogin(p);
    } catch (e: any) { setError(e.message || 'Something went wrong.'); }
    setBusy(false);
  };
  if (pendingProfile) {
    const rows: [string, string, boolean | undefined, 'usage' | 'overlay' | 'dnd'][] = [
      ['Usage Access', 'Lets Aimzo see which app is in front, so blocked apps get caught', permStatus?.usageAccess, 'usage'],
      ['Display over other apps', 'Shows the Aimzo lock screen over blocked apps', permStatus?.overlay, 'overlay'],
      ['Do Not Disturb access', 'Silences notifications automatically while you focus', permStatus?.dndAccess, 'dnd'],
    ];
    const allGranted = rows.every((r) => r[2]);
    return (
      <ScrollView style={{ flex: 1, backgroundColor: t.bg }}
        contentContainerStyle={{ padding: 24, justifyContent: 'center', flexGrow: 1, gap: 16 }}>
        <FadeIn>
          <View style={{ alignItems: 'center', gap: 8 }}>
            <Text style={{ fontSize: 44 }}>🔒</Text>
            <H t={t} size={24}>Permissions for real blocking</H>
            <Muted t={t}>
              Aimzo can really block distracting apps and silence notifications
              during focus. Android needs these three one-time permissions —
              grant them now, or skip and do it later from Settings.
            </Muted>
          </View>
        </FadeIn>
        <FadeIn delay={80}>
          <Card t={t}>
            <View style={{ gap: 14 }}>
              {rows.map(([label, hint, granted, kind]) => (
                <View key={kind} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: t.text, fontWeight: '800' }}>{granted ? '✅ ' : ''}{label}</Text>
                    <Muted t={t} size={12}>{hint}</Muted>
                  </View>
                  {granted
                    ? <Text style={{ color: t.accent, fontWeight: '800' }}>Granted</Text>
                    : (
                      <Pressable onPress={() => openBlockerSettings(kind)}
                        style={({ pressed }) => ({
                          backgroundColor: t.accent, borderRadius: 999,
                          paddingHorizontal: 16, paddingVertical: 9,
                          opacity: pressed ? 0.85 : 1,
                          transform: [{ scale: pressed ? 0.96 : 1 }],
                        })}>
                        <Text style={{ color: t.dark ? '#111113' : '#fff', fontWeight: '800' }}>Grant</Text>
                      </Pressable>
                    )}
                </View>
              ))}
            </View>
          </Card>
        </FadeIn>
        <FadeIn delay={140}>
          <View style={{ gap: 10 }}>
            <PrimaryBtn t={t} label={allGranted ? 'All set — start using Aimzo' : 'Continue to Aimzo'}
              onPress={closePermAsk} />
            {!allGranted && <GhostBtn t={t} label="Skip for now" onPress={closePermAsk} />}
          </View>
        </FadeIn>
      </ScrollView>
    );
  }
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 24, gap: 16, flexGrow: 1, justifyContent: 'center' }}>
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Image source={require('../../assets/icon.png')} style={{ width: 96, height: 96, borderRadius: 24 }} />
          <H t={t} size={30}>Aimzo</H>
          <Muted t={t}>Stay anchored to your why.</Muted>
        </View>
        <Card t={t}>
          <View style={{ gap: 12 }}>
            <H t={t} size={18}>{mode === 'register' ? 'Create your account' : 'Welcome back'}</H>
            <Pressable onPress={googleSignIn} disabled={busy}
              style={({ pressed }) => ({
                flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
                backgroundColor: '#fff', borderRadius: 999, paddingVertical: 14,
                borderWidth: 1, borderColor: t.border,
                opacity: busy ? 0.6 : pressed ? 0.88 : 1,
                transform: [{ scale: pressed ? 0.985 : 1 }],
              })}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: '#4285F4' }}>G</Text>
              <Text style={{ color: '#1c1c1a', fontWeight: '700', fontSize: 15 }}>
                {mode === 'register' ? 'Create account with Google' : 'Continue with Google'}
              </Text>
            </Pressable>
            {!googleConfigured && (
              <Muted t={t} size={11}>
                Google sign-in needs its one-time Google Cloud setup before the account picker can open.
              </Muted>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1, height: 1, backgroundColor: t.border }} />
              <Muted t={t} size={12}>or with email</Muted>
              <View style={{ flex: 1, height: 1, backgroundColor: t.border }} />
            </View>
            {mode === 'register' && (
              <TextInput style={input} placeholder="Your name" placeholderTextColor={t.muted}
                value={name} onChangeText={setName} autoCapitalize="words" maxLength={60} />
            )}
            <TextInput style={input} placeholder="Email" placeholderTextColor={t.muted}
              value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
            <TextInput style={input} placeholder="Password (8+ chars, letters + numbers)" placeholderTextColor={t.muted}
              value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === 'register' ? 'new-password' : 'current-password'} />
            {!!error && <Text style={{ color: t.danger }}>{error}</Text>}
            <PrimaryBtn t={t} label={busy ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Log in'} onPress={submit} disabled={busy} />
            <Pressable onPress={() => {
              const next = mode === 'register' ? 'login' : 'register';
              setMode(next); setError('');
              // Creating a new account opens the Google account picker
              // automatically (when Google sign-in is configured).
              if (next === 'register' && googleConfigured) googleSignIn();
            }}>
              <Text style={{ color: t.accent, textAlign: 'center', fontWeight: '600' }}>
                {mode === 'register' ? 'Already have an account? Log in' : 'New here? Create new account'}
              </Text>
            </Pressable>
          </View>
        </Card>
        <Muted t={t} size={12}>Your data stays separate per account and is protected on this device. Passwords are never stored in plain text.</Muted>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
