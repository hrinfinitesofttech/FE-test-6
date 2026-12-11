'use client';

import React from 'react';
import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import { ErrorBox, Stat, api, card, fmtDate, inr, useLoad } from './FinKit';
import { UmaLoader } from '@/components/common/UmaLoader';

/** The Accounts dashboard figures that come straight from the ledger (one request). */
export default function FinanceStrip() {
  const { data: d, loading, error, reload } = useLoad(() => api.get('/finance-reports/dashboard/'), []);
  if (loading) return <UmaLoader variant="block" />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const aging = (o: any) => Object.entries(o || {}).map(([k, v]: any) => (
    <div key={k} className="flex items-center gap-2 text-[11px]"><span className="w-14 text-slate-500">{k} d</span><span className="flex-1 h-2 rounded bg-slate-100 overflow-hidden"><span className={`block h-full ${k === '90+' ? 'bg-rose-500' : 'bg-blue-500'}`} style={{ width: `${Math.min(100, (v / Math.max(1, ...Object.values(o).map(Number))) * 100)}%` }} /></span><span className="font-mono w-24 text-right">₹ {inr(v)}</span></div>));
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-3">
        <Stat label="Bank + cash" value={`₹ ${inr(d.bankAndCash)}`} /><Stat label="Receivable" value={`₹ ${inr(d.receivable)}`} sub={`${d.overdueCustomer} overdue`} tone={d.overdueCustomer ? 'warn' : 'default'} />
        <Stat label="Payable" value={`₹ ${inr(d.payable)}`} sub={d.msmeOverdue ? `${d.msmeOverdue} MSME overdue` : undefined} tone={d.msmeOverdue ? 'bad' : 'default'} />
        <Stat label={`GST to pay (${d.gstPeriod})`} value={`₹ ${inr(d.gstPayable)}`} tone={d.gstPayable > 0 ? 'warn' : 'good'} /><Stat label="TDS pending deposit" value={`₹ ${inr(d.tdsPending)}`} tone={d.tdsPending > 0 ? 'warn' : 'good'} />
        <Stat label="WIP value" value={`₹ ${inr(d.wipValue)}`} /><Stat label="Finished goods" value={`₹ ${inr(d.finishedGoodsValue)}`} />
        <Stat label="Pending approvals" value={d.pendingApprovals.count} sub={`₹ ${inr(d.pendingApprovals.amount)}`} tone={d.pendingApprovals.count ? 'warn' : 'good'} />
      </div>
      <div className="grid md:grid-cols-3 gap-3">
        <div className={`${card} p-4 space-y-1.5`}><h3 className="text-xs font-extrabold mb-1">Customer outstanding aging</h3>{aging(d.receivableAging)}<Link href="/accounting/aging" className="text-[11px] text-blue-700 underline">Open aging report</Link></div>
        <div className={`${card} p-4 space-y-1.5`}><h3 className="text-xs font-extrabold mb-1">Supplier outstanding aging</h3>{aging(d.payableAging)}</div>
        <div className={`${card} p-4 space-y-1.5 text-[11px]`}>
          <h3 className="text-xs font-extrabold mb-1">Due soon</h3>
          {d.emiDue.length === 0 && d.complianceDue === 0 && <p className="text-slate-500">No EMI or compliance due in the next 30 days.</p>}
          {d.emiDue.map((e: any, i: number) => <p key={i}>EMI {e.loan}: ₹ {inr(e.amount)} on {fmtDate(e.dueDate)}</p>)}
          {d.complianceDue > 0 && <p className="text-amber-800 flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> {d.complianceDue} compliance item(s) due or overdue - <Link href="/accounting/compliance" className="underline">open</Link></p>}
          {d.partners.length > 0 && <p className="pt-1 border-t border-slate-100">Partner capital: {d.partners.map((p: any) => `${p.name} ₹${inr(p.capital)}`).join(' · ')}</p>}
        </div>
      </div>
    </div>
  );
}
