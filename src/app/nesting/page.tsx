'use client';

import { usePagePerms } from '@/lib/usePagePerms';
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Eye, Package, Scissors, Send, Undo2, X } from 'lucide-react';
import { api } from '../../lib/apiClient';
import { NewCuttingWork } from '../../components/shared/NewCuttingWork';
import SearchableSelect from '../../components/common/SearchableSelect';
import { FormModal, Field } from '../../components/shared/listKit';
import { ListFrame, type ListColumn } from '../../components/list/ListFrame';
import { ListTools, Problem } from '../../components/shared/nestingList';
import { ERPModal } from '../../components/ui/ERPModal';
import { btnGhost, btnPrimary, errText, inputCls, labelCls, ProgressBar } from '../../components/shared/ui';
import { f, NEST, nestGet, nestPost, sheetSize, WORK_STATUS, when } from '../../components/shared/nesting';
import { NumInput } from '@/components/ui/NumInput';

const OPEN = ['planning', 'rejected', 'requested', 'accepted', 'cutting'];
const TABS: [string, string][] = [['open', 'Open'], ['planning', 'Nesting'], ['requested', 'Waiting approval'], ['cutting', 'Cutting'], ['done', 'Done'], ['all', 'All']];

export default function NestingWorkPage() {
  const [works, setWorks] = useState<any[] | null>(null);
  const [canApprove, setCanApprove] = useState(false);
  const [sheets, setSheets] = useState<any[]>([]);
  const [problem, setProblem] = useState('');
  const [tab, setTab] = useState('open');
  const [dialog, setDialog] = useState<{ kind: 'new' | 'take' | 'done' | 'return' | 'reject'; work?: any; use?: any } | null>(null);

  const [viewId, setViewId] = useState<any>(null);
  const perms = usePagePerms();
  const load = useCallback(async () => {
    try {
      const [w, s]: any[] = await Promise.all([nestGet('works/'), nestGet('sheets/')]);
      setWorks(w?.items || []);
      setCanApprove(!!f(w, 'can_approve'));
      setSheets(s?.items || []);
      setProblem('');
    } catch (e: any) {
      setWorks([]);
      setProblem(errText(e, 'Could not load the cutting works'));
    }
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]);

  const inTab = (w: any, key: string) => (key === 'all' ? true : key === 'open' ? OPEN.includes(w.status) : w.status === key);
  const shown = (works || []).filter((w) => inTab(w, tab));
  const act = async (path: string, done: string) => { if (await nestPost(path, {}, done)) load(); };
  const close = () => { setDialog(null); load(); };
  const openNew = useCallback(() => setDialog({ kind: 'new' }), []);

  const facts = (w: any) => {
    const status = WORK_STATUS[w.status] || { label: w.status, cls: '' };
    const done = Number(f(w, 'done_qty') || 0);
    const external = f(w, 'project_type') === 'external';
    const uses: any[] = w.uses || [];
    const active = w.status === 'accepted' || w.status === 'cutting';
    const setting = w.status === 'planning' || w.status === 'rejected';
    const decide = f(w, 'can_decide') ?? canApprove;
    const platesOut = uses.some((u) => u.quantity > Number(f(u, 'returned_qty') || 0));
    return { status, done, external, uses, active, setting, decide, platesOut };
  };

  /** The one step a work is waiting for, shown in its row. */
  const nextStep = (w: any) => {
    const { active, setting, decide, platesOut } = facts(w);
    if (w.status === 'requested' && decide) return <button className={btnPrimary} onClick={() => act(`works/${w.id}/accept/`, 'Work accepted')}><Check className="w-3.5 h-3.5" /> Approve</button>;
    if (setting && perms.edit !== false) {
      return platesOut
        ? <button className={btnPrimary} onClick={() => act(`works/${w.id}/submit/`, 'Sent for approval')}><Send className="w-3.5 h-3.5" /> Send for approval</button>
        : <button className={btnPrimary} onClick={() => setDialog({ kind: 'take', work: w })}><Package className="w-3.5 h-3.5" /> Take plate</button>;
    }
    if (active && platesOut) return <button className={btnPrimary} onClick={() => setDialog({ kind: 'done', work: w })}><Scissors className="w-3.5 h-3.5" /> Mark cutting done</button>;
    return null;
  };

  const party = (w: any) => (f(w, 'project_type') === 'external' ? f(w, 'customer_name') : f(w, 'project_name'));
  const columns: ListColumn<any>[] = [
    { key: 'number', header: 'Work no.', render: (w) => <button className="font-semibold text-crm-brand-700 hover:underline cursor-pointer" onClick={() => setViewId(w.id)}>{w.number}</button> },
    { key: 'task', header: 'Part / sheet', exportValue: (w) => f(w, 'task_name'), render: (w) => f(w, 'task_name') },
    { key: 'quantity', header: 'Qty', render: (w) => w.quantity },
    { key: 'type', header: 'Type', exportValue: (w) => (facts(w).external ? 'External' : 'Internal'), render: (w) => (facts(w).external ? 'External' : 'Internal') },
    { key: 'party', header: 'Project / customer', exportValue: party, render: party },
    { key: 'materialNote', header: 'Material', exportValue: (w) => f(w, 'material_note') || '', render: (w) => f(w, 'material_note') || '—' },
    { key: 'requiredDate', header: 'Needed by', exportValue: (w) => f(w, 'required_date') || '', render: (w) => f(w, 'required_date') || '—' },
    { key: 'requestedBy', header: 'Asked by', exportValue: (w) => f(w, 'requested_by'), render: (w) => f(w, 'requested_by') },
    { key: 'cut', header: 'Cut', exportValue: (w) => Number(f(w, 'done_qty') || 0), render: (w) => `${Number(f(w, 'done_qty') || 0)} / ${w.quantity}` },
    { key: 'status', header: 'Status', exportValue: (w) => facts(w).status.label, render: (w) => <span className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${facts(w).status.cls}`}>{facts(w).status.label}</span> },
    { key: 'actions', header: 'Actions', isActions: true, render: (w) => (
      <div className="flex items-center justify-end gap-1.5">
        {nextStep(w)}
        <button className={btnGhost} onClick={() => setViewId(w.id)} title="View" aria-label="View"><Eye className="w-3.5 h-3.5" /></button>
      </div>) },
  ];

  const detail = (w: any) => {
    const { status, done, external, uses, active, setting, decide, platesOut } = facts(w);
    return (
      <ERPModal isOpen onClose={() => setViewId(null)} size="4xl" title={`${w.number} — ${f(w, 'task_name')}`}>
        <div className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-bold text-[color:var(--crm-text-primary)]">{f(w, 'task_name')} <span className="font-normal text-slate-500">× {w.quantity}</span></div>
              <div className="text-xs text-slate-600">
                {w.number} · <b>{external ? 'External' : 'Internal'}</b>: {external ? f(w, 'customer_name') : f(w, 'project_name')}
              </div>
              <div className="text-[11px] text-slate-500">
                Asked by {f(w, 'requested_by')} on {when(f(w, 'requested_at'))}
                {f(w, 'required_date') ? ` · needed by ${f(w, 'required_date')}` : ''}
                {f(w, 'material_note') ? ` · material: ${f(w, 'material_note')}` : ''}
              </div>
              {w.remarks && <div className="text-[11px] text-slate-500">Note: {w.remarks}</div>}
              {f(w, 'design_job_id') && <Link className="text-[11px] font-semibold text-crm-brand-700 underline" href={`/nesting/cutting?design=${f(w, 'design_job_id')}`}>See design</Link>}
              {f(w, 'decided_by') && (
                <div className="text-[11px] text-slate-500">
                  {w.status === 'rejected' ? 'Rejected' : 'Approved'} by {f(w, 'decided_by')} on {when(f(w, 'decided_at'))}
                  {f(w, 'reject_reason') ? ` — ${f(w, 'reject_reason')}` : ''}
                </div>
              )}
            </div>
            <span className={`px-2.5 py-1 rounded-lg border text-xs font-bold whitespace-nowrap ${status.cls}`}>{status.label}</span>
          </div>

          {(active || w.status === 'done') && (
            <div>
              <div className="text-[11px] font-semibold text-slate-600 mb-1">Cut {done} of {w.quantity}{f(w, 'done_by') ? ` · done by ${f(w, 'done_by')} on ${when(f(w, 'done_at'))}` : ''}</div>
              <ProgressBar value={(done / w.quantity) * 100} tone={w.status === 'done' ? 'green' : 'brand'} />
            </div>
          )}

          {uses.length > 0 && (
            <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
              {uses.map((u) => {
                const out = u.quantity - Number(f(u, 'returned_qty') || 0);
                return (
                  <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <b>{f(u, 'sheet_no')}</b> · {sheetSize(u)}
                      <div className="text-[11px] text-slate-500">
                        Taken {u.quantity}, returned {f(u, 'returned_qty') || 0}, used {f(u, 'used_qty')} · {u.by}
                        {u.offcuts?.length ? ` · left-over put back: ${u.offcuts.join(', ')}` : ''}
                      </div>
                    </div>
                    {w.status !== 'requested' && <button className={btnGhost} onClick={() => setDialog({ kind: 'return', work: w, use: u })}><Undo2 className="w-3.5 h-3.5" /> {out > 0 ? 'Put back / left-over' : 'Add left-over'}</button>}
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {w.status === 'requested' && decide && (
              <>
                <button className={btnPrimary} onClick={() => act(`works/${w.id}/accept/`, 'Work accepted')}><Check className="w-3.5 h-3.5" /> Approve</button>
                <button className={btnGhost} onClick={() => setDialog({ kind: 'reject', work: w })}><X className="w-3.5 h-3.5" /> Reject</button>
              </>
            )}
            {w.status === 'requested' && !decide && <span className="text-[11px] text-amber-700 font-semibold self-center">Waiting for {f(w, 'approver_name') || 'Pankajbhai / Admin'} to approve. Cutting starts after that.</span>}
            {setting && perms.edit !== false && (
              <>
                <button className={btnGhost} onClick={() => setDialog({ kind: 'take', work: w })}><Package className="w-3.5 h-3.5" /> Take plate</button>
                <button className={btnPrimary} disabled={!platesOut} title={platesOut ? '' : 'Take the plate first'} onClick={() => act(`works/${w.id}/submit/`, 'Sent for approval')}><Send className="w-3.5 h-3.5" /> Send for approval</button>
              </>
            )}
            {active && (
              <>
                <button className={btnGhost} onClick={() => window.confirm('Changing the plate needs approval again. Continue?') && act(`works/${w.id}/change/`, 'Take the new plate and send for approval again')}><Package className="w-3.5 h-3.5" /> Change plate</button>
                <button className={btnPrimary} disabled={!platesOut} title={platesOut ? '' : 'Use “Change plate” to take the plate first'} onClick={() => setDialog({ kind: 'done', work: w })}><Scissors className="w-3.5 h-3.5" /> Mark cutting done</button>
              </>
            )}
            {(setting || w.status === 'requested' || w.status === 'accepted') && !platesOut && (
              <button className={btnGhost} onClick={() => window.confirm('Cancel this work?') && act(`works/${w.id}/cancel/`, 'Work cancelled')}>Cancel work</button>
            )}
          </div>
        </div>
      </ERPModal>
    );
  };
  const viewed = viewId === null ? null : (works || []).find((w) => w.id === viewId);

  return (
    <>
      <Problem text={problem} />
      <ListFrame title="Nesting Work" columns={columns} data={shown} getKey={(w) => w.id} onRowClick={(w) => setViewId(w.id)}
        searchPlaceholder="Search work no., part, project…" isLoading={works === null}
        addLabel="New work" onAdd={openNew}
        extra={<ListTools value={tab} onChange={setTab} onRefresh={load}
          options={TABS.map(([key, label]) => [key, `${label} (${(works || []).filter((w) => inTab(w, key)).length})`])} />} />

      {viewed && detail(viewed)}
      {dialog?.kind === 'new' && <NewCuttingWork onClose={close} />}
      {dialog?.kind === 'take' && <TakeSheet work={dialog.work} sheets={sheets} onClose={close} />}
      {dialog?.kind === 'done' && <MarkDone work={dialog.work} onClose={close} />}
      {dialog?.kind === 'return' && <PutBack use={dialog.use} onClose={close} />}
      {dialog?.kind === 'reject' && <Reject work={dialog.work} onClose={close} />}
    </>
  );
}

function TakeSheet({ work, sheets, onClose }: { work: any; sheets: any[]; onClose: () => void }) {
  const [sheetId, setSheetId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const options = sheets.filter((s) => s.quantity > 0).map((s) => ({ value: String(s.id), label: `${f(s, 'sheet_no')} · ${sheetSize(s)} · ${s.quantity} in store` }));
  return (
    <FormModal title={`Take plate — ${work.number}`} onClose={onClose} onSave={() => api.post(`${NEST}/works/${work.id}/take/`, { sheetId, quantity })}>
      <div className="sm:col-span-2">
        <span className={labelCls}>Sheet from store *</span>
        <SearchableSelect placeholder="Type sheet no., material or thickness" value={sheetId} onChange={setSheetId} options={options} />
        {!options.length && <p className="text-[11px] text-amber-700 mt-1">No sheet in the store. Add sheets in the <Link className="underline" href="/nesting/store">Sheet Store</Link> first.</p>}
      </div>
      <Field label="Number of sheets *"><NumInput className={inputCls} type="number" min={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} /></Field>
    </FormModal>
  );
}

function MarkDone({ work, onClose }: { work: any; onClose: () => void }) {
  const left = work.quantity - Number(f(work, 'done_qty') || 0);
  const [quantity, setQuantity] = useState(String(left));
  return (
    <FormModal title={`Cutting done — ${work.number}`} onClose={onClose} onSave={() => api.post(`${NEST}/works/${work.id}/done/`, { quantity })}>
      <Field label={`How many are cut now? (${left} remaining) *`}><NumInput className={inputCls} type="number" min={1} max={left} value={quantity} onChange={(e) => setQuantity(e.target.value)} /></Field>
      <p className="text-[11px] text-slate-500 self-end">Production is informed of the cut quantity.</p>
    </FormModal>
  );
}

function PutBack({ use, onClose }: { use: any; onClose: () => void }) {
  const out = use.quantity - Number(f(use, 'returned_qty') || 0);
  const [v, setV] = useState({ quantity: '', offcutLengthMm: '', offcutWidthMm: '', offcutQuantity: '' });
  const num = (k: keyof typeof v, label: string) => (
    <Field label={label}><NumInput className={inputCls} type="number" min={0} value={v[k]} onChange={(e) => setV((p) => ({ ...p, [k]: e.target.value }))} /></Field>
  );
  return (
    <FormModal title={`Put back — ${f(use, 'sheet_no')}`} onClose={onClose} onSave={() => api.post(`${NEST}/uses/${use.id}/return/`, v)}>
      {num('quantity', `Full unused sheets returned (max ${out})`)}
      <p className="text-[11px] text-slate-500 self-end">Left-over (cut) piece, if any: it is added to the store as a new piece.</p>
      {num('offcutLengthMm', 'Left-over length (mm)')}
      {num('offcutWidthMm', 'Left-over width (mm)')}
      {num('offcutQuantity', 'Number of left-over pieces')}
    </FormModal>
  );
}

function Reject({ work, onClose }: { work: any; onClose: () => void }) {
  const [reason, setReason] = useState('');
  return (
    <FormModal title={`Reject — ${work.number}`} onClose={onClose} onSave={() => api.post(`${NEST}/works/${work.id}/reject/`, { reason })}>
      <Field label="Why is it rejected? *" wide><input className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
    </FormModal>
  );
}
