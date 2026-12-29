'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useERP } from '../../context/ERPContext';
import { DataTable, Column } from '../data/DataTable';
import { SummaryStrip } from '../ui/Kpi';
import { CustomSelect } from '../ui/CustomSelect';
import { StatusBadge } from '../workflow/StatusBadge';
import { Lead, LeadStatus, LeadSource, PriorityLevel, Employee } from '../../types/crm';
import { formatCurrency, formatDate } from '../../lib/utils';
import { toast } from '../../context/ToastContext';
import { LeadsExcelImport } from '../common/EntityImports';
import {
  UserPlus,
  FileText,
  Plus,
  ArrowUpRight,
  Filter,
  Phone,
  Calendar,
  Sparkles,
  CheckCircle2,
  Pencil,
  Trash2,
  X,
  AlertTriangle,
  TrendingUp,
  FileCheck2,
  Building,
  MapPin,
  Tag,
  Save,
  Loader2,
  Send,
  UserCheck,
  Eye,
} from 'lucide-react';
import { NumInput } from '@/components/ui/NumInput';

interface CRMMasterHubProps {
  defaultTab?: string;
}

export function CRMMasterHub({ defaultTab }: CRMMasterHubProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const {
    customers,
    leads,
    updateLead,
    deleteLead,
    convertLeadToCustomer,
    enquiries,
    quotations,
    assignableStaff: availableEmployees,
  } = useERP();
  const employees = availableEmployees;

  const allEmployees: Employee[] =
    availableEmployees && availableEmployees.length > 0
      ? availableEmployees
      : employees && employees.length > 0
      ? employees
      : [];

  // Notification Banner
  const [successMsg, setSuccessMsg] = useState('');
  useEffect(() => {
    const createdLead = searchParams?.get('created');
    if (createdLead) {
      setSuccessMsg(`Lead "${decodeURIComponent(createdLead)}" registered successfully!`);
      const timer = setTimeout(() => setSuccessMsg(''), 5000);
      return () => clearTimeout(timer);
    }
  }, [searchParams]);

  // Mounted state for SSR hydration safety
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  // --------------------------------------------------------------------------
  // LEADS STATE & ACTIONS
  // --------------------------------------------------------------------------
  const [leadStatusFilter, setLeadStatusFilter] = useState<string>('all');
  const [leadSourceFilter, setLeadSourceFilter] = useState<string>('all');
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [editLeadData, setEditLeadData] = useState<Partial<Lead>>({});
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [deletingLead, setDeletingLead] = useState<Lead | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Helper to sanitize lead ref display
  const getCleanRef = (lead: Lead) => {
    const ref = lead.leadNo || lead.id || '';
    if (!ref || ref.includes('__') || ref.length > 25) {
      return 'LEAD-REF';
    }
    return ref;
  };

  const filteredLeads = leads.filter((lead) => {
    if (!lead) return false;
    // Exclude corrupt ghost leads with empty id and leadNo
    if (!lead.id && !lead.leadNo) return false;
    if (leadStatusFilter !== 'all' && lead.status !== leadStatusFilter) return false;
    if (leadSourceFilter !== 'all' && lead.source !== leadSourceFilter) return false;
    return true;
  });

  const handleConvertLead = async (leadId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await convertLeadToCustomer(leadId);
      setSuccessMsg(
        `Lead "${res.customer.companyName}" successfully converted to Customer "${res.customer.customerCode}"! Click [Send Quotation] to generate a quotation.`
      );
      setTimeout(() => setSuccessMsg(''), 8000);
    } catch (err) {
      console.error('Error converting lead:', err);
    }
  };

  const handleOpenEdit = (lead: Lead, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingLead(lead);

    const relatedEnq = (enquiries || []).find(
      (enq) =>
        (enq.leadId && (enq.leadId === lead.id || enq.leadId === lead.leadNo)) ||
        (lead.companyName && enq.customerName && enq.customerName.toLowerCase() === lead.companyName.toLowerCase())
    );
    const relatedQuo = (quotations || []).find(
      (q) =>
        (q.leadId && (q.leadId === lead.id || q.leadId === lead.leadNo)) ||
        (lead.companyName && q.customerName && q.customerName.toLowerCase() === lead.companyName.toLowerCase())
    );
    const relatedCust = (customers || []).find(
      (c) =>
        c.id === lead.convertedCustomerId ||
        (c as any).linkedLeadId === lead.id ||
        (c as any).linkedLeadId === lead.leadNo ||
        (lead.companyName && c.companyName && c.companyName.toLowerCase() === lead.companyName.toLowerCase())
    );

    const resolvedMobile =
      lead.mobile && lead.mobile !== '9999999999'
        ? lead.mobile
        : (lead as any).phone ||
          (lead as any).contactMobile ||
          (lead as any).contact_mobile ||
          (lead as any).contactNumber ||
          (lead as any).mobileNo ||
          (lead as any).altMobile ||
          (relatedEnq as any)?.contactMobile ||
          (relatedEnq as any)?.mobile ||
          (relatedQuo as any)?.contactMobile ||
          (relatedQuo as any)?.mobile ||
          relatedCust?.mobile ||
          '';

    const resolvedAddress =
      lead.address && lead.address.trim()
        ? lead.address
        : (lead as any).billingAddress ||
          (lead as any).billing_address ||
          (lead as any).shippingAddress ||
          (lead as any).shipping_address ||
          (relatedEnq as any)?.address ||
          (relatedEnq as any)?.billingAddress ||
          (relatedQuo as any)?.deliveryAddress ||
          (relatedQuo as any)?.billingAddress ||
          relatedCust?.billingAddress ||
          relatedCust?.shippingAddress ||
          [lead.city, lead.state, lead.pincode].filter(Boolean).join(', ') ||
          '';

    const resolvedEmail =
      lead.email && lead.email.trim()
        ? lead.email
        : (relatedQuo as any)?.contactEmail ||
          (relatedEnq as any)?.customerEmail ||
          (relatedEnq as any)?.email ||
          relatedCust?.email ||
          '';

    const resolvedProductName =
      lead.productName && lead.productName !== 'Process Equipment' && lead.productName !== 'Industrial Process Equipment'
        ? lead.productName
        : (relatedQuo as any)?.machineProduct || (relatedEnq as any)?.machineProduct || '';

    const resolvedQuantity =
      lead.quantity && lead.quantity > 0
        ? lead.quantity
        : (relatedQuo as any)?.quantity || (relatedEnq as any)?.quantity || 1;

    setEditLeadData({
      companyName: lead.companyName || '',
      contactPerson: lead.contactPerson && lead.contactPerson !== 'Contact Person' && lead.contactPerson !== 'Contact' ? lead.contactPerson : '',
      mobile: resolvedMobile,
      email: resolvedEmail,
      address: resolvedAddress,
      city: lead.city || '',
      state: lead.state || '',
      pincode: lead.pincode || '',
      productName: resolvedProductName,
      machineType: lead.machineType || '',
      quantity: resolvedQuantity,
      budget: Number(lead.budget) || 0,
      status: lead.status || 'new',
      priority: lead.priority || 'medium',
      source: lead.source || 'website',
      notes: lead.notes || (lead as any).requirementDescription || '',
    });
  };

  const handleSaveEditLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLead) return;
    setIsSavingEdit(true);

    try {
      const payload: Partial<Lead> = {
        companyName: editLeadData.companyName?.trim(),
        contactPerson: editLeadData.contactPerson?.trim(),
        mobile: editLeadData.mobile?.trim(),
        email: editLeadData.email?.trim(),
        address: editLeadData.address?.trim(),
        city: editLeadData.city?.trim(),
        state: editLeadData.state?.trim(),
        pincode: editLeadData.pincode?.trim(),
        productName: editLeadData.productName?.trim(),
        machineType: editLeadData.machineType !== undefined ? editLeadData.machineType.trim() : editingLead.machineType || '',
        quantity: Number(editLeadData.quantity) || 1,
        budget: Number(editLeadData.budget) || 0,
        status: editLeadData.status || 'new',
        priority: editLeadData.priority || 'medium',
        source: editLeadData.source || 'website',
        notes: editLeadData.notes?.trim(),
        requirementDescription: editLeadData.notes?.trim(),
        remarks: editLeadData.notes?.trim(),
      };

      const targetId = editingLead.id || editingLead.leadNo;
      await updateLead(targetId, payload);
      setEditingLead(null);
      setSuccessMsg(`Lead "${payload.companyName || editingLead.companyName}" updated successfully.`);
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      console.error('Failed to update lead:', err);
      toast.error('Failed to update lead: ' + (err?.message || 'Unknown error'));
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingLead) return;
    setIsDeleting(true);
    try {
      const targetId = deletingLead.id || deletingLead.leadNo;
      await deleteLead(targetId);
      setSuccessMsg(`Lead "${deletingLead.companyName}" deleted successfully.`);
      setDeletingLead(null);
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      console.error('Failed to delete lead:', err);
      toast.error('Error deleting lead: ' + (err?.message || 'Server error'));
    } finally {
      setIsDeleting(false);
    }
  };

  // --------------------------------------------------------------------------
  // KPI CALCULATIONS (Calculated from real API leads and quotations data)
  // --------------------------------------------------------------------------
  const validLeads = leads.filter((l) => l && (l.id || l.leadNo));
  const totalLeads = validLeads.length;
  const activeLeads = validLeads.filter((l) => {
    const st = String(l.status || '').toLowerCase();
    return st !== 'won' && st !== 'lost' && st !== 'converted';
  }).length;
  const wonLeads = validLeads.filter((l) => {
    const st = String(l.status || '').toLowerCase();
    return st === 'won' || st === 'converted';
  }).length;

  // Quotation pipeline calculations from real quotation values
  const quotationPipeline = (quotations || []).reduce((sum, q) => {
    const st = String(q.latestSummary?.status || (q as any).status || '').toLowerCase();
    if (st === 'rejected' || st === 'lost') return sum;
    const val = Number(
      q.latestSummary?.grandTotal ||
      (q.revisions && q.revisions[q.revisions.length - 1]?.grandTotal) ||
      (q as any).grand_total ||
      (q as any).totalAmount ||
      0
    );
    return sum + val;
  }, 0);

  const activeQuotationPipeline = (quotations || []).reduce((sum, q) => {
    const st = String(q.latestSummary?.status || (q as any).status || '').toLowerCase();
    if (st === 'rejected' || st === 'lost' || st === 'accepted') return sum;
    const val = Number(
      q.latestSummary?.grandTotal ||
      (q.revisions && q.revisions[q.revisions.length - 1]?.grandTotal) ||
      (q as any).grand_total ||
      (q as any).totalAmount ||
      0
    );
    return sum + val;
  }, 0);

  const leadsBudgetSum = validLeads.reduce((sum, l) => sum + (Number(l.budget) || 0), 0);
  const activeLeadsBudgetSum = validLeads
    .filter((l) => {
      const st = String(l.status || '').toLowerCase();
      return st !== 'won' && st !== 'lost' && st !== 'converted';
    })
    .reduce((sum, l) => sum + (Number(l.budget) || 0), 0);

  const totalPipelineBudget = quotationPipeline > 0 ? quotationPipeline + leadsBudgetSum : leadsBudgetSum;
  const activePipelineBudget = activeQuotationPipeline > 0 ? activeQuotationPipeline + activeLeadsBudgetSum : activeLeadsBudgetSum;

  const totalQuotations = quotations.length;
  const activeQuotations = quotations.filter((q) => {
    const st = String(q.latestSummary?.status || (q as any).status || '').toLowerCase();
    return st !== 'rejected' && st !== 'lost';
  }).length;

  // --------------------------------------------------------------------------
  // TABLE COLUMNS CONFIGURATIONS (Client-Grade, Compact, Resilient Layout)
  // --------------------------------------------------------------------------
  const hasValue = (v?: string) => !!v && v !== 'Contact Person' && v !== 'Contact';
  const leadColumns: Column<Lead>[] = [
    {
      header: 'Lead',
      accessorKey: 'leadNo',
      className: 'w-[125px]',
      exportValue: (lead) => lead.leadNo || lead.id,
      cell: (lead) => (
        <div className="leading-tight">
          <div className="font-semibold text-crm-brand-700 erp-num" title={lead.leadNo || lead.id}>{getCleanRef(lead)}</div>
          <div className="text-xs text-slate-500 erp-num mt-0.5">{formatDate(lead.createdDate)}</div>
        </div>
      ),
    },
    {
      header: 'Company',
      className: 'min-w-[140px] max-w-[190px]',
      exportValue: (lead) => lead.companyName,
      cell: (lead) => (
        <Link
          href={`/crm/leads/${lead.id}`}
          onClick={(e) => e.stopPropagation()}
          className="font-semibold text-slate-900 hover:text-crm-brand-700 hover:underline block truncate"
          title={lead.companyName}
        >
          {lead.companyName}
        </Link>
      ),
    },
    {
      header: 'Contact',
      className: 'min-w-[130px] max-w-[160px]',
      exportValue: (lead) => `${lead.contactPerson || ''} ${lead.mobile || ''}`.trim(),
      cell: (lead) => (
        <div className="leading-tight">
          <div className={hasValue(lead.contactPerson) ? 'text-slate-800' : 'text-slate-400'}>
            {hasValue(lead.contactPerson) ? lead.contactPerson : '—'}
          </div>
          {lead.mobile && lead.mobile !== '9999999999' && (
            <a
              href={`tel:${lead.mobile}`}
              onClick={(e) => e.stopPropagation()}
              className="text-xs text-slate-500 hover:text-crm-brand-700 erp-num"
              title="Call"
            >
              {lead.mobile}
              {(lead.additionalContacts || []).length > 0 && <span className="ml-1 text-slate-400">+{(lead.additionalContacts || []).length}</span>}
            </a>
          )}
        </div>
      ),
    },
    {
      header: 'City',
      className: 'max-w-[100px]',
      exportValue: (lead) => lead.city || '',
      cell: (lead) => <span className="text-slate-600">{lead.city || '—'}</span>,
    },
    {
      header: 'Source',
      accessorKey: 'source',
      className: 'max-w-[90px]',
      cell: (lead) => <span className="text-slate-600 capitalize">{lead.source ? lead.source.replace(/_/g, ' ') : '—'}</span>,
    },
    {
      header: 'Status',
      accessorKey: 'status',
      className: 'min-w-[105px]',
      cell: (lead) => <StatusBadge status={lead.status as any} />,
    },
    {
      header: '',
      className: 'text-right',
      exportValue: () => '',
      cell: (lead) => {
        const existingEnquiry = (enquiries || []).find(
          (enq) =>
            (enq.leadId && (enq.leadId === lead.id || enq.leadId === lead.leadNo)) ||
            (lead.convertedEnquiryId && (enq.id === lead.convertedEnquiryId || enq.enquiryNo === lead.convertedEnquiryId))
        );

        return (
          <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
            {existingEnquiry ? (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  router.push(`/crm/enquiries/new?id=${encodeURIComponent(existingEnquiry.id || existingEnquiry.enquiryNo)}`);
                }}
                className="h-8 px-2.5 border border-slate-300 hover:border-crm-brand-600 hover:bg-crm-brand-50 text-slate-700 hover:text-crm-brand-800 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                title={`View enquiry (${existingEnquiry.enquiryNo || existingEnquiry.id})`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Enquiry</span>
              </button>
            ) : (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  router.push(`/crm/enquiries/new?leadId=${encodeURIComponent(lead.id || lead.leadNo)}`);
                }}
                className="h-8 px-2.5 bg-crm-brand-700 hover:bg-crm-brand-800 text-white rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                title="Create a technical enquiry for this lead"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Enquiry</span>
              </button>
            )}
            <button
              onClick={(e) => handleOpenEdit(lead, e)}
              title="Edit lead"
              className="w-8 h-8 flex items-center justify-center text-slate-500 hover:text-crm-brand-700 hover:bg-crm-brand-50 rounded-md transition cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setDeletingLead(lead);
              }}
              title="Delete lead"
              className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="w-full space-y-4 text-[13px] pb-10">
      {/* SUCCESS NOTIFICATION TOAST */}
      {successMsg && (
        <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center justify-between gap-2 animate-in fade-in duration-200 shadow-2xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span className="font-semibold">{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg('')} className="text-emerald-700 hover:text-emerald-900 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 3. LEADS TABLE (CLIENT-READY, COMPACT & INTUITIVE) */}
      <div className="space-y-3">
        <DataTable
          title="Leads"
          addLabel="New lead"
          addHref="/crm/leads/new"
          actions={
            <>
            <LeadsExcelImport />
            <Link
              href="/crm/quotations/new"
              className="h-10 px-3 flex items-center gap-1.5 rounded-[10px] border border-[color:var(--line)] bg-[color:var(--panel)] hover:bg-crm-brand-50 text-[13px] font-semibold"
              title="New quotation"
            >
              <FileText className="w-4 h-4" />
              <span className="hidden 2xl:inline">New quotation</span>
            </Link>
            </>
          }
          summary={
            <SummaryStrip
            items={[
              { label: 'Total leads', value: totalLeads, hint: totalPipelineBudget > 0 ? formatCurrency(totalPipelineBudget) : undefined },
              { label: 'Active', value: activeLeads, tone: 'info', hint: activePipelineBudget > 0 ? formatCurrency(activePipelineBudget) : undefined },
              { label: 'Won / converted', value: wonLeads, tone: 'good', hint: totalLeads > 0 ? `${Math.round((wonLeads / totalLeads) * 100)}%` : undefined },
              { label: 'Quotations', value: totalQuotations, hint: `${activeQuotations} active`, href: '/crm/quotations' },
            ]}
          />
          }
          columns={leadColumns}
          data={filteredLeads}
          searchPlaceholder="Search leads by company, machine, contact..."
          onRowClick={(lead) => router.push(`/crm/leads/${lead.id}`)}
          filterComponent={
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="w-36 sm:w-40">
                <CustomSelect
                  fullWidth={true}
                  size="sm"
                  value={leadStatusFilter}
                  onChange={(val) => setLeadStatusFilter(val)}
                >
                  <option value="all">All Statuses ({validLeads.length})</option>
                  <option value="new">New Lead</option>
                  <option value="contacted">Contacted</option>
                  <option value="qualified">Qualified</option>
                  <option value="requirement_received">Requirement</option>
                  <option value="quotation_sent">Quotation Sent</option>
                  <option value="won">Won / Converted</option>
                  <option value="lost">Lost</option>
                </CustomSelect>
              </div>

              <div className="w-32 sm:w-36">
                <CustomSelect
                  fullWidth={true}
                  size="sm"
                  value={leadSourceFilter}
                  onChange={(val) => setLeadSourceFilter(val)}
                >
                  <option value="all">All Sources</option>
                  <option value="exhibition">Exhibition</option>
                  <option value="website">Website</option>
                  <option value="phone">Direct Phone</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="referral">Referral</option>
                </CustomSelect>
              </div>
            </div>
          }
        />
      </div>

      {/* ---------------------------------------------------------------------- */}
      {/* MODAL 1: EDIT LEAD MODAL (FULL CRUD, ROBUST BACKEND SYNC)              */}
      {/* ---------------------------------------------------------------------- */}
      {editingLead && (
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl max-w-xl w-full p-6 shadow-2xl animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[color:var(--crm-border-default)] pb-3 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[color:var(--crm-brand-50)] border border-[color:var(--crm-border-default)] flex items-center justify-center text-[#47536E]">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-[color:var(--crm-text-primary)]">Edit Lead Details</h3>
                  <p className="text-[11px] text-[color:var(--crm-text-secondary)] font-mono">Ref: {getCleanRef(editingLead)}</p>
                </div>
              </div>
              <button
                onClick={() => setEditingLead(null)}
                className="text-[color:var(--crm-text-secondary)] hover:text-[color:var(--crm-text-primary)] p-1 rounded-lg hover:bg-[color:var(--crm-bg-app)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditLead} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">
                  Company Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editLeadData.companyName || ''}
                  onChange={(e) => setEditLeadData((prev) => ({ ...prev, companyName: e.target.value }))}
                  className="w-full px-3 py-2 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl font-bold text-[color:var(--crm-text-primary)] focus:outline-none focus:border-[color:var(--crm-brand-700)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">
                    Contact Person <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editLeadData.contactPerson || ''}
                    onChange={(e) => setEditLeadData((prev) => ({ ...prev, contactPerson: e.target.value }))}
                    className="w-full px-3 py-2 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl focus:outline-none focus:border-[color:var(--crm-brand-700)]"
                  />
                </div>
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">
                    Mobile Number <span className="text-[10px] font-normal text-[color:var(--crm-text-tertiary)]">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    maxLength={10}
                    value={editLeadData.mobile || ''}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/\D/g, '').slice(0, 10);
                      setEditLeadData((prev) => ({ ...prev, mobile: clean }));
                    }}
                    className="w-full px-3 py-2 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl font-mono focus:outline-none focus:border-[color:var(--crm-brand-700)]"
                    placeholder="10-digit mobile (optional)"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">
                  Email Address <span className="text-[10px] font-normal text-[color:var(--crm-text-tertiary)]">(Optional)</span>
                </label>
                <input
                  type="email"
                  value={editLeadData.email || ''}
                  onChange={(e) => setEditLeadData((prev) => ({ ...prev, email: e.target.value }))}
                  className="w-full px-3 py-2 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl focus:outline-none focus:border-[color:var(--crm-brand-700)]"
                  placeholder="name@company.com (optional)"
                />
              </div>

              <div>
                <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">
                  Address <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  value={editLeadData.address || ''}
                  onChange={(e) => setEditLeadData((prev) => ({ ...prev, address: e.target.value }))}
                  className="w-full px-3 py-2 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl focus:outline-none focus:border-[color:var(--crm-brand-700)]"
                  placeholder="e.g. Plot No. 42, GIDC Industrial Estate..."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">City</label>
                  <input
                    type="text"
                    value={editLeadData.city || ''}
                    onChange={(e) => setEditLeadData((prev) => ({ ...prev, city: e.target.value }))}
                    className="w-full px-3 py-2 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl focus:outline-none focus:border-[color:var(--crm-brand-700)]"
                    placeholder="City"
                  />
                </div>
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">State</label>
                  <input
                    type="text"
                    value={editLeadData.state || ''}
                    onChange={(e) => setEditLeadData((prev) => ({ ...prev, state: e.target.value }))}
                    className="w-full px-3 py-2 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl focus:outline-none focus:border-[color:var(--crm-brand-700)]"
                    placeholder="State"
                  />
                </div>
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Pincode</label>
                  <input
                    type="text"
                    value={editLeadData.pincode || ''}
                    onChange={(e) => setEditLeadData((prev) => ({ ...prev, pincode: e.target.value }))}
                    className="w-full px-3 py-2 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl focus:outline-none focus:border-[color:var(--crm-brand-700)]"
                    placeholder="Pincode"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Product / Machine</label>
                  <input
                    type="text"
                    value={editLeadData.productName || ''}
                    onChange={(e) => setEditLeadData((prev) => ({ ...prev, productName: e.target.value }))}
                    className="w-full px-3 py-2 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl focus:outline-none focus:border-[color:var(--crm-brand-700)]"
                    placeholder="e.g. Storage Tank"
                  />
                </div>
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Quantity</label>
                  <NumInput
                    type="number"
                    min={1}
                    value={editLeadData.quantity ?? 1}
                    onChange={(e) => setEditLeadData((prev) => ({ ...prev, quantity: Number(e.target.value) || 1 }))}
                    className="w-full px-3 py-2 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl focus:outline-none focus:border-[color:var(--crm-brand-700)]"
                  />
                </div>
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Budget (₹)</label>
                  <NumInput
                    type="number"
                    min={0}
                    value={editLeadData.budget ?? 0}
                    onChange={(e) => setEditLeadData((prev) => ({ ...prev, budget: Number(e.target.value) || 0 }))}
                    className="w-full px-3 py-2 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl focus:outline-none focus:border-[color:var(--crm-brand-700)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Status</label>
                  <select
                    value={editLeadData.status || 'new'}
                    onChange={(e) => setEditLeadData((prev) => ({ ...prev, status: e.target.value as any }))}
                    className="w-full px-3 py-2 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl focus:outline-none focus:border-[color:var(--crm-brand-700)]"
                  >
                    <option value="new">New</option>
                    <option value="contacted">Contacted</option>
                    <option value="qualified">Qualified</option>
                    <option value="proposal">Proposal</option>
                    <option value="negotiation">Negotiation</option>
                    <option value="won">Won</option>
                    <option value="lost">Lost</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Priority</label>
                  <select
                    value={editLeadData.priority || 'medium'}
                    onChange={(e) => setEditLeadData((prev) => ({ ...prev, priority: e.target.value as any }))}
                    className="w-full px-3 py-2 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl focus:outline-none focus:border-[color:var(--crm-brand-700)]"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Notes / Requirement</label>
                <textarea
                  rows={2}
                  value={editLeadData.notes || ''}
                  onChange={(e) => setEditLeadData((prev) => ({ ...prev, notes: e.target.value }))}
                  className="w-full px-3 py-2 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl focus:outline-none focus:border-[color:var(--crm-brand-700)]"
                  placeholder="Notes or special requirements..."
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[color:var(--crm-border-default)]">
                <button
                  type="button"
                  onClick={() => setEditingLead(null)}
                  disabled={isSavingEdit}
                  className="px-4 py-2 border border-[color:var(--crm-border-default)] rounded-xl hover:bg-slate-50 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="px-5 py-2 bg-crm-brand-700 hover:bg-crm-brand-800 text-white rounded-xl font-bold shadow-xs transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isSavingEdit ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Changes</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------------------------- */}
      {/* MODAL 2: DELETE CONFIRMATION MODAL                                     */}
      {/* ---------------------------------------------------------------------- */}
      {deletingLead && (
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl max-w-sm w-full p-6 shadow-2xl text-center space-y-3 animate-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-full bg-crm-brand-50 text-crm-brand-700 flex items-center justify-center mx-auto shadow-inner">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h4 className="font-extrabold text-base text-[color:var(--crm-text-primary)]">Delete Lead Record?</h4>
            <p className="text-xs text-[color:var(--crm-text-secondary)] leading-relaxed">
              Are you sure you want to permanently delete lead for <strong className="text-slate-900">{deletingLead.companyName}</strong> (Ref: {getCleanRef(deletingLead)})?
            </p>
            <p className="text-[10px] text-rose-600 font-medium bg-rose-50 p-2 rounded-lg border border-rose-200">
              This action cannot be undone and will remove the record from both local memory and the cloud database.
            </p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingLead(null)}
                disabled={isDeleting}
                className="px-4 py-2 border border-[color:var(--crm-border-default)] rounded-xl font-semibold hover:bg-slate-50 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs shadow-xs transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Yes, Delete Lead</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
