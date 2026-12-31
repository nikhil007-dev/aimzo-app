import { Alert, Linking, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true, shouldPlaySound: true, shouldSetBadge: false,
    shouldShowBanner: true, shouldShowList: true,
  }),
});

export const ALARM_CHANNEL = 'aimzo-alarm';
export const ALARM_SOUND = 'alarm.wav';

/**
 * The alarm channel must exist BEFORE anything is scheduled and every
 * notification must name it — otherwise Android silently drops the sound
 * (the v1.0.0 bug: channel was only created inside askNotifications after
 * a fresh grant, and notifications never referenced it).
 */
export async function ensureAlarmChannel() {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(ALARM_CHANNEL, {
      name: 'Aimzo alarm',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 400, 200, 400, 200, 600],
      sound: ALARM_SOUND,
      audioAttributes: {
        usage: Notifications.AndroidAudioUsage.ALARM,
        contentType: Notifications.AndroidAudioContentType.SONIFICATION,
      },
      bypassDnd: true,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
  } catch {}
}

/** Ask notification permission (timer alarm, scheduled blocks, night review). */
export async function askNotifications(): Promise<boolean> {
  await ensureAlarmChannel();
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;
  const { status } = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: true, allowSound: true },
  });
  if (status !== 'granted') {
    Alert.alert('Notifications off',
      'Aimzo uses notifications for the timer alarm, scheduled blocks and night-review reminder. You can enable them later in Settings.');
    return false;
  }
  await ensureAlarmChannel();
  return true;
}

const alarmContent = (title: string, body: string) => ({
  title, body, sound: ALARM_SOUND, vibrate: [0, 400, 200, 400, 200, 600],
  priority: Notifications.AndroidNotificationPriority.MAX,
  sticky: false,
});

export async function notifyNow(title: string, body: string) {
  try {
    await ensureAlarmChannel();
    await Notifications.scheduleNotificationAsync({
      content: alarmContent(title, body),
      trigger: Platform.OS === 'android' ? { channelId: ALARM_CHANNEL } : null,
    });
  } catch {}
}

/** Schedule an alarm-grade notification N seconds from now. Returns its id. */
export async function scheduleInSeconds(title: string, body: string, seconds: number): Promise<string | null> {
  try {
    await ensureAlarmChannel();
    return await Notifications.scheduleNotificationAsync({
      content: alarmContent(title, body),
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(1, Math.round(seconds)),
        channelId: ALARM_CHANNEL,
      },
    });
  } catch { return null; }
}

export async function cancelScheduled(id: string | null) {
  if (id) { try { await Notifications.cancelScheduledNotificationAsync(id); } catch {} }
}

const NIGHT_REVIEW_ID = 'aimzo-night-review';
/** Daily 9 PM night-review reminder; call with false to remove it. */
export async function setNightReviewReminder(on: boolean) {
  try {
    await Notifications.cancelScheduledNotificationAsync(NIGHT_REVIEW_ID).catch(() => {});
    if (!on) return;
    await ensureAlarmChannel();
    await Notifications.scheduleNotificationAsync({
      identifier: NIGHT_REVIEW_ID,
      content: { title: 'Aimzo — night review 🌙', body: 'Close the day: what got done, and tomorrow\'s first task.', sound: 'default' },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 21, minute: 0, channelId: ALARM_CHANNEL,
      },
    });
  } catch {}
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
