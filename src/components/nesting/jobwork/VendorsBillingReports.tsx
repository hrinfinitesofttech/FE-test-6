'use client';

import React, { useState } from 'react';
import { Download, Plus } from 'lucide-react';
import { api } from '../../../lib/apiClient';
import { toast } from '../../../context/ToastContext';
import { useERP } from '../../../context/ERPContext';
import { isAdminUser } from '../../../lib/isAdmin';
import { formatCurrency, formatDate } from '../../../lib/utils';
import NumberInput from '../../common/NumberInput';
import { btnGhost, btnPrimary, cardCls, errText, inputCls } from '../common';
import { BASE, Chip, Field, FormModal, Header, Table, downloadCsv, today, useList } from './shared';

export function Vendors() {
  const { rows, problem, load } = useList('vendors/');
  const [form, setForm] = useState<any>(null);
  const blank = { name: '', contactPerson: '', mobile: '', email: '', gstin: '', processes: '', address: '', active: true };
  const text = (key: string, label: string, wide = false) => (
    <Field label={label} wide={wide}><input aria-label={label} className={inputCls} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></Field>
  );
  return (
    <>
      <Header title="Job Work Vendor" hint="The outside workshops that do job work." problem={problem}
        action={<button className={btnPrimary} onClick={() => setForm(blank)}><Plus className="w-3.5 h-3.5" /> New Vendor</button>} />
      <Table head={['Vendor', 'Contact', 'GSTIN', 'Processes', 'Status', '']} rows={rows} empty="No vendors yet.">
        {rows?.map((v) => (
          <tr key={v.id}>
            <td><b>{v.name}</b><div className="text-slate-500">{v.address}</div></td>
            <td>{v.contactPerson}<div className="text-slate-500">{[v.mobile, v.email].filter(Boolean).join(' · ')}</div></td>
            <td>{v.gstin || '—'}</td><td>{v.processes || '—'}</td>
            <td><Chip value={v.active ? 'active' : 'inactive'} /></td>
            <td><button className={btnGhost} onClick={() => setForm({ ...v })}>Edit</button></td>
          </tr>
        ))}
      </Table>
      {form && (
        <FormModal title={form.id ? 'Edit Vendor' : 'New Vendor'} onClose={() => setForm(null)}
          onSave={async () => { await (form.id ? api.patch(`${BASE}/vendors/${form.id}/`, form) : api.post(`${BASE}/vendors/`, form)); load(); }}>
          {text('name', 'Vendor name *')}{text('contactPerson', 'Contact person')}{text('mobile', 'Mobile')}{text('email', 'Email')}
          {text('gstin', 'GSTIN')}{text('processes', 'Processes they do')}{text('address', 'Address', true)}
          <label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Active</label>
        </FormModal>
      )}
    </>
  );
}

