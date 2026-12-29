'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Check, Eye, Package, Pencil, Send, Timer, Trash2, Undo2, X } from 'lucide-react';
import { api } from '../../lib/apiClient';
import { toast } from '../../context/ToastContext';
import { EditCuttingWork } from '../shared/NewCuttingWork';
import SearchableSelect from '../common/SearchableSelect';
import { FormModal, Field } from '../shared/listKit';
import { ListFrame, type ListColumn } from '../list/ListFrame';
import { ListTools } from '../shared/nestingList';
import { ERPModal } from '../ui/ERPModal';
import { btnGhost, btnPrimary, errText, inputCls, labelCls, ProgressBar } from '../shared/ui';
import { duration, durationWords, f, NEST, nestPost, sheetChoices, sheetLabel, sheetRuleNote, sheetSize, when, workStatus } from '../shared/nesting';
import { RunTimer, WorkStepButtons } from './WorkSteps';
import { NumInput } from '@/components/ui/NumInput';
import { useProjectNo, UtfNo } from '../list/utfColumn';

const OPEN = ['planning', 'rejected', 'requested', 'accepted', 'cutting'];
const TABS: [string, string][] = [['open', 'Open'], ['requested', 'Waiting approval'], ['approved', 'Approved — to start'], ['running', 'Cutting now'], ['planning', 'Plate being set'], ['done', 'Done'], ['all', 'All']];

/**
 * Every cutting work, one row per plate request: parts chosen in a project, or made with "Create new cutting"
 * (Internal or External project). Approve / Reject, ▶ Start cutting (timer), ■ End cutting, and what goes back to the store.
 */
