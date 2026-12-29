'use client';

import React from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Building, Calendar, ClipboardList, FileCheck2, Mail, Pencil, Phone, Wrench } from 'lucide-react';
import { useERP } from '@/context/ERPContext';
import { StatusBadge } from '@/components/workflow/StatusBadge';
import { formatCurrency, formatDate } from '@/lib/utils';

export default function EnquiryDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { enquiries, leads, quotations } = useERP();

  const rawId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const enquiryId = decodeURIComponent(String(rawId || '')).trim();

  const enquiry: any = enquiries.find(
    (e: any) =>
      String(e.id || '').toLowerCase() === enquiryId.toLowerCase() ||
      String(e.enquiryNo || e.enquiry_no || '').toLowerCase() === enquiryId.toLowerCase()
  );

  if (!enquiry) {
    return (
      <div className="p-8 text-center text-xs text-[color:var(--crm-text-secondary)] space-y-2">
        <p className="font-semibold">Enquiry not found ({enquiryId}).</p>
        <Link href="/crm/enquiries" className="text-crm-brand-700 font-bold underline inline-block">
          Return to Enquiries
        </Link>
      </div>
    );
  }

  const enqNo = enquiry.enquiryNo || enquiry.enquiry_no || enquiry.id;
  const linkedLead = leads.find(
    (l) =>
      l.id === enquiry.leadId ||
      l.leadNo === enquiry.leadId ||
      l.convertedEnquiryId === enquiry.id ||
      l.convertedEnquiryId === enqNo
  );
  const linkedQuo = quotations.find(
    (q) =>
      q.id === enquiry.quotationId ||
      q.quotationNumber === enquiry.quotationId ||
      q.enquiryId === enquiry.id ||
      q.enquiryId === enqNo
  );
  const products: any[] = Array.isArray(enquiry.products) ? enquiry.products : [];
  const machineType = enquiry.machineType || enquiry.machine_type || linkedLead?.machineType || '';
  const productLabel = enquiry.machineProduct || enquiry.machine_product || machineType || '—';

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-6 space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/crm/enquiries"
          className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900 font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Enquiries</span>
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => router.push(`/crm/enquiries/new?id=${encodeURIComponent(enquiry.id || enqNo)}`)}
            className="px-3.5 py-2 bg-purple-700 hover:bg-purple-800 text-white rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Edit Enquiry</span>
          </button>
          {linkedQuo ? (
            <Link
              href={`/crm/quotations/${encodeURIComponent(linkedQuo.id)}`}
              className="px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-xl font-bold inline-flex items-center gap-1.5"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>View Quotation ({linkedQuo.quotationNumber || linkedQuo.id})</span>
            </Link>
          ) : (
            <Link
              href={`/crm/quotations/new?enquiryId=${encodeURIComponent(enquiry.id || enqNo)}`}
              className="px-3.5 py-2 bg-crm-brand-700 hover:bg-crm-brand-800 text-white rounded-xl font-bold inline-flex items-center gap-1.5"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>Create Quotation</span>
            </Link>
          )}
        </div>
      </div>

      <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono font-bold text-sm bg-crm-brand-700 text-white px-2.5 py-0.5 rounded-lg">
                {enqNo}
              </span>
              <StatusBadge status={enquiry.status || 'new'} />
              {machineType && (
                <span className="px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-semibold text-[11px]">
                  Machine Type: {machineType}
                </span>
              )}
            </div>
            <h1 className="text-lg font-bold text-slate-900 mt-1 flex items-center gap-2">
              <Building className="w-4 h-4 text-slate-400" />
              <span>{enquiry.customerName || enquiry.customer_name || '—'}</span>
            </h1>
            <p className="text-slate-600 flex items-center gap-1.5">
              <Wrench className="w-3.5 h-3.5 text-slate-400" />
              <span>{productLabel} · Qty: {enquiry.quantity || 1} {enquiry.unitOfMeasure || enquiry.unit_of_measure || 'Unit'}</span>
            </p>
          </div>
          <div className="text-right space-y-1">
            <div className="text-[10px] uppercase font-bold text-slate-400">Estimated Budget</div>
            <div className="text-lg font-black text-emerald-700">{enquiry.budget ? formatCurrency(Number(enquiry.budget)) : '—'}</div>
            <div className="text-[11px] text-slate-500 flex items-center justify-end gap-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>{enquiry.enquiryDate || enquiry.enquiry_date ? formatDate(enquiry.enquiryDate || enquiry.enquiry_date) : '—'}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-1.5">
            <div className="text-[10px] font-bold uppercase text-slate-500">Contact Details</div>
            <div className="font-semibold text-slate-900">{enquiry.contactPerson || enquiry.contact_person || '—'}</div>
            <div className="text-slate-600 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-slate-400" />
              <span>{enquiry.contactMobile || enquiry.contact_mobile || '—'}</span>
            </div>
            <div className="text-slate-600 flex items-center gap-1.5 break-all">
              <Mail className="w-3.5 h-3.5 text-slate-400" />
              <span>{enquiry.customerEmail || enquiry.customer_email || '—'}</span>
            </div>
            {linkedLead && (
              <div className="pt-2">
                <Link href={`/crm/leads/${encodeURIComponent(linkedLead.id)}`} className="text-crm-brand-700 font-bold underline">
                  Linked Lead: {linkedLead.leadNo || linkedLead.id}
                </Link>
              </div>
            )}
          </div>

          <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-1.5">
            <div className="text-[10px] font-bold uppercase text-slate-500">Technical Details</div>
            <div><span className="text-slate-500">Machine Type:</span> <b>{machineType || '—'}</b></div>
            <div><span className="text-slate-500">Capacity:</span> <b>{enquiry.capacity || '—'}</b></div>
            <div><span className="text-slate-500">Material Grade:</span> <b>{enquiry.materialGrade || enquiry.material_grade || '—'}</b></div>
            <div><span className="text-slate-500">Application:</span> <b>{enquiry.application || '—'}</b></div>
            <div><span className="text-slate-500">Expected Delivery:</span> <b>{enquiry.expectedDelivery || enquiry.expected_delivery || '—'}</b></div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-1.5">
          <div className="text-[10px] font-bold uppercase text-slate-500 flex items-center gap-1.5">
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Requirement &amp; Specifications</span>
          </div>
          <p className="text-slate-800 whitespace-pre-line">{enquiry.requirement || '—'}</p>
          {enquiry.specification && (
            <p className="text-slate-600 whitespace-pre-line pt-1 border-t border-slate-100">{enquiry.specification}</p>
          )}
          {enquiry.remarks && (
            <p className="text-slate-500 whitespace-pre-line pt-1 border-t border-slate-100">Remarks: {enquiry.remarks}</p>
          )}
        </div>

        {products.length > 0 && (
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="p-2.5">#</th>
                  <th className="p-2.5">Product</th>
                  <th className="p-2.5">Quantity</th>
                  <th className="p-2.5">Specification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p, idx) => (
                  <tr key={idx}>
                    <td className="p-2.5 font-mono text-slate-500">{idx + 1}</td>
                    <td className="p-2.5 font-semibold text-slate-900">{p.name || p.productName || '—'}</td>
                    <td className="p-2.5 font-mono">{p.quantity || 1} {p.unit || 'Unit'}</td>
                    <td className="p-2.5 text-slate-600">{p.specification || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
