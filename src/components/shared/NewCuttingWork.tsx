'use client';

import React, { useEffect, useState } from 'react';
import { api } from '../../lib/apiClient';
import { useERP } from '../../context/ERPContext';
import SearchableSelect from '../common/SearchableSelect';
import { NumInput } from '@/components/ui/NumInput';
import { Field, FormModal } from './listKit';
import { inputCls, labelCls } from './ui';
import { f, NEST, nestGet, sheetSize } from './nesting';

/** A new cutting work. For our own projects only those whose design is uploaded can be picked. */
export function NewCuttingWork({ designId = '', onClose }: { designId?: string; onClose: () => void }) {
  const { customers } = useERP();
  const [designs, setDesigns] = useState<any[] | null>(null);
  const [v, setV] = useState({ projectType: 'internal', designJobId: designId, customerName: '', taskName: '', quantity: '', materialNote: '', requiredDate: '', remarks: '' });
  const set = (k: keyof typeof v, value: string) => setV((p) => ({ ...p, [k]: value }));
  useEffect(() => { nestGet('designs/').then((d) => setDesigns(d?.items || [])).catch(() => setDesigns([])); }, []);
  const [sheets, setSheets] = useState<any[] | null>(null);
  const [sheetId, setSheetId] = useState('');
  useEffect(() => { nestGet('sheets/').then((d) => setSheets(d?.items || [])).catch(() => setSheets([])); }, []);
  const sheetOptions = (sheets || []).filter((s) => s.quantity > 0).map((s) => ({ value: String(s.id), label: `${f(s, 'sheet_no')} · ${sheetSize(s)} · ${s.quantity} in store` }));
  const pickSheet = (id: string) => {
    const s = (sheets || []).find((x) => String(x.id) === id);
    setSheetId(id);
    setV((p) => ({
      ...p,
      taskName: s ? `${f(s, 'sheet_no')} · ${sheetSize(s)}` : '',
      materialNote: s ? `${s.material}${s.grade ? ` ${s.grade}` : ''}, ${f(s, 'thickness_mm')} mm` : '',
    }));
  };
  const options = (designs || []).map((d) => ({ value: String(d.id), label: d.label }));
  return (
    <FormModal title="New cutting work" onClose={onClose} onSave={() => api.post(`${NEST}/works/`, { ...v, quantity: v.quantity || 0 })}>
      <Field label="Project type *">
        <select className={inputCls} value={v.projectType} onChange={(e) => setV((p) => ({ ...p, projectType: e.target.value, designJobId: '', customerName: '' }))}>
          <option value="internal">Internal project</option>
          <option value="external">External project (outside customer)</option>
        </select>
      </Field>
      {v.projectType === 'internal' ? (
        <div>
          <span className={labelCls}>Project (design uploaded) *</span>
          <SearchableSelect placeholder="Type to search a project" value={v.designJobId} options={options} onChange={(id) => set('designJobId', id)} />
          {designs && !designs.length && <p className="text-[11px] text-amber-700 mt-1">No design is uploaded yet.</p>}
          {designId && designs && !!f(designs.find((d) => d.id === designId), 'files')?.length && (
            <p className="text-[11px] text-slate-500 mt-1">{designs.find((d) => d.id === designId)!.files.map((x: any) => x.name).join(', ')}</p>
          )}
        </div>
      ) : (
        <Field label="Customer name *">
          <input className={inputCls} list="nest-customers" value={v.customerName} onChange={(e) => set('customerName', e.target.value)} placeholder="Type the customer name" />
          <datalist id="nest-customers">{(customers || []).map((c: any) => <option key={c.id} value={c.companyName} />)}</datalist>
        </Field>
      )}
      <div>
        <span className={labelCls}>Select sheet (from Sheet Store) *</span>
        <SearchableSelect placeholder="Type sheet no., material or thickness" value={sheetId} options={sheetOptions} onChange={pickSheet} />
        {sheets && !sheetOptions.length && <p className="text-[11px] text-amber-700 mt-1">No sheet in the store. Add sheets in the Sheet Store first.</p>}
      </div>
      <Field label="Quantity *"><NumInput className={inputCls} type="number" min={1} value={v.quantity} onChange={(e) => set('quantity', e.target.value)} /></Field>
      <Field label="Material / thickness needed"><input className={inputCls} value={v.materialNote} onChange={(e) => set('materialNote', e.target.value)} placeholder="e.g. SS 304, 3 mm" /></Field>
      <Field label="Needed by"><input className={inputCls} type="date" value={v.requiredDate} onChange={(e) => set('requiredDate', e.target.value)} /></Field>
      <Field label="Remarks" wide><textarea className={inputCls} rows={2} value={v.remarks} onChange={(e) => set('remarks', e.target.value)} /></Field>
    </FormModal>
  );
}
