'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Field, FormModal, Header, Table } from '../jobwork/shared';
import NumberInput from '../../common/NumberInput';
import { btnGhost, btnPrimary, cardCls, inputCls, ProgressBar } from '../common';
import { act, Chip, dmy, fetchFresh, kg, money, send, useLoad } from './lib';
import JobForm from './JobForm';
import { DispatchModal, EntryModal, IssueModal, PlanModal, ReceiveModal, ReturnModal, StartModal } from './actions';
import { printChallan } from './print';

const jobLink = (id: number, text: React.ReactNode) => <Link className="font-bold text-crm-brand-700 hover:underline" href={`/nesting/cutting/job/${id}`}>{text}</Link>;
const partsText = (job: any) => job.parts.map((p: any) => `${p.partName} (${p.thicknessMm} mm) x ${p.requiredQty}`).join(', ');

/** The Internal Cutting Request and External Job Work lists. */
export function JobsPage({ type }: { type: 'internal' | 'external' }) {
  const { data, problem, load } = useLoad<any[]>(`jobs/?job_type=${type}`);
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState('');
  const internal = type === 'internal';
  const rows = data && data.filter((j) => `${j.number} ${j.orderNumber} ${j.party} ${partsText(j)}`.toLowerCase().includes(search.toLowerCase()));
  return (
    <>
      <Header title={internal ? 'Internal Cutting Request' : 'External Job Work'} problem={problem}
        hint={internal ? 'Cutting for our own projects: request → admin approval → job order → cutting → hand-over to Production.' : 'Cutting for outside customers: entry → admin approval → cutting → delivery → billing.'}
        action={<button className={btnPrimary} onClick={() => setAdding(true)}><Plus className="w-3.5 h-3.5" /> {internal ? 'New cutting request' : 'New external job'}</button>} />
      <input className={`${inputCls} max-w-sm`} placeholder="Search number, project, customer or part" value={search} onChange={(e) => setSearch(e.target.value)} />
      <Table head={['Job', internal ? 'Project' : 'Customer', 'Parts', 'Due', 'Progress', 'Status']} rows={rows} empty="No cutting job yet">
        {rows?.map((j) => (
          <tr key={j.id}><td>{jobLink(j.id, j.number)}<div className="text-slate-500">{j.orderNumber}</div></td>
            <td>{j.party}{j.priority !== 'normal' && <span className="ml-1 text-rose-600 font-bold uppercase text-[10px]">{j.priority}</span>}</td>
            <td className="max-w-xs">{partsText(j)}</td><td>{dmy(j.expectedDate)}</td>
            <td className="min-w-32">{j.goodQty} / {j.requiredQty}<ProgressBar value={j.progress} /></td><td><Chip value={j.status} /></td></tr>
        ))}
      </Table>
      {adding && <JobForm type={type} onClose={() => setAdding(false)} onSaved={load} />}
    </>
  );
}

