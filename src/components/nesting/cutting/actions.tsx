'use client';

import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import NumberInput from '../../common/NumberInput';
import SearchableSelect from '../../common/SearchableSelect';
import { Field, FormModal } from '../jobwork/shared';
import { btnGhost, inputCls, labelCls } from '../common';
import { kg, readFile, send, today, useLoad } from './lib';

interface Props { job: any; onClose: () => void; onSaved: () => void }

const MACHINES = ['Laser Cutting Machine', 'Plasma Cutting Machine', 'Gas Cutting', 'Shearing Machine', 'Water Jet'];

function MachineInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <>
      <input className={inputCls} list="cutting-machines" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Choose or type" />
      <datalist id="cutting-machines">{MACHINES.map((m) => <option key={m} value={m} />)}</datalist>
    </>
  );
}

export function PlanModal({ job, onClose, onSaved }: Props) {
  const [f, setF] = useState({ layoutReference: job.layoutReference || '', layoutNotes: job.layoutNotes || '', plannedSheets: job.plannedSheets || '', utilisationPercent: job.utilisationPercent || '', machine: job.machine || '', operator: job.operator || '' });
  const set = (k: string, v: any) => setF((x) => ({ ...x, [k]: v }));
  return (
    <FormModal title={`Nesting plan — ${job.number}`} onClose={onClose} onSave={async () => { await send(`jobs/${job.id}/plan/`, f); onSaved(); }}>
      <Field label="Layout / program reference"><input className={inputCls} value={f.layoutReference} onChange={(e) => set('layoutReference', e.target.value)} /></Field>
      <Field label="Cutting machine"><MachineInput value={f.machine} onChange={(v) => set('machine', v)} /></Field>
      <Field label="Operator"><input className={inputCls} value={f.operator} onChange={(e) => set('operator', e.target.value)} /></Field>
      <Field label="Sheets planned"><NumberInput className={inputCls} min={0} value={f.plannedSheets} onValue={(v) => set('plannedSheets', v)} /></Field>
      <Field label="Sheet utilisation %"><NumberInput className={inputCls} min={0} max={100} step="any" value={f.utilisationPercent} onValue={(v) => set('utilisationPercent', v)} /></Field>
      <Field label="Layout notes" wide><textarea className={inputCls} rows={3} value={f.layoutNotes} onChange={(e) => set('layoutNotes', e.target.value)} /></Field>
    </FormModal>
  );
}

export function StartModal({ job, onClose, onSaved }: Props) {
  const [machine, setMachine] = useState(job.machine || '');
  const [operator, setOperator] = useState(job.operator || '');
  return (
    <FormModal title={`Start cutting — ${job.number}`} onClose={onClose} onSave={async () => { await send(`jobs/${job.id}/start/`, { machine, operator }); onSaved(); }}>
      <Field label="Cutting machine *"><MachineInput value={machine} onChange={setMachine} /></Field>
      <Field label="Operator"><input className={inputCls} value={operator} onChange={(e) => setOperator(e.target.value)} /></Field>
    </FormModal>
  );
}

export function IssueModal({ job, onClose, onSaved }: Props) {
  const { data } = useLoad<any[]>('sheets/');
  const customer = job.materialOwnership === 'customer';
  const sheets = (data || []).filter((s) => s.quantity > 0 && (customer ? s.jobId === job.id : s.ownership === 'company'));
  const wanted = job.parts.map((p: any) => `${p.materialType} ${p.thicknessMm} mm`);
  const [sheetId, setSheetId] = useState('');
  const [quantity, setQuantity] = useState<any>(1);
  const [date, setDate] = useState(today());
  const sheet = sheets.find((s) => String(s.id) === sheetId);
  return (
    <FormModal title={`Issue sheets — ${job.number}`} onClose={onClose} onSave={async () => { await send(`jobs/${job.id}/issue/`, { sheetId: Number(sheetId), quantity, date }); onSaved(); }}>
      <p className="sm:col-span-2 text-xs text-slate-600">Needed: <b>{Array.from(new Set(wanted)).join(', ')}</b>{customer && ' — this job uses the customer’s own material.'}</p>
      <div className="sm:col-span-2">
        <span className={labelCls}>Sheet from Nesting Store *</span>
        <SearchableSelect value={sheetId} onChange={setSheetId} placeholder={data && !sheets.length ? 'No sheet available — add stock in Nesting Store' : 'Search sheet'}
          options={sheets.map((s) => ({ value: String(s.id), label: `${s.sheetNo} · ${s.materialType} ${s.thicknessMm} mm · ${s.lengthMm} x ${s.widthMm} · ${s.quantity} pcs · ${kg(s.unitWeightKg)}/pc${s.kind !== 'full' ? ' · remnant' : ''}`, keywords: `${s.grade} ${s.location}` }))} />
      </div>
      <Field label="Number of sheets *"><NumberInput className={inputCls} min={1} max={sheet?.quantity} value={quantity} onValue={setQuantity} /></Field>
      <Field label="Date"><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      {sheet && <p className="sm:col-span-2 text-xs font-bold">Issue weight: {kg(sheet.unitWeightKg * Number(quantity || 0))}</p>}
    </FormModal>
  );
}

