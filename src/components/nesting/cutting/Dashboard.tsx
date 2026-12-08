'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { downloadCsv, Header, Table } from '../jobwork/shared';
import { btnGhost, cardCls, inputCls, ProgressBar } from '../common';
import { dmy, kg, money, today, useLoad } from './lib';

export function Dashboard() {
  const { data: s, problem } = useLoad<any>('summary/');
  const tiles: [string, React.ReactNode, string][] = s ? [
    ['Internal jobs', s.internalJobs, 'internal'], ['External jobs', s.externalJobs, 'external'], ['Pending approvals', s.pendingApprovals, 'approvals'],
    ['Approved, not started', s.approvedJobs, 'orders'], ['Cutting in progress', s.cuttingJobs, 'daily'], ["Today's cutting (pcs)", s.todayQty, 'daily'],
    ['Pending cutting (pcs)', s.pendingQty, 'orders'], ['Completed jobs', s.completedJobs, 'orders'], ['Pending Production handover (pcs)', s.pendingHandover, 'handover'],
    ['Sheet stock', `${s.sheetStock.pieces} · ${kg(s.sheetStock.weightKg)}`, 'store'], ['Remaining sheet stock', `${s.remnantStock.pieces} · ${kg(s.remnantStock.weightKg)}`, 'store'],
    ['Customer material', `${s.customerStock.pieces} · ${kg(s.customerStock.weightKg)}`, 'store'], ['Material consumed this month', kg(s.consumedKg), 'material'], ['Scrap this month', kg(s.scrapKg), 'scrap'],
  ] : [];
  return (
    <>
      <Header title="Nesting & Cutting Dashboard" hint="Internal project cutting and external job work" problem={problem} />
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {tiles.map(([label, value, to]) => (
          <Link key={label} href={`/nesting/cutting/${to}`} className={`${cardCls} p-4 hover:shadow-md transition`}>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</div>
            <div className="text-lg font-black mt-1">{value}</div>
          </Link>
        ))}
      </div>
      {s && <Progress title="Project-wise cutting progress" rows={s.projects} />}
    </>
  );
}

function Progress({ title, rows }: { title: string; rows: any[] }) {
  return (
    <>
      <h2 className="text-sm font-black">{title}</h2>
      <Table head={['Project', 'Jobs', 'Cut / required', 'With Production', 'Material issued', 'Scrap']} rows={rows} empty="No project cutting yet">
        {rows.map((p) => (
          <tr key={p.name}><td className="font-bold">{p.name}</td><td>{p.jobs}</td>
            <td className="min-w-40">{p.goodQty} / {p.requiredQty}<ProgressBar value={p.requiredQty ? (p.goodQty * 100) / p.requiredQty : 0} /></td>
            <td>{p.receivedQty}</td><td>{kg(p.issuedKg)}</td><td>{kg(p.scrapKg)}</td></tr>
        ))}
      </Table>
    </>
  );
}

export function Reports() {
  const [from, setFrom] = useState(() => `${today().slice(0, 7)}-01`);
  const [to, setTo] = useState(today());
  const { data: s, problem } = useLoad<any>(`summary/?from_date=${from}&to_date=${to}`);
  const csv = (name: string, head: string[], rows: any[][]) => <button className={btnGhost} onClick={() => downloadCsv(`${name}-${from}-to-${to}.csv`, [head, ...rows])}>Export CSV</button>;
  return (
    <>
      <Header title="Cutting Reports" hint="Dates apply to daily cutting and material consumption." problem={problem}
        action={<div className="flex gap-2 items-center"><input aria-label="From date" type="date" className={inputCls} value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} /><span className="text-xs">to</span><input aria-label="To date" type="date" className={inputCls} value={to} onChange={(e) => e.target.value && setTo(e.target.value)} /></div>} />
      {s && (
        <>
          <Progress title="Project-wise cutting progress" rows={s.projects} />
          <h2 className="text-sm font-black">Customer-wise job work</h2>
          <Table head={['Customer', 'Jobs', 'Cut / required', 'Delivered', 'Material issued', 'Billed', 'Paid', 'Outstanding']} rows={s.customers} empty="No external job yet">
            {s.customers.map((c: any) => <tr key={c.name}><td className="font-bold">{c.name}</td><td>{c.jobs}</td><td>{c.goodQty} / {c.requiredQty}</td><td>{c.receivedQty}</td><td>{kg(c.issuedKg)}</td><td>{money(c.billed)}</td><td>{money(c.paid)}</td><td className="font-bold">{money(c.billed - c.paid)}</td></tr>)}
          </Table>
          <div className="flex items-center justify-between"><h2 className="text-sm font-black">Material consumption and scrap</h2>
            {csv('material', ['Material', 'Thickness', 'Issued kg', 'Returned kg', 'Scrap kg', 'Loss kg', 'Consumed kg'], s.material.map((m: any) => [m.materialType, m.thicknessMm, m.issuedKg, m.returnedKg, m.scrapKg, m.lossKg, m.consumedKg]))}</div>
          <Table head={['Material', 'Thickness', 'Issued', 'Returned', 'Scrap', 'Loss', 'Net consumption']} rows={s.material} empty="No material issued in these dates">
            {s.material.map((m: any) => <tr key={`${m.materialType}-${m.thicknessMm}`}><td className="font-bold">{m.materialType}</td><td>{m.thicknessMm} mm</td><td>{kg(m.issuedKg)}</td><td>{kg(m.returnedKg)}</td><td>{kg(m.scrapKg)}</td><td>{kg(m.lossKg)}</td><td className="font-bold">{kg(m.consumedKg)}</td></tr>)}
          </Table>
          <div className="flex items-center justify-between"><h2 className="text-sm font-black">Daily cutting</h2>
            {csv('daily-cutting', ['Date', 'Job', 'Project / customer', 'Part', 'Drawing', 'Thickness', 'Good', 'Rejected', 'Machine', 'Operator', 'Material used', 'Remarks'], s.daily.map((d: any) => [d.date, d.jobNumber, d.party, d.partName, d.drawingNumber, d.thicknessMm, d.goodQty, d.rejectedQty, d.machine, d.operator, d.materialUsed, d.remarks]))}</div>
          <Table head={['Date', 'Job', 'Project / customer', 'Part', 'Good', 'Rejected', 'Machine / operator']} rows={s.daily} empty="No cutting in these dates">
            {s.daily.map((d: any, i: number) => <tr key={i}><td>{dmy(d.date)}</td><td>{d.jobNumber}</td><td>{d.party}</td><td>{d.partName} · {d.thicknessMm} mm</td><td className="font-bold">{d.goodQty}</td><td>{d.rejectedQty}</td><td>{d.machine} {d.operator && `· ${d.operator}`}</td></tr>)}
          </Table>
        </>
      )}
    </>
  );
}
