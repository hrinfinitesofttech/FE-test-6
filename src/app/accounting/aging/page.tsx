'use client';

import { DateInput } from '@/components/ui/DateInput';
import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { DataTable, ErrorBox, Loading, PageHeader, Stat, Tabs, api, btn, card, downloadCsv, fmtDate, inputCls, inr, today, useLoad } from '../../../components/accounting/FinKit';

/** Customer and supplier outstanding by age (0-30, 31-60, 61-90, 90+ days past the due date) with MSME due dates for suppliers. */
export default function AgingPage() {
  const [kind, setKind] = useState<'customer' | 'supplier'>('customer');
  const [asOn, setAsOn] = useState(today());
  const { data, loading, error, reload } = useLoad(() => api.get(`/finance-reports/aging/?type=${kind}&as_on=${asOn}`), [kind, asOn]);
  const supplier = kind === 'supplier';
  return (
    <div className="p-4 md:p-6 space-y-4 text-[color:var(--crm-text-primary)]">
      <PageHeader title="Outstanding Aging" subtitle="Who owes us and whom we owe, by how long it is overdue. Bills not yet due are shown as “Not due”.">
        <DateInput className={`${inputCls} !w-auto`} value={asOn} onChange={(e) => e.target.value && setAsOn(e.target.value)} aria-label="As on" />
        {data && <button className={btn} onClick={() => downloadCsv(`${kind}-aging-${asOn}.csv`, [['Invoice', 'Party', 'Invoice date', 'Due date', 'Amount', 'Outstanding', 'Days overdue', 'Bucket'], ...data.rows.map((r: any) => [r.invoiceNo, r.party, r.invoiceDate, r.dueDate, r.amount, r.outstanding, r.daysOverdue, r.bucket])])}><Download className="w-3.5 h-3.5" /> CSV</button>}
      </PageHeader>
      <Tabs value={kind} onChange={(k) => setKind(k as any)} tabs={[{ key: 'customer', label: 'Receivable (customers)' }, { key: 'supplier', label: 'Payable (suppliers)' }]} />
      {loading ? <Loading /> : error ? <ErrorBox msg={error} retry={reload} /> : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3"><Stat label="Total outstanding" value={`₹ ${inr(data.total)}`} />
            {Object.entries(data.buckets).map(([b, v]: any) => <Stat key={b} label={`${b} days overdue`} value={`₹ ${inr(v)}`} tone={b === '90+' && v > 0 ? 'bad' : b === '61-90' && v > 0 ? 'warn' : 'default'} />)}</div>
          <DataTable rows={data.rows.map((r: any) => ({ id: r.invoiceNo, ...r }))} empty="Nothing outstanding." footer={{ amount: data.rows.reduce((a: number, r: any) => a + r.amount, 0), outstanding: data.total }}
            cols={[{ key: 'invoiceNo', label: 'Invoice' }, { key: 'party', label: supplier ? 'Supplier' : 'Customer' }, { key: 'invoiceDate', label: 'Date', render: (r: any) => fmtDate(r.invoiceDate) }, { key: 'dueDate', label: 'Due', render: (r: any) => fmtDate(r.dueDate) },
              { key: 'amount', label: 'Invoice amount', money: true }, { key: 'outstanding', label: 'Outstanding', money: true }, { key: 'daysOverdue', label: 'Days overdue', right: true },
              { key: 'bucket', label: 'Age', render: (r: any) => <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${r.bucket === '90+' ? 'bg-rose-50 text-rose-700' : r.bucket === 'Not due' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>{r.bucket}</span> },
              ...(supplier ? [{ key: 'msme', label: 'MSME', render: (r: any) => (r.msme ? <span className={r.msmeOverdue ? 'text-rose-700 font-bold' : ''}>Yes · pay by {fmtDate(r.msmeDueDate)}{r.msmeOverdue ? ' (overdue)' : ''}</span> : '—') }] : [])]} />
          {supplier && data.rows.some((r: any) => r.msmeOverdue) && <div className={`${card} p-3 text-xs text-rose-700`}>MSME vendor bills past the payment limit are listed above - confirm the Section 43B(h) position with your CA.</div>}
        </>
      )}
    </div>
  );
}
