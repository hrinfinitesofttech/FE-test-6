'use client';

import React from 'react';

export function ProgressBar({ value, tone = 'brand' }: { value: number; tone?: 'brand' | 'green' | 'red' }) {
  const color = tone === 'green' ? 'bg-emerald-500' : tone === 'red' ? 'bg-red-500' : 'bg-crm-brand-700';
  return (
    <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
      <div className={`h-full ${color}`} style={{ width: `${Math.max(0, Math.min(100, value || 0))}%` }} />
    </div>
  );
}

export const fmtKg = (n: any) => `${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 1 })} kg`;
export const fmtMoney = (n: any) =>
  `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
export const fmtWhen = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? String(iso) : d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
};

export const errText = (e: any, fallback = 'Something went wrong') =>
  e?.data?.error || e?.data?.detail ||
  (e?.data && typeof e.data === 'object' ? Object.entries(e.data).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join(' | ') : '') ||
  e?.message || fallback;

export const inputCls =
  'w-full px-3 py-2 bg-white border border-[color:var(--crm-border-default)] rounded-lg text-xs text-[color:var(--crm-text-primary)] focus:outline-none focus:ring-2 focus:ring-crm-brand-700/30';
export const labelCls = 'block text-[11px] font-semibold text-[color:var(--crm-text-secondary)] mb-1';
export const btnPrimary =
  'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-crm-brand-700 text-white text-xs font-semibold hover:bg-crm-brand-800 disabled:opacity-50 transition';
export const btnGhost =
  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[color:var(--crm-border-default)] bg-white text-[color:var(--crm-text-primary)] text-xs font-semibold hover:bg-[color:var(--crm-surface-subtle)] disabled:opacity-50 transition';
export const cardCls = 'bg-white rounded-2xl border border-[color:var(--crm-border-default)] shadow-sm';
export const thCls = 'p-3 text-left font-mono text-[11px] uppercase tracking-wider text-[color:var(--crm-text-secondary)]';
