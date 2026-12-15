'use client';

import { DateInput } from '@/components/ui/DateInput';
import React, { useState } from 'react';
import { Calculator, CheckCircle2, Printer } from 'lucide-react';
import { toast } from '../../../context/ToastContext';
import {
  CrudTable, DataTable, ErrorBox, Field, FormModal, Loading, PageHeader, Stat, Tabs, act, api, asList, btn, btnPrimary, card, fmtDate, fyOf, inputCls, inr, today, useLoad,
} from '../../../components/accounting/FinKit';
import { NumInput } from '@/components/ui/NumInput';

const TXN_TYPES = [
  { value: 'capital', label: 'Capital introduced' }, { value: 'additional_capital', label: 'Additional capital' }, { value: 'drawing', label: 'Personal drawing (needs approval)' },
  { value: 'remuneration', label: 'Partner remuneration' }, { value: 'interest_on_capital', label: 'Interest on capital' }, { value: 'interest_on_drawings', label: 'Interest on drawings' },
  { value: 'loan_received', label: 'Partner loan received' }, { value: 'loan_repaid', label: 'Partner loan repaid' }, { value: 'expense_paid', label: 'Business expense paid by partner' },
  { value: 'profit_withdrawal', label: 'Profit withdrawal (needs approval)' }, { value: 'settlement', label: 'Settlement / retirement payment (needs approval)' },
];
const typeLabel = (t: string) => TXN_TYPES.find((x) => x.value === t)?.label.replace(/ \(needs approval\)/, '') || t;

const PARTNER_FIELDS: Field[] = [
  { key: 'name', label: 'Partner name', required: true }, { key: 'pan', label: 'PAN' }, { key: 'mobile', label: 'Mobile' }, { key: 'email', label: 'Email', type: 'email' },
  { key: 'address', label: 'Address', type: 'textarea' }, { key: 'bankName', label: 'Bank' }, { key: 'bankAccountNo', label: 'Bank account no.' }, { key: 'bankIfsc', label: 'IFSC' },
  { key: 'joiningDate', label: 'Joining date', type: 'date' }, { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Retired'], required: true },
  { key: 'capitalRatio', label: 'Capital ratio (%)', type: 'number', required: true, hint: 'As per the partnership deed.' },
  { key: 'profitRatio', label: 'Profit sharing ratio (%)', type: 'number', required: true, hint: 'Can differ from the capital ratio.' },
  { key: 'isWorkingPartner', label: 'Working partner', type: 'checkbox', hint: 'Eligible for remuneration' },
  { key: 'remunerationMonthly', label: 'Monthly remuneration (₹)', type: 'number', hint: 'As per the deed; booked from the Transactions tab.' },
  { key: 'userId', label: 'ERP login id', hint: 'Employee id of this partner’s login. Linked partners approve large payments.' },
];

export default function PartnersPage() {
  const [tab, setTab] = useState('overview');
  const partners = useLoad(async () => asList(await api.get('/partners/')), [tab]);   // reload when a tab is opened, so partners added a moment ago are listed
  const list = partners.data || [];
  return (
    <div className="p-4 md:p-6 space-y-4 text-[color:var(--crm-text-primary)]">
      <PageHeader title="Partner Management" subtitle="Capital, drawings, remuneration, interest, loans, profit share and settlement of the partners — kept apart from business transactions." />
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'overview', label: 'Overview' }, { key: 'partners', label: 'Partner Master', badge: list.length }, { key: 'deed', label: 'Partnership Deed' },
        { key: 'txns', label: 'Transactions' }, { key: 'distribution', label: 'Profit Distribution' }, { key: 'statement', label: 'Partner Statement' }]} />
      {tab === 'overview' && <Overview />}
      {tab === 'partners' && (
        <CrudTable path="/partners" title="Partner" addLabel="Add" fields={PARTNER_FIELDS} defaults={{ status: 'Active', capitalRatio: 50, profitRatio: 50, isWorkingPartner: true }}
          cols={[{ key: 'name', label: 'Name' }, { key: 'pan', label: 'PAN' }, { key: 'capitalRatio', label: 'Capital %', right: true }, { key: 'profitRatio', label: 'Profit %', right: true },
            { key: 'remunerationMonthly', label: 'Monthly remuneration', money: true }, { key: 'joiningDate', label: 'Joined', render: (r) => fmtDate(r.joiningDate) }, { key: 'userId', label: 'Login' }, { key: 'status', label: 'Status' }]}
          beforeSave={(v) => ({ ...v, userId: v.userId || '' })} />
      )}
      {tab === 'deed' && (
        <CrudTable path="/partnership-deeds" title="Partnership deed" addLabel="Add" defaults={{ isCurrent: true }} canDelete
          fields={[{ key: 'firmName', label: 'Firm name', required: true }, { key: 'deedDate', label: 'Deed date', type: 'date' }, { key: 'registrationNo', label: 'Registration no.' },
            { key: 'interestOnCapitalRate', label: 'Interest on capital (% p.a.)', type: 'number', hint: 'As written in the deed.' }, { key: 'interestOnDrawingsRate', label: 'Interest on drawings (% p.a.)', type: 'number' },
            { key: 'remunerationTerms', label: 'Remuneration terms', type: 'textarea', hint: 'Tax deductibility follows the deed and the Income Tax rules - confirm with your CA.' },
            { key: 'terms', label: 'Other terms', type: 'textarea' }, { key: 'documentUrl', label: 'Document link' }, { key: 'isCurrent', label: 'Current deed', type: 'checkbox', hint: 'This is the deed in force' }]}
          cols={[{ key: 'firmName', label: 'Firm' }, { key: 'deedDate', label: 'Date', render: (r) => fmtDate(r.deedDate) }, { key: 'registrationNo', label: 'Reg. no.' },
            { key: 'interestOnCapitalRate', label: 'Int. on capital %', right: true }, { key: 'interestOnDrawingsRate', label: 'Int. on drawings %', right: true }, { key: 'isCurrent', label: 'Current', render: (r) => (r.isCurrent ? 'Yes' : 'No') }]} />
      )}
      {tab === 'txns' && <Transactions partners={list} />}
      {tab === 'distribution' && <Distribution />}
      {tab === 'statement' && <Statement partners={list} />}
    </div>
  );
}

