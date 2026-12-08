'use client';

import React, { useRef, useState } from 'react';
import { Download, Loader2, Upload } from 'lucide-react';
import { request } from '../../lib/apiClient';
import { toast } from '../../context/ToastContext';

export interface BomExcelLine {
  partNumber: string; description: string; pCode: string; thk: string; size: string; mat: string; quantity: number; remarks: string;
}

const SAMPLE = [
  ['SR. NO', 'DISCRIPTION', 'P.', 'THK', 'SIZE', 'MAT', 'QTY', 'REMARK'],
  ['1', 'TANK SHELL', 'C', '5', '7868 X 5500 LG', 'SS 316', '1', ''],
  ['2', 'TOP CONE', 'B', '4', '2000 DIA', 'SS 304', '2', ''],
];

function downloadSample() {
  const text = '﻿' + SAMPLE.map((r) => r.map((c) => `"${c}"`).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8;' }));
  a.download = 'BOM_upload_format.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}

/** Pick an Excel job card; its rows are handed to the form (nothing is saved yet). */
export default function BomExcelUpload({ onLines }: { onLines: (lines: BomExcelLine[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);

  const upload = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    setWarnings([]);
    try {
      const body = new FormData();
      body.append('file', file);
      const result: any = await request('/boms/parse-excel/', { method: 'POST', body });
      onLines(result.lines);
      setWarnings(result.warnings || []);
      toast.success(`${result.lines.length} lines read from ${file.name}. Check them, then save the BOM.`);
    } catch (e: any) {
      toast.error(e?.data?.error || e?.message || 'Could not read the file');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const button = 'flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-bold text-xs transition cursor-pointer shadow-2xs disabled:opacity-60';
  return (
    <>
      <input ref={input} type="file" accept=".xlsx,.xlsm,.csv,.xls" className="hidden" aria-label="BOM Excel file" onChange={(e) => upload(e.target.files?.[0])} />
      <button type="button" disabled={busy} onClick={() => input.current?.click()} className={`${button} bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600`}>
        {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
        <span>Upload Excel</span>
      </button>
      <button type="button" onClick={downloadSample} className={`${button} bg-white hover:bg-emerald-50 text-emerald-800 border-emerald-300`}>
        <Download className="w-3.5 h-3.5" />
        <span>Sample format</span>
      </button>
      {warnings.length > 0 && (
        <ul className="basis-full text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2 max-h-28 overflow-y-auto">
          {warnings.map((w) => <li key={w}>{w}</li>)}
        </ul>
      )}
    </>
  );
}
