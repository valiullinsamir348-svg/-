export type ThemeId = 'indigo' | 'emerald' | 'burgundy' | 'amber';

export interface ThemeOption {
  id: ThemeId;
  label: string;
  description: string;
  sidebarHex: string;
  accentHex: string;
  canvasHex: string;
}

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'indigo',
    label: 'Индиго',
    description: 'Синий и небо',
    sidebarHex: '#172554',
    accentHex: '#1D4ED8',
    canvasHex: '#EEF3FC',
  },
  {
    id: 'emerald',
    label: 'Изумруд',
    description: 'Зелёный и янтарь',
    sidebarHex: '#064E3B',
    accentHex: '#047857',
    canvasHex: '#EBF7F1',
  },
  {
    id: 'burgundy',
    label: 'Бордо',
    description: 'Бордо и золото',
    sidebarHex: '#4C0519',
    accentHex: '#9F1239',
    canvasHex: '#FBF2F3',
  },
  {
    id: 'amber',
    label: 'Янтарь',
    description: 'Графит и янтарь',
    sidebarHex: '#1E293B',
    accentHex: '#B45309',
    canvasHex: '#FBF5EA',
  },
];

const THEME_STORAGE_KEY = 'sosh19_theme';

export function isThemeId(value: string | null): value is ThemeId {
  return value === 'indigo' || value === 'emerald' || value === 'burgundy' || value === 'amber';
}

export function loadTheme(): ThemeId {
  if (typeof window === 'undefined') return 'indigo';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeId(saved) ? saved : 'indigo';
  } catch {
    return 'indigo';
  }
}

export function applyTheme(theme: ThemeId): void {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage quota errors in restricted browsing contexts.
    }
  }
}

const WINTER_STORAGE_KEY = 'sosh19_winter_mode';

export function loadWinterMode(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const saved = window.localStorage.getItem(WINTER_STORAGE_KEY);
    if (saved === '0') return false;
    return true;
  } catch {
    return true;
  }
}

export function saveWinterMode(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WINTER_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage quota errors.
  }
}

