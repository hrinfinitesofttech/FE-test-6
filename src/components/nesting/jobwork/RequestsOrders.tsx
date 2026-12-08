'use client';

import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { api } from '../../../lib/apiClient';
import { toast } from '../../../context/ToastContext';
import { useERP } from '../../../context/ERPContext';
import { isAdminUser } from '../../../lib/isAdmin';
import { formatCurrency, formatDate } from '../../../lib/utils';
import { btnGhost, btnPrimary, errText, inputCls } from '../common';
import { BASE, Chip, Field, FormModal, Header, LinesEditor, PROCESSES, Table, blankLine, itemsText, today, useList } from './shared';

const act = async (url: string, load: () => void, message: string) => {
  try {
    await api.post(url, {});
    toast.success(message);
    load();
  } catch (e: any) {
    toast.error(errText(e));
  }
};

const ProcessSelect = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
  <select aria-label="Process" className={inputCls} value={value} onChange={(e) => onChange(e.target.value)}>
    {PROCESSES.map((p) => <option key={p}>{p}</option>)}
  </select>
);

export function Requests() {
  const { rows, problem, load } = useList('requests/');
  const { currentUser } = useERP();
  const canDecide = isAdminUser(currentUser) || String((currentUser as any)?.roleType) === 'department_manager';
  const [form, setForm] = useState<any>(null);

  return (
    <>
      <Header title="Job Work Request" hint="Ask for work to be done outside. After approval it can be ordered from a vendor." problem={problem}
        action={<button className={btnPrimary} onClick={() => setForm({ process: PROCESSES[0], jobReference: '', requiredDate: '', remarks: '', items: [blankLine()] })}><Plus className="w-3.5 h-3.5" /> New Request</button>} />
      <Table head={['Request', 'Process / Job', 'Items', 'Needed by', 'Status', 'Action']} rows={rows} empty="No job work requests yet.">
        {rows?.map((r) => (
          <tr key={r.id}>
            <td><b>{r.number}</b><div className="text-slate-500">{r.createdBy}</div></td>
            <td>{r.process}<div className="text-slate-500">{r.jobReference}</div></td>
            <td className="max-w-xs">{itemsText(r.items)}</td>
            <td>{formatDate(r.requiredDate) || '—'}</td>
            <td><Chip value={r.status} />{r.decidedBy && <div className="text-slate-500 mt-1">by {r.decidedBy}</div>}</td>
            <td>
              {r.status === 'pending' && canDecide && (
                <div className="flex gap-2">
                  <button className={btnPrimary} onClick={() => act(`${BASE}/requests/${r.id}/approve/`, load, 'Request approved')}>Approve</button>
                  <button className={btnGhost} onClick={() => act(`${BASE}/requests/${r.id}/reject/`, load, 'Request rejected')}>Reject</button>
                </div>
              )}
            </td>
          </tr>
        ))}
      </Table>
      {form && (
        <FormModal title="New Job Work Request" onClose={() => setForm(null)} onSave={async () => { await api.post(`${BASE}/requests/`, { ...form, requiredDate: form.requiredDate || null }); load(); }}>
          <Field label="Process *"><ProcessSelect value={form.process} onChange={(process) => setForm({ ...form, process })} /></Field>
          <Field label="Nesting job / Project"><input aria-label="Job reference" className={inputCls} value={form.jobReference} onChange={(e) => setForm({ ...form, jobReference: e.target.value })} placeholder="e.g. NST-2026-0004" /></Field>
          <Field label="Needed by"><input type="date" className={inputCls} value={form.requiredDate} onChange={(e) => setForm({ ...form, requiredDate: e.target.value })} /></Field>
          <Field label="Remarks"><input className={inputCls} value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} /></Field>
          <LinesEditor lines={form.items} onChange={(items) => setForm({ ...form, items })} />
        </FormModal>
      )}
    </>
  );
}

export function Orders() {
  const { rows, problem, load } = useList('orders/');
  const vendors = useList('vendors/');
  const requests = useList('requests/');
  const [form, setForm] = useState<any>(null);
  const approved = (requests.rows || []).filter((r) => r.status === 'approved');

  const fromRequest = (id: string) => {
    const r = approved.find((x) => String(x.id) === id);
    setForm((f: any) => (r
      ? { ...f, request: id, process: r.process, jobReference: r.jobReference, items: r.items.map((i: any) => ({ ...i, rate: '' })) }
      : { ...f, request: '' }));
  };

  return (
    <>
      <Header title="Job Work Order" hint="The order given to the vendor: process, quantity, rate and due date." problem={problem}
        action={<button className={btnPrimary} onClick={() => setForm({ vendor: '', request: '', process: PROCESSES[0], jobReference: '', orderDate: today(), dueDate: '', remarks: '', items: [blankLine()] })}><Plus className="w-3.5 h-3.5" /> New Order</button>} />
      <Table head={['Order', 'Vendor', 'Process / Job', 'Items', 'Due', 'Value', 'Status', '']} rows={rows} empty="No job work orders yet.">
        {rows?.map((o) => (
          <tr key={o.id}>
            <td><b>{o.number}</b><div className="text-slate-500">{formatDate(o.orderDate)}{o.requestNumber ? ` · ${o.requestNumber}` : ''}</div></td>
            <td>{o.vendorName}</td>
            <td>{o.process}<div className="text-slate-500">{o.jobReference}</div></td>
            <td className="max-w-xs">{itemsText(o.items)}</td>
            <td>{formatDate(o.dueDate) || '—'}</td>
            <td className="font-mono font-bold">{formatCurrency(o.orderValue)}</td>
            <td><Chip value={o.status} /></td>
            <td>{o.status === 'open' && <button className={btnGhost} onClick={() => act(`${BASE}/orders/${o.id}/cancel/`, () => { load(); requests.load(); }, 'Order cancelled')}>Cancel</button>}</td>
          </tr>
        ))}
      </Table>
      {form && (
        <FormModal title="New Job Work Order" onClose={() => setForm(null)}
          onSave={async () => {
            if (!form.vendor) throw new Error('Select the vendor');
            await api.post(`${BASE}/orders/`, { ...form, request: form.request || null, dueDate: form.dueDate || null });
            load(); requests.load();
          }}>
          <Field label="Vendor *">
            <select aria-label="Vendor" className={inputCls} value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })}>
              <option value="">{vendors.rows?.length ? 'Select vendor' : 'Add a vendor first'}</option>
              {vendors.rows?.filter((v) => v.active).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </Field>
          <Field label="Against approved request">
            <select aria-label="Approved request" className={inputCls} value={form.request} onChange={(e) => fromRequest(e.target.value)}>
              <option value="">Direct order</option>
              {approved.map((r) => <option key={r.id} value={r.id}>{r.number} — {r.process}</option>)}
            </select>
          </Field>
          <Field label="Process *"><ProcessSelect value={form.process} onChange={(process) => setForm({ ...form, process })} /></Field>
          <Field label="Nesting job / Project"><input className={inputCls} value={form.jobReference} onChange={(e) => setForm({ ...form, jobReference: e.target.value })} /></Field>
          <Field label="Order date *"><input type="date" className={inputCls} value={form.orderDate} onChange={(e) => setForm({ ...form, orderDate: e.target.value })} /></Field>
          <Field label="Due date"><input type="date" className={inputCls} min={form.orderDate} value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></Field>
          <LinesEditor lines={form.items} onChange={(items) => setForm({ ...form, items })} withRate />
          <Field label="Terms / Remarks" wide><textarea className={inputCls} rows={2} value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} /></Field>
        </FormModal>
      )}
    </>
  );
}
