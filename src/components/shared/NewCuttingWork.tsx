'use client';

import { DateInput } from '@/components/ui/DateInput';
import React, { useEffect, useState } from 'react';
import { api } from '../../lib/apiClient';
import { useERP } from '../../context/ERPContext';
import SearchableSelect from '../common/SearchableSelect';
import { NumInput } from '@/components/ui/NumInput';
import { Field, FormModal } from './listKit';
import { inputCls, labelCls } from './ui';
import { f, NEST, nestGet, sheetChoices, sheetLabel, sheetRuleNote, sheetSize } from './nesting';

/** A new cutting work. For our own projects only those whose design is uploaded can be picked. */
export function NewCuttingWork({ designId = '', part, onClose }: { designId?: string; part?: any; onClose: () => void }) {
  if (part) return <PartCuttingWork part={part} onClose={onClose} />;
  return <ProjectCuttingWork designId={designId} onClose={onClose} />;
}

/** Nesting one uploaded part: what to cut and the quantity come from the part. */
function PartCuttingWork({ part, onClose }: { part: any; onClose: () => void }) {
  const left = Math.max(1, part.quantity - Number(f(part, 'cut_qty') || 0));
  const thk = f(part, 'thickness_mm');
  const [v, setV] = useState({ quantity: String(left), materialNote: [part.material, thk ? `${thk} mm` : ''].filter(Boolean).join(', '), requiredDate: '', remarks: '' });
  const set = (k: keyof typeof v, value: string) => setV((p) => ({ ...p, [k]: value }));
  return (
    <FormModal title={`Start nesting — ${f(part, 'part_no')} ${f(part, 'part_name')}`} onClose={onClose}
      onSave={() => api.post(`${NEST}/works/`, { ...v, designPartId: part.id })}>
      <div className="sm:col-span-2 lg:col-span-3 text-xs p-3 rounded-xl bg-slate-50 border border-slate-200">
        <b>{f(part, 'label')}</b>
        <div className="text-slate-600">Part {f(part, 'part_no')} · {f(part, 'part_name')} · needed {part.quantity}, cut {f(part, 'cut_qty') || 0} · drawing {f(part, 'file_name')}</div>
      </div>
      <Field label="Quantity to cut *"><NumInput className={inputCls} type="number" min={1} value={v.quantity} onChange={(e) => set('quantity', e.target.value)} /></Field>
      <Field label="Material / thickness"><input className={inputCls} value={v.materialNote} onChange={(e) => set('materialNote', e.target.value)} /></Field>
      <Field label="Needed by"><DateInput className={inputCls} value={v.requiredDate} onChange={(e) => set('requiredDate', e.target.value)} /></Field>
      <Field label="Remarks" wide><textarea className={inputCls} rows={2} value={v.remarks} onChange={(e) => set('remarks', e.target.value)} /></Field>
    </FormModal>
  );
}

