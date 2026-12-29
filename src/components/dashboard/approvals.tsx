'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, Eye, X } from 'lucide-react';
import { api, request } from '../../lib/apiClient';
import { toast } from '../../context/ToastContext';
import { btnGhost, btnPrimary, errText, inputCls } from '../shared/ui';
import { f } from '../shared/nesting';
import { usePoll } from '../../lib/usePoll';

const CHANGED = 'uma-approvals-changed';

/** What is waiting for the signed-in user's decision (the server decides whose list it is). */
export function useApprovals() {
  const [items, setItems] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [isApprover, setIsApprover] = useState(false);

  const load = useCallback(async () => {
    try {
      const data: any = await request<any>('/approvals-inbox/', { method: 'GET' }, true);
      setItems(data?.items || []);
      setHistory(data?.history || []);
      setIsApprover(!!f(data, 'is_approver'));
    } catch {
      /* stays hidden if the server cannot be reached */
    }
  }, []);

  usePoll(load, 30000);   // not while the tab is hidden
  useEffect(() => {
    window.addEventListener(CHANGED, load); // a decision made in the other box refreshes this one
    return () => window.removeEventListener(CHANGED, load);
  }, [load]);

  return { items, history, isApprover, load };
}

/** One request with Accept / Reject. The reject reason is typed in the row itself. */
export function ApprovalRow({ item }: { item: any }) {
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');

  const send = async (url: string, body: object, done: string) => {
    setBusy(true);
    try {
      await api.decide(url, body);
      toast.success(done);
      window.dispatchEvent(new Event(CHANGED));
    } catch (e: any) {
      toast.error(errText(e));
    }
    setBusy(false);
  };

  const reject = (e: React.FormEvent) => {
    e.preventDefault();
    const why = reason.trim();
    if (!why) return;
    send(item.reject, { reason: why, remarks: why, rejectionReason: why, rejectedReason: why, notes: why }, `Rejected: ${item.title}`);
  };

  const confirmAccept = () => {
    const details = [item.ref, item.date, item.detail].filter(Boolean).join(' · ');
    toast.confirm({
      title: `Confirm ${item.label || 'Approval'}`,
      message: `Are you sure you want to accept "${item.title}"${details ? ` (${details})` : ''}? This action cannot be undone.`,
      confirmText: 'Yes, Accept',
      cancelText: 'Cancel',
      variant: 'warning',
      onConfirm: () => {
        send(item.approve, {}, `Accepted: ${item.title}`);
      },
    });
  };

  return (
    <div className="px-3 py-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1" title={item.detail}>
          <div className="text-xs font-semibold truncate text-[color:var(--crm-text-primary)]">{item.title}</div>
          <div className="text-[11px] text-slate-500 truncate">
            <span className="font-semibold text-crm-brand-700">{item.label}</span> · {item.ref}
            {item.date ? ` · ${item.date}` : ''}{item.detail ? ` · ${item.detail}` : ''}
          </div>
        </div>
        <div className="flex gap-1.5 flex-shrink-0">
          {item.approve && f(item, 'open_url') && (
            <a href={f(item, 'open_url')} className={btnGhost} aria-label="Review record" title="Review full record before deciding">
              <Eye className="w-3.5 h-3.5" /> <span className="hidden sm:inline">View</span>
            </a>
          )}
          {item.approve ? (
            <button type="button" className={btnPrimary} disabled={busy} onClick={confirmAccept} aria-label="Accept">
              <Check className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Accept</span>
            </button>
          ) : f(item, 'open_url') ? (
            // has to be looked at first (e.g. the drawings of a cutting plate): opens its page
            <a href={f(item, 'open_url')} className={btnPrimary} aria-label="Check and approve">
              <Eye className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Check &amp; approve</span>
            </a>
          ) : null}
          {item.reject && (
            <button type="button" className={btnGhost} disabled={busy} onClick={() => setRejecting((r) => !r)} aria-label="Reject">
              <X className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Reject</span>
            </button>
          )}
        </div>
      </div>
      {rejecting && (
        <form onSubmit={reject} className="flex gap-1.5 mt-1.5">
          <input autoFocus required className={`${inputCls} flex-1 min-w-0`} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is it rejected?" />
          <button type="submit" className={btnPrimary} disabled={busy}>Send</button>
        </form>
      )}
    </div>
  );
}