function Overview() {
  const { data, loading, error, reload } = useLoad(() => api.get('/partners/summary/'), []);
  if (loading) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const ps: any[] = data?.partners || [];
  const warn = ps.length > 0 && (Math.abs(data.profitRatioTotal - 100) > 0.01 || Math.abs(data.capitalRatioTotal - 100) > 0.01);
  return (
    <div className="space-y-3">
      {warn && <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">Capital ratios add up to {data.capitalRatioTotal}% and profit ratios to {data.profitRatioTotal}%. They should each be 100% as per the deed.</div>}
      {ps.length === 0 && <div className={`${card} p-8 text-center text-xs text-slate-500`}>No partners yet. Add the partners in <b>Partner Master</b> first.</div>}
      <div className="grid sm:grid-cols-2 gap-3">
        {ps.map((p) => (
          <div key={p.id} className={`${card} p-4 space-y-2`}>
            <div className="flex items-center justify-between"><h3 className="font-extrabold">{p.name}</h3><span className="text-[11px] text-slate-500">Capital {p.capitalRatio}% · Profit {p.profitRatio}%</span></div>
            <div className="grid grid-cols-2 gap-2">
              <Stat label="Capital account" value={`₹ ${inr(p.capital)}`} /><Stat label="Current account" value={`₹ ${inr(p.current)}`} />
              <Stat label="Drawings" value={`₹ ${inr(-p.drawings)}`} tone="warn" /><Stat label="Partner loan to firm" value={`₹ ${inr(p.loan)}`} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Transactions({ partners }: { partners: any[] }) {
  const { data, loading, error, reload } = useLoad(async () => asList(await api.get('/partner-transactions/')), []);
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const fields: Field[] = [
    { key: 'txnDate', label: 'Date', type: 'date', required: true }, { key: 'partner', label: 'Partner', type: 'select', required: true, options: partners.map((p) => ({ value: String(p.id), label: p.name })) },
    { key: 'txnType', label: 'Transaction', type: 'select', required: true, options: TXN_TYPES, span: 2 }, { key: 'amount', label: 'Amount (₹)', type: 'number', required: true },
    { key: 'tdsAmount', label: 'TDS deducted (₹)', type: 'number', show: (v) => ['remuneration', 'interest_on_capital'].includes(v.txnType), hint: 'Section 194T, if applicable - verify with your CA.' },
    { key: 'paymentMode', label: 'Payment mode', type: 'select', options: ['Bank Transfer', 'Cash', 'Cheque', 'UPI'], show: (v) => !['remuneration', 'interest_on_capital', 'interest_on_drawings', 'expense_paid'].includes(v.txnType) },
    { key: 'bankName', label: 'Bank', show: (v) => v.paymentMode !== 'Cash' && !['remuneration', 'interest_on_capital', 'interest_on_drawings', 'expense_paid'].includes(v.txnType) },
    { key: 'ledgerName', label: 'Expense ledger', show: (v) => v.txnType === 'expense_paid', hint: 'e.g. Travelling Expenses. Personal expenses are NOT business expenses.' },
    { key: 'reference', label: 'Reference / UTR' }, { key: 'narration', label: 'Narration', type: 'textarea' },
  ];
  const save = async (v: any) => {
    const r = await act(() => api.post('/partner-transactions/', { ...v, partner: Number(v.partner), amount: Number(v.amount), tdsAmount: Number(v.tdsAmount || 0) }),
      (x: any) => (x.status === 'Requested' ? `${x.txnNo} saved - waiting for approval` : `${x.txnNo} posted`));
    if (r) { setOpen(false); reload(); }
  };
  const rows = (data || []).filter((r) => !filter || r.txnType === filter);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <select className={`${inputCls} !w-auto`} value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter by type"><option value="">All transactions</option>{TXN_TYPES.map((t) => <option key={t.value} value={t.value}>{typeLabel(t.value)}</option>)}</select>
        <button className={btnPrimary} onClick={() => setOpen(true)} disabled={!partners.length}>New transaction</button>
      </div>
      {loading ? <Loading /> : error ? <ErrorBox msg={error} retry={reload} /> : (
        <DataTable rows={rows} cols={[{ key: 'txnNo', label: 'No.' }, { key: 'txnDate', label: 'Date', render: (r) => fmtDate(r.txnDate) }, { key: 'partner', label: 'Partner', render: (r) => partners.find((p) => p.id === r.partner)?.name || r.partner },
          { key: 'txnType', label: 'Type', render: (r) => typeLabel(r.txnType) }, { key: 'amount', label: 'Amount', money: true }, { key: 'tdsAmount', label: 'TDS', money: true }, { key: 'narration', label: 'Narration' },
          { key: 'status', label: 'Status', render: (r) => <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${r.status === 'Approved' ? 'bg-emerald-50 text-emerald-700' : r.status === 'Requested' ? 'bg-amber-50 text-amber-800' : 'bg-rose-50 text-rose-700'}`}>{r.status}</span> },
          { key: 'act', label: '', render: (r) => r.status === 'Requested' ? (
            <span className="inline-flex gap-1"><button className={btnPrimary} onClick={async () => { if (await act(() => api.post(`/partner-transactions/${r.id}/approve/`), (x: any) => (x.fullyApproved ? 'Approved and posted' : `Approved (${(x.approvals || []).length}/${x.requirement?.needed}) - more approvals needed`))) reload(); }}>Approve</button>
              <button className={btn} onClick={async () => { if (await act(() => api.post(`/partner-transactions/${r.id}/reject/`), 'Rejected')) reload(); }}>Reject</button></span>) : null }]} />
      )}
      {open && <FormModal title="New partner transaction" fields={fields} initial={{ txnDate: today(), paymentMode: 'Bank Transfer', tdsAmount: '' }} onSubmit={save} onClose={() => setOpen(false)} />}
    </div>
  );
}

function Distribution() {
  const [fy, setFy] = useState(fyOf());
  const [amount, setAmount] = useState('');
  const [calc, setCalc] = useState<any>(null);
  const { data, loading, error, reload } = useLoad(async () => asList(await api.get('/profit-distributions/')), []);
  const suggest = async () => { const r: any = await act(() => api.get(`/profit-distributions/suggest/?fy=${fy}`)); if (r) { setAmount(String(r.netProfit)); toast.info(`Net profit in the books for ${r.financialYear}: ₹ ${inr(r.netProfit)}`); } };
  const calculate = async () => { if (!(Number(amount) > 0)) return toast.error('Enter the profit to distribute.'); const r = await act(() => api.post('/profit-distributions/calculate/', { distributable: Number(amount) })); if (r) setCalc(r); };
  const create = async () => {
    const r = await act(() => api.post('/profit-distributions/', { financialYear: fy, distributionDate: today(), distributable: Number(amount), netProfit: Number(amount), lines: calc.lines }), (x: any) => `${x.distNo} created - approve it to post`);
    if (r) { setCalc(null); setAmount(''); reload(); }
  };
  return (
    <div className="space-y-4">
      <div className={`${card} p-4 space-y-3`}>
        <h2 className="text-sm font-extrabold flex items-center gap-2"><Calculator className="w-4 h-4" /> Profit distribution calculator</h2>
        <p className="text-[11px] text-slate-500">Distribute the profit after partner remuneration and interest, by each partner’s profit sharing ratio. Crediting the share to the partner’s account and paying it out are two separate steps.</p>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-xs font-semibold">Financial year<input className={`${inputCls} mt-1 !w-28`} value={fy} onChange={(e) => setFy(e.target.value)} /></label>
          <button className={btn} onClick={suggest}>Take net profit from books</button>
          <label className="text-xs font-semibold">Distributable profit (₹)<NumInput type="number" className={`${inputCls} mt-1 !w-44`} value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
          <button className={btnPrimary} onClick={calculate}>Calculate shares</button>
        </div>
        {calc && (
          <div className="space-y-2">
            <DataTable rows={calc.lines} cols={[{ key: 'partner', label: 'Partner' }, { key: 'ratio', label: 'Profit ratio %', right: true }, { key: 'amount', label: 'Profit share', money: true }]} footer={{ amount: calc.total }} />
            <button className={btnPrimary} onClick={create}>Save as draft for approval</button>
          </div>
        )}
      </div>
      {loading ? <Loading /> : error ? <ErrorBox msg={error} retry={reload} /> : (
        <DataTable rows={data || []} empty="No profit distributions yet." cols={[{ key: 'distNo', label: 'No.' }, { key: 'financialYear', label: 'FY' }, { key: 'distributionDate', label: 'Date', render: (r) => fmtDate(r.distributionDate) },
          { key: 'distributable', label: 'Distributable', money: true }, { key: 'lines', label: 'Shares', render: (r) => (r.lines || []).map((l: any) => `${l.partner}: ₹${inr(l.amount)}`).join(' | ') },
          { key: 'approvals', label: 'Approvals', render: (r) => (r.approvals || []).map((a: any) => a.by).join(', ') || '—' },
          { key: 'status', label: 'Status', render: (r) => (r.status === 'Approved' ? <span className="text-emerald-700 font-bold flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Posted</span> : <span className="text-amber-700 font-bold">{r.status}</span>) },
          { key: 'act', label: '', render: (r) => r.status !== 'Approved' ? <button className={btnPrimary} onClick={async () => { if (await act(() => api.post(`/profit-distributions/${r.id}/approve/`), 'Approval recorded')) reload(); }}>Approve</button> : null }]} />
      )}
    </div>
  );
}

function Statement({ partners }: { partners: any[] }) {
  const [pid, setPid] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [st, setSt] = useState<any>(null);
  const load = async () => { if (!pid) return; const r = await act(() => api.get(`/partners/${pid}/statement/?from=${from}&to=${to}`)); if (r) setSt(r); };
  return (
    <div className="space-y-3">
      <div className={`${card} p-4 flex flex-wrap items-end gap-2 print:hidden`}>
        <label className="text-xs font-semibold">Partner<select className={`${inputCls} mt-1 !w-52`} value={pid} onChange={(e) => setPid(e.target.value)}><option value="">Select…</option>{partners.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label className="text-xs font-semibold">From<DateInput className={`${inputCls} mt-1 !w-auto`} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="text-xs font-semibold">To<DateInput className={`${inputCls} mt-1 !w-auto`} value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <button className={btnPrimary} onClick={load} disabled={!pid}>Show</button>
        {st && <button className={btn} onClick={() => window.print()}><Printer className="w-3.5 h-3.5" /> Print</button>}
      </div>
      {st && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3"><Stat label="Capital" value={`₹ ${inr(st.balances.capital)}`} /><Stat label="Current account" value={`₹ ${inr(st.balances.current)}`} /><Stat label="Drawings" value={`₹ ${inr(-st.balances.drawings)}`} tone="warn" />
            <Stat label="Loan to firm" value={`₹ ${inr(st.balances.loan)}`} /><Stat label="Net equity" value={`₹ ${inr(st.equity)}`} tone="good" /></div>
          <DataTable rows={st.rows} empty="No entries in this period." cols={[{ key: 'date', label: 'Date', render: (r) => fmtDate(r.date) }, { key: 'voucherNo', label: 'Voucher' }, { key: 'ledger', label: 'Account' }, { key: 'narration', label: 'Narration' },
            { key: 'debit', label: 'Debit', money: true }, { key: 'credit', label: 'Credit', money: true }, { key: 'balance', label: 'Balance (Cr)', money: true }]} />
        </>
      )}
    </div>
  );
}
