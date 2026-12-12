'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../../lib/apiClient';
import { ExcelImport, ImportColumn } from '../../../components/common/ExcelImport';
import { Field, FormModal } from '../../../components/shared/listKit';
import { ListFrame, type ListColumn } from '../../../components/list/ListFrame';
import { ListTools, Problem } from '../../../components/shared/nestingList';
import { btnGhost, errText, inputCls } from '../../../components/shared/ui';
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
  const [view, setView] = useState('all');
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

  const all = sheets || [];
  const offcut = (s: any) => !!f(s, 'is_offcut');
  const total = (list: any[]) => list.reduce((n, s) => n + s.quantity, 0);
  const shown = view === 'full' ? all.filter((s) => !offcut(s)) : view === 'offcut' ? all.filter(offcut) : all;

  const tools = (
    <ListTools value={view} onChange={setView} onRefresh={load} options={[
      ['all', `All sheets (${total(all)})`],
      ['full', `Full sheets (${total(all.filter((s) => !offcut(s)))})`],
      ['offcut', `Left-over pieces (${total(all.filter(offcut))})`],
      ['history', `Store history (${history.length})`],
    ]} />
  );

  const sheetColumns: ListColumn<any>[] = [
    { key: 'sheetNo', header: 'Sheet no.', exportValue: (s) => f(s, 'sheet_no'), render: (s) => (
      <div><b>{f(s, 'sheet_no')}</b>{offcut(s) && <div className="text-[11px] text-amber-700">Left-over of {f(s, 'parent_no')}</div>}</div>) },
    { key: 'material', header: 'Material', render: (s) => `${s.material} ${s.grade || ''}` },
    { key: 'thickness', header: 'Thickness', exportValue: (s) => Number(f(s, 'thickness_mm')), render: (s) => `${f(s, 'thickness_mm')} mm` },
    { key: 'size', header: 'Size (mm)', exportValue: (s) => `${f(s, 'length_mm')} × ${f(s, 'width_mm')}`, render: (s) => `${f(s, 'length_mm')} × ${f(s, 'width_mm')}` },
    { key: 'quantity', header: 'In store', render: (s) => <b className={s.quantity ? '' : 'text-rose-600'}>{s.quantity}</b> },
    { key: 'location', header: 'Location', render: (s) => s.location || '—' },
    { key: 'actions', header: 'Actions', isActions: true, render: (s) => <button className={btnGhost} onClick={() => setEditing(s)}>Update stock</button> },
  ];

  const historyColumns: ListColumn<any>[] = [
    { key: 'at', header: 'When', render: (m) => when(m.at) },
    { key: 'sheetNo', header: 'Sheet no.', exportValue: (m) => f(m, 'sheet_no'), render: (m) => <b>{f(m, 'sheet_no')}</b> },
    { key: 'material', header: 'Material', render: (m) => `${m.material} ${f(m, 'thickness_mm')}mm` },
    { key: 'what', header: 'What happened', exportValue: (m) => KIND[m.kind] || m.kind, render: (m) => `${KIND[m.kind] || m.kind}${f(m, 'work_number') ? ` · ${f(m, 'work_number')}` : ''}${m.remarks ? ` · ${m.remarks}` : ''}` },
    { key: 'quantity', header: 'Quantity', render: (m) => <b className={m.quantity > 0 ? 'text-emerald-700' : 'text-rose-700'}>{m.quantity > 0 ? `+${m.quantity}` : m.quantity}</b> },
    { key: 'by', header: 'By', render: (m) => m.by },
  ];

  return (
    <>
      <Problem text={problem} />
      {view === 'history' ? (
        <ListFrame key="history" title="Store History" columns={historyColumns} data={history} getKey={(m) => m.id}
          searchPlaceholder="Search sheet no., material…" isLoading={sheets === null} extra={tools} />
      ) : (
        <ListFrame key="sheets" title="Nesting Sheet Store" columns={sheetColumns} data={shown} getKey={(s) => s.id}
          searchPlaceholder="Search sheet no., material, thickness…" isLoading={sheets === null}
          addLabel="Add sheets" onAdd={() => setAdding(true)}
          extra={<>{tools}<ExcelImport entity="Sheets" columns={COLS} reloadOnClose onImportRow={(r) => api.post(`${NEST}/sheets/`, r)} /></>} />
      )}

      {adding && <AddSheets onClose={() => { setAdding(false); load(); }} />}
      {editing && <UpdateStock sheet={editing} onClose={() => { setEditing(null); load(); }} />}
    </>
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
