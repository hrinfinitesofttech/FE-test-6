'use client';

import { DateInput } from '@/components/ui/DateInput';
import React, { useState } from 'react';
import { Calculator, Download, Landmark } from 'lucide-react';
import { toast } from '../../../context/ToastContext';
import {
  CrudTable, DataTable, ErrorBox, FormModal, Loading, PageHeader, Stat, Tabs, act, api, asList, btn, btnPrimary, card, downloadCsv, fmtDate, fyOf, inputCls, inr, today, useLoad,
} from '../../../components/accounting/FinKit';
import { NumInput } from '@/components/ui/NumInput';

const SECTIONS = ['192', '194A', '194C', '194H', '194I', '194J', '194Q', '194T'];

export default function TDSPage() {
  const [tab, setTab] = useState('register');
  return (
    <div className="p-4 md:p-6 space-y-4 text-[color:var(--crm-text-primary)]">
      <PageHeader title="TDS & Taxation" subtitle="Tax deducted at source: calculate it from the rate master, withhold it on payment, deposit it by challan and prepare the quarterly return data." />
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'register', label: 'Deduction Register & Challan' }, { key: 'calc', label: 'TDS Calculator' }, { key: 'quarterly', label: 'Quarterly Return (26Q)' }, { key: 'rates', label: 'Rate Master' }]} />
      {tab === 'register' && <Register />}
      {tab === 'calc' && <Calc />}
      {tab === 'quarterly' && <Quarterly />}
      {tab === 'rates' && (
        <>
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">Rates and thresholds are data, not code: they change with the Finance Act. Add a new row with a new <b>effective from</b> date when the law changes, and have your CA confirm the figures.</div>
          <CrudTable path="/tds-sections" title="TDS section" addLabel="Add" defaults={{ appliesTo: 'Supplier', rateNoPan: 20, effectiveFrom: '2024-04-01', isActive: true }}
            fields={[{ key: 'section', label: 'Section', required: true, hint: 'e.g. 194C' }, { key: 'description', label: 'Nature of payment', span: 2 }, { key: 'appliesTo', label: 'Applies to', type: 'select', options: ['Supplier', 'Employee', 'Partner'] },
              { key: 'rateIndividual', label: 'Rate - individual / HUF (%)', type: 'number', required: true }, { key: 'rateCompany', label: 'Rate - firm / company (%)', type: 'number', required: true },
              { key: 'rateNoPan', label: 'Rate when PAN is missing (%)', type: 'number' }, { key: 'singleThreshold', label: 'Single payment threshold (₹)', type: 'number' }, { key: 'annualThreshold', label: 'Yearly threshold (₹)', type: 'number' },
              { key: 'effectiveFrom', label: 'Effective from', type: 'date', required: true }, { key: 'effectiveTo', label: 'Effective to', type: 'date' }, { key: 'remarks', label: 'Remarks', span: 2 }, { key: 'isActive', label: 'Active', type: 'checkbox', hint: 'In use' }]}
            beforeSave={(v) => ({ ...v, effectiveTo: v.effectiveTo || null })}
            cols={[{ key: 'section', label: 'Section' }, { key: 'description', label: 'Nature' }, { key: 'rateIndividual', label: 'Ind. %', right: true }, { key: 'rateCompany', label: 'Firm %', right: true }, { key: 'rateNoPan', label: 'No PAN %', right: true },
              { key: 'singleThreshold', label: 'Single limit', money: true }, { key: 'annualThreshold', label: 'Yearly limit', money: true }, { key: 'effectiveFrom', label: 'From', render: (r) => fmtDate(r.effectiveFrom) }, { key: 'isActive', label: 'Active', render: (r) => (r.isActive ? 'Yes' : 'No') }]} />
        </>
      )}
    </div>
  );
}

