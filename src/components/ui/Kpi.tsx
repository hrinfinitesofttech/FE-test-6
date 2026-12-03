'use client';

import React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

export type Tone = 'default' | 'good' | 'warn' | 'danger' | 'info';

const TONE: Record<Tone, { icon: string; value: string; bar: string }> = {
  default: { icon: 'bg-slate-100 text-slate-600', value: 'text-slate-900', bar: 'bg-slate-300' },
  good: { icon: 'bg-emerald-50 text-emerald-700', value: 'text-slate-900', bar: 'bg-emerald-500' },
  warn: { icon: 'bg-amber-50 text-amber-700', value: 'text-amber-700', bar: 'bg-amber-500' },
  danger: { icon: 'bg-red-50 text-red-700', value: 'text-red-700', bar: 'bg-red-500' },
  info: { icon: 'bg-teal-50 text-teal-700', value: 'text-slate-900', bar: 'bg-teal-500' },
};

export interface KpiCardProps {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  tone?: Tone;
  href?: string;
  /** Show a skeleton instead of the value (data still syncing). */
  loading?: boolean;
}

/** Small KPI box: icon on the left, label over one line of value + context. Clickable when `href` is given. */
export function KpiCard({ label, value, hint, icon: Icon, tone = 'default', href, loading }: KpiCardProps) {
  const t = TONE[tone];
  const body = (
    <div className={cn('erp-card px-3 py-2 h-full flex items-center gap-2.5', href && 'erp-card-hover')}>
      {Icon && (
        <span className={cn('w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0', t.icon)}>
          <Icon className="w-4 h-4" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="text-[11.5px] font-semibold text-slate-500 truncate" title={label}>{label}</div>
        {loading ? (
          <div className="erp-skeleton h-5 w-20 mt-1" />
        ) : (
          <div className="flex items-baseline gap-2 min-w-0">
            <span className={cn('text-[18px] font-bold leading-tight erp-num whitespace-nowrap', t.value)} suppressHydrationWarning>
              {value}
            </span>
            {hint !== undefined && <span className="text-[11.5px] text-slate-500 truncate" suppressHydrationWarning>{hint}</span>}
          </div>
        )}
      </div>
    </div>
  );
  if (!href) return body;
  return (
    <Link href={href} prefetch={false} className="block min-w-0">
      {body}
    </Link>
  );
}

/** Titled card used for dashboard panels, tables and charts. */
export function Panel({
  title,
  subtitle,
  action,
  children,
  className,
  bodyClassName,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn('erp-card overflow-hidden', className)}>
      <header className="px-3.5 py-2 border-b border-[color:var(--crm-border-default)] flex items-center justify-between gap-3">
        <div className="min-w-0 flex items-baseline gap-2">
          <h3 className="text-[13.5px] font-semibold text-slate-900 whitespace-nowrap">{title}</h3>
          {subtitle && <p className="text-[11.5px] text-slate-500 truncate">{subtitle}</p>}
        </div>
        {action && <div className="flex-shrink-0">{action}</div>}
      </header>
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

/** Small coloured status pill (dot + label). */
export function StatusPill({ label, tone = 'default' }: { label: string; tone?: Tone }) {
  const map: Record<Tone, string> = {
    default: 'bg-slate-100 text-slate-700 border-slate-200',
    good: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    warn: 'bg-amber-50 text-amber-800 border-amber-200',
    danger: 'bg-red-50 text-red-800 border-red-200',
    info: 'bg-teal-50 text-teal-800 border-teal-200',
  };
  const dot: Record<Tone, string> = {
    default: 'bg-slate-400',
    good: 'bg-emerald-500',
    warn: 'bg-amber-500',
    danger: 'bg-red-500',
    info: 'bg-teal-500',
  };
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[11.5px] font-semibold whitespace-nowrap', map[tone])}>
      <span className={cn('w-1.5 h-1.5 rounded-full', dot[tone])} />
      {label}
    </span>
  );
}

/** Empty / unavailable state used inside panels. */
export function EmptyState({ icon: Icon, title, hint }: { icon?: React.ComponentType<{ className?: string }>; title: string; hint?: string }) {
  return (
    <div className="py-5 px-4 text-center">
      {Icon && (
        <div className="w-8 h-8 mx-auto mb-2 rounded-lg bg-slate-100 text-slate-400 flex items-center justify-center">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <div className="text-sm font-semibold text-slate-700">{title}</div>
      {hint && <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">{hint}</p>}
    </div>
  );
}

/**
 * Page title row used on every list / detail page: title + one-line description on the left,
 * the page's actions on the right. Replaces the old tinted banners.
 */
export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col sm:flex-row sm:items-center justify-between gap-3', className)}>
      <div className="min-w-0">
        <h1 className="text-xl font-semibold text-slate-900 tracking-tight truncate">{title}</h1>
        {description && <p className="text-xs text-slate-500 mt-0.5">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap flex-shrink-0">{actions}</div>}
    </div>
  );
}

export interface SummaryItem {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: Tone;
  href?: string;
}

/** One slim strip of numbers instead of a row of large KPI cards. */
export function SummaryStrip({ items }: { items: SummaryItem[] }) {
  const valueTone: Record<Tone, string> = {
    default: 'text-slate-900',
    good: 'text-emerald-700',
    warn: 'text-amber-700',
    danger: 'text-red-700',
    info: 'text-teal-700',
  };
  return (
    <div className="erp-summary erp-card px-1 py-2 flex flex-wrap items-stretch divide-x divide-slate-100">
      {items.map((it) => {
        const inner = (
          <div className="px-4 py-0.5 min-w-[120px]">
            <div className="text-[11.5px] font-medium text-slate-500">{it.label}</div>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className={cn('text-lg font-semibold erp-num', valueTone[it.tone || 'default'])} suppressHydrationWarning>
                {it.value}
              </span>
              {it.hint && <span className="text-[11.5px] text-slate-500 erp-num" suppressHydrationWarning>{it.hint}</span>}
            </div>
          </div>
        );
        return it.href ? (
          <Link key={it.label} href={it.href} prefetch={false} className="hover:bg-slate-50 rounded-md transition-colors">
            {inner}
          </Link>
        ) : (
          <div key={it.label}>{inner}</div>
        );
      })}
    </div>
  );
}