export function RequestMaterialModal({ job, onClose, onSaved }: Props) {
  const p = job.parts[0] || {};
  const [f, setF] = useState<any>({ fromStore: 'Main Store', materialType: p.materialType || 'MS', thicknessMm: p.thicknessMm || '', size: '2500 x 1250', quantity: '', remarks: '' });
  const set = (k: string, v: any) => setF((x: any) => ({ ...x, [k]: v }));
  return (
    <FormModal title={`Ask the store for sheets — ${job.number}`} onClose={onClose} onSave={async () => { await send(`jobs/${job.id}/material-request/`, f); onSaved(); }}>
      <Field label="Ask from"><select className={inputCls} value={f.fromStore} onChange={(e) => set('fromStore', e.target.value)}><option>Main Store</option><option>Production Store</option></select></Field>
      <Field label="Material"><input className={inputCls} value={f.materialType} onChange={(e) => set('materialType', e.target.value)} /></Field>
      <Field label="Thickness mm *"><NumberInput className={inputCls} min={0} step="any" value={f.thicknessMm} onValue={(v) => set('thicknessMm', v)} /></Field>
      <Field label="Sheet size"><input className={inputCls} value={f.size} onChange={(e) => set('size', e.target.value)} /></Field>
      <Field label="Number of sheets *"><NumberInput className={inputCls} min={1} value={f.quantity} onValue={(v) => set('quantity', v)} /></Field>
      <Field label="Remarks"><input className={inputCls} value={f.remarks} onChange={(e) => set('remarks', e.target.value)} /></Field>
    </FormModal>
  );
}