export function Billing() {
  const { rows, problem, load } = useList('bills/');
  const orders = useList('orders/');
  const { currentUser } = useERP();
  const canPay = isAdminUser(currentUser) || /account/i.test(String((currentUser as any)?.departmentName || ''));
  const [form, setForm] = useState<any>(null);
  const received = (orders.rows || []).filter((o) => o.totals.some((t: any) => t.received > 0));
  const order = received.find((o) => String(o.id) === String(form?.order));

  const pay = async (id: number) => {
    try {
      await api.post(`${BASE}/bills/${id}/pay/`, {});
      toast.success('Marked as paid');
      load();
    } catch (e: any) {
      toast.error(errText(e));
    }
  };

  return (
    <>
      <Header title="Job Work Billing" hint="Enter the vendor's bill and check it against the material actually received." problem={problem}
        action={<button className={btnPrimary} onClick={() => setForm({ order: '', vendorBillNo: '', billDate: today(), amount: '', gstPercent: 18, remarks: '' })}><Plus className="w-3.5 h-3.5" /> Enter Bill</button>} />
      <Table head={['Bill', 'Vendor / Order', 'Bill date', 'Amount', 'GST', 'Total', 'Status']} rows={rows} empty="No bills yet.">
        {rows?.map((b) => (
          <tr key={b.id}>
            <td><b>{b.number}</b><div className="text-slate-500">Vendor bill {b.vendorBillNo}</div></td>
            <td>{b.vendorName}<div className="text-slate-500">{b.orderNumber}</div></td>
            <td>{formatDate(b.billDate)}</td>
            <td className="font-mono">{formatCurrency(b.amount)}</td>
            <td className="font-mono">{formatCurrency(b.gstAmount)}</td>
            <td className="font-mono font-bold">{formatCurrency(b.total)}</td>
            <td>
              <Chip value={b.paidDate ? 'paid' : 'unpaid'} />
              {b.paidDate ? <div className="text-slate-500 mt-1">{formatDate(b.paidDate)}</div> : canPay && <button className={`${btnGhost} ml-2`} onClick={() => pay(b.id)}>Mark paid</button>}
            </td>
          </tr>
        ))}
      </Table>
      {form && (
        <FormModal title="Enter Vendor Bill" onClose={() => setForm(null)}
          onSave={async () => {
            if (!form.order) throw new Error('Select the job work order');
            await api.post(`${BASE}/bills/`, { ...form, amount: Number(form.amount) || 0 });
            load(); orders.load();
          }}>
          <Field label="Job work order *" wide>
            <select aria-label="Job work order" className={inputCls} value={form.order}
              onChange={(e) => { const o = received.find((x) => String(x.id) === e.target.value); setForm({ ...form, order: e.target.value, amount: o ? Math.max(0, o.receivedValue - o.billedAmount) : '' }); }}>
              <option value="">{received.length ? 'Select order' : 'No material received yet'}</option>
              {received.map((o) => <option key={o.id} value={o.id}>{o.number} — {o.vendorName}</option>)}
            </select>
          </Field>
          {order && <p className="sm:col-span-2 text-xs bg-slate-50 p-2 rounded-lg">Received value {formatCurrency(order.receivedValue)} · already billed {formatCurrency(order.billedAmount)}</p>}
          <Field label="Vendor bill no. *"><input aria-label="Vendor bill no" className={inputCls} value={form.vendorBillNo} onChange={(e) => setForm({ ...form, vendorBillNo: e.target.value })} /></Field>
          <Field label="Bill date *"><input type="date" className={inputCls} value={form.billDate} onChange={(e) => setForm({ ...form, billDate: e.target.value })} /></Field>
          <Field label="Amount before GST (₹) *"><NumberInput aria-label="Bill amount" min={0} step="any" value={form.amount} onValue={(v) => setForm((f: any) => ({ ...f, amount: v }))} className={inputCls} /></Field>
          <Field label="GST %"><select className={inputCls} value={form.gstPercent} onChange={(e) => setForm({ ...form, gstPercent: Number(e.target.value) })}>{[0, 5, 12, 18, 28].map((g) => <option key={g} value={g}>{g}%</option>)}</select></Field>
          {order && Number(form.amount) > order.receivedValue - order.billedAmount + 0.01 && <p className="sm:col-span-2 text-xs font-semibold text-rose-600">This is more than the value of material received.</p>}
          <Field label="Remarks" wide><input className={inputCls} value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} /></Field>
        </FormModal>
      )}
    </>
  );
}

export function Tracking() {
  const { rows, problem } = useList('orders/');
  const [show, setShow] = useState('running');
  const list = rows?.filter((o) => show === 'all' || !['completed', 'cancelled'].includes(o.status)) ?? null;
  return (
    <>
      <Header title="Job Work Tracking" hint="Where every piece is: ordered, sent, received back and still with the vendor." problem={problem}
        action={<select aria-label="Show" className={`${inputCls} w-44`} value={show} onChange={(e) => setShow(e.target.value)}><option value="running">Running orders</option><option value="all">All orders</option></select>} />
      <Table head={['Order / Vendor', 'Item', 'Ordered', 'Sent', 'Received', 'Rejected', 'With vendor', 'Status']} rows={list} empty="No running job work.">
        {list?.flatMap((o) => o.totals.map((t: any) => {
          const late = o.dueDate && o.dueDate < today() && !['completed', 'cancelled'].includes(o.status);
          return (
            <tr key={`${o.id}-${t.line}`}>
              <td><b>{o.number}</b><div className="text-slate-500">{o.vendorName}</div>{o.dueDate && <div className={late ? 'text-rose-600 font-bold' : 'text-slate-500'}>Due {formatDate(o.dueDate)}{late ? ' (late)' : ''}</div>}</td>
              <td>{t.name}<div className="text-slate-500">{o.process}</div></td>
              <td>{t.ordered} {t.unit}</td><td>{t.sent}</td><td className="text-emerald-700 font-bold">{t.received}</td>
              <td className={t.rejected ? 'text-rose-600 font-bold' : ''}>{t.rejected}</td>
              <td className={t.withVendor > 0 ? 'text-amber-700 font-bold' : ''}>{t.withVendor}</td>
              <td><Chip value={o.status} /></td>
            </tr>
          );
        }))}
      </Table>
    </>
  );
}

