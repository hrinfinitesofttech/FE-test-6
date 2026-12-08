'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Header, Table } from '../jobwork/shared';
import { btnGhost, btnPrimary, cardCls, inputCls, ProgressBar } from '../common';
import { act, Chip, dmy, downloadStored, kg, money, readFile, useLoad, when } from './lib';
import { toast } from '../../../context/ToastContext';
import JobForm from './JobForm';
import { CustomerMaterialModal, DispatchModal, EntryModal, IssueModal, PlanModal, ReceiveModal, RequestMaterialModal, ReturnModal, StartModal } from './actions';
import { printChallan } from './print';

const ACTIONS_NEEDING_REASON: Record<string, string> = { reject: 'Why is it rejected?', revision: 'What has to be revised?' };

export default function JobDetail({ id }: { id: string }) {
  const { data: job, problem, load } = useLoad<any>(`jobs/${id}/`);
  const [open, setOpen] = useState<any>(null);
  const [remarks, setRemarks] = useState('');

  if (!job) return <p className="p-6 text-sm text-slate-500">{problem || 'Loading…'}</p>;

  const internal = job.jobType === 'internal';
  const live = ['approved', 'cutting', 'hold', 'cut'].includes(job.status);
  const over = ['closed', 'cancelled'].includes(job.status);
  const run = (action: string, done: string) => {
    if (ACTIONS_NEEDING_REASON[action] && !remarks.trim()) return toast.error(ACTIONS_NEEDING_REASON[action]);
    return act(`jobs/${job.id}/${action}/`, { remarks }, done, () => { setRemarks(''); load(); });
  };
  const upload = async (file?: File) => {
    if (!file) return;
    try { act(`jobs/${job.id}/file/`, await readFile(file), 'File attached', load); } catch (e: any) { toast.error(e.message); }
  };
  const modal = open && { job, onClose: () => setOpen(null), onSaved: load };
  const facts: [string, React.ReactNode][] = [
    ['Job order', job.orderNumber || 'Given on approval'],
    ...(internal
      ? [['Project', job.party], ['Production job order', job.jobOrderNo || '-']] as [string, React.ReactNode][]
      : [['Customer', `${job.party}${job.contact ? ` · ${job.contact}` : ''}`], ['Material', job.materialOwnership === 'customer' ? 'Customer-supplied' : 'Company-owned'],
         ['Rate', job.rateUnit === 'job' ? money(job.lumpsum) + ' for the job' : `per ${job.rateUnit === 'kg' ? 'kg' : 'piece'}`]] as [string, React.ReactNode][]),
    [internal ? 'Expected by' : 'Delivery date', dmy(job.expectedDate)],
    ['Machine / operator', [job.machine, job.operator].filter(Boolean).join(' · ') || '-'],
    ['Layout', job.layoutReference ? `${job.layoutReference} · ${job.plannedSheets} sheets · ${job.utilisationPercent}%` : 'Not planned'],
    ['Material', `issued ${kg(job.issuedKg)} · returned ${kg(job.returnedKg)} · scrap ${kg(job.scrapKg)}`],
  ];

  return (
    <div className="p-6 space-y-4">
      <Header title={`${job.number} — ${job.party}`} hint={internal ? 'Internal project cutting' : 'External job work'} problem={problem}
        action={<div className="flex items-center gap-2 text-xs"><Chip value={job.status} />
          <Link className={btnGhost} href={`/nesting/cutting/${internal ? 'internal' : 'external'}`}>Back</Link>
          {!over && <button className={btnGhost} onClick={() => setOpen({ type: 'edit' })}>Edit</button>}</div>} />

      <div className={`${cardCls} p-4 space-y-3`}>
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {facts.map(([k, v], i) => <div key={i}><dt className="text-slate-500">{k}</dt><dd className="font-bold text-slate-800">{v}</dd></div>)}
        </dl>
        {job.remarks && <p className="text-xs text-slate-600">{job.remarks}</p>}
        <div><div className="flex justify-between text-xs mb-1"><span className="font-bold">Cutting progress</span><span>{job.goodQty} / {job.requiredQty} pcs · {job.pendingQty} pending</span></div><ProgressBar value={job.progress} tone={job.progress === 100 ? 'green' : 'brand'} /></div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          {['draft', 'revision', 'rejected'].includes(job.status) && <button className={btnPrimary} onClick={() => run('submit', 'Sent for approval')}>Send for admin approval</button>}
          {job.status === 'pending' && !job.canApprove && <span className="text-xs font-semibold text-amber-700">Waiting for the admin. Material cannot be issued and cutting cannot start until approval.</span>}
          {job.status === 'pending' && job.canApprove && (
            <>
              <input className={`${inputCls} !w-64`} placeholder="Approval remarks" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
              <button className={btnPrimary} onClick={() => run('approve', 'Approved')}>Approve</button>
              <button className={btnGhost} onClick={() => run('revision', 'Sent back for revision')}>Request revision</button>
              <button className={`${btnGhost} !text-rose-600`} onClick={() => run('reject', 'Rejected')}>Reject</button>
            </>
          )}
          {!over && <button className={btnGhost} onClick={() => setOpen({ type: 'plan' })}>Nesting plan</button>}
          {live && !internal && job.materialOwnership === 'customer' && <button className={btnGhost} onClick={() => setOpen({ type: 'materialIn' })}>Receive customer material</button>}
          {['approved', 'cutting', 'hold'].includes(job.status) && <button className={btnGhost} onClick={() => setOpen({ type: 'issue' })}>Issue sheets</button>}
          {['approved', 'cutting', 'hold'].includes(job.status) && <button className={btnGhost} onClick={() => setOpen({ type: 'ask' })}>Sheet not available? Ask store</button>}
          {['approved', 'hold'].includes(job.status) && <button className={btnPrimary} onClick={() => setOpen({ type: 'start' })}>Start cutting</button>}
          {job.status === 'cutting' && <button className={btnPrimary} onClick={() => setOpen({ type: 'entry' })}>Add daily cutting</button>}
          {job.status === 'cutting' && <button className={btnGhost} onClick={() => run('hold', 'Put on hold — machine is free')}>Hold (free machine)</button>}
          {live && (job.readyQty > 0 || job.customerSheets.some((s: any) => s.quantity > 0)) && <button className={btnGhost} onClick={() => setOpen({ type: 'dispatch' })}>{internal ? 'Hand over to Production' : 'Deliver to customer'}</button>}
          {!internal && job.dispatches.some((d: any) => !d.invoice && d.lines.length) && <button className={btnGhost} onClick={() => run('bill', 'Sent to Accounts')}>Send to Accounts for billing</button>}
          {live && <button className={btnGhost} onClick={() => run('close', 'Job closed')}>Close job</button>}
          {!over && !job.entries.length && <button className={`${btnGhost} !text-rose-600`} onClick={() => window.confirm(`Cancel ${job.number}?`) && run('cancel', 'Job cancelled')}>Cancel job</button>}
          {live && <input className={`${inputCls} !w-64`} placeholder="Remarks (needed to close short)" value={remarks} onChange={(e) => setRemarks(e.target.value)} />}
        </div>
      </div>

      <Table head={['Part', 'Drawing', 'Material', 'Size (mm)', 'Required', 'Cut', 'Rejected', 'Pending', internal ? 'With Production' : 'Delivered', 'Ready']} rows={job.parts} empty="No parts">
        {job.parts.map((p: any) => (
          <tr key={p.id}><td className="font-bold">{p.partName}</td><td>{p.drawingNumber || '-'}</td><td>{p.materialType} {p.grade} {p.thicknessMm} mm</td>
            <td>{p.lengthMm ? `${p.lengthMm} x ${p.widthMm}` : '-'}</td><td>{p.requiredQty}</td><td className="font-bold text-emerald-700">{p.goodQty}</td>
            <td>{p.rejectedQty}</td><td className="font-bold">{p.pendingQty}</td><td>{p.receivedQty}{p.inTransitQty > 0 && ` (+${p.inTransitQty} waiting)`}</td><td>{p.readyQty}</td></tr>
        ))}
      </Table>

      <h2 className="text-sm font-black">Material issue & return</h2>
      <Table head={['Issue', 'Sheet', 'Issued', 'Returned', 'Scrap', 'Loss', 'Used in parts', 'Net consumption', '']} rows={job.issues} empty="No sheet issued yet">
        {job.issues.map((i: any) => (
          <tr key={i.id}><td className="font-bold">{i.number}<div className="font-normal text-slate-500">{dmy(i.date)} · {i.issuedBy}</div></td>
            <td>{i.sheetNo}<div className="text-slate-500">{i.materialType} {i.thicknessMm} mm</div></td><td>{i.quantity} pcs · {kg(i.weightKg)}</td>
            <td>{kg(i.returnedKg)}</td><td>{kg(i.scrapKg)}</td><td>{kg(i.lossKg)}</td><td>{i.settled ? kg(i.cuttingKg) : '-'}</td><td className="font-bold">{i.settled ? kg(i.netConsumptionKg) : '-'}</td>
            <td>{i.settled ? <span className="text-emerald-700 font-bold">Reconciled</span> : <button className={btnGhost} onClick={() => setOpen({ type: 'return', issue: i })}>Return / scrap</button>}</td></tr>
        ))}
      </Table>

      {job.customerSheets.length > 0 && (
        <>
          <h2 className="text-sm font-black">Customer’s material in our store</h2>
          <Table head={['Sheet', 'Material', 'Size', 'Pieces', 'Weight']} rows={job.customerSheets} empty="">
            {job.customerSheets.map((s: any) => <tr key={s.id}><td className="font-bold">{s.sheetNo}</td><td>{s.materialType} {s.thicknessMm} mm</td><td>{s.lengthMm} x {s.widthMm}</td><td>{s.quantity}</td><td>{kg(s.totalWeightKg)}</td></tr>)}
          </Table>
        </>
      )}

      <h2 className="text-sm font-black">Daily cutting</h2>
      <Table head={['Date', 'Part', 'Good', 'Rejected', 'Machine / operator', 'Material used', 'Remarks', 'By']} rows={job.entries} empty="No cutting entry yet">
        {job.entries.map((e: any) => <tr key={e.id}><td>{dmy(e.date)}</td><td>{e.partName}</td><td className="font-bold">{e.goodQty}</td><td>{e.rejectedQty}</td><td>{e.machine} {e.operator && `· ${e.operator}`}</td><td>{e.materialUsed || '-'}</td><td>{e.remarks || '-'}</td><td>{e.by}</td></tr>)}
      </Table>

      <h2 className="text-sm font-black">{internal ? 'Production hand-over' : 'Customer delivery & billing'}</h2>
      <Table head={['Number', 'Date', 'Parts', 'Issued by', internal ? 'Received by' : 'Invoice', '']} rows={job.dispatches} empty="Nothing sent yet">
        {job.dispatches.map((d: any) => (
          <tr key={d.id}><td className="font-bold">{d.number}</td><td>{dmy(d.date)}</td>
            <td>{d.lines.map((l: any) => `${l.partName}: ${l.qty}${l.received !== undefined && l.received !== l.qty ? ` (received ${l.received})` : ''}`).join(', ') || '-'}
              {d.materialReturned.length > 0 && <div className="text-slate-500">Material back: {d.materialReturned.map((m: any) => `${m.sheetNo} x ${m.qty}`).join(', ')}</div>}</td>
            <td>{d.issuedBy}</td>
            <td>{internal ? (d.status === 'sent' ? <span className="text-amber-700 font-bold">Waiting for Production</span> : `${d.receivedBy} · ${when(d.receivedAt)}`)
              : d.invoice ? `${d.invoice.number} · ${money(d.invoice.amount)} · ${d.invoice.paymentStatus}` : 'Not billed'}</td>
            <td>{internal && d.status === 'sent' && <button className={btnGhost} onClick={() => setOpen({ type: 'receive', dispatch: d })}>Confirm receipt</button>}
              {!internal && <button className={btnGhost} onClick={() => printChallan(d, job)}>Print challan</button>}</td></tr>
        ))}
      </Table>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className={`${cardCls} p-4 lg:col-span-2`}>
          <h2 className="text-sm font-black mb-2">History (approval and every action)</h2>
          <ul className="text-xs divide-y divide-slate-100 max-h-72 overflow-y-auto">
            {job.logs.map((l: any, i: number) => <li key={i} className="py-1.5"><b className="capitalize">{l.action}</b> — {l.by} · {when(l.at)}{l.remarks && <span className="text-slate-600"> · {l.remarks}</span>}</li>)}
          </ul>
        </div>
        <div className={`${cardCls} p-4 text-xs`}>
          <h2 className="text-sm font-black mb-2">Drawings & files</h2>
          {job.files.map((f: any) => <button key={f.id} className="block text-crm-brand-700 font-semibold hover:underline" onClick={() => downloadStored(f.id)}>{f.name}</button>)}
          {!job.files.length && <p className="text-slate-500">No file attached.</p>}
          {!over && <input type="file" className="mt-3 block" aria-label="Attach drawing" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />}
        </div>
      </div>

      {open?.type === 'edit' && <JobForm type={job.jobType} job={job} onClose={() => setOpen(null)} onSaved={load} />}
      {open?.type === 'plan' && <PlanModal {...modal} />}
      {open?.type === 'start' && <StartModal {...modal} />}
      {open?.type === 'issue' && <IssueModal {...modal} />}
      {open?.type === 'ask' && <RequestMaterialModal {...modal} />}
      {open?.type === 'entry' && <EntryModal {...modal} />}
      {open?.type === 'dispatch' && <DispatchModal {...modal} />}
      {open?.type === 'materialIn' && <CustomerMaterialModal {...modal} />}
      {open?.type === 'return' && <ReturnModal issue={open.issue} onClose={() => setOpen(null)} onSaved={load} />}
      {open?.type === 'receive' && <ReceiveModal dispatch={open.dispatch} onClose={() => setOpen(null)} onSaved={load} />}
    </div>
  );
}
