'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../../lib/apiClient';
import { ExcelImport, ImportColumn } from '../../../components/common/ExcelImport';
import { Field, FormModal } from '../../../components/shared/listKit';
import { ListFrame, type ListColumn } from '../../../components/list/ListFrame';
import { ListTools, Problem } from '../../../components/shared/nestingList';
import { btnGhost, errText, inputCls } from '../../../components/shared/ui';
import { f, NEST, nestGet, sheetCustomer, when } from '../../../components/shared/nesting';
import { useERP } from '../../../context/ERPContext';
import { NumInput } from '@/components/ui/NumInput';

const KIND: Record<string, string> = { add: 'Added', take: 'Taken for cutting', return: 'Put back', offcut: 'Reusable piece added', adjust: 'Correction', edit: 'Details changed' };
const COLS: ImportColumn[] = [
  { key: 'material', header: 'Material', required: true, example: 'SS 304' },
  { key: 'grade', header: 'Grade', example: '' },
  { key: 'thicknessMm', header: 'Thickness mm', required: true, type: 'number', example: '3' },
  { key: 'lengthMm', header: 'Length mm', type: 'number', example: '2500' },
  { key: 'widthMm', header: 'Width mm', type: 'number', example: '1250' },
  { key: 'quantity', header: 'Quantity', required: true, type: 'number', example: '5' },
  { key: 'location', header: 'Location', example: 'Rack A' },
  { key: 'customerName', header: 'Customer (if customer material)', example: '' },
];

export default function NestingStorePage() {
  const [sheets, setSheets] = useState<any[] | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [problem, setProblem] = useState('');
  const [view, setView] = useState('all');
  const [adding, setAdding] = useState<'' | 'sheet' | 'piece'>('');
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
  const ofCustomer = (s: any) => !!sheetCustomer(s);
  const shown = view === 'full' ? all.filter((s) => !offcut(s) && !ofCustomer(s)) : view === 'offcut' ? all.filter(offcut)
    : view === 'customer' ? all.filter(ofCustomer) : all;

  const tools = (
    <ListTools value={view} onChange={setView} onRefresh={load} options={[
      ['all', `All sheets (${total(all)})`],
      ['full', `Company full sheets (${total(all.filter((s) => !offcut(s) && !ofCustomer(s)))})`],
      ['customer', `Customer material (${total(all.filter(ofCustomer))})`],
      ['offcut', `♻ Reusable pieces (${total(all.filter(offcut))})`],
      ['history', `Store history (${history.length})`],
    ]} />
  );

  const sheetColumns: ListColumn<any>[] = [
    { key: 'sheetNo', header: 'Sheet no.', exportValue: (s) => f(s, 'sheet_no'), render: (s) => (
      <div><b>{f(s, 'sheet_no')}</b>{offcut(s) && <div className="text-[11px] text-emerald-700">♻ Reusable{f(s, 'parent_no') ? ` · left over from ${f(s, 'parent_no')}` : ''}</div>}</div>) },
    { key: 'owner', header: 'Whose material', exportValue: (s) => sheetCustomer(s) || 'Company', render: (s) => (sheetCustomer(s)
      ? <span className="px-2 py-0.5 rounded-lg border border-violet-200 bg-violet-50 text-violet-800 text-[11px] font-bold" title="Brought by the customer: used only for this customer's work, before company stock">Customer · {sheetCustomer(s)}</span>
      : <span className="text-[11px] font-semibold text-slate-500">Company</span>) },
    { key: 'material', header: 'Material', render: (s) => `${s.material} ${s.grade || ''}` },
    { key: 'thickness', header: 'Thickness', exportValue: (s) => Number(f(s, 'thickness_mm')), render: (s) => `${f(s, 'thickness_mm')} mm` },
    { key: 'size', header: 'Size (mm)', exportValue: (s) => `${f(s, 'length_mm')} × ${f(s, 'width_mm')}`, render: (s) => `${f(s, 'length_mm')} × ${f(s, 'width_mm')}` },
    { key: 'quantity', header: 'In store', render: (s) => <b className={s.quantity ? '' : 'text-rose-600'}>{s.quantity}</b> },
    { key: 'location', header: 'Location', render: (s) => s.location || '—' },
    { key: 'actions', header: 'Actions', isActions: true, render: (s) => <button className={btnGhost} onClick={() => setEditing(s)}>Edit</button> },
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
          addLabel="Add sheets" onAdd={() => setAdding('sheet')}
          extra={<>{tools}<button className={btnGhost} onClick={() => setAdding('piece')}>♻ Add reusable piece</button><ExcelImport entity="Sheets" columns={COLS} reloadOnClose onImportRow={(r) => api.post(`${NEST}/sheets/`, r)} /></>} />
      )}

      {adding && <AddSheets piece={adding === 'piece'} onClose={() => { setAdding(''); load(); }} />}
      {editing && <EditSheet sheet={editing} onClose={() => { setEditing(null); load(); }} />}
    </>
  );
}

