'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../../../lib/apiClient';
import { toast } from '../../../context/ToastContext';
import NumberInput from '../../common/NumberInput';
import { ERPModal } from '../../ui/ERPModal';
import { btnGhost, btnPrimary, cardCls, errText, inputCls, labelCls, thCls } from '../common';

export const BASE = '/nesting/job-work';
export const PROCESSES = ['Laser Cutting', 'Plasma Cutting', 'Shearing', 'Bending', 'Rolling', 'Drilling', 'Machining', 'Welding', 'Galvanizing', 'Painting', 'Other'];
export const today = () => new Date().toLocaleDateString('en-CA');

export const STATUS: Record<string, [string, string]> = {
  pending: ['Waiting approval', 'bg-amber-100 text-amber-800'], approved: ['Approved', 'bg-sky-100 text-sky-800'],
  rejected: ['Rejected', 'bg-rose-100 text-rose-800'], ordered: ['Order placed', 'bg-emerald-100 text-emerald-800'],
  open: ['Not sent yet', 'bg-slate-100 text-slate-700'], with_vendor: ['With vendor', 'bg-amber-100 text-amber-800'],
  part_received: ['Partly received', 'bg-sky-100 text-sky-800'], completed: ['Completed', 'bg-emerald-100 text-emerald-800'],
  cancelled: ['Cancelled', 'bg-rose-100 text-rose-800'], paid: ['Paid', 'bg-emerald-100 text-emerald-800'],
  unpaid: ['To be paid', 'bg-amber-100 text-amber-800'], active: ['Active', 'bg-emerald-100 text-emerald-800'], inactive: ['Inactive', 'bg-slate-100 text-slate-600'],
};
export const Chip = ({ value }: { value: string }) => (
  <span className={`px-2 py-0.5 rounded-md font-bold whitespace-nowrap ${STATUS[value]?.[1] || 'bg-slate-100'}`}>{STATUS[value]?.[0] || value}</span>
);

/** Load one job work list; `problem` explains why it is empty when the server cannot give it. */
export function useList(path: string) {
  const [rows, setRows] = useState<any[] | null>(null);
  const [problem, setProblem] = useState('');
  const load = useCallback(async () => {
    try {
      const data: any = await api.get(`${BASE}/${path}`);
      setRows(Array.isArray(data) ? data : data?.results || []);
      setProblem('');
    } catch (e: any) {
      setProblem(e?.status === 404 ? 'Job Work needs the server update (backend deploy) before it works.' : errText(e, 'Could not load the data'));
    }
  }, [path]);
  useEffect(() => { load(); }, [load]);
  return { rows, problem, load };
}

export function Table({ head, rows, empty, children }: { head: string[]; rows: any[] | null; empty: string; children: React.ReactNode }) {
  return (
    <div className={`${cardCls} overflow-x-auto`}>
      <table className="w-full text-xs">
        <thead><tr>{head.map((h) => <th key={h} className={thCls}>{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-100 [&_td]:p-3 [&_td]:align-top">
          {rows === null && <tr><td colSpan={head.length} className="text-center text-slate-500">Loading…</td></tr>}
          {rows?.length === 0 && <tr><td colSpan={head.length} className="text-center text-slate-500">{empty}</td></tr>}
          {children}
        </tbody>
      </table>
    </div>
  );
}

export function Header({ title, hint, problem, action }: { title: string; hint: string; problem?: string; action?: React.ReactNode }) {
  return (
    <>
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl font-black text-[color:var(--crm-text-primary)]">{title}</h1>
          <p className="text-xs text-[color:var(--crm-text-secondary)]">{hint}</p>
        </div>
        {action}
      </div>
      {problem && <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 p-3 rounded-xl">{problem}</p>}
    </>
  );
}

export const Field = ({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) => (
  <label className={`block ${wide ? 'sm:col-span-2' : ''}`}><span className={labelCls}>{label}</span>{children}</label>
);

/** A dialog with a Save button that posts, reports errors from the server and closes on success. */
export function FormModal({ title, onClose, onSave, children }: { title: string; onClose: () => void; onSave: () => Promise<any>; children: React.ReactNode }) {
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await onSave();
      toast.success('Saved');
      onClose();
    } catch (e: any) {
      const d = e?.data;
      const detail = d && typeof d === 'object' && !d.error
        ? Object.entries(d).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : v}`).join(' · ')
        : errText(e);
      toast.error(detail);
    } finally {
      setBusy(false);
    }
  };
  return (
    <ERPModal isOpen onClose={onClose} title={title} size="3xl"
      footer={<div className="flex justify-end gap-2"><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></div>}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{children}</div>
    </ERPModal>
  );
}

export interface Line { name: string; qty: number | string; unit: string; rate?: number | string }
export const blankLine = (): Line => ({ name: '', qty: '', unit: 'Nos', rate: '' });

export function LinesEditor({ lines, onChange, withRate }: { lines: Line[]; onChange: (l: Line[]) => void; withRate?: boolean }) {
  const set = (i: number, key: keyof Line, value: string) => onChange(lines.map((l, n) => (n === i ? { ...l, [key]: value } : l)));
  return (
    <div className="sm:col-span-2 space-y-2">
      <span className={labelCls}>Items * {withRate ? '(name, quantity, unit, rate per unit)' : '(name, quantity, unit)'}</span>
      {lines.map((l, i) => (
        <div key={i} className="flex gap-2 items-center">
          <input aria-label="Item name" className={`${inputCls} flex-1`} placeholder="Part / material" value={l.name} onChange={(e) => set(i, 'name', e.target.value)} />
          <NumberInput aria-label="Item quantity" min={0} step="any" value={l.qty} onValue={(v) => set(i, 'qty', v)} className={`${inputCls} w-24 text-right`} />
          <select aria-label="Unit" className={`${inputCls} w-24`} value={l.unit} onChange={(e) => set(i, 'unit', e.target.value)}>
            {['Nos', 'Kg', 'Meter', 'Sheet', 'Set'].map((u) => <option key={u}>{u}</option>)}
          </select>
          {withRate && <NumberInput aria-label="Item rate" min={0} step="any" value={l.rate ?? ''} onValue={(v) => set(i, 'rate', v)} className={`${inputCls} w-28 text-right`} title="Rate per unit (₹)" />}
          <button type="button" aria-label="Remove item" disabled={lines.length === 1} onClick={() => onChange(lines.filter((_, n) => n !== i))} className="p-1.5 text-rose-500 disabled:opacity-30"><Trash2 className="w-4 h-4" /></button>
        </div>
      ))}
      <button type="button" className={btnGhost} onClick={() => onChange([...lines, blankLine()])}><Plus className="w-3.5 h-3.5" /> Add item</button>
    </div>
  );
}

export const itemsText = (items: any[]) => (items || []).map((i) => `${i.name} — ${i.qty} ${i.unit || ''}`).join(', ');

export function downloadCsv(name: string, rows: (string | number)[][]) {
  const text = '﻿' + rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
