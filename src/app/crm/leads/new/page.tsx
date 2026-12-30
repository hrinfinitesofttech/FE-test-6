'use client';

import React, { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useERP } from '../../../../context/ERPContext';
import { LeadStatus, LeadSource } from '../../../../types/crm';
import { AddContactButton, ExtraContactRows, cleanExtraContacts, validateExtraContacts } from '../../../../components/crm/ExtraContactNumbers';
import {
  Building2,
  User,
  Phone,
  Mail,
  MapPin,
  ArrowLeft,
  Save,
  Loader2,
  UserPlus,
  Wrench,
} from 'lucide-react';
import { UmaLoader } from '@/components/common/UmaLoader';

function NewLeadForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sourceParam = searchParams.get('source') || '';
  const expoIdParam = searchParams.get('expoId') || searchParams.get('exhibitionId') || '';
  const expoNameParam = searchParams.get('expoName') || searchParams.get('exhibitionName') || '';

  const { addLead, assignableStaff: availableEmployees } = useERP();
  const employees = availableEmployees;

  const allEmployees =
    availableEmployees && availableEmployees.length > 0
      ? availableEmployees
      : employees && employees.length > 0
      ? employees
      : [];

  const defaultSalesPerson = allEmployees[0];
  const defaultSalesPersonId = defaultSalesPerson?.id || 'EMP-001';
  const defaultSalesPersonName =
    defaultSalesPerson?.name ||
    (defaultSalesPerson as any)?.employeeName ||
    `${defaultSalesPerson?.firstName || ''} ${defaultSalesPerson?.lastName || ''}`.trim() ||
    'Pravin Patel';

  // Exactly matching the 5 fields of erp-test-1.vercel.app/crm/leads/new
  const [formData, setFormData] = useState({
    companyName: '',
    contactPerson: '',
    mobile: '',
    email: '',
    machineType: '',
    address: '',
  });

  const [extraContacts, setExtraContacts] = useState<string[]>([]);
  const extraContactsError = validateExtraContacts(extraContacts, formData.mobile);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Email regex
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

  const validateField = (name: string, value: string): string => {
    switch (name) {
      case 'companyName':
        if (!value || value.trim().length < 2) return 'Company Name is required (at least 2 characters).';
        return '';
      case 'contactPerson':
        if (!value || value.trim().length < 2) return 'Person Name (Contact Person) is required.';
        return '';
      case 'mobile': {
        if (!value || value.trim() === '') return '';
        const clean = value.replace(/\D/g, '');
        if (clean.length !== 10) return 'Mobile contact must be exactly 10 digits.';
        return '';
      }
      case 'email':
        if (!value || value.trim() === '') return '';
        if (!emailRegex.test(value.trim())) return 'Invalid email format (e.g. name@company.com).';
        return '';
      case 'address':
        if (!value || value.trim().length < 3) return 'Address is required.';
        return '';
      default:
        return '';
    }
  };

  const validateAll = () => {
    const errs: Record<string, string> = {};
    const cErr = validateField('companyName', formData.companyName);
    if (cErr) errs.companyName = cErr;
    const pErr = validateField('contactPerson', formData.contactPerson);
    if (pErr) errs.contactPerson = pErr;
    const mErr = validateField('mobile', formData.mobile);
    if (mErr) errs.mobile = mErr;
    const eErr = validateField('email', formData.email);
    if (eErr) errs.email = eErr;
    const aErr = validateField('address', formData.address);
    if (aErr) errs.address = aErr;

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleInputChange = (field: keyof typeof formData, rawVal: string) => {
    let sanitizedVal = rawVal;
    if (field === 'mobile') {
      sanitizedVal = rawVal.replace(/\D/g, '').slice(0, 10);
    }
    setFormData((prev) => ({ ...prev, [field]: sanitizedVal }));

    if (touched[field] || submitAttempted) {
      const err = validateField(field, sanitizedVal);
      setErrors((prev) => ({ ...prev, [field]: err }));
    }
  };

  const handleBlur = (field: keyof typeof formData) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const err = validateField(field, formData[field]);
    setErrors((prev) => ({ ...prev, [field]: err }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitAttempted(true);

    if (!validateAll() || extraContactsError) {
      return;
    }

    setIsSubmitting(true);

    try {
      const isFromExpo = Boolean(expoIdParam) || sourceParam === 'exhibition';
      const leadSource: LeadSource = isFromExpo ? 'exhibition' : ((sourceParam as LeadSource) || 'phone');

      await addLead({
        companyName: formData.companyName.trim(),
        contactPerson: formData.contactPerson.trim(),
        mobile: formData.mobile.trim(),
        email: formData.email.trim(),
        address: formData.address.trim(),
        city: '',
        state: '',
        country: '',
        pincode: '',
        whatsapp: formData.mobile.trim(),
        altMobile: '',
        additionalContacts: cleanExtraContacts(extraContacts, formData.mobile.trim()),
        industry: '',
        designation: '',
        machineType: formData.machineType.trim(),
        productName: formData.machineType.trim(),
        source: leadSource,
        exhibitionId: expoIdParam || undefined,
        exhibitionName: expoNameParam || undefined,
        priority: 'medium',
        assignedSalesPersonId: defaultSalesPersonId,
        assignedSalesPersonName: defaultSalesPersonName,
        status: 'new' as LeadStatus,
        quantity: 0,
        capacity: '',
        application: '',
        requirementDescription: '',
        expectedDelivery: '',
        budget: 0,
        nextFollowUpDate: '',
        remarks: '',
      });

      if (expoIdParam) {
        router.push(`/crm/exhibitions?view=${encodeURIComponent(expoIdParam)}`);
      } else {
        router.push(`/crm/leads?tab=leads&created=${encodeURIComponent(formData.companyName.trim())}`);
      }
    } catch (err: any) {
      console.error('Failed to create lead:', err);
      setIsSubmitting(false);
      setErrors((prev) => ({ ...prev, submit: err?.message || 'Failed to save lead in database. Please try again.' }));
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">

      {/* Main Form Container Matching erp-test-1.vercel.app */}
      <div className="erp-form-card bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-6 sm:p-8 shadow-xs space-y-8">
        {/* Header */}
        <div className="flex items-start gap-3 border-b border-[color:var(--crm-border-default)] pb-6">
          <div className="w-10 h-10 rounded-xl bg-[color:var(--crm-brand-50)] border border-[color:var(--crm-border-default)] flex items-center justify-center text-[#47536E] shrink-0 mt-0.5">
            <UserPlus className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[color:var(--crm-text-primary)] tracking-tight">
              New Customer Lead Registration
            </h1>
            <p className="text-xs text-[color:var(--crm-text-secondary)] mt-1 leading-relaxed">
              Capture prospective customer details (Company Name, Person Name, Mobile Number, Email, and Address).
            </p>
          </div>
        </div>

        {/* Exhibition Context Banner if registered from an Expo */}
        {(expoNameParam || expoIdParam) && (
          <div className="p-3.5 bg-indigo-50 border border-indigo-200 rounded-xl text-xs flex items-center justify-between text-indigo-950 font-medium">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 bg-indigo-600 text-white rounded font-mono font-bold text-[10px] uppercase">
                Exhibition Lead
              </span>
              <span>Registering Lead for Trade Show: <strong>{expoNameParam || expoIdParam}</strong></span>
            </div>
            {expoIdParam && (
              <span className="font-mono text-indigo-700 text-[11px] font-semibold">
                {expoIdParam}
              </span>
            )}
          </div>
        )}

        {/* Global Error Banner if any */}
        {errors.submit && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold">
            {errors.submit}
          </div>
        )}

        {/* Section 1: Customer Lead Information */}
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-[color:var(--crm-brand-50)] border border-[color:var(--crm-border-default)] text-[#47536E] font-bold text-[11px] flex items-center justify-center">
                1
              </span>
              <h2 className="text-sm font-bold text-[color:var(--crm-text-primary)] tracking-wide">
                Customer Lead Information
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Field 1: Company Name */}
              <div>
                <label className="block text-xs font-bold text-[color:var(--crm-text-primary)] mb-1.5">
                  Company Name <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[color:var(--crm-text-tertiary)]">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required
                    value={formData.companyName}
                    onChange={(e) => handleInputChange('companyName', e.target.value)}
                    onBlur={() => handleBlur('companyName')}
                    placeholder="e.g. Industrial Enterprises Ltd."
                    className={`w-full pl-9 pr-3.5 py-2.5 bg-[color:var(--crm-bg-app)] border rounded-xl text-xs font-medium text-[color:var(--crm-text-primary)] placeholder:text-[color:var(--crm-text-tertiary)] focus:outline-none focus:ring-2 focus:ring-crm-brand-700/20 transition ${
                      touched.companyName && errors.companyName
                        ? 'border-rose-400 bg-rose-50/20'
                        : 'border-[color:var(--crm-border-default)] focus:border-[color:var(--crm-brand-700)]'
                    }`}
                  />
                </div>
                {touched.companyName && errors.companyName && (
                  <p className="text-[11px] text-rose-600 mt-1 font-medium">{errors.companyName}</p>
                )}
              </div>

              {/* Field 2: Person Name (Contact Person) */}
              <div>
                <label className="block text-xs font-bold text-[color:var(--crm-text-primary)] mb-1.5">
                  Person Name (Contact Person) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[color:var(--crm-text-tertiary)]">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required
                    value={formData.contactPerson}
                    onChange={(e) => handleInputChange('contactPerson', e.target.value)}
                    onBlur={() => handleBlur('contactPerson')}
                    placeholder="e.g. Harish Trivedi"
                    className={`w-full pl-9 pr-3.5 py-2.5 bg-[color:var(--crm-bg-app)] border rounded-xl text-xs font-medium text-[color:var(--crm-text-primary)] placeholder:text-[color:var(--crm-text-tertiary)] focus:outline-none focus:ring-2 focus:ring-crm-brand-700/20 transition ${
                      touched.contactPerson && errors.contactPerson
                        ? 'border-rose-400 bg-rose-50/20'
                        : 'border-[color:var(--crm-border-default)] focus:border-[color:var(--crm-brand-700)]'
                    }`}
                  />
                </div>
                {touched.contactPerson && errors.contactPerson && (
                  <p className="text-[11px] text-rose-600 mt-1 font-medium">{errors.contactPerson}</p>
                )}
              </div>

              {/* Field 3: Number (Mobile Contact) */}
              <div>
                <label className="block text-xs font-bold text-[color:var(--crm-text-primary)] mb-1.5">
                  Number (Mobile Contact) <span className="text-[10px] font-normal text-[color:var(--crm-text-tertiary)]">(Optional)</span>
                </label>
                <div className="relative flex">
                  <span className="inline-flex items-center px-3 rounded-l-xl border border-r-0 border-[color:var(--crm-border-default)] bg-[#E5E9F1] text-[color:var(--crm-text-secondary)] font-mono font-bold text-xs">
                    +91
                  </span>
                  <input
                    type="text"
                    maxLength={10}
                    value={formData.mobile}
                    onChange={(e) => handleInputChange('mobile', e.target.value)}
                    onBlur={() => handleBlur('mobile')}
                    placeholder="9825012345 (optional)"
                    className={`w-full px-3.5 py-2.5 bg-[color:var(--crm-bg-app)] border rounded-r-xl text-xs font-mono font-bold text-[color:var(--crm-text-primary)] placeholder:text-[color:var(--crm-text-tertiary)] focus:outline-none focus:ring-2 focus:ring-crm-brand-700/20 transition ${
                      touched.mobile && errors.mobile
                        ? 'border-rose-400 bg-rose-50/20'
                        : 'border-[color:var(--crm-border-default)] focus:border-[color:var(--crm-brand-700)]'
                    }`}
                  />
                  <AddContactButton count={extraContacts.length} onAdd={() => setExtraContacts((l) => [...l, ''])} />
                </div>
                {touched.mobile && errors.mobile && (
                  <p className="text-[11px] text-rose-600 mt-1 font-medium">{errors.mobile}</p>
                )}
                <ExtraContactRows value={extraContacts} onChange={setExtraContacts} primary={formData.mobile} />
                {submitAttempted && extraContactsError && (
                  <p className="text-[11px] text-rose-600 mt-1 font-medium">{extraContactsError}</p>
                )}
              </div>

              {/* Field 4: Email Address */}
              <div>
                <label className="block text-xs font-bold text-[color:var(--crm-text-primary)] mb-1.5">
                  Email Address <span className="text-[10px] font-normal text-[color:var(--crm-text-tertiary)]">(Optional)</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[color:var(--crm-text-tertiary)]">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    onBlur={() => handleBlur('email')}
                    placeholder="name@company.com (optional)"
                    className={`w-full pl-9 pr-3.5 py-2.5 bg-[color:var(--crm-bg-app)] border rounded-xl text-xs font-medium text-[color:var(--crm-text-primary)] placeholder:text-[color:var(--crm-text-tertiary)] focus:outline-none focus:ring-2 focus:ring-crm-brand-700/20 transition ${
                      touched.email && errors.email
                        ? 'border-rose-400 bg-rose-50/20'
                        : 'border-[color:var(--crm-border-default)] focus:border-[color:var(--crm-brand-700)]'
                    }`}
                  />
                </div>
                {touched.email && errors.email && (
                  <p className="text-[11px] text-rose-600 mt-1 font-medium">{errors.email}</p>
                )}
              </div>
            </div>

            {/* Field 5: Machine Type / Product Requirement */}
            <div>
              <label className="block text-xs font-bold text-[color:var(--crm-text-primary)] mb-1.5">
                Machine Type / Equipment Requirement <span className="text-[10px] font-normal text-[color:var(--crm-text-tertiary)]">(Optional)</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[color:var(--crm-text-tertiary)]">
                  <Wrench className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  value={formData.machineType}
                  onChange={(e) => handleInputChange('machineType', e.target.value)}
                  placeholder="e.g. Chemical Process Equipment, SS Reactor 13 KL, Pressure Vessel"
                  className="w-full pl-9 pr-3.5 py-2.5 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl text-xs font-medium text-[color:var(--crm-text-primary)] placeholder:text-[color:var(--crm-text-tertiary)] focus:outline-none focus:ring-2 focus:ring-crm-brand-700/20 focus:border-[color:var(--crm-brand-700)] transition"
                />
              </div>
            </div>

            {/* Field 6: Address */}
            <div>
              <label className="block text-xs font-bold text-[color:var(--crm-text-primary)] mb-1.5">
                Address <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute top-3 left-3 flex items-center pointer-events-none text-[color:var(--crm-text-tertiary)]">
                  <MapPin className="w-4 h-4" />
                </div>
                <textarea
                  required
                  rows={3}
                  value={formData.address}
                  onChange={(e) => handleInputChange('address', e.target.value)}
                  onBlur={() => handleBlur('address')}
                  placeholder="e.g. Plot No. 42, GIDC Industrial Estate, Makarpura, Vadodara, Gujarat - 390010"
                  className={`w-full pl-9 pr-3.5 py-2.5 bg-[color:var(--crm-bg-app)] border rounded-xl text-xs font-medium text-[color:var(--crm-text-primary)] placeholder:text-[color:var(--crm-text-tertiary)] focus:outline-none focus:ring-2 focus:ring-crm-brand-700/20 transition ${
                    touched.address && errors.address
                      ? 'border-rose-400 bg-rose-50/20'
                      : 'border-[color:var(--crm-border-default)] focus:border-[color:var(--crm-brand-700)]'
                  }`}
                />
              </div>
              {touched.address && errors.address && (
                <p className="text-[11px] text-rose-600 mt-1 font-medium">{errors.address}</p>
              )}
            </div>
          </div>

          {/* Form Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[color:var(--crm-border-default)]">
            <Link
              href="/crm/leads"
              className="px-4 py-2.5 border border-[color:var(--crm-border-default)] hover:bg-[color:var(--crm-bg-app)] text-[color:var(--crm-text-primary)] rounded-xl font-bold text-xs transition"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 bg-crm-brand-700 hover:bg-crm-brand-800 text-white rounded-xl font-bold text-xs transition flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Registering Lead...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save & Register Lead</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function NewLeadPage() {
  return (
    <Suspense fallback={<UmaLoader />}>
      <NewLeadForm />
    </Suspense>
  );
}