function ProjectCuttingWork({ designId, onClose }: { designId: string; onClose: () => void }) {
  const { customers } = useERP();
  const [designs, setDesigns] = useState<any[] | null>(null);
  const [v, setV] = useState({ projectType: 'internal', designJobId: designId, customerName: '', projectName: '', taskName: '', quantity: '1', materialNote: '', requiredDate: '', remarks: '' });
  const set = (k: keyof typeof v, value: string) => setV((p) => ({ ...p, [k]: value }));
  useEffect(() => { nestGet('designs/').then((d) => setDesigns(d?.items || [])).catch(() => setDesigns([])); }, []);
  const [sheets, setSheets] = useState<any[] | null>(null);
  const [sheetId, setSheetId] = useState('');
  const [sheetCount, setSheetCount] = useState('1');
  useEffect(() => { nestGet('sheets/').then((d) => setSheets(d?.items || [])).catch(() => setSheets([])); }, []);

  // Pull title, quantity, target date, and material hint from the selected project's design job
  const fillFromDesign = (id: string, list?: any[]) => {
    const src = list || designs || [];
    const d = src.find((x) => String(x.id) === String(id));
    if (!d) {
      set('designJobId', id);
      return;
    }
    const rawRemarks = String(d.remarks || '');
    const matMatch = rawRemarks.match(/(?:SS\s*\d{3}|MS|CS|GI|AL)[^,;\n]{0,20}(?:\d+(?:\.\d+)?\s*mm)?/i);
    const qty = Number(f(d, 'quantity') || 0);
    const due = String(f(d, 'delivery_date') || '').slice(0, 10);
    const title = String(f(d, 'drawing_title') || f(d, 'product_name') || '').trim();
    setV((p) => ({
      ...p,
      designJobId: String(d.id),
      taskName: title || p.taskName,
      quantity: qty > 0 ? String(qty) : (p.quantity && p.quantity !== '0' ? p.quantity : '1'),
      requiredDate: due || p.requiredDate,
      materialNote: matMatch ? matMatch[0].trim() : p.materialNote,
    }));
  };

  useEffect(() => {
    if (!designs || !designs.length) return;
    if (designId) {
      fillFromDesign(designId, designs);
    } else if (!v.designJobId && v.projectType === 'internal' && designs.length === 1) {
      fillFromDesign(String(designs[0].id), designs);
    }
  }, [designs, designId]); // eslint-disable-line react-hooks/exhaustive-deps

  // whose work it is decides which store sheets may be used (customer's own material first)
  const design = (designs || []).find((d) => String(d.id) === String(v.designJobId));
  const customer = v.projectType === 'internal' ? f(design, 'customer_name') || '' : v.customerName.trim();
  const choice = sheetChoices(sheets || [], customer);
  const sheetOptions = choice.usable.map((s) => ({ value: String(s.id), label: sheetLabel(s) }));
  useEffect(() => { if (sheetId && !sheetOptions.some((o) => o.value === sheetId)) setSheetId(''); }, [customer]); // eslint-disable-line react-hooks/exhaustive-deps
  const pickSheet = (id: string) => {
    const s = (sheets || []).find((x) => String(x.id) === id);
    setSheetId(id);
    setV((p) => ({
      ...p,
      taskName: p.taskName || (s ? `${f(s, 'sheet_no')} · ${sheetSize(s)}` : ''),
      materialNote: s ? `${s.material}${s.grade ? ` ${s.grade}` : ''}, ${f(s, 'thickness_mm')} mm` : p.materialNote,
    }));
  };
  const options = (designs || []).map((d) => ({ value: String(d.id), label: d.label }));
  const note = sheetRuleNote(customer, choice.own, choice.held);
  return (
    <FormModal title="New cutting work" onClose={onClose}
      onSave={() => api.post(`${NEST}/works/`, { ...v, quantity: v.quantity || 1, ...(sheetId ? { sheetId, sheets: sheetCount || 1 } : {}) })}>
      <Field label="Project type *">
        <select className={inputCls} value={v.projectType} onChange={(e) => { setSheetId(''); setV((p) => ({ ...p, projectType: e.target.value, designJobId: '', customerName: '', projectName: '' })); }}>
          <option value="internal">Internal project</option>
          <option value="external">External project (outside customer)</option>
        </select>
      </Field>
      {v.projectType === 'internal' ? (
        <div>
          <span className={labelCls}>Project (design uploaded) *</span>
          <SearchableSelect placeholder="Type to search a project" value={v.designJobId} options={options} onChange={(id) => fillFromDesign(id)} />
          {designs && !designs.length && <p className="text-[11px] text-amber-700 mt-1">No design with an uploaded drawing yet. Upload a drawing on Design Jobs first.</p>}
          {design && (
            <div className="text-[11px] text-slate-600 mt-1 space-y-0.5">
              <div>
                <b>{f(design, 'design_job_number')}</b>
                {f(design, 'designer') ? ` · Designer: ${f(design, 'designer')}` : ''}
                {f(design, 'delivery_date') ? ` · Due: ${String(f(design, 'delivery_date')).slice(0, 10)}` : ''}
                {Number(f(design, 'parts_count') || 0) > 0 && ` · ${f(design, 'parts_count')} part(s)`}
              </div>
              {!!f(design, 'files')?.length && (
                <div className="text-slate-500 truncate" title={design.files.map((x: any) => x.name).join(', ')}>
                  Files: {design.files.map((x: any) => x.name).join(', ')}
                </div>
              )}
              {Number(f(design, 'parts_count') || 0) > 0 && (
                <div className="text-sky-700 font-semibold">Tip: this project has part drawings — cut them from the Projects tab so part no. &amp; drawings flow to Production.</div>
              )}
            </div>
          )}
        </div>
      ) : (
        <>
          <Field label="Customer name *">
            <input className={inputCls} list="nest-customers" value={v.customerName} onChange={(e) => set('customerName', e.target.value)} placeholder="Type the customer name" />
            <datalist id="nest-customers">{(customers || []).map((c: any) => <option key={c.id} value={c.companyName} />)}</datalist>
          </Field>
          <Field label="Job / reference"><input className={inputCls} value={v.projectName} onChange={(e) => set('projectName', e.target.value)} placeholder="e.g. customer PO or job" /></Field>
        </>
      )}
      <Field label="What to cut *"><input className={inputCls} value={v.taskName} onChange={(e) => set('taskName', e.target.value)} placeholder="e.g. Flange 300 dia" /></Field>
      <Field label="Quantity *"><NumInput className={inputCls} type="number" min={1} value={v.quantity} onChange={(e) => set('quantity', e.target.value)} /></Field>
      <div className="sm:col-span-2">
        <span className={labelCls}>Sheet from Sheet Store</span>
        <SearchableSelect placeholder="Type sheet no., material or thickness" value={sheetId} options={sheetOptions} onChange={pickSheet} />
        {note && <p className="text-[11px] text-emerald-700 mt-1">{note}</p>}
        <p className="text-[11px] text-slate-500 mt-1">
          {sheetId ? 'The sheet is taken out of the store now and the work goes for approval.' : 'You can also take the plate later from the work.'}
        </p>
        {sheets && !sheetOptions.length && <p className="text-[11px] text-amber-700 mt-1">No usable sheet in the store. Add sheets in the Sheet Store first.</p>}
      </div>
      {sheetId && <Field label="Number of sheets *"><NumInput className={inputCls} type="number" min={1} value={sheetCount} onChange={(e) => setSheetCount(e.target.value)} /></Field>}
      <Field label="Material / thickness needed"><input className={inputCls} value={v.materialNote} onChange={(e) => set('materialNote', e.target.value)} placeholder="e.g. SS 304, 3 mm" /></Field>
      <Field label="Needed by"><DateInput className={inputCls} value={v.requiredDate} onChange={(e) => set('requiredDate', e.target.value)} /></Field>
      <Field label="Remarks" wide><textarea className={inputCls} rows={2} value={v.remarks} onChange={(e) => set('remarks', e.target.value)} /></Field>
    </FormModal>
  );
}