export function CuttingWorks({ works, sheets, canApprove, perms, reload, header, onCreate, onEnd, onReject, onCheck }: {
  works: any[] | null; sheets: any[]; canApprove: boolean; perms: any; reload: () => void; header: React.ReactNode; onCreate: () => void;
  onEnd: (w: any) => void; onReject: (w: any) => void; onCheck?: (w: any) => void;
}) {
  const [tab, setTab] = useState('open');
  const [dialog, setDialog] = useState<{ kind: 'take' | 'return' | 'edit'; work?: any; use?: any } | null>(null);
  const [viewId, setViewId] = useState<any>(null);
  const projectNo = useProjectNo();

  const inTab = (w: any, key: string) => (key === 'all' ? true : key === 'open' ? OPEN.includes(w.status)
    : key === 'running' ? !!f(w, 'running_since')
      : key === 'approved' ? ['accepted', 'cutting'].includes(w.status) && !f(w, 'running_since')
        : key === 'planning' ? ['planning', 'rejected'].includes(w.status) : w.status === key);
  const shown = (works || []).filter((w) => inTab(w, tab));
  const act = async (path: string, done: string) => { if (await nestPost(path, {}, done)) reload(); };
  const close = () => { setDialog(null); reload(); };
  const remove = async (w: any) => {
    if (!window.confirm(`Delete ${w.number}? This cannot be undone.`)) return;
    try {
      await api.delete(`${NEST}/works/${w.id}/`);
      toast.success(`${w.number} deleted`);
      setViewId(null);
      reload();
    } catch (e: any) {
      toast.error(errText(e));
    }
  };

  const facts = (w: any) => {
    const status = workStatus(w);
    const done = Number(f(w, 'done_qty') || 0);
    const external = f(w, 'project_type') === 'external';
    const uses: any[] = w.uses || [];
    const active = w.status === 'accepted' || w.status === 'cutting';
    const setting = w.status === 'planning' || w.status === 'rejected';
    const decide = f(w, 'can_decide') ?? canApprove;
    const platesOut = uses.some((u) => u.quantity > Number(f(u, 'returned_qty') || 0));
    const editable = !['done', 'cancelled'].includes(w.status) && perms.edit !== false;
    const deletable = !platesOut && !done && !['done', 'cutting'].includes(w.status) && perms.delete !== false;
    return { status, done, external, uses, active, setting, decide, platesOut, editable, deletable };
  };

  /** The one step a work is waiting for, shown in its row. */
  const nextStep = (w: any) => {
    const { setting, platesOut } = facts(w);
    if (setting && perms.edit !== false && !(w.status === 'rejected' && (w.lines || []).length)) {
      return platesOut
        ? <button className={btnPrimary} onClick={() => act(`works/${w.id}/submit/`, 'Sent for approval')}><Send className="w-3.5 h-3.5" /> Send for approval</button>
        : <button className={btnPrimary} onClick={() => setDialog({ kind: 'take', work: w })}><Package className="w-3.5 h-3.5" /> Take plate</button>;
    }
    return <WorkStepButtons work={w} canApprove={canApprove} perms={perms} reload={reload} onEnd={onEnd} onReject={onReject} onCheck={onCheck} />;
  };

  const utf = (w: any) => projectNo(f(w, 'project_id'), f(w, 'project_name'));
  const customerSheets = (w: any) => (w.uses || []).filter((u: any) => f(u, 'customer_name')).length;
  const columns: ListColumn<any>[] = [
    { key: 'utfNo', header: 'UTF no.', exportValue: (w) => utf(w) || (facts(w).external ? 'External' : ''), render: (w) => (
      utf(w) ? <UtfNo value={utf(w)} /> : <span className="text-[11px] font-semibold text-violet-700">{facts(w).external ? 'External' : '—'}</span>) },
    { key: 'number', header: 'Work no.', render: (w) => <button className="font-semibold text-crm-brand-700 hover:underline cursor-pointer" onClick={() => setViewId(w.id)}>{w.number}</button> },
    { key: 'customer', header: 'Customer', exportValue: (w) => f(w, 'customer_name'), render: (w) => (
      <div>
        <div className="font-semibold">{f(w, 'customer_name') || '—'}</div>
        {facts(w).external && f(w, 'project_name') && <div className="text-[11px] text-slate-500">{f(w, 'project_name')}</div>}
      </div>) },
    { key: 'task', header: 'What to cut', exportValue: (w) => f(w, 'task_name'), render: (w) => (
      <div className="max-w-[260px]">
        <div className="truncate" title={f(w, 'task_name')}>{f(w, 'task_name')}</div>
        {(w.lines || []).length > 1 && <div className="text-[10px] text-slate-500 truncate">{(w.lines || []).map((l: any) => `${f(l, 'part_no')}×${l.quantity}`).join(', ')}</div>}
      </div>) },
    { key: 'cut', header: 'Cut / qty', exportValue: (w) => `${Number(f(w, 'done_qty') || 0)} / ${w.quantity}`, render: (w) => `${Number(f(w, 'done_qty') || 0)} / ${w.quantity}` },
    { key: 'sheet', header: 'Sheet', exportValue: (w) => (w.uses || []).map((u: any) => f(u, 'sheet_no')).join(', '), render: (w) => (
      <div className="text-[11px]">
        {(w.uses || []).length ? (w.uses || []).map((u: any) => f(u, 'sheet_no')).join(', ') : <span className="text-slate-400">Not taken</span>}
        {customerSheets(w) > 0 && <div className="font-semibold text-violet-700">Customer material</div>}
      </div>) },
    { key: 'time', header: 'Cutting time', exportValue: (w) => durationWords(Number(f(w, 'cut_seconds') || 0)), render: (w) => (
      f(w, 'running_since') ? <RunTimer since={f(w, 'running_since')} />
        : Number(f(w, 'cut_seconds') || 0) ? <span className="text-[11px] font-semibold">{durationWords(Number(f(w, 'cut_seconds')))}</span> : <span className="text-slate-300">—</span>) },
    { key: 'requiredDate', header: 'Needed by', exportValue: (w) => f(w, 'required_date') || '', render: (w) => f(w, 'required_date') || '—' },
    { key: 'status', header: 'Status', exportValue: (w) => facts(w).status.label, render: (w) => <span className={`px-2.5 py-1 rounded-lg border text-xs font-bold whitespace-nowrap ${facts(w).status.cls}`}>{facts(w).status.label}</span> },
    { key: 'actions', header: 'Actions', isActions: true, render: (w) => (
      <div className="flex items-center justify-end gap-1.5">
        {nextStep(w)}
        <button className={btnGhost} onClick={() => setViewId(w.id)} title="View" aria-label="View"><Eye className="w-3.5 h-3.5" /></button>
        {facts(w).editable && <button className={btnGhost} onClick={() => setDialog({ kind: 'edit', work: w })} title="Edit" aria-label="Edit"><Pencil className="w-3.5 h-3.5" /></button>}
        {facts(w).deletable && <button className={btnGhost} onClick={() => remove(w)} title="Delete" aria-label="Delete"><Trash2 className="w-3.5 h-3.5 text-rose-600" /></button>}
      </div>) },
  ];

  const detail = (w: any) => {
    const { status, done, external, uses, active, setting, decide, platesOut, editable, deletable } = facts(w);
    return (
      <ERPModal isOpen onClose={() => setViewId(null)} size="4xl" title={`${w.number} — ${f(w, 'task_name')}`}>
        <div className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-bold text-[color:var(--crm-text-primary)]">{f(w, 'task_name')} <span className="font-normal text-slate-500">× {w.quantity}</span></div>
              <div className="text-xs text-slate-600">
                {utf(w) && <><b className="text-crm-brand-700">{utf(w)}</b> · </>}
                <b>{external ? 'External' : 'Internal'}</b>: {f(w, 'customer_name')}{f(w, 'project_name') ? ` · ${f(w, 'project_name')}` : ''}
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

          {(w.lines || []).length > 0 && (
            <div className="border border-slate-200 rounded-xl">
              <div className="px-3 py-1.5 text-[11px] font-bold text-slate-600 border-b border-slate-100">Parts on this plate</div>
              <div className="divide-y divide-slate-100">
                {(w.lines || []).map((l: any) => (
                  <div key={l.id} className="grid grid-cols-[1fr_auto] items-center gap-3 px-3 py-1.5 text-xs">
                    <span><b>{f(l, 'part_no')}</b> {f(l, 'part_name')}{l.material ? ` · ${l.material}` : ''}{f(l, 'thickness_mm') != null ? ` ${f(l, 'thickness_mm')} mm` : ''}</span>
                    <span className={`tabular-nums font-semibold ${Number(f(l, 'done_qty')) >= l.quantity ? 'text-emerald-700' : ''}`}>{Number(f(l, 'done_qty') || 0)} / {l.quantity} cut</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(w.runs || []).length > 0 && (
            <div className="border border-indigo-200 bg-indigo-50/40 rounded-xl">
              <div className="px-3 py-1.5 text-[11px] font-bold text-indigo-800 border-b border-indigo-100 flex items-center gap-1.5">
                <Timer className="w-3.5 h-3.5" /> Cutting time · total {durationWords(Number(f(w, 'cut_seconds') || 0))}
              </div>
              <div className="divide-y divide-indigo-100">
                {(w.runs || []).map((r: any, i: number) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-xs">
                    <span><b>Plate {i + 1}</b> · {r.plate || '—'} · started {when(f(r, 'started_at'))} by {f(r, 'started_by')}</span>
                    {f(r, 'ended_at')
                      ? <span className="font-mono font-bold">{duration(r.seconds)} · {f(r, 'cut_qty')} pcs</span>
                      : <RunTimer since={f(r, 'started_at')} />}
                  </div>
                ))}
              </div>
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
                      {f(u, 'customer_name') && <span className="ml-1.5 px-1.5 py-0.5 rounded bg-violet-100 text-violet-800 text-[10px] font-bold">Customer material · {f(u, 'customer_name')}</span>}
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
            <WorkStepButtons work={w} canApprove={canApprove} perms={perms} reload={reload} onEnd={onEnd} onReject={onReject} onCheck={onCheck} />
            {w.status === 'requested' && !decide && <span className="text-[11px] text-amber-700 font-semibold self-center">Waiting for {f(w, 'approver_name') || 'the admin'} to approve. Cutting starts after that.</span>}
            {setting && perms.edit !== false && !(w.status === 'rejected' && (w.lines || []).length) && (
              <>
                <button className={btnGhost} onClick={() => setDialog({ kind: 'take', work: w })}><Package className="w-3.5 h-3.5" /> Take plate</button>
                <button className={btnPrimary} disabled={!platesOut} title={platesOut ? '' : 'Take the plate first'} onClick={() => act(`works/${w.id}/submit/`, 'Sent for approval')}><Send className="w-3.5 h-3.5" /> Send for approval</button>
              </>
            )}
            {w.status === 'rejected' && (w.lines || []).length > 0 && <span className="text-[11px] text-rose-700 font-semibold self-center">Rejected: the plate is back in the store. Select the parts again in the project.</span>}
            {active && !f(w, 'running_since') && (
              <button className={btnGhost} onClick={() => window.confirm('Changing the plate needs approval again. Continue?') && act(`works/${w.id}/change/`, 'Take the new plate and send for approval again')}><Package className="w-3.5 h-3.5" /> Change plate</button>
            )}
            {editable && <button className={btnGhost} onClick={() => setDialog({ kind: 'edit', work: w })}><Pencil className="w-3.5 h-3.5" /> Edit</button>}
            {(((setting || w.status === 'accepted') && !platesOut) || w.status === 'requested') && (
              <button className={btnGhost} onClick={() => window.confirm(w.status === 'requested' && platesOut ? `Withdraw ${w.number} and return its plate to the Sheet Store?` : 'Cancel this work?') && act(`works/${w.id}/cancel/`, w.status === 'requested' && platesOut ? 'Request withdrawn — plate returned to Sheet Store' : 'Work cancelled')}>
                {w.status === 'requested' && platesOut ? 'Withdraw & return plate' : 'Cancel work'}
              </button>
            )}
            {deletable && <button className={btnGhost} onClick={() => remove(w)}><Trash2 className="w-3.5 h-3.5 text-rose-600" /> Delete</button>}
            {!deletable && platesOut && !done && <span className="text-[11px] text-slate-500 self-center">To delete, put the plate back first.</span>}
          </div>
        </div>
      </ERPModal>
    );
  };
  const viewed = viewId === null ? null : (works || []).find((w) => w.id === viewId);

  return (
    <>
      <ListFrame key="works" title="Cutting Works" columns={columns} data={shown} getKey={(w) => w.id} onRowClick={(w) => setViewId(w.id)}
        searchPlaceholder="Search work no., customer, UTF no.…" isLoading={works === null}
        addLabel={perms.create === false ? undefined : 'Create new cutting'} onAdd={perms.create === false ? undefined : onCreate}
        extra={<>{header}<ListTools value={tab} onChange={setTab} onRefresh={reload}
          options={TABS.map(([key, label]) => [key, `${label} (${(works || []).filter((w) => inTab(w, key)).length})`])} /></>} />

      {viewed && detail(viewed)}
      {dialog?.kind === 'take' && <TakeSheet work={dialog.work} sheets={sheets} onClose={close} />}
      {dialog?.kind === 'return' && <PutBack use={dialog.use} onClose={close} />}
      {dialog?.kind === 'edit' && <EditCuttingWork work={dialog.work} onClose={close} />}
    </>
  );
}

function TakeSheet({ work, sheets, onClose }: { work: any; sheets: any[]; onClose: () => void }) {
  const [sheetId, setSheetId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const customer = f(work, 'customer_name') || '';
  const choice = sheetChoices(sheets, customer);
  const options = choice.usable.map((s) => ({ value: String(s.id), label: sheetLabel(s) }));
  const note = sheetRuleNote(customer, choice.own, choice.held);
  return (
    <FormModal title={`Take plate — ${work.number}`} onClose={onClose} onSave={() => api.post(`${NEST}/works/${work.id}/take/`, { sheetId, quantity })}>
      <div className="sm:col-span-2">
        <span className={labelCls}>Sheet from store *</span>
        <SearchableSelect placeholder="Type sheet no., material or thickness" value={sheetId} onChange={setSheetId} options={options} />
        {note && <p className="text-[11px] text-emerald-700 mt-1">{note}</p>}
        {!options.length && <p className="text-[11px] text-amber-700 mt-1">No usable sheet in the store. Add sheets in the <Link className="underline" href="/nesting/store">Sheet Store</Link> first.</p>}
      </div>
      <Field label="Number of sheets *"><NumInput className={inputCls} type="number" min={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} /></Field>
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
      <p className="text-[11px] text-slate-500 self-end">
        Left-over (cut) piece, if any: it is added to the store as a new piece{f(use, 'customer_name') ? `, still ${f(use, 'customer_name')}'s material` : ''}.
      </p>
      {num('offcutLengthMm', 'Left-over length (mm)')}
      {num('offcutWidthMm', 'Left-over width (mm)')}
      {num('offcutQuantity', 'Number of left-over pieces')}
    </FormModal>
  );
}