/** Whose material: company stock, or material the customer brought for their own job. */
function OwnerFields({ owner, customer, onOwner, onCustomer }: { owner: string; customer: string; onOwner: (v: string) => void; onCustomer: (v: string) => void }) {
  const { customers } = useERP();
  return (
    <>
      <Field label="Whose material? *">
        <select className={inputCls} value={owner} onChange={(e) => onOwner(e.target.value)}>
          <option value="company">Company stock</option>
          <option value="customer">Customer&apos;s own material (brought by the customer)</option>
        </select>
      </Field>
      {owner === 'customer' && (
        <Field label="Customer *">
          <input className={inputCls} list="sheet-customers" value={customer} onChange={(e) => onCustomer(e.target.value)} placeholder="Type the customer name" />
          <datalist id="sheet-customers">{(customers || []).map((c: any) => <option key={c.id} value={c.companyName} />)}</datalist>
        </Field>
      )}
      {owner === 'customer' && (
        <p className="sm:col-span-2 lg:col-span-3 text-[11px] p-2.5 rounded-xl bg-violet-50 border border-violet-200 text-violet-900">
          This material is kept apart as the customer&apos;s: it is used only for this customer&apos;s cutting work, and before company stock of the same material and thickness.
        </p>
      )}
    </>
  );
}

function AddSheets({ piece, onClose }: { piece?: boolean; onClose: () => void }) {
  const [v, setV] = useState({ material: 'MS', grade: '', thicknessMm: '', lengthMm: '', widthMm: '', quantity: '', location: '', grnNo: '', remarks: '', owner: 'company', customerName: '' });
  const input = (k: keyof typeof v, label: string, type = 'text') => (
    <Field label={label}><NumInput className={inputCls} type={type} min={0} step="any" value={v[k]} onChange={(e) => setV((p) => ({ ...p, [k]: e.target.value }))} /></Field>
  );
  return (
    <FormModal title={piece ? 'Add a reusable piece to the store' : 'Add sheets to the store'} onClose={onClose}
      onSave={() => {
        if (Number(v.lengthMm) <= 0 || Number(v.widthMm) <= 0) {
          return Promise.reject({ data: { error: 'Enter the length and width (mm) of the sheet — both must be greater than 0.' } });
        }
        return api.post(`${NEST}/sheets/`, { ...v, customerName: v.owner === 'customer' ? v.customerName : '', isOffcut: !!piece, remarks: [v.grnNo.trim() && `GRN ${v.grnNo.trim()}`, v.remarks.trim()].filter(Boolean).join(' · ') });
      }}>
      <OwnerFields owner={v.owner} customer={v.customerName} onOwner={(x) => setV((p) => ({ ...p, owner: x }))} onCustomer={(x) => setV((p) => ({ ...p, customerName: x }))} />
      {piece && (
        <p className="sm:col-span-2 lg:col-span-3 text-xs p-3 rounded-xl bg-emerald-50 border border-emerald-200">
          A left-over piece that can be cut again (e.g. kept from an old job). It is listed first when a work is started, and goes out of stock when it is used.
        </p>
      )}
      {input('material', 'Material (MS, SS 304, Aluminium…) *')}
      {input('grade', 'Grade')}
      {input('thicknessMm', 'Thickness (mm) *', 'number')}
      {input('quantity', piece ? 'Number of pieces *' : 'Number of sheets *', 'number')}
      {input('lengthMm', 'Length (mm) *', 'number')}
      {input('widthMm', 'Width (mm) *', 'number')}
      {input('location', 'Location / rack')}
      {!piece && input('grnNo', 'GRN number (if received by GRN)')}
      {input('remarks', 'Remarks')}
    </FormModal>
  );
}

function EditSheet({ sheet, onClose }: { sheet: any; onClose: () => void }) {
  const piece = !!f(sheet, 'is_offcut');
  const [v, setV] = useState({
    sheetNo: String(f(sheet, 'sheet_no') || ''), material: String(sheet.material || ''), grade: String(sheet.grade || ''),
    thicknessMm: String(f(sheet, 'thickness_mm') ?? ''), lengthMm: String(f(sheet, 'length_mm') ?? ''), widthMm: String(f(sheet, 'width_mm') ?? ''),
    quantity: String(sheet.quantity ?? 0), location: String(sheet.location || ''), remarks: String(sheet.remarks || ''), reason: '',
    owner: sheetCustomer(sheet) ? 'customer' : 'company', customerName: sheetCustomer(sheet),
  });
  const reducing = Number(v.quantity) < Number(sheet.quantity);
  const input = (k: keyof typeof v, label: string, type = 'text') => (
    <Field label={label}><NumInput className={inputCls} type={type} min={0} step="any" value={v[k]} onChange={(e) => setV((p) => ({ ...p, [k]: e.target.value }))} /></Field>
  );
  return (
    <FormModal title={`Edit sheet — ${f(sheet, 'sheet_no')}`} onClose={onClose}
      onSave={() => {
        if (Number(v.lengthMm) <= 0 || Number(v.widthMm) <= 0) {
          return Promise.reject({ data: { error: 'Enter the length and width (mm) of the sheet — both must be greater than 0.' } });
        }
        return api.patch(`${NEST}/sheets/${sheet.id}/`, { ...v, customerName: v.owner === 'customer' ? v.customerName : '' });
      }}>
      <OwnerFields owner={v.owner} customer={v.customerName} onOwner={(x) => setV((p) => ({ ...p, owner: x }))} onCustomer={(x) => setV((p) => ({ ...p, customerName: x }))} />
      {input('sheetNo', 'Sheet no. *')}
      {input('material', 'Material (MS, SS 304, Aluminium…) *')}
      {input('grade', 'Grade')}
      {input('thicknessMm', 'Thickness (mm) *', 'number')}
      {input('lengthMm', 'Length (mm) *', 'number')}
      {input('widthMm', 'Width (mm) *', 'number')}
      {input('quantity', piece ? 'Pieces in store now *' : 'Sheets in store now *', 'number')}
      {input('location', 'Location / rack')}
      {input('remarks', 'Remarks')}
      {reducing && input('reason', 'Why is the stock less? *')}
    </FormModal>
  );
}
