'use client';

import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { api } from '../../../lib/apiClient';
import NumberInput from '../../common/NumberInput';
import SearchableSelect from '../../common/SearchableSelect';
import { downloadCsv, Field, FormModal, Header, Table } from '../jobwork/shared';
import { ERPModal } from '../../ui/ERPModal';
import { btnGhost, btnPrimary, inputCls, labelCls } from '../common';
import { act, BASE, downloadStored, kg, MATERIALS, send, THICKNESS, useLoad, when } from './lib';

const TABS: [string, string, (s: any) => boolean][] = [
  ['all', 'All in stock', (s) => s.quantity > 0],
  ['full', 'Full sheets', (s) => s.quantity > 0 && s.kind === 'full' && s.ownership === 'company'],
  ['partial', 'Partly used', (s) => s.quantity > 0 && s.kind === 'partial' && s.ownership === 'company'],
  ['remnant', 'Reusable remnants', (s) => s.quantity > 0 && s.kind === 'remnant' && s.ownership === 'company'],
  ['customer', 'Customer-owned', (s) => s.quantity > 0 && s.ownership === 'customer'],
  ['used', 'Used up', (s) => s.quantity === 0],
];

function AddStock({ wanted, onClose, onSaved }: { wanted?: any; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<any>({ materialType: 'MS', materialName: '', grade: '', thicknessMm: '', lengthMm: 2500, widthMm: 1250, quantity: '', unitWeightKg: '', kind: 'full', uom: 'PCS', location: '', ratePerKg: '', itemCode: '', storeQty: '', remarks: '',
    ...(wanted ? { requestId: wanted.id, materialType: wanted.materialType, thicknessMm: String(wanted.thicknessMm), quantity: wanted.quantity, remarks: wanted.number } : {}) });
  const [items, setItems] = useState<any[]>([]);
  const set = (k: string, v: any) => setF((x: any) => ({ ...x, [k]: v }));
  useEffect(() => { api.get('/items/').then((d: any) => setItems(Array.isArray(d) ? d : d?.results || [])).catch(() => setItems([])); }, []);
  const item = items.find((i) => i.itemCode === f.itemCode);
  const number = (k: string, label: string) => <Field label={label}><NumberInput className={inputCls} min={0} step="any" value={f[k]} onValue={(v) => set(k, v)} /></Field>;
  const input = (k: string, label: string) => <Field label={label}><input className={inputCls} value={f[k]} onChange={(e) => set(k, e.target.value)} /></Field>;
  return (
    <FormModal title={wanted ? `Transfer for ${wanted.number} — ${wanted.jobNumber}` : 'Add sheets to Nesting Store'} onClose={onClose} onSave={async () => { await send('sheets/', f); onSaved(); }}>
      <div className="sm:col-span-2">
        <span className={labelCls}>Take from Main / Production Store (leave empty for opening stock or direct purchase)</span>
        <SearchableSelect value={f.itemCode} onChange={(v) => set('itemCode', v)} placeholder="Search item master"
          options={items.map((i) => ({ value: i.itemCode, label: `${i.itemCode} — ${i.itemName}`, keywords: i.category }))} />
      </div>
      {f.itemCode && number('storeQty', `Quantity to deduct from the store (${item?.uom || ''}) *`)}
      <Field label="Material type *"><select className={inputCls} value={f.materialType} onChange={(e) => set('materialType', e.target.value)}>{MATERIALS.map((m) => <option key={m}>{m}</option>)}</select></Field>
      {input('materialName', 'Material name')}
      {input('grade', 'Grade')}
      <Field label="Thickness mm *"><input className={inputCls} list="thickness" inputMode="decimal" value={f.thicknessMm} onChange={(e) => set('thicknessMm', e.target.value)} /><datalist id="thickness">{THICKNESS.map((t) => <option key={t} value={t} />)}</datalist></Field>
      {number('lengthMm', 'Length mm')}
      {number('widthMm', 'Width mm')}
      {number('quantity', 'Number of sheets *')}
      {number('unitWeightKg', 'Actual weight per sheet kg (empty = calculated)')}
      <Field label="Type"><select className={inputCls} value={f.kind} onChange={(e) => set('kind', e.target.value)}><option value="full">Full sheet</option><option value="partial">Partly used sheet</option><option value="remnant">Remnant</option></select></Field>
      <Field label="UOM"><select className={inputCls} value={f.uom} onChange={(e) => set('uom', e.target.value)}><option>PCS</option><option>KG</option><option value="m2">m²</option></select></Field>
      {input('location', 'Storage location')}
      {number('ratePerKg', 'Rate ₹ per kg')}
    </FormModal>
  );
}

function SheetHistory({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) {
  const { data, load } = useLoad<any>(`sheets/${id}/`);
  const [location, setLocation] = useState<string | null>(null);
  const [quantity, setQuantity] = useState<any>('');
  const [remarks, setRemarks] = useState('');
  const save = async () => {
    try {
      await api.patch(`${BASE}/sheets/${id}/`, { location: location ?? data.location, quantity, remarks });
      setQuantity(''); setRemarks(''); load(); onChanged();
    } catch (e: any) { alert(e?.data?.error || e.message); }
  };
  return (
    <ERPModal isOpen onClose={onClose} size="3xl" title={data ? `${data.sheetNo} — ${data.materialType} ${data.thicknessMm} mm` : 'Sheet'}>
      {data && (
        <div className="space-y-3 text-xs">
          <p>{data.lengthMm} x {data.widthMm} mm · {kg(data.unitWeightKg)} per piece{data.weightIsActual ? ' (weighed)' : ' (calculated)'} · {data.quantity} pcs{data.parentNo && ` · cut from ${data.parentNo}`}</p>
          {data.files.map((f: any) => <button key={f.id} className="text-crm-brand-700 font-semibold hover:underline mr-3" onClick={() => downloadStored(f.id)}>{f.name}</button>)}
          <div className="flex flex-wrap gap-2 items-center">
            <input className={`${inputCls} !w-40`} placeholder="Location" value={location ?? data.location} onChange={(e) => setLocation(e.target.value)} />
            <NumberInput className={`${inputCls} !w-44`} placeholder="Correct quantity (admin)" min={0} value={quantity} onValue={setQuantity} />
            <input className={`${inputCls} !w-56`} placeholder="Reason for correction" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
            <button className={btnGhost} onClick={save}>Save</button>
          </div>
          <Table head={['When', 'Movement', 'Pieces', 'Weight', 'Job', 'By', 'Remarks']} rows={data.movements} empty="No movement">
            {data.movements.map((m: any, i: number) => <tr key={i}><td>{when(m.at)}</td><td className="capitalize">{m.kind.replace(/_/g, ' ')}</td><td>{m.quantity > 0 ? '+' : ''}{m.quantity}</td><td>{kg(m.weightKg)}</td><td>{m.jobNumber || '-'}</td><td>{m.by}</td><td>{m.remarks}</td></tr>)}
          </Table>
        </div>
      )}
    </ERPModal>
  );
}

export default function NestingStore() {
  const { data, problem, load } = useLoad<any[]>('sheets/');
  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState<{ wanted?: any } | null>(null);
  const requests = useLoad<any[]>('material-requests/');
  const waiting = (requests.data || []).filter((r) => r.status === 'open');
  const reload = () => { load(); requests.load(); };
  const [history, setHistory] = useState<number | null>(null);
  const filter = TABS.find((t) => t[0] === tab)![2];
  const rows = data && data.filter(filter).filter((s) => `${s.sheetNo} ${s.materialName} ${s.materialType} ${s.grade} ${s.thicknessMm}mm ${s.location} ${s.customerName}`.toLowerCase().includes(search.toLowerCase()));
  const total = (rows || []).reduce((a, s) => ({ pcs: a.pcs + s.quantity, kg: a.kg + s.totalWeightKg, m2: a.m2 + s.totalAreaM2 }), { pcs: 0, kg: 0, m2: 0 });
  return (
    <>
      <Header title="Nesting Store" problem={problem} hint={`Shown: ${total.pcs} pcs · ${kg(total.kg)} · ${total.m2.toFixed(2)} m²`}
        action={<div className="flex gap-2">
          <button className={btnGhost} onClick={() => downloadCsv('nesting-store.csv', [['Sheet ID', 'Material', 'Grade', 'Thickness', 'Length', 'Width', 'Pieces', 'Weight kg', 'Area m2', 'Owner', 'Location'], ...(rows || []).map((s) => [s.sheetNo, s.materialType, s.grade, s.thicknessMm, s.lengthMm, s.widthMm, s.quantity, s.totalWeightKg, s.totalAreaM2, s.ownership, s.location])])}>Export CSV</button>
          <button className={btnPrimary} onClick={() => setAdding({})}><Plus className="w-3.5 h-3.5" /> Add sheets</button></div>} />
      {waiting.length > 0 && (
        <>
          <h2 className="text-sm font-black text-amber-800">Sheets asked from the store ({waiting.length})</h2>
          <Table head={['Request', 'Job', 'Material', 'Sheets', 'Ask from', '']} rows={waiting} empty="">
            {waiting.map((r) => (
              <tr key={r.id}><td className="font-bold">{r.number}<div className="font-normal text-slate-500">{r.requestedBy}</div></td><td>{r.jobNumber}<div>{r.party}</div></td>
                <td>{r.materialType} {r.thicknessMm} mm {r.size}{r.remarks && <div className="text-slate-500">{r.remarks}</div>}</td><td className="font-bold">{r.quantity}</td><td>{r.fromStore}</td>
                <td><div className="flex gap-1"><button className={btnPrimary} onClick={() => setAdding({ wanted: r })}>Transfer</button>
                  <button className={btnGhost} onClick={() => window.confirm(`Cancel ${r.number}?`) && act(`material-requests/${r.id}/cancel/`, {}, 'Request cancelled', requests.load)}>Cancel</button></div></td></tr>
            ))}
          </Table>
        </>
      )}
      <div className="flex flex-wrap gap-1.5">
        {TABS.map(([key, label, match]) => <button key={key} onClick={() => setTab(key)} className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${tab === key ? 'bg-crm-brand-700 text-white border-crm-brand-700' : 'bg-white text-slate-600 border-slate-200'}`}>{label} ({(data || []).filter(match).length})</button>)}
      </div>
      <input className={`${inputCls} max-w-sm`} placeholder="Search sheet ID, material, 3mm, location" value={search} onChange={(e) => setSearch(e.target.value)} />
      <Table head={['Sheet ID', 'Material', 'Size (mm)', 'Pieces', 'Weight / pc', 'Total weight', 'Area', 'Owner', 'Location']} rows={rows} empty="No sheet here">
        {rows?.map((s) => (
          <tr key={s.id} className="cursor-pointer hover:bg-slate-50" onClick={() => setHistory(s.id)}>
            <td className="font-bold text-crm-brand-700">{s.sheetNo}{s.parentNo && <div className="font-normal text-slate-500">from {s.parentNo}</div>}</td>
            <td>{s.materialType} {s.grade} <b>{s.thicknessMm} mm</b><div className="text-slate-500">{s.materialName}</div></td>
            <td>{s.lengthMm ? `${s.lengthMm} x ${s.widthMm}` : 'Irregular'}</td><td className="font-bold">{s.quantity}</td><td>{kg(s.unitWeightKg)}</td><td>{kg(s.totalWeightKg)}</td><td>{s.totalAreaM2} m²</td>
            <td>{s.ownership === 'customer' ? `${s.customerName} (${s.jobNumber})` : 'Company'}</td><td>{s.location || '-'}</td></tr>
        ))}
      </Table>
      {adding && <AddStock wanted={adding.wanted} onClose={() => setAdding(null)} onSaved={reload} />}
      {history !== null && <SheetHistory id={history} onClose={() => setHistory(null)} onChanged={load} />}
    </>
  );
}