export function Reports() {
  const orders = useList('orders/');
  const bills = useList('bills/');
  const vendors: Record<string, any> = {};
  const vendor = (name: string) => (vendors[name] ||= { name, orders: 0, value: 0, withVendor: 0, rejected: 0, billed: 0, unpaid: 0 });
  (orders.rows || []).filter((o) => o.status !== 'cancelled').forEach((o) => {
    const v = vendor(o.vendorName);
    v.orders += 1;
    v.value += o.orderValue;
    o.totals.forEach((t: any) => { v.withVendor += t.withVendor; v.rejected += t.rejected; });
  });
  (bills.rows || []).forEach((b) => { const v = vendor(b.vendorName); v.billed += b.total; if (!b.paidDate) v.unpaid += b.total; });
  const list: any[] | null = orders.rows === null || bills.rows === null ? null : Object.values(vendors);
  const sum = (key: string) => (list || []).reduce((a, v) => a + v[key], 0);

  return (
    <>
      <Header title="Job Work Reports" hint="Vendor-wise summary, and the full order register as a file." problem={orders.problem || bills.problem}
        action={<div className="flex gap-2">
          <button className={btnGhost} disabled={!list?.length} onClick={() => downloadCsv('job-work-vendor-summary.csv', [['Vendor', 'Orders', 'Order value', 'Qty with vendor', 'Qty rejected', 'Billed incl. GST', 'Unpaid'], ...(list || []).map((v) => [v.name, v.orders, v.value, v.withVendor, v.rejected, v.billed, v.unpaid])])}><Download className="w-3.5 h-3.5" /> Vendor summary</button>
          <button className={btnGhost} disabled={!orders.rows?.length} onClick={() => downloadCsv('job-work-order-register.csv', [['Order', 'Date', 'Vendor', 'Process', 'Job', 'Item', 'Unit', 'Rate', 'Ordered', 'Sent', 'Received', 'Rejected', 'With vendor', 'Status'], ...(orders.rows || []).flatMap((o) => o.totals.map((t: any) => [o.number, o.orderDate, o.vendorName, o.process, o.jobReference, t.name, t.unit, t.rate, t.ordered, t.sent, t.received, t.rejected, t.withVendor, o.status]))])}><Download className="w-3.5 h-3.5" /> Order register</button>
        </div>} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[['Order value', formatCurrency(sum('value'))], ['Billed (with GST)', formatCurrency(sum('billed'))], ['Still to pay', formatCurrency(sum('unpaid'))], ['Quantity with vendors', sum('withVendor')]].map(([label, value]) => (
          <div key={String(label)} className={`${cardCls} p-3`}><div className="text-lg font-black">{value}</div><div className="text-[11px] text-slate-500">{label}</div></div>
        ))}
      </div>
      <Table head={['Vendor', 'Orders', 'Order value', 'With vendor', 'Rejected', 'Billed', 'Unpaid']} rows={list} empty="No job work yet.">
        {list?.map((v) => (
          <tr key={v.name}><td><b>{v.name}</b></td><td>{v.orders}</td><td className="font-mono">{formatCurrency(v.value)}</td><td>{v.withVendor}</td><td>{v.rejected}</td><td className="font-mono">{formatCurrency(v.billed)}</td><td className="font-mono font-bold">{formatCurrency(v.unpaid)}</td></tr>
        ))}
      </Table>
    </>
  );
}
