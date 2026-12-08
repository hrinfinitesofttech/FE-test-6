'use client';

import React, { useState } from 'react';
import { Plus, Printer } from 'lucide-react';
import { api } from '../../../lib/apiClient';
import { formatDate } from '../../../lib/utils';
import { printContent } from '../../../lib/printUtils';
import NumberInput from '../../common/NumberInput';
import { ERPModal } from '../../ui/ERPModal';
import { btnGhost, btnPrimary, inputCls, thCls } from '../common';
import { BASE, Field, FormModal, Header, Table, today, useList } from './shared';

const lineText = (lines: any[], inward: boolean) =>
  (lines || []).map((l) => `${l.name} — ${l.qty} ${l.unit}${inward && l.rejected ? ` (+${l.rejected} rejected)` : ''}`).join(', ');

/** Outward (material sent, creates a challan) and Inward (material received back). */
export function Movements({ kind }: { kind: 'outward' | 'inward' }) {
  const inward = kind === 'inward';
  const { rows, problem, load } = useList(`movements/?kind=${kind}`);
  const orders = useList('orders/');
  const [form, setForm] = useState<any>(null);
  const usable = (orders.rows || []).filter((o) => o.status !== 'cancelled' && o.totals.some((t: any) => (inward ? t.withVendor : t.toSend) > 0));
  const order = usable.find((o) => String(o.id) === String(form?.order));

  const pick = (id: string) => {
    const o = usable.find((x) => String(x.id) === id);
    setForm((f: any) => ({
      ...f,
      order: id,
      items: o ? o.totals.map((t: any) => ({ line: t.line, qty: Math.max(0, inward ? t.withVendor : t.toSend), rejected: 0 })) : [],
    }));
  };
  const setItem = (line: number, key: string, value: string) =>
    setForm((f: any) => ({ ...f, items: f.items.map((i: any) => (i.line === line ? { ...i, [key]: value } : i)) }));

  return (
    <>
      <Header title={inward ? 'Job Work Inward' : 'Job Work Outward'}
        hint={inward ? 'Receive the processed material back from the vendor, with rejected quantity.' : 'Send material to the vendor. Each outward gets its own challan number.'}
        problem={problem}
        action={<button className={btnPrimary} onClick={() => setForm({ order: '', date: today(), vehicleNo: '', vendorChallanNo: '', remarks: '', items: [] })}><Plus className="w-3.5 h-3.5" /> {inward ? 'Receive Material' : 'Send Material'}</button>} />
      <Table head={[inward ? 'Inward No.' : 'Challan No.', 'Date', 'Order / Vendor', 'Items', inward ? 'Vendor challan' : 'Vehicle']} rows={rows} empty={inward ? 'Nothing received yet.' : 'Nothing sent yet.'}>
        {rows?.map((m) => (
          <tr key={m.id}>
            <td><b>{m.number}</b><div className="text-slate-500">{m.createdBy}</div></td>
            <td>{formatDate(m.date)}</td>
            <td>{m.orderNumber}<div className="text-slate-500">{m.vendorName}</div></td>
            <td className="max-w-md">{lineText(m.lines, inward)}</td>
            <td>{(inward ? m.vendorChallanNo : m.vehicleNo) || '—'}</td>
          </tr>
        ))}
      </Table>
      {form && (
        <FormModal title={inward ? 'Receive Material (Inward)' : 'Send Material (Outward)'} onClose={() => setForm(null)}
          onSave={async () => {
            if (!form.order) throw new Error('Select the job work order');
            await api.post(`${BASE}/movements/`, { ...form, kind, items: form.items.map((i: any) => ({ line: i.line, qty: Number(i.qty) || 0, rejected: Number(i.rejected) || 0 })) });
            load(); orders.load();
          }}>
          <Field label="Job work order *" wide>
            <select aria-label="Job work order" className={inputCls} value={form.order} onChange={(e) => pick(e.target.value)}>
              <option value="">{usable.length ? 'Select order' : inward ? 'No material is with any vendor' : 'No order has material left to send'}</option>
              {usable.map((o) => <option key={o.id} value={o.id}>{o.number} — {o.vendorName} ({o.process})</option>)}
            </select>
          </Field>
          <Field label="Date *"><input type="date" className={inputCls} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
          {inward
            ? <Field label="Vendor challan no."><input className={inputCls} value={form.vendorChallanNo} onChange={(e) => setForm({ ...form, vendorChallanNo: e.target.value })} /></Field>
            : <Field label="Vehicle no."><input className={inputCls} value={form.vehicleNo} onChange={(e) => setForm({ ...form, vehicleNo: e.target.value })} /></Field>}
          {order && (
            <div className="sm:col-span-2 space-y-2">
              {order.totals.map((t: any) => {
                const item = form.items.find((i: any) => i.line === t.line);
                return (
                  <div key={t.line} className="flex items-end gap-2 text-xs">
                    <div className="flex-1"><b>{t.name}</b><div className="text-slate-500">{inward ? `With vendor: ${t.withVendor}` : `Left to send: ${t.toSend}`} {t.unit}</div></div>
                    <Field label={inward ? 'Received (good)' : 'Send quantity'}><NumberInput aria-label="Move quantity" min={0} step="any" value={item?.qty ?? 0} onValue={(v) => setItem(t.line, 'qty', v)} className={`${inputCls} w-28 text-right`} /></Field>
                    {inward && <Field label="Rejected"><NumberInput aria-label="Rejected quantity" min={0} step="any" value={item?.rejected ?? 0} onValue={(v) => setItem(t.line, 'rejected', v)} className={`${inputCls} w-24 text-right`} /></Field>}
                  </div>
                );
              })}
            </div>
          )}
          <Field label="Remarks" wide><input className={inputCls} value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} /></Field>
        </FormModal>
      )}
    </>
  );
}

