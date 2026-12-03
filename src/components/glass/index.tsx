'use client';

import React from 'react';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Floating glass panel. */
export function Pane({ className, children, ...rest }: React.HTMLAttributes<HTMLElement>) {
  return (
    <section className={cn('glass', className)} {...rest}>
      {children}
    </section>
  );
}

export type PillTone = 'ok' | 'wait' | 'info' | 'neutral';
export function GlassPill({ tone, children }: { tone: PillTone; children: React.ReactNode }) {
  return <span className={cn('g-pill', tone)}>{children}</span>;
}

export function GlassButton({
  variant = 'primary',
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' }) {
  return <button type="button" {...props} className={cn('g-btn', variant, 'disabled:opacity-50 disabled:cursor-not-allowed', className)} />;
}

export function SearchBox({
  value,
  onChange,
  placeholder,
  className,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  label?: string;
}) {
  return (
    <div className={cn('relative', className)}>
      <Search className="w-[18px] h-[18px] absolute left-3.5 top-1/2 -translate-y-1/2 text-[color:var(--muted)] pointer-events-none" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label || placeholder}
        className="g-input"
      />
    </div>
  );
}

/** 12px caps label over a 15px value. */
export function DetailCard({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('g-card', className)}>
      <div className="g-label">{label}</div>
      <div className="mt-1 text-[15px] font-medium text-[color:var(--ink)] break-words">{children}</div>
    </div>
  );
}

export function ProgressSteps({ steps, current }: { steps: { id: string; label: string }[]; current: number }) {
  return (
    <ol className="flex flex-wrap gap-2" aria-label="Progress">
      {steps.map((s, i) => (
        <li key={s.id} aria-current={i === current ? 'step' : undefined} className={cn('g-step', i < current && 'done', i === current && 'current')}>
          {s.label}
        </li>
      ))}
    </ol>
  );
}
