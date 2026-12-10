'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Moon, Settings2, Sun } from 'lucide-react';
import { useGlassTheme } from '../theme/GlassTheme';
import { ACCENTS, THEMES, THEME_ORDER, type AccentName } from '@/lib/theme';
import { cn } from '@/lib/utils';

const iconBtn =
  'w-10 h-10 flex items-center justify-center rounded-xl text-[color:var(--ink)] bg-[color:var(--glass2)] border border-[color:var(--edge)] hover:bg-[color:var(--hover)] transition cursor-pointer flex-shrink-0';

/** App-bar appearance controls: a sun / moon button, and a settings button holding colour and mode choices. */
export function AppearanceMenu() {
  const { accent, setAccent, theme, setTheme, isDark, toggleDark } = useGlassTheme();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={toggleDark}
        className={cn(iconBtn, 'max-sm:hidden')}
        aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        title={isDark ? 'Light mode' : 'Dark mode'}
      >
        {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
      </button>

      <div ref={wrapRef} className="relative">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={iconBtn}
          aria-label="Appearance settings"
          aria-haspopup="dialog"
          aria-expanded={open}
          title="Appearance settings"
        >
          <Settings2 className="w-5 h-5" />
        </button>

        {open && (
          <div
            role="dialog"
            aria-label="Appearance settings"
            className="absolute right-0 top-full mt-3 w-[272px] rounded-[18px] p-3.5 z-[60] border border-[color:var(--line)] bg-white dark:bg-[#1b2334]"
            style={{ boxShadow: 'var(--shadow)' }}
          >
            <div className="g-label mb-2">Theme</div>
            <div className="grid grid-cols-2 gap-1.5">
              {THEME_ORDER.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setTheme(name)}
                  aria-pressed={theme === name}
                  className={cn(
                    'min-h-[38px] px-2 rounded-xl border flex items-center justify-center gap-1.5 text-[12px] font-semibold whitespace-nowrap cursor-pointer',
                    theme === name ? 'bg-[color:var(--acc)] text-white border-transparent' : 'border-[color:var(--line)] text-[color:var(--ink)] hover:bg-[color:var(--hover)]'
                  )}
                >
                  {THEMES[name].dark ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                  {THEMES[name].label}
                </button>
              ))}
            </div>
            <div className="text-[11px] text-[color:var(--muted)] mt-1">Ctrl + Shift + L changes theme</div>

            <div className="g-label mt-3 mb-2">Accent colour</div>
            <div className="flex flex-wrap items-center gap-2">
              {(Object.keys(ACCENTS) as AccentName[]).map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setAccent(name)}
                  aria-label={`${ACCENTS[name].label} accent`}
                  aria-pressed={accent === name}
                  title={ACCENTS[name].label}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white cursor-pointer"
                  style={{ background: ACCENTS[name].hex }}
                >
                  {accent === name && <Check className="w-4 h-4" />}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
