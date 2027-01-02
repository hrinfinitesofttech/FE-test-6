'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useERP } from '../../../context/ERPContext';
import { Enquiry, Lead } from '../../../types/crm';
import { StatusBadge } from '../../../components/workflow/StatusBadge';
import { formatDate, cn } from '../../../lib/utils';
import { ERPListPageLayout, ERPColumn } from '../../../components/ui/ERPListPageLayout';
import { SummaryStrip } from '../../../components/ui/Kpi';
import {
  HelpCircle,
  Plus,
  ArrowUpRight,
  Search,
  Sparkles,
  Building2,
  User,
  Mail,
  Phone,
  Calendar,
  CheckCircle2,
  FileText,
  FileCheck2,
  Pencil,
  Trash2,
  X,
  ExternalLink,
  Layers,
  ArrowRight,
  ClipboardList,
  Clock,
  Send,
  PhoneCall,
  AlertCircle,
  Eye,
} from 'lucide-react';

export default function EnquiriesRegisterPage() {
  const router = useRouter();
  const {
    enquiries,
    addEnquiry,
    updateEnquiry,
    deleteEnquiry,
    addFollowUp,
    followUps,
    quotations,
    leads,
    customers,
    currentUser,
    assignableStaff: availableEmployees,
    loadedModules,
  } = useERP();
  const employees = availableEmployees;

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEnquiry, setEditingEnquiry] = useState<Enquiry | null>(null);
  const [viewingEnquiry, setViewingEnquiry] = useState<Enquiry | null>(null);
  const [deletingEnquiry, setDeletingEnletingEnquiry] = useState<Enquiry | null>(null);

  // Follow-up modal states
  const [followUpEnquiry, setFollowUpEnquiry] = useState<Enquiry | null>(null);
  const [followUpDate, setFollowUpDate] = useState(new Date().toISOString().split('T')[0]);
  const [followUpTime, setFollowUpTime] = useState('11:00');
  const [followUpPurpose, setFollowUpPurpose] = useState('');
  const [followUpInterest, setFollowUpInterest] = useState<'interested' | 'not_interested' | 'in_discussion'>('interested');
  const [followUpAssignedToId, setFollowUpAssignedToId] = useState('');
  const [followUpNotes, setFollowUpNotes] = useState('');
  const [followUpNextDate, setFollowUpNextDate] = useState('');
  const [followUpError, setFollowUpError] = useState('');

  // Form states: Select customer (Lead), Product name, quantity, description
  const [selectedLeadId, setSelectedLeadId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [contactMobile, setContactMobile] = useState('');
  const [machineProduct, setMachineProduct] = useState('');
  const [quantity, setQuantity] = useState<number | ''>('');
  const [requirement, setRequirement] = useState('');
  const [status, setStatus] = useState<Enquiry['status']>('new');
  const [formError, setFormError] = useState('');
  const [successToast, setSuccessToast] = useState('');

  // Handle lead or customer selection for the enquiry
  const handleLeadSelect = (val: string) => {
    if (!val) {
      setSelectedLeadId('');
      setCustomerName('');
      setCustomerEmail('');
      setContactPerson('');
      setContactMobile('');
      return;
    }

    if (val.startsWith('lead:')) {
      const id = val.replace('lead:', '');
      setSelectedLeadId(id);
      const lead = leads.find((l) => l.id === id || l.leadNo === id);
      if (lead) {
        setCustomerName(lead.companyName || '');
        setCustomerEmail(lead.email || '');
        setContactPerson(
          lead.contactPerson && lead.contactPerson !== 'Contact Person' && lead.contactPerson !== 'Contact'
            ? lead.contactPerson
            : ''
        );
        setContactMobile(lead.mobile && lead.mobile !== '9999999999' ? lead.mobile : '');
        // Do not auto-fill machineProduct, quantity, or requirement so fields remain clean with placeholders
      }
    } else if (val.startsWith('cust:')) {
      const id = val.replace('cust:', '');
      setSelectedLeadId('');
      const cust = customers.find((c) => c.id === id || c.customerCode === id);
      if (cust) {
        setCustomerName(cust.companyName || '');
        setCustomerEmail(cust.email || '');
        setContactPerson(
          cust.contactPerson && cust.contactPerson !== 'Contact Person' && cust.contactPerson !== 'Contact'
            ? cust.contactPerson
            : ''
        );
        setContactMobile(cust.mobile && cust.mobile !== '9999999999' ? cust.mobile : '');
      }
    } else {
      setSelectedLeadId(val);
      const lead = leads.find((l) => l.id === val || l.leadNo === val);
      if (lead) {
        setCustomerName(lead.companyName || '');
        setCustomerEmail(lead.email || '');
        setContactPerson(
          lead.contactPerson && lead.contactPerson !== 'Contact Person' && lead.contactPerson !== 'Contact'
            ? lead.contactPerson
            : ''
        );
        setContactMobile(lead.mobile && lead.mobile !== '9999999999' ? lead.mobile : '');
      }
    }
  };

  const openCreateModal = () => {
    setEditingEnquiry(null);
    setSelectedLeadId('');
    setCustomerName('');
    setCustomerEmail('');
    setContactPerson('');
    setContactMobile('');
    setMachineProduct('');
    setQuantity('');
    setRequirement('');
    setStatus('new');
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditModal = (enq: Enquiry) => {
    setEditingEnquiry(enq);
    setSelectedLeadId(enq.leadId || '');
    setCustomerName(enq.customerName || '');
    setCustomerEmail(enq.customerEmail || '');
    setContactPerson(enq.contactPerson || '');
    setContactMobile(enq.contactMobile || '');
    setMachineProduct(enq.machineProduct || '');
    setQuantity(enq.quantity || 1);
    setRequirement(enq.requirement || enq.specification || '');
    setStatus(enq.status || 'new');
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) {
      setFormError('Please select a Customer (Lead).');
      return;
    }
    if (!machineProduct.trim()) {
      setFormError('Product Name is required.');
      return;
    }
    const numQty = typeof quantity === 'number' ? quantity : parseInt(String(quantity), 10);
    if (!quantity || isNaN(numQty) || numQty < 1) {
      setFormError('Quantity must be at least 1.');
      return;
    }

    try {
      if (editingEnquiry) {
        updateEnquiry(editingEnquiry.id, {
          leadId: selectedLeadId || editingEnquiry.leadId || undefined,
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim() || editingEnquiry.customerEmail,
          contactPerson: contactPerson.trim() || editingEnquiry.contactPerson,
          contactMobile: contactMobile.trim() || editingEnquiry.contactMobile,
          machineProduct: machineProduct.trim(),
          quantity: numQty,
          requirement: requirement.trim() || `Enquiry for ${machineProduct.trim()}`,
          specification: requirement.trim(),
          status,
        });
        setSuccessToast(`Enquiry ${editingEnquiry.enquiryNo || editingEnquiry.id} updated successfully!`);
      } else {
        const created = addEnquiry({
          leadId: selectedLeadId || undefined,
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim() || '',
          contactPerson: contactPerson.trim() || '',
          contactMobile: contactMobile.trim() || '',
          machineProduct: machineProduct.trim(),
          quantity: numQty,
          requirement: requirement.trim() || `Enquiry for ${machineProduct.trim()}`,
          specification: requirement.trim(),
          expectedDelivery: '',
          assignedPersonId: currentUser?.id || '',
          assignedPersonName: currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : 'Pravin Patel',
          status: 'new',
        });
        setSuccessToast(`New Enquiry ${created.enquiryNo} created successfully!`);
      }
      setIsModalOpen(false);
      setTimeout(() => setSuccessToast(''), 4000);
    } catch (err: any) {
      setFormError(err.message || 'Failed to save enquiry.');
    }
  };

  const handleDelete = () => {
    if (deletingEnquiry) {
      deleteEnquiry(deletingEnquiry.id);
      setSuccessToast(`Enquiry ${deletingEnquiry.enquiryNo || deletingEnquiry.id} deleted.`);
      setDeletingEnletingEnquiry(null);
      setTimeout(() => setSuccessToast(''), 4000);
    }
  };

  const openFollowUpModal = (enq: Enquiry) => {
    setFollowUpEnquiry(enq);
    setFollowUpDate(new Date().toISOString().split('T')[0]);
    setFollowUpTime('11:00');
    setFollowUpPurpose(`Inquiry follow-up for ${enq.machineProduct}`);
    setFollowUpInterest('interested');
    const allStaff = availableEmployees && availableEmployees.length > 0 ? availableEmployees : employees || [];
    const defaultStaffId = enq.assignedPersonId || (allStaff[0]?.id || 'EMP-001');
    setFollowUpAssignedToId(defaultStaffId);
    setFollowUpNotes('');
    const d = new Date();
    d.setDate(d.getDate() + 3);
    setFollowUpNextDate(d.toISOString().split('T')[0]);
    setFollowUpError('');
  };

  const handleFollowUpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!followUpEnquiry) return;
    if (!followUpDate) {
      setFollowUpError('Please select a Follow-up Date.');
      return;
    }

    const allStaff = availableEmployees && availableEmployees.length > 0 ? availableEmployees : employees || [];
    const assigned = allStaff.find((s) => s.id === followUpAssignedToId);
    const assignedName = assigned
      ? assigned.name || `${assigned.firstName || ''} ${assigned.lastName || ''}`.trim()
      : followUpEnquiry.assignedPersonName || 'Sales Team';

    let timeDisplay = followUpTime || '11:00 AM';
    if (followUpTime && followUpTime.includes(':')) {
      const [h, m] = followUpTime.split(':');
      const hour = parseInt(h, 10);
      const ampm = hour >= 12 ? 'PM' : 'AM';
      const hour12 = hour % 12 || 12;
      timeDisplay = `${hour12}:${m} ${ampm}`;
    }

    addFollowUp({
      leadOrCustomerId: followUpEnquiry.leadId || followUpEnquiry.customerId || followUpEnquiry.id,
      leadOrCustomerName: followUpEnquiry.customerName,
      entityType: 'enquiry',
      enquiryId: followUpEnquiry.enquiryNo || followUpEnquiry.id,
      type: 'call',
      assignedToId: followUpAssignedToId || followUpEnquiry.assignedPersonId || 'EMP-001',
      assignedToName: assignedName,
      date: followUpDate,
      time: timeDisplay,
      priority: 'medium',
      purpose: followUpPurpose.trim() || `Follow-up for ${followUpEnquiry.machineProduct}`,
      notes: followUpNotes.trim(),
      interestStatus: followUpInterest,
      productItem: followUpEnquiry.machineProduct,
      nextFollowUpDate: followUpNextDate || undefined,
      status: 'pending',
    });

    setSuccessToast(`Follow-up scheduled for ${followUpEnquiry.customerName} (${followUpEnquiry.enquiryNo || followUpEnquiry.id})! Added to Follow-ups register.`);
    setFollowUpEnquiry(null);
    setTimeout(() => setSuccessToast(''), 5000);
  };

  // KPIs
  const totalEnquiries = enquiries.length;
  const activeEnquiries = enquiries.filter(
    (e) => e.status === 'new' || e.status === 'under_review' || e.status === 'requirement_pending' || e.status === 'technical_review'
  ).length;
  const quotationsDispatched = enquiries.filter(
    (e) => e.status === 'quotation_sent' || !!e.quotationId
  ).length;
  const convertedEnquiries = enquiries.filter(
    (e) => e.status === 'converted'
  ).length;

  // Helper to cross-resolve real customer, contact, product, and spec from linked Quotations/Leads/Customers
  const resolveEnquiry = (e: Enquiry) => {
    // 1. Linked Quotation lookup
    const q = (quotations || []).find(
      (item) => item.enquiryId === e.id || item.enquiryId === e.enquiryNo || (e.quotationId && item.id === e.quotationId)
    );
    // 2. Linked Lead lookup
    const leadId = e.leadId || q?.leadId;
    const l = (leads || []).find((item) => item.id === leadId || item.leadNo === leadId);
    // 3. Linked Customer lookup
    const c = (customers || []).find((item) => item.id === e.customerId || item.customerCode === e.customerId);

    let customerName = e.customerName;
    if (!customerName || customerName === 'Valued Customer') {
      customerName = q?.customerName || l?.companyName || c?.companyName || 'Valued Customer';
    }

    let contactPerson = e.contactPerson;
    if (!contactPerson || contactPerson === 'N/A' || contactPerson === 'Contact Person' || contactPerson === 'Contact') {
      contactPerson = q?.contactPerson || l?.contactPerson || c?.contactPerson || '';
    }

    let contactMobile = e.contactMobile;
    if (!contactMobile || contactMobile === '9999999999') {
      contactMobile = q?.contactMobile || l?.mobile || c?.mobile || '';
    }

    let customerEmail = e.customerEmail;
    if (!customerEmail) {
      customerEmail = q?.contactEmail || l?.email || c?.email || '';
    }

    let machineProduct = e.machineProduct;
    if (!machineProduct || machineProduct === 'Process Equipment') {
      machineProduct = (q as any)?.machineProduct || q?.latestSummary?.machineProduct || l?.productName || '';
      if (!machineProduct || machineProduct === 'Process Equipment') {
        machineProduct = 'Process Equipment';
      }
    }

    let specification = e.specification || '';
    let requirement = e.requirement || '';
    if ((!specification || specification === 'Customer Requirement') && requirement && requirement !== 'Customer Requirement') {
      specification = requirement;
    } else if ((!requirement || requirement === 'Customer Requirement') && specification && specification !== 'Customer Requirement') {
      requirement = specification;
    }

    return {
      customerName,
      contactPerson,
      contactMobile,
      customerEmail,
      machineProduct,
      specification,
      requirement,
      leadId: leadId || '',
      linkedQuotation: q,
      linkedLead: l,
      linkedCustomer: c,
    };
  };

  // Filtered List with resolved data
  const filteredEnquiries = useMemo(() => {
    return enquiries.filter((e) => {
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const res = resolveEnquiry(e);
        const matchesNo = (e.enquiryNo || e.id || '').toLowerCase().includes(q);
        const matchesCust = (res.customerName || '').toLowerCase().includes(q);
        const matchesEmail = (res.customerEmail || '').toLowerCase().includes(q);
        const matchesPerson = (res.contactPerson || '').toLowerCase().includes(q);
        const matchesProd = (res.machineProduct || '').toLowerCase().includes(q);
        const matchesSpec = (res.specification || '').toLowerCase().includes(q);
        if (!matchesNo && !matchesCust && !matchesEmail && !matchesPerson && !matchesProd && !matchesSpec) {
          return false;
        }
      }
      return true;
    });
  }, [enquiries, statusFilter, searchQuery, quotations, leads, customers]);

  const handleExportCSV = () => {
    const csv = [
      'Enquiry No,Customer,Contact Person,Email,Equipment,Qty,Date,Target Date,Assigned Engineer,Status',
      ...filteredEnquiries.map((e) => {
        const res = resolveEnquiry(e);
        return `"${e.enquiryNo || e.id}","${res.customerName}","${res.contactPerson}","${res.customerEmail}","${res.machineProduct}","${e.quantity || 1}","${e.enquiryDate || ''}","${e.expectedDelivery || ''}","${e.assignedPersonName || ''}","${e.status || ''}"`;
      }),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Enquiries_Register_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  // Compact columns: one line per record, secondary info in muted text
  const columns: ERPColumn<Enquiry>[] = [
    {
      key: 'enquiryNo',
      header: 'Enquiry',
      cell: (e) => (
        <div className="leading-tight">
          <button
            onClick={() => setViewingEnquiry(e)}
            className="font-semibold text-crm-brand-700 hover:underline erp-num cursor-pointer text-left"
            title="View enquiry details"
          >
            {e.enquiryNo || e.id}
          </button>
          <div className="text-xs text-slate-500 erp-num mt-0.5">{e.enquiryDate ? formatDate(e.enquiryDate) : '—'}</div>
        </div>
      ),
    },
    {
      key: 'customerName',
      header: 'Customer',
      cell: (e) => {
        const res = resolveEnquiry(e);
        const sub = `${res.contactPerson || '—'}${res.contactMobile ? ` · ${res.contactMobile}` : ''}`;
        return (
          <div className="leading-tight min-w-[180px] max-w-[280px]">
            <div className="font-semibold text-slate-900 truncate" title={res.customerName}>{res.customerName}</div>
            <div className="text-xs text-slate-500 truncate mt-0.5" title={sub}>
              {sub}
            </div>
          </div>
        );
      },
    },
    {
      key: 'machineProduct',
      header: 'Equipment',
      cell: (e) => {
        const res = resolveEnquiry(e);
        const qtyTxt = (e.products || []).length > 1 ? `· ${(e.products || []).length} products, ${e.quantity || 1} pcs` : `× ${e.quantity || 1}`;
        const sub = e.expectedDelivery ? `Due ${formatDate(e.expectedDelivery)}` : res.leadId ? `Lead ${res.leadId}` : 'Direct';
        return (
          <div className="leading-tight min-w-[190px] max-w-[320px]">
            <div className="text-slate-800 truncate" title={`${res.machineProduct} ${qtyTxt}`}>
              {res.machineProduct}{' '}
              <span className="text-slate-400">{qtyTxt}</span>
            </div>
            <div className="text-xs text-slate-500 truncate mt-0.5" title={sub}>
              {sub}
            </div>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      cell: (e) => <StatusBadge status={e.status as any} />,
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      cell: (e) => {
        const res = resolveEnquiry(e);
        const existingFollowUp = (followUps || []).find(
          (f) =>
            (f.enquiryId && (f.enquiryId === e.id || f.enquiryId === e.enquiryNo)) ||
            (f.leadOrCustomerId && (f.leadOrCustomerId === e.id || f.leadOrCustomerId === e.leadId))
        );
        const existingQtn = res.linkedQuotation || (quotations || []).find(
          (q) =>
            (q.enquiryId && (q.enquiryId === e.id || q.enquiryId === e.enquiryNo)) ||
            ((q as any).enquiryNumber && (q as any).enquiryNumber === e.enquiryNo)
        );
        const base = 'w-8 h-8 flex items-center justify-center rounded-md transition cursor-pointer';
        const idle = 'text-slate-500 hover:text-crm-brand-700 hover:bg-crm-brand-50';
        const done = 'text-crm-brand-700 bg-crm-brand-50 hover:bg-crm-brand-100';

        return (
          <div className="flex items-center justify-end gap-0.5 whitespace-nowrap" onClick={(ev) => ev.stopPropagation()}>
            <button
              onClick={() =>
                existingFollowUp
                  ? router.push(`/crm/follow-ups?search=${encodeURIComponent(e.enquiryNo || res.customerName)}`)
                  : router.push(`/crm/follow-ups/new?enquiryId=${encodeURIComponent(e.id || e.enquiryNo)}`)
              }
              className={cn(base, existingFollowUp ? done : idle)}
              title={existingFollowUp ? `View follow-up (${existingFollowUp.followUpNo || existingFollowUp.id})` : 'Schedule follow-up'}
              aria-label={existingFollowUp ? 'View follow-up' : 'Schedule follow-up'}
            >
              <PhoneCall className="w-4 h-4" />
            </button>
            <button
              onClick={() =>
                existingQtn
                  ? router.push(`/crm/quotations/${encodeURIComponent(existingQtn.id)}`)
                  : router.push(`/crm/quotations/new?enquiryId=${encodeURIComponent(e.id || e.enquiryNo)}`)
              }
              className={cn(base, existingQtn ? done : idle)}
              title={existingQtn ? `Open quotation (${existingQtn.quotationNumber || existingQtn.id})` : 'Create quotation'}
              aria-label={existingQtn ? 'Open quotation' : 'Create quotation'}
            >
              <FileCheck2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => router.push(`/crm/enquiries/new?id=${encodeURIComponent(e.id || e.enquiryNo)}`)}
              title="Edit enquiry"
              className={cn(base, idle)}
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              onClick={() => setDeletingEnletingEnquiry(e)}
              title="Delete enquiry"
              className={cn(base, 'text-slate-400 hover:text-red-600 hover:bg-red-50')}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-3 text-[13px]">
      {/* Toast Alert */}
      {successToast && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg font-medium flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{successToast}</span>
          </div>
          <button onClick={() => setSuccessToast('')} className="text-emerald-700 hover:text-emerald-900">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <ERPListPageLayout<Enquiry>
        breadcrumbs={['DASHBOARD', 'CRM & SALES', 'ENQUIRIES']}
        title="Lead & Inquiry"
        summary={
          <SummaryStrip
            items={[
              { label: 'Total enquiries', value: totalEnquiries },
              { label: 'Active', value: activeEnquiries, tone: 'warn', hint: 'in evaluation' },
              { label: 'Quotations sent', value: quotationsDispatched, tone: 'info' },
              { label: 'Converted', value: convertedEnquiries, tone: 'good', hint: 'to sales orders' },
            ]}
          />
        }
        columns={columns}
        data={filteredEnquiries}
        searchPlaceholder="Search enquiry, customer…"
        addNewLabel="New enquiry"
        onAddNew={() => router.push('/crm/enquiries/new')}
        onExport={handleExportCSV}
        filterDrawerContent={
          <select
            value={statusFilter}
            onChange={(ev) => setStatusFilter(ev.target.value)}
            className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-[13px] font-medium text-slate-700 cursor-pointer"
            aria-label="Filter by status"
          >
            <option value="all">All statuses ({enquiries.length})</option>
            <option value="new">New</option>
            <option value="under_review">Under review</option>
            <option value="technical_review">Technical review</option>
            <option value="quotation_ready">Quotation ready</option>
            <option value="quotation_sent">Quotation sent</option>
            <option value="converted">Converted</option>
            <option value="closed">Closed</option>
          </select>
        }
      />

      {/* View Technical Enquiry Details Modal */}
      {viewingEnquiry && (() => {
        const res = resolveEnquiry(viewingEnquiry);
        const existingQtn = res.linkedQuotation || (quotations || []).find(
          (q) =>
            (q.enquiryId && (q.enquiryId === viewingEnquiry.id || q.enquiryId === viewingEnquiry.enquiryNo)) ||
            ((q as any).enquiryNumber && (q as any).enquiryNumber === viewingEnquiry.enquiryNo)
        );

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
            <div className="bg-white rounded-2xl max-w-2xl w-full border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
              {/* Header */}
              <div className="bg-gradient-to-r from-purple-900 to-indigo-900 text-white p-5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center font-bold text-white border border-white/20">
                    <FileText className="w-5 h-5 text-purple-200" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-mono font-bold text-base tracking-wide text-white">
                        {viewingEnquiry.enquiryNo || viewingEnquiry.id}
                      </h2>
                      <StatusBadge status={viewingEnquiry.status as any} />
                    </div>
                    <p className="text-[11px] text-purple-200 mt-0.5">
                      Enquiry Date: {viewingEnquiry.enquiryDate ? formatDate(viewingEnquiry.enquiryDate) : 'N/A'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setViewingEnquiry(null)}
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <div className="p-6 overflow-y-auto space-y-5 text-xs">
                {/* Customer Information Card */}
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-purple-600" />
                    <span>Customer & Contact Details</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <div className="text-[10px] text-slate-400">Company / Account Name</div>
                      <div className="font-bold text-slate-900 text-sm">{res.customerName}</div>
                      {res.leadId && (
                        <div className="text-[10px] text-purple-700 font-mono mt-0.5">
                          Linked Lead: <strong>{res.leadId}</strong>
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">Contact Person</div>
                      <div className="font-semibold text-slate-800 flex items-center gap-1.5 mt-0.5">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        <span>{res.contactPerson || 'N/A'}</span>
                      </div>
                    </div>
                    {res.contactMobile && (
                      <div>
                        <div className="text-[10px] text-slate-400">Phone / Mobile</div>
                        <div className="font-mono text-slate-800 flex items-center gap-1.5 mt-0.5">
                          <Phone className="w-3.5 h-3.5 text-slate-400" />
                          <span>{res.contactMobile}</span>
                        </div>
                      </div>
                    )}
                    {res.customerEmail && (
                      <div>
                        <div className="text-[10px] text-slate-400">Email Address</div>
                        <div className="font-mono text-slate-800 flex items-center gap-1.5 mt-0.5">
                          <Mail className="w-3.5 h-3.5 text-slate-400" />
                          <span>{res.customerEmail}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Product & Scope Details */}
                <div className="p-4 bg-purple-50/50 border border-purple-100 rounded-xl space-y-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-purple-900 flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5 text-purple-600" />
                    <span>Equipment & Requirement Scope</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div>
                      <div className="text-[10px] text-slate-500">Equipment / Product</div>
                      <div className="font-bold text-slate-900 mt-0.5">{res.machineProduct}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500">Quantity</div>
                      <div className="font-mono font-bold text-purple-800 mt-0.5">
                        {viewingEnquiry.quantity || 1} {viewingEnquiry.unitOfMeasure || 'Unit'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500">Target Delivery</div>
                      <div className="font-mono text-amber-800 font-semibold mt-0.5">
                        {viewingEnquiry.expectedDelivery ? formatDate(viewingEnquiry.expectedDelivery) : 'Not Specified'}
                      </div>
                    </div>
                  </div>

                  {/* Full Specifications / Requirement Description */}
                  {(res.specification || res.requirement) && (
                    <div className="pt-2 border-t border-purple-100/80">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                        Technical Specifications & Scope
                      </div>
                      <div className="p-3.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 font-mono whitespace-pre-line leading-relaxed shadow-xs max-h-56 overflow-y-auto">
                        {res.specification || res.requirement}
                      </div>
                    </div>
                  )}
                </div>

                {/* Assigned Engineer & Status */}
                <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                  <div>
                    <span className="text-slate-500">Assigned Engineer: </span>
                    <strong className="text-slate-800">{viewingEnquiry.assignedPersonName || 'Pravin Patel'}</strong>
                  </div>
                  {existingQtn && (
                    <div className="font-mono text-[11px] text-blue-700 font-bold flex items-center gap-1">
                      <span>Quotation: {existingQtn.quotationNumber || existingQtn.id}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Footer Actions */}
              <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex items-center justify-between gap-3">
                <button
                  onClick={() => setViewingEnquiry(null)}
                  className="px-4 py-2 border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-xl font-bold transition text-xs cursor-pointer"
                >
                  Close
                </button>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const target = viewingEnquiry;
                      setViewingEnquiry(null);
                      router.push(`/crm/enquiries/new?id=${encodeURIComponent(target.id || target.enquiryNo)}`);
                    }}
                    className="px-4 py-2 bg-purple-700 hover:bg-purple-800 text-white rounded-xl font-bold transition text-xs shadow-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit Enquiry</span>
                  </button>

                  {existingQtn ? (
                    <button
                      onClick={() => {
                        setViewingEnquiry(null);
                        router.push(`/crm/quotations/${encodeURIComponent(existingQtn.id)}`);
                      }}
                      className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-xl font-bold transition text-xs shadow-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View Quotation</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        const target = viewingEnquiry;
                        setViewingEnquiry(null);
                        router.push(`/crm/quotations/new?enquiryId=${encodeURIComponent(target.id || target.enquiryNo)}`);
                      }}
                      className="px-4 py-2 bg-crm-brand-700 hover:bg-crm-brand-800 text-white rounded-xl font-bold transition text-xs shadow-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileCheck2 className="w-3.5 h-3.5" />
                      <span>Create Quotation</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Delete Confirmation Modal */}
      {deletingEnquiry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full border border-[color:var(--crm-border-default)] shadow-xl p-5 space-y-4">
            <h3 className="font-bold text-sm text-[color:var(--crm-text-primary)]">Delete Enquiry?</h3>
            <p className="text-xs text-[color:var(--crm-text-secondary)]">
              Are you sure you want to delete enquiry <span className="font-mono font-bold">{deletingEnquiry.enquiryNo || deletingEnquiry.id}</span> for <strong className="text-slate-800">{deletingEnquiry.customerName}</strong>? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDeletingEnletingEnquiry(null)}
                className="px-3.5 py-1.5 border border-[color:var(--crm-border-default)] text-[color:var(--crm-text-secondary)] rounded-lg font-bold text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold text-xs shadow-xs"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      </div>
  );
}