export function ReturnModal({ issue, onClose, onSaved }: { issue: any; onClose: () => void; onSaved: () => void }) {
  const [untouched, setUntouched] = useState<any>('');
  const [remnants, setRemnants] = useState<any[]>([]);
  const [scrap, setScrap] = useState<any>('');
  const [loss, setLoss] = useState<any>('');
  const [final, setFinal] = useState(true);
  const density: Record<string, number> = { MS: 7850, SS: 8000, Aluminium: 2700, GI: 7850, Copper: 8960, Brass: 8500, Other: 7850 };
  const weightOf = (r: any) => Number(r.weightKg) || (Number(r.areaM2) || (Number(r.lengthMm) * Number(r.widthMm)) / 1e6 || 0) * (issue.thicknessMm / 1000) * (density[issue.materialType] || 7850);
  const back = Number(untouched || 0) * issue.unitWeightKg + remnants.reduce((a, r) => a + weightOf(r), 0);
  const left = issue.balanceKg - back - Number(scrap || 0) - Number(loss || 0);
  const setRow = (i: number, k: string, v: any) => setRemnants((all) => all.map((r, n) => (n === i ? { ...r, [k]: v } : r)));
  const attach = async (i: number, file?: File) => {
    if (!file) return;
    try { const read = await readFile(file); setRemnants((all) => all.map((r, n) => (n === i ? { ...r, ...read } : r))); }
    catch (e: any) { alert(e.message); }
  };
  return (
    <FormModal title={`Return & scrap — ${issue.number} (${issue.sheetNo})`} onClose={onClose}
      onSave={async () => { await send(`issues/${issue.id}/return/`, { untouchedQty: untouched, remnants, scrapKg: scrap, lossKg: loss, final }); onSaved(); }}>
      <p className="sm:col-span-2 text-xs text-slate-600">
        Issued {issue.quantity} x {issue.materialType} {issue.thicknessMm} mm = <b>{kg(issue.weightKg)}</b>. Still to account: <b>{kg(issue.balanceKg)}</b>.
      </p>
      <Field label="Sheets not touched, going back"><NumberInput className={inputCls} min={0} value={untouched} onValue={setUntouched} /></Field>
      <div />
      <div className="sm:col-span-2 space-y-2">
        <span className={labelCls}>Remaining reusable sheets (each gets a new Remnant ID)</span>
        {remnants.map((r, i) => (
          <div key={i} className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-2.5 border border-slate-200 rounded-xl bg-slate-50/60">
            <select aria-label="Remnant type" className={inputCls} value={r.kind} onChange={(e) => setRow(i, 'kind', e.target.value)}>
              <option value="remnant">Offcut / remnant</option><option value="partial">Partly used sheet</option>
            </select>
            <NumberInput aria-label="Length mm" placeholder="Length mm" className={inputCls} min={0} step="any" value={r.lengthMm} onValue={(v) => setRow(i, 'lengthMm', v)} />
            <NumberInput aria-label="Width mm" placeholder="Width mm" className={inputCls} min={0} step="any" value={r.widthMm} onValue={(v) => setRow(i, 'widthMm', v)} />
            <NumberInput aria-label="Usable area m2" placeholder="Area m² (odd shape)" className={inputCls} min={0} step="any" value={r.areaM2} onValue={(v) => setRow(i, 'areaM2', v)} />
            <NumberInput aria-label="Measured weight kg" placeholder={`Weight kg (${weightOf({ ...r, weightKg: '' }).toFixed(1)})`} className={inputCls} min={0} step="any" value={r.weightKg} onValue={(v) => setRow(i, 'weightKg', v)} />
            <input aria-label="Location" className={`${inputCls} col-span-2`} placeholder="Keep at (rack)" value={r.location} onChange={(e) => setRow(i, 'location', e.target.value)} />
            <label className="col-span-2 text-[11px] text-slate-500">Photo / DXF (optional)<input type="file" className="block text-[11px]" onChange={(e) => attach(i, e.target.files?.[0])} /></label>
            <button type="button" aria-label="Remove remnant" onClick={() => setRemnants(remnants.filter((_, n) => n !== i))} className="justify-self-end p-1.5 text-rose-500"><Trash2 className="w-4 h-4" /></button>
          </div>
        ))}
        <button type="button" className={btnGhost} onClick={() => setRemnants([...remnants, { kind: 'remnant', lengthMm: '', widthMm: '', areaM2: '', weightKg: '', location: '' }])}><Plus className="w-3.5 h-3.5" /> Add remaining sheet</button>
      </div>
      <Field label="Scrap (kg)"><NumberInput className={inputCls} min={0} step="any" value={scrap} onValue={setScrap} /></Field>
      <Field label="Process loss (kg)"><NumberInput className={inputCls} min={0} step="any" value={loss} onValue={setLoss} /></Field>
      <label className="sm:col-span-2 flex items-center gap-2 text-xs font-bold"><input type="checkbox" checked={final} onChange={(e) => setFinal(e.target.checked)} /> Nothing more will come back from this issue (finish reconciliation)</label>
      <p className={`sm:col-span-2 text-xs font-bold ${left < -issue.balanceKg * 0.01 ? 'text-rose-600' : 'text-slate-700'}`}>
        Returned {kg(back)} · {final ? 'Used in parts' : 'Left to account'} {kg(Math.max(0, left))}{final && ` · Net consumption ${kg(issue.weightKg - issue.returnedKg - back)}`}
      </p>
    </FormModal>
  );
}

