'use client';

/**
 * Small building blocks shared by the finance screens: money formatting, API helpers, tabs, stat tiles,
 * a plain data table, a form modal driven by a field list, and CrudTable (list + add / edit / delete for one resource).
 */
import { usePagePerms } from '@/lib/usePagePerms';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import { request } from '../../lib/apiClient';
import { toast } from '../../context/ToastContext';
import { NumInput } from '@/components/ui/NumInput';
import { UmaLoader } from '@/components/common/UmaLoader';

export const card = 'bg-white border border-[color:var(--crm-border-default)] rounded-2xl';
export const inputCls = 'px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-200 w-full';
export const btn = 'px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
export const btnPrimary = 'px-3 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
export const btnDanger = 'px-3 py-2 rounded-xl border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-50 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50';

export const inr = (v: any, dash = false) => {
  const n = Number(v);
  if (!isFinite(n) || (dash && n === 0)) return dash ? '—' : '0.00';
  return n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};
export const today = () => new Date().toISOString().slice(0, 10);
export const thisMonth = () => new Date().toISOString().slice(0, 7);
export const fyOf = (d = new Date()) => { const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; return `${y}-${String(y + 1).slice(2)}`; };
export const fmtDate = (d?: string | null) => (d ? String(d).slice(0, 10).split('-').reverse().join('-') : '—');

export const errText = (e: any, fallback = 'Something went wrong') => {
  const d = e?.data;
  if (d) {
    if (typeof d === 'string') return d.slice(0, 200);
    if (d.error) return String(d.error);
    if (d.detail) return String(d.detail);
    const first = Object.entries(d)[0];
    if (first) return `${first[0]}: ${Array.isArray(first[1]) ? first[1][0] : first[1]}`;
  }
  return e?.message || fallback;
};

export const api = {
  get: <T = any,>(path: string) => request<T>(`/accounting${path}`, {}, true),
  post: <T = any,>(path: string, body: any = {}) => request<T>(`/accounting${path}`, { method: 'POST', body: JSON.stringify(body) }),
  patch: <T = any,>(path: string, body: any = {}) => request<T>(`/accounting${path}`, { method: 'PATCH', body: JSON.stringify(body) }),
  del: <T = any,>(path: string) => request<T>(`/accounting${path}`, { method: 'DELETE' }),
};
export const asList = (r: any): any[] => (Array.isArray(r) ? r : r?.results || []);

/** run an API call, toast the result; returns the data or undefined */
export async function act<T = any>(fn: () => Promise<T>, ok?: string | ((r: T) => string)): Promise<T | undefined> {
  try {
    const r = await fn();
    if (ok) toast.success(typeof ok === 'function' ? ok(r) : ok);
    return r;
  } catch (e) {
    toast.error(errText(e));
    return undefined;
  }
}

export function useLoad<T = any>(loader: () => Promise<T>, deps: any[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    setLoading(true); setError('');
    try { setData(await loader()); } catch (e) { setError(errText(e, 'Could not load')); } finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { reload(); }, [reload]);
  return { data, loading, error, reload, setData };
}

