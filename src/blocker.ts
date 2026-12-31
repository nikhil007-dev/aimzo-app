import { NativeModules, Platform } from 'react-native';
import { ScheduleBlock } from './types';

/**
 * JS side of the native AimzoBlocker module (Android): real app blocking
 * (Usage Access + overlay), scheduled blocks via exact alarms, and Do Not
 * Disturb control. Everything degrades gracefully when the native module
 * is absent (iOS / Expo Go): callers check `blockerAvailable`.
 */
const Native = NativeModules.AimzoBlocker as
  | {
      getStatus(): Promise<BlockerStatus>;
      getInstalledApps(): Promise<InstalledApp[]>;
      startBlocking(packages: string[], names: string[], endsAtMs: number, why: string, blockName: string): Promise<boolean>;
      stopBlocking(): Promise<boolean>;
      setSchedules(json: string): Promise<boolean>;
      setDnd(on: boolean): Promise<boolean>;
      openSettings(kind: string): void;
    }
  | undefined;

export interface BlockerStatus {
  usageAccess: boolean;
  overlay: boolean;
  dndAccess: boolean;
  dndOn: boolean;
  blocking: boolean;
  blockEndsAt: number;
}
export interface InstalledApp { name: string; packageName: string; }

export const blockerAvailable = Platform.OS === 'android' && !!Native;

export async function blockerStatus(): Promise<BlockerStatus | null> {
  if (!blockerAvailable) return null;
  try { return await Native!.getStatus(); } catch { return null; }
}

export async function installedApps(): Promise<InstalledApp[]> {
  if (!blockerAvailable) return [];
  try { return await Native!.getInstalledApps(); } catch { return []; }
}

export async function startNativeBlocking(
  packages: string[], names: string[], endsAt: number, why: string, blockName = '',
): Promise<boolean> {
  if (!blockerAvailable || packages.length === 0) return false;
  try { return await Native!.startBlocking(packages, names, endsAt, why, blockName); }
  catch { return false; }
}

export async function stopNativeBlocking(): Promise<void> {
  if (!blockerAvailable) return;
  try { await Native!.stopBlocking(); } catch {}
}

/** Push scheduled blocks to the native alarm scheduler (with packages). */
export async function syncSchedules(
  schedules: ScheduleBlock[], packagesFor: (apps: string[]) => string[], why: string,
): Promise<void> {
  if (!blockerAvailable) return;
  const json = JSON.stringify(schedules.map((b) => ({
    name: b.name, days: b.days, start: b.start, end: b.end, apps: b.apps,
    packages: packagesFor(b.apps), enabled: b.enabled, why,
  })));
  try { await Native!.setSchedules(json); } catch {}
}

/** Returns false when DND access has not been granted yet. */
export async function setDnd(on: boolean): Promise<boolean> {
  if (!blockerAvailable) return false;
  try { return await Native!.setDnd(on); } catch { return false; }
}

export function openBlockerSettings(kind: 'usage' | 'overlay' | 'dnd' | 'app') {
  if (blockerAvailable) Native!.openSettings(kind);
}

/** Well-known package names so name-only selections still block for real. */
export const KNOWN_PACKAGES: Record<string, string> = {
  instagram: 'com.instagram.android',
  youtube: 'com.google.android.youtube',
  whatsapp: 'com.whatsapp',
  x: 'com.twitter.android',
  'x / twitter': 'com.twitter.android',
  twitter: 'com.twitter.android',
  tiktok: 'com.zhiliaoapp.musically',
  reddit: 'com.reddit.frontpage',
  netflix: 'com.netflix.mediaclient',
  facebook: 'com.facebook.katana',
  snapchat: 'com.snapchat.android',
  telegram: 'org.telegram.messenger',
  chrome: 'com.android.chrome',
  browser: 'com.android.chrome',
  games: '',
};
export const packageForName = (name: string): string =>
  KNOWN_PACKAGES[name.trim().toLowerCase()] || '';
