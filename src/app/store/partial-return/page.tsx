'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { api, request } from '../../../lib/apiClient';
import { toast } from '../../../context/ToastContext';
import { useERP } from '../../../context/ERPContext';
import { formatCurrency, formatDate } from '../../../lib/utils';
import NumberInput from '../../../components/common/NumberInput';
import { UmaLoader } from '@/components/common/UmaLoader';

const card = 'bg-white rounded-2xl border border-[color:var(--crm-border-default)] shadow-sm';
const input = 'w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-indigo-600';
const label = 'block text-[11px] font-semibold text-slate-600 mb-1';
const primary = 'px-4 py-2 bg-indigo-700 hover:bg-indigo-800 disabled:opacity-50 text-white rounded-lg font-bold text-xs cursor-pointer';
const ghost = 'px-3 py-1.5 border border-slate-300 rounded-lg font-bold text-xs text-slate-700 hover:bg-slate-50 cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-40';
const th = 'p-3 text-left font-mono text-[11px] uppercase tracking-wider text-slate-500';

// stock changes with every return, so never show a remembered answer
const fresh = (path: string) => request<any>(path, {}, true);
const num = (v: any) => Number(v) || 0;
const round = (v: number) => Math.round(v * 1000) / 1000;
const list = (d: any): any[] => (Array.isArray(d) ? d : d?.results || []);
const codeOf = (l: any) => String(l.itemCode || l.item_code || l.itemId || '').toLowerCase();
const issuedOf = (l: any) => num(l.issuedQuantity ?? l.issuedQty ?? l.quantity);
const goodOf = (l: any) => num(l.returnQuantity ?? l.returnQty);
const damagedOf = (l: any) => num(l.damagedQuantity);

/** One line per issue slip and item: what went out, what came back, and so what was really used. */
function consumptionRows(issues: any[], returns: any[]) {
  const rows: any[] = [];
  for (const issue of issues) {
    const back = returns.filter((r) => [issue.issueNumber, issue.id].includes(r.materialIssueNumber));
    const byCode: Record<string, any> = {};
    for (const l of issue.items || []) {
      const code = codeOf(l);
      if (!code) continue;
      byCode[code] ||= { issueNumber: issue.issueNumber, date: issue.issueDate, job: issue.jobNumber || issue.jobId || '—', employee: issue.issuedTo || issue.requestedBy || '—',
        department: issue.department || '', warehouseId: issue.warehouseId, projectId: issue.projectId, workOrderNumber: issue.workOrderNumber,
        code, itemCode: l.itemCode || l.itemId, itemName: l.itemName || l.itemCode, uom: l.uom || '', rate: num(l.unitPrice ?? l.unitRate), issued: 0, returned: 0, damaged: 0 };
      byCode[code].issued += issuedOf(l);
    }
    for (const r of back) for (const l of r.items || []) {
      const row = byCode[codeOf(l)];
      if (row) { row.returned += goodOf(l); row.damaged += damagedOf(l); }
    }
    for (const row of Object.values(byCode)) rows.push({ ...row, consumed: round(Math.max(0, row.issued - row.returned - row.damaged)) });
  }
  return rows;
}

