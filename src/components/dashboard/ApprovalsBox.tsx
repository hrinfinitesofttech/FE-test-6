'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, ClipboardCheck, RefreshCw, X } from 'lucide-react';
import { api, request } from '../../lib/apiClient';
import { toast } from '../../context/ToastContext';
import { FormModal, Field } from '../shared/listKit';
import { btnGhost, btnPrimary, cardCls, errText, inputCls } from '../shared/ui';
import { f } from '../shared/nesting';

/**
 * One box on the dashboard with every request that is waiting for the signed-in user's decision.
 * Shown only to people who approve something; each sees only their own list (decided by the server).
 */
export function ApprovalsBox() {
  const [items, setItems] = useState<any[]>([]);
  const [isApprover, setIsApprover] = useState(false);
  const [busy, setBusy] = useState('');
  const [rejecting, setRejecting] = useState<any>(null);

  const load = useCallback(async () => {
    try {
      const data: any = await request<any>('/approvals-inbox/', { method: 'GET' }, true);
      setItems(data?.items || []);
      setIsApprover(!!f(data, 'is_approver'));
    } catch {
      /* the box simply stays hidden if the server cannot be reached */
    }
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]);

  const accept = async (item: any) => {
    setBusy(item.key);
    try {
      await api.post(item.approve, {});
      toast.success(`Accepted: ${item.title}`);
    } catch (e: any) {
      toast.error(errText(e));
    }
    setBusy('');
    load();
  };

  if (!isApprover) return null;

  return (
    <div className={`${cardCls} overflow-hidden`} data-approvals-box>
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[color:var(--crm-border-default)]">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-crm-brand-700" />
          <h2 className="text-sm font-bold text-[color:var(--crm-text-primary)]">My Approvals</h2>
          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${items.length ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>{items.length}</span>
        </div>
        <button className={btnGhost} onClick={load} aria-label="Refresh approvals"><RefreshCw className="w-3.5 h-3.5" /></button>
      </div>
      {!items.length && <p className="text-xs text-slate-500 p-4 text-center">Nothing is waiting for your approval.</p>}
      <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
        {items.map((item) => (
          <div key={item.key} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-[color:var(--crm-text-primary)]">{item.title}</div>
              <div className="text-[11px] text-slate-600 line-clamp-2">{item.detail}</div>
              <div className="text-[11px] text-slate-500">
                <span className="font-semibold text-crm-brand-700">{item.label}</span> · {item.ref}
                {f(item, 'requested_by') ? ` · ${f(item, 'requested_by')}` : ''}{item.date ? ` · ${item.date}` : ''}
              </div>
            </div>
            <div className="flex gap-2">
              <button className={btnPrimary} disabled={busy === item.key} onClick={() => accept(item)}><Check className="w-3.5 h-3.5" /> Accept</button>
              {item.reject && <button className={btnGhost} disabled={busy === item.key} onClick={() => setRejecting(item)}><X className="w-3.5 h-3.5" /> Reject</button>}
            </div>
          </div>
        ))}
      </div>
      {rejecting && <RejectDialog item={rejecting} onClose={() => { setRejecting(null); load(); }} />}
    </div>
  );
}

function RejectDialog({ item, onClose }: { item: any; onClose: () => void }) {
  const [reason, setReason] = useState('');
  return (
    <FormModal title={`Reject — ${item.ref}`} onClose={onClose}
      onSave={() => (reason.trim()
        ? api.post(item.reject, { reason, remarks: reason, rejectionReason: reason, rejectedReason: reason, notes: reason })
        : Promise.reject(new Error('Write why it is rejected.')))}>
      <Field label="Reason *" wide><input className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
    </FormModal>
  );
}
