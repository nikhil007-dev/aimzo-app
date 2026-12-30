import React, { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { login, register } from '../auth';
import { useStore } from '../store';
import { getTheme } from '../theme';
import { emptyData } from '../types';
import { Card, H, Muted, PrimaryBtn, styles } from '../components';

export default function Auth() {
  const { setProfile } = useStore();
  const t = getTheme(emptyData().settings);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState(''); const [email, setEmail] = useState('');
  const [password, setPassword] = useState(''); const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const input = [styles.input, { backgroundColor: t.surface2, color: t.text, borderColor: t.border }];
  const submit = async () => {
    setError(''); setBusy(true);
    try {
      const p = mode === 'register' ? await register(name, email, password) : await login(email, password);
      setProfile(p);
    } catch (e: any) { setError(e.message || 'Something went wrong.'); }
    setBusy(false);
  };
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
            <Pressable onPress={() => { setMode(mode === 'register' ? 'login' : 'register'); setError(''); }}>
              <Text style={{ color: t.accent, textAlign: 'center', fontWeight: '600' }}>
                {mode === 'register' ? 'Already have an account? Log in' : 'New here? Create account'}
              </Text>
            </Pressable>
          </View>
        </Card>
        <Muted t={t} size={12}>Your data stays separate per account and is protected on this device. Passwords are never stored in plain text.</Muted>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