export function Approvals() {
  const { data, problem, load } = useLoad<any[]>('jobs/?status=pending');
  const settings = useLoad<any>('settings/');
  const [remarks, setRemarks] = useState<Record<number, string>>({});
  const [pick, setPick] = useState<string[] | null>(null);
  const decide = (j: any, action: string, done: string) => act(`jobs/${j.id}/${action}/`, { remarks: remarks[j.id] || '' }, done, load);
  const s = settings.data;
  return (
    <>
      <Header title="Approvals" hint="No material is issued and no cutting starts without approval." problem={problem} />
      {s && (
        <div className={`${cardCls} p-3 text-xs flex flex-wrap items-center gap-2`}>
          <span>Approver: <b>{s.approvers.map((a: any) => a.name).join(', ') || 'Admin users'}</b>{s.approvers.length > 0 && ' (and admins)'}</span>
          {!s.canApprove && <span className="text-slate-500">You can see the requests; only the approver can decide.</span>}
          {s.isAdmin && <button className={btnGhost} onClick={() => setPick(s.approverIds)}>Change approver</button>}
        </div>
      )}
      <Table head={['Job', 'Project / customer', 'Parts', 'Requested by', 'Remarks', 'Decision']} rows={data} empty="Nothing is waiting for approval">
        {data?.map((j) => (
          <tr key={j.id}><td>{jobLink(j.id, j.number)}<div className="text-slate-500">{j.jobType === 'internal' ? 'Internal' : 'External'}</div></td>
            <td>{j.party}</td><td className="max-w-xs">{partsText(j)}{j.remarks && <div className="text-slate-500">{j.remarks}</div>}</td><td>{j.createdBy}<div className="text-slate-500">{dmy(j.createdAt)}</div></td>
            <td><input className={inputCls} placeholder="Approval remarks" disabled={!s?.canApprove} value={remarks[j.id] || ''} onChange={(e) => setRemarks({ ...remarks, [j.id]: e.target.value })} /></td>
            <td>{s?.canApprove ? <div className="flex flex-wrap gap-1"><button className={btnPrimary} onClick={() => decide(j, 'approve', 'Approved')}>Approve</button>
              <button className={btnGhost} onClick={() => decide(j, 'revision', 'Sent back for revision')}>Revision</button>
              <button className={`${btnGhost} !text-rose-600`} onClick={() => decide(j, 'reject', 'Rejected')}>Reject</button></div> : <Chip value={j.status} />}</td></tr>
        ))}
      </Table>
      {pick && s && (
        <FormModal title="Who can approve cutting jobs (admins always can)" onClose={() => setPick(null)} onSave={async () => { await send('settings/', { approverIds: pick }); settings.load(); }}>
          <div className="sm:col-span-2 max-h-80 overflow-y-auto grid sm:grid-cols-2 gap-1">
            {s.users?.map((u: any) => <label key={u.id} className="flex items-center gap-2 text-xs p-1"><input type="checkbox" checked={pick.includes(u.id)} onChange={(e) => setPick(e.target.checked ? [...pick, u.id] : pick.filter((x) => x !== u.id))} />{u.name}</label>)}
          </div>
        </FormModal>
      )}
    </>
  );
}

/** Cutting job orders, planning and daily entry are the same job list with a different button. */
function WorkList({ title, hint, statuses, empty, head, cells, buttons }: {
  title: string; hint: string; statuses: string; empty: string; head: string[];
  cells: (j: any) => React.ReactNode; buttons: (j: any, open: (type: string) => void) => React.ReactNode;
}) {
  const { data, problem, load } = useLoad<any[]>(`jobs/?status=${statuses}`);
  const [open, setOpen] = useState<{ type: string; job: any } | null>(null);
  const props = open && { job: open.job, onClose: () => setOpen(null), onSaved: load };
  return (
    <>
      <Header title={title} hint={hint} problem={problem} />
      <Table head={['Job order', 'Project / customer', ...head, 'Status', '']} rows={data} empty={empty}>
        {data?.map((j) => (
          <tr key={j.id}><td>{jobLink(j.id, j.orderNumber || j.number)}<div className="text-slate-500">{j.number}</div></td><td>{j.party}</td>{cells(j)}<td><Chip value={j.status} /></td>
            <td><div className="flex flex-wrap gap-1">{buttons(j, (type) => setOpen({ type, job: j }))}</div></td></tr>
        ))}
      </Table>
      {open?.type === 'plan' && <PlanModal {...props!} />}
      {open?.type === 'start' && <StartModal {...props!} />}
      {open?.type === 'issue' && <IssueModal {...props!} />}
      {open?.type === 'entry' && <EntryModal {...props!} />}
    </>
  );
}

export const Orders = () => (
  <WorkList title="Cutting Job Order" hint="Approved jobs. Issue sheets, then start cutting. One job per machine at a time." statuses="approved,cutting,hold,cut,closed" empty="No approved job yet"
    head={['Parts', 'Progress', 'Machine']}
    cells={(j) => <><td className="max-w-xs">{partsText(j)}</td><td className="min-w-32">{j.goodQty} / {j.requiredQty}<ProgressBar value={j.progress} /></td><td>{j.machine || '-'}</td></>}
    buttons={(j, open) => <>{['approved', 'cutting', 'hold'].includes(j.status) && <button className={btnGhost} onClick={() => open('issue')}>Issue sheets</button>}
      {['approved', 'hold'].includes(j.status) && <button className={btnPrimary} onClick={() => open('start')}>Start cutting</button>}</>} />
);

export const Planning = () => (
  <WorkList title="Nesting Planning" hint="Layout as per drawing and quantity: program, sheets needed, utilisation, machine." statuses="draft,pending,revision,approved,cutting,hold" empty="No open job"
    head={['Parts', 'Layout', 'Sheets', 'Issued', 'Machine']}
    cells={(j) => <><td className="max-w-xs">{partsText(j)}</td><td>{j.layoutReference || 'Not planned'}{j.utilisationPercent > 0 && <div className="text-slate-500">{j.utilisationPercent}% used</div>}</td><td>{j.plannedSheets || '-'}</td><td>{kg(j.issuedKg)}</td><td>{j.machine || '-'}</td></>}
    buttons={(_, open) => <button className={btnGhost} onClick={() => open('plan')}>Edit plan</button>} />
);

