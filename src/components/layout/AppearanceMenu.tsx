'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Monitor, Moon, Settings2, Sun } from 'lucide-react';
import { ACCENTS, useGlassTheme, type AccentName, type ThemeMode } from '../theme/GlassTheme';
import { cn } from '@/lib/utils';

const iconBtn =
  'w-10 h-10 flex items-center justify-center rounded-xl text-[color:var(--ink)] bg-[color:var(--glass2)] border border-[color:var(--edge)] hover:bg-[color:var(--hover)] transition cursor-pointer flex-shrink-0';

/** App-bar appearance controls: a sun / moon button, and a settings button holding colour and mode choices. */
export function AppearanceMenu() {
  const { accent, setAccent, mode, setMode, isDark, toggleDark } = useGlassTheme();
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
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const modes: { id: ThemeMode; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'light', label: 'Light', Icon: Sun },
    { id: 'dark', label: 'Dark', Icon: Moon },
    { id: 'system', label: 'System', Icon: Monitor },
  ];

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
            className="absolute right-0 top-full mt-3 w-[250px] rounded-[18px] p-3.5 z-[60] border border-[color:var(--line)] bg-white dark:bg-[#1b2334]"
            style={{ boxShadow: 'var(--shadow)' }}
          >
            <div className="g-label mb-2">Colour</div>
            <div className="flex items-center justify-between px-1">
              {(Object.keys(ACCENTS) as AccentName[]).map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setAccent(name)}
                  aria-label={`${name} colour`}
                  aria-pressed={accent === name}
                  title={name[0].toUpperCase() + name.slice(1)}
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white cursor-pointer"
                  style={{ background: ACCENTS[name] }}
                >
                  {accent === name && <Check className="w-5 h-5" />}
                </button>
              ))}
            </div>

            <div className="g-label mt-4 mb-2">Mode</div>
            <div className="grid grid-cols-3 gap-1.5">
              {modes.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setMode(id)}
                  aria-pressed={mode === id}
                  className={cn(
                    'min-h-[52px] rounded-xl border flex flex-col items-center justify-center gap-1 text-[12px] font-semibold cursor-pointer',
                    mode === id
                      ? 'bg-[color:var(--acc)] text-white border-transparent'
                      : 'border-[color:var(--line)] text-[color:var(--ink)] hover:bg-[color:var(--hover)]'
                  )}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