export function Loading() {
  return <div className="p-10 text-center text-xs text-slate-500 flex items-center justify-center gap-2"><UmaLoader variant="block" /></div>;
}
export function ErrorBox({ msg, retry }: { msg: string; retry?: () => void }) {
  return <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center justify-between gap-3"><span>{msg}</span>{retry && <button className={btn} onClick={retry}>Retry</button>}</div>;
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className={`${card} p-5 flex flex-wrap items-center justify-between gap-3 print:hidden`}>
      <div className="min-w-0"><h1 className="text-xl font-extrabold">{title}</h1>{subtitle && <p className="text-xs text-[color:var(--crm-text-secondary)] mt-0.5">{subtitle}</p>}</div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

export function Tabs({ tabs, value, onChange }: { tabs: { key: string; label: string; badge?: string | number }[]; value: string; onChange: (k: string) => void }) {
  return (
    <div className={`${card} p-2 flex flex-wrap gap-1 print:hidden`} role="tablist">
      {tabs.map((t) => (
        <button key={t.key} role="tab" aria-selected={value === t.key} onClick={() => onChange(t.key)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border ${value === t.key ? 'bg-blue-50 text-blue-800 border-blue-200' : 'border-transparent text-slate-600 hover:bg-slate-50'}`}>
          {t.label}{t.badge !== undefined && t.badge !== '' && <span className="ml-1.5 px-1.5 rounded-full bg-slate-100 text-slate-600 font-mono text-[10px]">{t.badge}</span>}
        </button>
      ))}
    </div>
  );
}

export function Stat({ label, value, sub, tone = 'default' }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: 'default' | 'good' | 'bad' | 'warn' }) {
  const color = { default: 'text-slate-900', good: 'text-emerald-700', bad: 'text-rose-700', warn: 'text-amber-700' }[tone];
  return (
    <div className={`${card} p-4`}>
      <div className="text-[11px] font-semibold text-slate-500">{label}</div>
      <div className={`text-lg font-extrabold font-mono mt-0.5 ${color}`}>{value}</div>
      {sub && <div className="text-[10px] text-slate-500 mt-0.5">{sub}</div>}
    </div>
  );
}

export type Col = { key: string; label: string; money?: boolean; right?: boolean; render?: (row: any) => React.ReactNode; width?: string };

export function DataTable({ cols, rows, empty = 'No records.', footer, onRow }: { cols: Col[]; rows: any[]; empty?: string; footer?: Record<string, any>; onRow?: (r: any) => void }) {
  return (
    <div className={`${card} overflow-x-auto`}>
      <table className="w-full text-xs">
        <thead><tr className="bg-slate-50 text-left text-slate-500">{cols.map((c) => <th key={c.key} className={`px-3 py-2 font-bold whitespace-nowrap ${c.right || c.money ? 'text-right' : ''}`}>{c.label}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id ?? i} className={`border-t border-slate-100 ${onRow ? 'hover:bg-slate-50 cursor-pointer' : ''}`} onClick={onRow ? () => onRow(r) : undefined}>
              {cols.map((c) => (
                <td key={c.key} className={`px-3 py-2 ${c.money || c.right ? 'text-right font-mono' : ''}`}>{c.render ? c.render(r) : c.money ? inr(r[c.key]) : (r[c.key] ?? '—') === '' ? '—' : String(r[c.key] ?? '—')}</td>
              ))}
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={cols.length} className="p-8 text-center text-slate-400">{empty}</td></tr>}
          {footer && rows.length > 0 && (
            <tr className="border-t-2 border-slate-300 bg-slate-50 font-extrabold">
              {cols.map((c, i) => <td key={c.key} className={`px-3 py-2 ${c.money || c.right ? 'text-right font-mono' : ''}`}>{i === 0 && !(c.key in footer) ? 'Total' : c.key in footer ? (c.money ? inr(footer[c.key]) : footer[c.key]) : ''}</td>)}
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export type Field = {
  key: string; label: string; type?: 'text' | 'number' | 'date' | 'select' | 'textarea' | 'checkbox' | 'email' | 'password';
  options?: { value: string; label: string }[] | string[]; required?: boolean; placeholder?: string; hint?: string; span?: 1 | 2;
  readOnly?: boolean; show?: (v: any) => boolean;
};

export function FormModal({ title, fields, initial, onSubmit, onClose, submitLabel = 'Save', busy }: {
  title: string; fields: Field[]; initial?: any; onSubmit: (v: any) => void | Promise<void>; onClose: () => void; submitLabel?: string; busy?: boolean;
}) {
  const [v, setV] = useState<any>(() => {
    const base: any = {};
    fields.forEach((f) => { base[f.key] = initial?.[f.key] ?? (f.type === 'checkbox' ? false : f.type === 'date' && !f.readOnly && initial === undefined ? '' : ''); });
    return { ...base, ...(initial || {}) };
  });
  const set = (k: string, val: any) => setV((p: any) => ({ ...p, [k]: val }));
  const missing = fields.filter((f) => f.required && (f.show ? f.show(v) : true) && (v[f.key] === '' || v[f.key] === null || v[f.key] === undefined));
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <form className="bg-white rounded-2xl shadow-xl w-full max-w-2xl p-5 space-y-3 max-h-[92vh] overflow-y-auto"
        onSubmit={(e) => { e.preventDefault(); if (missing.length) { toast.error(`Please fill: ${missing.map((m) => m.label).join(', ')}`); return; }
          // an empty optional number is simply not sent, an empty optional date is sent as null (the server would reject '')
          const clean: any = { ...v };
          fields.forEach((f) => { if (f.type === 'number' && clean[f.key] === '') delete clean[f.key]; if (f.type === 'date' && clean[f.key] === '') clean[f.key] = null; });
          onSubmit(clean); }}>
        <div className="flex items-center justify-between"><h2 className="font-extrabold">{title}</h2><button type="button" className={btn} onClick={onClose} aria-label="Close"><X className="w-3.5 h-3.5" /></button></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {fields.filter((f) => (f.show ? f.show(v) : true)).map((f) => {
            const opts = (f.options || []).map((o: any) => (typeof o === 'string' ? { value: o, label: o } : o));
            const cls = f.span === 2 || f.type === 'textarea' ? 'sm:col-span-2' : '';
            return (
              <label key={f.key} className={`block text-xs font-semibold ${cls}`}>
                <span>{f.label}{f.required && <span className="text-rose-600"> *</span>}</span>
                {f.type === 'select' ? (
                  <select className={`${inputCls} mt-1`} value={v[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} disabled={f.readOnly}>
                    <option value="">Select…</option>{opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                ) : f.type === 'textarea' ? (
                  <textarea className={`${inputCls} mt-1`} rows={3} value={v[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} placeholder={f.placeholder} readOnly={f.readOnly} />
                ) : f.type === 'checkbox' ? (
                  <span className="mt-2 flex items-center gap-2 font-normal"><input type="checkbox" checked={!!v[f.key]} onChange={(e) => set(f.key, e.target.checked)} /> {f.hint}</span>
                ) : (
                  <NumInput type={f.type || 'text'} step={f.type === 'number' ? 'any' : undefined} className={`${inputCls} mt-1`} value={v[f.key] ?? ''} placeholder={f.placeholder} readOnly={f.readOnly} autoComplete={f.type === 'password' ? 'new-password' : undefined}
                    onChange={(e) => set(f.key, f.type === 'number' ? e.target.value : e.target.value)} />
                )}
                {f.hint && f.type !== 'checkbox' && <span className="block text-[10px] font-normal text-slate-500 mt-0.5">{f.hint}</span>}
              </label>
            );
          })}
        </div>
        <div className="flex justify-end gap-2 pt-1"><button type="button" className={btn} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={busy}>{busy ? 'Saving…' : submitLabel}</button></div>
      </form>
    </div>
  );
}

/** List + Add / Edit / Delete for one REST resource under /accounting. `extra` renders extra row buttons. */
export function CrudTable({ path, cols, fields, title, defaults, query = '', canDelete = true, canEdit = true, addLabel = 'Add', extra, beforeSave, footer, empty }: {
  path: string; cols: Col[]; fields: Field[]; title: string; defaults?: any; query?: string; canDelete?: boolean; canEdit?: boolean; addLabel?: string;
  extra?: (row: any, reload: () => void) => React.ReactNode; beforeSave?: (v: any) => any; footer?: (rows: any[]) => Record<string, any>; empty?: string;
}) {
  const { data, loading, error, reload } = useLoad(async () => asList(await api.get(`${path}/${query}`)), [path, query]);
  const [editing, setEditing] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);
  const rows = data || [];
  const perms = usePagePerms();

  const save = async (v: any) => {
    setBusy(true);
    const body = beforeSave ? beforeSave(v) : v;
    const isNew = !editing?.id;
    const r = await act(() => (isNew ? api.post(`${path}/`, body) : api.patch(`${path}/${editing.id}/`, body)), isNew ? 'Saved' : 'Updated');
    setBusy(false);
    if (r) { setEditing(null); reload(); }
  };
  const remove = async (row: any) => {
    if (!window.confirm('Delete this record? It can be restored from Deleted Records.')) return;
    if (await act(() => api.del(`${path}/${row.id}/`), 'Deleted')) reload();
  };
  const allCols: Col[] = [...cols, { key: '_act', label: '', right: true, render: (r) => (
    <span className="whitespace-nowrap inline-flex gap-1">
      {extra?.(r, reload)}
      {canEdit && perms.edit && <button className={btn} onClick={() => setEditing(r)} aria-label="Edit"><Pencil className="w-3 h-3" /></button>}
      {canDelete && perms.delete && <button className={btnDanger} onClick={() => remove(r)} aria-label="Delete"><Trash2 className="w-3 h-3" /></button>}
    </span>) }];
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between"><h2 className="text-sm font-extrabold">{title} <span className="text-slate-400 font-mono text-xs">({rows.length})</span></h2>
        {perms.create && <button className={btnPrimary} onClick={() => setEditing({ ...(defaults || {}) })}><Plus className="w-3.5 h-3.5" /> {addLabel}</button>}</div>
      {loading ? <Loading /> : error ? <ErrorBox msg={error} retry={reload} /> : <DataTable cols={allCols} rows={rows} footer={footer?.(rows)} empty={empty} />}
      {editing && <FormModal title={editing.id ? `Edit ${title}` : `${addLabel} ${title}`} fields={fields} initial={editing} onSubmit={save} onClose={() => setEditing(null)} busy={busy} />}
    </div>
  );
}

/** month input (YYYY-MM) with previous / next */
export function MonthPick({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const shift = (n: number) => { const [y, m] = value.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); onChange(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); };
  return (
    <span className="inline-flex items-center gap-1">
      <button className={btn} onClick={() => shift(-1)} aria-label="Previous month">‹</button>
      <input type="month" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} className={`${inputCls} !w-auto`} aria-label="Month" />
      <button className={btn} onClick={() => shift(1)} aria-label="Next month">›</button>
    </span>
  );
}

export function downloadCsv(name: string, rows: any[][]) {
  const cell = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const blob = new Blob(['﻿' + rows.map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function downloadJson(name: string, data: any) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function useDebounced<T>(v: T, ms = 300) {
  const [d, setD] = useState(v);
  useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t); }, [v, ms]);
  return d;
}
export { useMemo };