export const DailyEntry = () => (
  <WorkList title="Daily Cutting Entry" hint="Enter today's good and rejected pieces. Production sees internal project progress at once." statuses="approved,cutting,hold" empty="No approved job waiting for cutting"
    head={['Required', 'Completed', 'Pending', 'Machine']}
    cells={(j) => <><td>{j.requiredQty}</td><td className="font-bold text-emerald-700">{j.goodQty}</td><td className="font-bold">{j.pendingQty}</td><td>{j.machine || '-'}</td></>}
    buttons={(j, open) => (j.status === 'cutting' ? <button className={btnPrimary} onClick={() => open('entry')}>Add today's cutting</button> : <button className={btnGhost} onClick={() => open('start')}>Start cutting</button>)} />
);

export function Material() {
  const { data, problem, load } = useLoad<any[]>('issues/');
  const [open, setOpen] = useState<any>(null);
  return (
    <>
      <Header title="Material Issue & Return" hint="Sheets are issued only against approved job orders. After cutting, record the remaining sheet and scrap." problem={problem}
        action={<Link className={btnPrimary} href="/nesting/cutting/orders">Issue sheets (job orders)</Link>} />
      <Table head={['Issue', 'Job', 'Sheet', 'Issued', 'Returned', 'Scrap + loss', 'Net consumption', '']} rows={data} empty="No material issued yet">
        {data?.map((i) => (
          <tr key={i.id}><td className="font-bold">{i.number}<div className="font-normal text-slate-500">{dmy(i.date)}</div></td><td>{jobLink(i.jobId, i.jobNumber)}<div>{i.party}</div></td>
            <td>{i.sheetNo}<div className="text-slate-500">{i.materialType} {i.thicknessMm} mm {i.lengthMm} x {i.widthMm}</div></td><td>{i.quantity} pcs · {kg(i.weightKg)}</td><td>{kg(i.returnedKg)}</td>
            <td>{kg(i.scrapKg + i.lossKg)}</td><td className="font-bold">{i.settled ? kg(i.netConsumptionKg) : '-'}</td>
            <td>{i.settled ? <span className="text-emerald-700 font-bold">Reconciled</span> : <button className={btnGhost} onClick={() => setOpen(i)}>Return / scrap</button>}</td></tr>
        ))}
      </Table>
      {open && <ReturnModal issue={open} onClose={() => setOpen(null)} onSaved={load} />}
    </>
  );
}

export function Scrap() {
  const { data, problem, load } = useLoad<any[]>('scrap/');
  const [open, setOpen] = useState<any>(null);
  const [f, setF] = useState<any>({ status: 'sold', amount: '', note: '' });
  const inYard = (data || []).filter((s) => s.status === 'in_yard').reduce((a, s) => a + s.weightKg, 0);
  return (
    <>
      <Header title="Scrap Management" hint={`Scrap from material reconciliation. In the yard now: ${kg(inYard)}.`} problem={problem} />
      <Table head={['Date', 'Job', 'Material', 'Weight', 'Owner', 'Status', '']} rows={data} empty="No scrap recorded">
        {data?.map((s) => (
          <tr key={s.id}><td>{dmy(s.date)}</td><td>{jobLink(s.jobId, s.jobNumber)}<div>{s.party}</div></td><td>{s.materialType} {s.grade} {s.thicknessMm} mm</td><td className="font-bold">{kg(s.weightKg)}</td>
            <td>{s.ownership === 'customer' ? 'Customer' : 'Company'}</td><td>{s.status === 'in_yard' ? 'In yard' : <span className="capitalize">{s.status}{s.amount > 0 && ` · ${money(s.amount)}`}</span>}{s.disposedNote && <div className="text-slate-500">{s.disposedNote}</div>}</td>
            <td>{s.status === 'in_yard' && <button className={btnGhost} onClick={() => { setF({ status: s.ownership === 'customer' ? 'returned' : 'sold', amount: '', note: '' }); setOpen(s); }}>Clear from yard</button>}</td></tr>
        ))}
      </Table>
      {open && (
        <FormModal title={`Scrap ${kg(open.weightKg)} — ${open.jobNumber}`} onClose={() => setOpen(null)} onSave={async () => { await send(`scrap/${open.id}/dispose/`, f); load(); }}>
          <Field label="What happened"><select className={inputCls} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="sold">Sold</option><option value="returned">Returned to customer</option><option value="disposed">Disposed</option></select></Field>
          <Field label="Amount received (₹)"><NumberInput className={inputCls} min={0} step="any" value={f.amount} onValue={(v) => setF({ ...f, amount: v })} /></Field>
          <Field label="Note" wide><input className={inputCls} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
        </FormModal>
      )}
    </>
  );
}

/** Production Handover (internal) and Customer Delivery (external). */
export function Dispatches({ kind }: { kind: 'handover' | 'delivery' }) {
  const internal = kind === 'handover';
  const sent = useLoad<any[]>(`dispatches/?kind=${kind}`);
  const jobs = useLoad<any[]>(`jobs/?job_type=${internal ? 'internal' : 'external'}&status=approved,cutting,hold,cut`);
  const [open, setOpen] = useState<any>(null);
  const reload = () => { sent.load(); jobs.load(); };
  const ready = jobs.data && jobs.data.filter((j) => j.readyQty > 0);
  return (
    <>
      <Header title={internal ? 'Production Handover' : 'Customer Delivery'} problem={sent.problem || jobs.problem}
        hint={internal ? 'Send cut parts in parts or all at once. Production confirms what it received.' : 'Deliver in parts or all at once, print the challan, then send to Accounts.'} />
      <h2 className="text-sm font-black">Cut and ready to {internal ? 'hand over' : 'deliver'}</h2>
      <Table head={['Job', internal ? 'Project' : 'Customer', 'Ready pieces', '']} rows={ready} empty="Nothing is ready">
        {ready?.map((j) => (
          <tr key={j.id}><td>{jobLink(j.id, j.number)}</td><td>{j.party}</td><td>{j.parts.filter((p: any) => p.readyQty > 0).map((p: any) => `${p.partName}: ${p.readyQty}`).join(', ')}</td>
            <td><button className={btnPrimary} onClick={() => setOpen({ type: 'send', job: { ...j, customerSheets: [] } })}>{internal ? 'Hand over' : 'Deliver'}</button></td></tr>
        ))}
      </Table>
      <h2 className="text-sm font-black">{internal ? 'Hand-overs' : 'Delivery challans'}</h2>
      <Table head={['Number', 'Job', 'Parts', 'Date', internal ? 'Received' : 'Billing', '']} rows={sent.data} empty="None yet">
        {sent.data?.map((d) => (
          <tr key={d.id}><td className="font-bold">{d.number}</td><td>{jobLink(d.jobId, d.jobNumber)}<div>{d.party}</div></td>
            <td>{d.lines.map((l: any) => `${l.partName}: ${l.qty}`).join(', ') || 'Material only'}</td><td>{dmy(d.date)}<div className="text-slate-500">{d.issuedBy}</div></td>
            <td>{internal ? (d.status === 'sent' ? <span className="text-amber-700 font-bold">Waiting for Production</span> : `${d.lines.reduce((a: number, l: any) => a + (l.received ?? l.qty), 0)} pcs by ${d.receivedBy}`)
              : d.invoice ? `${d.invoice.number} · ${money(d.invoice.amount)} · ${d.invoice.paymentStatus}` : 'Not billed'}</td>
            <td><div className="flex gap-1">
              {internal && d.status === 'sent' && <button className={btnGhost} onClick={() => setOpen({ type: 'receive', dispatch: d })}>Confirm receipt</button>}
              {!internal && <button className={btnGhost} onClick={async () => printChallan(d, await fetchFresh(`jobs/${d.jobId}/`))}>Print challan</button>}
              {!internal && !d.invoice && d.lines.length > 0 && <button className={btnGhost} onClick={() => act(`jobs/${d.jobId}/bill/`, {}, 'Sent to Accounts', reload)}>Send to Accounts</button>}
            </div></td></tr>
        ))}
      </Table>
      {open?.type === 'send' && <DispatchModal job={open.job} onClose={() => setOpen(null)} onSaved={reload} />}
      {open?.type === 'receive' && <ReceiveModal dispatch={open.dispatch} onClose={() => setOpen(null)} onSaved={reload} />}
    </>
  );
}
