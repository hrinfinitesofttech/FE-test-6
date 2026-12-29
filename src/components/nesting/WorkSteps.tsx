'use client';

import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Hourglass, ListChecks, Play, Plus, Recycle, ShieldCheck, Square, Timer, Trash2, Upload, X } from 'lucide-react';
import { api } from '../../lib/apiClient';
import { Field, FormModal } from '../shared/listKit';
import { NumInput } from '@/components/ui/NumInput';
import { btnGhost, btnPrimary, inputCls } from '../shared/ui';
import { duration, f, NEST, nestPost } from '../shared/nesting';

/** The time now, ticking every second (for the cutting timer). */
export function useNow(active = true) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

/** ⏱ 12:35 since the plate went on the machine. */
export function RunTimer({ since, big = false }: { since: string; big?: boolean }) {
  const now = useNow(true);
  const seconds = (now - Date.parse(since)) / 1000;
  return (
    <span className={`inline-flex items-center gap-1 font-mono font-bold tabular-nums text-indigo-700 ${big ? 'text-lg' : 'text-xs'}`}
      title={`Started ${new Date(since).toLocaleTimeString('en-IN')}`}>
      <Timer className={big ? 'w-5 h-5 animate-pulse' : 'w-3.5 h-3.5 animate-pulse'} /> {duration(seconds)}
    </span>
  );
}

export type StepKey = 'toCut' | 'waiting' | 'approved' | 'cutting' | 'done';

/**
 * The 5 steps of cutting work, with how many parts are at each step. Click a step to see those parts.
 * 1 Design uploads parts → 2 Nesting selects parts + plate and sends for approval → 3 approval → 4 Start (timer) → 5 End.
 */
