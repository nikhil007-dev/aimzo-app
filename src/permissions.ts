import { Alert, Linking, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true, shouldPlaySound: true, shouldSetBadge: false,
    shouldShowBanner: true, shouldShowList: true,
  }),
});

/** Ask notification permission (timer alarm, scheduled blocks, night review). */
export async function askNotifications(): Promise<boolean> {
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') {
    Alert.alert('Notifications off',
      'Aimzo uses notifications for the timer alarm, scheduled blocks and night-review reminder. You can enable them later in Settings.');
    return false;
  }
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('aimzo', {
      name: 'Aimzo', importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250], sound: 'default',
    });
  }
  return true;
}

export async function notifyNow(title: string, body: string) {
  try { await Notifications.scheduleNotificationAsync({ content: { title, body, sound: 'default' }, trigger: null }); } catch {}
}
export async function scheduleInSeconds(title: string, body: string, seconds: number): Promise<string | null> {
  try {
    return await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: 'default' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.max(1, Math.round(seconds)) },
    });
  } catch { return null; }
}
export async function cancelScheduled(id: string | null) {
  if (id) { try { await Notifications.cancelScheduledNotificationAsync(id); } catch {} }
}

/**
 * Real app-blocking permissions (native build only):
 * Android: Usage Access (detect foreground app) + Display over other apps
 * (show lock screen). These are special-access settings, granted by the user
 * in system Settings — the app must explain and deep-link, never force.
 * iOS: Family Controls / Screen Time entitlement (Apple approval required).
 */
export function openAndroidUsageAccess() {
  if (Platform.OS !== 'android') return;
  Linking.openURL('android.settings.USAGE_ACCESS_SETTINGS').catch(() => Linking.openSettings());
}
export function openAndroidOverlay() {
  if (Platform.OS !== 'android') return;
  Linking.openURL('android.settings.action.MANAGE_OVERLAY_PERMISSION').catch(() => Linking.openSettings());
}
export const openAppSettings = () => Linking.openSettings();
