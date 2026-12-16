'use client';

import React, { useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, RefreshCw, Upload } from 'lucide-react';
import { api } from '../../lib/apiClient';
import { toast } from '../../context/ToastContext';
import { ERPModal } from '../ui/ERPModal';
import { btnGhost, btnPrimary } from '../shared/ui';

type Row = {
  row: number; action: 'new' | 'update' | 'error'; code: string; name: string; category: string; subCategory?: string;
  variant?: string; fullName?: string; size: string;
  material: string; brand: string; unit: string; qty: number | null; errors: string[]; notes: string[];
};
type Summary = { rows: number; new: number; update: number; errors: number; joined: number; withStock: number; categories: number };
type Saved = { made: number; updated: number; stockSet: number; joined: number; hidden: number };

const VIEWS: [string, string][] = [['error', 'Mistakes'], ['new', 'New items'], ['update', 'Existing items'], ['all', 'All rows']];

/**
 * The store item list in one Excel format: download it (empty or with the ERP's items), get it filled by the store,
 * upload it, see every row checked, then save. Nothing is saved until "Save" is pressed.
 */
export function ItemListImport({ isOpen, onClose, onSaved, itemCount }: {
  isOpen: boolean; onClose: () => void; onSaved: () => void; itemCount: number;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<'' | 'format' | 'prefill' | 'check' | 'save'>('');
  const [rows, setRows] = useState<Row[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState<Saved | null>(null);
  const [hideOthers, setHideOthers] = useState(false);
  const [view, setView] = useState('error');

  const reset = () => { setRows([]); setSummary(null); setError(''); setSaved(null); };

  const download = async (prefill: boolean) => {
    setBusy(prefill ? 'prefill' : 'format');
    try { await api.store.items.itemListFormat(prefill); } catch (e: any) { toast.error(e?.message || 'Download failed'); }
    setBusy('');
  };

  const run = async (f: File, apply: boolean) => {
    setBusy(apply ? 'save' : 'check');
    setError('');
    try {
      const res = await api.store.items.itemListImport(f, apply, hideOthers);
      setRows(res.rows || []);
      setSummary(res.summary || null);
      if (apply) {
        setSaved(res.saved);
        toast.success('Item list saved');
        onSaved();
      } else {
        setView((res.summary?.errors || 0) > 0 ? 'error' : 'all');
      }
    } catch (e: any) {
      const d = e?.data || {};
      if (d.rows) { setRows(d.rows); setSummary(d.summary); }
      setError(d.error || e?.message || 'The file could not be read');
    }
    setBusy('');
  };

  const pick = (f: File | undefined) => {
    if (!f) return;
    setFile(f);
    reset();
    run(f, false);
  };

  const close = () => { setFile(null); reset(); setHideOthers(false); onClose(); };
  const canSave = !!file && !!summary && summary.new + summary.update > 0 && !saved;
  const shown = rows.filter((r) => view === 'all' || r.action === view).slice(0, 400);
  const tone = (a: string) => a === 'error' ? 'bg-rose-50 text-rose-700 border-rose-200'
    : a === 'new' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-sky-50 text-sky-700 border-sky-200';

  return (
    <ERPModal
      isOpen={isOpen}
      onClose={close}
      size="4xl"
      icon={<FileSpreadsheet className="w-4 h-4" />}
      title="Store item list (Excel)"
      subtitle="One row per item and size: category, name, size, material, brand, unit and today's stock"
      footer={
        <div className="flex items-center justify-between gap-3 w-full">
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input type="checkbox" checked={hideOthers} onChange={(e) => setHideOthers(e.target.checked)} disabled={!!saved} />
            <span>This file is the <b>full</b> item list: hide the items that are not in it</span>
          </label>
          <div className="flex items-center gap-2">
            <button type="button" className={btnGhost} onClick={close}>{saved ? 'Done' : 'Close'}</button>
            {!saved && (
              <button type="button" className={btnPrimary} disabled={!canSave || !!busy} onClick={() => file && run(file, true)}>
                {busy === 'save' ? 'Saving…' : `Save ${(summary?.new || 0) + (summary?.update || 0)} items`}
                {summary && summary.errors > 0 ? ` (skip ${summary.errors} with mistakes)` : ''}
              </button>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-4 text-xs">
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
            <div className="font-bold text-slate-800">1. Download the format</div>
            <p className="text-slate-600">Give it to the store to fill. The sheet &quot;How to fill&quot; explains every column (English + ગુજરાતી).</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btnPrimary} onClick={() => download(true)} disabled={!!busy}>
                <Download className="w-3.5 h-3.5 inline mr-1" />{busy === 'prefill' ? 'Preparing…' : `With our ${itemCount} items`}
              </button>
              <button type="button" className={btnGhost} onClick={() => download(false)} disabled={!!busy}>
                <Download className="w-3.5 h-3.5 inline mr-1" />{busy === 'format' ? 'Preparing…' : 'Empty format'}
              </button>
            </div>
            <p className="text-[11px] text-slate-500">&quot;With our items&quot; lists every item once (copies joined) with a guessed category: the store corrects it and adds size, brand and stock.</p>
          </div>
          <div
            className="p-3 rounded-xl border-2 border-dashed border-slate-300 hover:border-emerald-500 bg-white space-y-2 cursor-pointer"
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files?.[0]); }}
          >
            <div className="font-bold text-slate-800">2. Upload the filled file</div>
            <input ref={fileRef} type="file" accept=".xlsx" className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
            <div className="flex items-center gap-2 text-slate-600">
              <Upload className="w-4 h-4 text-emerald-700" />
              <span>{file ? file.name : 'Click or drop the .xlsx file here'}</span>
            </div>
            <p className="text-[11px] text-slate-500">Every row is checked first. Nothing changes until you press Save.</p>
          </div>
        </div>

        {busy === 'check' && <div className="flex items-center gap-2 text-slate-600"><RefreshCw className="w-4 h-4 animate-spin" /> Checking every row…</div>}
        {error && <div className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 flex gap-2"><AlertTriangle className="w-4 h-4 shrink-0" />{error}</div>}

        {saved && (
          <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 flex gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Saved: {saved.made} new items, {saved.updated} updated, stock set on {saved.stockSet}
              {saved.joined ? `, ${saved.joined} duplicate copies joined` : ''}{saved.hidden ? `, ${saved.hidden} items not in the list hidden` : ''}.
            </span>
          </div>
        )}

        {summary && (
          <>
            <div className="flex flex-wrap gap-2">
              {[
                ['Rows', summary.rows, 'bg-slate-50 border-slate-200 text-slate-700'],
                ['New items', summary.new, 'bg-emerald-50 border-emerald-200 text-emerald-700'],
                ['Existing items', summary.update, 'bg-sky-50 border-sky-200 text-sky-700'],
                ['Copies joined', summary.joined, 'bg-violet-50 border-violet-200 text-violet-700'],
                ['With stock', summary.withStock, 'bg-amber-50 border-amber-200 text-amber-800'],
                ['Mistakes', summary.errors, summary.errors ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-slate-50 border-slate-200 text-slate-500'],
              ].map(([label, n, cls]) => (
                <span key={String(label)} className={`px-2.5 py-1 rounded-lg border font-semibold ${cls}`}>{label}: <b className="font-mono">{n}</b></span>
              ))}
            </div>
            {summary.errors > 0 && !saved && (
              <p className="text-rose-700">Rows with mistakes are skipped. Correct them in the Excel and upload it again, or save the good rows now and upload the corrected rows later.</p>
            )}
            <div className="flex gap-1 border-b border-slate-200">
              {VIEWS.map(([k, label]) => (
                <button key={k} type="button" onClick={() => setView(k)}
                  className={`px-3 py-1.5 font-semibold border-b-2 -mb-px ${view === k ? 'border-[color:var(--crm-brand-600)] text-[color:var(--crm-brand-700)]' : 'border-transparent text-slate-500'}`}>
                  {label} ({k === 'all' ? rows.length : rows.filter((r) => r.action === k).length})
                </button>
              ))}
            </div>
            <div className="max-h-[45vh] overflow-auto border border-slate-200 rounded-xl">
              <table className="w-full text-[11px]">
                <thead className="sticky top-0 bg-slate-100 text-slate-600">
                  <tr>{['Row', '', 'Category / Sub', 'Item', 'Type / Size', 'Grade', 'Brand', 'Unit', 'Stock', 'Check'].map((h) => <th key={h} className="px-2 py-1.5 text-left font-bold">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.row} className="border-t border-slate-100 align-top">
                      <td className="px-2 py-1 font-mono text-slate-500">{r.row}</td>
                      <td className="px-2 py-1"><span className={`px-1.5 py-0.5 rounded border font-bold ${tone(r.action)}`}>{r.action === 'error' ? 'Mistake' : r.action === 'new' ? 'New' : r.code}</span></td>
                      <td className="px-2 py-1">{r.category}{r.subCategory && <span className="block text-[10.5px] text-slate-500">{r.subCategory}</span>}</td>
                      <td className="px-2 py-1 font-semibold text-slate-800" title={r.fullName}>{r.name}</td>
                      <td className="px-2 py-1">{[r.variant, r.size].filter(Boolean).join(' · ')}</td>
                      <td className="px-2 py-1">{r.material}</td>
                      <td className="px-2 py-1">{r.brand}</td>
                      <td className="px-2 py-1">{r.unit}</td>
                      <td className="px-2 py-1 font-mono">{r.qty ?? ''}</td>
                      <td className="px-2 py-1">
                        {r.errors.map((m) => <div key={m} className="text-rose-700">{m}</div>)}
                        {r.notes.map((m) => <div key={m} className="text-slate-500">{m}</div>)}
                      </td>
                    </tr>
                  ))}
                  {!shown.length && <tr><td colSpan={10} className="px-2 py-6 text-center text-slate-400">No rows here</td></tr>}
                </tbody>
              </table>
            </div>
            {rows.filter((r) => view === 'all' || r.action === view).length > 400 && <p className="text-slate-500">Showing the first 400 rows.</p>}
          </>
        )}
      </div>
    </ERPModal>
  );
}
