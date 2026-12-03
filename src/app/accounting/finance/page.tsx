'use client';

import React, { useState } from 'react';
import { Banknote, Landmark } from 'lucide-react';
import {
  CrudTable, DataTable, ErrorBox, FormModal, Loading, PageHeader, Stat, Tabs, act, api, btn, btnPrimary, card, fmtDate, fyOf, inputCls, inr, today, useLoad,
} from '../../../components/accounting/FinKit';

export default function FinancePage() {
  const [tab, setTab] = useState('loans');
  return (
    <div className="p-4 md:p-6 space-y-4 text-[color:var(--crm-text-primary)]">
      <PageHeader title="Budget & Finance" subtitle="Bank loans, CC / OD limits, cheques, bank guarantees and letters of credit, the yearly budget and the cash-flow forecast." />
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'loans', label: 'Loans & Limits' }, { key: 'instruments', label: 'Cheques, BG & LC' }, { key: 'budget', label: 'Budget' }, { key: 'forecast', label: 'Cash-flow Forecast' }]} />
      {tab === 'loans' && <Loans />}
      {tab === 'instruments' && <Instruments />}
      {tab === 'budget' && <Budget />}
      {tab === 'forecast' && <Forecast />}
    </div>
  );
}

function Loans() {
  const [view, setView] = useState<any>(null);
  const [pay, setPay] = useState<any>(null);
  const [k, setK] = useState(0);   // bumping it reloads the list after an EMI
  return (
    <>
      <CrudTable key={k} path="/finance-loans" title="Loan / limit" addLabel="Add" defaults={{ loanType: 'Term Loan', startDate: today(), status: 'Active' }}
        fields={[{ key: 'lender', label: 'Lender (bank)', required: true }, { key: 'loanType', label: 'Type', type: 'select', required: true, options: ['Term Loan', 'Cash Credit', 'Overdraft', 'Vehicle Loan', 'Machinery Loan', 'Partner Loan'] },
          { key: 'sanctionedAmount', label: 'Sanctioned amount (₹)', type: 'number', required: true }, { key: 'interestRate', label: 'Interest rate (% p.a.)', type: 'number', required: true },
          { key: 'tenureMonths', label: 'Tenure (months)', type: 'number', hint: 'Term loans: the EMI schedule is created from this' }, { key: 'emiAmount', label: 'EMI (₹)', type: 'number', hint: 'Leave empty to calculate' },
          { key: 'startDate', label: 'Start / disbursement date', type: 'date', required: true }, { key: 'limitAmount', label: 'CC / OD limit (₹)', type: 'number' }, { key: 'utilizedAmount', label: 'Utilised (₹)', type: 'number' },
          { key: 'security', label: 'Security / collateral', span: 2 }, { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Closed'] }]}
        beforeSave={(v) => ({ ...v, sanctionedAmount: Number(v.sanctionedAmount) || 0, interestRate: Number(v.interestRate) || 0, tenureMonths: Number(v.tenureMonths) || 0, emiAmount: Number(v.emiAmount) || 0, limitAmount: Number(v.limitAmount) || 0, utilizedAmount: Number(v.utilizedAmount) || 0 })}
        cols={[{ key: 'loanNo', label: 'No.' }, { key: 'lender', label: 'Lender' }, { key: 'loanType', label: 'Type' }, { key: 'sanctionedAmount', label: 'Sanctioned', money: true }, { key: 'interestRate', label: 'Rate %', right: true },
          { key: 'emiAmount', label: 'EMI', money: true }, { key: 'outstandingPrincipal', label: 'Outstanding', money: true }, { key: 'nextDue', label: 'Next EMI', render: (r) => fmtDate(r.nextDue) }, { key: 'status', label: 'Status' }]}
        extra={(r) => <button className={btn} onClick={() => setView(r)}>Schedule</button>} />
      {view && <Schedule loan={view} onClose={() => setView(null)} onPay={(e: any) => setPay({ loan: view, emi: e })} />}
      {pay && <FormModal title={`Pay EMI ${pay.emi.seq} - ${pay.loan.lender}`} initial={{ paidDate: today() }} submitLabel={`Pay ₹ ${inr(pay.emi.total)}`} onClose={() => setPay(null)}
        fields={[{ key: 'paidDate', label: 'Payment date', type: 'date' }, { key: 'bankName', label: 'Bank paid from' }]}
        onSubmit={async (v) => { const r = await act(() => api.post(`/finance-loans/${pay.loan.id}/pay-emi/`, { emi_id: pay.emi.id, paid_date: v.paidDate, bank_name: v.bankName }), (x: any) => `EMI posted (voucher ${x.voucherNo}): principal and interest booked`); if (r) { setPay(null); setView(null); setK((x) => x + 1); } }} />}
    </>
  );
}

function Schedule({ loan, onClose, onPay }: { loan: any; onClose: () => void; onPay: (e: any) => void }) {
  const { data, loading, reload } = useLoad(() => api.get(`/finance-loans/${loan.id}/`), []);
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="EMI schedule">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl p-5 space-y-3 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between"><h2 className="font-extrabold">{loan.loanNo} · {loan.lender} · EMI schedule</h2><button className={btn} onClick={onClose}>Close</button></div>
        <div className="flex gap-2"><button className={btn} onClick={async () => { const bank = window.prompt('Bank the loan amount was credited to (optional):') ?? ''; if (await act(() => api.post(`/finance-loans/${loan.id}/disburse/`, { bank_name: bank }), (x: any) => `Disbursement posted (voucher ${x.voucherNo})`)) reload(); }}><Banknote className="w-3.5 h-3.5" /> Record disbursement in books</button></div>
        {loading || !data ? <Loading /> : <DataTable rows={data.emis} empty="No EMI schedule (cash credit / overdraft have none)." cols={[{ key: 'seq', label: '#' }, { key: 'dueDate', label: 'Due', render: (r) => fmtDate(r.dueDate) }, { key: 'principal', label: 'Principal', money: true }, { key: 'interest', label: 'Interest', money: true },
          { key: 'total', label: 'EMI', money: true }, { key: 'paid', label: 'Paid', render: (r) => (r.paid ? `${fmtDate(r.paidDate)} · ${r.voucherNo}` : <button className={btnPrimary} onClick={() => onPay(r)}>Pay</button>) }]} />}
      </div>
    </div>
  );
}

function Instruments() {
  return (
    <CrudTable path="/bank-instruments" title="Instrument" addLabel="Add" defaults={{ kind: 'Cheque Issued', status: 'Open', issueDate: today() }}
      fields={[{ key: 'kind', label: 'Type', type: 'select', required: true, options: ['Cheque Issued', 'Cheque Received', 'Bank Guarantee', 'Performance Guarantee', 'Letter of Credit', 'Retention Money'] },
        { key: 'instrumentNo', label: 'Cheque / BG / LC number' }, { key: 'partyName', label: 'Party', required: true }, { key: 'bankName', label: 'Bank' }, { key: 'amount', label: 'Amount (₹)', type: 'number', required: true },
        { key: 'marginAmount', label: 'Margin money (₹)', type: 'number', hint: 'For BG / LC' }, { key: 'issueDate', label: 'Issue / cheque date', type: 'date' }, { key: 'dueDate', label: 'Due / expiry / release date', type: 'date' },
        { key: 'linkedRef', label: 'Linked invoice / PO / job' }, { key: 'status', label: 'Status', type: 'select', options: ['Open', 'Presented', 'Cleared', 'Bounced', 'Released', 'Expired', 'Cancelled'] }, { key: 'remarks', label: 'Remarks', span: 2 }]}
      beforeSave={(v) => ({ ...v, amount: Number(v.amount) || 0, marginAmount: Number(v.marginAmount) || 0, issueDate: v.issueDate || null, dueDate: v.dueDate || null })}
      cols={[{ key: 'refNo', label: 'Ref' }, { key: 'kind', label: 'Type' }, { key: 'instrumentNo', label: 'Number' }, { key: 'partyName', label: 'Party' }, { key: 'bankName', label: 'Bank' }, { key: 'amount', label: 'Amount', money: true },
        { key: 'dueDate', label: 'Due / expiry', render: (r) => { const late = r.dueDate && r.dueDate < today() && !['Cleared', 'Released', 'Cancelled', 'Expired'].includes(r.status); return <span className={late ? 'text-rose-700 font-bold' : ''}>{fmtDate(r.dueDate)}{late ? ' · overdue' : ''}</span>; } },
        { key: 'status', label: 'Status' }]}
      extra={(r, reload) => ['Cheque Issued', 'Cheque Received'].includes(r.kind) && r.status === 'Open' ? (
        <>
          <button className={btn} onClick={async () => { if (await act(() => api.patch(`/bank-instruments/${r.id}/`, { status: 'Cleared' }), 'Marked cleared')) reload(); }}>Cleared</button>
          <button className={btn} onClick={async () => { if (await act(() => api.patch(`/bank-instruments/${r.id}/`, { status: 'Bounced' }), 'Marked bounced')) reload(); }}>Bounced</button>
        </>) : null} />
  );
}

function Budget() {
  const [fy, setFy] = useState(fyOf());
  const { data, loading, error, reload } = useLoad(() => api.get(`/finance-reports/budget-vs-actual/?fy=${fy}`), [fy]);
  return (
    <div className="space-y-4">
      <div className={`${card} p-3 flex items-end gap-2`}><label className="text-xs font-semibold">Financial year<input className={`${inputCls} mt-1 !w-28`} value={fy} onChange={(e) => setFy(e.target.value)} /></label><button className={btn} onClick={reload}>Refresh</button></div>
      <h3 className="text-sm font-extrabold">Budget vs actual</h3>
      {loading ? <Loading /> : error ? <ErrorBox msg={error} retry={reload} /> : (
        <DataTable rows={data.rows.map((r: any) => ({ id: r.head, ...r }))} empty="No budget lines for this year. Add them below." footer={{ budget: data.rows.reduce((a: number, r: any) => a + r.budget, 0), actual: data.rows.reduce((a: number, r: any) => a + r.actual, 0) }}
          cols={[{ key: 'head', label: 'Head (ledger or group)' }, { key: 'type', label: 'Type' }, { key: 'budget', label: 'Budget', money: true }, { key: 'actual', label: 'Actual', money: true }, { key: 'variance', label: 'Actual − budget', money: true },
            { key: 'usedPercent', label: 'Used', render: (r: any) => (
              <span className="inline-flex items-center gap-2"><span className="w-24 h-2 rounded bg-slate-100 overflow-hidden inline-block"><span className={`block h-full ${r.usedPercent > 100 && r.type === 'Expense' ? 'bg-rose-500' : 'bg-blue-600'}`} style={{ width: `${Math.min(100, r.usedPercent)}%` }} /></span>{r.usedPercent}%</span>) }]} />
      )}
      <CrudTable path="/budget-lines" query={`?financial_year=${fy}`} title="Budget line" addLabel="Add" defaults={{ financialYear: fy, month: 0 }}
        fields={[{ key: 'financialYear', label: 'Financial year', required: true }, { key: 'head', label: 'Ledger or group name', required: true, hint: 'e.g. Electric Bill, Direct Expenses, SALES GST @ 18%' },
          { key: 'month', label: 'Month (1-12, 0 = whole year)', type: 'number' }, { key: 'department', label: 'Department' }, { key: 'budgetAmount', label: 'Budget amount (₹)', type: 'number', required: true }, { key: 'note', label: 'Note', span: 2 }]}
        beforeSave={(v) => ({ ...v, month: Number(v.month) || 0, budgetAmount: Number(v.budgetAmount) || 0 })}
        cols={[{ key: 'financialYear', label: 'FY' }, { key: 'head', label: 'Head' }, { key: 'month', label: 'Month', right: true }, { key: 'department', label: 'Dept' }, { key: 'budgetAmount', label: 'Budget', money: true }]} />
    </div>
  );
}

function Forecast() {
  const [months, setMonths] = useState(6);
  const { data, loading, error, reload } = useLoad(() => api.get(`/finance-reports/cashflow-forecast/?months=${months}`), [months]);
  if (loading) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const max = Math.max(1, ...data.rows.flatMap((r: any) => [r.receipts, r.payments]));
  return (
    <div className="space-y-3">
      <div className="flex items-end gap-3"><Stat label="Bank + cash today" value={`₹ ${inr(data.openingBalance)}`} /><label className="text-xs font-semibold">Months ahead<select className={`${inputCls} mt-1 !w-24`} value={months} onChange={(e) => setMonths(Number(e.target.value))}>{[3, 6, 9, 12].map((m) => <option key={m}>{m}</option>)}</select></label></div>
      <div className={`${card} p-4 space-y-2`}>
        {data.rows.map((r: any) => (
          <div key={r.month} className="grid grid-cols-[80px_1fr_150px] items-center gap-3 text-xs">
            <b>{r.month}</b>
            <div className="space-y-1"><div className="h-2 rounded bg-emerald-500" style={{ width: `${(r.receipts / max) * 100}%` }} title={`Receipts ₹ ${inr(r.receipts)}`} /><div className="h-2 rounded bg-rose-500" style={{ width: `${(r.payments / max) * 100}%` }} title={`Payments ₹ ${inr(r.payments)}`} /></div>
            <span className={`font-mono text-right ${r.closing < 0 ? 'text-rose-700 font-bold' : ''}`}>₹ {inr(r.closing)}</span>
          </div>
        ))}
        <p className="text-[10px] text-slate-500"><span className="inline-block w-2 h-2 bg-emerald-500 rounded mr-1" />Expected receipts (customer dues) <span className="inline-block w-2 h-2 bg-rose-500 rounded ml-3 mr-1" />Expected payments (bills, payment requests, EMIs) · right: expected balance at month end</p>
      </div>
      <DataTable rows={data.rows.map((r: any) => ({ id: r.month, ...r }))} cols={[{ key: 'month', label: 'Month' }, { key: 'receipts', label: 'Receipts', money: true }, { key: 'payments', label: 'Payments', money: true }, { key: 'net', label: 'Net', money: true }, { key: 'closing', label: 'Closing balance', money: true }]} />
    </div>
  );
}
