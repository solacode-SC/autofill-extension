import type { Settings } from '../core/schema';

function darkenHex(hex: string, amount = 0.14): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#4c38d6';
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - amount)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - amount)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function hexToSoftRgba(hex: string, alpha = 0.14): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(91, 70, 232, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function resolveDarkMode(theme: Settings['theme']): boolean {
  if (theme === 'dark') return true;
  if (theme === 'light') return false;
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  );
}

export function applyThemeAndLocale(settings: Settings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const isDark = resolveDarkMode(settings.theme);
  root.classList.toggle('dark', isDark);

  const accent = settings.accent || '#5b46e8';
  root.style.setProperty('--af-accent', accent);
  root.style.setProperty('--af-accent-hover', darkenHex(accent));
  root.style.setProperty('--af-accent-soft', hexToSoftRgba(accent));

  root.lang = settings.language;
  root.dir = settings.language === 'ar' ? 'rtl' : 'ltr';
}

export const ACCENT_PRESETS = [
  { name: 'Electric Indigo', value: '#6366f1' },
  { name: 'Royal Violet', value: '#7c3aed' },
  { name: 'Fresh Mint', value: '#10b981' },
  { name: 'Coral Rose', value: '#f43f5e' },
  { name: 'Sky Cyan', value: '#0ea5e9' },
  { name: 'Warm Amber', value: '#f59e0b' },
];
