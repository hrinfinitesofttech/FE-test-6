'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ClipboardCheck, ExternalLink, RefreshCw } from 'lucide-react';
import { ApprovalRow, useApprovals } from '../dashboard/approvals';
import { useERP } from '../../context/ERPContext';
import { isRouteAllowed } from '../../lib/routeAccess';

/** App-bar button with every request waiting for the signed-in user; only approvers see it. */
export function ApprovalsMenu() {
  const { currentUser } = useERP();
  const { items, isApprover, load } = useApprovals();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const canOpenCenter = isRouteAllowed('/integration/approval-center', currentUser);

  // A tap / click anywhere outside the panel (or Esc) closes it
  useEffect(() => {
    if (!open) return;
    const onDown = (e: Event) => {
      const target = e.target as Element | null;
      if (target?.closest?.('[data-confirm-modal]')) return;
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!isApprover) return null;

  const byType: Record<string, number> = {};
  items.forEach((i) => { byType[i.label] = (byType[i.label] || 0) + 1; });

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`My Approvals (${items.length})`} title="My Approvals"
        className="w-10 h-10 flex items-center justify-center rounded-xl text-[color:var(--ink)] bg-[color:var(--glass2)] border border-[color:var(--edge)] hover:bg-[color:var(--hover)] relative transition cursor-pointer">
        <ClipboardCheck className={`w-4 h-4 ${items.length && !open ? 'text-rose-600 erp-shake' : 'text-slate-600'}`} />
        {items.length > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-rose-600 text-white text-[10px] font-bold ring-2 ring-white">
            {items.length > 99 ? '99+' : items.length}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed left-2 right-2 top-14 sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-[560px] bg-white rounded-2xl shadow-2xl border border-[#DDE1EC] overflow-hidden z-50 text-xs animate-in fade-in duration-150">
          <div className="p-3.5 bg-[color:var(--crm-bg-app)] border-b border-[#DDE1EC] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-bold text-[color:var(--crm-text-primary)]">My Approvals ({items.length})</div>
              {items.length > 0 && <div className="text-[11px] text-slate-500">{Object.entries(byType).map(([k, n]) => `${k} ${n}`).join(' · ')}</div>}
            </div>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              {canOpenCenter && (
                <Link
                  href="/integration/approval-center"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-crm-brand-700 hover:bg-white transition"
                >
                  <span>Approval Center</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              )}
              <button type="button" onClick={load} title="Refresh" aria-label="Refresh approvals" className="p-1.5 rounded-lg hover:bg-white cursor-pointer flex-shrink-0">
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div className="max-h-[65vh] overflow-y-auto divide-y divide-slate-100">
            {items.length ? items.map((item) => <ApprovalRow key={item.key} item={item} />)
              : <p className="p-8 text-center text-slate-400 font-semibold">Nothing waiting</p>}
          </div>
        </div>
      )}
    </div>
  );
}
