'use client';

import { DateInput } from '@/components/ui/DateInput';
import { withPeriod } from '../../../../lib/poPeriod';
import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useERP } from '../../../../context/ERPContext';
import { toast } from '@/context/ToastContext';
import { api } from '../../../../lib/apiClient';
import { StatusBadge } from '../../../../components/workflow/StatusBadge';
import { formatCurrency, formatDate } from '../../../../lib/utils';
import { printContent } from '@/lib/printUtils';
import NumberInput from '../../../../components/common/NumberInput';
import { canApproveQuotation, isRevisionApproved, isSelfQuotation } from '../../../../lib/quotationApproval';
import {
  ArrowLeft,
  Printer,
  FileCheck2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Info,
  Plus,
  Send,
  Building,
  Calendar,
  Layers,
  Sparkles,
  PhoneCall,
  MessageSquare,
  Mail,
  Loader2,
  FileDown,
  FileText,
} from 'lucide-react';
import { Quotation, QuotationItem, QuotationRevision } from '../../../../types/crm';
import { Pencil, Save as SaveIcon, X as XIcon } from 'lucide-react';
import { computeQuotationTotals, isRevisionEditable, itemAmount, rateFromTotal, validateQuotationItems } from '../../../../lib/quotationMath';

// Helper to cleanly parse specification & description points into separate lines
const parseDescriptionPoints = (item: any): string[] => {
  if (Array.isArray(item?.descriptionLines) && item.descriptionLines.length > 0) {
    const valid = item.descriptionLines.map((s: any) => String(s || '').trim()).filter(Boolean);
    if (valid.length > 0) return valid;
  }
  const raw = String(item?.description || '').trim();
  if (!raw) return [];

  let parts: string[] = [];
  if (raw.includes('\n')) {
    parts = raw.split('\n');
  } else if (raw.includes('• •')) {
    parts = raw.split('• •');
  } else if (raw.includes(' • ')) {
    parts = raw.split(' • ');
  } else if (raw.includes('•')) {
    parts = raw.split('•');
  } else if (raw.includes('; ')) {
    parts = raw.split('; ');
  } else {
    parts = [raw];
  }

  return parts
    .map((p) => p.replace(/^[•\s\-\*\d+\.]+/g, '').trim())
    .filter(Boolean);
};

const DEFAULT_TERMS = [
  'Prices Ex-Works Makarpura, Vadodara. Freight extra at actuals.',
  'GST: 18% extra as applicable at the time of final invoicing / dispatch.',
  'Payment Terms: 30% advance along with order confirmation, balance 70% against proforma invoice before dispatch.',
  'Delivery Schedule: 6 to 8 weeks from date of technically and commercially clear purchase order and approved engineering drawings.',
  'Warranty: 12 months from the date of commissioning or 18 months from delivery against manufacturing defects.',
];

