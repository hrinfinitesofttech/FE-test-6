'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useERP } from '../../../context/ERPContext';
import { ApprovalRow, useApprovals } from '../../../components/dashboard/approvals';
import { isAdminUser } from '../../../lib/isAdmin';
import {
  CheckSquare,
  CheckCircle2,
  XCircle,
  Check,
  X,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';

export default function ApprovalCenterPage() {
  const { centralApprovals, approveCentralItem, rejectCentralItem, currentUser } = useERP();
  const { items: inboxPending, history: inboxHistory, load: refreshInbox } = useApprovals();
  const [activeTab, setActiveTab] = useState<'Pending' | 'Approved' | 'Rejected'>('Pending');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectRemarks, setRejectRemarks] = useState<string>('');

  const isAdmin = isAdminUser(currentUser);

  const legacyPending = useMemo(() => {
    if (!isAdmin) return [];
    const inboxRefs = new Set(inboxPending.map((i) => String(i.ref || '').trim()).filter(Boolean));
    return centralApprovals.filter(
      (a) => a.status === 'Pending' && !inboxRefs.has(String(a.recordNumber || '').trim())
    );
  }, [centralApprovals, inboxPending, isAdmin]);

  const mergedHistory = useMemo(() => {
    const seen = new Set<string>();
    const out: Array<{
      key: string;
      status: 'Approved' | 'Rejected';
      category: string;
      title: string;
      ref: string;
      detail: string;
      requester: string;
      date: string;
      reason: string;
      openUrl?: string;
    }> = [];

    for (const h of inboxHistory) {
      const status: 'Approved' | 'Rejected' = String(h.status).toLowerCase() === 'rejected' ? 'Rejected' : 'Approved';
      const sig = `${status}|${String(h.ref || h.key).trim()}`;
      if (seen.has(sig)) continue;
      seen.add(sig);
      out.push({
        key: String(h.key || sig),
        status,
        category: String(h.label || h.type || 'Approval'),
        title: String(h.title || h.ref || ''),
        ref: String(h.ref || ''),
        detail: String(h.detail || ''),
        requester: String(h.requestedBy || h.requested_by || ''),
        date: String(h.date || ''),
        reason: String(h.reason || ''),
        openUrl: h.openUrl || h.open_url || '',
      });
    }

    if (isAdmin) {
      for (const a of centralApprovals) {
        if (a.status !== 'Approved' && a.status !== 'Rejected') continue;
        const sig = `${a.status}|${String(a.recordNumber || a.id).trim()}`;
        if (seen.has(sig)) continue;
        seen.add(sig);
        out.push({
          key: `legacy-${a.id}`,
          status: a.status,
          category: String(a.category || 'Approval'),
          title: String(a.title || a.recordNumber || ''),
          ref: String(a.recordNumber || ''),
          detail: a.amount ? `₹ ${Number(a.amount).toLocaleString('en-IN')}` : String(a.relatedJobNumber || ''),
          requester: [a.requesterName, a.requesterRole ? `(${a.requesterRole})` : ''].filter(Boolean).join(' '),
          date: String(a.requestDate || ''),
          reason: String(a.remarks || ''),
        });
      }
    }

    return out;
  }, [inboxHistory, centralApprovals, isAdmin]);

  const approvedList = useMemo(() => mergedHistory.filter((h) => h.status === 'Approved'), [mergedHistory]);
  const rejectedList = useMemo(() => mergedHistory.filter((h) => h.status === 'Rejected'), [mergedHistory]);

  const categories = useMemo(() => {
    const base = [
      'all',
      'Quotation',
      'Nesting Cutting',
      'Purchase Requisition',
      'Purchase Order',
      'Design Approval',
      'BOM',
      'Leave',
      'Attendance Correction',
      'Payroll',
      'Invoice',
      'Sales Order',
      'Material Issue',
      'Production Hold',
    ];
    const extras = [
      ...inboxPending.map((i) => String(i.label || '')),
      ...mergedHistory.map((h) => h.category),
      ...legacyPending.map((a) => String(a.category || '')),
    ].filter(Boolean);
    return Array.from(new Set([...base, ...extras]));
  }, [inboxPending, mergedHistory, legacyPending]);

  const filteredInboxPending = inboxPending.filter(
    (i) => selectedCategory === 'all' || String(i.label || '').toLowerCase() === selectedCategory.toLowerCase()
  );
  const filteredLegacyPending = legacyPending.filter(
    (a) => selectedCategory === 'all' || String(a.category || '').toLowerCase() === selectedCategory.toLowerCase()
  );
  const filteredHistory = (activeTab === 'Approved' ? approvedList : rejectedList).filter(
    (h) => selectedCategory === 'all' || h.category.toLowerCase() === selectedCategory.toLowerCase()
  );

  const counts = {
    Pending: inboxPending.length + legacyPending.length,
    Approved: approvedList.length,
    Rejected: rejectedList.length,
  };

  const handleApprove = (id: string) => {
    approveCentralItem(id, `${currentUser.firstName} ${currentUser.lastName} (${currentUser.roleName})`);
  };

  const handleRejectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (rejectingId && rejectRemarks.trim()) {
      rejectCentralItem(rejectingId, rejectRemarks);
      setRejectingId(null);
      setRejectRemarks('');
    }
  };

  const activeEmpty =
    activeTab === 'Pending'
      ? filteredInboxPending.length === 0 && filteredLegacyPending.length === 0
      : filteredHistory.length === 0;

  return (
    <div className="p-6 space-y-6 bg-[color:var(--crm-bg-app)] text-[color:var(--crm-text-secondary)] font-sans">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-[color:var(--crm-border-default)] shadow-xl backdrop-blur-md">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-700">
              <CheckSquare className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-[color:var(--crm-text-primary)] tracking-tight">Central ERP Approval Inbox</h1>
              <p className="text-xs text-[color:var(--crm-text-secondary)] font-medium mt-0.5">
                Unified Governance & Sign-Off Center for Quotations, Nesting, POs, BOMs, Invoices & Leaves
              </p>
            </div>
          </div>
        </div>

        {/* Tab Status Buttons */}
        <div className="flex items-center gap-2 bg-[color:var(--crm-bg-app)] p-1.5 rounded-xl border border-[color:var(--crm-border-default)]">
          {(['Pending', 'Approved', 'Rejected'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeTab === tab
                  ? tab === 'Pending'
                    ? 'bg-amber-500 text-slate-950 shadow-md'
                    : tab === 'Approved'
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'bg-rose-600 text-white shadow-md'
                  : 'text-[color:var(--crm-text-secondary)] hover:text-[color:var(--crm-text-primary)]'
              }`}
            >
              {tab} ({counts[tab]})
            </button>
          ))}
          <button
            type="button"
            onClick={refreshInbox}
            title="Refresh approvals"
            aria-label="Refresh approvals"
            className="p-2 rounded-lg text-[color:var(--crm-text-secondary)] hover:text-[color:var(--crm-text-primary)] hover:bg-white cursor-pointer transition"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto scrollbar-thin p-1 bg-[color:var(--crm-bg-app)] rounded-xl border border-[color:var(--crm-border-default)]">
        <span className="text-xs text-[color:var(--crm-text-secondary)] font-semibold px-3 shrink-0">Filter Category:</span>
        {categories.map((c) => (
          <button
            key={c}
            onClick={() => setSelectedCategory(c)}
            className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition whitespace-nowrap cursor-pointer ${
              selectedCategory === c
                ? 'bg-emerald-500/20 text-emerald-700 border border-emerald-500/40'
                : 'text-[color:var(--crm-text-secondary)] hover:text-[color:var(--crm-text-primary)]'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Approvals List */}
      <div className="space-y-4">
        {activeEmpty ? (
          <div className="p-12 text-center bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-2xl space-y-2">
            <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto" />
            <h3 className="text-sm font-bold text-[color:var(--crm-text-primary)]">No {activeTab} Approvals Found</h3>
            <p className="text-xs text-[color:var(--crm-text-secondary)]">All requests in this category have been processed.</p>
          </div>
        ) : activeTab === 'Pending' ? (
          <>
            {filteredInboxPending.length > 0 && (
              <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl overflow-hidden shadow-sm divide-y divide-slate-100">
                {filteredInboxPending.map((item) => (
                  <div key={item.key} className="p-1">
                    <ApprovalRow item={item} />
                  </div>
                ))}
              </div>
            )}

            {filteredLegacyPending.map((app) => (
              <div
                key={app.id}
                className="p-6 bg-white border border-[color:var(--crm-border-default)] rounded-2xl space-y-4 shadow-sm transition"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[color:var(--crm-border-default)] pb-3">
                  <div className="flex items-center gap-3">
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 text-xs font-bold border border-emerald-500/20">
                      {app.category}
                    </span>
                    <h3 className="text-sm font-bold text-[color:var(--crm-text-primary)]">{app.title}</h3>
                    <span className="text-xs font-mono text-crm-brand-500">({app.recordNumber})</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs font-mono">
                    {app.amount && <span className="font-bold text-emerald-700">Amount: ₹{app.amount?.toLocaleString()}</span>}
                    <span className="text-[color:var(--crm-text-secondary)]">Job: <strong className="text-[color:var(--crm-text-primary)]">{app.relatedJobNumber}</strong></span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-[color:var(--crm-text-secondary)]">
                  <div>
                    <span className="text-[color:var(--crm-text-secondary)] block">Requester:</span>
                    <span className="font-semibold text-[color:var(--crm-text-primary)]">{app.requesterName} ({app.requesterRole})</span>
                  </div>
                  <div>
                    <span className="text-[color:var(--crm-text-secondary)] block">Date & Urgency:</span>
                    <span className="font-semibold text-amber-700">{app.requestDate} • {app.urgency} Urgency</span>
                  </div>
                  <div>
                    <span className="text-[color:var(--crm-text-secondary)] block">Remarks / Context:</span>
                    <span className="text-[color:var(--crm-text-secondary)]">{app.remarks}</span>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2 border-t border-[color:var(--crm-border-default)]">
                  <button
                    onClick={() => setRejectingId(app.id)}
                    className="flex items-center gap-1.5 px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-xs rounded-xl border border-rose-200 shadow-xs transition cursor-pointer"
                  >
                    <X className="w-4 h-4" /> Reject Request
                  </button>
                  <button
                    onClick={() => handleApprove(app.id)}
                    className="flex items-center gap-1.5 px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-md transition cursor-pointer"
                  >
                    <Check className="w-4 h-4" /> Approve Now
                  </button>
                </div>
              </div>
            ))}
          </>
        ) : (
          filteredHistory.map((h) => (
            <div
              key={h.key}
              className="p-5 bg-white border border-[color:var(--crm-border-default)] rounded-2xl space-y-3 shadow-sm transition"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[color:var(--crm-border-default)] pb-3">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                    h.status === 'Rejected'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}>
                    {h.category}
                  </span>
                  <h3 className="text-sm font-bold text-[color:var(--crm-text-primary)]">{h.title}</h3>
                  {h.ref && <span className="text-xs font-mono text-crm-brand-600">({h.ref})</span>}
                </div>
                <div className="flex items-center gap-3 text-xs">
                  {h.detail && <span className="font-mono font-bold text-slate-700">{h.detail}</span>}
                  {h.openUrl && (
                    <Link
                      href={h.openUrl}
                      className="inline-flex items-center gap-1 text-crm-brand-700 hover:underline font-semibold"
                    >
                      <span>Open</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-[color:var(--crm-text-secondary)]">
                <div>
                  <span className="block opacity-75">Requested by:</span>
                  <span className="font-semibold text-[color:var(--crm-text-primary)]">{h.requester || '—'}</span>
                </div>
                <div>
                  <span className="block opacity-75">Date:</span>
                  <span className="font-semibold text-[color:var(--crm-text-primary)]">{h.date || '—'}</span>
                </div>
                <div>
                  <span className="block opacity-75">{h.status === 'Rejected' ? 'Rejection Reason:' : 'Remarks:'}</span>
                  <span className={h.status === 'Rejected' ? 'font-semibold text-rose-700' : 'text-[color:var(--crm-text-primary)]'}>
                    {h.reason || '—'}
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Reject Remarks Modal */}
      {rejectingId && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <form onSubmit={handleRejectSubmit} className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-6 w-full max-w-md space-y-4 shadow-2xl">
            <h3 className="text-sm font-bold text-rose-700 flex items-center gap-2">
              <XCircle className="w-5 h-5" /> Reject Approval Request ({rejectingId})
            </h3>
            <p className="text-xs text-[color:var(--crm-text-secondary)]">Please state the official reason for rejection:</p>
            <textarea
              required
              rows={3}
              value={rejectRemarks}
              onChange={(e) => setRejectRemarks(e.target.value)}
              placeholder="e.g. Budget limit exceeded, requires revision..."
              className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl p-3 text-xs text-[color:var(--crm-text-primary)] focus:border-rose-500 outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectingId(null)}
                className="px-4 py-2 text-xs text-[color:var(--crm-text-secondary)] hover:text-[color:var(--crm-text-primary)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl transition cursor-pointer"
              >
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
