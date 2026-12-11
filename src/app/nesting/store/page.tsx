'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, RefreshCw, Scissors } from 'lucide-react';
import { api } from '../../../lib/apiClient';
import { ExcelImport, ImportColumn } from '../../../components/common/ExcelImport';
import { Field, FormModal, Header, Table } from '../../../components/shared/listKit';
import { btnGhost, btnPrimary, cardCls, errText, inputCls } from '../../../components/shared/ui';
import { f, NEST, nestGet, when } from '../../../components/shared/nesting';
import { NumInput } from '@/components/ui/NumInput';

const KIND: Record<string, string> = { add: 'Added', take: 'Taken for cutting', return: 'Put back', offcut: 'Left-over piece', adjust: 'Correction' };
const COLS: ImportColumn[] = [
  { key: 'material', header: 'Material', required: true, example: 'SS 304' },
  { key: 'grade', header: 'Grade', example: '' },
  { key: 'thicknessMm', header: 'Thickness mm', required: true, type: 'number', example: '3' },
  { key: 'lengthMm', header: 'Length mm', type: 'number', example: '2500' },
  { key: 'widthMm', header: 'Width mm', type: 'number', example: '1250' },
  { key: 'quantity', header: 'Quantity', required: true, type: 'number', example: '5' },
  { key: 'location', header: 'Location', example: 'Rack A' },
];

export default function NestingStorePage() {
  const [sheets, setSheets] = useState<any[] | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [problem, setProblem] = useState('');
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<any>(null);

  const load = useCallback(async () => {
    try {
      const data: any = await nestGet('sheets/');
      setSheets(data?.items || []);
      setHistory(data?.history || []);
      setProblem('');
    } catch (e: any) {
      setSheets([]);
      setProblem(errText(e, 'Could not load the sheet store'));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = sheets && sheets.filter((s) => {
    const text = `${f(s, 'sheet_no')} ${s.material} ${s.grade} ${f(s, 'thickness_mm')}mm ${s.location}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
  const total = (offcut: boolean) => (sheets || []).filter((s) => !!f(s, 'is_offcut') === offcut).reduce((n, s) => n + s.quantity, 0);

  return (
    <div className="space-y-3">
      <Header title="Nesting Sheet Store" problem={problem}
        hint={`In store now: ${total(false)} full sheet(s), ${total(true)} left-over piece(s).`}
        action={<div className="flex flex-wrap gap-2">
          <button className={btnGhost} onClick={load}><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
          <Link className={btnGhost} href="/nesting"><Scissors className="w-3.5 h-3.5" /> Nesting Work</Link>
          <ExcelImport entity="Sheets" columns={COLS} reloadOnClose onImportRow={(r) => api.post(`${NEST}/sheets/`, r)} />
          <button className={btnPrimary} onClick={() => setAdding(true)}><Plus className="w-3.5 h-3.5" /> Add sheets</button>
        </div>} />

      <input className={`${inputCls} max-w-sm`} placeholder="Search sheet no., material, thickness…" value={q} onChange={(e) => setQ(e.target.value)} />

      <Table head={['Sheet no.', 'Material', 'Thickness', 'Size (mm)', 'In store', 'Location', '']} rows={shown} empty="No sheets yet. Press “Add sheets”.">
        {shown?.map((s) => (
          <tr key={s.id}>
            <td className="font-bold">{f(s, 'sheet_no')}{f(s, 'is_offcut') && <div className="font-normal text-[11px] text-amber-700">Left-over of {f(s, 'parent_no')}</div>}</td>
            <td>{s.material} {s.grade}</td>
            <td>{f(s, 'thickness_mm')} mm</td>
            <td>{f(s, 'length_mm')} × {f(s, 'width_mm')}</td>
            <td className={`font-bold ${s.quantity ? '' : 'text-rose-600'}`}>{s.quantity}</td>
            <td>{s.location || '—'}</td>
            <td><button className={btnGhost} onClick={() => setEditing(s)}>Update stock</button></td>
          </tr>
        ))}
      </Table>

      <h2 className="text-sm font-black pt-2">Store history</h2>
      <div className={`${cardCls} max-h-96 overflow-auto`}>
        <table className="w-full text-xs">
          <tbody className="divide-y divide-slate-100 [&_td]:p-2.5">
            {!history.length && <tr><td className="text-slate-500 text-center">No movement yet.</td></tr>}
            {history.map((m) => (
              <tr key={m.id}>
                <td className="text-slate-500">{when(m.at)}</td>
                <td className="font-bold">{f(m, 'sheet_no')} <span className="font-normal text-slate-500">{m.material} {f(m, 'thickness_mm')}mm</span></td>
                <td>{KIND[m.kind] || m.kind}{f(m, 'work_number') ? ` · ${f(m, 'work_number')}` : ''}{m.remarks ? ` · ${m.remarks}` : ''}</td>
                <td className={`font-bold ${m.quantity > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>{m.quantity > 0 ? `+${m.quantity}` : m.quantity}</td>
                <td className="text-slate-500">{m.by}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {adding && <AddSheets onClose={() => { setAdding(false); load(); }} />}
      {editing && <UpdateStock sheet={editing} onClose={() => { setEditing(null); load(); }} />}
    </div>
  );
}

function AddSheets({ onClose }: { onClose: () => void }) {
  const [v, setV] = useState({ material: 'MS', grade: '', thicknessMm: '', lengthMm: '', widthMm: '', quantity: '', location: '', grnNo: '', remarks: '' });
  const input = (k: keyof typeof v, label: string, type = 'text') => (
    <Field label={label}><NumInput className={inputCls} type={type} min={0} step="any" value={v[k]} onChange={(e) => setV((p) => ({ ...p, [k]: e.target.value }))} /></Field>
  );
  return (
    <FormModal title="Add sheets to the store" onClose={onClose} onSave={() => api.post(`${NEST}/sheets/`, { ...v, remarks: [v.grnNo.trim() && `GRN ${v.grnNo.trim()}`, v.remarks.trim()].filter(Boolean).join(' · ') })}>
      {input('material', 'Material (MS, SS 304, Aluminium…) *')}
      {input('grade', 'Grade')}
      {input('thicknessMm', 'Thickness (mm) *', 'number')}
      {input('quantity', 'Number of sheets *', 'number')}
      {input('lengthMm', 'Length (mm)', 'number')}
      {input('widthMm', 'Width (mm)', 'number')}
      {input('location', 'Location / rack')}
      {input('grnNo', 'GRN number (if received by GRN)')}
      {input('remarks', 'Remarks')}
    </FormModal>
  );
}

function UpdateStock({ sheet, onClose }: { sheet: any; onClose: () => void }) {
  const [quantity, setQuantity] = useState(String(sheet.quantity));
  const [remarks, setRemarks] = useState('');
  return (
    <FormModal title={`Update stock — ${f(sheet, 'sheet_no')}`} onClose={onClose} onSave={() => api.post(`${NEST}/sheets/${sheet.id}/stock/`, { quantity, remarks })}>
      <Field label="Sheets in store now *"><NumInput className={inputCls} type="number" min={0} value={quantity} onChange={(e) => setQuantity(e.target.value)} /></Field>
      <Field label="Reason (needed when reducing)"><input className={inputCls} value={remarks} onChange={(e) => setRemarks(e.target.value)} /></Field>
    </FormModal>
  );
}
