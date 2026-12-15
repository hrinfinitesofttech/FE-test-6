/**
 * THE single source of truth for themes and accent colours.
 * Surface tokens for each theme live in src/app/globals.css ("THEME TOKENS"), keyed by the
 * attributes set here: html[data-glass="true"] and the --acc variable. There is no dark mode.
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

/*
 * Every colour that follows the accent is worked out here, as plain rgb() values, instead of with CSS
 * color-mix(). Older browsers (e.g. Chrome 109, the last one for Windows 7) do not know color-mix():
 * there the whole brand scale was empty, so buttons showed white and the theme colour was missing.
 */
type RGB = [number, number, number];
const toRgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
const mixRgb = (a: RGB, b: RGB, share: number): RGB => a.map((v, i) => Math.round(v * share + b[i] * (1 - share))) as RGB;
const WHITE: RGB = [255, 255, 255];
const BLACK: RGB = [0, 0, 0];
const NIGHT: RGB = [11, 18, 32]; // #0b1220
// share of the accent in each step of the brand scale (the rest is white, or black for 800 / 900)
const SCALE: [number, RGB, number][] = [
  [50, WHITE, 0.08], [100, WHITE, 0.16], [200, WHITE, 0.28], [300, WHITE, 0.45], [400, WHITE, 0.62],
  [500, WHITE, 0.78], [600, WHITE, 0.9], [700, WHITE, 1], [800, BLACK, 0.8], [900, BLACK, 0.62],
];

/** CSS variables for one accent: --crm-brand-50…900 (+ "-rgb" parts for see-through use), --acc-rgb and mixed surfaces. */
export function accentVars(hex: string): Record<string, string> {
  const acc = toRgb(hex);
  const rgb = (c: RGB) => `rgb(${c.join(', ')})`;
  const vars: Record<string, string> = { '--acc': hex, '--acc-rgb': acc.join(', ') };
  for (const [step, other, share] of SCALE) {
    const c = mixRgb(acc, other, share);
    vars[`--crm-brand-${step}`] = rgb(c);
    vars[`--crm-brand-${step}-rgb`] = c.join(', ');
  }
  vars['--acc-head'] = rgb(mixRgb(acc, NIGHT, 0.86));   // table headers
  vars['--acc-deep'] = rgb(mixRgb(acc, NIGHT, 0.72));
  vars['--acc-night'] = rgb(mixRgb(acc, NIGHT, 0.38));
  vars['--acc-tint-12'] = rgb(mixRgb(acc, WHITE, 0.12));
  vars['--acc-tint-10'] = rgb(mixRgb(acc, WHITE, 0.1));
  vars['--acc-tint-9'] = rgb(mixRgb(acc, WHITE, 0.09));
  return vars;
}

const ACCENT_VARS = Object.fromEntries(Object.entries(ACCENTS).map(([k, v]) => [k, accentVars(v.hex)])) as Record<AccentName, Record<string, string>>;

export const THEMES = {
  light: { label: 'Light', glass: false },
  'glass-light': { label: 'Glass Light', glass: true },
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
    // a theme that no longer exists (the old dark ones) falls back to the default
    const theme: ThemeName = p.theme in THEMES ? p.theme : DEFAULT_THEME.theme;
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
  r.setAttribute('data-theme', theme);
  r.setAttribute('data-glass', String(t.glass));
  // "important" so these beat the stylesheet defaults
  for (const [k, v] of Object.entries(ACCENT_VARS[accent])) r.style.setProperty(k, v, 'important');
}

/** Inline script that runs before the first paint, so the page never flashes the wrong theme. */
export const THEME_BOOT_SCRIPT = `(function(){try{var T=${JSON.stringify(THEMES)},A=${JSON.stringify(ACCENT_VARS)};var p=JSON.parse(localStorage.getItem('${THEME_STORAGE_KEY}')||'{}');var n=T[p.theme]?p.theme:'${DEFAULT_THEME.theme}';var a=A[p.accent]?p.accent:'${DEFAULT_THEME.accent}';var r=document.documentElement;r.setAttribute('data-theme',n);r.setAttribute('data-glass',String(T[n].glass));for(var k in A[a])r.style.setProperty(k,A[a][k],'important');}catch(e){}})();`;