export function Challans() {
  const { rows, problem } = useList('movements/?kind=outward');
  const [view, setView] = useState<any>(null);
  return (
    <>
      <Header title="Job Work Challan" hint="Delivery challan of every outward, ready to print and send with the material." problem={problem} />
      <Table head={['Challan No.', 'Date', 'Vendor', 'Order', 'Items', '']} rows={rows} empty="A challan is made automatically when material is sent (Job Work Outward).">
        {rows?.map((m) => (
          <tr key={m.id}>
            <td><b>{m.number}</b></td><td>{formatDate(m.date)}</td><td>{m.vendorName}</td><td>{m.orderNumber}</td>
            <td className="max-w-md">{lineText(m.lines, false)}</td>
            <td><button className={btnGhost} onClick={() => setView(m)}><Printer className="w-3.5 h-3.5" /> View / Print</button></td>
          </tr>
        ))}
      </Table>
      {view && (
        <ERPModal isOpen onClose={() => setView(null)} title={`Challan ${view.number}`} size="4xl"
          footer={<div className="flex justify-end gap-2"><button className={btnGhost} onClick={() => setView(null)}>Close</button><button className={btnPrimary} onClick={() => printContent('job-work-challan', { title: view.number })}><Printer className="w-3.5 h-3.5" /> Print</button></div>}>
          <div id="job-work-challan" className="bg-white text-slate-900 text-xs space-y-4 p-4">
            <div className="flex justify-between border-b-2 border-slate-800 pb-3 gap-4">
              <div><h2 className="text-lg font-black">UMA TECHNO FAB PVT. LTD.</h2><p>Plot No. 48/B, GIDC Industrial Estate, Makarpura, Vadodara - 390010, Gujarat</p><p>GSTIN: 24AABCU9821R1ZX</p></div>
              <div className="text-right"><h3 className="font-black">JOB WORK DELIVERY CHALLAN</h3><p><b>No:</b> {view.number}</p><p><b>Date:</b> {formatDate(view.date)}</p><p><b>Order:</b> {view.orderNumber}</p></div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><b>To (Job Worker)</b><p>{view.vendorName}</p><p className="whitespace-pre-line">{view.vendorAddress}</p>{view.vendorGstin && <p>GSTIN: {view.vendorGstin}</p>}</div>
              <div><p><b>Process:</b> {view.process}</p><p><b>Job / Project:</b> {view.jobReference || '—'}</p><p><b>Vehicle No:</b> {view.vehicleNo || '—'}</p></div>
            </div>
            <table className="w-full border border-slate-400">
              <thead><tr>{['#', 'Description', 'Quantity', 'Unit'].map((h) => <th key={h} className={`${thCls} border border-slate-400`}>{h}</th>)}</tr></thead>
              <tbody>{view.lines.map((l: any, i: number) => <tr key={l.line}>{[i + 1, l.name, l.qty, l.unit].map((c, n) => <td key={n} className="border border-slate-400 p-2">{c}</td>)}</tr>)}</tbody>
            </table>
            <p>Material sent for job work only, not for sale. {view.remarks}</p>
            <div className="flex justify-between pt-12"><span>Receiver&apos;s signature</span><span>For UMA TECHNO FAB PVT. LTD.</span></div>
          </div>
        </ERPModal>
      )}
    </>
  );
}
