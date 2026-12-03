'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type ThemeMode = 'system' | 'light' | 'dark';
export type AccentName = 'blue' | 'violet' | 'rose' | 'teal';

export const ACCENTS: Record<AccentName, string> = {
  blue: '#0B67C9',
  violet: '#6D4AE0',
  rose: '#C2306B',
  teal: '#0F766E',
};

export const THEME_STORAGE_KEY = 'uma-theme';

export interface StoredTheme {
  mode: ThemeMode;
  accent: AccentName;
  sidebarCollapsed?: boolean;
}

const DEFAULTS: StoredTheme = { mode: 'system', accent: 'blue', sidebarCollapsed: false };

export function readStoredTheme(): StoredTheme {
  if (typeof window === 'undefined') return DEFAULTS;
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const p = JSON.parse(raw);
    return {
      mode: ['system', 'light', 'dark'].includes(p.mode) ? p.mode : DEFAULTS.mode,
      accent: p.accent in ACCENTS ? p.accent : DEFAULTS.accent,
      sidebarCollapsed: !!p.sidebarCollapsed,
    };
  } catch {
    return DEFAULTS;
  }
}

/** Inline script (runs before first paint) so the page never flashes the wrong theme. */
export const THEME_BOOT_SCRIPT = `(function(){try{var t=JSON.parse(localStorage.getItem('${THEME_STORAGE_KEY}')||'{}');var A=${JSON.stringify(
  ACCENTS
)};var m=t.mode||'system';var d=m==='dark'||(m==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.classList.toggle('dark',d);r.setAttribute('data-mode',d?'dark':'light');r.style.setProperty('--acc',A[t.accent]||A.blue);}catch(e){}})();`;

interface GlassThemeCtx {
  mode: ThemeMode;
  accent: AccentName;
  isDark: boolean;
  setMode: (m: ThemeMode) => void;
  setAccent: (a: AccentName) => void;
  toggleDark: () => void;
  sidebarCollapsedSaved: boolean;
  saveSidebarCollapsed: (v: boolean) => void;
}

const Ctx = createContext<GlassThemeCtx | null>(null);

export function useGlassTheme() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useGlassTheme must be used inside GlassThemeProvider');
  return c;
}

export function GlassThemeProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<StoredTheme>(DEFAULTS);
  const [systemDark, setSystemDark] = useState(false);

  // load the saved choice after mount (the boot script has already painted the right theme)
  useEffect(() => {
    setState(readStoredTheme());
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemDark(mq.matches);
    const on = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const isDark = state.mode === 'dark' || (state.mode === 'system' && systemDark);

  useEffect(() => {
    const r = document.documentElement;
    r.classList.toggle('dark', isDark);
    r.setAttribute('data-mode', isDark ? 'dark' : 'light');
    r.style.setProperty('--acc', ACCENTS[state.accent]);
  }, [isDark, state.accent]);

  const persist = useCallback((next: StoredTheme) => {
    setState(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable */
    }
  }, []);

  // stable identity (used in effect dependency lists) and a no-op when nothing changes
  const saveSidebarCollapsed = useCallback(
    (v: boolean) => {
      const cur = readStoredTheme();
      if (!!cur.sidebarCollapsed === v) return;
      persist({ ...cur, sidebarCollapsed: v });
    },
    [persist]
  );

  const value = useMemo<GlassThemeCtx>(
    () => ({
      mode: state.mode,
      accent: state.accent,
      isDark,
      setMode: (mode) => persist({ ...state, mode }),
      setAccent: (accent) => persist({ ...state, accent }),
      toggleDark: () => persist({ ...state, mode: isDark ? 'light' : 'dark' }),
      sidebarCollapsedSaved: !!state.sidebarCollapsed,
      saveSidebarCollapsed,
    }),
    [state, isDark, persist, saveSidebarCollapsed]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
