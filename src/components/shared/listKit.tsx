'use client';

import React, { useState } from 'react';
import { toast } from '../../context/ToastContext';
import { ERPModal } from '../ui/ERPModal';
import { btnGhost, btnPrimary, cardCls, errText, labelCls, thCls } from './ui';
import { UmaLoader } from '@/components/common/UmaLoader';

export const today = () => new Date().toLocaleDateString('en-CA');

export function Table({ head, rows, empty, children }: { head: string[]; rows: any[] | null; empty: string; children: React.ReactNode }) {
  return (
    <div className={`${cardCls} overflow-x-auto`}>
      <table className="w-full text-xs">
        <thead><tr>{head.map((h) => <th key={h} className={thCls}>{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-100 [&_td]:p-3 [&_td]:align-top">
          {rows === null && <tr><td colSpan={head.length} className="text-center text-slate-500"><UmaLoader variant="block" /></td></tr>}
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
  <label className={`block ${wide ? 'sm:col-span-2 lg:col-span-3' : ''}`}><span className={labelCls}>{label}</span>{children}</label>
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">{children}</div>
    </ERPModal>
  );
}

export function downloadCsv(name: string, rows: (string | number)[][]) {
  const text = '\ufeff' + rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