export function EntryModal({ job, onClose, onSaved }: Props) {
  const open = job.parts.filter((p: any) => p.pendingQty > 0);
  const [f, setF] = useState<any>({ date: today(), partId: open[0]?.id || '', goodQty: '', rejectedQty: '', machine: job.machine || '', operator: job.operator || '', materialUsed: '', remarks: '' });
  const set = (k: string, v: any) => setF((x: any) => ({ ...x, [k]: v }));
  const part = job.parts.find((p: any) => p.id === Number(f.partId));
  return (
    <FormModal title={`Daily cutting — ${job.number} · ${job.party}`} onClose={onClose} onSave={async () => { await send(`jobs/${job.id}/entry/`, { ...f, partId: Number(f.partId) }); onSaved(); }}>
      <Field label="Date"><input type="date" max={today()} className={inputCls} value={f.date} onChange={(e) => set('date', e.target.value)} /></Field>
      <Field label="Part *">
        <select className={inputCls} value={f.partId} onChange={(e) => set('partId', e.target.value)}>
          {open.map((p: any) => <option key={p.id} value={p.id}>{p.partName} ({p.thicknessMm} mm) — {p.pendingQty} pending</option>)}
        </select>
      </Field>
      {part && <p className="sm:col-span-2 text-xs text-slate-600">Drawing {part.drawingNumber || '-'} · Required <b>{part.requiredQty}</b> · Done earlier <b>{part.goodQty}</b> · Pending after this entry <b>{Math.max(0, part.pendingQty - Number(f.goodQty || 0))}</b></p>}
      <Field label="Today's good quantity"><NumberInput className={inputCls} min={0} max={part?.pendingQty} value={f.goodQty} onValue={(v) => set('goodQty', v)} /></Field>
      <Field label="Rejected quantity"><NumberInput className={inputCls} min={0} value={f.rejectedQty} onValue={(v) => set('rejectedQty', v)} /></Field>
      <Field label="Machine"><MachineInput value={f.machine} onChange={(v) => set('machine', v)} /></Field>
      <Field label="Operator"><input className={inputCls} value={f.operator} onChange={(e) => set('operator', e.target.value)} /></Field>
      <Field label="Material used"><input className={inputCls} value={f.materialUsed} onChange={(e) => set('materialUsed', e.target.value)} placeholder="e.g. 1 sheet MS 3 mm" /></Field>
      <Field label="Remarks"><input className={inputCls} value={f.remarks} onChange={(e) => set('remarks', e.target.value)} /></Field>
    </FormModal>
  );
}

/** Hand over to Production (internal) or deliver to the customer (external). */
export function DispatchModal({ job, onClose, onSaved }: Props) {
  const internal = job.jobType === 'internal';
  const [qty, setQty] = useState<Record<number, any>>(() => Object.fromEntries(job.parts.map((p: any) => [p.id, p.readyQty || ''])));
  const [material, setMaterial] = useState<Record<number, any>>({});
  const [f, setF] = useState({ date: today(), vehicleNo: '', receivedBy: '', remarks: '' });
  const held = (job.customerSheets || []).filter((s: any) => s.quantity > 0);
  const save = async () => {
    await send(`jobs/${job.id}/dispatch/`, {
      ...f,
      lines: Object.entries(qty).map(([partId, q]) => ({ partId: Number(partId), qty: q })),
      materialReturned: Object.entries(material).map(([sheetId, q]) => ({ sheetId: Number(sheetId), qty: q })),
    });
    onSaved();
  };
  return (
    <FormModal title={`${internal ? 'Hand over to Production' : 'Deliver to customer'} — ${job.number}`} onClose={onClose} onSave={save}>
      <div className="sm:col-span-2 space-y-1.5">
        {job.parts.map((p: any) => (
          <div key={p.id} className="flex items-center gap-3 text-xs">
            <span className="flex-1"><b>{p.partName}</b> · cut {p.goodQty} · already sent {p.receivedQty + p.inTransitQty} · ready <b>{p.readyQty}</b></span>
            <NumberInput aria-label={`Quantity of ${p.partName}`} className={`${inputCls} !w-28 text-right`} min={0} max={p.readyQty} value={qty[p.id] ?? ''} onValue={(v) => setQty((q) => ({ ...q, [p.id]: v }))} />
          </div>
        ))}
      </div>
      {held.length > 0 && (
        <div className="sm:col-span-2 space-y-1.5">
          <span className={labelCls}>Customer’s material going back</span>
          {held.map((s: any) => (
            <div key={s.id} className="flex items-center gap-3 text-xs">
              <span className="flex-1">{s.sheetNo} · {s.materialType} {s.thicknessMm} mm {s.lengthMm} x {s.widthMm} · {s.quantity} pcs</span>
              <NumberInput aria-label={`Return ${s.sheetNo}`} className={`${inputCls} !w-28 text-right`} min={0} max={s.quantity} value={material[s.id] ?? ''} onValue={(v) => setMaterial((m) => ({ ...m, [s.id]: v }))} />
            </div>
          ))}
        </div>
      )}
      <Field label="Date"><input type="date" className={inputCls} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
      {!internal && <Field label="Vehicle number"><input className={inputCls} value={f.vehicleNo} onChange={(e) => setF({ ...f, vehicleNo: e.target.value })} /></Field>}
      {!internal && <Field label="Received by (customer side)"><input className={inputCls} value={f.receivedBy} onChange={(e) => setF({ ...f, receivedBy: e.target.value })} /></Field>}
      <Field label="Remarks" wide><input className={inputCls} value={f.remarks} onChange={(e) => setF({ ...f, remarks: e.target.value })} /></Field>
    </FormModal>
  );
}

