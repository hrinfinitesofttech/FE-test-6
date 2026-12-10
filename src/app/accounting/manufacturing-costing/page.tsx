'use client';

import React, { useState } from 'react';
import { Calculator, CheckCircle2, RotateCcw } from 'lucide-react';
import { request } from '../../../lib/apiClient';
import { toast } from '../../../context/ToastContext';
import {
  CrudTable, DataTable, ErrorBox, Field, Loading, PageHeader, Stat, Tabs, act, api, asList, btn, btnPrimary, card, fmtDate, inputCls, inr, today, useLoad,
} from '../../../components/accounting/FinKit';
import { NumInput } from '@/components/ui/NumInput';

const KINDS = [
  { value: 'material', label: 'Raw material' }, { value: 'labour', label: 'Direct labour' }, { value: 'job_work', label: 'Job work' }, { value: 'overhead', label: 'Electricity & machinery' },
  { value: 'consumables', label: 'Consumables' }, { value: 'packing_transport', label: 'Packing & transport' }, { value: 'rework', label: 'Rework' }, { value: 'other', label: 'Other' },
];
const kindLabel = (k: string) => KINDS.find((x) => x.value === k)?.label || k;

export default function ManufacturingCostingPage() {
  const [tab, setTab] = useState('jobs');
  const [job, setJob] = useState('');
  return (
    <div className="p-4 md:p-6 space-y-4 text-[color:var(--crm-text-primary)]">
      <PageHeader title="Manufacturing Costing" subtitle="Cost of every job: material issued, labour, job work and overheads go to Work in Progress, then to Finished Goods, and to Cost of Goods Sold when the goods are invoiced." />
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'jobs', label: 'Jobs & Profitability' }, { key: 'entries', label: 'Cost Entries' }, { key: 'analysis', label: 'Job Analysis' }, { key: 'calc', label: 'Job Costing Calculator' }, { key: 'wip', label: 'WIP & Finished Goods' }]} />
      {tab === 'jobs' && <Jobs onOpen={(j) => { setJob(j); setTab('analysis'); }} />}
      {tab === 'entries' && <Entries />}
      {tab === 'analysis' && <Analysis job={job} setJob={setJob} />}
      {tab === 'calc' && <JobCalc />}
      {tab === 'wip' && <Wip />}
    </div>
  );
}

function useJobNumbers() {
  const { data } = useLoad(async () => { try { return asList(await request<any>('/projects/')).map((p: any) => p.jobNumber).filter(Boolean); } catch { return []; } }, []);
  return (data || []) as string[];
}

function Jobs({ onOpen }: { onOpen: (j: string) => void }) {
  const { data, loading, error, reload } = useLoad(() => api.get('/job-cost-entries/jobs/'), []);
  if (loading) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const rows = data as any[];
  const tone = (m: number) => (m >= 20 ? 'text-emerald-700' : m >= 0 ? 'text-amber-700' : 'text-rose-700');
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Jobs" value={rows.length} /><Stat label="Sales (excl. GST)" value={`₹ ${inr(rows.reduce((a, r) => a + r.sales, 0))}`} /><Stat label="Actual cost" value={`₹ ${inr(rows.reduce((a, r) => a + r.actualCost, 0))}`} />
        <Stat label="Job profit" value={`₹ ${inr(rows.reduce((a, r) => a + r.profit, 0))}`} tone="good" />
      </div>
      <DataTable rows={rows.map((r) => ({ id: r.job, ...r }))} empty="No jobs yet. Material issued to a job from the Store, and the cost entries you add here, create it." onRow={(r) => onOpen(r.job)}
        cols={[{ key: 'job', label: 'Job' }, { key: 'status', label: 'Stage', render: (r) => <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100">{r.status === 'WIP' ? 'In production (WIP)' : r.status === 'Completed' ? 'Finished goods' : 'Sold'}</span> },
          { key: 'sales', label: 'Sales', money: true }, { key: 'estimatedCost', label: 'Estimated cost', money: true }, { key: 'actualCost', label: 'Actual cost', money: true }, { key: 'costVariance', label: 'Variance', money: true },
          { key: 'profit', label: 'Profit / loss', money: true }, { key: 'marginPercent', label: 'Margin %', render: (r) => <b className={tone(r.marginPercent)}>{r.sales ? `${r.marginPercent}%` : '—'}</b>, right: true },
          { key: 'act', label: '', render: (r) => (
            <span className="inline-flex gap-1" onClick={(e) => e.stopPropagation()}>
              {r.status === 'WIP' && r.actualCost > 0 && <button className={btnPrimary} onClick={async () => { if (await act(() => api.post('/job-cost-entries/complete/', { job_number: r.job }), (x: any) => `${r.job}: ₹ ${inr(x.finishedGoodsValue)} moved to Finished Goods`)) reload(); }}><CheckCircle2 className="w-3 h-3" /> Production complete</button>}
              {r.status === 'Completed' && <button className={btn} onClick={async () => { if (await act(() => api.post('/job-cost-entries/reopen/', { job_number: r.job }), 'Moved back to WIP')) reload(); }}><RotateCcw className="w-3 h-3" /> Reopen</button>}
            </span>) }]} />
    </div>
  );
}

