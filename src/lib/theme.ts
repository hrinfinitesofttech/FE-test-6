/**
 * THE single source of truth for themes and accent colours.
 * Surface tokens for each theme live in src/app/globals.css ("THEME TOKENS"), keyed by the
 * attributes set here: html.dark, html[data-glass="true"] and the --acc variable.
 */
export const ACCENTS = {
  blue: { label: 'Blue', hex: '#0B67C9' },
  violet: { label: 'Violet', hex: '#6D4AE0' },
  rose: { label: 'Rose', hex: '#C2306B' },
  teal: { label: 'Teal', hex: '#0F766E' },
  gold: { label: 'Gold', hex: '#9A7009' },
  emerald: { label: 'Emerald', hex: '#15803D' },
  orange: { label: 'Orange', hex: '#C2500B' },
} as const;

export type AccentName = keyof typeof ACCENTS;

export const THEMES = {
  light: { label: 'Light', dark: false, glass: false },
  dark: { label: 'Dark', dark: true, glass: false },
  'glass-light': { label: 'Glass Light', dark: false, glass: true },
  'glass-dark': { label: 'Glass Dark', dark: true, glass: true },
} as const;

export type ThemeName = keyof typeof THEMES;

export const THEME_ORDER = Object.keys(THEMES) as ThemeName[];
export const THEME_STORAGE_KEY = 'uma-theme';

export interface StoredTheme {
  theme: ThemeName;
  accent: AccentName;
  sidebarCollapsed: boolean;
  /** 2 = saved after the sidebar became closed by default */
  v: 2;
}

export const DEFAULT_THEME: StoredTheme = { theme: 'glass-light', accent: 'blue', sidebarCollapsed: true, v: 2 };

export function readStoredTheme(): StoredTheme {
  if (typeof window === 'undefined') return DEFAULT_THEME;
  try {
    const p = JSON.parse(localStorage.getItem(THEME_STORAGE_KEY) || '{}');
    // older saves only had { mode: 'light' | 'dark' | 'system' }
    const theme: ThemeName = p.theme in THEMES ? p.theme : p.mode === 'dark' ? 'glass-dark' : DEFAULT_THEME.theme;
    return {
      theme,
      accent: p.accent in ACCENTS ? p.accent : DEFAULT_THEME.accent,
      sidebarCollapsed: p.v === 2 ? !!p.sidebarCollapsed : DEFAULT_THEME.sidebarCollapsed,
      v: 2,
    };
  } catch {
    return DEFAULT_THEME;
  }
}

export function applyTheme(theme: ThemeName, accent: AccentName) {
  const r = document.documentElement;
  const t = THEMES[theme];
  r.classList.toggle('dark', t.dark);
  r.setAttribute('data-theme', theme);
  r.setAttribute('data-glass', String(t.glass));
  r.style.setProperty('--acc', ACCENTS[accent].hex);
}

/** Inline script that runs before the first paint, so the page never flashes the wrong theme. */
export const THEME_BOOT_SCRIPT = `(function(){try{var T=${JSON.stringify(THEMES)},A=${JSON.stringify(ACCENTS)};var p=JSON.parse(localStorage.getItem('${THEME_STORAGE_KEY}')||'{}');var n=T[p.theme]?p.theme:(p.mode==='dark'?'glass-dark':'${DEFAULT_THEME.theme}');var a=A[p.accent]?p.accent:'${DEFAULT_THEME.accent}';var r=document.documentElement;r.classList.toggle('dark',T[n].dark);r.setAttribute('data-theme',n);r.setAttribute('data-glass',String(T[n].glass));r.style.setProperty('--acc',A[a].hex);}catch(e){}})();`;
