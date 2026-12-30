import { Settings } from './types';
export interface Theme {
  bg: string; surface: string; surface2: string; text: string; muted: string;
  accent: string; accent2: string; gold: string; danger: string; success: string; border: string; font: string | undefined;
}
export function getTheme(s: Settings): Theme {
  const font = s.font === 'serif' ? 'serif' : s.font === 'mono' ? 'monospace' : s.font === 'rounded' ? 'sans-serif' : undefined;
  if (s.theme === 'light') return {
    bg: '#f7f7f2', surface: '#ffffff', surface2: '#eef2ea', text: '#1c2430', muted: '#6b7686',
    accent: '#5b8c5a', accent2: '#7fb069', gold: '#c9a227', danger: '#d64545', success: '#3d9970', border: '#e2e6dd', font,
  };
  if (s.theme === 'dark') return {
    bg: '#0d0f1a', surface: '#171a2e', surface2: '#1f2340', text: '#eef0ff', muted: '#9aa3c7',
    accent: '#7c8cff', accent2: '#a5b4ff', gold: '#e8c15a', danger: '#ff6b6b', success: '#4ade80', border: '#2a2f52', font,
  };
  // "previous" theme: deep indigo + gold (Aimzo Anchor Y brand)
  return {
    bg: '#141736', surface: '#1e2247', surface2: '#282e5c', text: '#f2f3ff', muted: '#a8aede',
    accent: '#8b9bff', accent2: '#b7c2ff', gold: '#e8c15a', danger: '#ff7a7a', success: '#5ee0a0', border: '#333a70', font,
  };
}