function Entries() {
  const jobs = useJobNumbers();
  const fields: Field[] = [
    { key: 'entryDate', label: 'Date', type: 'date', required: true }, { key: 'jobNumber', label: 'Job number', required: true, hint: jobs.length ? `Known jobs: ${jobs.slice(0, 6).join(', ')}` : 'e.g. JOB-2026-0051' },
    { key: 'kind', label: 'Cost head', type: 'select', options: KINDS, required: true }, { key: 'description', label: 'Description', span: 2 },
    { key: 'quantity', label: 'Quantity / hours', type: 'number', hint: 'Optional: amount = quantity × rate' }, { key: 'rate', label: 'Rate (₹)', type: 'number' },
    { key: 'amount', label: 'Amount (₹)', type: 'number', hint: 'Leave empty to use quantity × rate' }, { key: 'isEstimate', label: 'Estimate', type: 'checkbox', hint: 'Estimated cost only - not posted to the books' },
  ];
  return (
    <CrudTable path="/job-cost-entries" title="Job cost entry" addLabel="Add" fields={fields} defaults={{ entryDate: today(), kind: 'material', isEstimate: false }}
      beforeSave={(v) => ({ ...v, amount: Number(v.amount) || Number(v.quantity || 0) * Number(v.rate || 0), quantity: Number(v.quantity || 0), rate: Number(v.rate || 0) })}
      footer={(rows) => ({ amount: rows.filter((r) => !r.isEstimate).reduce((a, r) => a + Number(r.amount), 0) })}
      cols={[{ key: 'entryNo', label: 'No.' }, { key: 'entryDate', label: 'Date', render: (r) => fmtDate(r.entryDate) }, { key: 'jobNumber', label: 'Job' }, { key: 'kind', label: 'Head', render: (r) => kindLabel(r.kind) },
        { key: 'description', label: 'Description' }, { key: 'amount', label: 'Amount', money: true }, { key: 'isEstimate', label: 'Type', render: (r) => (r.isEstimate ? 'Estimate' : 'Actual') }, { key: 'sourceType', label: 'Source', render: (r) => r.sourceType || 'Manual' }]} />
  );
}

