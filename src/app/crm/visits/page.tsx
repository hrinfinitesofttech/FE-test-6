'use client';

import { DateInput } from '@/components/ui/DateInput';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useERP } from '../../../context/ERPContext';
import { ERPListPageLayout, ERPColumn } from '../../../components/ui/ERPListPageLayout';
import {
  ERPFormSection,
  ERPFormGrid,
  ERPInput,
  ERPSelect,
} from '../../../components/ui/ERPFormLayout';
import { SiteVisit } from '../../../types/crm';
import { formatDate } from '../../../lib/utils';
import { MapPin, X, Save, Eye, CheckCircle2 } from 'lucide-react';
import { toast } from '@/context/ToastContext';

export default function VisitsPage() {
  const router = useRouter();
  const { siteVisits, addSiteVisit, updateSiteVisit, deleteSiteVisit, leads, employees, isInitialLoading, addFollowUp, updateLead } = useERP();

  const [followFor, setFollowFor] = useState<SiteVisit | null>(null);
  const [followDate, setFollowDate] = useState('');
  const [followTime, setFollowTime] = useState('11:00');
  const [followNote, setFollowNote] = useState('');
  const today = new Date().toLocaleDateString('en-CA');

  const openFollowUp = (v: SiteVisit) => {
    setFollowFor(v);
    setFollowDate('');
    setFollowTime('11:00');
    setFollowNote('');
  };

  const handleFollowUp = (e: React.FormEvent) => {
    e.preventDefault();
    const v = followFor;
    if (!v || !followDate) return;
    const [h, m] = (followTime || '11:00').split(':').map(Number);
    const time = `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
    addFollowUp({
      leadOrCustomerId: v.leadId || v.customerId || v.id,
      leadOrCustomerName: `${v.customerName}${v.contactPerson && v.contactPerson !== 'N/A' ? ` (${v.contactPerson})` : ''}`,
      entityType: v.leadId ? 'lead' : v.enquiryId ? 'enquiry' : 'customer',
      enquiryId: v.enquiryId || undefined,
      type: 'call',
      assignedToId: v.employeeId || 'EMP-001',
      assignedToName: v.employeeName || 'Sales Team',
      date: followDate,
      time,
      priority: 'medium',
      purpose: `Site Visit Follow-up (${v.visitNo})`,
      notes: followNote.trim(),
      status: 'pending',
    });
    updateSiteVisit(v.id, { nextFollowUpDate: followDate, nextAction: `Next Follow-up on ${followDate}` });
    if (v.leadId) updateLead(v.leadId, { nextFollowUpDate: followDate });
    setFollowFor(null);
  };

  const [showModal, setShowModal] = useState(false);
  const [viewingVisit, setViewingVisit] = useState<SiteVisit | null>(null);
  const [editingVisit, setEditingVisit] = useState<SiteVisit | null>(null);

  const [leadId, setLeadId] = useState('');
  const [purpose, setPurpose] = useState('');
  const [discussionNotes, setDiscussionNotes] = useState('');
  const [requirementDetails, setRequirementDetails] = useState('');
  const [outcome, setOutcome] = useState<SiteVisit['outcome']>('positive');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const meaningful = (s: string) => {
      const t = s.trim();
      return t.length >= 3 && /[a-zA-Z]{2,}/.test(t) && !/(.)\1{4,}/.test(t);
    };
    if (!leadId) {
      toast.warning('Missing Customer', 'Please select a lead or customer.');
      return;
    }
    if (!meaningful(purpose)) {
      toast.warning('Invalid Purpose', 'Please enter a meaningful visit purpose (at least 3 letters).');
      return;
    }
    if (discussionNotes.trim() && !meaningful(discussionNotes)) {
      toast.warning('Invalid Notes', 'Discussion notes must contain readable text.');
      return;
    }
    const selectedLead = leads.find((l) => l.id === leadId);
    const emp = employees[0];

    addSiteVisit({
      leadId: leadId || undefined,
      customerId: selectedLead?.id || '',
      customerName: selectedLead?.companyName || '',
      contactPerson: selectedLead?.contactPerson || '',
      contactMobile: selectedLead?.mobile || '',
      visitDate: new Date().toISOString().split('T')[0],
      location: selectedLead?.address || selectedLead?.city || '',
      employeeId: emp?.id || '',
      employeeName: emp ? `${emp.firstName || ''} ${emp.lastName || ''}`.trim() : '',
      purpose,
      discussionNotes,
      requirementDetails,
      outcome,
      nextAction: '',
    });

    setLeadId('');
    setPurpose('');
    setDiscussionNotes('');
    setRequirementDetails('');
    setOutcome('positive');
    setShowModal(false);
  };

  const handleUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVisit) return;
    updateSiteVisit(editingVisit.id, { ...editingVisit });
    setEditingVisit(null);
  };

  const getOutcomeBadge = (out: SiteVisit['outcome'], status?: string) => {
    if (status === 'scheduled') {
      return (
        <span className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-300 px-2.5 py-0.5 rounded-full whitespace-nowrap inline-flex items-center gap-1.5 select-none shadow-2xs">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
          Scheduled Visit
        </span>
      );
    }
    switch (out) {
      case 'positive':
        return (
          <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full whitespace-nowrap inline-flex items-center select-none">
            Positive Progress
          </span>
        );
      case 'order_expected':
        return (
          <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full whitespace-nowrap inline-flex items-center select-none">
            Order Expected
          </span>
        );
      case 'quotation_required':
        return (
          <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full whitespace-nowrap inline-flex items-center select-none">
            Quotation Required
          </span>
        );
      case 'follow_up_required':
        return (
          <span className="text-[11px] font-semibold text-purple-700 bg-purple-50 border border-purple-200 px-2.5 py-0.5 rounded-full whitespace-nowrap inline-flex items-center select-none">
            Follow-Up Required
          </span>
        );
      case 'not_interested':
        return (
          <span className="text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full whitespace-nowrap inline-flex items-center select-none">
            Not Interested
          </span>
        );
      default:
        return (
          <span className="text-[11px] font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded whitespace-nowrap inline-flex items-center select-none">
            {out}
          </span>
        );
    }
  };

  const columns: ERPColumn<SiteVisit>[] = [
    {
      key: 'visitNo',
      header: 'VISIT #',
      isCodeLink: true,
      onCodeClick: (v) => setViewingVisit(v),
      cell: (v) => (
        <button
          onClick={() => setViewingVisit(v)}
          className="text-[#2563EB] hover:text-[#1D4ED8] underline font-bold font-mono text-xs cursor-pointer text-left whitespace-nowrap"
        >
          {v.visitNo}
        </button>
      ),
    },
    {
      key: 'customer',
      header: 'CUSTOMER & CONTACT',
      cell: (v) => (
        <div>
          <span className="font-semibold text-[#1E293B] block">{v.customerName}</span>
          <span className="text-[11px] text-[#64748B]">
            {v.contactPerson} {v.contactMobile ? `• ${v.contactMobile}` : ''}
          </span>
        </div>
      ),
    },
    {
      key: 'dateLocation',
      header: 'VISIT DATE & LOCATION',
      cell: (v) => (
        <div>
          <span className="font-mono font-bold text-[#334155] block">{formatDate(v.visitDate)}</span>
          <span className="text-[11px] text-[#64748B]">{v.location}</span>
        </div>
      ),
    },
    {
      key: 'purpose',
      header: 'PURPOSE & OBSERVATIONS',
      cell: (v) => (
        <div className="min-w-[190px] max-w-[300px]">
          <span className="font-semibold text-[#334155] block truncate" title={v.purpose || ''}>{v.purpose || '—'}</span>
          <span className="text-[11px] text-[#64748B] block truncate" title={v.discussionNotes || ''}>{v.discussionNotes || '—'}</span>
        </div>
      ),
    },
    {
      key: 'engineer',
      header: 'VISITING ENGINEER',
      cell: (v) => {
        const fallbackEmp = v.employeeId ? employees.find((e) => e.id === v.employeeId) : null;
        const name = v.employeeName || (fallbackEmp ? `${fallbackEmp.firstName || ''} ${fallbackEmp.lastName || ''}`.trim() : '');
        return (
          <span className={name ? 'font-semibold text-[#334155] whitespace-nowrap' : 'text-slate-400'}>
            {name || '—'}
          </span>
        );
      },
    },
    {
      key: 'outcome',
      header: 'STATUS',
      cell: (v) => getOutcomeBadge(v.outcome, v.status),
    },
    {
      key: 'nextAction',
      header: 'NEXT ACTION',
      cell: (v) => {
        const shortNext = v.nextFollowUpDate
          ? `Follow-up · ${formatDate(v.nextFollowUpDate)}`
          : v.status === 'scheduled'
          ? `Visit · ${formatDate(v.visitDate)}`
          : v.nextAction || '—';
        return (
          <div className="flex flex-col leading-tight max-w-[210px]">
            <span className="text-[11px] text-[#334155] truncate" title={v.nextAction || shortNext}>{shortNext}</span>
            {v.status === 'scheduled' && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  router.push(`/crm/visits/new?id=${encodeURIComponent(v.id)}&step=2`);
                }}
                className="mt-0.5 text-left text-[10.5px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                title="Fill Slide 2 Visit Report"
              >
                Fill Report →
              </button>
            )}
            {v.status !== 'scheduled' && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openFollowUp(v);
                }}
                className="mt-0.5 text-left text-[10.5px] font-semibold text-crm-brand-700 hover:underline cursor-pointer"
              >
                + Follow-up
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="flex flex-col space-y-4">
      <ERPListPageLayout<SiteVisit>
        breadcrumbs={['DASHBOARD', 'CRM', 'SITE VISITS']}
        data={siteVisits}
        columns={columns}
        searchPlaceholder="Search customer, location, engineer…"
        onAddNew={() => router.push('/crm/visits/new')}
        addNewLabel="+ Schedule Site Visit"
        onView={(v) => setViewingVisit(v)}
        onEdit={(v) => router.push(`/crm/visits/new?id=${encodeURIComponent(v.id)}${v.status === 'scheduled' ? '&step=2' : ''}`)}
        onDelete={(v) => {
          toast.confirm({
            title: 'Delete Site Visit Report',
            message: `Are you sure you want to delete visit report "${v.visitNo}"?`,
            confirmText: 'Yes, Delete',
            cancelText: 'Cancel',
            variant: 'danger',
            onConfirm: () => {
              deleteSiteVisit(v.id);
              toast.success(`Visit report "${v.visitNo}" deleted`);
            },
          });



        }}
        isLoading={isInitialLoading}
        defaultPageSize={50}
        pageSizeOptions={[10, 25, 50, 100]}
        getRowKey={(v, i) => v.id || v.visitNo || i}
      />

      {followFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <form onSubmit={handleFollowUp} className="bg-white border border-[#E2E8F0] rounded-2xl shadow-2xl w-full max-w-md p-5 space-y-3 text-xs">
            <div>
              <h3 className="text-base font-bold text-[#1E293B]">Add Follow-up</h3>
              <p className="text-[#64748B]">{followFor.customerName} • {followFor.visitNo}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="font-bold text-[#475569]">
                Date *
                <DateInput required min={today} value={followDate} onChange={(e) => setFollowDate(e.target.value)}
                  className="mt-1 w-full border border-[#E2E8F0] rounded-lg p-2 font-normal" />
              </label>
              <label className="font-bold text-[#475569]">
                Time
                <input type="time" value={followTime} onChange={(e) => setFollowTime(e.target.value)}
                  className="mt-1 w-full border border-[#E2E8F0] rounded-lg p-2 font-normal" />
              </label>
            </div>
            <label className="block font-bold text-[#475569]">
              Note
              <textarea rows={3} value={followNote} onChange={(e) => setFollowNote(e.target.value)}
                className="mt-1 w-full border border-[#E2E8F0] rounded-lg p-2 font-normal" />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setFollowFor(null)} className="px-4 py-2 font-semibold border border-[#E2E8F0] rounded-lg">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 font-bold bg-[color:var(--crm-brand-600)] text-white rounded-lg">
                Save Follow-up
              </button>
            </div>
          </form>
        </div>
      )}

      {/* VIEW DETAILS MODAL */}
      {viewingVisit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-2xl w-full max-w-lg p-6 space-y-4 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[color:var(--crm-brand-600)]">
                  Site Visit Record
                </span>
                <h3 className="text-base font-bold text-[#1E293B]">{viewingVisit.visitNo}</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingVisit(null)}
                className="text-[#94A3B8] hover:text-[#1E293B]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-[#F8FAFC] rounded-xl space-y-1">
                <span className="text-[#64748B] block text-[11px]">Customer & Contact:</span>
                <p className="font-bold text-[#1E293B] text-sm">{viewingVisit.customerName}</p>
                <p className="text-[#475569]">
                  {viewingVisit.contactPerson} • {viewingVisit.contactMobile || 'No Phone'}
                </p>
                <p className="text-[#64748B]">{viewingVisit.location}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-2.5 border border-[#E2E8F0] rounded-lg">
                  <span className="text-[#64748B] text-[10.5px] block">Visit Date:</span>
                  <span className="font-semibold text-[#1E293B]">{formatDate(viewingVisit.visitDate)}</span>
                </div>
                <div className="p-2.5 border border-[#E2E8F0] rounded-lg">
                  <span className="text-[#64748B] text-[10.5px] block">Engineer:</span>
                  <span className="font-semibold text-[#1E293B]">{viewingVisit.employeeName}</span>
                </div>
              </div>

              <div>
                <span className="font-bold text-[#475569] block mb-1">Purpose:</span>
                <p className="p-2.5 bg-[#F8FAFC] rounded-lg text-[#334155]">{viewingVisit.purpose}</p>
              </div>

              {viewingVisit.discussionNotes && (
                <div>
                  <span className="font-bold text-[#475569] block mb-1">Discussion Minutes:</span>
                  <p className="p-2.5 bg-[#F8FAFC] rounded-lg text-[#334155] whitespace-pre-wrap">
                    {viewingVisit.discussionNotes}
                  </p>
                </div>
              )}

              {viewingVisit.requirementDetails && (
                <div>
                  <span className="font-bold text-[#475569] block mb-1">Technical Requirement:</span>
                  <p className="p-2.5 bg-[#F8FAFC] rounded-lg text-[#334155] whitespace-pre-wrap">
                    {viewingVisit.requirementDetails}
                  </p>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#F1F5F9] flex justify-between items-center gap-2">
              {viewingVisit.status === 'scheduled' ? (
                <button
                  type="button"
                  onClick={() => {
                    const id = viewingVisit.id;
                    setViewingVisit(null);
                    router.push(`/crm/visits/new?id=${encodeURIComponent(id)}&step=2`);
                  }}
                  className="px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Fill Slide 2 Visit Report</span>
                </button>
              ) : <div />}
              <button
                type="button"
                onClick={() => setViewingVisit(null)}
                className="px-4 py-2 text-xs font-semibold bg-[color:var(--crm-brand-600)] text-white rounded-lg shadow-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
