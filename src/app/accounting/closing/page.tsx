'use client';

import React, { useEffect, useState } from 'react';
import { CheckSquare, Lock, LockOpen, RotateCcw, Square } from 'lucide-react';
import { toast } from '../../../context/ToastContext';
import {
  DataTable, ErrorBox, FormModal, Loading, PageHeader, Stat, Tabs, act, api, btn, btnPrimary, card, errText, fmtDate, fyOf, inputCls, inr, today, thisMonth, useLoad,
} from '../../../components/accounting/FinKit';
import { NumInput } from '@/components/ui/NumInput';

const MATRIX = [
  ['Voucher create', 'Yes', 'Yes', 'View', 'View'], ['Purchase bill entry', 'Yes', 'Yes', 'View', 'View'], ['Sales invoice', 'Yes', 'Approve', 'View', 'View'],
  ['Vendor payment', 'Request', 'Verify', 'Approve', 'Approve'], ['GST return', 'Prepare', 'Verify', 'Authorize', 'View'], ['Bank reconciliation', 'Prepare', 'Verify', 'View', 'View'],
  ['Partner withdrawal', 'Request', 'Verify', 'As per policy', 'As per policy'], ['Profit distribution', 'No', 'Prepare', 'Approve', 'Approve'], ['Financial year closing', 'No', 'Prepare', 'Approve', 'Approve'],
  ['Financial reports', 'Limited', 'Yes', 'Yes', 'Yes'],
];

export default function ClosingPage() {
  const [tab, setTab] = useState('checklist');
  return (
    <div className="p-4 md:p-6 space-y-4 text-[color:var(--crm-text-primary)]">
      <PageHeader title="Audit & Financial Closing" subtitle="Daily, monthly and yearly checklists, the books lock date, payment approval limits and who can do what." />
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'checklist', label: 'Closing Checklist' }, { key: 'policy', label: 'Approval Limits & Policy' }, { key: 'matrix', label: 'Roles & Approvals' }]} />
      {tab === 'checklist' && <Checklist />}
      {tab === 'policy' && <Policy />}
      {tab === 'matrix' && (
        <div className="space-y-2">
          <DataTable rows={MATRIX.map((r, i) => ({ id: i, a: r[0], b: r[1], c: r[2], d: r[3], e: r[4] }))} cols={[{ key: 'a', label: 'Activity' }, { key: 'b', label: 'Accountant' }, { key: 'c', label: 'Accounts Manager' }, { key: 'd', label: 'Partner A' }, { key: 'e', label: 'Partner B' }]} />
          <p className="text-[11px] text-slate-500">Maker-checker: the person who enters a payment is not the one who approves it. Payment approval follows the limits in <b>Approval Limits &amp; Policy</b>; partners approve with their own login (link them in Partner Master). A posted voucher is never deleted: correct it with a reversal entry, credit note or authorised adjustment.</p>
        </div>
      )}
    </div>
  );
}

