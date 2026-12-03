'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, FileCheck2, Mail, Phone, Plus, Trash2, User, AlertTriangle } from 'lucide-react';
import { useERP } from '../../../../../context/ERPContext';
import { toast } from '../../../../../context/ToastContext';
import { QuotationItem } from '../../../../../types/crm';
import { computeQuotationTotals, isRevisionEditable, itemAmount, validateQuotationItems } from '../../../../../lib/quotationMath';

interface FormLineItem extends QuotationItem {
  descriptionLines: string[];
}

const inputCls =
  'w-full px-3 py-2 bg-white border border-[color:var(--crm-border-default)] rounded-lg font-medium text-[color:var(--crm-text-primary)] focus:outline-none focus:border-crm-brand-700';
const labelCls = 'block text-[color:var(--crm-text-secondary)] font-semibold mb-1';

const toFormItem = (it: QuotationItem, idx: number): FormLineItem => {
  const raw: any = it;
  const lines: string[] =
    Array.isArray(raw.descriptionLines) && raw.descriptionLines.length > 0
      ? raw.descriptionLines.map((x: any) => String(x))
      : String(raw.description || '')
          .split(' • ')
          .map((s) => s.trim())
          .filter(Boolean);
  return { ...it, id: it.id || `item-${idx + 1}`, descriptionLines: lines.length > 0 ? lines : [''] };
};

function EditQuotationContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { quotations, customerPOs, updateQuotationFull } = useERP();

  const quotationId = String(params.id);
  const quotation = quotations.find((q) => q.id === quotationId);
  const revParam = searchParams.get('rev') || '';

  const [revNo, setRevNo] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMobile, setContactMobile] = useState('');
  const [date, setDate] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [items, setItems] = useState<FormLineItem[]>([]);
  const [technicalSpecs, setTechnicalSpecs] = useState('');
  const [scopeOfSupply, setScopeOfSupply] = useState('');
  const [exclusions, setExclusions] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [deliveryTime, setDeliveryTime] = useState('');
  const [warranty, setWarranty] = useState('');
  const [termsList, setTermsList] = useState<string[]>(['']);
  const [saving, setSaving] = useState(false);
  const [priceAttempted, setPriceAttempted] = useState(false);
  const loadedFor = useRef('');

  const loadRevision = (q: NonNullable<typeof quotation>, wanted: string) => {
    const rev = q.revisions.find((r) => r.revisionNumber === wanted) || q.revisions[q.revisions.length - 1];
    if (!rev) return;
    setRevNo(rev.revisionNumber);
    setItems((rev.items || []).map(toFormItem));
    setTechnicalSpecs(rev.technicalSpecs || '');
    setScopeOfSupply(rev.scopeOfSupply || '');
    setExclusions(rev.exclusions || '');
    setPaymentTerms(rev.paymentTerms || '');
    setDeliveryTime(rev.deliveryTime || '');
    setWarranty(rev.warranty || '');
    const terms = String(rev.termsAndConditions || '')
      .split('\n')
      .map((t) => t.trim())
      .filter(Boolean);
    setTermsList(terms.length > 0 ? terms : ['']);
  };

  // load the quotation into the form once (it may arrive after the first render)
  useEffect(() => {
    if (!quotation || loadedFor.current === quotation.id) return;
    loadedFor.current = quotation.id;
    setCustomerName(quotation.customerName || '');
    setContactPerson(quotation.contactPerson || '');
    setContactEmail((quotation as any).contactEmail || '');
    setContactMobile((quotation as any).contactMobile || '');
    setDate(String(quotation.date || '').slice(0, 10));
    setValidUntil(String(quotation.validUntil || '').slice(0, 10));
    loadRevision(quotation, revParam || quotation.currentRevision);
  }, [quotation, revParam]);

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

  const currentRev = quotation.revisions.find((r) => r.revisionNumber === revNo);
  const revLocked = currentRev ? !isRevisionEditable(currentRev.status) : false;
  const linkedPO = (customerPOs || []).find(
    (po: any) =>
      (po.quotationId && (po.quotationId === quotation.id || po.quotationId === quotation.quotationNumber)) ||
      (po.quotationNumber && (po.quotationNumber === quotation.quotationNumber || po.quotationNumber === quotation.id))
  );

  const totals = computeQuotationTotals(items);
  const missingPrice = (it: FormLineItem) => !(Number(it.rate) > 0);

  const setItemField = (idx: number, field: keyof QuotationItem, value: any) => {
    setItems((prev) => {
      const next = [...prev];
      const row: any = { ...next[idx], [field]: value };
      row.amount = itemAmount(row);
      next[idx] = row;
      return next;
    });
  };
  const setLines = (idx: number, fn: (lines: string[]) => string[]) => {
    setItems((prev) => {
      const next = [...prev];
      const lines = fn([...(next[idx].descriptionLines || [''])]);
      const safe = lines.length > 0 ? lines : [''];
      next[idx] = { ...next[idx], descriptionLines: safe, description: safe.filter(Boolean).join(' • ') };
      return next;
    });
  };
  const addItem = () =>
    setItems((prev) => [
      ...prev,
      { id: `item-${Date.now()}`, productName: '', description: '', descriptionLines: [''], quantity: 1, unit: 'Nos', rate: 0, discountPercent: 0, taxPercent: 18, amount: 0 },
    ]);
  const removeItem = (idx: number) => items.length > 1 && setItems((prev) => prev.filter((_, i) => i !== idx));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) {
      toast.error('Customer name is required.', 'Cannot save');
      return;
    }
    const clean: QuotationItem[] = items.map(({ descriptionLines, ...it }: any) => ({
      ...it,
      descriptionLines,
      description: (descriptionLines as string[]).filter(Boolean).join(' • '),
      quantity: Number(it.quantity) || 0,
      rate: Number(it.rate) || 0,
      discountPercent: Number(it.discountPercent) || 0,
      taxPercent: Number(it.taxPercent) || 0,
      amount: itemAmount(it),
    }));
    const noName = clean.findIndex((it) => !String(it.productName || '').trim());
    if (noName >= 0) {
      toast.error(`Item ${noName + 1}: machine / item name is required.`, 'Cannot save');
      return;
    }
    const problem = validateQuotationItems(clean);
    if (problem) {
      setPriceAttempted(true);
      toast.error(problem, 'Cannot save');
      return;
    }
    setSaving(true);
    try {
      await updateQuotationFull(quotation.id, {
        revisionNumber: revNo,
        customerName: customerName.trim(),
        contactPerson: contactPerson.trim(),
        contactEmail: contactEmail.trim(),
        contactMobile: contactMobile.trim(),
        date,
        validUntil,
        items: clean,
        technicalSpecs,
        scopeOfSupply,
        exclusions,
        paymentTerms,
        deliveryTime,
        warranty,
        termsAndConditions: termsList.map((t) => t.trim()).filter(Boolean).join('\n'),
      });
      toast.success(`${quotation.quotationNumber || quotation.id} (${revNo}) updated. Grand total ₹${totals.grandTotal.toLocaleString('en-IN')}.`, 'Quotation saved');
      router.push(`/crm/quotations/${quotation.id}`);
    } catch (err: any) {
      toast.error(err?.data?.error || err?.message || 'Could not save the quotation.', 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-4 text-xs pb-10">
      <Link href="/crm/quotations" className="inline-flex items-center gap-1.5 text-crm-brand-700 hover:underline font-semibold">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Quotations
      </Link>

      <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-6 shadow-sm space-y-6">
        <div className="border-b border-[color:var(--crm-border-default)] pb-4 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-lg font-bold text-[color:var(--crm-text-primary)] flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-crm-brand-700" />
              Edit Quotation {quotation.quotationNumber || quotation.id}
            </h1>
            <p className="text-[color:var(--crm-text-secondary)] mt-0.5">
              Change customer, contact, items, prices, scope and terms. Totals are recalculated when you save.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[color:var(--crm-text-secondary)] font-semibold">Revision:</span>
            <select
              value={revNo}
              onChange={(e) => loadRevision(quotation, e.target.value)}
              className="px-3 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded-lg font-mono font-bold"
            >
              {quotation.revisions.map((r) => (
                <option key={r.revisionNumber} value={r.revisionNumber}>
                  {r.revisionNumber} ({r.status})
                </option>
              ))}
            </select>
          </div>
        </div>

        {(revLocked || linkedPO) && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2 text-amber-900">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <div className="space-y-0.5">
              {revLocked && (
                <p>
                  This revision is already <strong>{currentRev?.status}</strong>. Saving changes it in place and the status stays the same. If the customer has already received it, create a
                  <strong> Next Rev</strong> instead so the history is kept.
                </p>
              )}
              {linkedPO && (
                <p>
                  Customer PO <strong>{(linkedPO as any).poNumber}</strong> is already registered against this quotation. Changes here do not change that PO or its Sales Order.
                </p>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Customer Name <span className="text-rose-500">*</span></label>
              <input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Quotation Date</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls + ' font-mono'} />
            </div>
            <div>
              <label className={labelCls}>Valid Until</label>
              <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className={inputCls + ' font-mono'} />
            </div>
          </div>

          <div className="p-4 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl space-y-3">
            <span className="font-bold text-xs text-[color:var(--crm-text-primary)] flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-crm-brand-700" /> Recipient & Contact Details
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelCls + ' flex items-center gap-1'}><User className="w-3 h-3" /> Attention / Contact Person</label>
                <input value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls + ' flex items-center gap-1'}><Mail className="w-3 h-3" /> Recipient Email ID</label>
                <input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls + ' flex items-center gap-1'}><Phone className="w-3 h-3" /> Contact Mobile Number</label>
                <input type="tel" value={contactMobile} onChange={(e) => setContactMobile(e.target.value)} className={inputCls} />
              </div>
            </div>
          </div>

          <div className="space-y-4 pt-4 border-t border-[color:var(--crm-border-default)]">
            <h3 className="font-bold text-sm text-[color:var(--crm-text-primary)]">Equipment / Machine Line Items</h3>
            {items.map((item, idx) => (
              <div key={item.id || idx} className="p-5 rounded-2xl border border-[color:var(--crm-border-default)] bg-white space-y-4 shadow-xs">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-[color:var(--crm-text-primary)]">Machine / Item Name * (#{idx + 1})</label>
                    <button
                      type="button"
                      onClick={addItem}
                      className="inline-flex items-center gap-1.5 px-3 py-1 bg-white hover:bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl text-xs font-bold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Machine
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      required
                      value={item.productName}
                      onChange={(e) => setItemField(idx, 'productName', e.target.value)}
                      placeholder="e.g. 10 KL SS 316L Limpet Jacketed Reactor"
                      className={inputCls + ' font-bold'}
                    />
                    {items.length > 1 && (
                      <button type="button" onClick={() => removeItem(idx)} className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg shrink-0 cursor-pointer" title="Remove item">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-[color:var(--crm-text-primary)]">Item Technical Description</label>
                    <button
                      type="button"
                      onClick={() => setLines(idx, (l) => [...l, ''])}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-white hover:bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Add Line
                    </button>
                  </div>
                  {(item.descriptionLines || ['']).map((line, li) => (
                    <div key={li} className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[color:var(--crm-text-secondary)] w-4 shrink-0 font-mono">{li + 1}.</span>
                      <input
                        value={line}
                        onChange={(e) => setLines(idx, (l) => l.map((x, i) => (i === li ? e.target.value : x)))}
                        className={inputCls}
                        placeholder="Technical specification"
                      />
                      <button
                        type="button"
                        onClick={() => setLines(idx, (l) => (l.length <= 1 ? [''] : l.filter((_, i) => i !== li)))}
                        className="p-1.5 text-rose-700 shrink-0 cursor-pointer"
                        title="Remove line"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-bold text-[color:var(--crm-text-secondary)] mb-1">Quantity</label>
                    <input type="number" min={0} value={item.quantity} onChange={(e) => setItemField(idx, 'quantity', e.target.value === '' ? '' : Number(e.target.value))} className={inputCls + ' font-mono font-bold'} />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[color:var(--crm-text-secondary)] mb-1">Unit</label>
                    <input value={item.unit || ''} onChange={(e) => setItemField(idx, 'unit', e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[color:var(--crm-text-secondary)] mb-1">Unit Rate (₹) <span className="text-rose-500">*</span></label>
                    <input
                      type="number"
                      min={0}
                      value={item.rate}
                      onChange={(e) => setItemField(idx, 'rate', e.target.value === '' ? '' : Number(e.target.value))}
                      className={inputCls + ` font-mono font-bold ${priceAttempted && missingPrice(item) ? '!border-rose-500 ring-2 ring-rose-200' : ''}`}
                    />
                    {priceAttempted && missingPrice(item) && <p className="text-[11px] text-rose-600 mt-1 font-semibold">Price is required</p>}
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[color:var(--crm-text-secondary)] mb-1">Discount %</label>
                    <input type="number" value={item.discountPercent} onChange={(e) => setItemField(idx, 'discountPercent', e.target.value === '' ? '' : Number(e.target.value))} className={inputCls + ' font-mono'} />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[color:var(--crm-text-secondary)] mb-1">GST %</label>
                    <select value={item.taxPercent} onChange={(e) => setItemField(idx, 'taxPercent', Number(e.target.value))} className={inputCls + ' font-semibold'}>
                      {[18, 12, 5, 28, 0].map((g) => (
                        <option key={g} value={g}>{g}% GST</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[color:var(--crm-text-secondary)] mb-1">Total Amount (₹)</label>
                    <div className="w-full px-3 py-2 bg-[#E8F5E9]/60 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800 font-mono">
                      ₹{Number(item.amount || 0).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              </div>
            ))}

            <div className="p-4 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-2xl flex items-center justify-between flex-wrap gap-4">
              <div className="text-xs text-[color:var(--crm-text-secondary)]">
                Taxable Subtotal: <strong className="text-[color:var(--crm-text-primary)] font-mono">₹{totals.subTotal.toLocaleString('en-IN')}</strong>
                <span className="mx-2">•</span>
                Total Tax: <strong className="text-[color:var(--crm-text-primary)] font-mono">₹{totals.taxAmount.toLocaleString('en-IN')}</strong>
              </div>
              <div>
                <span className="text-xs text-[color:var(--crm-text-secondary)] font-bold mr-2">Grand Total:</span>
                <span className="text-base font-extrabold text-emerald-700 font-mono">₹{totals.grandTotal.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-3 border-t border-[color:var(--crm-border-default)]">
            <h3 className="font-bold text-sm text-[color:var(--crm-text-primary)]">Scope & Commercial Terms</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className={labelCls}>Scope of Supply</label>
                <textarea rows={2} value={scopeOfSupply} onChange={(e) => setScopeOfSupply(e.target.value)} className={inputCls} />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Technical Specifications</label>
                <textarea rows={3} value={technicalSpecs} onChange={(e) => setTechnicalSpecs(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Exclusions</label>
                <textarea rows={2} value={exclusions} onChange={(e) => setExclusions(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Payment Terms</label>
                <textarea rows={2} value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Delivery Time</label>
                <input value={deliveryTime} onChange={(e) => setDeliveryTime(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Warranty</label>
                <input value={warranty} onChange={(e) => setWarranty(e.target.value)} className={inputCls} />
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-3 border-t border-[color:var(--crm-border-default)]">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-[color:var(--crm-text-primary)]">Terms & Conditions</h3>
              <button
                type="button"
                onClick={() => setTermsList((p) => [...p, ''])}
                className="inline-flex items-center gap-1.5 px-3 py-1 bg-white hover:bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add New
              </button>
            </div>
            {termsList.map((term, ti) => (
              <div key={ti} className="flex items-center gap-2">
                <span className="text-xs font-bold text-[color:var(--crm-text-secondary)] w-4 shrink-0 font-mono">{ti + 1}.</span>
                <input value={term} onChange={(e) => setTermsList((p) => p.map((x, i) => (i === ti ? e.target.value : x)))} className={inputCls} placeholder="Enter term or condition..." />
                <button
                  type="button"
                  onClick={() => setTermsList((p) => (p.length <= 1 ? [''] : p.filter((_, i) => i !== ti)))}
                  className="p-1.5 text-rose-700 shrink-0 cursor-pointer"
                  title="Remove term"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[color:var(--crm-border-default)]">
            <Link href={`/crm/quotations/${quotation.id}`} className="px-5 py-2.5 border border-[color:var(--crm-border-default)] text-[color:var(--crm-text-secondary)] hover:bg-[color:var(--crm-bg-app)] rounded-xl font-bold text-xs">
              Cancel
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 bg-crm-brand-700 hover:bg-crm-brand-800 text-white rounded-xl font-bold text-xs shadow-xs active:scale-95 cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function EditQuotationPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-[color:var(--crm-text-secondary)]">Loading quotation editor...</div>}>
      <EditQuotationContent />
    </Suspense>
  );
}
