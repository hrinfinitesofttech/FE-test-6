'use client';

import React, { useCallback, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useERP } from '../../../context/ERPContext';
import { api } from '../../../lib/apiClient';
import { usePoll } from '../../../lib/usePoll';
import { formatCurrency, formatDate } from '../../../lib/utils';
import { printContent } from '../../../lib/printUtils';
import {
  AlertTriangle, CheckCircle2, ChevronLeft, CircleDashed, Clock, Cpu, FileText, Loader2, Printer, RefreshCw, Send,
} from 'lucide-react';

/**
 * Project profile: everything about one project in one place, read live from the server
 * (GET /projects/<id>/profile/): the journey from enquiry to payment, the work done per department,
 * the documents still to be made, and the details of every module. Amounts are shown to admins only.
 */

type Row = Record<string, any>;
type Col = { key: string; label: string; render?: (r: Row) => React.ReactNode; right?: boolean };

const TABS = [
  ['sales', 'Sales'], ['planning', 'Planning'], ['design', 'Design'], ['cutting', 'Nesting / cutting'],
  ['purchase', 'Purchase & store'], ['production', 'Production & dispatch'], ['payments', 'Payments'],
  ['documents', 'Documents'], ['history', 'History'],
] as const;
type Tab = (typeof TABS)[number][0];

const barColor = (p: number) => (p >= 100 ? 'bg-emerald-500' : p >= 50 ? 'bg-sky-500' : p > 0 ? 'bg-amber-500' : 'bg-slate-300');
const txtColor = (p: number) => (p >= 100 ? 'text-emerald-700' : p >= 50 ? 'text-sky-700' : p > 0 ? 'text-amber-700' : 'text-slate-500');
const dash = (v: any) => (v === undefined || v === null || v === '' ? '—' : String(v));