function csv(name: string, rows: any[][]) {
  const text = '﻿' + rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function PartialReturnPage() {
  const { currentUser, itemMasters } = useERP();
  const [tab, setTab] = useState<'return' | 'stock' | 'report'>('return');
  const [issues, setIssues] = useState<any[] | null>(null);
  const [returns, setReturns] = useState<any[]>([]);
  const [packings, setPackings] = useState<any[] | null>(null); // null: server cannot keep packets yet

  const load = useCallback(async () => {
    try {
      const [i, r] = await Promise.all([fresh('/material-issues/'), fresh('/material-returns/')]);
      setIssues(list(i));
      setReturns(list(r));
    } catch {
      setIssues([]);
      toast.error('Could not load the material issues');
    }
    try {
      setPackings(list(await fresh('/store/packings/')));
    } catch {
      setPackings(null);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const rows = useMemo(() => consumptionRows(issues || [], returns), [issues, returns]);
  const tabs = [['return', 'Partial Return'], ['stock', 'Sealed & Loose Stock'], ['report', 'Consumption Report']] as const;

  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-xl font-black text-[color:var(--crm-text-primary)]">Partial Return &amp; Consumption</h1>
        <p className="text-xs text-[color:var(--crm-text-secondary)]">Take back the unused part of a packet, keep damaged material out of stock, and charge a job only for what it used.</p>
      </div>
      <div className="flex gap-2 flex-wrap" role="tablist">
        {tabs.map(([key, name]) => (
          <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${tab === key ? 'bg-indigo-700 text-white border-indigo-700' : 'bg-white text-slate-600 border-slate-200'}`}>{name}</button>
        ))}
      </div>
      {issues === null ? <UmaLoader variant="block" />
        : tab === 'return' ? <ReturnForm rows={rows} packings={packings} receiver={`${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim()} onSaved={load} />
        : tab === 'stock' ? <PackedStock packings={packings} items={itemMasters || []} onSaved={load} />
        : <Report rows={rows} />}
    </div>
  );
}

function ReturnForm({ rows, packings, receiver, onSaved }: { rows: any[]; packings: any[] | null; receiver: string; onSaved: () => Promise<void> }) {
  const open = rows.filter((r) => r.consumed > 0);
  const issueNumbers = Array.from(new Set(open.map((r) => r.issueNumber)));
  const [issueNo, setIssueNo] = useState('');
  const [code, setCode] = useState('');
  const [unit, setUnit] = useState<'base' | 'pack'>('base');
  const [good, setGood] = useState('');
  const [damaged, setDamaged] = useState('');
  const [packingStatus, setPackingStatus] = useState('Open');
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);

  const lines = open.filter((r) => r.issueNumber === issueNo);
  const row = lines.find((r) => r.code === code) || (lines.length === 1 ? lines[0] : null);
  const packing = row && packings?.find((p) => p.itemCode.toLowerCase() === row.code);
  const factor = unit === 'pack' && packing ? packing.packSize : 1;
  const back = round(num(good) * factor);
  const bad = round(num(damaged) * factor);
  const outstanding = row ? row.consumed : 0;
  const consumed = round(outstanding - back - bad);

  const clear = () => { setGood(''); setDamaged(''); setRemarks(''); setPackingStatus('Open'); };
  const save = async () => {
    if (!row) return toast.error('Select the issue slip and item');
    if (back + bad <= 0) return toast.error('Enter the quantity that came back');
    if (consumed < -0.0001) return toast.error(`Only ${outstanding} ${row.uom} can come back on this slip`);
    setBusy(true);
    try {
      const number = `RET-${new Date().toLocaleDateString('en-CA').replace(/-/g, '')}-${Date.now().toString().slice(-5)}`;
      await api.post('/material-returns/', {
        id: number, returnNumber: number,
        materialIssueNumber: row.issueNumber, returnedBy: row.employee, receivedBy: receiver, department: row.department || 'Production',
        jobNumber: row.job === '—' ? '' : row.job, projectId: row.projectId || '', workOrderNumber: row.workOrderNumber || '', warehouseId: row.warehouseId,
        returnDate: new Date().toLocaleDateString('en-CA'), notes: remarks,
        items: [{ itemCode: row.itemCode, itemName: row.itemName, uom: row.uom, issuedQuantity: row.issued, returnQuantity: back, damagedQuantity: bad,
          packingStatus, condition: bad && !back ? 'Damaged' : 'Good', unitPrice: row.rate, totalReturnValue: round(back * row.rate) }],
        totalReturnValue: round(back * row.rate),
      });
      toast.success(`${back} ${row.uom} added back to stock`);
      clear();
      await onSaved();
    } catch (e: any) {
      toast.error(e?.data?.error || e?.message || 'The return was not saved');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-3 gap-4">
      <div className={`${card} p-4 lg:col-span-2 grid sm:grid-cols-2 gap-3 content-start`}>
        <label className="block"><span className={label}>Material issue slip *</span>
          <select aria-label="Issue slip" className={input} value={issueNo} onChange={(e) => { setIssueNo(e.target.value); setCode(''); setUnit('base'); clear(); }}>
            <option value="">{issueNumbers.length ? 'Select issue slip' : 'No material is out on any slip'}</option>
            {issueNumbers.map((n) => { const r = open.find((x) => x.issueNumber === n)!; return <option key={n} value={n}>{n} — {r.employee} ({formatDate(r.date)})</option>; })}
          </select>
        </label>
        <label className="block"><span className={label}>Item *</span>
          <select aria-label="Item" className={input} value={row?.code || ''} onChange={(e) => { setCode(e.target.value); setUnit('base'); clear(); }}>
            <option value="">Select item</option>
            {lines.map((r) => <option key={r.code} value={r.code}>{r.itemName}</option>)}
          </select>
        </label>
        {row && (
          <>
            <p className="sm:col-span-2 text-xs bg-slate-50 rounded-lg p-2">
              <b>{row.employee}</b>{row.department ? ` · ${row.department}` : ''} · Job <b>{row.job}</b> · Issued {row.issued} {row.uom} · Already returned {round(row.returned + row.damaged)} {row.uom}
              {packing ? ` · 1 ${packing.packName} = ${packing.packSize} ${row.uom}` : ''}
            </p>
            {packing && (
              <label className="block sm:col-span-2"><span className={label}>Enter quantity in</span>
                <select aria-label="Entry unit" className={input} value={unit} onChange={(e) => setUnit(e.target.value as any)}>
                  <option value="base">{row.uom}</option><option value="pack">{packing.packName}</option>
                </select>
              </label>
            )}
            <label className="block"><span className={label}>Returned, usable ({unit === 'pack' && packing ? packing.packName : row.uom})</span>
              <NumberInput aria-label="Return quantity" min={0} step="any" value={good} onValue={setGood} className={input} /></label>
            <label className="block"><span className={label}>Damaged / damp, not usable</span>
              <NumberInput aria-label="Damaged quantity" min={0} step="any" value={damaged} onValue={setDamaged} className={input} disabled={packings === null} />
              {packings === null && <span className="text-[10.5px] text-amber-700">Available after the server update.</span>}</label>
            <label className="block"><span className={label}>Packing of returned material</span>
              <select aria-label="Packing status" className={input} value={packingStatus} onChange={(e) => setPackingStatus(e.target.value)}><option value="Open">Open (loose)</option><option value="Sealed">Sealed packet</option></select></label>
            <label className="block"><span className={label}>Remarks</span><input className={input} value={remarks} onChange={(e) => setRemarks(e.target.value)} /></label>
            <div className="sm:col-span-2 flex justify-end"><button className={primary} disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save return'}</button></div>
          </>
        )}
      </div>

      <div className={`${card} p-4 space-y-2 text-xs`} data-testid="calculator">
        <h2 className="font-bold text-sm">Consumption calculator</h2>
        {row ? (
          [['Still out on this slip', outstanding, 'text-slate-900'], ['Returned to stock', back, 'text-emerald-700'], ['Damaged / scrap', bad, 'text-rose-600'], ['Consumed', Math.max(0, consumed), 'text-amber-700']].map(([name, value, tone]) => (
            <div key={String(name)} className="flex justify-between border-b border-slate-100 pb-1">
              <span>{name}</span><span className={`font-mono font-bold ${tone}`}>{value} {row.uom}{row.rate ? ` · ${formatCurrency(Number(value) * row.rate)}` : ''}</span>
            </div>
          ))
        ) : <p className="text-slate-500">Select a slip and item to see the numbers.</p>}
        {row && consumed < -0.0001 && <p className="font-semibold text-rose-600">More than was issued.</p>}
        <p className="text-slate-500 pt-1">The job is charged only for what was consumed. A slip can be returned in several parts.</p>
      </div>
    </div>
  );
}

function PackedStock({ packings, items, onSaved }: { packings: any[] | null; items: any[]; onSaved: () => Promise<void> }) {
  const [form, setForm] = useState({ itemCode: '', packName: 'Packet', packSize: '' });
  if (packings === null) return <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 p-3 rounded-xl">Sealed and loose stock needs the server update (backend deploy) before it works.</p>;

  const save = async () => {
    if (!form.itemCode || !(num(form.packSize) > 0)) return toast.error('Select the item and enter how much one packet holds');
    const old = packings.find((p) => p.itemCode.toLowerCase() === form.itemCode.toLowerCase());
    const body = { ...form, packSize: num(form.packSize) };
    try {
      await (old ? api.patch(`/store/packings/${old.id}/`, body) : api.post('/store/packings/', body));
      toast.success('Packing saved');
      setForm({ itemCode: '', packName: 'Packet', packSize: '' });
      await onSaved();
    } catch (e: any) {
      toast.error(e?.data?.error || e?.message || 'Not saved');
    }
  };
  const chosen = items.find((i) => i.itemCode === form.itemCode);

  return (
    <>
      <div className={`${card} p-4 grid sm:grid-cols-4 gap-3 items-end`}>
        <label className="block sm:col-span-2"><span className={label}>Item</span>
          <select aria-label="Packing item" className={input} value={form.itemCode} onChange={(e) => setForm({ ...form, itemCode: e.target.value })}>
            <option value="">Select item</option>
            {items.map((i) => <option key={i.id} value={i.itemCode}>{i.itemName} ({i.itemCode}) — stock in {i.uom}</option>)}
          </select>
        </label>
        <label className="block"><span className={label}>Packing name</span>
          <select aria-label="Packing name" className={input} value={form.packName} onChange={(e) => setForm({ ...form, packName: e.target.value })}>{['Packet', 'Roll', 'Bucket', 'Drum', 'Box', 'Bag'].map((n) => <option key={n}>{n}</option>)}</select></label>
        <label className="block"><span className={label}>1 {form.packName} = how many {chosen?.uom || 'units'}</span>
          <NumberInput aria-label="Pack size" min={0} step="any" value={form.packSize} onValue={(v) => setForm((f) => ({ ...f, packSize: v }))} className={input} /></label>
        <div className="sm:col-span-4 flex justify-between gap-3 flex-wrap items-center">
          <p className="text-[11px] text-slate-500">Keep the item&apos;s stock unit as the unit you use it in (Kg, Litre, Meter, Nos), not as Packet.</p>
          <button className={primary} onClick={save}>Save packing</button>
        </div>
      </div>
      <div className={`${card} overflow-x-auto`}>
        <table className="w-full text-xs">
          <thead><tr>{['Item', 'Packing', 'Available stock', 'Sealed', 'Loose / open', 'Value'].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100 [&_td]:p-3">
            {packings.length === 0 && <tr><td colSpan={6} className="text-center text-slate-500">No item has a packing yet. Add one above.</td></tr>}
            {packings.map((p) => (
              <tr key={p.id}>
                <td><b>{p.itemName}</b><div className="text-slate-500">{p.itemCode}</div></td>
                <td>1 {p.packName} = {p.packSize} {p.uom}</td>
                <td className="font-mono font-bold">{p.totalQuantity} {p.uom}</td>
                <td>{p.sealedPacks} {p.packName}{p.sealedPacks === 1 ? '' : 's'}<div className="text-slate-500">{p.sealedQuantity} {p.uom}</div></td>
                <td className={p.looseQuantity > 0 ? 'font-bold text-amber-700' : ''}>{p.looseQuantity} {p.uom}{p.looseQuantity > 0 && <div className="font-normal">Issue this first</div>}</td>
                <td className="font-mono">{formatCurrency(p.totalQuantity * p.unitCost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Report({ rows }: { rows: any[] }) {
  const [by, setBy] = useState<'job' | 'employee'>('job');
  const groups: Record<string, any> = {};
  for (const r of rows) {
    const g = (groups[`${r[by]}|${r.code}`] ||= { who: r[by], itemName: r.itemName, uom: r.uom, issued: 0, returned: 0, damaged: 0, consumed: 0, cost: 0, scrapCost: 0 });
    for (const key of ['issued', 'returned', 'damaged', 'consumed']) g[key] = round(g[key] + r[key]);
    g.cost += r.consumed * r.rate;
    g.scrapCost += r.damaged * r.rate;
  }
  const data = Object.values(groups).sort((a: any, b: any) => String(a.who).localeCompare(String(b.who)));
  const head = [by === 'job' ? 'Job' : 'Employee', 'Item', 'Issued', 'Returned', 'Damaged', 'Consumed', 'Material cost', 'Scrap cost'];

  return (
    <>
      <div className="flex gap-2 justify-between flex-wrap">
        <select aria-label="Report by" className={`${input} w-52`} value={by} onChange={(e) => setBy(e.target.value as any)}><option value="job">Job wise consumption</option><option value="employee">Employee wise issue</option></select>
        <button className={ghost} disabled={!data.length} onClick={() => csv(`consumption-by-${by}.csv`, [[...head, 'Unit'], ...data.map((g: any) => [g.who, g.itemName, g.issued, g.returned, g.damaged, g.consumed, Math.round(g.cost), Math.round(g.scrapCost), g.uom])])}><Download className="w-3.5 h-3.5" /> Export CSV</button>
      </div>
      <div className={`${card} overflow-x-auto`}>
        <table className="w-full text-xs">
          <thead><tr>{head.map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100 [&_td]:p-3">
            {data.length === 0 && <tr><td colSpan={8} className="text-center text-slate-500">No material has been issued yet.</td></tr>}
            {data.map((g: any, i: number) => (
              <tr key={i}>
                <td className="font-bold">{g.who}</td><td>{g.itemName}</td><td>{g.issued} {g.uom}</td><td className="text-emerald-700">{g.returned}</td>
                <td className={g.damaged ? 'text-rose-600 font-bold' : ''}>{g.damaged}</td><td className="font-bold">{g.consumed}</td>
                <td className="font-mono font-bold">{formatCurrency(g.cost)}</td><td className="font-mono">{formatCurrency(g.scrapCost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