function Analysis({ job, setJob }: { job: string; setJob: (j: string) => void }) {
  const jobs = useJobNumbers();
  const [input, setInput] = useState(job);
  const { data, loading, error, reload } = useLoad(async () => (job ? api.get(`/job-cost-entries/job/${encodeURIComponent(job)}/`) : null), [job]);
  return (
    <div className="space-y-3">
      <div className={`${card} p-3 flex flex-wrap items-end gap-2`}>
        <label className="text-xs font-semibold">Job number<input list="jobs" className={`${inputCls} mt-1 !w-56`} value={input} onChange={(e) => setInput(e.target.value)} /></label>
        <datalist id="jobs">{jobs.map((j) => <option key={j} value={j} />)}</datalist>
        <button className={btnPrimary} onClick={() => setJob(input.trim())}>Analyse</button>
      </div>
      {!job ? <div className={`${card} p-8 text-center text-xs text-slate-500`}>Choose a job to see estimated vs actual cost and the profit.</div> : loading ? <Loading /> : error ? <ErrorBox msg={error} retry={reload} /> : data && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3"><Stat label="Sales (excl. GST)" value={`₹ ${inr(data.sales)}`} /><Stat label="Actual cost" value={`₹ ${inr(data.actualCost)}`} /><Stat label="Estimated cost" value={`₹ ${inr(data.estimatedCost)}`} />
            <Stat label="Job profit / loss" value={`₹ ${inr(data.profit)}`} tone={data.profit >= 0 ? 'good' : 'bad'} /><Stat label="Margin" value={data.sales ? `${data.marginPercent}%` : '—'} tone={data.marginPercent >= 0 ? 'good' : 'bad'} sub={`Stage: ${data.status}`} /></div>
          <DataTable rows={data.heads.map((h: any) => ({ id: h.kind, ...h }))} empty="No cost recorded." footer={{ estimated: data.estimatedCost, actual: data.actualCost, variance: data.costVariance }}
            cols={[{ key: 'label', label: 'Cost head' }, { key: 'estimated', label: 'Estimated', money: true }, { key: 'actual', label: 'Actual', money: true }, { key: 'variance', label: 'Variance (actual − estimate)', money: true }]} />
          <DataTable rows={data.entries} empty="No entries." cols={[{ key: 'entryNo', label: 'No.' }, { key: 'entryDate', label: 'Date', render: (r) => fmtDate(r.entryDate) }, { key: 'kind', label: 'Head', render: (r) => kindLabel(r.kind) }, { key: 'description', label: 'Description' },
            { key: 'amount', label: 'Amount', money: true }, { key: 'isEstimate', label: 'Type', render: (r) => (r.isEstimate ? 'Estimate' : 'Actual') }]} />
        </>
      )}
    </div>
  );
}

function JobCalc() {
  const [v, setV] = useState({ sales: '1000000', material: '400000', labour: '120000', jobWork: '60000', overhead: '50000', consumables: '40000', packing: '30000' });
  const n = (k: keyof typeof v) => Number(v[k]) || 0;
  const cost = n('material') + n('labour') + n('jobWork') + n('overhead') + n('consumables') + n('packing');
  const profit = n('sales') - cost;
  const L: [keyof typeof v, string][] = [['sales', 'Sales value (excl. GST)'], ['material', 'Raw material'], ['labour', 'Direct labour'], ['jobWork', 'Job work'], ['overhead', 'Electricity & machinery'], ['consumables', 'Consumables'], ['packing', 'Packing & transport']];
  return (
    <div className={`${card} p-4 space-y-3 max-w-3xl`}>
      <h2 className="text-sm font-extrabold flex items-center gap-2"><Calculator className="w-4 h-4" /> Job costing calculator</h2>
      <p className="text-[11px] text-slate-500">Change the amounts to check the profit of an order before you quote. This is only a calculator - nothing is saved.</p>
      <div className="grid sm:grid-cols-2 gap-3">{L.map(([k, label]) => <label key={k} className="text-xs font-semibold">{label} (₹)<NumInput type="number" className={`${inputCls} mt-1`} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></label>)}</div>
      <div className="grid grid-cols-3 gap-3"><Stat label="Total job cost" value={`₹ ${inr(cost)}`} /><Stat label="Profit / loss" value={`₹ ${inr(profit)}`} tone={profit >= 0 ? 'good' : 'bad'} /><Stat label="Margin" value={n('sales') ? `${((profit / n('sales')) * 100).toFixed(2)}%` : '—'} tone={profit >= 0 ? 'good' : 'bad'} /></div>
    </div>
  );
}

function Wip() {
  const { data, loading, error, reload } = useLoad(() => api.get('/finance-reports/wip/'), []);
  if (loading) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-3"><Stat label="Work in progress" value={`₹ ${inr(data.totals.wip)}`} /><Stat label="Finished goods (unsold)" value={`₹ ${inr(data.totals.finishedGoods)}`} /><Stat label="Cost of goods sold" value={`₹ ${inr(data.totals.cogs)}`} /></div>
      <DataTable rows={data.rows.map((r: any) => ({ id: r.job, ...r }))} empty="Nothing in production." footer={data.totals}
        cols={[{ key: 'job', label: 'Job' }, { key: 'status', label: 'Stage' }, { key: 'wip', label: 'WIP', money: true }, { key: 'finishedGoods', label: 'Finished goods', money: true }, { key: 'cogs', label: 'COGS', money: true }]} />
      <p className="text-[11px] text-slate-500">Material issue → WIP · Production complete → Finished Goods · Invoice → Cost of Goods Sold. Recoverable GST is never part of the cost.</p>
    </div>
  );
}