function Bar({ value }: { value: number }) {
  return (
    <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
      <div className={`${barColor(value)} h-full rounded-full transition-all`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

function Card({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className="bg-white rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold text-sm text-[color:var(--crm-text-primary)]">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

function Table({ cols, rows, empty }: { cols: Col[]; rows: Row[]; empty: string }) {
  if (!rows || rows.length === 0) return <p className="text-xs text-[color:var(--crm-text-secondary)] py-2">{empty}</p>;
  return (
    <div className="border border-[color:var(--crm-border-default)] rounded-xl overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="bg-[color:var(--crm-bg-app)] text-[color:var(--crm-text-secondary)] font-semibold">
          <tr>{cols.map((c) => <th key={c.key} className={`px-3 py-2 ${c.right ? 'text-right' : ''}`}>{c.label}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-[color:var(--crm-border-default)]">
          {rows.map((r, i) => (
            <tr key={i}>
              {cols.map((c) => (
                <td key={c.key} className={`px-3 py-2 ${c.right ? 'text-right font-mono' : ''}`}>{c.render ? c.render(r) : dash(r[c.key])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Facts({ rows }: { rows: Array<[string, React.ReactNode]> }) {
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5 text-xs">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 border-b border-[color:var(--crm-border-default)] pb-1">
          <dt className="text-[color:var(--crm-text-secondary)]">{k}</dt>
          <dd className="font-semibold text-[color:var(--crm-text-primary)] text-right">{v === undefined || v === null || v === '' ? '—' : v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Status({ value }: { value?: string }) {
  const v = String(value || '').toLowerCase();
  const done = /approved|accepted|complete|closed|received|released|done|delivered|dispatched|paid|issued|passed|^cut$/.test(v);
  const bad = /reject|cancel|disapprov|hold|overdue/.test(v);
  const cls = done ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : bad ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-amber-50 text-amber-700 border-amber-200';
  return value ? <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${cls}`}>{value}</span> : <>—</>;
}

export default function ProjectProfilePage() {
  const { id } = useParams() as { id: string };
  const { projectComments, addProjectComment, currentUser, openJobModal } = useERP();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<Tab>('sales');
  const [comment, setComment] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    api.projects
      .profile(decodeURIComponent(id))
      .then((d) => { setData(d); setError(''); })
      .catch((e: any) => setError(e?.status === 404 ? 'not-found' : e?.message || 'The project could not be loaded'))
      .finally(() => setLoading(false));
  }, [id]);
  usePoll(load, 60000);

  if (error === 'not-found') {
    return (
      <div className="p-8 text-center space-y-4">
        <AlertTriangle className="w-12 h-12 text-crm-brand-600 mx-auto" />
        <h2 className="text-lg font-bold">Project not found</h2>
        <p className="text-xs text-[color:var(--crm-text-secondary)]">No project with number &quot;{decodeURIComponent(id)}&quot;.</p>
        <Link href="/projects/list" className="inline-flex items-center gap-2 px-4 py-2 bg-crm-brand-700 text-white font-bold rounded-xl text-xs">
          <ChevronLeft className="w-4 h-4" /> Back to projects
        </Link>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="p-10 text-center text-xs text-[color:var(--crm-text-secondary)]" role="status">
        {error ? <span className="text-rose-600">{error}</span> : <><Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />Loading project…</>}
      </div>
    );
  }

  const p = data.project;
  const acc = data.accounts;
  const money = (v: number) => (acc.amountsShown ? formatCurrency(v) : '—');
  const daysLeft = p.deliveryDate ? Math.ceil((new Date(p.deliveryDate).getTime() - Date.now()) / 86400000) : null;
  const comments = (projectComments || []).filter((c) => c.projectId === p.id || (p.jobNumber && c.jobNumber === p.jobNumber));
  const pendingByDept: Record<string, any[]> = {};
  (data.pending || []).forEach((x: any) => { (pendingByDept[x.department] = pendingByDept[x.department] || []).push(x); });

  const postComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    addProjectComment({ projectId: p.id, jobNumber: p.jobNumber, authorName: currentUser?.name || 'Admin', authorRole: currentUser?.role || 'Admin', text: comment.trim() });
    setComment('');
  };

  return (
    <div className="space-y-4 text-xs pb-12">
      <div className="flex items-center justify-end gap-2 print:hidden">
        <button onClick={load} className="px-3 py-1.5 rounded-xl border border-[color:var(--crm-border-default)] bg-white font-bold flex items-center gap-1.5">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
        <button onClick={() => printContent('printable-project-profile', { title: `Project_${p.projectNumber}` })}
          className="px-3 py-1.5 rounded-xl border border-[color:var(--crm-border-default)] bg-white font-bold flex items-center gap-1.5">
          <Printer className="w-3.5 h-3.5" /> Print
        </button>
        {p.jobNumber && (
          <button onClick={() => openJobModal(p.jobNumber)} className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl font-bold flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5" /> 360° Traceability
          </button>
        )}
      </div>

      <div id="printable-project-profile" className="space-y-4">
        {/* Header */}
        <section className="bg-white rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs p-5 flex flex-col lg:flex-row gap-5 justify-between">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-lg bg-crm-brand-700 text-white font-mono font-black text-sm">{p.projectNumber}</span>
              {p.jobNumber && p.jobNumber !== p.projectNumber && <span className="px-2 py-1 rounded-lg border font-mono font-bold">Job {p.jobNumber}</span>}
              <Status value={p.status} />
            </div>
            <h1 className="text-xl font-black text-[color:var(--crm-text-primary)]">{p.customerName}</h1>
            <p className="font-semibold text-[color:var(--crm-text-secondary)]">{p.productName}{p.quantity ? ` · ${p.quantity} ${p.unit || ''}` : ''}</p>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-[color:var(--crm-text-secondary)] pt-1">
              <span>Customer PO: <b className="text-[color:var(--crm-text-primary)]">{dash(p.customerPoNumber)}</b></span>
              <span>Manager: <b className="text-[color:var(--crm-text-primary)]">{dash(p.manager)}</b></span>
              <span>Start: <b className="text-[color:var(--crm-text-primary)]">{p.startDate ? formatDate(p.startDate) : '—'}</b></span>
              <span>Delivery: <b className="text-[color:var(--crm-text-primary)]">{p.deliveryDate ? formatDate(p.deliveryDate) : '—'}</b></span>
              {acc.amountsShown && <span>Order value: <b className="text-emerald-700">{formatCurrency(p.orderValue)}</b></span>}
            </div>
          </div>
          <div className="min-w-[260px] space-y-2 bg-[color:var(--crm-bg-app)] rounded-xl p-4 border border-[color:var(--crm-border-default)]">
            <div className="flex justify-between items-baseline">
              <span className="text-[color:var(--crm-text-secondary)] font-semibold">Overall work done</span>
              <span className={`text-2xl font-black ${txtColor(data.overall)}`}>{data.overall}%</span>
            </div>
            <Bar value={data.overall} />
            {daysLeft !== null && !p.deliveredOn && (
              <div className={`flex items-center gap-1.5 font-semibold ${daysLeft < 0 ? 'text-rose-600' : daysLeft <= 7 ? 'text-amber-700' : 'text-[color:var(--crm-text-secondary)]'}`}>
                <Clock className="w-3.5 h-3.5" /> {daysLeft < 0 ? `${-daysLeft} days late` : `${daysLeft} days to delivery`}
              </div>
            )}
            <div className="text-[color:var(--crm-text-secondary)]">{data.pending.length ? `${data.pending.length} things still to be done` : 'Nothing pending'}</div>
          </div>
        </section>

        {/* Work per department */}
        <Card title="Work done per department">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
            {data.departments.map((d: any) => (
              <div key={d.key} className="p-3 rounded-xl border border-[color:var(--crm-border-default)] bg-[color:var(--crm-bg-app)] space-y-1.5">
                <div className="flex justify-between font-bold">
                  <span>{d.name}</span>
                  <span className={`font-mono ${txtColor(d.percent)}`}>{d.percent}%</span>
                </div>
                <Bar value={d.percent} />
                <div className="text-[11px] text-[color:var(--crm-text-secondary)] leading-snug">{d.note}</div>
              </div>
            ))}
          </div>
        </Card>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          {/* Journey */}
          <div className="xl:col-span-2">
            <Card title="Project journey (enquiry to payment)">
              <ol className="relative border-l-2 border-[color:var(--crm-border-default)] ml-2 space-y-2.5">
                {data.journey.map((j: any) => (
                  <li key={j.key} className="pl-5 relative">
                    <span className="absolute -left-[11px] top-0.5 bg-white">
                      {j.status === 'done' ? <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        : j.status === 'active' ? <Loader2 className="w-5 h-5 text-sky-600" />
                        : <CircleDashed className="w-5 h-5 text-slate-300" />}
                    </span>
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                      <span className={`font-bold ${j.status === 'pending' ? 'text-slate-400' : 'text-[color:var(--crm-text-primary)]'}`}>{j.label}</span>
                      <span className="text-[10px] uppercase tracking-wide text-[color:var(--crm-text-secondary)]">{j.department}</span>
                      {j.ref && <span className="font-mono font-bold text-crm-brand-700">{j.ref}</span>}
                      {j.date && <span className="font-mono text-[color:var(--crm-text-secondary)]">{formatDate(j.date)}</span>}
                      {j.status === 'active' && <span className="text-sky-700 font-semibold">in progress</span>}
                    </div>
                    {j.note && <div className="text-[11px] text-[color:var(--crm-text-secondary)]">{j.note}</div>}
                  </li>
                ))}
              </ol>
            </Card>
          </div>

          {/* Still to be made */}
          <Card title="Still to be made / done" right={<span className="font-mono font-bold text-rose-600">{data.pending.length}</span>}>
            {data.pending.length === 0 ? (
              <p className="text-emerald-700 font-semibold">Everything is in place.</p>
            ) : (
              <div className="space-y-3">
                {Object.entries(pendingByDept).map(([dept, list]) => (
                  <div key={dept}>
                    <div className="text-[10px] uppercase tracking-wide font-bold text-[color:var(--crm-text-secondary)] mb-1">{dept}</div>
                    <ul className="space-y-1">
                      {list.map((x: any) => (
                        <li key={x.name} className="flex gap-2 items-start">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 mt-0.5 shrink-0" />
                          <span><b>{x.name}</b>{x.note ? <span className="text-[color:var(--crm-text-secondary)]"> — {x.note}</span> : null}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Details per module */}
        <div className="bg-white rounded-2xl border border-[color:var(--crm-border-default)] p-1.5 overflow-x-auto print:hidden">
          <div className="flex gap-1 min-w-max font-bold">
            {TABS.map(([k, label]) => (
              <button key={k} onClick={() => setTab(k)}
                className={`px-3.5 py-2 rounded-xl ${tab === k ? 'bg-crm-brand-700 text-white' : 'text-[color:var(--crm-text-secondary)] hover:bg-[color:var(--crm-bg-app)]'}`}>
                {label}
                {k === 'history' ? ` (${data.history.length})` : k === 'documents' ? ` (${data.documents.length})` : ''}
              </button>
            ))}
          </div>
        </div>

        {tab === 'sales' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {data.sales.imported && !data.sales.quotations.length && !data.sales.customerPo && (
              <div className="lg:col-span-2 p-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-900">
                This is an old project brought in from <b>{data.sales.imported.source}</b>
                {data.sales.imported.row ? ` (row ${data.sales.imported.row}, job ${data.sales.imported.jobNo || p.jobNumber})` : ''}.
                Its lead, quotation and customer PO were not made in the ERP, so Sales shows 0%.
              </div>
            )}
            <Card title="Lead & enquiry">
              <Facts rows={[
                ['Lead', data.sales.lead ? `${data.sales.lead.number} (${formatDate(data.sales.lead.date)})` : ''],
                ['Lead source', data.sales.lead?.source],
                ['Sales person', data.sales.lead?.salesPerson],
                ['Enquiry', data.sales.enquiry ? `${data.sales.enquiry.number} (${formatDate(data.sales.enquiry.date)})` : ''],
                ['Enquiry status', data.sales.enquiry?.status],
                ['Follow-ups', data.sales.followUps],
              ]} />
              {data.sales.enquiry?.requirement && <p className="text-[11px] text-[color:var(--crm-text-secondary)]">{data.sales.enquiry.requirement}</p>}
            </Card>
            <Card title="Customer PO & sales order">
              <Facts rows={[
                ['Customer PO', data.sales.customerPo?.number],
                ['PO date', data.sales.customerPo?.date ? formatDate(data.sales.customerPo.date) : ''],
                ['PO value', data.sales.customerPo ? money(data.sales.customerPo.value) : ''],
                ['Payment terms', data.sales.customerPo?.paymentTerms],
                ['PO copy', data.sales.customerPo ? (data.sales.customerPo.hasDocument ? 'Attached' : 'Not attached') : ''],
                ['Sales order', data.sales.salesOrder ? `${data.sales.salesOrder.number} (${data.sales.salesOrder.status})` : ''],
              ]} />
            </Card>
            <div className="lg:col-span-2">
              <Card title="Quotation and its revisions">
                {data.sales.quotations.length === 0 ? <p className="text-[color:var(--crm-text-secondary)]">No quotation is linked to this project.</p>
                  : data.sales.quotations.map((q: any) => (
                    <div key={q.number} className="space-y-2">
                      <Facts rows={[['Quotation', q.number], ['Date', q.date ? formatDate(q.date) : ''], ['Status', <Status key="s" value={q.status} />],
                        ['Current revision', q.revision], ['Value', money(q.value)], ['Approved by', q.approvedBy]]} />
                      <Table empty="No revisions saved." rows={q.revisions} cols={[
                        { key: 'revision', label: 'Revision' }, { key: 'date', label: 'Date', render: (r) => (r.date ? formatDate(r.date) : '—') },
                        { key: 'value', label: 'Value', right: true, render: (r) => money(r.value) }, { key: 'note', label: 'Note' }]} />
                    </div>
                  ))}
              </Card>
            </div>
          </div>
        )}

        {tab === 'planning' && (
          <Card title="Project plan — tasks" right={data.planning.number ? (
            <span className="font-mono">{data.planning.number}{data.planning.updatedAt ? ` · updated ${formatDate(data.planning.updatedAt)}` : ''}{data.planning.updatedBy ? ` by ${data.planning.updatedBy}` : ''}</span>) : null}>
            <Table empty="Planning has not been saved for this project." rows={data.planning.stages} cols={[
              { key: 'name', label: 'Task' }, { key: 'department', label: 'Department' }, { key: 'person', label: 'People' },
              { key: 'start', label: 'Start', render: (r) => (r.start ? formatDate(r.start) : '—') },
              { key: 'end', label: 'End', render: (r) => (r.end ? formatDate(r.end) : '—') },
              { key: 'progress', label: 'Progress', render: (r) => (
                <div className="min-w-[90px]"><span className="font-mono font-bold">{r.progress || 0}%</span><Bar value={r.progress || 0} /></div>) },
              { key: 'stage', label: 'Stage / work done', render: (r) => [r.stage, r.remarks].filter(Boolean).join(' · ') || '—' },
              { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> }]} />
          </Card>
        )}

        {tab === 'design' && (
          <div className="space-y-4">
            <Card title="Part drawings">
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                {[['Parts', data.design.parts.total], ['Drawing uploaded', data.design.parts.drawingUploaded], ['Design pending', data.design.parts.designPending],
                  ['Cutting', data.design.parts.cutting], ['Cut', data.design.parts.cut]].map(([k, v]) => (
                  <div key={k as string} className="p-3 rounded-xl bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)]">
                    <div className="text-[color:var(--crm-text-secondary)]">{k}</div><div className="text-lg font-black">{v as number}</div>
                  </div>
                ))}
              </div>
            </Card>
            <Card title="Design jobs">
              <Table empty="No design job yet." rows={data.design.jobs} cols={[
                { key: 'number', label: 'Design job' }, { key: 'title', label: 'Title' }, { key: 'designer', label: 'Designer' },
                { key: 'files', label: 'Files', right: true }, { key: 'completed', label: 'Done on', render: (r) => (r.completed ? formatDate(r.completed) : '—') },
                { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> }]} />
            </Card>
            <Card title="BOM">
              <Table empty="No BOM made yet." rows={data.design.boms} cols={[
                { key: 'number', label: 'BOM' }, { key: 'revision', label: 'Revision' }, { key: 'items', label: 'Items', right: true },
                { key: 'weightKg', label: 'Weight (kg)', right: true }, { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> }]} />
            </Card>
          </div>
        )}

        {tab === 'cutting' && (
          <Card title="Nesting / cutting work" right={<span className="font-mono">{data.nesting.done} / {data.nesting.quantity} pieces cut</span>}>
            <Table empty="No cutting work yet." rows={data.nesting.works} cols={[
              { key: 'number', label: 'Work' }, { key: 'task', label: 'Part' }, { key: 'quantity', label: 'Qty', right: true },
              { key: 'done', label: 'Cut', right: true }, { key: 'date', label: 'Date', render: (r) => (r.date ? formatDate(r.date) : '—') },
              { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> }]} />
          </Card>
        )}

        {tab === 'purchase' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card title="Purchase requisitions">
              <Table empty="No requisition raised." rows={data.purchase.requisitions} cols={[
                { key: 'number', label: 'PR' }, { key: 'date', label: 'Date', render: (r) => (r.date ? formatDate(r.date) : '—') },
                { key: 'items', label: 'Items', right: true }, { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> }]} />
            </Card>
            <Card title="Requests for quotation (RFQ)">
              <Table empty="No RFQ sent." rows={data.purchase.rfqs || []} cols={[
                { key: 'number', label: 'RFQ' }, { key: 'date', label: 'Date', render: (r) => (r.date ? formatDate(r.date) : '—') },
                { key: 'subject', label: 'For' }, { key: 'suppliers', label: 'Suppliers', right: true },
                { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> }]} />
            </Card>
            <Card title="Purchase orders">
              <Table empty="No purchase order placed." rows={data.purchase.orders} cols={[
                { key: 'number', label: 'PO' }, { key: 'supplier', label: 'Supplier' }, { key: 'value', label: 'Value', right: true, render: (r) => money(r.value) },
                { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> }]} />
            </Card>
            <Card title="Goods received (GRN)">
              <Table empty="Nothing received yet." rows={data.store.grns} cols={[
                { key: 'number', label: 'GRN' }, { key: 'po', label: 'PO' }, { key: 'date', label: 'Date', render: (r) => (r.date ? formatDate(r.date) : '—') },
                { key: 'qc', label: 'QC' }, { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> }]} />
            </Card>
            <Card title="Material issued to the job">
              <Table empty="No material issued yet." rows={data.store.issues} cols={[
                { key: 'number', label: 'Issue' }, { key: 'date', label: 'Date', render: (r) => (r.date ? formatDate(r.date) : '—') },
                { key: 'items', label: 'Items', right: true }, { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> }]} />
            </Card>
            <Card title="Material returned to the store">
              <Table empty="Nothing returned." rows={data.store.returns || []} cols={[
                { key: 'number', label: 'Return' }, { key: 'date', label: 'Date', render: (r) => (r.date ? formatDate(r.date) : '—') },
                { key: 'by', label: 'Returned by' }, { key: 'items', label: 'Items', right: true },
                { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> }]} />
            </Card>
            <div className="lg:col-span-2">
              <Card title="Stock movements for this job">
                <Table empty="No stock moved for this job." rows={data.store.moves || []} cols={[
                  { key: 'date', label: 'Date', render: (r) => (r.date ? formatDate(r.date) : '—') }, { key: 'type', label: 'Type' },
                  { key: 'ref', label: 'Reference' }, { key: 'item', label: 'Item' },
                  { key: 'in', label: 'In', right: true, render: (r) => (r.in ? r.in : '—') },
                  { key: 'out', label: 'Out', right: true, render: (r) => (r.out ? r.out : '—') }, { key: 'by', label: 'By' }]} />
              </Card>
            </div>
          </div>
        )}

        {tab === 'production' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card title="Production" right={data.production.entries ? <span className="font-mono">{data.production.produced} / {data.production.target} made</span> : null}>
              <Table empty="No manufacturing job yet." rows={data.production.jobs} cols={[
                { key: 'number', label: 'Job' }, { key: 'manager', label: 'Production manager' },
                { key: 'progress', label: 'Progress', right: true, render: (r) => `${r.progress || 0}%` }, { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> }]} />
              <Table empty="No work order yet." rows={data.production.workOrders} cols={[
                { key: 'number', label: 'Work order' }, { key: 'quantity', label: 'Qty', right: true },
                { key: 'start', label: 'Start', render: (r) => (r.start ? formatDate(r.start) : '—') }, { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> }]} />
            </Card>
            <Card title="Packing & dispatch">
              <Table empty="Not packed yet." rows={data.dispatch.packing} cols={[
                { key: 'number', label: 'Packing' }, { key: 'date', label: 'Date', render: (r) => (r.date ? formatDate(r.date) : '—') },
                { key: 'packed', label: 'Packed', right: true }, { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> }]} />
              <Table empty="Not dispatched yet." rows={data.dispatch.dispatches} cols={[
                { key: 'number', label: 'Dispatch' }, { key: 'date', label: 'Date', render: (r) => (r.date ? formatDate(r.date) : '—') },
                { key: 'vehicle', label: 'Vehicle' }, { key: 'invoice', label: 'Invoice' }, { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> }]} />
            </Card>
          </div>
        )}

        {tab === 'payments' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {[['Order value', money(acc.orderValue)], ['Invoiced', money(acc.invoiced)], ['Received', money(acc.received)],
                ['Outstanding', money(acc.outstanding)], ['Received %', `${acc.receivedPercent}%`]].map(([k, v]) => (
                <div key={k} className="p-3 rounded-xl bg-white border border-[color:var(--crm-border-default)]">
                  <div className="text-[color:var(--crm-text-secondary)]">{k}</div><div className="text-base font-black font-mono">{v}</div>
                </div>
              ))}
            </div>
            {!acc.amountsShown && <p className="text-[color:var(--crm-text-secondary)]">Amounts are shown to admins only.</p>}
            {acc.jobCost && (acc.jobCost.entries.length > 0 || acc.jobCost.status) && (
              <Card title="Job cost (what this job has cost so far)" right={acc.jobCost.status ? <Status value={acc.jobCost.status} /> : null}>
                <div className="flex flex-wrap gap-3">
                  <div className="p-3 rounded-xl bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)]">
                    <div className="text-[color:var(--crm-text-secondary)]">Total cost</div><div className="text-base font-black font-mono">{money(acc.jobCost.total)}</div>
                  </div>
                  {acc.jobCost.byKind.map((k: any) => (
                    <div key={k.kind} className="p-3 rounded-xl bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)]">
                      <div className="text-[color:var(--crm-text-secondary)] capitalize">{k.kind}</div><div className="text-base font-black font-mono">{money(k.amount)}</div>
                    </div>
                  ))}
                </div>
                <Table empty="No cost booked yet." rows={acc.jobCost.entries} cols={[
                  { key: 'number', label: 'Entry' }, { key: 'date', label: 'Date', render: (r) => (r.date ? formatDate(r.date) : '—') },
                  { key: 'kind', label: 'Kind' }, { key: 'description', label: 'Details' },
                  { key: 'amount', label: 'Amount', right: true, render: (r) => `${money(r.amount)}${r.estimate ? ' (estimate)' : ''}` }]} />
              </Card>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card title="Invoices">
                <Table empty="No invoice raised yet." rows={acc.invoices} cols={[
                  { key: 'number', label: 'Invoice' }, { key: 'date', label: 'Date', render: (r) => (r.date ? formatDate(r.date) : '—') },
                  { key: 'value', label: 'Value', right: true, render: (r) => money(r.value) }, { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> }]} />
              </Card>
              <Card title="Payments received">
                <Table empty="No payment received yet." rows={acc.receipts} cols={[
                  { key: 'number', label: 'Receipt' }, { key: 'date', label: 'Date', render: (r) => (r.date ? formatDate(r.date) : '—') },
                  { key: 'mode', label: 'Mode' }, { key: 'amount', label: 'Amount', right: true, render: (r) => money(r.amount) }]} />
              </Card>
            </div>
          </div>
        )}

        {tab === 'documents' && (
          <Card title="Project documents">
            <Table empty="No documents uploaded to this project." rows={data.documents} cols={[
              { key: 'name', label: 'Document', render: (r) => (r.url
                ? <a href={r.url} target="_blank" rel="noreferrer" className="font-bold text-crm-brand-700 inline-flex items-center gap-1"><FileText className="w-3.5 h-3.5" />{r.name}</a>
                : <span className="font-bold inline-flex items-center gap-1"><FileText className="w-3.5 h-3.5" />{r.name}</span>) },
              { key: 'type', label: 'Type' }, { key: 'department', label: 'Department' }, { key: 'version', label: 'Version' },
              { key: 'by', label: 'Uploaded by' }, { key: 'date', label: 'Date', render: (r) => (r.date ? formatDate(r.date) : '—') }]} />
          </Card>
        )}

        {tab === 'history' && (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <div className="xl:col-span-2">
              <Card title="Everything done on this project">
                <Table empty="No history recorded for this project yet." rows={data.history} cols={[
                  { key: 'when', label: 'When' }, { key: 'who', label: 'Who' }, { key: 'module', label: 'Module' },
                  { key: 'action', label: 'Action' }, { key: 'record', label: 'Record' }, { key: 'note', label: 'Details' }]} />
              </Card>
            </div>
            <Card title="Team comments">
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {comments.length === 0 && <p className="text-[color:var(--crm-text-secondary)]">No comments yet.</p>}
                {comments.map((c) => (
                  <div key={c.id} className="p-2.5 rounded-xl bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)]">
                    <div className="flex justify-between font-bold"><span>{c.authorName}</span><span className="font-mono text-[10px] text-[color:var(--crm-text-secondary)]">{c.date} {c.time}</span></div>
                    <p>{c.text}</p>
                  </div>
                ))}
              </div>
              <form onSubmit={postComment} className="flex gap-2 print:hidden">
                <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Add a comment…"
                  className="flex-1 px-3 py-2 rounded-xl border border-[color:var(--crm-border-default)] bg-white" />
                <button type="submit" className="px-3 py-2 rounded-xl bg-crm-brand-700 text-white font-bold flex items-center gap-1"><Send className="w-3.5 h-3.5" />Post</button>
              </form>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
