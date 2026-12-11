'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_THEME, THEMES, THEME_ORDER, THEME_STORAGE_KEY, applyTheme, readStoredTheme, type AccentName, type StoredTheme, type ThemeName } from '@/lib/theme';

export { readStoredTheme };

interface ThemeCtx {
  theme: ThemeName;
  accent: AccentName;
  isGlass: boolean;
  setTheme: (t: ThemeName) => void;
  setAccent: (a: AccentName) => void;
  saveSidebarCollapsed: (v: boolean) => void;
}

const Ctx = createContext<ThemeCtx | null>(null);

export function useGlassTheme() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useGlassTheme must be used inside GlassThemeProvider');
  return c;
}

const save = (v: StoredTheme) => {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(v));
  } catch {
    /* storage unavailable */
  }
};

export function GlassThemeProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<StoredTheme>(DEFAULT_THEME);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setState(readStoredTheme());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) applyTheme(state.theme, state.accent);
  }, [loaded, state.theme, state.accent]);

  // read, save, then set: no side effects inside a state updater (React may run updaters twice)
  const update = useCallback((patch: (cur: StoredTheme) => Partial<StoredTheme>) => {
    const cur = readStoredTheme();
    const next = { ...cur, ...patch(cur) };
    save(next);
    setState(next);
  }, []);

  // Ctrl / Cmd + Shift + L cycles through the themes
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        update((c) => ({ theme: THEME_ORDER[(THEME_ORDER.indexOf(c.theme) + 1) % THEME_ORDER.length] }));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [update]);

  const saveSidebarCollapsed = useCallback(
    (v: boolean) => {
      if (readStoredTheme().sidebarCollapsed !== v) update(() => ({ sidebarCollapsed: v }));
    },
    [update]
  );

  const value = useMemo<ThemeCtx>(
    () => ({
      theme: state.theme,
      accent: state.accent,
      isGlass: THEMES[state.theme].glass,
      setTheme: (theme) => update(() => ({ theme })),
      setAccent: (accent) => update(() => ({ accent })),
      saveSidebarCollapsed,
    }),
    [state, update, saveSidebarCollapsed]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Four soft colour orbs drifting around the screen corners (only visible in the glass themes). */
export function GlassAmbientBackground() {
  return (
    <div className="glass-ambient" aria-hidden>
      <span />
      <span />
      <span />
      <span />
    </div>
  );
}
