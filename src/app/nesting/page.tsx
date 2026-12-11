'use client';

import { usePagePerms } from '@/lib/usePagePerms';
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Package, Plus, RefreshCw, Scissors, Undo2, X } from 'lucide-react';
import { api } from '../../lib/apiClient';
import { useERP } from '../../context/ERPContext';
import SearchableSelect from '../../components/common/SearchableSelect';
import { FormModal, Field } from '../../components/shared/listKit';
import { btnGhost, btnPrimary, cardCls, errText, inputCls, labelCls, ProgressBar } from '../../components/shared/ui';
import { f, NEST, nestGet, nestPost, sheetSize, WORK_STATUS, when } from '../../components/shared/nesting';
import { NumInput } from '@/components/ui/NumInput';
import { UmaLoader } from '@/components/common/UmaLoader';

const OPEN = ['requested', 'accepted', 'cutting'];
const TABS: [string, string][] = [['open', 'Open'], ['requested', 'Waiting approval'], ['cutting', 'Cutting'], ['done', 'Done'], ['all', 'All']];

export default function NestingWorkPage() {
  const [works, setWorks] = useState<any[] | null>(null);
  const [canApprove, setCanApprove] = useState(false);
  const [sheets, setSheets] = useState<any[]>([]);
  const [problem, setProblem] = useState('');
  const [tab, setTab] = useState('open');
  const [dialog, setDialog] = useState<{ kind: 'new' | 'take' | 'done' | 'return' | 'reject'; work?: any; use?: any } | null>(null);

  const perms = usePagePerms();
  useEffect(() => {
    if (perms.create && new URLSearchParams(window.location.search).get('new') === '1') {
      window.history.replaceState(window.history.state, '', window.location.pathname);
      setDialog({ kind: 'new' });
    }
  }, [perms.create]);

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

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-[color:var(--crm-text-primary)]">Nesting Work</h1>
          <p className="text-xs text-[color:var(--crm-text-secondary)]">Add a cutting work, get it accepted, take sheets, cut and mark it done.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className={btnGhost} onClick={load}><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
          <Link className={btnGhost} href="/nesting/store"><Package className="w-3.5 h-3.5" /> Sheet Store</Link>
          {perms.create && <button className={btnPrimary} onClick={() => setDialog({ kind: 'new' })}><Plus className="w-3.5 h-3.5" /> New Work</button>}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${tab === key ? 'bg-crm-brand-700 text-white border-transparent' : 'bg-white border-[color:var(--crm-border-default)]'}`}>
            {label} ({(works || []).filter((w) => inTab(w, key)).length})
          </button>
        ))}
      </div>

      {problem && <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 p-3 rounded-xl">{problem}</p>}
      {works === null && <UmaLoader variant="block" />}
      {works && !shown.length && !problem && <p className={`${cardCls} text-xs text-slate-500 p-6 text-center`}>No work here. Press “New Work” to add one.</p>}

      {shown.map((w) => {
        const status = WORK_STATUS[w.status] || { label: w.status, cls: '' };
        const done = Number(f(w, 'done_qty') || 0);
        const external = f(w, 'project_type') === 'external';
        const uses: any[] = w.uses || [];
        const active = w.status === 'accepted' || w.status === 'cutting';
        return (
          <div key={w.id} className={`${cardCls} p-4 space-y-3`}>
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
                {f(w, 'decided_by') && (
                  <div className="text-[11px] text-slate-500">
                    {w.status === 'rejected' ? 'Rejected' : 'Accepted'} by {f(w, 'decided_by')} on {when(f(w, 'decided_at'))}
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
                      <button className={btnGhost} onClick={() => setDialog({ kind: 'return', work: w, use: u })}><Undo2 className="w-3.5 h-3.5" /> {out > 0 ? 'Put back / left-over' : 'Add left-over'}</button>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {w.status === 'requested' && canApprove && (
                <>
                  <button className={btnPrimary} onClick={() => act(`works/${w.id}/accept/`, 'Work accepted')}><Check className="w-3.5 h-3.5" /> Accept</button>
                  <button className={btnGhost} onClick={() => setDialog({ kind: 'reject', work: w })}><X className="w-3.5 h-3.5" /> Reject</button>
                </>
              )}
              {w.status === 'requested' && !canApprove && <span className="text-[11px] text-amber-700 font-semibold self-center">Cutting can start after Pankajbhai / Admin accepts.</span>}
              {active && (
                <>
                  <button className={btnGhost} onClick={() => setDialog({ kind: 'take', work: w })}><Package className="w-3.5 h-3.5" /> Take sheet</button>
                  <button className={btnPrimary} onClick={() => setDialog({ kind: 'done', work: w })}><Scissors className="w-3.5 h-3.5" /> Mark cutting done</button>
                </>
              )}
              {(w.status === 'requested' || (w.status === 'accepted' && !uses.length)) && (
                <button className={btnGhost} onClick={() => window.confirm('Cancel this work?') && act(`works/${w.id}/cancel/`, 'Work cancelled')}>Cancel work</button>
              )}
            </div>
          </div>
        );
      })}

      {dialog?.kind === 'new' && <NewWork onClose={close} />}
      {dialog?.kind === 'take' && <TakeSheet work={dialog.work} sheets={sheets} onClose={close} />}
      {dialog?.kind === 'done' && <MarkDone work={dialog.work} onClose={close} />}
      {dialog?.kind === 'return' && <PutBack use={dialog.use} onClose={close} />}
      {dialog?.kind === 'reject' && <Reject work={dialog.work} onClose={close} />}
    </div>
  );
}

function NewWork({ onClose }: { onClose: () => void }) {
  const { projectJobs, customers } = useERP();
  const [v, setV] = useState({ projectType: 'internal', projectId: '', projectName: '', customerName: '', taskName: '', quantity: '', materialNote: '', requiredDate: '', remarks: '' });
  const set = (k: keyof typeof v, value: string) => setV((p) => ({ ...p, [k]: value }));
  const projects = (projectJobs || []).map((p: any) => ({
    value: String(p.id),
    label: [p.projectNumber || p.jobNumber || p.id, p.productName, p.customerName].filter(Boolean).join(' · '),
  }));
  return (
    <FormModal title="New cutting work" onClose={onClose} onSave={() => api.post(`${NEST}/works/`, { ...v, quantity: v.quantity || 0 })}>
      <Field label="Project type *">
        <select className={inputCls} value={v.projectType} onChange={(e) => setV((p) => ({ ...p, projectType: e.target.value, projectId: '', projectName: '', customerName: '' }))}>
          <option value="internal">Internal project</option>
          <option value="external">External project (outside customer)</option>
        </select>
      </Field>
      {v.projectType === 'internal' ? (
        <div>
          <span className={labelCls}>Project *</span>
          <SearchableSelect placeholder="Type to search a project" value={v.projectId} options={projects}
            onChange={(id) => setV((p) => ({ ...p, projectId: id, projectName: projects.find((o) => o.value === id)?.label || '' }))} />
        </div>
      ) : (
        <Field label="Customer name *">
          <input className={inputCls} list="nest-customers" value={v.customerName} onChange={(e) => set('customerName', e.target.value)} placeholder="Type the customer name" />
          <datalist id="nest-customers">{(customers || []).map((c: any) => <option key={c.id} value={c.companyName} />)}</datalist>
        </Field>
      )}
      <Field label="What has to be cut (part / shape) *"><input className={inputCls} value={v.taskName} onChange={(e) => set('taskName', e.target.value)} placeholder="e.g. Flange ring" /></Field>
      <Field label="Quantity *"><NumInput className={inputCls} type="number" min={1} value={v.quantity} onChange={(e) => set('quantity', e.target.value)} /></Field>
      <Field label="Material / thickness needed"><input className={inputCls} value={v.materialNote} onChange={(e) => set('materialNote', e.target.value)} placeholder="e.g. SS 304, 3 mm" /></Field>
      <Field label="Needed by"><input className={inputCls} type="date" value={v.requiredDate} onChange={(e) => set('requiredDate', e.target.value)} /></Field>
      <Field label="Remarks" wide><textarea className={inputCls} rows={2} value={v.remarks} onChange={(e) => set('remarks', e.target.value)} /></Field>
    </FormModal>
  );
}

function TakeSheet({ work, sheets, onClose }: { work: any; sheets: any[]; onClose: () => void }) {
  const [sheetId, setSheetId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const options = sheets.filter((s) => s.quantity > 0).map((s) => ({ value: String(s.id), label: `${f(s, 'sheet_no')} · ${sheetSize(s)} · ${s.quantity} in store` }));
  return (
    <FormModal title={`Take sheet — ${work.number}`} onClose={onClose} onSave={() => api.post(`${NEST}/works/${work.id}/take/`, { sheetId, quantity })}>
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
