'use client';

import { DateInput } from '@/components/ui/DateInput';
import React, { useState } from 'react';
import { HandCoins, Plus } from 'lucide-react';
import { toast } from '../../../context/ToastContext';
import { accountsApi, inr, errMsg } from '../../../lib/accountsApi';
import { request } from '../../../lib/apiClient';
import { PageHeader, Loading, ErrorBox, useAsync, card, th, td, num, btnPrimary, btnGhost, inputCls, Modal, Field, Stat, StatusPill } from '../../../components/accounting/AccUI';
import { NumInput } from '@/components/ui/NumInput';

export default function PaymentRequestsPage() {
  const [status, setStatus] = useState('');
  const { data, loading, error, reload } = useAsync<{ rows: any[]; summary: any; policy: any }>(
    async () => {
      const [rows, summary, policy] = await Promise.all([
        accountsApi.paymentRequests(status ? { status } : undefined),
        accountsApi.paymentSummary(),
        request<any>('/accounting/policy/', {}, true).catch(() => ({ managerLimit: 10000, singlePartnerLimit: 100000 })),
      ]);
      return { rows, summary, policy };
    }, [status]);
  const mgrLimit = Number(data?.policy?.managerLimit ?? data?.policy?.manager_limit ?? 10000);
  const singlePartnerLimit = Number(data?.policy?.singlePartnerLimit ?? data?.policy?.single_partner_limit ?? 100000);
  const [pay, setPay] = useState<any>(null);
  const [payForm, setPayForm] = useState({ amount: '', payment_mode: 'Bank Transfer', bank_name: '', reference_number: '', payment_date: new Date().toISOString().slice(0, 10), tds_section: '', tds_rate: 0, tds_amount: '' });
  const [neu, setNeu] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const act = async (fn: () => Promise<any>, ok: string): Promise<boolean> => {
    setBusy(true);
    try { await fn(); toast.success(ok); reload(); return true; } catch (e) { toast.error(errMsg(e)); return false; } finally { setBusy(false); }
  };
  const openPay = (r: any) => { setPay(r); setPayForm((f) => ({ ...f, amount: String(r.balance), tds_section: '', tds_rate: 0, tds_amount: '' })); };
  const approve = async (r: any) => {
    setBusy(true);
    try {
      const x: any = await accountsApi.approveRequest(r.id);
      toast.success(x.fully_approved ? 'Fully approved - ready to pay' : `Approval recorded (${(x.approvals || []).length}/${x.requirement?.needed}). Still needed: ${x.requirement?.label}`);
      reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const calcTds = async () => {
    try {
      const x: any = await request<any>('/accounting/tds-entries/calculate/', { method: 'POST', body: JSON.stringify({ section: payForm.tds_section, amount: Number(payForm.amount) || 0, party_id: pay.supplier_id, date: payForm.payment_date }) });
      setPayForm((f) => ({ ...f, tds_rate: x.rate, tds_amount: String(x.tds) }));
      toast.info(x.applicable ? `TDS ${x.rate}% = ₹${x.tds}` : (x.reason || 'TDS not applicable'));
    } catch (e) { toast.error(errMsg(e)); }
  };
  const doPay = async () => {
    const ok = await act(() => accountsApi.payRequest(pay.id, { ...payForm, amount: payForm.amount }), 'Payment posted to ledger');
    if (ok) setPay(null);
  };
  const create = async () => {
    if (!neu.supplier_name?.trim() || !(Number(neu.amount) > 0)) return toast.error('Supplier and a positive amount are required');
    const ok = await act(() => accountsApi.createPaymentRequest({ ...neu, source_type: neu.po_number ? 'PO Advance' : 'Manual', due_date: neu.due_date || null }), 'Payment request raised');
    if (ok) setNeu(null);
  };

  const S = data?.summary;
  return (
    <div className="p-6 space-y-4 bg-[color:var(--crm-bg-app)] text-[color:var(--crm-text-primary)]">
      <PageHeader icon={<HandCoins className="w-6 h-6" />} title="Payment Requests" subtitle="Payables raised automatically from Store (GRN) and Purchase bills — Accounts approves and pays; the department sees the status">
        <button className={btnPrimary} onClick={() => setNeu({ supplier_name: '', amount: '', department: 'Purchase', po_number: '', description: '', priority: 'Normal', due_date: '' })}><Plus className="w-3.5 h-3.5" /> New request</button>
      </PageHeader>
      {loading ? <Loading /> : error ? <ErrorBox msg={error} retry={reload} /> : data && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {(['Pending', 'Approved', 'Paid', 'Rejected'] as const).map((s) => (
              <button key={s} onClick={() => setStatus(status === s ? '' : s)} className={`text-left cursor-pointer rounded-2xl ${status === s ? 'ring-2 ring-blue-500' : ''}`}>
                <Stat label={`${s} (${S[s].count})`} value={`₹ ${inr(S[s].amount, false)}`} tone={s === 'Pending' ? 'bad' : s === 'Paid' ? 'good' : 'neutral'} />
              </button>
            ))}
          </div>
          <div className={card}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px]">
                <thead className="bg-[color:var(--crm-surface-subtle)]"><tr><th className={th}>Request</th><th className={th}>From</th><th className={th}>Supplier</th><th className={th}>Reference</th><th className={th}>Due</th><th className={`${th} text-right`}>Amount</th><th className={`${th} text-right`}>Paid</th><th className={th}>Status</th><th className={th}></th></tr></thead>
                <tbody>
                  {data.rows.map((r) => (
                    <tr key={r.id} className="border-t border-[color:var(--crm-border-default)]/50">
                      <td className={`${td} font-mono`}>{r.request_no}</td>
                      <td className={td}>{r.department}<div className="text-[10px] text-[color:var(--crm-text-secondary)]">{r.source_type}</div></td>
                      <td className={td}>{r.supplier_name}</td>
                      <td className={td}>{r.source_ref}{r.po_number ? <div className="text-[10px] text-[color:var(--crm-text-secondary)]">PO {r.po_number}</div> : null}</td>
                      <td className={td}>{r.due_date || '-'}</td>
                      <td className={`${td} ${num}`}>{inr(r.amount)}</td><td className={`${td} ${num}`}>{inr(r.paid_amount)}</td>
                      <td className={td}><StatusPill s={r.status} />{r.status === 'Pending' && <div className="text-[10px] text-slate-500 mt-0.5">{(r.approvals || []).length ? `Approved by ${(r.approvals || []).map((a: any) => a.by).join(', ')}` : (Number(r.amount) <= mgrLimit ? 'Needs Accounts Manager' : Number(r.amount) <= singlePartnerLimit ? 'Needs one Partner' : 'Needs both Partners')}</div>}</td>
                      <td className={`${td} whitespace-nowrap`}>
                        {r.status === 'Pending' && <><button disabled={busy} className="text-blue-700 underline mr-3 cursor-pointer" onClick={() => approve(r)}>Approve</button><button disabled={busy} className="text-red-600 underline mr-3 cursor-pointer" onClick={() => { const m = prompt('Reason for rejection?'); if (m !== null) act(() => accountsApi.rejectRequest(r.id, m), 'Rejected'); }}>Reject</button></>}
                        {r.status === 'Approved' && <button disabled={busy} className="text-emerald-700 font-semibold underline cursor-pointer" onClick={() => openPay(r)}>Pay</button>}
                      </td>
                    </tr>
                  ))}
                  {!data.rows.length && <tr><td colSpan={9} className={`${td} text-center text-[color:var(--crm-text-secondary)]`}>No payment requests{status ? ` with status ${status}` : ''}.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
      {pay && (
        <Modal title={`Pay ${pay.request_no} — ${pay.supplier_name}`} onClose={() => setPay(null)}>
          <div className="space-y-3">
            <p className="text-xs">Outstanding: <b>₹{inr(pay.balance, false)}</b></p>
            <Field label="Amount (₹)"><NumInput type="number" min={0} step="0.01" className={inputCls} value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} /></Field>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
              <div className="flex flex-wrap items-end gap-2">
                <Field label="TDS section"><select className={inputCls} value={payForm.tds_section} onChange={(e) => setPayForm({ ...payForm, tds_section: e.target.value, tds_amount: '' })}><option value="">No TDS</option>{['194C', '194H', '194I', '194J', '194A', '194Q'].map((x) => <option key={x}>{x}</option>)}</select></Field>
                {payForm.tds_section && <button type="button" className={btnGhost} onClick={calcTds}>Calculate</button>}
                {payForm.tds_section && <Field label="TDS (₹)"><NumInput type="number" step="0.01" className={inputCls} value={payForm.tds_amount} onChange={(e) => setPayForm({ ...payForm, tds_amount: e.target.value })} /></Field>}
              </div>
              {payForm.tds_section && <p className="text-[11px] text-slate-600">Cash paid from the bank = ₹{inr((Number(payForm.amount) || 0) - (Number(payForm.tds_amount) || 0), false)}; the request is settled by the full amount above.</p>}
            </div>
            <Field label="Payment date"><DateInput className={inputCls} value={payForm.payment_date} onChange={(e) => setPayForm({ ...payForm, payment_date: e.target.value })} /></Field>
            <Field label="Mode"><select className={inputCls} value={payForm.payment_mode} onChange={(e) => setPayForm({ ...payForm, payment_mode: e.target.value })}>{['Bank Transfer', 'Cheque', 'UPI', 'Cash'].map((m) => <option key={m}>{m}</option>)}</select></Field>
            {payForm.payment_mode !== 'Cash' && <Field label="Bank account (ledger name, optional)"><input className={inputCls} value={payForm.bank_name} onChange={(e) => setPayForm({ ...payForm, bank_name: e.target.value })} placeholder="Bank Account (Main)" /></Field>}
            <Field label="Reference / UTR / Cheque no."><input className={inputCls} value={payForm.reference_number} onChange={(e) => setPayForm({ ...payForm, reference_number: e.target.value })} /></Field>
            <button className={btnPrimary} onClick={doPay} disabled={busy}>Confirm payment</button>
          </div>
        </Modal>
      )}
      {neu && (
        <Modal title="New payment request" onClose={() => setNeu(null)}>
          <div className="space-y-3">
            <Field label="Supplier / payee"><input className={inputCls} value={neu.supplier_name} onChange={(e) => setNeu({ ...neu, supplier_name: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Amount (₹)"><NumInput type="number" min={0} step="0.01" className={inputCls} value={neu.amount} onChange={(e) => setNeu({ ...neu, amount: e.target.value })} /></Field>
              <Field label="Due date"><DateInput className={inputCls} value={neu.due_date} onChange={(e) => setNeu({ ...neu, due_date: e.target.value })} /></Field>
              <Field label="PO number (optional)"><input className={inputCls} value={neu.po_number} onChange={(e) => setNeu({ ...neu, po_number: e.target.value })} /></Field>
              <Field label="Priority"><select className={inputCls} value={neu.priority} onChange={(e) => setNeu({ ...neu, priority: e.target.value })}>{['Low', 'Normal', 'High', 'Urgent'].map((p) => <option key={p}>{p}</option>)}</select></Field>
            </div>
            <Field label="Requesting department"><select className={inputCls} value={neu.department} onChange={(e) => setNeu({ ...neu, department: e.target.value })}>{['Purchase', 'Store', 'Production', 'Maintenance', 'HR', 'Projects', 'Other'].map((d) => <option key={d}>{d}</option>)}</select></Field>
            <Field label="Description"><textarea rows={2} className={inputCls} value={neu.description} onChange={(e) => setNeu({ ...neu, description: e.target.value })} /></Field>
            <button className={btnPrimary} onClick={create} disabled={busy}>Raise request</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