export default function QuotationDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { quotations, leads, enquiries, customers, addQuotationRevision, updateQuotationStatus, updateQuotationRevision, currentUser, addCustomerPO, addFollowUp, sendNotification } = useERP();

  const quotationId = String(params.id);
  const contextQuotation = quotations.find((q) => q.id === quotationId);
  const [freshQuotation, setFreshQuotation] = useState<Quotation | null>(null);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReasonInput, setRejectReasonInput] = useState('');

  // Always refresh this quotation from the server on open / approval changes so owners never see stale "Internal Review"
  useEffect(() => {
    let active = true;
    const pull = () => {
      api.crm.quotations.get(quotationId, true).then((res) => {
        if (active && res && (res.id || res.quotationNumber)) {
          setFreshQuotation(res);
        }
      }).catch(() => {});
    };
    pull();
    const onChanged = () => pull();
    window.addEventListener('uma-approvals-changed', onChanged);
    return () => {
      active = false;
      window.removeEventListener('uma-approvals-changed', onChanged);
    };
  }, [quotationId]);

  const quotation: Quotation | undefined =
    freshQuotation && Array.isArray(freshQuotation.revisions) && freshQuotation.revisions.length > 0
      ? ({ ...(contextQuotation || {}), ...freshQuotation } as Quotation)
      : contextQuotation;

  // Clear local server snapshot when user mutates the quotation in context so edits/revisions appear immediately
  useEffect(() => {
    setFreshQuotation(null);
  }, [contextQuotation?.revisions]);

  // Link lead, enquiry, customer to automatically discover contact email
  const linkedLead = leads.find(
    (l) =>
      (quotation?.leadId && (l.id === quotation.leadId || l.leadNo === quotation.leadId)) ||
      (quotation?.customerName && l.companyName?.toLowerCase().trim() === quotation.customerName?.toLowerCase().trim())
  );
  const linkedEnquiry = enquiries.find(
    (e) => quotation?.enquiryId && (e.id === quotation.enquiryId || e.enquiryNo === quotation.enquiryId)
  );
  const linkedCustomer = customers.find(
    (c) => quotation?.customerId && (c.id === quotation.customerId || c.customerCode === quotation.customerId)
  );

  const resolvedEmail = String(
    quotation?.contactEmail ||
    linkedLead?.email ||
    linkedEnquiry?.customerEmail ||
    linkedCustomer?.email ||
    ''
  ).trim();

  const [selectedRevNum, setSelectedRevNum] = useState<string>(quotation?.currentRevision || 'Rev-00');
  const [showRevModal, setShowRevModal] = useState(false);
  const [showPoModal, setShowPoModal] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [targetEmail, setTargetEmail] = useState('');
  const [emailModalError, setEmailModalError] = useState('');
  const [poNumber, setPoNumber] = useState('');
  const [poDate, setPoDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [poStart, setPoStart] = useState('');
  const [poEnd, setPoEnd] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 60);
    return d.toISOString().split('T')[0];
  });
  const [remarks, setRemarks] = useState('');
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  const showFeedback = (type: 'success' | 'error' | 'info', message: string, duration = 6000) => {
    setActionFeedback({ type, message });
    if (duration > 0) {
      setTimeout(() => setActionFeedback(null), duration);
    }
  };

  // Quotation Follow-up Modal State
  const [showFlwModal, setShowFlwModal] = useState(false);
  const [flwDate, setFlwDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().split('T')[0];
  });
  const [flwTime, setFlwTime] = useState('11:30 AM');
  const [flwPurpose, setFlwPurpose] = useState('');
  const [flwChannel, setFlwChannel] = useState<'call' | 'whatsapp' | 'email' | 'meeting'>('call');

  const setQuickFlwDate = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    setFlwDate(d.toISOString().split('T')[0]);
  };

  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftItems, setDraftItems] = useState<QuotationItem[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);

  if (!quotation) {
    return (
      <div className="p-8 text-center text-[color:var(--crm-text-secondary)] text-xs">
        <p>Quotation not found ({quotationId}).</p>
        <Link href="/crm/quotations" className="text-crm-brand-700 font-bold underline mt-2 block">
          Return to Quotations
        </Link>
      </div>
    );
  }

  const currentRev = quotation.revisions.find((r) => r.revisionNumber === selectedRevNum) || quotation.revisions[quotation.revisions.length - 1];

  // ---- edit quantity / unit rate / discount / GST / total of a draft revision ----
  const canEditRev = isRevisionEditable(currentRev?.status);

  // ---- approval: staff may send a quotation only after another authorized manager / admin approved this revision ----
  const isSelfPrepared = isSelfQuotation(currentUser, quotation, currentRev);
  // Strict maker-checker: nobody may approve their own quotation (not even CRM Head or Super Admin)
  const isApprover: boolean = !isSelfPrepared && ((quotation as any)?.canIApprove ?? canApproveQuotation(currentUser));
  const isApproved = isRevisionApproved(currentRev);
  const isRejected = currentRev.status === 'rejected';
  const canCreatePo = isApproved && !isRejected;
  const rejectionReason = isRejected
    ? String(
        (currentRev as any)?.rejectionReason ||
        (currentRev as any)?.rejection_reason ||
        (quotation as any)?.rejectionReason ||
        (quotation as any)?.rejection_reason ||
        ''
      ).trim()
    : '';
  const canSend = isApproved || isApprover;
  const blockedTitle = isRejected
    ? 'Rejected quotation: revise and get approval before proceeding'
    : 'Waiting for approval: this quotation cannot be sent yet';
  const draftTotals = computeQuotationTotals(draftItems);

  const startEdit = () => {
    setDraftItems(currentRev.items.map((it) => ({ ...it })));
    setEditing(true);
  };
  const cancelEdit = () => setEditing(false);

  const changeDraft = (idx: number, field: 'quantity' | 'rate' | 'discountPercent' | 'taxPercent' | 'amount', value: string) => {
    setDraftItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it;
        const next: any = { ...it, [field]: value };
        if (field === 'amount') {
          next.rate = rateFromTotal(next, Number(value)); // typing the total works out the unit rate
        } else {
          next.amount = itemAmount(next); // everything else recalculates the total
        }
        return next;
      })
    );
  };

  const handleSaveEdit = async () => {
    const clean: QuotationItem[] = draftItems.map((it) => ({
      ...it,
      quantity: Number(it.quantity) || 0,
      rate: Number(it.rate) || 0,
      discountPercent: Number(it.discountPercent) || 0,
      taxPercent: Number(it.taxPercent) || 0,
      amount: Number(it.amount) || 0,
    }));
    const problem = validateQuotationItems(clean);
    if (problem) {
      showFeedback('error', problem, 8000);
      return;
    }
    setSavingEdit(true);
    try {
      await updateQuotationRevision(quotation.id, currentRev.revisionNumber, clean);
      setEditing(false);
      showFeedback('success', `${currentRev.revisionNumber} updated. New grand total ${formatCurrency(computeQuotationTotals(clean).grandTotal)}.`, 6000);
    } catch (err: any) {
      showFeedback('error', err?.data?.error || err?.message || 'Could not save the changes.', 10000);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleApprove = () => {
    updateQuotationStatus(quotation.id, currentRev.revisionNumber, 'approved');
    setFreshQuotation(null);
    showFeedback('success', `Quotation revision ${currentRev.revisionNumber} officially APPROVED.`);
  };

  const handleReject = () => {
    setRejectReasonInput('');
    setShowRejectModal(true);
  };

  const confirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = rejectReasonInput.trim();
    if (!clean) {
      toast.warning('Please enter a rejection reason.');
      return;
    }
    updateQuotationStatus(quotation.id, currentRev.revisionNumber, 'rejected', clean);
    setFreshQuotation(null);
    setShowRejectModal(false);
    setRejectReasonInput('');
    showFeedback('info', `Quotation revision ${currentRev.revisionNumber} rejected — Reason: "${clean}".`);
  };

  const handleRequestApproval = () => {
    updateQuotationStatus(quotation.id, currentRev.revisionNumber, 'internal_review');
    setFreshQuotation(null);
    const equipLabel =
      currentRev.items?.[0]?.productName ||
      linkedLead?.machineType ||
      (quotation as any)?.machineProduct ||
      'Equipment';
    sendNotification({
      title: 'Quotation approval needed',
      message: `${quotation.quotationNumber} (${currentRev.revisionNumber}) — ${equipLabel} for ${quotation.customerName}, ${formatCurrency(currentRev.grandTotal)}. Requested by ${`${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() || currentUser?.name || currentUser?.username || ''}.`,
      type: 'warning',
      department: 'crm',
      linkUrl: `/crm/quotations/${quotation.id}`,
      priority: 'high',
    });
    showFeedback('success', 'Approval requested. It has been sent to another authorized approver / Super Admin.');
  };

  const handleSendEmailQuotation = async (customEmail?: string) => {
    const recipient = String(customEmail || targetEmail || resolvedEmail || quotation?.contactEmail || '').trim();
    if (!recipient) {
      setTargetEmail('');
      setShowEmailModal(true);
      return;
    }

    setIsSendingEmail(true);
    setEmailModalError('');
    showFeedback('info', `Dispatching quotation proposal to ${recipient}...`, 0);

    try {
      // Dispatch email via Django backend SMTP endpoint with active revision details
      const quoAny = quotation as any;
      const revAny = currentRev as any;
      const enrichedQuotation = {
        ...quotation,
        contactEmail: recipient,
        currentRevision: currentRev?.revisionNumber || quotation.currentRevision || 'Rev-00',
        items: currentRev?.items || quoAny.items || [],
        subtotal: currentRev?.subTotal ?? revAny?.subtotal ?? quoAny.subtotal ?? 0,
        taxAmount: currentRev?.taxAmount ?? quoAny.taxAmount ?? 0,
        grandTotal: currentRev?.grandTotal ?? quoAny.grandTotal ?? 0,
        machineProduct: currentRev?.items?.[0]?.productName || quoAny.machineProduct || '',
        exclusions: revAny?.exclusions ?? '',
        paymentTerms: revAny?.paymentTerms ?? revAny?.payment_terms ?? '',
        deliveryTime: revAny?.deliveryTime ?? revAny?.delivery_time ?? '',
        warranty: revAny?.warranty ?? '',
      };

      // Ensure quotation record in context and DB is permanently saved with this email
      if (quotation && quotation.contactEmail !== recipient) {
        quotation.contactEmail = recipient;
        api.crm.quotations.update(quotation.id, { contactEmail: recipient }).catch(() => {});
      }

      const res = await api.crm.quotations.sendEmail(quotation.id, recipient, enrichedQuotation);

      if (res && res.success === false) {
        const errMsg = res.error || 'Server SMTP transport unavailable.';
        setEmailModalError(errMsg);
        toast.error('Email Not Sent', errMsg);
        showFeedback('error', `Email not sent to ${recipient}: ${errMsg}`, 10000);
      } else {
        setShowEmailModal(false);
        setEmailModalError('');
        // Update quotation status to sent in local context only after confirmed send
        updateQuotationStatus(quotation.id, currentRev.revisionNumber, 'sent');
        const pdfNotice = res?.pdfFilename ? ` with attached official PDF (${res.pdfFilename})` : ' with attached official PDF';
        toast.success('Email Sent', `Quotation sent to ${recipient}.`);
        showFeedback('success', `Quotation ${quotation.quotationNumber} (${currentRev.revisionNumber}) email successfully sent to ${recipient}${pdfNotice}!`, 7000);
      }
    } catch (err: any) {
      console.warn('Backend email dispatch notice:', err);
      const errDetail = err?.data?.error || err?.message || 'SMTP server error.';
      setEmailModalError(errDetail);
      toast.error('Email Not Sent', errDetail);
      showFeedback('error', `Email sending error: ${errDetail}`, 10000);
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleDownloadPdf = async () => {
    setIsDownloadingPdf(true);
    try {
      await api.crm.quotations.downloadPdf(
        quotation.id,
        currentRev.revisionNumber,
        `Quotation_${quotation.quotationNumber}_${currentRev.revisionNumber}.pdf`
      );
      toast.success('PDF Downloaded', `Official PDF for ${quotation.quotationNumber} (${currentRev.revisionNumber}) downloaded.`);
    } catch (err: any) {
      console.error('PDF download failed:', err);
      const msg = err?.message || 'Could not download quotation PDF. Please try again.';
      toast.error('PDF Download Failed', msg);
      showFeedback('error', `PDF download failed: ${msg}`, 8000);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // Print the official PDF itself, so print, download and email are identical
  const handlePrint = async () => {
    try {
      await api.crm.quotations.printPdf(quotation.id, currentRev.revisionNumber);
    } catch (err: any) {
      console.warn('PDF print fallback to on-screen sheet:', err);
      printContent('printable-quotation-sheet', { title: `Quotation_${quotation.quotationNumber}_${currentRev.revisionNumber}` });
    }
  };

  const handleCustomerAccept = () => {
    if (!canCreatePo) return;
    setShowPoModal(true);
  };

  const handleCreateCustomerPO = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPoNumber = poNumber.trim() || `PO/${quotation.customerName.slice(0, 4)?.toUpperCase().replace(/[^A-Z0-9]/g, '') || 'GEN'}/${Date.now().toString().slice(-4)}`;
    addCustomerPO({
      poNumber: cleanPoNumber,
      poDate: poDate || new Date().toISOString().split('T')[0],
      customerId: quotation.customerId,
      customerName: quotation.customerName,
      quotationId: quotation.id,
      quotationNumber: `${quotation.quotationNumber} (${currentRev.revisionNumber})`,
      poAmount: currentRev.grandTotal,
      paymentTerms: currentRev.paymentTerms || '30 Days Credit',
      deliveryDate: deliveryDate || '2026-11-30',
      status: 'received',
      remarks: withPeriod(remarks || `Customer accepted quotation ${quotation.quotationNumber} (${currentRev.revisionNumber}) and issued formal purchase order.`, poStart, poEnd),
    });
    updateQuotationStatus(quotation.id, currentRev.revisionNumber, 'accepted');
    toast.success('Customer PO Registered', `PO ${cleanPoNumber} logged & Project team notified. Confirm the PO to start a project.`);
    setShowPoModal(false);
    router.push('/crm/customer-po');
  };

  const handleCreateNextRevision = () => {
    const maxIdx = quotation.revisions.reduce((max, r) => {
      const m = String(r.revisionNumber || '').match(/(\d+)$/);
      return m ? Math.max(max, Number(m[1])) : max;
    }, -1);
    const nextRevIndex = Math.max(quotation.revisions.length, maxIdx + 1);
    const nextRevNum = `Rev-${String(nextRevIndex).padStart(2, '0')}`;

    const { approvedBy: _ab, approvedAt: _aa, approvalComment: _ac, rejectionReason: _rr, ...cleanRev } = currentRev as any;
    const newRev: QuotationRevision = {
      ...cleanRev,
      revisionNumber: nextRevNum,
      date: new Date().toISOString().split('T')[0],
      preparedBy: `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || currentUser.name || currentUser.username,
      status: 'draft',
      approvedBy: undefined,
    };

    addQuotationRevision(quotation.id, newRev);
    setSelectedRevNum(nextRevNum);
    setEditing(false);
    showFeedback('info', `Created new editable revision: ${nextRevNum} (Draft). Edit items if needed, then click Request Approval.`, 7000);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-4 text-xs pb-10">
      <div className="flex items-center justify-end print:hidden">
        <div className="flex items-center gap-2">
          <button
            onClick={handleDownloadPdf}
            disabled={isDownloadingPdf || !canSend}
            className="px-3 py-1.5 bg-[#F1F4FA] hover:bg-[color:var(--crm-surface-subtle)] text-[color:var(--crm-brand-700)] border border-[color:var(--crm-border-default)] rounded-lg font-bold flex items-center gap-1.5 shadow-xs cursor-pointer transition active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
            title="Download official letterhead PDF matching quotation format"
          >
            {isDownloadingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileDown className="w-3.5 h-3.5" />
            )}
            <span>Download PDF</span>
          </button>
          <button
            onClick={handlePrint}
            disabled={!canSend}
            title={canSend ? 'Print quotation' : blockedTitle}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-[color:var(--crm-bg-app)] text-slate-700 dark:text-[color:var(--crm-text-secondary)] rounded-lg font-bold flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Quotation Sheet</span>
          </button>
        </div>
      </div>

      {actionFeedback && (
        <div
          className={`p-3.5 rounded-xl font-semibold print:hidden flex items-start gap-2.5 border transition-all ${
            actionFeedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : actionFeedback.type === 'error'
              ? 'bg-rose-50 border-rose-300 text-rose-800 shadow-sm'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="shrink-0 mt-0.5">
            {actionFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : actionFeedback.type === 'error' ? (
              <XCircle className="w-4 h-4 text-rose-600" />
            ) : (
              <Info className="w-4 h-4 text-crm-brand-600" />
            )}
          </div>
          <div className="flex-1 text-xs leading-relaxed">
            {actionFeedback.message}
          </div>
        </div>
      )}

      {/* Top Header Card */}
      <div className="bg-white dark:bg-white border border-slate-200 dark:border-[color:var(--crm-border-default)] rounded-2xl p-6 shadow-sm space-y-4 print:hidden">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono font-bold text-base bg-crm-brand-700 text-white px-2.5 py-0.5 rounded-lg">
                {quotation.quotationNumber}
              </span>
              <span className="px-2.5 py-0.5 rounded-lg bg-crm-brand- text-crm-brand- font-mono font-bold">
                {currentRev.revisionNumber}
              </span>
              <StatusBadge status={currentRev.status as any} />
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-[color:var(--crm-text-primary)] mt-1">{quotation.customerName}</h1>
            <p className="text-[color:var(--crm-text-secondary)]">Contact: {quotation.contactPerson} • {quotation.contactMobile}</p>
          </div>

          <div className="bg-slate-50 dark:bg-[color:var(--crm-bg-app)] p-3.5 rounded-xl border border-slate-200 dark:border-[color:var(--crm-border-default)] text-right">
            <span className="text-[10px] text-[color:var(--crm-text-secondary)] font-semibold uppercase block">Grand Total Value</span>
            <span className="text-lg font-black text-emerald-600 block">{formatCurrency(currentRev.grandTotal)}</span>
            <span className="text-[10px] text-[color:var(--crm-text-secondary)]">Valid Until: {formatDate(quotation.validUntil)}</span>
          </div>
        </div>

        {/* Action Controls Strip */}
        <div className="pt-3 border-t border-slate-100 dark:border-[color:var(--crm-border-default)] flex flex-wrap items-center justify-between gap-3">
          {/* Revision Selector */}
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-600 dark:text-[color:var(--crm-text-secondary)]">View Revision:</span>
            <div className="flex items-center gap-1">
              {quotation.revisions.map((rev) => (
                <button
                  key={rev.revisionNumber}
                  onClick={() => { setEditing(false); setSelectedRevNum(rev.revisionNumber); }}
                  className={`px-2.5 py-1 rounded-lg font-mono font-bold text-xs transition ${
                    selectedRevNum === rev.revisionNumber
                      ? 'bg-[color:var(--crm-text-primary)] text-white shadow-xs'
                      : 'bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] text-[color:var(--crm-text-secondary)] hover:bg-[color:var(--crm-surface-subtle)]'
                  }`}
                >
                  {rev.revisionNumber}
                </button>
              ))}
            </div>
            <button
              onClick={handleCreateNextRevision}
              className="px-2.5 py-1 bg-[#F1F4FA] text-[color:var(--crm-brand-700)] hover:bg-[color:var(--crm-surface-subtle)] rounded-lg font-bold text-xs flex items-center gap-1 border border-[color:var(--crm-border-default)] transition cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>Create Next Rev</span>
            </button>
            <Link
              href={`/crm/quotations/${quotation.id}/edit?rev=${encodeURIComponent(selectedRevNum)}`}
              className="px-2.5 py-1 bg-amber-600 text-white hover:bg-amber-700 rounded-lg font-bold text-xs flex items-center gap-1 transition"
              title="Edit the whole quotation: customer, items, prices, scope and terms"
            >
              <Pencil className="w-3 h-3" />
              <span>Edit Quotation</span>
            </Link>
            {!editing && canEditRev && (
              <button
                onClick={startEdit}
                className="px-2.5 py-1 bg-amber-50 text-amber-800 hover:bg-amber-100 rounded-lg font-bold text-xs flex items-center gap-1 border border-amber-200"
                title="Change quantity, unit rate, GST and total of this revision"
              >
                <Pencil className="w-3 h-3" />
                <span>Edit Qty / Rate / GST</span>
              </button>
            )}
            {editing && (
              <>
                <button
                  onClick={handleSaveEdit}
                  disabled={savingEdit}
                  className="px-2.5 py-1 bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60 rounded-lg font-bold text-xs flex items-center gap-1"
                >
                  {savingEdit ? <Loader2 className="w-3 h-3 animate-spin" /> : <SaveIcon className="w-3 h-3" />}
                  <span>{savingEdit ? 'Saving...' : 'Save Changes'}</span>
                </button>
                <button
                  onClick={cancelEdit}
                  disabled={savingEdit}
                  className="px-2.5 py-1 bg-white text-slate-700 hover:bg-slate-50 rounded-lg font-bold text-xs flex items-center gap-1 border border-slate-300"
                >
                  <XIcon className="w-3 h-3" />
                  <span>Cancel</span>
                </button>
              </>
            )}
          </div>

          {/* Direct Action Buttons (Always directly visible) */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* 1. Send Email Quotation (Directly Visible) */}
            <button
              onClick={() => {
                setTargetEmail(quotation.contactEmail || resolvedEmail);
                setShowEmailModal(true);
              }}
              disabled={isSendingEmail || !canSend}
              className="px-3.5 py-1.5 bg-crm-brand-700 hover:bg-crm-brand-800 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg font-bold flex items-center gap-1.5 shadow-sm transition active:scale-95 cursor-pointer text-xs"
              title={canSend ? `Send Quotation via Email to ${quotation.contactEmail || resolvedEmail || quotation.customerName}` : blockedTitle}
            >
              {isSendingEmail ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Sending Email...</span>
                </>
              ) : (
                <>
                  <Mail className="w-3.5 h-3.5" />
                  <span>{currentRev.status === 'sent' ? 'Resend Email' : 'Send Email Quotation'}</span>
                </>
              )}
            </button>

            {/* 2. Customer PO (Only allowed once approved and not rejected) */}
            <button
              onClick={() => {
                if (!canCreatePo) return;
                if (currentRev.status !== 'accepted') {
                  updateQuotationStatus(quotation.id, currentRev.revisionNumber, 'accepted');
                }
                setShowPoModal(true);
              }}
              disabled={!canCreatePo}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg font-bold flex items-center gap-1.5 shadow-sm text-xs cursor-pointer transition active:scale-95"
              title={
                canCreatePo
                  ? 'Record Customer Purchase Order (PO)'
                  : isRejected
                  ? 'Cannot create a Customer PO for a rejected quotation'
                  : 'Approve this quotation before creating a Customer PO'
              }
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>Customer PO</span>
            </button>

            {/* 3. WhatsApp Direct Share (Directly Available) */}
            {canSend ? (
              <a
                href={
                  quotation.contactMobile
                    ? `https://wa.me/91${quotation.contactMobile.replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(
                        `Dear ${quotation.contactPerson || quotation.customerName},\n\nGreetings from UMA Techno Fab Pvt. Ltd.\n\nPlease find details for Quotation ${quotation.quotationNumber} (${currentRev.revisionNumber}) for ${formatCurrency(currentRev.grandTotal)}.\nValidity: ${formatDate(quotation.validUntil)}.\n\nKindly review and let us know your feedback.`
                      )}`
                    : `https://wa.me/?text=${encodeURIComponent(
                        `Dear ${quotation.contactPerson || quotation.customerName},\n\nGreetings from UMA Techno Fab Pvt. Ltd.\n\nPlease find details for Quotation ${quotation.quotationNumber} (${currentRev.revisionNumber}) for ${formatCurrency(currentRev.grandTotal)}.\nValidity: ${formatDate(quotation.validUntil)}.\n\nKindly review and let us know your feedback.`
                      )}`
                }
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => { handleDownloadPdf(); toast.info('Attach the PDF in WhatsApp', 'The quotation PDF is downloading: attach that file in the chat.'); }} // a WhatsApp link cannot carry a file
                title={
                  quotation.contactMobile
                    ? `Share quotation via WhatsApp (+91 ${quotation.contactMobile.slice(-10)})`
                    : 'Share quotation via WhatsApp'
                }
                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold flex items-center gap-1.5 shadow-sm text-xs cursor-pointer transition active:scale-95"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>WhatsApp Quote</span>
              </a>
            ) : (
              <button type="button" disabled title={blockedTitle} className="px-3.5 py-1.5 bg-emerald-600 text-white rounded-lg font-bold flex items-center gap-1.5 text-xs opacity-40 cursor-not-allowed">
                <MessageSquare className="w-3.5 h-3.5" />
                <span>WhatsApp Quote</span>
              </button>
            )}

            {/* 4. Schedule Follow-up (Directly Available) */}
            <button
              onClick={() => {
                setFlwPurpose(`Quotation follow-up for ${quotation.quotationNumber} (${currentRev.revisionNumber})`);
                setShowFlwModal(true);
              }}
              className="px-3.5 py-1.5 bg-[color:var(--crm-bg-app)] hover:bg-[color:var(--crm-surface-subtle)] text-[color:var(--crm-brand-700)] border border-[color:var(--crm-border-default)] rounded-lg font-bold text-xs flex items-center gap-1.5 transition cursor-pointer active:scale-95 shadow-2xs"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Schedule Follow-up</span>
            </button>

            {currentRev.status === 'accepted' && (
              <Link
                href="/crm/customer-po"
                className="px-3 py-1.5 bg-[color:var(--crm-bg-app)] hover:bg-[color:var(--crm-surface-subtle)] text-[color:var(--crm-brand-700)] border border-[color:var(--crm-border-default)] rounded-lg font-bold text-xs flex items-center gap-1 transition"
              >
                <span>View PO Register</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      <div data-testid="approval-strip" className={`print:hidden rounded-xl border p-3 flex items-center justify-between gap-3 flex-wrap text-xs font-semibold ${isApproved ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : isRejected ? 'bg-rose-50 border-rose-200 text-rose-900' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
        <span>
          {isApproved
            ? `Approved by ${currentRev.approvedBy}. This quotation can be sent to the customer.`
            : isRejected
              ? rejectionReason
                ? `Rejected — Reason: "${rejectionReason}". Make the changes and ask for approval again.`
                : 'Rejected. Make the changes and ask for approval again.'
              : isSelfPrepared
                ? currentRev.status === 'internal_review'
                  ? 'You prepared this quotation — waiting for approval from another authorized manager or Super Admin.'
                  : 'You prepared this quotation — it requires approval from another authorized manager or Super Admin before sending.'
                : isApprover
                  ? 'Not approved yet: your staff cannot send this quotation until you approve it.'
                  : currentRev.status === 'internal_review'
                    ? 'Waiting for the manager to approve. Email, WhatsApp, download and print open after approval.'
                    : 'Approval needed before this quotation can be sent to the customer.'}
        </span>
        <span className="flex items-center gap-2">
          {!isApproved && isApprover && (
            <>
              <button type="button" onClick={handleApprove} className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold cursor-pointer">Approve</button>
              {currentRev.status !== 'rejected' && <button type="button" onClick={handleReject} className="px-3.5 py-1.5 bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 rounded-lg font-bold cursor-pointer">Reject</button>}
            </>
          )}
          {!isApproved && !isApprover && currentRev.status !== 'internal_review' && (
            <button type="button" onClick={handleRequestApproval} className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold cursor-pointer">Request Approval</button>
          )}
        </span>
      </div>

      {/* Quotation Document Sheet Preview (Formal Letterhead) */}
      {/* Mirrors the official PDF (apps/crm/quotation_pdf.py): keep the two in step */}
      <div id="printable-quotation-sheet" className="bg-white dark:bg-white text-slate-800 border border-slate-200 shadow-sm w-full max-w-[794px] min-h-[1123px] mx-auto p-6 sm:p-[52px] flex flex-col gap-4 print:border-none print:shadow-none print:p-0 overflow-hidden">
        {/* Letterhead: colour logo, company, quotation number */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 border-b-[3px] border-[#E97C39] pb-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/uma-logo.png" alt="Uma Techno Fab" className="w-[112px] h-auto flex-shrink-0 self-start sm:self-center" />
          <div className="flex-1 min-w-0 text-[10px] leading-snug text-slate-500">
            <h2 className="text-[17px] font-black text-[#174373] leading-tight">UMA TECHNO FAB PVT. LTD.</h2>
            <p className="font-bold text-slate-700">Designers &amp; Manufacturers of Industrial &amp; Process Equipment</p>
            <p>Plot No. 48/B, GIDC Industrial Estate, Makarpura, Vadodara - 390010, Gujarat, India</p>
            <p>GSTIN: 24AABCU9821R1ZX • PAN: AABCU9821R • CIN: U28112GJ2015PTC084221</p>
            <p>Email: sales@umatechnofab.com • Web: www.umatechnofab.com</p>
          </div>
          <div className="sm:text-right text-[11px] flex-shrink-0">
            <span className="block font-bold text-[13px] text-[#174373]">COMMERCIAL QUOTATION</span>
            <span className="block"><b>Quotation No:</b> {quotation.quotationNumber}</span>
            <span className="block"><b>Revision:</b> {currentRev.revisionNumber}</span>
            <span className="block"><b>Date:</b> {formatDate(currentRev.date)}</span>
            <span className="block"><b>Valid Until:</b> {formatDate(quotation.validUntil)}</span>
          </div>
        </div>

        {/* Customer and proposal details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 bg-[#F4F6FA] border border-[#D8DDEA] divide-y sm:divide-y-0 sm:divide-x divide-[#D8DDEA] text-[11px]">
          <div className="p-3">
            <span className="block font-bold uppercase text-[#174373]">Quotation Addressed To</span>
            <strong className="block text-[13px]">{quotation.customerName}</strong>
            <span className="block">Attn: <b>{quotation.contactPerson || linkedLead?.contactPerson || quotation.customerName}</b></span>
            {(() => {
              // Use ONE cohesive address source (Lead or Customer) so fields from two records are never mixed
              const leadHasAddr = Boolean(
                linkedLead && [linkedLead.address, linkedLead.city, linkedLead.state, linkedLead.pincode].some((v) => String(v || '').trim())
              );
              const custHasAddr = Boolean(
                linkedCustomer &&
                  [linkedCustomer.billingAddress, linkedCustomer.shippingAddress, linkedCustomer.city, linkedCustomer.state, linkedCustomer.pincode].some((v) =>
                    String(v || '').trim()
                  )
              );
              const rawAddr = String(
                leadHasAddr
                  ? linkedLead?.address || ''
                  : custHasAddr
                  ? linkedCustomer?.billingAddress || linkedCustomer?.shippingAddress || ''
                  : (quotation as any)?.customerAddress || ''
              ).trim();
              const city = String(leadHasAddr ? linkedLead?.city || '' : custHasAddr ? linkedCustomer?.city || '' : '').trim();
              const state = String(leadHasAddr ? linkedLead?.state || '' : custHasAddr ? linkedCustomer?.state || '' : '').trim();
              const pin = String(leadHasAddr ? linkedLead?.pincode || '' : custHasAddr ? linkedCustomer?.pincode || '' : '').trim();
              const gstin = String(linkedLead?.gstin || linkedCustomer?.gstin || (quotation as any)?.gstin || '').trim();
              const low = rawAddr.toLowerCase();
              const tailParts = [city, state].filter((p) => p && !low.includes(p.toLowerCase()));
              let tail = tailParts.join(', ');
              if (pin && !rawAddr.includes(pin)) tail = tail ? `${tail} - ${pin}` : pin;
              const fullAddr = [rawAddr, tail].filter(Boolean).join(', ');
              return (
                <>
                  {fullAddr && <span className="block text-slate-600">Address: {fullAddr}</span>}
                  {gstin && <span className="block text-slate-600 font-mono text-[10px]">GSTIN: <b>{gstin}</b></span>}
                </>
              );
            })()}
            <span className="block text-slate-500 break-all">Email: {quotation.contactEmail || resolvedEmail || 'N/A'}</span>
            <span className="block text-slate-500">Phone / Mobile: {quotation.contactMobile || 'N/A'}</span>
          </div>
          <div className="p-3">
            <span className="block font-bold uppercase text-[#174373]">Proposal Information</span>
            <span className="block">Equipment Scope: <b>{currentRev.items?.[0]?.productName || linkedLead?.machineType || (quotation as any)?.machineProduct || '—'}</b></span>
            <span className="block">Prepared By: <b>{currentRev.preparedBy || 'Sales & Engineering Division'}</b></span>
            <span className="block">Approval Status: <b>{currentRev.approvedBy ? 'Approved' : 'Official Proposal'}</b></span>
            <span className="block text-slate-500">Linked Enquiry: {quotation.enquiryId || 'Direct Commercial'}</span>
          </div>
        </div>

        {/* Items Table */}
        {(() => {
          const shownItems = editing ? draftItems : currentRev.items;
          const hasDiscount = shownItems.some((it) => Number(it.discountPercent || 0) > 0);
          const showDiscCol = editing || hasDiscount;
          const grossSubtotal = Math.round(shownItems.reduce((s, it) => s + (Number(it.quantity) || 0) * (Number(it.rate) || 0), 0));
          const taxableSub = editing ? draftTotals.subTotal : currentRev.subTotal;
          const discountAmt = Math.max(0, grossSubtotal - Math.round(Number(taxableSub || 0)));
          const formatQtyUnit = (q: any, u: any) => {
            const qs = String(q ?? '').trim();
            const us = String(u ?? '').trim();
            if (!us || us === qs) return `${qs} Nos`;
            return `${qs} ${us}`;
          };
          const colSpan = showDiscCol ? 6 : 5;
          return (
        <div className="space-y-2 overflow-x-auto">
          <h3 className="font-bold text-[13px] uppercase text-[#174373]">Bill of Quantities &amp; Pricing</h3>
          <table className="w-full table-fixed text-left border-collapse border border-slate-200 dark:border-[color:var(--crm-border-default)]">
            <thead className="bg-[#174373] text-white font-bold text-[11px]">
              <tr>
                <th className="p-2 border w-10 text-center">#</th>
                <th className="p-2 border">Equipment Description & Specifications</th>
                <th className="p-2 border w-24 text-center">Qty</th>
                <th className="p-2 border w-28 text-right">Unit Rate (₹)</th>
                {showDiscCol && <th className="p-2 border w-20 text-right">Disc %</th>}
                <th className="p-2 border w-20 text-right">GST %</th>
                <th className="p-2 border w-32 text-right">Total (Incl. GST)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[color:var(--crm-border-default)] text-[11px]">
              {shownItems.map((item, idx) => (
                <tr key={idx} className={`align-top ${editing ? 'bg-amber-50/40' : ''}`}>
                  <td className="p-2.5 border text-center font-mono">{idx + 1}</td>
                  <td className="p-2.5 border break-words">
                    <strong className="block text-slate-900 dark:text-[color:var(--crm-text-primary)] text-xs font-bold">{item.productName}</strong>
                    {/* Render each specification point on a new line */}
                    {(() => {
                      const points = parseDescriptionPoints(item);
                      if (points.length === 0) return null;
                      return (
                        <div className="mt-2 space-y-1.5">
                          {points.map((pt, pIdx) => {
                            const colonIdx = pt.indexOf(':');
                            const hasLabel = colonIdx > 0 && colonIdx < 40;
                            const label = hasLabel ? pt.slice(0, colonIdx).trim() : null;
                            const val = hasLabel ? pt.slice(colonIdx + 1).trim() : pt;

                            return (
                              <div key={pIdx} className="flex items-start gap-1.5 text-[11px] leading-snug">
                                <span className="text-[#617298] font-bold select-none text-[12px] leading-tight shrink-0">•</span>
                                <div className="text-slate-700 dark:text-[color:var(--crm-text-secondary)] break-words">
                                  {label ? (
                                    <>
                                      <strong className="text-slate-900 dark:text-[color:var(--crm-text-primary)] font-semibold">{label}:</strong>{' '}
                                      <span>{val}</span>
                                    </>
                                  ) : (
                                    <span>{pt}</span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </td>
                  {editing ? (
                    <>
                      <td className="p-1.5 border">
                        <NumberInput min={0} step="any" value={item.quantity as any} onValue={(v) => changeDraft(idx, 'quantity', v)} className="w-full px-1.5 py-1 border border-amber-300 rounded bg-white text-right font-mono font-bold text-[11px] focus:outline-none focus:ring-1 focus:ring-amber-500" aria-label="Quantity" />
                        <span className="block text-center text-[10px] text-slate-500 mt-0.5">{String(item.unit || '').trim() === String(item.quantity ?? '').trim() ? 'Nos' : item.unit}</span>
                      </td>
                      <td className="p-1.5 border">
                        <NumberInput min={0} step="any" value={item.rate as any} onValue={(v) => changeDraft(idx, 'rate', v)} className="w-full px-1.5 py-1 border border-amber-300 rounded bg-white text-right font-mono font-bold text-[11px] focus:outline-none focus:ring-1 focus:ring-amber-500" aria-label="Unit rate" />
                      </td>
                      <td className="p-1.5 border">
                        <NumberInput min={0} max={100} step="any" value={item.discountPercent as any} onValue={(v) => changeDraft(idx, 'discountPercent', v)} className="w-full px-1.5 py-1 border border-amber-300 rounded bg-white text-right font-mono font-bold text-[11px] focus:outline-none focus:ring-1 focus:ring-amber-500" aria-label="Discount percent" />
                      </td>
                      <td className="p-1.5 border">
                        <select value={String(item.taxPercent)} onChange={(e) => changeDraft(idx, 'taxPercent', e.target.value)} className="w-full px-1.5 py-1 border border-amber-300 rounded bg-white text-right font-mono font-bold text-[11px] focus:outline-none focus:ring-1 focus:ring-amber-500" aria-label="GST percent">
                          {Array.from(new Set([0, 5, 12, 18, 28, Number(item.taxPercent)])).sort((a, b) => a - b).map((g) => (
                            <option key={g} value={String(g)}>{g}%</option>
                          ))}
                        </select>
                      </td>
                      <td className="p-1.5 border">
                        <NumberInput min={0} step="any" value={item.amount as any} onValue={(v) => changeDraft(idx, 'amount', v)} className="w-full px-1.5 py-1 border border-amber-300 rounded bg-white text-right font-mono font-bold text-[11px] focus:outline-none focus:ring-1 focus:ring-amber-500" aria-label="Total amount" />
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="p-2.5 border text-center font-mono font-bold whitespace-nowrap">{formatQtyUnit(item.quantity, item.unit)}</td>
                      <td className="p-2.5 border text-right font-mono whitespace-nowrap">{formatCurrency(item.rate)}</td>
                      {showDiscCol && (
                        <td className="p-2.5 border text-right font-mono whitespace-nowrap text-amber-800">{Number(item.discountPercent || 0) > 0 ? `${item.discountPercent}%` : '—'}</td>
                      )}
                      <td className="p-2.5 border text-right font-mono whitespace-nowrap">{item.taxPercent}%</td>
                      <td className="p-2.5 border text-right font-mono font-bold text-slate-900 dark:text-[color:var(--crm-text-primary)] whitespace-nowrap">
                        {formatCurrency(item.amount)}
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50 dark:bg-[#F4F6FA]/60 font-bold text-[11px]">
              {hasDiscount && discountAmt > 0 && (
                <>
                  <tr>
                    <td colSpan={colSpan} className="p-2 border text-right text-slate-600">Gross Amount (Before Discount):</td>
                    <td className="p-2 border text-right font-mono whitespace-nowrap text-slate-600">{formatCurrency(grossSubtotal)}</td>
                  </tr>
                  <tr>
                    <td colSpan={colSpan} className="p-2 border text-right text-amber-800">Less: Discount:</td>
                    <td className="p-2 border text-right font-mono whitespace-nowrap text-amber-800">- {formatCurrency(discountAmt)}</td>
                  </tr>
                </>
              )}
              <tr>
                <td colSpan={colSpan} className="p-2 border text-right">Taxable Subtotal:</td>
                <td className="p-2 border text-right font-mono whitespace-nowrap">{formatCurrency(taxableSub)}</td>
              </tr>
              <tr>
                <td colSpan={colSpan} className="p-2 border text-right">Applicable GST Taxes:</td>
                <td className="p-2 border text-right font-mono whitespace-nowrap">{formatCurrency(editing ? draftTotals.taxAmount : currentRev.taxAmount)}</td>
              </tr>
              <tr className="bg-slate-100 dark:bg-[color:var(--crm-bg-app)] text-xs">
                <td colSpan={colSpan} className="p-2 border text-right font-black">Grand Total (INR):</td>
                <td className="p-2 border text-right font-mono font-black text-emerald-700 whitespace-nowrap">
                  {formatCurrency(editing ? draftTotals.grandTotal : currentRev.grandTotal)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
          );
        })()}

        {/* Commercial Terms (mirrors PDF) */}
        {(() => {
          const revAny = currentRev as any;
          const exclusionsVal = String(revAny?.exclusions || '').trim();
          const paymentTermsVal = String(revAny?.paymentTerms || revAny?.payment_terms || '').trim();
          const deliveryTimeVal = String(revAny?.deliveryTime || revAny?.delivery_time || '').trim();
          const warrantyVal = String(revAny?.warranty || '').trim();
          return (
            <div className="space-y-1.5 text-[11px]">
              <h3 className="font-bold text-[13px] uppercase text-[#174373]">Commercial Terms</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 bg-[#F4F6FA] border border-[#D8DDEA] divide-y sm:divide-y-0">
                <div className="p-2.5 sm:border-b sm:border-r border-[#D8DDEA]">
                  <span className="block font-bold uppercase text-[10px] text-[#174373] mb-0.5">Exclusions</span>
                  <span className="block text-slate-800 whitespace-pre-line break-words leading-snug">{exclusionsVal || '—'}</span>
                </div>
                <div className="p-2.5 sm:border-b border-[#D8DDEA]">
                  <span className="block font-bold uppercase text-[10px] text-[#174373] mb-0.5">Payment Terms</span>
                  <span className="block text-slate-800 whitespace-pre-line break-words leading-snug">{paymentTermsVal || '—'}</span>
                </div>
                <div className="p-2.5 sm:border-r border-[#D8DDEA]">
                  <span className="block font-bold uppercase text-[10px] text-[#174373] mb-0.5">Delivery Time</span>
                  <span className="block text-slate-800 whitespace-pre-line break-words leading-snug">{deliveryTimeVal || '—'}</span>
                </div>
                <div className="p-2.5">
                  <span className="block font-bold uppercase text-[10px] text-[#174373] mb-0.5">Warranty</span>
                  <span className="block text-slate-800 whitespace-pre-line break-words leading-snug">{warrantyVal || '—'}</span>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Footer: terms stay at the bottom of the A4 sheet */}
        <div className="mt-auto pt-4 space-y-3 text-[11px]">
          {(() => {
            const termsArray = (currentRev.termsAndConditions || DEFAULT_TERMS.join('\n'))
              .split('\n')
              .map((t: string) => t.trim().replace(/^(\d+[.)]\s+|[•\-*]\s*)/, '').trim())
              .filter(Boolean);
            if (termsArray.length === 0) return null;
            return (
              <div className="space-y-1.5">
                <h3 className="font-bold text-[13px] uppercase text-[#174373]">Terms &amp; Conditions</h3>
                <ol className="list-decimal list-inside space-y-0.5 p-3 bg-[#F4F6FA] border border-[#D8DDEA]">
                  {termsArray.map((t: string, idx: number) => (
                    <li key={idx} className="leading-snug">{t}</li>
                  ))}
                </ol>
              </div>
            );
          })()}
          <p className="text-center italic text-[9px] text-slate-500 border-t border-[#D8DDEA] pt-2">This is an official computer-generated quotation proposal issued by UMA ERP on behalf of UMA TECHNO FAB PVT. LTD.</p>
        </div>
      </div>

      {/* Customer PO Inward Modal */}
      {showPoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white dark:bg-white border border-[color:var(--crm-border-default)] rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-[color:var(--crm-text-primary)]">Customer PO Inward Receipt</h3>
            <p className="text-[color:var(--crm-text-secondary)]">
              Customer has accepted {quotation.quotationNumber} ({currentRev.revisionNumber}). Record their formal purchase order.
            </p>
            <form onSubmit={handleCreateCustomerPO} className="space-y-3">
              <div>
                <label className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-semibold mb-1">Customer PO Number *</label>
                <input
                  type="text"
                  required
                  value={poNumber}
                  onChange={(e) => setPoNumber(e.target.value)}
                  placeholder="e.g. PO/ADC/2026/9999"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg font-mono font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-semibold mb-1">PO Date</label>
                  <DateInput
                    value={poDate}
                    onChange={(e) => setPoDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-semibold mb-1">Target Delivery Date</label>
                  <DateInput
                    value={deliveryDate}
                    onChange={(e) => setDeliveryDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-semibold mb-1">Start Date</label>
                  <DateInput aria-label="Start date" value={poStart} onChange={(e) => setPoStart(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg" />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-semibold mb-1">End Date</label>
                  <DateInput aria-label="End date" min={poStart || undefined} value={poEnd} onChange={(e) => setPoEnd(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg" />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-semibold mb-1">Confirmed PO Amount (₹)</label>
                <input
                  type="text"
                  disabled
                  value={formatCurrency(currentRev.grandTotal)}
                  className="w-full px-3 py-2 bg-slate-100 dark:bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg font-mono font-bold text-emerald-600"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-semibold mb-1">Remarks / Scope Notes</label>
                <textarea
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Special terms, site location or instructions..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPoModal(false)}
                  className="px-4 py-2 border border-[color:var(--crm-border-default)] rounded-lg font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold shadow-xs cursor-pointer"
                >
                  Confirm & Inward PO
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Schedule Quotation Follow-up Modal */}
      {showFlwModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-white border border-[color:var(--crm-border-default)] rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-[color:var(--crm-text-primary)] flex items-center gap-2">
              <PhoneCall className="w-5 h-5 text-crm-brand-700" />
              Schedule Quotation Follow-up
            </h3>
            <p className="text-[color:var(--crm-text-secondary)] text-xs">
              Keep track of client feedback and next steps for {quotation.quotationNumber} ({currentRev.revisionNumber}).
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                addFollowUp({
                  leadOrCustomerId: quotation.id,
                  leadOrCustomerName: `${quotation.customerName} (${quotation.quotationNumber})`,
                  entityType: 'quotation',
                  quotationId: quotation.id,
                  type: flwChannel,
                  assignedToId: currentUser?.id || 'EMP-001',
                  assignedToName: `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() || 'Sales Team',
                  date: flwDate,
                  time: flwTime,
                  priority: 'high',
                  purpose: flwPurpose || `Follow-up on quotation ${quotation.quotationNumber}`,
                  notes: `Commercial follow-up for ${formatCurrency(currentRev.grandTotal)}`,
                  status: 'pending',
                });
                setShowFlwModal(false);
                showFeedback('success', `Scheduled next follow-up on ${formatDate(flwDate)}.`);
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Quick Date Presets</label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQuickFlwDate(2)}
                    className="flex-1 py-1 px-2 rounded-lg bg-[color:var(--crm-bg-app)] hover:bg-[color:var(--crm-surface-subtle)] text-[color:var(--crm-brand-700)] font-bold border border-[color:var(--crm-border-default)] text-center"
                  >
                    In 2 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickFlwDate(7)}
                    className="flex-1 py-1 px-2 rounded-lg bg-[color:var(--crm-bg-app)] hover:bg-[color:var(--crm-surface-subtle)] text-[color:var(--crm-brand-700)] font-bold border border-[color:var(--crm-border-default)] text-center"
                  >
                    In 7 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickFlwDate(15)}
                    className="flex-1 py-1 px-2 rounded-lg bg-[color:var(--crm-bg-app)] hover:bg-[color:var(--crm-surface-subtle)] text-[color:var(--crm-brand-700)] font-bold border border-[color:var(--crm-border-default)] text-center"
                  >
                    In 15 Days
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Follow-up Due Date *</label>
                  <DateInput
                    required
                    value={flwDate}
                    onChange={(e) => setFlwDate(e.target.value)}
                    className="w-full px-3 py-2 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Channel</label>
                  <select
                    value={flwChannel}
                    onChange={(e) => setFlwChannel(e.target.value as any)}
                    className="w-full px-3 py-2 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg"
                  >
                    <option value="call">Phone Call</option>
                    <option value="whatsapp">WhatsApp</option>
                    <option value="email">Email</option>
                    <option value="meeting">In-Person Meeting</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Discussion Purpose / Next Action *</label>
                <input
                  type="text"
                  required
                  value={flwPurpose}
                  onChange={(e) => setFlwPurpose(e.target.value)}
                  placeholder="e.g. Call client purchase head to review Limpet jacket specs"
                  className="w-full px-3 py-2 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg font-semibold"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[color:var(--crm-border-default)]">
                <button
                  type="button"
                  onClick={() => setShowFlwModal(false)}
                  className="px-4 py-2 border border-[color:var(--crm-border-default)] rounded-lg font-semibold text-[color:var(--crm-text-secondary)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-crm-brand-700 hover:bg-crm-brand-800 text-white rounded-lg font-bold shadow-xs cursor-pointer"
                >
                  Save in Follow-up Center
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Quotation Send Email Modal */}
      {showEmailModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1D222E] rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-xl border border-[color:var(--crm-border-default)]">
            <div className="flex items-center justify-between border-b border-[color:var(--crm-border-default)] pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-crm-brand-50 text-crm-brand-700 flex items-center justify-center font-bold">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-[color:var(--crm-text-primary)] dark:text-white">
                    Send Commercial Quotation Proposal
                  </h3>
                  <p className="text-[11px] text-[color:var(--crm-text-secondary)]">
                    Dispatches formal quotation with attached engineering PDF.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { setShowEmailModal(false); setEmailModalError(''); }}
                className="text-[color:var(--crm-text-secondary)] hover:text-[color:var(--crm-text-primary)] text-lg font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendEmailQuotation(targetEmail);
              }}
              className="space-y-4 text-xs"
            >
              <div className="p-3 bg-[color:var(--crm-bg-app)] dark:bg-[#1f1915] rounded-xl border border-[color:var(--crm-border-default)] space-y-2">
                <div className="flex justify-between items-center text-[11px]">
                  <span className="text-[color:var(--crm-text-secondary)]">Customer:</span>
                  <strong className="text-[color:var(--crm-text-primary)] dark:text-white font-bold">{quotation.customerName}</strong>
                </div>
                <div className="flex justify-between items-center text-[11px]">
                  <span className="text-[color:var(--crm-text-secondary)]">Quotation Reference:</span>
                  <span className="font-mono font-bold text-crm-brand-700">{quotation.quotationNumber} ({currentRev.revisionNumber})</span>
                </div>
                <div className="flex justify-between items-center text-[11px]">
                  <span className="text-[color:var(--crm-text-secondary)]">PDF Attachment:</span>
                  <span className="font-mono text-slate-700 dark:text-slate-300">Quotation_{quotation.quotationNumber}_{currentRev.revisionNumber}.pdf</span>
                </div>
              </div>

              <div>
                <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1 flex items-center justify-between">
                  <span>Recipient Customer / Lead Email ID <span className="text-rose-500">*</span></span>
                  {linkedLead?.email && targetEmail === linkedLead.email && (
                    <span className="text-[10px] bg-emerald-50 text-emerald-700 font-semibold px-2 py-0.5 rounded border border-emerald-200">
                      ✓ Auto-populated from Lead ({linkedLead.leadNo})
                    </span>
                  )}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[color:var(--crm-text-secondary)] absolute left-3 top-2.5" />
                  <input
                    type="email"
                    required
                    value={targetEmail}
                    onChange={(e) => { setTargetEmail(e.target.value); if (emailModalError) setEmailModalError(''); }}
                    placeholder="Enter customer email address"
                    className="w-full pl-9 pr-3 py-2 bg-[color:var(--crm-bg-app)] dark:bg-[#1f1915] border border-[color:var(--crm-border-default)] rounded-lg font-mono text-sm font-semibold text-[color:var(--crm-text-primary)] dark:text-white focus:outline-none focus:border-crm-brand-700"
                  />
                </div>
                <p className="text-[10px] text-[color:var(--crm-text-secondary)] mt-1">
                  The quotation details and official generated PDF proposal will be dispatched to this email address.
                </p>
              </div>

              {emailModalError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                  <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="min-w-0 break-words">
                    <div className="font-bold">Email could not be sent</div>
                    <div className="mt-0.5 leading-relaxed">{emailModalError}</div>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-[color:var(--crm-border-default)]">
                <button
                  type="button"
                  onClick={() => { setShowEmailModal(false); setEmailModalError(''); }}
                  disabled={isSendingEmail}
                  className="px-4 py-2 border border-[color:var(--crm-border-default)] rounded-lg font-semibold text-[color:var(--crm-text-secondary)] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSendingEmail || !targetEmail.trim()}
                  className="px-4 py-2 bg-crm-brand-700 hover:bg-crm-brand-800 disabled:opacity-60 text-white rounded-lg font-bold shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  {isSendingEmail ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Sending Email Proposal...</span>
                    </>
                  ) : (
                    <>
                      <Mail className="w-3.5 h-3.5" />
                      <span>Send Commercial Proposal</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Reject Quotation Reason Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <form onSubmit={confirmReject} className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-bold text-rose-700 flex items-center gap-2">
                <XCircle className="w-4 h-4" />
                Reject {quotation.quotationNumber} ({currentRev.revisionNumber})
              </h3>
              <button
                type="button"
                onClick={() => setShowRejectModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Rejection Reason <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                autoFocus
                required
                value={rejectReasonInput}
                onChange={(e) => setRejectReasonInput(e.target.value)}
                placeholder="Explain what needs to be changed before resubmitting..."
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-rose-500"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setShowRejectModal(false)}
                className="px-4 py-2 border border-slate-300 rounded-lg font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!rejectReasonInput.trim()}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-lg font-bold cursor-pointer"
              >
                Confirm Reject
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