function Checklist() {
  const [type, setType] = useState<'daily' | 'monthly' | 'yearly'>('monthly');
  const [period, setPeriod] = useState(thisMonth());
  useEffect(() => { setPeriod(type === 'daily' ? today() : type === 'monthly' ? thisMonth() : fyOf()); }, [type]);
  const { data, loading, error, reload } = useLoad(() => api.get(`/closing/?type=${type}&period=${period}`), [type, period]);
  const toggle = async (it: any) => { await act(() => api.post('/closing/', { action: 'toggle', type, period, key: it.key, done: !it.done })); reload(); };
  const close = async (force = false) => {
    try {
      const r: any = await api.post('/closing/', { action: 'close', type, period, force });
      toast.success(`Books are now locked up to ${fmtDate(r.lockDate)}`); reload();
    } catch (e: any) {
      const pending = e?.data?.pending;
      if (pending && window.confirm(`${pending.length} checklist items are still open:\n- ${pending.join('\n- ')}\n\nClose anyway?`)) close(true);
      else if (!pending) toast.error(errText(e));
    }
  };
  return (
    <div className="space-y-3">
      <div className={`${card} p-3 flex flex-wrap items-end gap-2`}>
        {(['daily', 'monthly', 'yearly'] as const).map((t) => <button key={t} onClick={() => setType(t)} className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border ${type === t ? 'bg-blue-50 text-blue-800 border-blue-200' : 'border-transparent hover:bg-slate-50'}`}>{t === 'daily' ? 'Daily' : t === 'monthly' ? 'Monthly' : 'Yearly'}</button>)}
        <NumInput className={`${inputCls} !w-40`} type={type === 'daily' ? 'date' : type === 'monthly' ? 'month' : 'text'} value={period} onChange={(e) => e.target.value && setPeriod(e.target.value)} aria-label="Period" />
      </div>
      {loading ? <Loading /> : error ? <ErrorBox msg={error} retry={reload} /> : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3"><Stat label="Checklist" value={`${data.completed} / ${data.total}`} tone={data.completed === data.total ? 'good' : 'warn'} sub={`${Math.round((data.completed / Math.max(1, data.total)) * 100)}% complete`} />
            <Stat label="Books locked up to" value={data.lockDate ? fmtDate(data.lockDate) : 'Not locked'} tone={data.lockDate ? 'good' : 'default'} /></div>
          <div className={`${card} divide-y divide-slate-100`}>
            {data.items.map((it: any) => (
              <button key={it.key} onClick={() => toggle(it)} className="w-full flex items-center gap-3 px-4 py-3 text-left text-xs hover:bg-slate-50 cursor-pointer" aria-pressed={it.done}>
                {it.done ? <CheckSquare className="w-4 h-4 text-emerald-600" /> : <Square className="w-4 h-4 text-slate-400" />}<span className={it.done ? 'line-through text-slate-400' : 'font-semibold'}>{it.label}</span>
                {it.done && <span className="ml-auto text-[10px] text-slate-400">{it.doneBy}</span>}
              </button>
            ))}
          </div>
          {type !== 'daily' && <div className="flex justify-end gap-2"><button className={btnPrimary} onClick={() => close()}><Lock className="w-3.5 h-3.5" /> Close {type === 'monthly' ? 'month' : 'financial year'} &amp; lock books</button></div>}
          <p className="text-[11px] text-slate-500">Closing sets the lock date: no invoice, receipt, payment, journal or partner entry dated on or before it can be added, changed or deleted. After closing the year, run “carry forward” on the Chart of Accounts to open the next year.</p>
        </>
      )}
    </div>
  );
}

function Policy() {
  const { data, loading, error, reload } = useLoad(() => api.get('/policy/'), []);
  const [edit, setEdit] = useState(false);
  const [reopen, setReopen] = useState(false);
  if (loading) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const save = async (v: any) => { if (await act(() => api.post('/policy/', { manager_limit: Number(v.managerLimit), single_partner_limit: Number(v.singlePartnerLimit), company_gstin: v.companyGstin, company_pan: v.companyPan, state_code: v.stateCode, msme_payment_days: Number(v.msmePaymentDays) }), 'Policy saved')) { setEdit(false); reload(); } };
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3"><Stat label="Up to ₹" value={inr(data.managerLimit)} sub="Accounts Manager approval" /><Stat label={`₹ ${inr(data.managerLimit)} – ${inr(data.singlePartnerLimit)}`} value="Any one Partner" sub="Approval" />
        <Stat label={`Above ₹ ${inr(data.singlePartnerLimit)}`} value="Both Partners" sub="Approval" /><Stat label="MSME vendor payment limit" value={`${data.msmePaymentDays} days`} sub="Section 43B(h) - confirm with CA" /></div>
      <div className={`${card} p-4 text-xs space-y-1`}>
        <div className="flex items-center justify-between"><h3 className="text-sm font-extrabold">Company tax identity</h3><button className={btn} onClick={() => setEdit(true)}>Edit policy</button></div>
        <p>GSTIN: <b>{data.companyGstin || '—'}</b> · PAN: <b>{data.companyPan || '—'}</b> · State code: <b>{data.stateCode}</b> · Inventory valuation: <b>{data.inventoryMethod}</b></p>
      </div>
      <div className={`${card} p-4 flex items-center justify-between gap-3`}>
        <div className="text-xs"><h3 className="text-sm font-extrabold flex items-center gap-1.5">{data.lockDate ? <Lock className="w-4 h-4 text-rose-600" /> : <LockOpen className="w-4 h-4 text-emerald-600" />} Books lock date</h3>
          <p className="mt-1">{data.lockDate ? `Entries dated up to ${fmtDate(data.lockDate)} cannot be added, changed or deleted.` : 'Books are open - nothing is locked.'}</p></div>
        <button className={btn} onClick={() => setReopen(true)}><RotateCcw className="w-3.5 h-3.5" /> Change / reopen</button>
      </div>
      {edit && <FormModal title="Accounting policy" initial={data} onClose={() => setEdit(false)} onSubmit={save}
        fields={[{ key: 'managerLimit', label: 'Accounts Manager approves up to (₹)', type: 'number', required: true }, { key: 'singlePartnerLimit', label: 'One Partner approves up to (₹)', type: 'number', required: true, hint: 'Above this both Partners approve.' },
          { key: 'companyGstin', label: 'Company GSTIN' }, { key: 'companyPan', label: 'Company PAN' }, { key: 'stateCode', label: 'State code', hint: '24 = Gujarat' }, { key: 'msmePaymentDays', label: 'MSME payment due days', type: 'number' }]} />}
      {reopen && <FormModal title="Books lock date" initial={{ lockDate: data.lockDate || '' }} onClose={() => setReopen(false)} submitLabel="Save"
        fields={[{ key: 'lockDate', label: 'Lock books up to', type: 'date', hint: 'Leave empty to unlock. Only a manager or admin may change it.' }]}
        onSubmit={async (v) => { if (await act(() => api.post('/policy/', { lock_date: v.lockDate || '' }), 'Lock date updated')) { setReopen(false); reload(); } }} />}
    </div>
  );
}
