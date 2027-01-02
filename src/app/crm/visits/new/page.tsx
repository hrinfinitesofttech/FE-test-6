'use client';

import { DateInput } from '@/components/ui/DateInput';
import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useERP } from '../../../../context/ERPContext';
import { SiteVisit } from '../../../../types/crm';
import {
  MapPin,
  Calendar,
  Clock,
  Building2,
  FileText,
  ArrowLeft,
  ArrowRight,
  Save,
  CheckCircle2,
  AlertCircle,
  Plus,
  CalendarPlus,
  Briefcase,
  Layers,
  X,
} from 'lucide-react';
import { UmaLoader } from '@/components/common/UmaLoader';

function VisitFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramLeadId = searchParams.get('leadId');
  const paramCustomerId = searchParams.get('customerId');
  const paramEnquiryId = searchParams.get('enquiryId');
  const paramEditId = searchParams.get('id');
  const paramStep = searchParams.get('step');

  const {
    siteVisits,
    addSiteVisit,
    updateSiteVisit,
    addFollowUp,
    updateLead,
    leads,
    customers,
    enquiries,
    assignableStaff: availableEmployees,
  } = useERP();
  const employees = availableEmployees;

  const allStaff =
    availableEmployees && availableEmployees.length > 0
      ? availableEmployees
      : employees && employees.length > 0
      ? employees
      : [];

  const todayStr = new Date().toISOString().split('T')[0];

  // 2-Step Stepper State
  const [currentStep, setCurrentStep] = useState<1 | 2>(1);

  // --- Step 1: Site Visit Scheduling ---
  const [selectedRecordKey, setSelectedRecordKey] = useState<string>('');
  const [selectedEntityInfo, setSelectedEntityInfo] = useState<{
    type: 'lead' | 'enquiry' | 'customer';
    id: string;
    name: string;
    contactPerson: string;
    mobile: string;
    address: string;
    product?: string;
  } | null>(null);

  const [visitDate, setVisitDate] = useState(todayStr);
  const [visitTime, setVisitTime] = useState('11:00');
  const [location, setLocation] = useState('');
  const [employeeId, setEmployeeId] = useState(allStaff[0]?.id || 'EMP-001');

  // --- Step 2: Visit Findings, Technical Requirements & Next Follow-up ---
  const [purpose, setPurpose] = useState('');
  const [discussionNotes, setDiscussionNotes] = useState('');
  const [requirementDetails, setRequirementDetails] = useState('');
  const [outcome, setOutcome] = useState<SiteVisit['outcome']>('positive');

  // Next Follow-up Schedule (default clear)
  const [hasScheduleNext, setHasScheduleNext] = useState(false);
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [nextFollowUpTime, setNextFollowUpTime] = useState('');

  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Record Selection Handler
  const handleRecordSelect = (val: string) => {
    setSelectedRecordKey(val);
    if (!val) {
      setSelectedEntityInfo(null);
      setLocation('');
      setPurpose('');
      return;
    }

    const [type, id] = val.split(':');

    if (type === 'enquiry') {
      const enq = enquiries.find((e) => e.id === id || e.enquiryNo === id);
      if (enq) {
        const enqAddr = (enq as any).billingAddress || (enq as any).address || (enq as any).shippingAddress || '';
        setSelectedEntityInfo({
          type: 'enquiry',
          id: enq.id,
          name: enq.customerName,
          contactPerson: enq.contactPerson || '',
          mobile: enq.contactMobile || '',
          address: enqAddr,
          product: enq.machineProduct,
        });
        setLocation(enqAddr);
        setPurpose(enq.machineProduct ? `Technical site survey for ${enq.machineProduct}` : '');
      }
    } else if (type === 'lead') {
      const lead = leads.find((l) => l.id === id || l.leadNo === id);
      if (lead) {
        const enq = enquiries.find((e) => e.leadId === id || e.customerName === lead.companyName);
        const prod = enq?.machineProduct || lead.productName || lead.machineType || '';
        const mobile =
          lead.mobile && lead.mobile !== '9999999999'
            ? lead.mobile
            : (lead as any).phone ||
              (lead as any).contactMobile ||
              (lead as any).contact_mobile ||
              (lead as any).contactNumber ||
              (lead as any).mobileNo ||
              (lead as any).altMobile ||
              (enq as any)?.contactMobile ||
              (enq as any)?.mobile ||
              '';

        const addr =
          lead.address && lead.address.trim()
            ? (lead.city ? `${lead.address}, ${lead.city}` : lead.address)
            : (lead as any).billingAddress ||
              (lead as any).billing_address ||
              (lead as any).shippingAddress ||
              (enq as any)?.address ||
              (enq as any)?.billingAddress ||
              (lead.city ? `${lead.city}${lead.state ? `, ${lead.state}` : ''}` : '');

        setSelectedEntityInfo({
          type: 'lead',
          id: lead.id,
          name: lead.companyName,
          contactPerson: lead.contactPerson && lead.contactPerson !== 'Contact Person' && lead.contactPerson !== 'Contact' ? lead.contactPerson : (enq?.contactPerson || ''),
          mobile: mobile,
          address: addr,
          product: prod,
        });
        setLocation(addr);
        setPurpose(prod ? `Site inspection & measurement for ${prod}` : '');
      }
    } else if (type === 'customer') {
      const cust = customers.find((c) => c.id === id || c.customerCode === id);
      if (cust) {
        const addr = cust.billingAddress ? `${cust.billingAddress}, ${cust.city || ''}` : cust.city || '';
        setSelectedEntityInfo({
          type: 'customer',
          id: cust.id,
          name: cust.companyName,
          contactPerson: cust.contactPerson || '',
          mobile: cust.mobile || '',
          address: addr,
        });
        setLocation(addr);
        setPurpose('');
      }
    }
  };

  // Pre-fill from query params or edit existing visit
  useEffect(() => {
    if (paramEditId && siteVisits.length > 0) {
      const existing = siteVisits.find((v) => v.id === paramEditId || v.visitNo === paramEditId);
      if (existing) {
        if (existing.visitDate) setVisitDate(existing.visitDate);
        if (existing.location) setLocation(existing.location);
        if (existing.employeeId) setEmployeeId(existing.employeeId);
        if (existing.purpose) setPurpose(existing.purpose);
        if (existing.discussionNotes) setDiscussionNotes(existing.discussionNotes);
        if (existing.requirementDetails) setRequirementDetails(existing.requirementDetails);
        if (existing.outcome) setOutcome(existing.outcome);
        if (existing.nextFollowUpDate) {
          setHasScheduleNext(true);
          setNextFollowUpDate(existing.nextFollowUpDate);
        }

        // Resolve entity info
        if (existing.leadId) {
          setSelectedRecordKey(`lead:${existing.leadId}`);
          const lead = leads.find((l) => l.id === existing.leadId || l.leadNo === existing.leadId);
          setSelectedEntityInfo({
            type: 'lead',
            id: existing.leadId,
            name: existing.customerName,
            contactPerson: existing.contactPerson || lead?.contactPerson || '',
            mobile: existing.contactMobile || lead?.mobile || '',
            address: existing.location,
            product: lead?.productName || lead?.machineType || '',
          });
        } else if (existing.enquiryId) {
          setSelectedRecordKey(`enquiry:${existing.enquiryId}`);
          const enq = enquiries.find((e) => e.id === existing.enquiryId || e.enquiryNo === existing.enquiryId);
          setSelectedEntityInfo({
            type: 'enquiry',
            id: existing.enquiryId,
            name: existing.customerName,
            contactPerson: existing.contactPerson || enq?.contactPerson || '',
            mobile: existing.contactMobile || enq?.contactMobile || '',
            address: existing.location,
            product: enq?.machineProduct || '',
          });
        } else if (existing.customerId) {
          setSelectedRecordKey(`customer:${existing.customerId}`);
          const cust = customers.find((c) => c.id === existing.customerId || c.customerCode === existing.customerId);
          setSelectedEntityInfo({
            type: 'customer',
            id: existing.customerId,
            name: existing.customerName,
            contactPerson: existing.contactPerson || cust?.contactPerson || '',
            mobile: existing.contactMobile || cust?.mobile || '',
            address: existing.location,
          });
        } else {
          setSelectedRecordKey(`cust:${existing.customerName}`);
          setSelectedEntityInfo({
            type: 'customer',
            id: existing.customerId || 'CUST',
            name: existing.customerName,
            contactPerson: existing.contactPerson || '',
            mobile: existing.contactMobile || '',
            address: existing.location,
          });
        }

        if (paramStep === '2') {
          setCurrentStep(2);
        }
        return;
      }
    }

    if (paramEnquiryId) {
      const enq = enquiries.find((e) => e.id === paramEnquiryId || e.enquiryNo === paramEnquiryId);
      if (enq) {
        handleRecordSelect(`enquiry:${enq.id}`);
        return;
      }
    }
    if (paramLeadId) {
      const lead = leads.find((l) => l.id === paramLeadId || l.leadNo === paramLeadId);
      if (lead) {
        handleRecordSelect(`lead:${lead.id}`);
        return;
      }
    }
    if (paramCustomerId) {
      const cust = customers.find((c) => c.id === paramCustomerId || c.customerCode === paramCustomerId);
      if (cust) {
        handleRecordSelect(`customer:${cust.id}`);
        return;
      }
    }
  }, [paramEditId, paramStep, paramEnquiryId, paramLeadId, paramCustomerId, siteVisits, enquiries, leads, customers]);

  const isMeaningfulText = (s: string) => {
    const t = s.trim();
    if (t.length < 3) return false;
    if (!/[a-zA-Z]{2,}/.test(t)) return false;
    if (/(.)\1{4,}/.test(t)) return false;
    const vowels = (t.match(/[aeiouAEIOU]/g) || []).length;
    if (t.replace(/[^a-zA-Z]/g, '').length >= 8 && vowels === 0) return false;
    return true;
  };

  // Validation before proceeding to Step 2
  const handleProceedToStep2 = () => {
    setFormError('');
    if (!selectedRecordKey || !selectedEntityInfo) {
      setFormError('Please select a Customer or Lead.');
      return;
    }
    if (!visitDate) {
      setFormError('Please select the site visit date.');
      return;
    }
    if (!isMeaningfulText(location)) {
      setFormError('Please enter a valid site location / city (at least 3 readable letters).');
      return;
    }
    if (purpose.trim() && !isMeaningfulText(purpose)) {
      setFormError('Visit purpose must contain readable text.');
      return;
    }
    setCurrentStep(2);
  };

  // Save Slide 1 only: Save Scheduled Site Visit
  const handleSaveScheduledVisit = async () => {
    setFormError('');
    if (!selectedRecordKey || !selectedEntityInfo) {
      setFormError('Please select a Customer or Lead.');
      return;
    }
    if (!visitDate) {
      setFormError('Please select the site visit date.');
      return;
    }
    if (!isMeaningfulText(location)) {
      setFormError('Please enter a valid site location / city (at least 3 readable letters).');
      return;
    }
    if (purpose.trim() && !isMeaningfulText(purpose)) {
      setFormError('Visit purpose must contain readable text.');
      return;
    }
    if (discussionNotes.trim() && !isMeaningfulText(discussionNotes)) {
      setFormError('Discussion notes must contain readable text.');
      return;
    }

    setIsSubmitting(true);

    try {
      const emp = allStaff.find((s) => s.id === employeeId) || allStaff[0];
      const empName = emp ? (emp.name || `${emp.firstName || ''} ${emp.lastName || ''}`.trim()) : 'Sales Engineer';
      const entityType = selectedEntityInfo.type;
      const targetName = `${selectedEntityInfo.name}${selectedEntityInfo.contactPerson ? ` (${selectedEntityInfo.contactPerson})` : ''}`;
      const enquiryId = entityType === 'enquiry' ? selectedEntityInfo.id : undefined;

      const scheduledPayload = {
        leadId: entityType === 'lead' ? selectedEntityInfo.id : undefined,
        customerId: selectedEntityInfo.id,
        customerName: selectedEntityInfo.name,
        enquiryId,
        contactPerson: selectedEntityInfo.contactPerson || 'N/A',
        contactMobile: selectedEntityInfo.mobile || '',
        visitDate,
        location: location.trim() || 'Client Site',
        employeeId: emp?.id || '',
        employeeName: empName,
        purpose: purpose.trim() || `Scheduled site inspection at ${selectedEntityInfo.name}`,
        discussionNotes: discussionNotes.trim(),
        requirementDetails: requirementDetails.trim(),
        outcome: 'follow_up_required' as const,
        status: 'scheduled',
        nextAction: `Scheduled Site Visit on ${visitDate} at ${visitTime || '11:00 AM'}`,
      };

      if (paramEditId) {
        updateSiteVisit(paramEditId, scheduledPayload);
      } else {
        addSiteVisit(scheduledPayload);
      }

      router.push('/crm/visits');
    } catch (err: any) {
      setFormError(err.message || 'Failed to save scheduled site visit.');
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!selectedRecordKey || !selectedEntityInfo) {
      setFormError('Please select a Customer or Lead.');
      setCurrentStep(1);
      return;
    }

    if (!isMeaningfulText(purpose)) {
      setFormError('Please enter a meaningful visit purpose (at least 3 readable letters).');
      return;
    }
    if (discussionNotes.trim() && !isMeaningfulText(discussionNotes)) {
      setFormError('Discussion notes must contain readable text.');
      return;
    }

    if (hasScheduleNext && !nextFollowUpDate) {
      setFormError('Please select the next follow-up date or cancel.');
      return;
    }

    setIsSubmitting(true);

    try {
      const emp = allStaff.find((s) => s.id === employeeId) || allStaff[0];
      const empName = emp ? (emp.name || `${emp.firstName || ''} ${emp.lastName || ''}`.trim()) : 'Sales Engineer';

      const entityType = selectedEntityInfo.type;
      const targetName = `${selectedEntityInfo.name}${selectedEntityInfo.contactPerson ? ` (${selectedEntityInfo.contactPerson})` : ''}`;
      const enquiryId = entityType === 'enquiry' ? selectedEntityInfo.id : undefined;

      const visitPayload = {
        leadId: entityType === 'lead' ? selectedEntityInfo.id : undefined,
        customerId: selectedEntityInfo.id,
        customerName: selectedEntityInfo.name,
        enquiryId,
        contactPerson: selectedEntityInfo.contactPerson || 'N/A',
        contactMobile: selectedEntityInfo.mobile || '',
        visitDate,
        location: location.trim() || 'Client Site',
        employeeId: emp?.id || '',
        employeeName: empName,
        purpose: purpose.trim(),
        discussionNotes: discussionNotes.trim(),
        requirementDetails: requirementDetails.trim(),
        outcome,
        status: 'completed',
        nextAction: hasScheduleNext && nextFollowUpDate ? `Next Follow-up on ${nextFollowUpDate}` : '',
        nextFollowUpDate: hasScheduleNext && nextFollowUpDate ? nextFollowUpDate : undefined,
      };

      if (paramEditId) {
        updateSiteVisit(paramEditId, visitPayload);
      } else {
        addSiteVisit(visitPayload);
      }

      // If Next Follow-up is scheduled from site visit, automatically create follow-up entry
      // Only a newly chosen date adds a follow-up (re-saving an old report must not repeat it)
      const previousDate = paramEditId ? siteVisits.find((v) => v.id === paramEditId)?.nextFollowUpDate : undefined;
      if (hasScheduleNext && nextFollowUpDate && nextFollowUpDate !== previousDate) {
        let nextTimeDisplay = '11:00 AM';
        if (nextFollowUpTime && nextFollowUpTime.includes(':')) {
          const [nh, nm] = nextFollowUpTime.split(':');
          const nhour = parseInt(nh, 10);
          const nampm = nhour >= 12 ? 'PM' : 'AM';
          const nhour12 = nhour % 12 || 12;
          nextTimeDisplay = `${nhour12}:${nm} ${nampm}`;
        }

        // Add to Follow-ups system so it shows in Upcoming list
        addFollowUp({
          leadOrCustomerId: selectedEntityInfo.id,
          leadOrCustomerName: targetName,
          entityType,
          enquiryId,
          type: 'call',
          assignedToId: emp?.id || 'EMP-001',
          assignedToName: empName,
          date: nextFollowUpDate,
          time: nextTimeDisplay,
          priority: 'high',
          purpose: `Site Visit Follow-up: ${purpose.trim()}`,
          notes: `Post-visit follow-up after site inspection at ${location.trim()}. Findings: ${discussionNotes.trim()}`,
          interestStatus: outcome === 'positive' || outcome === 'order_expected' ? 'interested' : 'in_discussion',
          productItem: selectedEntityInfo.product,
          status: 'pending',
        });

        // Also update lead's next follow-up date
        if (entityType === 'lead') {
          try {
            updateLead(selectedEntityInfo.id, { nextFollowUpDate });
          } catch (_) {}
        }
      }

      router.push('/crm/visits');
    } catch (err: any) {
      setFormError(err.message || 'Failed to save site visit report.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12 animate-in fade-in">

      {/* Main Container */}
      <div className="erp-form-card bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
        {/* Header with Title and Stepper */}
        <div className="border-b border-[color:var(--crm-border-default)] pb-6 space-y-4">
          <div className="flex items-start justify-between flex-wrap gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-crm-brand-50 border border-crm-brand-100 flex items-center justify-center text-crm-brand-700 shrink-0 mt-0.5">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-[color:var(--crm-text-primary)] tracking-tight">
                  {paramEditId ? 'Complete Site Visit Report' : 'Schedule & Log Site Visit'}
                </h1>
                <p className="text-xs text-[color:var(--crm-text-secondary)] mt-1 leading-relaxed">
                  2-Slide Form: Save in Slide 1 to schedule the visit before leaving. Then fill Slide 2 after visiting the client site.
                </p>
              </div>
            </div>

            {/* Stepper Pill Indicators */}
            <div className="flex items-center gap-2 bg-[color:var(--crm-bg-app)] p-1.5 rounded-xl border border-[color:var(--crm-border-default)]">
              <button
                type="button"
                onClick={() => setCurrentStep(1)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                  currentStep === 1
                    ? 'bg-crm-brand-700 text-white shadow-2xs'
                    : 'text-[color:var(--crm-text-secondary)] hover:text-[color:var(--crm-text-primary)]'
                }`}
              >
                <span className="w-4 h-4 rounded-full bg-white/20 text-center text-[10px] flex items-center justify-center">
                  1
                </span>
                <span>Slide 1: Schedule & Site</span>
              </button>

              <button
                type="button"
                onClick={handleProceedToStep2}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                  currentStep === 2
                    ? 'bg-crm-brand-700 text-white shadow-2xs'
                    : 'text-[color:var(--crm-text-secondary)] hover:text-[color:var(--crm-text-primary)]'
                }`}
              >
                <span className="w-4 h-4 rounded-full bg-white/20 text-center text-[10px] flex items-center justify-center">
                  2
                </span>
                <span>Slide 2: Visit Report & Follow-up</span>
              </button>
            </div>
          </div>
        </div>

        {/* Error Banner */}
        {formError && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* ========================================================
              SLIDE 1: VISIT SCHEDULE & SITE LOCATION
             ======================================================== */}
          {currentStep === 1 && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* Select Customer / Lead */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-crm-brand-100 text-crm-brand-800 font-bold text-[11px] flex items-center justify-center">
                    1
                  </span>
                  <h2 className="text-sm font-bold text-[color:var(--crm-text-primary)] tracking-wide">
                    Select Customer / Lead / Factory Site
                  </h2>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[color:var(--crm-text-primary)] mb-1.5 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-crm-brand-700" />
                    <span>Select Customer / Lead <span className="text-rose-500">*</span></span>
                  </label>
                  <select
                    required
                    value={selectedRecordKey}
                    onChange={(e) => handleRecordSelect(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl text-xs font-semibold text-[color:var(--crm-text-primary)] focus:outline-none focus:border-crm-brand-700 transition"
                  >
                    <option value="">-- Select Customer / Lead / Plant Site --</option>
                    {leads.length > 0 && (
                      <optgroup label="Prospective Leads">
                        {leads.map((l) => (
                          <option key={`lead-${l.id}`} value={`lead:${l.id}`}>
                            {l.leadNo ? `${l.leadNo} - ` : ''}{l.companyName} ({l.contactPerson || 'Lead'})
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {enquiries.length > 0 && (
                      <optgroup label="Technical Inquiries (RFQ)">
                        {enquiries.map((en) => (
                          <option key={`enq-${en.id}`} value={`enquiry:${en.id}`}>
                            {en.enquiryNo || en.id} - {en.customerName} ({en.machineProduct})
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {customers.length > 0 && (
                      <optgroup label="Registered Customers">
                        {customers.map((c) => (
                          <option key={`cust-${c.id}`} value={`customer:${c.id}`}>
                            {c.companyName} ({c.customerCode || 'CUST'}) - {c.contactPerson || 'Customer'}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>

                  {/* Summary Card for Selected Lead */}
                  {selectedEntityInfo && (
                    <div className="mt-3 p-3.5 bg-crm-brand-50 border border-crm-brand-100 rounded-xl flex items-center justify-between flex-wrap gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-crm-brand-700 shrink-0" />
                        <div>
                          <strong className="text-crm-brand-800 font-bold">{selectedEntityInfo.name}</strong>
                          {selectedEntityInfo.contactPerson && (
                            <span className="text-crm-brand-800 ml-1.5 font-medium">
                              • Contact: {selectedEntityInfo.contactPerson}
                            </span>
                          )}
                          {selectedEntityInfo.mobile && (
                            <span className="text-slate-600 ml-1.5 font-mono">
                              ({selectedEntityInfo.mobile})
                            </span>
                          )}
                        </div>
                      </div>
                      {selectedEntityInfo.product && (
                        <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white text-crm-brand-800 border border-crm-brand-100 shadow-2xs">
                          Item: {selectedEntityInfo.product}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Date, Time & Site Location */}
              <div className="space-y-3 pt-3 border-t border-[color:var(--crm-border-default)]">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-crm-brand-100 text-crm-brand-800 font-bold text-[11px] flex items-center justify-center">
                    2
                  </span>
                  <h2 className="text-sm font-bold text-[color:var(--crm-text-primary)] tracking-wide">
                    Planned Visit Schedule & Factory Address
                  </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[color:var(--crm-text-primary)] mb-1.5 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-crm-brand-700" />
                      <span>Planned Visit Date <span className="text-rose-500">*</span></span>
                    </label>
                    <DateInput
                      required
                      value={visitDate}
                      onChange={(e) => setVisitDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl text-xs font-mono text-[color:var(--crm-text-primary)] focus:outline-none focus:border-crm-brand-700"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[color:var(--crm-text-primary)] mb-1.5 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-crm-brand-700" />
                      <span>Visit Time (Clock)</span>
                    </label>
                    <input
                      type="time"
                      value={visitTime}
                      onChange={(e) => setVisitTime(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl text-xs font-mono text-[color:var(--crm-text-primary)] focus:outline-none focus:border-crm-brand-700 cursor-pointer"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-[color:var(--crm-text-primary)] mb-1.5 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-crm-brand-700" />
                      <span>Site / Factory Location & Address <span className="text-rose-500">*</span></span>
                    </label>
                    <input
                      type="text"
                      required
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="e.g. Plot No. 18, GIDC Estate, Vatva, Ahmedabad, Gujarat"
                      className="w-full px-3.5 py-2.5 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl text-xs font-medium text-[color:var(--crm-text-primary)] focus:outline-none focus:border-crm-brand-700"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[color:var(--crm-text-primary)] mb-1.5 flex items-center gap-1">
                      <Briefcase className="w-3.5 h-3.5 text-crm-brand-700" />
                      <span>Delegated Sales / Site Engineer</span>
                    </label>
                    <select
                      value={employeeId}
                      onChange={(e) => setEmployeeId(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl text-xs font-semibold text-[color:var(--crm-text-primary)] focus:outline-none focus:border-crm-brand-700"
                    >
                      {allStaff.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name || `${s.firstName || ''} ${s.lastName || ''}`.trim()} ({s.department || s.departmentName || 'Field Team'})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Step 1 Actions */}
              <div className="flex items-center justify-between pt-6 border-t border-[color:var(--crm-border-default)] flex-wrap gap-3">
                <Link
                  href="/crm/visits"
                  className="px-5 py-2.5 border border-[color:var(--crm-border-default)] text-[color:var(--crm-text-secondary)] hover:bg-[color:var(--crm-bg-app)] rounded-xl font-bold transition text-xs"
                >
                  Cancel
                </Link>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleSaveScheduledVisit}
                    className="px-5 py-2.5 bg-crm-brand-700 hover:bg-crm-brand-800 text-white rounded-xl font-bold transition text-xs shadow-xs active:scale-95 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-4 h-4" />
                    <span>{isSubmitting ? 'Saving...' : 'Save Scheduled Visit'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleProceedToStep2}
                    className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-[color:var(--crm-text-primary)] border border-[color:var(--crm-border-default)] rounded-xl font-bold transition text-xs flex items-center gap-2 cursor-pointer"
                  >
                    <span>Proceed to Slide 2 (Report)</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================
              SLIDE 2: VISIT REPORT, REQUIREMENTS & NEXT FOLLOW-UP
             ======================================================== */}
          {currentStep === 2 && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* Step 1 Summary Banner */}
              <div className="p-3 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl flex items-center justify-between flex-wrap gap-2 text-xs">
                <div>
                  <span className="text-[color:var(--crm-text-secondary)]">Site / Customer: </span>
                  <strong className="text-[color:var(--crm-text-primary)]">{selectedEntityInfo?.name}</strong>
                  <span className="text-crm-brand-700 ml-1.5 font-bold">• {location}</span>
                </div>
                <div className="flex items-center gap-2 font-mono text-xs">
                  <span className="text-slate-600 font-bold">{visitDate}</span>
                  <span className="text-crm-brand-700 font-bold">{visitTime}</span>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(1)}
                    className="text-[11px] text-crm-brand-700 underline font-sans ml-1"
                  >
                    Edit
                  </button>
                </div>
              </div>

              {/* Purpose, Observations & Technical Requirements */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-crm-brand-100 text-crm-brand-800 font-bold text-[11px] flex items-center justify-center">
                    3
                  </span>
                  <h2 className="text-sm font-bold text-[color:var(--crm-text-primary)] tracking-wide">
                    Visit Purpose & Technical Observations
                  </h2>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-[color:var(--crm-text-primary)] mb-1.5">
                      Visit Purpose <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={purpose}
                      onChange={(e) => setPurpose(e.target.value)}
                      placeholder="e.g. Technical site survey, tank foundation measurements, piping line check"
                      className="w-full px-3.5 py-2.5 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl text-xs font-semibold text-[color:var(--crm-text-primary)] focus:outline-none focus:border-crm-brand-700"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[color:var(--crm-text-primary)] mb-1.5">
                      Discussion Summary & Field Observations
                    </label>
                    <textarea
                      rows={3}
                      value={discussionNotes}
                      onChange={(e) => setDiscussionNotes(e.target.value)}
                      placeholder="Discussed with plant head. Space available for equipment. Utility lines verified..."
                      className="w-full px-3.5 py-2.5 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl text-xs text-[color:var(--crm-text-primary)] focus:outline-none focus:border-crm-brand-700 leading-relaxed"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[color:var(--crm-text-primary)] mb-1.5 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-crm-brand-700" />
                      <span>Site Technical Requirements</span>
                    </label>
                    <textarea
                      rows={2}
                      value={requirementDetails}
                      onChange={(e) => setRequirementDetails(e.target.value)}
                      placeholder="Dimensions: 2200mm diameter x 3500mm height, SS316L material, 16 bar test pressure required, flameproof motor..."
                      className="w-full px-3.5 py-2.5 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl text-xs text-[color:var(--crm-text-primary)] focus:outline-none focus:border-crm-brand-700 leading-relaxed"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[color:var(--crm-text-primary)] mb-1.5">
                      Business Outcome / Status <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={outcome}
                      onChange={(e) => setOutcome(e.target.value as SiteVisit['outcome'])}
                      className="w-full px-3.5 py-2.5 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl text-xs font-semibold text-[color:var(--crm-text-primary)] focus:outline-none focus:border-crm-brand-700"
                    >
                      <option value="positive">Positive Progress</option>
                      <option value="order_expected">Order Expected</option>
                      <option value="quotation_required">Quotation Required</option>
                      <option value="follow_up_required">Follow-up Required</option>
                      <option value="not_interested">Not Interested</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Next Follow-up Schedule (Auto-syncs into Follow-ups list!) */}
              <div className="space-y-3 pt-3 border-t border-[color:var(--crm-border-default)]">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-crm-brand-100 text-crm-brand-800 font-bold text-[11px] flex items-center justify-center">
                      4
                    </span>
                    <h2 className="text-sm font-bold text-[color:var(--crm-text-primary)] tracking-wide">
                      Next Follow-up Due Date & Time
                    </h2>
                  </div>

                  {!hasScheduleNext && (
                    <button
                      type="button"
                      onClick={() => {
                        setHasScheduleNext(true);
                        setNextFollowUpDate('');
                        setNextFollowUpTime('');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-crm-brand-50 hover:bg-crm-brand-100 text-crm-brand-800 border border-crm-brand-100 rounded-xl text-xs font-bold transition shadow-2xs cursor-pointer active:scale-95"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Next Follow-up</span>
                    </button>
                  )}
                </div>

                {!hasScheduleNext ? (
                  <div className="p-3 bg-[color:var(--crm-bg-app)] border border-dashed border-[color:var(--crm-border-default)] rounded-xl text-xs text-[color:var(--crm-text-secondary)] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CalendarPlus className="w-4 h-4 text-crm-brand-700 shrink-0" />
                      <span>Next follow-up is not scheduled. Click above to schedule an upcoming discussion date & time.</span>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-crm-brand-50 rounded-2xl border border-crm-brand-100 space-y-3 animate-in fade-in">
                    <div className="flex items-center justify-between border-b border-crm-brand-100 pb-2">
                      <span className="text-xs font-bold text-crm-brand-800 flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-crm-brand-700" />
                        Next Follow-up Schedule
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setHasScheduleNext(false);
                          setNextFollowUpDate('');
                          setNextFollowUpTime('');
                        }}
                        className="text-[11px] font-bold text-rose-600 hover:text-rose-800 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 cursor-pointer flex items-center gap-1"
                      >
                        <X className="w-3 h-3" />
                        <span>Cancel</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-bold text-[color:var(--crm-text-primary)]">
                            Next Date <span className="text-rose-500">*</span>
                          </label>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                const d = new Date();
                                d.setDate(d.getDate() + 2);
                                setNextFollowUpDate(d.toISOString().split('T')[0]);
                              }}
                              className="px-2 py-0.5 text-[10px] font-bold bg-white text-crm-brand-800 border border-crm-brand-100 rounded cursor-pointer"
                            >
                              +2D
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const d = new Date();
                                d.setDate(d.getDate() + 7);
                                setNextFollowUpDate(d.toISOString().split('T')[0]);
                              }}
                              className="px-2 py-0.5 text-[10px] font-bold bg-white text-crm-brand-800 border border-crm-brand-100 rounded cursor-pointer"
                            >
                              +7D
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const d = new Date();
                                d.setDate(d.getDate() + 15);
                                setNextFollowUpDate(d.toISOString().split('T')[0]);
                              }}
                              className="px-2 py-0.5 text-[10px] font-bold bg-white text-crm-brand-800 border border-crm-brand-100 rounded cursor-pointer"
                            >
                              +15D
                            </button>
                          </div>
                        </div>
                        <DateInput
                          required={hasScheduleNext}
                          value={nextFollowUpDate}
                          onChange={(e) => setNextFollowUpDate(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-crm-brand-100 rounded-xl text-xs font-mono text-[color:var(--crm-text-primary)]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[color:var(--crm-text-primary)] mb-1">
                          Next Time (Clock)
                        </label>
                        <input
                          type="time"
                          value={nextFollowUpTime}
                          onChange={(e) => setNextFollowUpTime(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-crm-brand-100 rounded-xl text-xs font-mono text-[color:var(--crm-text-primary)] cursor-pointer"
                        />
                      </div>
                    </div>

                    <p className="text-[11px] text-crm-brand-800 font-medium">
                      • Scheduling next follow-up automatically creates an entry in the Follow-ups Register and updates the lead.
                    </p>
                  </div>
                )}
              </div>

              {/* Form Navigation Actions */}
              <div className="flex items-center justify-between pt-6 border-t border-[color:var(--crm-border-default)]">
                <button
                  type="button"
                  onClick={() => setCurrentStep(1)}
                  className="px-5 py-2.5 border border-[color:var(--crm-border-default)] text-[color:var(--crm-text-secondary)] hover:bg-[color:var(--crm-bg-app)] rounded-xl font-bold transition text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>← Back to Slide 1</span>
                </button>

                <div className="flex items-center gap-2">
                  <Link
                    href="/crm/visits"
                    className="px-4 py-2.5 border border-[color:var(--crm-border-default)] text-[color:var(--crm-text-secondary)] hover:bg-[color:var(--crm-bg-app)] rounded-xl font-bold transition text-xs"
                  >
                    Cancel
                  </Link>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-6 py-2.5 bg-crm-brand-700 hover:bg-crm-brand-800 text-white rounded-xl font-bold transition text-xs shadow-xs active:scale-95 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-4 h-4" />
                    <span>{isSubmitting ? 'Saving...' : paramEditId ? 'Save & Complete Visit Report' : 'Save Full Visit Report'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

export default function NewVisitPage() {
  return (
    <Suspense fallback={<UmaLoader />}>
      <VisitFormContent />
    </Suspense>
  );
}
