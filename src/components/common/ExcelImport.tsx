'use client';

import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FileSpreadsheet, UploadCloud, Download, X, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

export interface ImportColumn {
  key: string;
  /** column heading in the Excel / CSV file */
  header: string;
  required?: boolean;
  /** sample value shown in the downloaded template */
  example?: string;
  type?: 'text' | 'number' | 'date' | 'boolean';
}

interface Props {
  /** e.g. "Leads" */
  entity: string;
  columns: ImportColumn[];
  /** called once per valid row; throw to mark the row as failed */
  onImportRow: (record: Record<string, any>, rowNumber: number) => Promise<unknown> | unknown;
  /** called once after all rows were processed */
  onDone?: () => void;
  className?: string;
  label?: string;
  /** reload the page when the dialog is closed after a successful import */
  reloadOnClose?: boolean;
}

const norm = (s: string) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let q = false;
  const src = text.replace(/^﻿/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (c === '"' && src[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cur); cur = '';
      rows.push(row); row = [];
    } else cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

const pad = (n: number) => String(n).padStart(2, '0');
function cellToString(v: any): string {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
  return String(v).trim();
}

function toDate(s: string): string {
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/); // dd/mm/yyyy
  if (m) return `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`;
  const d = new Date(s);
  return isNaN(d.getTime()) ? s : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function ExcelImport({ entity, columns, onImportRow, onDone, className, label, reloadOnClose }: Props) {
  const [open, setOpen] = useState(false);
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<{ rec: Record<string, any>; n: number; error?: string }[]>([]);
  const [parseError, setParseError] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<{ ok: number; failed: { n: number; msg: string }[] } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const reset = () => { setFileName(''); setRows([]); setParseError(''); setResult(null); setProgress(0); if (inputRef.current) inputRef.current.value = ''; };
  const close = () => {
    if (busy) return;
    const imported = (result?.ok || 0) > 0;
    setOpen(false); reset();
    // the lists read from a cache; reloading shows the imported records
    if (imported && reloadOnClose && typeof window !== 'undefined') window.location.reload();
  };

  const downloadTemplate = () => {
    const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    const csv = [columns.map((c) => esc(c.header + (c.required ? ' *' : ''))).join(','), columns.map((c) => esc(c.example || '')).join(',')].join('\r\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${entity.replace(/\s+/g, '_')}_import_template.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleFile = async (file: File) => {
    reset();
    setFileName(file.name);
    try {
      let table: string[][];
      if (/\.csv$/i.test(file.name)) {
        table = parseCsv(await file.text());
      } else if (/\.xlsx$/i.test(file.name)) {
        const mod: any = await import('read-excel-file/browser');
        const res: any = await mod.readSheet(file);
        const raw: any[][] = Array.isArray(res) && res[0] && !Array.isArray(res[0]) && res[0].data ? res[0].data : res;
        table = raw.map((r) => r.map(cellToString));
      } else {
        setParseError('Please choose an Excel (.xlsx) or CSV (.csv) file. Old .xls files: open in Excel and "Save As" .xlsx.');
        return;
      }
      table = table.filter((r) => r.some((c) => String(c ?? '').trim() !== ''));
      if (table.length < 2) { setParseError('The file has no data rows. Fill rows under the heading row.'); return; }

      const heads = table[0].map((h) => norm(h.replace(/\*/g, '')));
      const idx = columns.map((c) => heads.indexOf(norm(c.header)));
      const missing = columns.filter((c, i) => c.required && idx[i] < 0).map((c) => c.header);
      if (missing.length) { setParseError(`Required column(s) not found in the file: ${missing.join(', ')}. Download the template and use its headings.`); return; }

      const out = table.slice(1).map((r, ri) => {
        const rec: Record<string, any> = {};
        let error = '';
        columns.forEach((c, i) => {
          const raw = idx[i] >= 0 ? String(r[idx[i]] ?? '').trim() : '';
          if (c.required && !raw && !error) error = `${c.header} is empty`;
          if (c.type === 'number') {
            const num = Number(raw.replace(/,/g, ''));
            if (raw && isNaN(num) && !error) error = `${c.header} must be a number`;
            rec[c.key] = raw && !isNaN(num) ? num : 0;
          } else if (c.type === 'date') {
            rec[c.key] = toDate(raw);
          } else if (c.type === 'boolean') {
            rec[c.key] = /^(y|yes|true|1)$/i.test(raw);
          } else rec[c.key] = raw;
        });
        return { rec, n: ri + 2, error: error || undefined };
      });
      setRows(out);
    } catch (e: any) {
      setParseError(`Could not read this file: ${e?.message || 'unknown error'}`);
    }
  };

  const valid = rows.filter((r) => !r.error);
  const invalid = rows.filter((r) => r.error);

  const runImport = async () => {
    setBusy(true); setResult(null); setProgress(0);
    let ok = 0; const failed: { n: number; msg: string }[] = [];
    for (let i = 0; i < valid.length; i++) {
      try { await onImportRow(valid[i].rec, valid[i].n); ok++; }
      catch (e: any) { failed.push({ n: valid[i].n, msg: e?.message || 'Failed' }); }
      setProgress(Math.round(((i + 1) / valid.length) * 100));
    }
    setResult({ ok, failed });
    setBusy(false);
    onDone?.();
  };

  const modal = open && typeof document !== 'undefined' ? createPortal(
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center bg-slate-950/50 p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-2xl max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200">
          <div className="flex items-center gap-2 min-w-0">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            <h2 className="text-sm font-bold text-slate-900 truncate">Import {entity} from Excel</h2>
          </div>
          <button type="button" onClick={close} aria-label="Close" className="p-2 rounded-lg hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto text-xs text-slate-700">
          <ol className="list-decimal pl-4 space-y-1">
            <li>Download the template and fill one {entity.toLowerCase()} per row. Columns marked * are required.</li>
            <li>Upload the Excel (.xlsx) or CSV file, check the preview, then press Import.</li>
          </ol>
          <button type="button" onClick={downloadTemplate} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold hover:bg-slate-50 cursor-pointer">
            <Download className="w-4 h-4" /> Download template
          </button>

          <label className="flex flex-col items-center justify-center gap-1 border-2 border-dashed border-slate-300 rounded-xl p-5 text-center cursor-pointer hover:border-emerald-500">
            <UploadCloud className="w-6 h-6 text-slate-400" />
            <span className="font-semibold">{fileName || 'Tap to choose an Excel / CSV file'}</span>
            <span className="text-[11px] text-slate-500">.xlsx or .csv</span>
            <input ref={inputRef} type="file" accept=".xlsx,.csv" className="hidden" disabled={busy}
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
          </label>

          {parseError && (
            <div className="flex gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800"><AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" /><span>{parseError}</span></div>
          )}

          {rows.length > 0 && !result && (
            <div className="space-y-2">
              <div className="font-semibold">{valid.length} row(s) ready to import{invalid.length ? `, ${invalid.length} with problems (will be skipped)` : ''}.</div>
              {invalid.length > 0 && (
                <ul className="max-h-28 overflow-y-auto p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 space-y-0.5">
                  {invalid.slice(0, 50).map((r) => <li key={r.n}>Row {r.n}: {r.error}</li>)}
                </ul>
              )}
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="min-w-full text-[11px]">
                  <thead className="bg-slate-50"><tr>{columns.slice(0, 5).map((c) => <th key={c.key} className="px-2 py-1.5 text-left whitespace-nowrap">{c.header}</th>)}</tr></thead>
                  <tbody>{valid.slice(0, 5).map((r) => (
                    <tr key={r.n} className="border-t border-slate-100">{columns.slice(0, 5).map((c) => <td key={c.key} className="px-2 py-1 whitespace-nowrap max-w-[160px] truncate">{String(r.rec[c.key] ?? '')}</td>)}</tr>
                  ))}</tbody>
                </table>
              </div>
            </div>
          )}

          {busy && (
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-semibold"><Loader2 className="w-4 h-4 animate-spin" /> Importing… {progress}%</div>
              <div className="h-2 rounded bg-slate-100 overflow-hidden"><div className="h-full bg-emerald-500 transition-all" style={{ width: `${progress}%` }} /></div>
            </div>
          )}

          {result && (
            <div className="space-y-2">
              <div className="flex gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800"><CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" /><span>{result.ok} {entity.toLowerCase()} imported{result.failed.length ? `, ${result.failed.length} failed` : ' successfully'}.</span></div>
              {result.failed.length > 0 && (
                <ul className="max-h-28 overflow-y-auto p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 space-y-0.5">
                  {result.failed.slice(0, 50).map((f) => <li key={f.n}>Row {f.n}: {f.msg}</li>)}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 px-4 py-3 border-t border-slate-200 bg-slate-50">
          <button type="button" onClick={close} disabled={busy} className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold cursor-pointer">{result ? 'Close' : 'Cancel'}</button>
          {!result && (
            <button type="button" onClick={runImport} disabled={busy || valid.length === 0}
              className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer">
              Import {valid.length || ''} row{valid.length === 1 ? '' : 's'}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  ) : null;

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className={className || 'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 cursor-pointer whitespace-nowrap'}>
        <FileSpreadsheet className="w-4 h-4" /> {label || 'Import Excel'}
      </button>
      {modal}
    </>
  );
}