function Register() {
  const [fy, setFy] = useState(fyOf());
  const [quarter, setQuarter] = useState('');
  const [dep, setDep] = useState('');
  const [sel, setSel] = useState<number[]>([]);
  const [pay, setPay] = useState(false);
  const q = `?fy=${fy}${quarter ? `&quarter=${quarter}` : ''}${dep ? `&deposited=${dep}` : ''}`;
  const { data, loading, error, reload } = useLoad(() => api.get(`/finance-reports/tds-register/${q}`), [q]);
  const deposit = async (v: any) => {
    const r = await act(() => api.post('/tds-entries/deposit/', { ids: sel, challan_no: v.challanNo, challan_date: v.challanDate, bank_name: v.bankName }), (x: any) => `Deposited ₹ ${inr(x.amount)} (voucher ${x.voucherNo})`);
    if (r) { setPay(false); setSel([]); reload(); }
  };
  if (loading) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const rows = data.rows as any[];
  const selAmt = rows.filter((r) => sel.includes(r.id)).reduce((a, r) => a + r.tds, 0);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3"><Stat label="TDS deducted" value={`₹ ${inr(data.totals.tds)}`} /><Stat label="Deposited with challan" value={`₹ ${inr(data.totals.deposited)}`} tone="good" />
        <Stat label="Pending deposit" value={`₹ ${inr(data.totals.pending)}`} tone={data.totals.pending > 0 ? 'bad' : 'good'} /><Stat label="TDS Payable ledger" value={`₹ ${inr(data.ledgerBalance)}`} sub="Should equal the pending amount" /></div>
      <div className={`${card} p-3 flex flex-wrap items-end gap-2`}>
        <label className="text-xs font-semibold">Financial year<input className={`${inputCls} mt-1 !w-28`} value={fy} onChange={(e) => setFy(e.target.value)} /></label>
        <label className="text-xs font-semibold">Quarter<select className={`${inputCls} mt-1 !w-28`} value={quarter} onChange={(e) => setQuarter(e.target.value)}><option value="">All</option>{['Q1', 'Q2', 'Q3', 'Q4'].map((x) => <option key={x}>{x}</option>)}</select></label>
        <label className="text-xs font-semibold">Deposit status<select className={`${inputCls} mt-1 !w-36`} value={dep} onChange={(e) => setDep(e.target.value)}><option value="">All</option><option value="false">Pending</option><option value="true">Deposited</option></select></label>
        <button className={btn} onClick={() => downloadCsv(`tds-register-${fy}.csv`, [['Entry', 'Date', 'Section', 'Party', 'PAN', 'Base', 'Rate', 'TDS', 'Quarter', 'Deposited', 'Challan'], ...rows.map((r) => [r.entryNo, r.date, r.section, r.party, r.pan, r.base, r.rate, r.tds, r.quarter, r.deposited ? 'Yes' : 'No', r.challan])])}><Download className="w-3.5 h-3.5" /> CSV</button>
        <button className={btnPrimary} disabled={!sel.length} onClick={() => setPay(true)}><Landmark className="w-3.5 h-3.5" /> Deposit selected ₹ {inr(selAmt)}</button>
      </div>
      <DataTable rows={rows} empty="No TDS deducted in this period. TDS is withheld on the Supplier Payments, Expenses and Partner transactions screens." footer={{ base: rows.reduce((a, r) => a + r.base, 0), tds: data.totals.tds }}
        cols={[{ key: 'sel', label: '', render: (r) => (r.deposited ? null : <input type="checkbox" checked={sel.includes(r.id)} onChange={(e) => setSel((p) => (e.target.checked ? [...p, r.id] : p.filter((x) => x !== r.id)))} aria-label={`Select ${r.entryNo}`} />) },
          { key: 'entryNo', label: 'Entry' }, { key: 'date', label: 'Date', render: (r) => fmtDate(r.date) }, { key: 'section', label: 'Section' }, { key: 'party', label: 'Party' }, { key: 'pan', label: 'PAN' },
          { key: 'base', label: 'Base amount', money: true }, { key: 'rate', label: 'Rate %', right: true }, { key: 'tds', label: 'TDS', money: true }, { key: 'quarter', label: 'Qtr' },
          { key: 'deposited', label: 'Challan', render: (r) => (r.deposited ? `${r.challan}` : <span className="text-rose-600 font-bold">Pending</span>) }]} />
      {pay && <FormModal title="Deposit TDS (challan 281)" onClose={() => setPay(false)} onSubmit={deposit} submitLabel="Post deposit" initial={{ challanDate: today() }}
        fields={[{ key: 'challanNo', label: 'Challan serial / CIN', required: true }, { key: 'challanDate', label: 'Challan date', type: 'date', required: true }, { key: 'bankName', label: 'Bank paid from' }]} />}
    </div>
  );
}