export function FlowGuide({ counts, approver, active, onPick }: {
  counts: Record<StepKey, number>; approver: string; active?: StepKey | ''; onPick?: (k: StepKey | '') => void;
}) {
  const steps: { key: StepKey; n: number; title: string; text: string; icon: any; tone: string }[] = [
    { key: 'toCut', n: 1, title: 'To cut', text: 'Uploaded by Design. Tick the parts and press “Send for approval”.', icon: Upload, tone: 'slate' },
    { key: 'waiting', n: 2, title: `With ${approver}`, text: 'Approver checks the drawings & images, then approves.', icon: Hourglass, tone: 'amber' },
    { key: 'approved', n: 3, title: 'Approved', text: 'Put the plate on the machine and press ▶ Start cutting.', icon: Check, tone: 'sky' },
    { key: 'cutting', n: 4, title: 'Cutting now', text: 'Timer running. When the machine stops press ■ End cutting.', icon: Timer, tone: 'indigo' },
    { key: 'done', n: 5, title: 'Done', text: 'Cut pieces go to Production. Design sees them as cut.', icon: CheckCircle2, tone: 'emerald' },
  ];
  const tones: Record<string, string> = {
    slate: 'border-slate-200 bg-white text-slate-700', amber: 'border-amber-200 bg-amber-50 text-amber-800',
    sky: 'border-sky-200 bg-sky-50 text-sky-800', indigo: 'border-indigo-200 bg-indigo-50 text-indigo-800',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  };
  // the outer box keeps the list from taking it for summary cards (those are hidden behind its Cards button):
  // the steps must always show
  return (
    <div data-flow-guide className="mb-3">
    <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
      {steps.map((s) => {
        const on = active === s.key;
        const Icon = s.icon;
        return (
          <button key={s.key} type="button" onClick={() => onPick?.(on ? '' : s.key)} disabled={!onPick}
            className={`text-left rounded-2xl border p-3 transition ${tones[s.tone]} ${on ? 'ring-2 ring-crm-brand-700 shadow-md' : 'hover:shadow-sm'} ${onPick ? 'cursor-pointer' : 'cursor-default'}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide">
                <span className="w-5 h-5 rounded-full bg-white/80 border border-current flex items-center justify-center text-[10px]">{s.n}</span>
                {s.title}
              </span>
              <Icon className="w-4 h-4 opacity-70" />
            </div>
            <div className="font-black mt-1 tabular-nums" style={{ fontSize: 24, lineHeight: '30px' }}>{counts[s.key]}</div>
            <div className="text-[11px] leading-snug opacity-80 mt-0.5">{s.text}</div>
          </button>
        );
      })}
    </div>
    </div>
  );
}

/** What a work is waiting for, and who may do it. */
export function workFacts(w: any, canApprove: boolean, perms: any) {
  const uses: any[] = w.uses || [];
  const platesOut = uses.some((u) => u.quantity > Number(f(u, 'returned_qty') || 0));
  const running = !!f(w, 'running_since');
  const approved = w.status === 'accepted' || w.status === 'cutting';
  const isSelf = !!f(w, 'is_self_request');
  const decide = !isSelf && (f(w, 'can_decide') ?? canApprove) && w.status === 'requested';
  return {
    platesOut, running, approved, decide, isSelf,
    canStart: approved && platesOut && !running && perms.edit !== false,
    canEnd: running && perms.edit !== false,
  };
}

/** The buttons for the next step of a work: Approve / Reject, ▶ Start cutting, ■ End cutting (with the timer). */
export function WorkStepButtons({ work, canApprove, perms, reload, onEnd, onReject, onCheck }: {
  work: any; canApprove: boolean; perms: any; reload: () => void; onEnd: (w: any) => void; onReject: (w: any) => void;
  onCheck?: (w: any) => void;
}) {
  const [busy, setBusy] = useState(false);
  const { decide, isSelf, canStart, canEnd, running } = workFacts(work, canApprove, perms);
  const act = async (action: string, done: string) => {
    setBusy(true);
    if (await nestPost(`works/${work.id}/${action}/`, {}, done)) reload();
    setBusy(false);
  };
  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {isSelf && work.status === 'requested' && (
        <>
          <span className="px-2 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-semibold whitespace-nowrap">
            Awaiting another approver
          </span>
          <button
            type="button"
            className={btnGhost}
            disabled={busy}
            onClick={() => {
              if (!window.confirm(`Withdraw ${work.number}? The plate will return to the Sheet Store and its parts can be selected again.`)) return;
              act('cancel', `${work.number} withdrawn — plate returned to Sheet Store`);
            }}
            title="Withdraw this approval request and return the held plate to Sheet Store"
          >
            <X className="w-3.5 h-3.5 text-rose-600" /> Withdraw
          </button>
        </>
      )}
      {decide && (
        <>
          <button
            className={btnPrimary}
            disabled={busy || !onCheck}
            onClick={() => onCheck?.(work)}
            title="Review drawing / specifications and add approval remarks"
          >
            <ShieldCheck className="w-3.5 h-3.5" /> Check &amp; approve
          </button>
          <button className={btnGhost} disabled={busy} onClick={() => onReject(work)}><X className="w-3.5 h-3.5" /> Reject</button>
        </>
      )}
      {canStart && (
        <button className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          disabled={busy} title="The plate is on the machine: start the timer"
          onClick={() => act('start', `${work.number}: cutting started — timer running`)}>
          <Play className="w-3.5 h-3.5 fill-current" /> {Number(f(work, 'done_qty') || 0) > 0 ? 'Start next plate' : 'Start cutting'}
        </button>
      )}
      {running && <RunTimer since={f(work, 'running_since')} />}
      {canEnd && (
        <button className="h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          title="The machine stopped: stop the timer and enter what is cut" onClick={() => onEnd(work)}>
          <Square className="w-3 h-3 fill-current" /> End cutting
        </button>
      )}
    </div>
  );
}

/** ■ End cutting: the timer stops; how many pieces of each part were cut, and what goes back into the store. */
export function EndCutting({ work, onClose }: { work: any; onClose: () => void }) {
  const lines: any[] = work.lines || [];
  const leftOf = (l: any) => l.quantity - Number(f(l, 'done_qty') || 0);
  const [cut, setCut] = useState<Record<string, string>>(() => Object.fromEntries(lines.map((l) => [l.id, String(leftOf(l))])));
  const workLeft = work.quantity - Number(f(work, 'done_qty') || 0);
  const [quantity, setQuantity] = useState(String(workLeft));
  const [returned, setReturned] = useState('');
  const blank = { lengthMm: '', widthMm: '', quantity: '' };
  const [pieces, setPieces] = useState([blank]);
  const set = (i: number, k: keyof typeof blank, v: string) => setPieces((rows) => rows.map((r, n) => (n === i ? { ...r, [k]: v } : r)));
  const running = f(work, 'running_since');

  const save = () => api.post(`${NEST}/works/${work.id}/${running ? 'end' : 'done'}/`, {
    ...(lines.length ? { parts: lines.map((l) => ({ lineId: l.id, quantity: Number(cut[l.id]) || 0 })) } : { quantity: Number(quantity) || 0 }),
    returned, offcuts: pieces,
  });

  return (
    <FormModal title={`End cutting — ${work.number}`} onClose={onClose} onSave={save}>
      <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-2 text-xs p-3 rounded-xl bg-indigo-50 border border-indigo-200">
        <span>Plate on the machine: <b>{(work.uses || []).filter((u: any) => u.quantity > Number(f(u, 'returned_qty') || 0)).map((u: any) => f(u, 'sheet_no')).join(', ') || '—'}</b></span>
        {running && <span className="flex items-center gap-2">Cutting time <RunTimer since={running} /></span>}
      </div>

      {lines.length ? (
        <div className="sm:col-span-2 lg:col-span-3">
          <div className="text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1.5"><ListChecks className="w-3.5 h-3.5" /> Pieces cut on this plate</div>
          <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
            {lines.map((l) => (
              <div key={l.id} className="grid grid-cols-[1fr_auto_120px] items-center gap-3 px-3 py-2 text-xs">
                <div className="min-w-0"><b>{f(l, 'part_no')}</b> {f(l, 'part_name')}
                  <div className="text-[11px] text-slate-500">{Number(f(l, 'done_qty') || 0)} of {l.quantity} cut before</div></div>
                <span className="text-[11px] text-slate-500">{leftOf(l)} left</span>
                <NumInput className={inputCls} type="number" min={0} max={leftOf(l)} value={cut[l.id] ?? ''}
                  onChange={(e) => setCut((c) => ({ ...c, [l.id]: e.target.value }))} aria-label={`Pieces of ${f(l, 'part_no')} cut`} />
              </div>
            ))}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Write 0 for a part not cut on this plate: it stays for the next plate (press ▶ Start next plate).</p>
        </div>
      ) : (
        <Field label={`Pieces cut (${workLeft} left) *`}><NumInput className={inputCls} type="number" min={0} max={workLeft} value={quantity} onChange={(e) => setQuantity(e.target.value)} /></Field>
      )}

      <Field label="Unused full sheets to put back"><NumInput className={inputCls} type="number" min={0} value={returned} onChange={(e) => setReturned(e.target.value)} placeholder="0" /></Field>

      <div className="sm:col-span-2 lg:col-span-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800"><Recycle className="w-4 h-4" /> Reusable left-over pieces</div>
        <p className="text-[11px] text-slate-600">Pieces left after cutting that can be used again go into the Sheet Store. Leave it empty if nothing is left.</p>
        {pieces.map((r, i) => (
          <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 items-end">
            <Field label="Length (mm)"><NumInput className={inputCls} type="number" min={0} step="any" value={r.lengthMm} onChange={(e) => set(i, 'lengthMm', e.target.value)} /></Field>
            <Field label="Width (mm)"><NumInput className={inputCls} type="number" min={0} step="any" value={r.widthMm} onChange={(e) => set(i, 'widthMm', e.target.value)} /></Field>
            <Field label="Pieces"><NumInput className={inputCls} type="number" min={0} value={r.quantity} onChange={(e) => set(i, 'quantity', e.target.value)} /></Field>
            <button type="button" className={btnGhost} aria-label="Remove row" title="Remove row" disabled={pieces.length === 1}
              onClick={() => setPieces((rows) => rows.filter((_, n) => n !== i))}><Trash2 className="w-3.5 h-3.5" /></button>
          </div>
        ))}
        <button type="button" className={btnGhost} onClick={() => setPieces((rows) => [...rows, blank])}><Plus className="w-3.5 h-3.5" /> Another size</button>
      </div>
    </FormModal>
  );
}

export function RejectWork({ work, onClose }: { work: any; onClose: () => void }) {
  const [reason, setReason] = useState('');
  return (
    <FormModal title={`Reject — ${work.number}`} onClose={onClose} onSave={() => api.post(`${NEST}/works/${work.id}/reject/`, { reason })}>
      <div className="sm:col-span-2 lg:col-span-3 text-xs p-3 rounded-xl bg-rose-50 border border-rose-200">
        The plate goes back to the Sheet Store and the parts can be chosen again.
      </div>
      <Field label="Why is it rejected? *" wide><input className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus /></Field>
    </FormModal>
  );
}

