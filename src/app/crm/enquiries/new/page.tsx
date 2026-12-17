'use client';

import { DateInput } from '@/components/ui/DateInput';
import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useERP } from '../../../../context/ERPContext';
import { Enquiry } from '../../../../types/crm';
import SearchableSelect, { SearchOption } from '../../../../components/common/SearchableSelect';
import {
  FileText,
  Building2,
  User,
  Phone,
  Mail,
  Calendar,
  Layers,
  ArrowLeft,
  Save,
  CheckCircle2,
  AlertCircle,
  Clock,
  Send,
  Sparkles,
  Plus,
  Trash2,
} from 'lucide-react';
import { NumInput } from '@/components/ui/NumInput';
import { UmaLoader } from '@/components/common/UmaLoader';

// The address travels in the enquiry's remarks as its own "Address: ..." line.
const ADDRESS_LINE = /^Address: (.*)$/m;
const readAddress = (remarks?: string) => remarks?.match(ADDRESS_LINE)?.[1] || '';
const writeAddress = (remarks: string | undefined, address: string) => {
  const rest = (remarks || '').replace(ADDRESS_LINE, '').trim();
  const line = address.replace(/\s*\n\s*/g, ', ').trim();
  return [line ? `Address: ${line}` : '', rest].filter(Boolean).join('\n');
};
const joinAddress = (...parts: (string | undefined)[]) => parts.map((p) => (p || '').trim()).filter(Boolean).join(', ');

/** One product asked for in the enquiry, with its own quantity and technical specification. */
type ProductRow = { key: string; name: string; quantity: number | ''; unit: string; specification: string };
let rowSeq = 0;
const newRow = (r: Partial<ProductRow> = {}): ProductRow => ({ key: `p${++rowSeq}`, name: '', quantity: 1, unit: 'Nos', specification: '', ...r });
const DUMMY_PRODUCT = ['', 'Industrial Process Equipment', 'Equipment', 'Process Equipment'];

/** The products in the old single fields, for the lists and the quotation: names, total pieces, specification text. */
const sumUp = (rows: ProductRow[]) => {
  const names = rows.map((r) => r.name.trim());
  const text = rows.length > 1
    ? rows.map((r, i) => `${i + 1}. ${r.name.trim()} × ${r.quantity} ${r.unit || 'Nos'}${r.specification.trim() ? `\n${r.specification.trim()}` : ''}`).join('\n\n')
    : (rows[0]?.specification || '').trim();
  return { machineProduct: names.join(', ').slice(0, 200), quantity: rows.reduce((t, r) => t + (Number(r.quantity) || 0), 0), text };
};

function EnquiryFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get('id');
  const leadIdParam = searchParams.get('leadId');

  const {
    enquiries,
    addEnquiry,
    updateEnquiry,
    addLead,
    leads,
    customers,
    quotations,
    currentUser,
    assignableStaff: availableEmployees,
  } = useERP();
  const employees = availableEmployees;

  const allStaff =
    availableEmployees && availableEmployees.length > 0
      ? availableEmployees
      : employees && employees.length > 0
      ? employees
      : [];

  const [selectedEntityVal, setSelectedEntityVal] = useState('');
  const [selectedLeadId, setSelectedLeadId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [contactMobile, setContactMobile] = useState('');
  const [address, setAddress] = useState('');
  const [rows, setRows] = useState<ProductRow[]>(() => [newRow()]);
  const setRow = (key: string, patch: Partial<ProductRow>) => setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const [expectedDelivery, setExpectedDelivery] = useState('');

  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [existingEnquiry, setExistingEnquiry] = useState<Enquiry | null>(null);

  // Load enquiry if editing with complete data healing from linked quotations/leads/customers
  useEffect(() => {
    if (editId) {
      const enq = enquiries.find((e) => e.id === editId || e.enquiryNo === editId);
      if (enq) {
        setExistingEnquiry(enq);

        // Cross-resolve from linked Quotation, Lead, or Customer if dummy or empty
        const q = (quotations || []).find(
          (item) => item.enquiryId === enq.id || item.enquiryId === enq.enquiryNo || (enq.quotationId && item.id === enq.quotationId)
        );
        const targetLeadId = enq.leadId || q?.leadId;
        const l = (leads || []).find((item) => item.id === targetLeadId || item.leadNo === targetLeadId);
        const c = (customers || []).find((item) => item.id === enq.customerId || item.customerCode === enq.customerId);

        let cName = enq.customerName;
        if (!cName || cName === 'Valued Customer') {
          cName = q?.customerName || l?.companyName || c?.companyName || '';
        }
        setCustomerName(cName);

        let cPerson = enq.contactPerson;
        if (!cPerson || cPerson === 'N/A' || cPerson === 'Contact Person' || cPerson === 'Contact') {
          cPerson = q?.contactPerson || l?.contactPerson || c?.contactPerson || '';
        }
        setContactPerson(cPerson);

        let cMobile = enq.contactMobile;
        if (!cMobile || cMobile === '9999999999') {
          cMobile = q?.contactMobile || l?.mobile || c?.mobile || '';
        }
        setContactMobile(cMobile);
        setAddress(readAddress((enq as any).remarks) || (l as any)?.address || (c as any)?.billingAddress || '');

        let cEmail = enq.customerEmail;
        if (!cEmail) {
          cEmail = q?.contactEmail || l?.email || c?.email || '';
        }
        setCustomerEmail(cEmail);

        const saved = Array.isArray(enq.products) ? enq.products.filter((p) => p && p.name) : [];
        if (saved.length) {
          // an enquiry made with several products: one row each
          setRows(saved.map((p) => newRow({ name: p.name, quantity: Number(p.quantity) || 1, unit: p.unit || 'Nos', specification: p.specification || '' })));
        } else {
          // an older enquiry: its single product
          let mProd = enq.machineProduct;
          if (!mProd || mProd === 'Process Equipment') {
            mProd = (q as any)?.machineProduct || q?.latestSummary?.machineProduct || l?.productName || '';
          }
          let req = enq.requirement || '';
          let spec = enq.specification || '';
          if ((req === 'Customer Requirement' || !req) && spec && spec !== 'Customer Requirement') {
            req = spec;
          } else if ((!spec || spec === 'Customer Requirement') && req && req !== 'Customer Requirement') {
            spec = req;
          }
          setRows([newRow({ name: mProd, quantity: enq.quantity || 1, unit: enq.unitOfMeasure || 'Nos', specification: req || spec || '' })]);
        }

        // Expected delivery date formatted YYYY-MM-DD
        if (enq.expectedDelivery) {
          const dStr = String(enq.expectedDelivery).slice(0, 10);
          setExpectedDelivery(dStr);
        } else {
          setExpectedDelivery('');
        }


        if (targetLeadId) {
          setSelectedLeadId(targetLeadId);
          setSelectedEntityVal(`lead:${targetLeadId}`);
        } else if (enq.customerId) {
          setSelectedEntityVal(`cust:${enq.customerId}`);
        }
      }
    }
  }, [editId, enquiries, quotations, leads, customers]);

  // Filter leads: show all relevant leads
  const availableLeads = useMemo(() => {
    return leads || [];
  }, [leads]);

  const entityOptions: SearchOption[] = useMemo(() => [
    ...availableLeads.map((l) => ({
      value: `lead:${l.id}`,
      group: 'Sales Leads',
      label: `${l.leadNo ? `${l.leadNo} - ` : ''}${l.companyName} (${l.contactPerson || 'Contact'})`,
      keywords: `${l.mobile || ''} ${l.email || ''}`,
    })),
    ...(customers || []).map((c) => ({
      value: `cust:${c.id}`,
      group: 'Registered Customers',
      label: `${c.customerCode ? `${c.customerCode} - ` : ''}${c.companyName} (${c.contactPerson || 'Account'})`,
      keywords: `${c.mobile || ''} ${c.email || ''}`,
    })),
  ], [availableLeads, customers]);

  // Pre-select lead if passed in URL query param: once, so a later refresh of the leads does not wipe what was typed
  const leadPrefilled = useRef(false);
  useEffect(() => {
    if (!editId && leadIdParam && !leadPrefilled.current && leads.some((l) => l.id === leadIdParam || l.leadNo === leadIdParam)) {
      leadPrefilled.current = true;
      handleEntitySelect(`lead:${leadIdParam}`);
    }
  }, [editId, leadIdParam, leads]); // eslint-disable-line react-hooks/exhaustive-deps

  // Handle lead or customer selection
  const handleEntitySelect = (val: string) => {
    setSelectedEntityVal(val);
    if (!val) {
      return;
    }

    if (val.startsWith('lead:')) {
      const id = val.replace('lead:', '');
      const lead = leads.find((l) => l.id === id || l.leadNo === id);
      if (lead) {
        setSelectedLeadId(lead.id);
        setSelectedEntityVal(`lead:${lead.id}`);
        const la = lead as any;
        setAddress(joinAddress(la.address, la.city, la.state));
        if (lead.companyName && lead.companyName !== 'Valued Customer') {
          setCustomerName(lead.companyName);
        }
        if (lead.email) {
          setCustomerEmail(lead.email);
        }
        if (lead.contactPerson && lead.contactPerson !== 'Contact Person' && lead.contactPerson !== 'Contact') {
          setContactPerson(lead.contactPerson);
        }
        if (lead.mobile && lead.mobile !== '9999999999') {
          setContactMobile(lead.mobile);
        }

        // the lead's product fills the first product row (more can be added below)
        const rawProd = (lead.productName || lead.machineType || '').trim();
        setRows((list) => {
          const [first, ...rest] = list;
          return [{
            ...first,
            name: DUMMY_PRODUCT.includes(rawProd) ? first.name : rawProd,
            quantity: lead.quantity && Number(lead.quantity) > 0 ? Number(lead.quantity) : first.quantity,
            specification: lead.requirementDescription || first.specification,
          }, ...rest];
        });
      } else {
        setSelectedLeadId(id);
      }
    } else if (val.startsWith('cust:')) {
      const id = val.replace('cust:', '');
      setSelectedLeadId('');
      const cust = customers.find((c) => c.id === id || c.customerCode === id);
      if (cust) {
        setAddress(cust.billingAddress || joinAddress(cust.city, cust.state));
        if (cust.companyName) setCustomerName(cust.companyName);
        if (cust.email) setCustomerEmail(cust.email);
        if (cust.contactPerson && cust.contactPerson !== 'Contact Person' && cust.contactPerson !== 'Contact') {
          setContactPerson(cust.contactPerson);
        }
        if (cust.mobile && cust.mobile !== '9999999999') {
          setContactMobile(cust.mobile);
        }
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!customerName.trim()) {
      setFormError('Customer / Account Name is required.');
      return;
    }
    // rows left completely empty are dropped; every other row needs its name, quantity and specification
    const filled = rows.filter((r) => r.name.trim() || r.specification.trim());
    if (!filled.length) {
      setFormError('Add at least one product with its name.');
      return;
    }
    for (const [i, r] of filled.entries()) {
      const label = r.name.trim() || `Product ${i + 1}`;
      if (!r.name.trim()) { setFormError(`${label}: enter the equipment / product name.`); return; }
      if (!(Number(r.quantity) >= 1)) { setFormError(`${label}: the quantity must be at least 1.`); return; }
      if (!r.specification.trim()) { setFormError(`${label}: enter its technical specifications.`); return; }
    }
    const products = filled.map((r) => ({ name: r.name.trim(), quantity: Number(r.quantity), unit: (r.unit || 'Nos').trim(), specification: r.specification.trim() }));
    const sum = sumUp(filled);
    const machineProduct = sum.machineProduct;
    const numQty = sum.quantity;
    const requirementText = sum.text;

    setIsSubmitting(true);

    try {
      // No engineer / status field on this form: a new enquiry belongs to the person who creates it
      // and starts as "new"; editing an existing enquiry never changes its engineer or status.
      const creatorId = currentUser?.id || '';
      const creatorName = currentUser
        ? (currentUser.name || `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || currentUser.username || '')
        : '';

      if (existingEnquiry) {
        updateEnquiry(existingEnquiry.id, {
          leadId: selectedLeadId || existingEnquiry.leadId || undefined,
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          contactPerson: contactPerson.trim(),
          contactMobile: contactMobile.trim(),
          machineProduct,
          quantity: numQty,
          requirement: requirementText || `Enquiry for ${machineProduct}`,
          specification: requirementText,
          products,
          expectedDelivery,
          remarks: writeAddress((existingEnquiry as any).remarks, address),
        });
      } else {
        // A brand-new enquiry that did not start from an existing lead also becomes a new Lead,
        // so it shows in the Leads list too (and the enquiry is linked to it).
        let linkedLeadId = selectedLeadId || '';
        if (!linkedLeadId) {
          const lead = await addLead({
            companyName: customerName.trim(),
            industry: '',
            address: address.trim(),
            city: '',
            state: '',
            country: 'India',
            pincode: '',
            contactPerson: contactPerson.trim(),
            designation: '',
            mobile: contactMobile.trim(),
            email: customerEmail.trim(),
            productName: machineProduct,
            machineType: products[0].name.slice(0, 100),
            quantity: numQty,
            requirementDescription: requirementText || `Enquiry for ${machineProduct}`,
            expectedDelivery,
            budget: 0,
            priority: 'medium',
            source: 'other',
            assignedSalesPersonId: creatorId,
            assignedSalesPersonName: creatorName,
            status: 'new',
            remarks: 'Created from a new technical enquiry',
          } as any);
          linkedLeadId = lead?.id || '';
        }
        addEnquiry({
          leadId: linkedLeadId || undefined,
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          contactPerson: contactPerson.trim(),
          contactMobile: contactMobile.trim(),
          machineProduct,
          quantity: numQty,
          requirement: requirementText || `Enquiry for ${machineProduct}`,
          specification: requirementText,
          products,
          expectedDelivery,
          assignedPersonId: creatorId,
          assignedPersonName: creatorName,
          status: 'new',
          remarks: writeAddress('', address),
        });
      }

      router.push('/crm/enquiries');
    } catch (err: any) {
      setFormError(err.message || 'Failed to save technical enquiry.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12 animate-in fade-in">

      {/* Main Form Container */}
      <div className="erp-form-card bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-6 sm:p-8 shadow-xs space-y-8">
        {/* Header */}
        <div className="flex items-start gap-3 border-b border-[color:var(--crm-border-default)] pb-6">
          <div className="w-10 h-10 rounded-xl bg-[color:var(--crm-brand-50)] border border-[color:var(--crm-border-default)] flex items-center justify-center text-[#47536E] shrink-0 mt-0.5">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[color:var(--crm-text-primary)] tracking-tight">
              {existingEnquiry ? `Edit Technical Enquiry (${existingEnquiry.enquiryNo || existingEnquiry.id})` : 'Register New Technical Enquiry'}
            </h1>
            <p className="text-xs text-[color:var(--crm-text-secondary)] mt-1 leading-relaxed">
              Capture comprehensive customer RFQ requirements, technical specifications, and delivery target.
            </p>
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
          {/* Section 1: Customer & Contact Information */}
          <div className="p-4 bg-slate-50/70 border border-slate-200 rounded-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-2.5">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-purple-700" />
                <span>Customer & Contact Information</span>
              </span>
              <span className="text-[10px] text-slate-400">All fields fully editable</span>
            </div>

            {/* Quick Auto-fill from Leads or Registered Customers */}
            <div>
              <SearchableSelect
                placeholder="Select Lead"
                value={selectedEntityVal}
                onChange={handleEntitySelect}
                options={entityOptions}
              />
            </div>

            {/* Explicit Editable Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Customer / Company Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Nirghos Chemicals Pvt Ltd"
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Contact Person
                </label>
                <input
                  type="text"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  placeholder="e.g. Ramesh Shah"
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Mobile / Phone Number
                </label>
                <input
                  type="text"
                  value={contactMobile}
                  onChange={(e) => setContactMobile(e.target.value)}
                  placeholder="e.g. +91 98765 43210"
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-mono text-slate-800 focus:outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="e.g. ramesh@nirghos.com"
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-mono text-slate-800 focus:outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="enquiry-address" className="block text-[11px] font-bold text-slate-700 mb-1">
                  Address
                </label>
                <textarea
                  id="enquiry-address"
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. Plot 12, GIDC Estate, Vatva, Ahmedabad, Gujarat"
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Product & Scope Details */}
          <div className="p-4 bg-purple-50/40 border border-purple-200/70 rounded-xl space-y-4">
            <div className="border-b border-purple-200/60 pb-2.5">
              <span className="text-xs font-bold text-purple-900 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-purple-700" />
                <span>Equipment & Technical Scope</span>
              </span>
            </div>

            <p className="text-[11px] text-purple-900/80">
              One row for each product the customer asks for. Press <b>Add another product</b> for more.
            </p>
            {rows.map((r, idx) => (
              <div key={r.key} className="p-3.5 bg-white border border-purple-200 rounded-xl space-y-3" data-product-row>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black text-purple-900 uppercase tracking-wide">Product {idx + 1}{r.name.trim() ? ` — ${r.name.trim()}` : ''}</span>
                  {rows.length > 1 && (
                    <button type="button" onClick={() => setRows((list) => list.filter((x) => x.key !== r.key))}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-rose-700 hover:bg-rose-50 cursor-pointer"
                      aria-label={`Remove product ${idx + 1}`}>
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
                  <div className="md:col-span-4">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Equipment / Product Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={r.name}
                      onChange={(e) => setRow(r.key, { name: e.target.value })}
                      placeholder="e.g. Belt Conveyor System / Storage Tank"
                      aria-label={`Product ${idx + 1} name`}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-purple-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Quantity <span className="text-rose-500">*</span>
                    </label>
                    <NumInput
                      type="number"
                      min={1}
                      value={r.quantity}
                      onChange={(e) => {
                        const n = parseInt(e.target.value, 10);
                        setRow(r.key, { quantity: e.target.value === '' || isNaN(n) ? '' : n });
                      }}
                      placeholder="e.g. 1"
                      aria-label={`Product ${idx + 1} quantity`}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-purple-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Unit</label>
                    <input
                      type="text"
                      value={r.unit}
                      onChange={(e) => setRow(r.key, { unit: e.target.value })}
                      placeholder="Nos"
                      aria-label={`Product ${idx + 1} unit`}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-purple-600"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Technical Specifications & Scope Description <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={5}
                    value={r.specification}
                    onChange={(e) => setRow(r.key, { specification: e.target.value })}
                    placeholder="Enter comprehensive technical specifications, belt width, thickness, capacity, operating speed, material grade, design standards, testing criteria..."
                    aria-label={`Product ${idx + 1} technical specifications`}
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 font-mono focus:outline-none focus:border-purple-600 leading-relaxed"
                  />
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setRows((list) => [...list, newRow()])}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border-2 border-dashed border-purple-300 text-purple-800 text-xs font-bold hover:bg-purple-50 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add another product
            </button>

            {/* Target Delivery Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-purple-700" />
                  <span>Target Delivery Date</span>
                </label>
                <DateInput
                  value={expectedDelivery}
                  onChange={(e) => setExpectedDelivery(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-mono text-slate-900 focus:outline-none focus:border-purple-600"
                />
              </div>

            </div>
          </div>

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[color:var(--crm-border-default)]">
            <Link
              href="/crm/enquiries"
              className="px-5 py-2.5 border border-[color:var(--crm-border-default)] text-[color:var(--crm-text-secondary)] hover:bg-[color:var(--crm-bg-app)] rounded-xl font-bold transition text-xs"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 bg-crm-brand-700 hover:bg-crm-brand-800 text-white rounded-xl font-bold transition text-xs shadow-xs active:scale-95 flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{existingEnquiry ? 'Save Changes' : 'Create Technical Enquiry'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function NewEnquiryPage() {
  return (
    <Suspense fallback={<UmaLoader />}>
      <EnquiryFormContent />
    </Suspense>
  );
}