export function ReceiveModal({ dispatch, onClose, onSaved }: { dispatch: any; onClose: () => void; onSaved: () => void }) {
  const [got, setGot] = useState<Record<number, any>>(() => Object.fromEntries(dispatch.lines.map((l: any) => [l.partId, l.qty])));
  return (
    <FormModal title={`Receive ${dispatch.number} — ${dispatch.party}`} onClose={onClose}
      onSave={async () => { await send(`dispatches/${dispatch.id}/receive/`, { lines: Object.entries(got).map(([partId, received]) => ({ partId: Number(partId), received: received || 0 })) }); onSaved(); }}>
      <div className="sm:col-span-2 space-y-1.5">
        {dispatch.lines.map((l: any) => (
          <div key={l.partId} className="flex items-center gap-3 text-xs">
            <span className="flex-1"><b>{l.partName}</b> ({l.drawingNumber || 'no drawing'}) — handed over {l.qty}</span>
            <NumberInput aria-label={`Received ${l.partName}`} className={`${inputCls} !w-28 text-right`} min={0} max={l.qty} value={got[l.partId] ?? ''} onValue={(v) => setGot((g) => ({ ...g, [l.partId]: v }))} />
          </div>
        ))}
        <p className="text-[11px] text-slate-500">Enter what you actually counted. A shortfall stays pending with Nesting.</p>
      </div>
    </FormModal>
  );
}

export function CustomerMaterialModal({ job, onClose, onSaved }: Props) {
  const p = job.parts[0] || {};
  const [f, setF] = useState<any>({ materialType: p.materialType || 'MS', grade: p.grade || '', thicknessMm: p.thicknessMm || '', lengthMm: 2500, widthMm: 1250, quantity: '', unitWeightKg: '', location: '' });
  const set = (k: string, v: any) => setF((x: any) => ({ ...x, [k]: v }));
  const number = (k: string, label: string) => <Field label={label}><NumberInput className={inputCls} min={0} step="any" value={f[k]} onValue={(v) => set(k, v)} /></Field>;
  return (
    <FormModal title={`Receive customer material — ${job.number}`} onClose={onClose} onSave={async () => { await send(`jobs/${job.id}/material-in/`, f); onSaved(); }}>
      <Field label="Material"><input className={inputCls} value={f.materialType} onChange={(e) => set('materialType', e.target.value)} /></Field>
      <Field label="Grade"><input className={inputCls} value={f.grade} onChange={(e) => set('grade', e.target.value)} /></Field>
      {number('thicknessMm', 'Thickness mm *')}
      {number('lengthMm', 'Length mm')}
      {number('widthMm', 'Width mm')}
      {number('quantity', 'Number of sheets *')}
      {number('unitWeightKg', 'Actual weight per sheet (kg, optional)')}
      <Field label="Keep at"><input className={inputCls} value={f.location} onChange={(e) => set('location', e.target.value)} /></Field>
    </FormModal>
  );
}
