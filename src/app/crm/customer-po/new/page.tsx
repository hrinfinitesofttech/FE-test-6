'use client';

import { DateInput } from '@/components/ui/DateInput';
import { withPeriod } from '../../../../lib/poPeriod';
import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useERP } from '@/context/ERPContext';
import { formatCurrency, formatDate } from '@/lib/utils';
import { toast } from '@/context/ToastContext';
import {
  ArrowLeft,
  Briefcase,
  Sparkles,
  Upload,
  CheckCircle2,
} from 'lucide-react';
import { NumInput } from '@/components/ui/NumInput';
import { UmaLoader } from '@/components/common/UmaLoader';
import SearchableSelect, { SearchOption } from '@/components/common/SearchableSelect';

function CustomerPOFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { quotations, customers, addCustomerPO, updateQuotationStatus } = useERP();

  const prefillQuotationId = searchParams.get('quotationId') || '';
  const prefillCustomerId = searchParams.get('customerId') || '';

  const [selectedQuotationId, setSelectedQuotationId] = useState(prefillQuotationId);
  const [poNumber, setPoNumber] = useState('');
  const [poDate, setPoDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 60);
    return d.toISOString().split('T')[0];
  });
  const [customerId, setCustomerId] = useState(prefillCustomerId);
  const [customerName, setCustomerName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [contactMobile, setContactMobile] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [poAmount, setPoAmount] = useState<number | string>(0);
  const [paymentTerms, setPaymentTerms] = useState('');
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [remarks, setRemarks] = useState('');
  const [attachedFileName, setAttachedFileName] = useState('');

  // Find matched quotation
  const matchedQuotation = quotations.find(
    (q) => q.id === selectedQuotationId || q.quotationNumber === selectedQuotationId
  );
  const latestRev = matchedQuotation?.revisions?.[matchedQuotation.revisions.length - 1];

  // Auto-fill from Quotation: once for each quotation picked, so a refresh of the lists does not overwrite edits
  const filledFrom = useRef('');
  useEffect(() => {
    if (matchedQuotation && filledFrom.current !== matchedQuotation.id) {
      filledFrom.current = matchedQuotation.id;
      const qSummary = matchedQuotation.latestSummary;
      const rev = latestRev;
      const cust = customers.find(
        (c) =>
          c.id === matchedQuotation.customerId ||
          c.companyName.toLowerCase() === matchedQuotation.customerName.toLowerCase()
      );

      setCustomerId(matchedQuotation.customerId || cust?.id || `cust-${matchedQuotation.id}`);
      setCustomerName(matchedQuotation.customerName || cust?.companyName || '');
      setContactPerson(matchedQuotation.contactPerson || cust?.contactPerson || '');
      setContactMobile(matchedQuotation.contactMobile || cust?.mobile || '');
      setContactEmail(matchedQuotation.contactEmail || cust?.email || '');

      const grandTotal = rev?.grandTotal || qSummary?.grandTotal || 0;
      setPoAmount(grandTotal);

      if (rev?.paymentTerms) {
        setPaymentTerms(rev.paymentTerms);
      } else if (!paymentTerms) {
        setPaymentTerms('30% Advance with order, 70% against proforma invoice before dispatch');
      }

      if (rev?.deliveryTime) {
        setDeliveryLocation(rev.deliveryTime);
      }

      if (rev?.scopeOfSupply || rev?.technicalSpecs) {
        setRemarks(
          `Scope: ${rev.scopeOfSupply || ''}${rev.technicalSpecs ? `\nSpecs: ${rev.technicalSpecs}` : ''}`
        );
      }
    }
  }, [matchedQuotation, latestRev, customers]);

  /** Changing the quotation (or going to a direct PO) clears everything the earlier quotation had filled in. */
  const handleQuotationChange = (id: string) => {
    if (id === selectedQuotationId) return;
    filledFrom.current = '';
    setSelectedQuotationId(id);
    setCustomerId('');
    setCustomerName('');
    setContactPerson('');
    setContactMobile('');
    setContactEmail('');
    setPoAmount(0);
    setPaymentTerms('');
    setDeliveryLocation('');
    setRemarks('');
  };

  // Handle manual customer change if no quotation selected
  const handleCustomerChange = (newCustId: string) => {
    setCustomerId(newCustId);
    const c = customers.find((cust) => cust.id === newCustId);
    if (c) {
      setCustomerName(c.companyName);
      setContactPerson(c.contactPerson || '');
      setContactMobile(c.mobile || '');
      setContactEmail(c.email || '');
      if (c.paymentTerms) setPaymentTerms(c.paymentTerms);
    }
  };
  const customerOptions: SearchOption[] = useMemo(
    () => customers.map((c) => ({
      value: c.id,
      label: `${c.customerCode ? `${c.customerCode} - ` : ''}${c.companyName}`,
      keywords: `${c.contactPerson || ''} ${c.mobile || ''} ${c.email || ''}`,
    })),
    [customers]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!poNumber.trim()) {
      toast.warning('Required Field', 'Please enter a valid Customer Purchase Order Number.');
      return;
    }

    if (startDate && endDate && endDate < startDate) {
      toast.warning('Check the dates', 'End Date cannot be before Start Date.');
      return;
    }

    if (!matchedQuotation && !customerName.trim()) {
      toast.warning('Customer needed', 'Choose the customer of this direct PO (or type its name).');
      return;
    }

    const finalCustName = customerName.trim() || matchedQuotation?.customerName || 'Valued Customer';

    const newPO = addCustomerPO({
      poNumber: poNumber.trim(),
      poDate,
      customerId: customerId || matchedQuotation?.customerId || 'CUST-DIRECT',
      customerName: finalCustName,
      contactPerson: contactPerson.trim() || undefined,
      contactMobile: contactMobile.trim() || undefined,
      contactEmail: contactEmail.trim() || undefined,
      quotationId: matchedQuotation?.id || '',
      quotationNumber: matchedQuotation
        ? `${matchedQuotation.quotationNumber} (${latestRev?.revisionNumber || 'Rev-00'})`
        : 'Direct PO',
      poAmount: Number(poAmount) || 0,
      paymentTerms: paymentTerms || 'Standard Payment Terms',
      deliveryDate: deliveryDate || '2026-11-30',
      status: 'received',
      remarks: withPeriod(
        remarks ||
          `Customer PO ${poNumber.trim()} registered for ${finalCustName} under quotation ${matchedQuotation?.quotationNumber || 'Direct'}.`,
        startDate,
        endDate
      ),
      attachmentUrl: attachedFileName || undefined,
    });

    if (matchedQuotation) {
      updateQuotationStatus(
        matchedQuotation.id,
        latestRev?.revisionNumber || 'Rev-00',
        'accepted'
      );
    }

    toast.success('Customer PO Created', `PO ${poNumber.trim()} registered & Project team notified. Confirm the PO to start a project.`);
    router.push('/crm/customer-po');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4 text-xs pb-10">

      <div className="bg-white dark:bg-white border border-slate-200 dark:border-[color:var(--crm-border-default)] rounded-2xl p-6 shadow-sm space-y-6">
        {/* Header Title */}
        <div className="border-b border-slate-100 dark:border-[color:var(--crm-border-default)] pb-4 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-[color:var(--crm-text-primary)] flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-crm-brand-700" />
              Register Customer Purchase Order (Inward PO)
            </h1>
            <p className="text-[color:var(--crm-text-secondary)] mt-0.5">
              Record accepted client purchase order, link formal sales quotation, and capture confirmed order value.
            </p>
          </div>
          <span className="px-3 py-1 bg-amber-50 text-amber-800 border border-amber-200 font-mono font-bold rounded-lg text-xs">
            STATUS: RECEIVED
          </span>
        </div>

        {/* Linked Quotation Autofill Banner */}
        {matchedQuotation && (
          <div className="p-3.5 bg-gradient-to-r from-purple-50 via-[color:var(--crm-bg-app)] to-emerald-50 border border-purple-200 rounded-xl flex items-center justify-between text-slate-800 shadow-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-purple-700 text-white flex items-center justify-center font-bold text-xs shadow-xs">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <span className="font-bold text-slate-900 block text-xs">
                  Auto-filled from Quotation: <span className="font-mono text-purple-800 font-extrabold">{matchedQuotation.quotationNumber}</span> ({latestRev?.revisionNumber || 'Rev-00'}) — {matchedQuotation.customerName}
                </span>
                <span className="text-[11px] text-[color:var(--crm-text-secondary)]">
                  Equipment Scope: <strong className="text-slate-800">{latestRev?.items?.[0]?.productName || matchedQuotation.latestSummary?.machineProduct}</strong> • Contact: {matchedQuotation.contactPerson}
                </span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-[10px] uppercase font-bold text-[color:var(--crm-text-secondary)] block">Quotation Value</span>
              <span className="font-mono font-bold text-emerald-700 text-xs">
                {formatCurrency(latestRev?.grandTotal || matchedQuotation.latestSummary?.grandTotal || 0)}
              </span>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* QUOTATION SELECTOR */}
          <div className="p-4 bg-slate-50 dark:bg-[#F4F6FA]/50 border border-slate-200 dark:border-[color:var(--crm-border-default)] rounded-xl space-y-2">
            <label className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-bold">
              Link Commercial Quotation (Recommended)
            </label>
            <select
              value={selectedQuotationId}
              onChange={(e) => handleQuotationChange(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-white border rounded-lg font-medium text-slate-900 text-xs"
            >
              <option value="">-- Direct Customer PO (Without Quotation) --</option>
              {quotations.map((q) => {
                const lastRev = q.revisions?.[q.revisions.length - 1];
                const amt = lastRev?.grandTotal || q.latestSummary?.grandTotal || 0;
                const prod = lastRev?.items?.[0]?.productName || q.latestSummary?.machineProduct || 'Machine';
                return (
                  <option key={q.id} value={q.id}>
                    {q.quotationNumber} — {q.customerName} — {prod} ({formatCurrency(amt)})
                  </option>
                );
              })}
            </select>
            <p className="text-[11px] text-[color:var(--crm-text-secondary)]">
              Selecting a quotation will automatically populate customer details, line items, and confirmed total amount.
            </p>
          </div>

          {/* PO MANDATORY DETAILS */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-bold mb-1">
                Customer PO Number *
              </label>
              <input
                type="text"
                required
                value={poNumber}
                onChange={(e) => setPoNumber(e.target.value)}
                placeholder="e.g. PO/ADC/2026/894"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-[color:var(--crm-bg-app)] border rounded-lg font-mono font-bold text-slate-900 text-xs"
              />
            </div>

            <div>
              <label className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-bold mb-1">
                PO Date *
              </label>
              <DateInput
                required
                value={poDate}
                onChange={(e) => setPoDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-[color:var(--crm-bg-app)] border rounded-lg text-xs"
              />
            </div>

            <div>
              <label htmlFor="po-start-date" className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-bold mb-1">Start Date</label>
              <DateInput id="po-start-date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-[color:var(--crm-bg-app)] border rounded-lg text-xs" />
            </div>

            <div>
              <label htmlFor="po-end-date" className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-bold mb-1">End Date</label>
              <DateInput id="po-end-date" min={startDate || undefined} value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-[color:var(--crm-bg-app)] border rounded-lg text-xs" />
            </div>

            <div>
              <label className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-bold mb-1">
                Confirmed PO Amount (₹ Incl. Taxes) *
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-slate-400 font-mono font-bold">₹</span>
                <NumInput
                  type="number"
                  required
                  min={0}
                  value={poAmount}
                  onChange={(e) => setPoAmount(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 bg-slate-50 dark:bg-[color:var(--crm-bg-app)] border rounded-lg font-mono font-bold text-emerald-700 text-xs"
                />
              </div>
            </div>
          </div>

          {/* CUSTOMER & TERMS: filled from the quotation, typed in for a direct PO */}
          <div className="pt-2 border-t border-slate-100 dark:border-[color:var(--crm-border-default)] space-y-3">
            <span className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-bold">
              Customer & terms {matchedQuotation ? <span className="font-normal text-slate-500">(from quotation {matchedQuotation.quotationNumber})</span> : <span className="font-normal text-slate-500">(direct PO — fill these in)</span>}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {!matchedQuotation && (
                <div>
                  <label className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-bold mb-1">Registered customer</label>
                  <SearchableSelect
                    placeholder="Select customer"
                    value={customers.some((c) => c.id === customerId) ? customerId : ''}
                    onChange={handleCustomerChange}
                    options={customerOptions}
                  />
                </div>
              )}
              <div>
                <label htmlFor="po-customer-name" className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-bold mb-1">
                  Customer name *
                </label>
                <input
                  id="po-customer-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Shital Industry"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-[color:var(--crm-bg-app)] border rounded-lg font-semibold text-slate-900 text-xs"
                />
              </div>
              <div>
                <label htmlFor="po-contact" className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-bold mb-1">Contact person</label>
                <input id="po-contact" type="text" value={contactPerson} onChange={(e) => setContactPerson(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-[color:var(--crm-bg-app)] border rounded-lg text-xs" />
              </div>
              <div>
                <label htmlFor="po-mobile" className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-bold mb-1">Mobile</label>
                <input id="po-mobile" type="text" value={contactMobile} onChange={(e) => setContactMobile(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-[color:var(--crm-bg-app)] border rounded-lg text-xs" />
              </div>
              <div>
                <label htmlFor="po-email" className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-bold mb-1">Email</label>
                <input id="po-email" type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-[color:var(--crm-bg-app)] border rounded-lg text-xs" />
              </div>
              <div>
                <label htmlFor="po-delivery" className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-bold mb-1">Delivery date</label>
                <DateInput id="po-delivery" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-[color:var(--crm-bg-app)] border rounded-lg text-xs" />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="po-terms" className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-bold mb-1">Payment terms</label>
                <input id="po-terms" type="text" value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)}
                  placeholder="e.g. 30% advance, 70% before dispatch"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-[color:var(--crm-bg-app)] border rounded-lg text-xs" />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="po-remarks" className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-bold mb-1">Scope / remarks</label>
                <textarea id="po-remarks" rows={3} value={remarks} onChange={(e) => setRemarks(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-[color:var(--crm-bg-app)] border rounded-lg text-xs" />
              </div>
            </div>
          </div>

          {/* ATTACH CUSTOMER PO DOCUMENT */}
          <div className="pt-2 border-t border-slate-100 dark:border-[color:var(--crm-border-default)]">
            <label className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-bold mb-1">
              Attach Customer PO Document (PDF / Scan)
            </label>
            <div className="p-4 border-2 border-dashed border-[color:var(--crm-border-default)] rounded-xl text-center bg-slate-50/50 dark:bg-[#F4F6FA]/40 space-y-2">
              <Upload className="w-5 h-5 mx-auto text-slate-400" />
              <span className="block text-slate-600 font-semibold text-xs">
                {attachedFileName ? (
                  <span className="text-emerald-700 font-bold font-mono inline-flex items-center gap-1.5 justify-center">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Attached: {attachedFileName}</span>
                  </span>
                ) : (
                  'Upload scanned Customer Purchase Order file'
                )}
              </span>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setAttachedFileName(file.name);
                  }
                }}
                className="text-xs text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-crm-brand-50 file:text-crm-brand-700 hover:file:bg-crm-brand-100"
              />
            </div>
          </div>

          {/* ACTION BUTTONS */}
          <div className="pt-4 flex justify-end gap-3 border-t border-slate-100 dark:border-[color:var(--crm-border-default)]">
            <Link
              href="/crm/customer-po"
              className="px-4 py-2 border rounded-lg hover:bg-slate-100 font-semibold text-xs"
            >
              Cancel
            </Link>
            <button
              type="submit"
              className="px-6 py-2.5 bg-crm-brand-700 hover:bg-crm-brand-800 text-white rounded-xl font-bold shadow-md transition cursor-pointer active:scale-95 text-xs"
            >
              Save & Register Customer PO
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function NewCustomerPOPage() {
  return (
    <Suspense fallback={<UmaLoader />}>
      <CustomerPOFormContent />
    </Suspense>
  );
}
