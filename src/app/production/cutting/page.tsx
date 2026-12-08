'use client';

import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { Header, Table } from '../../../components/nesting/jobwork/shared';
import { btnGhost, btnPrimary, ProgressBar } from '../../../components/nesting/common';
import { Chip, dmy, useLoad } from '../../../components/nesting/cutting/lib';
import JobForm from '../../../components/nesting/cutting/JobForm';
import { ReceiveModal } from '../../../components/nesting/cutting/actions';

/** Production's view: ask Nesting to cut, watch the daily progress, collect the parts. */
export default function ProductionCuttingPage() {
  const jobs = useLoad<any[]>('jobs/?job_type=internal');
  const sent = useLoad<any[]>('dispatches/?kind=handover');
  const [adding, setAdding] = useState(false);
  const [receiving, setReceiving] = useState<any>(null);
  const reload = () => { jobs.load(); sent.load(); };
  const waiting = sent.data && sent.data.filter((d) => d.status === 'sent');
  return (
    <div className="p-6 space-y-4">
      <Header title="Cutting Requests & Progress" problem={jobs.problem || sent.problem} hint="Request cutting for a project, see what is cut each day and confirm the parts you collect."
        action={<div className="flex gap-2"><button className={btnGhost} onClick={reload}>Refresh</button><button className={btnPrimary} onClick={() => setAdding(true)}><Plus className="w-3.5 h-3.5" /> New cutting request</button></div>} />

      <h2 className="text-sm font-black">Parts waiting for you to collect</h2>
      <Table head={['Hand-over', 'Project', 'Parts', 'Date', '']} rows={waiting} empty="Nothing waiting">
        {waiting?.map((d) => (
          <tr key={d.id}><td className="font-bold">{d.number}<div className="font-normal text-slate-500">{d.jobNumber}</div></td><td>{d.party}</td>
            <td>{d.lines.map((l: any) => `${l.partName}: ${l.qty}`).join(', ')}</td><td>{dmy(d.date)}<div className="text-slate-500">{d.issuedBy}</div></td>
            <td><button className={btnPrimary} onClick={() => setReceiving(d)}>Confirm receipt</button></td></tr>
        ))}
      </Table>

      <h2 className="text-sm font-black">Cutting progress of our projects</h2>
      <Table head={['Request', 'Project', 'Part', 'Required', 'Cut', 'Pending', 'Received', 'Due', 'Status']} rows={jobs.data} empty="No cutting request yet">
        {jobs.data?.flatMap((j) => j.parts.map((p: any, i: number) => (
          <tr key={`${j.id}-${p.id}`}>
            <td className="font-bold">{i === 0 ? j.number : ''}</td><td>{i === 0 ? j.party : ''}</td>
            <td>{p.partName} · {p.thicknessMm} mm<div className="text-slate-500">{p.drawingNumber}</div></td><td>{p.requiredQty}</td>
            <td className="min-w-24 font-bold text-emerald-700">{p.goodQty}<ProgressBar value={(p.goodQty * 100) / p.requiredQty} /></td>
            <td className="font-bold">{p.pendingQty}</td><td>{p.receivedQty}</td><td>{dmy(j.expectedDate)}</td><td><Chip value={j.status} /></td>
          </tr>
        )))}
      </Table>
      {adding && <JobForm type="internal" onClose={() => setAdding(false)} onSaved={reload} />}
      {receiving && <ReceiveModal dispatch={receiving} onClose={() => setReceiving(null)} onSaved={reload} />}
    </div>
  );
}
