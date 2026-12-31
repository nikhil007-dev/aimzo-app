import { Appearance } from 'react-native';
import { Settings } from './types';

/**
 * Theme aligned to the approved web design (lyf-focus theme.css):
 * "previous" = system light/dark with the green accent, "light" = light
 * minimal, "dark" = dark. Gold/accent2 kept as field names for existing
 * screens; they map to the design's accent-bright / break colours.
 */
export interface Theme {
  bg: string; surface: string; surface2: string; text: string; muted: string;
  accent: string; accent2: string; gold: string; danger: string; success: string;
  border: string; font: string | undefined; textScale: number; dark: boolean;
}
export function getTheme(s: Settings): Theme {
  const font = s.font === 'serif' ? 'serif' : s.font === 'mono' ? 'monospace' : s.font === 'rounded' ? 'sans-serif' : undefined;
  const textScale = s.textScale || 1;
  const dark = s.theme === 'dark' || (s.theme === 'previous' && Appearance.getColorScheme() === 'dark');
  if (dark) return {
    bg: '#101112', surface: '#1a1b1d', surface2: '#232427', text: '#f4f4f5', muted: '#a1a1aa',
    accent: '#a8d97a', accent2: '#8fb8d8', gold: '#a8d97a', danger: '#e07a6b', success: '#a8d97a',
    border: '#26282b', font, textScale, dark,
  };
  if (s.theme === 'light') return {
    bg: '#ffffff', surface: '#fafaf8', surface2: '#f0f0ec', text: '#1c1c1a', muted: '#7a7a72',
    accent: '#5c8a4d', accent2: '#3e6b8f', gold: '#65a30d', danger: '#c0453a', success: '#5c8a4d',
    border: '#ececea', font, textScale, dark,
  };
  // previous (system light): warm off-white + deep green accent
  return {
    bg: '#f7f7f5', surface: '#ffffff', surface2: '#efefea', text: '#111113', muted: '#5f6066',
    accent: '#4a7a3a', accent2: '#3e6b8f', gold: '#65a30d', danger: '#c0453a', success: '#4a7a3a',
    border: '#e6e6e1', font, textScale, dark,
  };
}