/** Change a cutting work: what to cut, quantity, dates, and (external) the customer. */
export function EditCuttingWork({ work, onClose }: { work: any; onClose: () => void }) {
  const { customers } = useERP();
  const external = f(work, 'project_type') === 'external';
  const fromPart = !!f(work, 'design_part_id');
  const [v, setV] = useState({
    taskName: String(f(work, 'task_name') || ''), quantity: String(work.quantity ?? ''), materialNote: String(f(work, 'material_note') || ''),
    requiredDate: String(f(work, 'required_date') || ''), remarks: String(work.remarks || ''),
    customerName: String(f(work, 'customer_name') || ''), projectName: String(f(work, 'project_name') || ''),
  });
  const set = (k: keyof typeof v, value: string) => setV((p) => ({ ...p, [k]: value }));
  const body = { quantity: v.quantity, materialNote: v.materialNote, requiredDate: v.requiredDate || null, remarks: v.remarks,
    ...(fromPart ? {} : { taskName: v.taskName }), ...(external ? { customerName: v.customerName, projectName: v.projectName } : {}) };
  return (
    <FormModal title={`Edit — ${work.number}`} onClose={onClose} onSave={() => api.patch(`${NEST}/works/${work.id}/`, body)}>
      {external ? (
        <>
          <Field label="Customer name *">
            <input className={inputCls} list="nest-customers-edit" value={v.customerName} onChange={(e) => set('customerName', e.target.value)} />
            <datalist id="nest-customers-edit">{(customers || []).map((c: any) => <option key={c.id} value={c.companyName} />)}</datalist>
          </Field>
          <Field label="Job / reference"><input className={inputCls} value={v.projectName} onChange={(e) => set('projectName', e.target.value)} /></Field>
        </>
      ) : (
        <div className="text-xs self-end text-slate-600"><b>Internal:</b> {f(work, 'project_name')}</div>
      )}
      <Field label="What to cut *"><input className={inputCls} value={v.taskName} disabled={fromPart} onChange={(e) => set('taskName', e.target.value)} /></Field>
      <Field label={`Quantity *${Number(f(work, 'done_qty') || 0) ? ` (${f(work, 'done_qty')} already cut)` : ''}`}><NumInput className={inputCls} type="number" min={1} value={v.quantity} onChange={(e) => set('quantity', e.target.value)} /></Field>
      <Field label="Material / thickness needed"><input className={inputCls} value={v.materialNote} onChange={(e) => set('materialNote', e.target.value)} /></Field>
      <Field label="Needed by"><DateInput className={inputCls} value={v.requiredDate} onChange={(e) => set('requiredDate', e.target.value)} /></Field>
      <Field label="Remarks" wide><textarea className={inputCls} rows={2} value={v.remarks} onChange={(e) => set('remarks', e.target.value)} /></Field>
    </FormModal>
  );
}