function Calc() {
  const [v, setV] = useState<any>({ section: '194C', amount: '', partyPan: '', date: today() });
  const [r, setR] = useState<any>(null);
  const run = async () => { if (!(Number(v.amount) > 0)) return toast.error('Enter the payment amount.'); const x = await act(() => api.post('/tds-entries/calculate/', { section: v.section, amount: Number(v.amount), party_pan: v.partyPan, date: v.date })); if (x) setR(x); };
  return (
    <div className={`${card} p-4 space-y-3 max-w-2xl`}>
      <h2 className="text-sm font-extrabold flex items-center gap-2"><Calculator className="w-4 h-4" /> TDS calculator</h2>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="text-xs font-semibold"><span>Section</span><select className={`${inputCls} mt-1`} value={v.section} onChange={(e) => setV({ ...v, section: e.target.value })}>{SECTIONS.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label className="text-xs font-semibold"><span>Payment amount (₹)</span><NumInput type="number" className={`${inputCls} mt-1`} value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} /></label>
        <label className="text-xs font-semibold"><span>Party PAN</span><input className={`${inputCls} mt-1`} value={v.partyPan} onChange={(e) => setV({ ...v, partyPan: e.target.value.toUpperCase() })} placeholder="Leave empty if not available" /></label>
        <label className="text-xs font-semibold"><span>Payment date</span><DateInput className={`${inputCls} mt-1`} value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} /></label>
      </div>
      <button className={btnPrimary} onClick={run}>Calculate</button>
      {r && <div className="grid grid-cols-3 gap-3"><Stat label="Rate applied" value={`${r.rate}%`} /><Stat label="TDS to deduct" value={`₹ ${inr(r.tds)}`} tone={r.applicable ? 'bad' : 'good'} /><Stat label="Net payable to party" value={`₹ ${inr(Number(v.amount) - r.tds)}`} />
        {r.reason && <p className="col-span-3 text-xs text-slate-600">{r.reason}</p>}</div>}
      <p className="text-[11px] text-slate-500">The payment screens use the same calculation. Rates come from the Rate Master and the thresholds are checked against what this party was already paid in the year.</p>
    </div>
  );
}

function Quarterly() {
  const [fy, setFy] = useState(fyOf());
  const [qtr, setQtr] = useState('Q3');
  const { data, loading, error, reload } = useLoad(() => api.get(`/finance-reports/tds-quarterly/?fy=${fy}&quarter=${qtr}`), [fy, qtr]);
  return (
    <div className="space-y-3">
      <div className={`${card} p-3 flex flex-wrap items-end gap-2`}>
        <label className="text-xs font-semibold">Financial year<input className={`${inputCls} mt-1 !w-28`} value={fy} onChange={(e) => setFy(e.target.value)} /></label>
        <label className="text-xs font-semibold">Quarter<select className={`${inputCls} mt-1 !w-28`} value={qtr} onChange={(e) => setQtr(e.target.value)}>{['Q1', 'Q2', 'Q3', 'Q4'].map((x) => <option key={x}>{x}</option>)}</select></label>
        {data && <button className={btn} onClick={() => downloadCsv(`tds-26Q-${fy}-${qtr}.csv`, [['Section', 'Party', 'PAN', 'Amount paid', 'TDS', 'Deposited'], ...data.rows.map((r: any) => [r.section, r.party, r.pan, r.base, r.tds, r.deposited])])}><Download className="w-3.5 h-3.5" /> CSV</button>}
      </div>
      {loading ? <Loading /> : error ? <ErrorBox msg={error} retry={reload} /> : (
        <>
          <DataTable rows={data.rows.map((r: any, i: number) => ({ id: i, ...r }))} empty="No deductions in this quarter." footer={data.totals}
            cols={[{ key: 'section', label: 'Section' }, { key: 'party', label: 'Deductee' }, { key: 'pan', label: 'PAN' }, { key: 'base', label: 'Amount paid / credited', money: true }, { key: 'tds', label: 'TDS deducted', money: true }, { key: 'deposited', label: 'TDS deposited', money: true }]} />
          <p className="text-[11px] text-slate-500">{data.form16a}</p>
        </>
      )}
    </div>
  );
}
