'use client';

import React, { useState } from 'react';
import { ChevronDown, ClipboardCheck, RefreshCw } from 'lucide-react';
import { btnGhost, cardCls } from '../shared/ui';
import { ApprovalRow, useApprovals } from './approvals';

/** One slim bar on the dashboard with every request waiting for the signed-in user; opens into the list. */
export function ApprovalsBox() {
  const { items, isApprover, load } = useApprovals();
  const [open, setOpen] = useState(false);

  if (!isApprover) return null;

  const byType: Record<string, number> = {};
  items.forEach((i) => { byType[i.label] = (byType[i.label] || 0) + 1; });

  return (
    <div className={`${cardCls} overflow-hidden`} data-approvals-box>
      <div className="flex items-center gap-2 px-3 py-1.5">
        <button type="button" onClick={() => setOpen((o) => !o)} disabled={!items.length} aria-expanded={open}
          className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer disabled:cursor-default">
          <ClipboardCheck className="w-4 h-4 flex-shrink-0 text-crm-brand-700" />
          <span className="text-[13px] font-bold whitespace-nowrap text-[color:var(--crm-text-primary)]">My Approvals</span>
          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${items.length ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>{items.length}</span>
          <span className="text-[11px] text-slate-500 truncate">
            {items.length ? Object.entries(byType).map(([k, n]) => `${k} ${n}`).join(' · ') : 'Nothing waiting'}
          </span>
          {!!items.length && <ChevronDown className={`w-4 h-4 ml-auto flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />}
        </button>
        <button className={btnGhost} onClick={load} aria-label="Refresh approvals"><RefreshCw className="w-3.5 h-3.5" /></button>
      </div>
      {open && !!items.length && (
        <div className="divide-y divide-slate-100 max-h-[260px] overflow-y-auto border-t border-[color:var(--crm-border-default)]">
          {items.map((item) => <ApprovalRow key={item.key} item={item} />)}
        </div>
      )}
    </div>
  );
}
