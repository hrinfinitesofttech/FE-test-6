'use client';

/**
 * Print-ready GST documents modeled on standard Indian e-Invoice (TAX INVOICE) and e-Way Bill layouts.
 * Strictly renders saved database values and genuine portal/GSP responses — never fabricates IRNs, QR codes,
 * company GSTINs, bank details, or fake NIC watermarks.
 */
import React from 'react';
import { AlertTriangle, CheckCircle2, QrCode, ShieldAlert } from 'lucide-react';
import { amountInWordsINR, formatIndianDate, formatIstDateTime } from '@/lib/amountInWords';

const money = (n: number | string | undefined) =>
  Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function TaxInvoicePrintView({ doc }: { doc: any }) {
  const c = doc.company || {};
  const b = doc.buyer || {};
  const inv = doc.invoice || {};
  const lines: any[] = doc.lines || [];
  const hsnSummary: any[] = doc.hsnSummary || [];
  const ewb = doc.ewayBill || null;
  const hasIrn = Boolean(inv.irn);
  const isCancelled = inv.einvoiceStatus === 'Cancelled';
  const isSandbox = Boolean(doc.sandbox && doc.mode === 'api' && hasIrn);
  const totalGst = Number(inv.cgstAmount || 0) + Number(inv.sgstAmount || 0) + Number(inv.igstAmount || 0);

  const shipAddress = b.shipping || b.address || '';
  const billAddress = b.address || '';

  return (
    <div id="printable-sales-invoice" className="bg-white text-slate-900 font-sans text-[11px] leading-snug space-y-3">
      {/* Honest status banner (only shown when non-live / incomplete / cancelled) */}
      {(isCancelled || isSandbox || !hasIrn) && (
        <div
          className={`px-3 py-2 rounded-lg border text-[11px] flex items-start gap-2 whitespace-normal ${
            isCancelled
              ? 'bg-rose-50 border-rose-300 text-rose-800'
              : isSandbox
              ? 'bg-amber-50 border-amber-300 text-amber-900'
              : 'bg-slate-50 border-slate-300 text-slate-700'
          }`}
        >
          {isCancelled ? <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />}
          <span className="min-w-0 flex-1 whitespace-normal break-words leading-relaxed">
            {isCancelled
              ? 'CANCELLED E-INVOICE — Do not use this document for tax credit or goods movement.'
              : isSandbox
              ? 'SANDBOX / TEST E-INVOICE — Generated in TaxPro test mode; not registered with the live Government IRP.'
              : `No IRN generated yet (${doc.verificationStatus || 'Pending'}). For applicable B2B invoices, generate an IRN through GST Management before issuing as an official e-Invoice.`}
          </span>
        </div>
      )}

      {/* Outer bordered frame matching standard Indian TAX INVOICE / e-Invoice layout */}
      <div className="border border-slate-800">
        {/* Top bar */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-slate-800 bg-slate-50">
          <div className="flex items-center gap-2 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/uma-mark.png" alt="UMA Techno Fab" className="w-9 h-9 object-contain shrink-0" />
            <span className="text-[10px] font-semibold text-slate-600 uppercase tracking-wide">Original for Recipient</span>
          </div>
          <h1 className="text-base font-black tracking-wider uppercase text-slate-900">TAX INVOICE</h1>
          <div className="text-right">
            <span className="text-xs font-bold text-slate-800">{hasIrn ? 'e-Invoice' : 'Tax Invoice'}</span>
            {doc.verificationStatus && (
              <div className={`text-[9px] font-bold ${hasIrn && !isCancelled && !isSandbox ? 'text-emerald-700' : 'text-amber-700'}`}>
                {doc.verificationStatus}
              </div>
            )}
          </div>
        </div>

        {/* IRN / Ack / Signed QR block (only populated from genuine IRN data) */}
        {hasIrn && (
          <div className="grid grid-cols-[1fr_140px] gap-3 px-3 py-2.5 border-b border-slate-800 items-center">
            <div className="space-y-1">
              <div className="grid grid-cols-[80px_1fr] gap-x-2">
                <span className="font-semibold text-slate-600">IRN</span>
                <span className="font-mono font-bold text-slate-900 break-all">{inv.irn}</span>
              </div>
              <div className="grid grid-cols-[80px_1fr] gap-x-2">
                <span className="font-semibold text-slate-600">Ack No.</span>
                <span className="font-mono font-bold text-slate-900">{inv.ackNo || '—'}</span>
              </div>
              <div className="grid grid-cols-[80px_1fr] gap-x-2">
                <span className="font-semibold text-slate-600">Ack Date</span>
                <span className="font-mono font-bold text-slate-900">{inv.ackDate ? formatIstDateTime(inv.ackDate) : '—'}</span>
              </div>
              {ewb?.ewayBillNo && (
                <div className="grid grid-cols-[80px_1fr] gap-x-2">
                  <span className="font-semibold text-slate-600">E-Way Bill</span>
                  <span className="font-mono font-bold text-sky-800">{ewb.ewayBillNo}</span>
                </div>
              )}
            </div>
            <div className="flex flex-col items-center justify-center border border-dashed border-slate-300 rounded p-1.5 min-h-[110px]">
              {inv.qrCodeImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`data:image/png;base64,${inv.qrCodeImage}`}
                  alt={`Signed e-Invoice QR for ${inv.invoiceNo}`}
                  className="w-28 h-28 object-contain"
                />
              ) : (
                <div className="text-center text-[9px] text-slate-500 space-y-1 px-1">
                  <QrCode className="w-6 h-6 mx-auto text-slate-400" />
                  <p>
                    {inv.signedQrCode
                      ? 'Signed QR text stored. Click Refresh in E-Invoice tab to load PNG.'
                      : 'No signed QR saved (IRN recorded manually — verify on einvoice1.gst.gov.in).'}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Two-column header grid (Supplier / Ship To / Bill To vs Invoice Meta) */}
        <div className="grid grid-cols-1 md:grid-cols-2 border-b border-slate-800">
          {/* Left column */}
          <div className="md:border-r border-slate-800 divide-y divide-slate-800">
            {/* Supplier */}
            <div className="p-2.5 space-y-0.5">
              <div className="font-black text-xs text-slate-900 uppercase">{c.name || 'Company Name (configure in Company Profile)'}</div>
              <div className="text-slate-700 whitespace-pre-line">
                {[c.address, [c.city, c.pincode].filter(Boolean).join(' ')].filter(Boolean).join(', ') || 'Address not set — update Company Profile'}
              </div>
              <div className="grid grid-cols-[75px_1fr] pt-0.5">
                <span className="text-slate-600">GSTIN/UIN</span>
                <span className="font-mono font-bold">: {c.gstin || 'Not set'}</span>
                <span className="text-slate-600">State Name</span>
                <span>: {c.state || '—'}, Code: {c.stateCode || '—'}</span>
                <span className="text-slate-600">PAN / CIN</span>
                <span className="font-mono">: {c.pan || '—'}{c.cin ? ` / ${c.cin}` : ''}</span>
                <span className="text-slate-600">Contact</span>
                <span>: {c.phone || '—'}</span>
                <span className="text-slate-600">E-Mail</span>
                <span>: {c.email || '—'}</span>
              </div>
            </div>

            {/* Consignee (Ship to) */}
            <div className="p-2.5 space-y-0.5">
              <div className="text-[10px] font-bold text-slate-500 uppercase">Consignee (Ship to)</div>
              <div className="font-bold text-slate-900">{b.name || '—'}</div>
              <div className="text-slate-700 whitespace-pre-line">
                {[shipAddress, [b.city, b.pincode].filter(Boolean).join(' - ')].filter(Boolean).join(', ') || 'Shipping address missing — update Customer master'}
              </div>
              <div className="grid grid-cols-[75px_1fr]">
                <span className="text-slate-600">GSTIN/UIN</span>
                <span className="font-mono font-bold">: {b.gstin || 'URP (Unregistered)'}</span>
                <span className="text-slate-600">State Name</span>
                <span>: {b.state || '—'}{b.stateCode ? `, Code: ${b.stateCode}` : ''}</span>
              </div>
            </div>

            {/* Buyer (Bill to) */}
            <div className="p-2.5 space-y-0.5">
              <div className="text-[10px] font-bold text-slate-500 uppercase">Buyer (Bill to)</div>
              <div className="font-bold text-slate-900">{b.name || '—'}</div>
              <div className="text-slate-700 whitespace-pre-line">
                {[billAddress, [b.city, b.pincode].filter(Boolean).join(' - ')].filter(Boolean).join(', ') || 'Billing address missing — update Customer master'}
              </div>
              <div className="grid grid-cols-[85px_1fr]">
                <span className="text-slate-600">GSTIN/UIN</span>
                <span className="font-mono font-bold">: {b.gstin || 'URP (Unregistered)'}</span>
                <span className="text-slate-600">State Name</span>
                <span>: {b.state || '—'}{b.stateCode ? `, Code: ${b.stateCode}` : ''}</span>
                <span className="text-slate-600">Place of Supply</span>
                <span className="font-semibold">: {b.placeOfSupply || '—'}</span>
              </div>
            </div>
          </div>

          {/* Right column metadata table */}
          <div className="divide-y divide-slate-800 border-t md:border-t-0 border-slate-800">
            {[
              ['Invoice No.', inv.invoiceNo || '—', 'Dated', formatIndianDate(inv.invoiceDate)],
              ['Delivery Note / Challan', inv.deliveryChallanNumber || '—', 'Due Date', formatIndianDate(inv.dueDate)],
              ['Sales Order Ref.', inv.salesOrderNumber || 'Direct', 'Job / Project', inv.jobNumber || inv.projectId || '—'],
              ["Buyer's Order No.", inv.customerPoNumber || '—', 'Reverse Charge', inv.reverseCharge === 'Y' ? 'Yes' : 'No'],
              ['E-Way Bill No.', ewb?.ewayBillNo || inv.eWayBillNumber || '—', 'Vehicle No.', ewb?.vehicleNumber || '—'],
              ['Transporter', ewb?.transporterName || '—', 'Distance', ewb?.distanceKm ? `${ewb.distanceKm} km` : '—'],
            ].map(([l1, v1, l2, v2], i) => (
              <div key={i} className="grid grid-cols-2 divide-x divide-slate-800">
                <div className="p-2">
                  <div className="text-[9px] text-slate-500 uppercase font-semibold">{l1}</div>
                  <div className="font-mono font-bold text-slate-900 break-words">{v1}</div>
                </div>
                <div className="p-2">
                  <div className="text-[9px] text-slate-500 uppercase font-semibold">{l2}</div>
                  <div className="font-mono font-bold text-slate-900 break-words">{v2}</div>
                </div>
              </div>
            ))}
            <div className="p-2">
              <div className="text-[9px] text-slate-500 uppercase font-semibold">Mode / Terms of Payment &amp; Delivery</div>
              <div className="font-medium text-slate-800">{inv.paymentTerms || '30 Days Net from Delivery'}</div>
            </div>
          </div>
        </div>

        {/* Item table with separate Taxable Value, GST %, CGST, SGST, IGST */}
        <div className="overflow-x-auto border-b border-slate-800">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-100 text-[9px] uppercase font-bold border-b border-slate-800">
              <tr className="divide-x divide-slate-800">
                <th className="p-1.5 text-center w-7">Sl</th>
                <th className="p-1.5">Description of Goods / Services</th>
                <th className="p-1.5 text-center">HSN/SAC</th>
                <th className="p-1.5 text-right">Qty</th>
                <th className="p-1.5 text-right">Rate (₹)</th>
                <th className="p-1.5 text-right">Taxable (₹)</th>
                <th className="p-1.5 text-right">GST %</th>
                <th className="p-1.5 text-right">Tax Amt (₹)</th>
                <th className="p-1.5 text-right">Total (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300">
              {lines.length ? (
                lines.map((l) => {
                  const taxAmt = Number(l.cgst || 0) + Number(l.sgst || 0) + Number(l.igst || 0);
                  return (
                    <tr key={l.sl} className="divide-x divide-slate-800">
                      <td className="p-1.5 text-center font-mono">{l.sl}</td>
                      <td className="p-1.5 font-semibold">{l.description}</td>
                      <td className="p-1.5 text-center font-mono">{l.hsn || '—'}</td>
                      <td className="p-1.5 text-right font-mono">{l.qty} {l.unit}</td>
                      <td className="p-1.5 text-right font-mono">{money(l.rate)}</td>
                      <td className="p-1.5 text-right font-mono">{money(l.taxable)}</td>
                      <td className="p-1.5 text-right font-mono">{l.gstRate}%</td>
                      <td className="p-1.5 text-right font-mono">{money(taxAmt)}</td>
                      <td className="p-1.5 text-right font-mono font-bold">{money(l.total)}</td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={9} className="p-4 text-center text-slate-500">No line items recorded on this invoice.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Totals + Amount in Words */}
        <div className="grid grid-cols-1 md:grid-cols-[1fr_280px] border-b border-slate-800">
          <div className="p-2.5 md:border-r border-slate-800 space-y-2">
            <div>
              <div className="text-[9px] uppercase font-bold text-slate-500">Amount Chargeable (in words)</div>
              <div className="font-bold text-slate-900">{amountInWordsINR(inv.grandTotal)}</div>
            </div>
            {hsnSummary.length > 0 && (
              <table className="w-full text-[9px] border border-slate-400 border-collapse">
                <thead className="bg-slate-50">
                  <tr className="divide-x divide-slate-400 border-b border-slate-400">
                    <th className="p-1 text-left">HSN/SAC</th>
                    <th className="p-1 text-right">Taxable Value</th>
                    <th className="p-1 text-right">CGST</th>
                    <th className="p-1 text-right">SGST</th>
                    <th className="p-1 text-right">IGST</th>
                    <th className="p-1 text-right">Total Tax</th>
                  </tr>
                </thead>
                <tbody>
                  {hsnSummary.map((h, i) => (
                    <tr key={i} className="divide-x divide-slate-400 border-b border-slate-300 font-mono">
                      <td className="p-1">{h.hsn}</td>
                      <td className="p-1 text-right">{money(h.taxable)}</td>
                      <td className="p-1 text-right">{money(h.cgst)}</td>
                      <td className="p-1 text-right">{money(h.sgst)}</td>
                      <td className="p-1 text-right">{money(h.igst)}</td>
                      <td className="p-1 text-right font-bold">{money(h.totalTax)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div className="p-2.5 space-y-1 font-mono border-t md:border-t-0 border-slate-800">
            <div className="flex justify-between">
              <span className="font-sans text-slate-600">Taxable Value</span>
              <span>₹{money(inv.taxableAmount)}</span>
            </div>
            {Number(inv.discountTotal || 0) > 0 && (
              <div className="flex justify-between">
                <span className="font-sans text-slate-600">Discount</span>
                <span>−₹{money(inv.discountTotal)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="font-sans text-slate-600">CGST</span>
              <span>₹{money(inv.cgstAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-sans text-slate-600">SGST</span>
              <span>₹{money(inv.sgstAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-sans text-slate-600">IGST</span>
              <span>₹{money(inv.igstAmount)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-300 pt-1 font-bold text-slate-800">
              <span className="font-sans">Total GST</span>
              <span>₹{money(totalGst)}</span>
            </div>
            {Number(inv.roundOff || 0) !== 0 && (
              <div className="flex justify-between">
                <span className="font-sans text-slate-600">Round Off</span>
                <span>₹{money(inv.roundOff)}</span>
              </div>
            )}
            <div className="flex justify-between border-t-2 border-slate-800 pt-1.5 text-sm font-black text-slate-900">
              <span className="font-sans">Grand Total</span>
              <span>₹{money(inv.grandTotal)}</span>
            </div>
          </div>
        </div>

        {/* Bank Details + Authorized Signatory */}
        <div className="grid grid-cols-1 md:grid-cols-2">
          <div className="p-2.5 md:border-r border-slate-800 space-y-0.5">
            <div className="text-[10px] font-bold uppercase text-slate-600">Company&apos;s Bank Details</div>
            <div>Bank Name: <strong>{c.bankName || 'Not set in Company Profile'}</strong></div>
            <div>A/c No.: <strong className="font-mono">{c.bankAccountNo || '—'}</strong></div>
            <div>Branch &amp; IFSC: <strong className="font-mono">{c.bankBranch || '—'}{c.bankIfsc ? ` · ${c.bankIfsc}` : ''}</strong></div>
            <div className="pt-2 text-[9px] text-slate-500">
              Declaration: We declare that this invoice shows the actual price of the goods/services described and that all particulars are true and correct.
              {inv.termsAndConditions ? ` ${inv.termsAndConditions}` : ''}
            </div>
          </div>
          <div className="p-2.5 flex flex-col justify-between text-right border-t md:border-t-0 border-slate-800 min-h-[100px]">
            <div className="font-bold text-slate-900 uppercase">for {c.name || 'UMA Techno Fab Private Limited'}</div>
            <div className="h-10" />
            <div className="border-t border-dashed border-slate-400 pt-1 inline-block ml-auto text-[10px] font-semibold text-slate-700">
              Authorized Signatory / Digital Signature
            </div>
          </div>
        </div>
      </div>

      {/* Non-blocking warnings */}
      {(doc.hsnWarnings?.length > 0 || (doc.problems?.length > 0 && !hasIrn)) && (
        <div className="print:hidden space-y-1.5 text-[11px]">
          {doc.hsnWarnings?.map((w: string, i: number) => (
            <div key={`h-${i}`} className="bg-amber-50 border border-amber-300 text-amber-900 px-3 py-1.5 rounded-lg flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{w}</span>
            </div>
          ))}
          {!hasIrn && doc.problems?.length > 0 && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 px-3 py-2 rounded-lg">
              <b className="block mb-0.5">E-Invoice readiness issues to fix:</b>
              <ul className="list-disc pl-4 space-y-0.5">
                {doc.problems.map((p: string, i: number) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function EWayBillPrintView({ data }: { data: any }) {
  const e = data.ewayBill || {};
  const c = data.company || {};
  const r = data.recipient || {};
  const inv = data.invoice || null;
  const items: any[] = data.items || [];
  const mismatches: string[] = data.mismatches || [];
  const isCancelled = e.status === 'Cancelled';

  return (
    <div id="printable-ewaybill-slip" className="bg-white text-slate-900 font-sans text-[11px] leading-snug space-y-3">
      {isCancelled && (
        <div className="bg-rose-50 border border-rose-300 text-rose-800 px-3 py-2 rounded-lg font-bold whitespace-normal break-words">
          CANCELLED E-WAY BILL — Do not use this slip for goods movement.
        </div>
      )}
      {mismatches.length > 0 && (
        <div className="bg-amber-50 border border-amber-300 text-amber-900 px-3 py-2 rounded-lg space-y-0.5 whitespace-normal break-words">
          <div className="font-bold flex items-center gap-1.5"><AlertTriangle className="w-4 h-4 shrink-0" /> Document mismatch detected</div>
          {mismatches.map((m, i) => <div key={i}>• {m}</div>)}
        </div>
      )}

      <div className="border border-slate-800 p-4 space-y-4">
        {/* Honest Header (never impersonates NIC portal with fake emblem) */}
        <div className="flex items-start justify-between border-b-2 border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/uma-mark.png" alt="UMA Techno Fab" className="w-10 h-10 object-contain shrink-0" />
            <div>
              <div className="text-sm font-black uppercase text-slate-900">E-Way Bill Summary</div>
              <div className="text-[10px] text-slate-500">
                ERP Print Copy ({data.mode === 'api' ? (data.sandbox ? 'TaxPro Sandbox' : 'TaxPro API') : 'Recorded from ewaybillgst.gov.in'})
              </div>
            </div>
          </div>
          <div className="text-right">
            <div className="font-mono text-sm font-black text-sky-900">{e.ewayBillNo}</div>
            <div className={`text-[10px] font-bold inline-flex items-center gap-1 ${isCancelled ? 'text-rose-700' : 'text-emerald-700'}`}>
              {isCancelled ? <ShieldAlert className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
              {e.status || 'Active'}
            </div>
          </div>
        </div>

        {/* 1. E-WAY BILL Details */}
        <section className="space-y-1.5">
          <h3 className="text-[11px] font-black text-slate-900 uppercase border-b border-slate-300 pb-0.5">1. E-WAY BILL Details</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div><span className="text-slate-500">eWay Bill No:</span> <strong className="font-mono">{e.ewayBillNo}</strong></div>
            <div><span className="text-slate-500">Generated Date:</span> <strong className="font-mono">{formatIstDateTime(e.validFrom)}</strong></div>
            <div><span className="text-slate-500">Valid Upto:</span> <strong className="font-mono">{formatIstDateTime(e.validUpto)}</strong></div>
            <div><span className="text-slate-500">Mode:</span> <strong>Road</strong></div>
            <div><span className="text-slate-500">Approx Distance:</span> <strong className="font-mono">{e.distanceKm || 0} km</strong></div>
            <div><span className="text-slate-500">Type:</span> <strong>Outward - Supply</strong></div>
            <div className="sm:col-span-2">
              <span className="text-slate-500">Document Details:</span>{' '}
              <strong className="font-mono">
                {e.deliveryChallanNumber ? `Delivery Challan - ${e.deliveryChallanNumber}` : `Tax Invoice - ${e.invoiceNumber || '—'}`}
                {e.invoiceDate ? ` (${formatIndianDate(e.invoiceDate)})` : ''}
              </strong>
            </div>
            <div><span className="text-slate-500">Transaction Type:</span> <strong>Regular</strong></div>
          </div>
        </section>

        {/* 2. Address Details */}
        <section className="space-y-1.5">
          <h3 className="text-[11px] font-black text-slate-900 uppercase border-b border-slate-300 pb-0.5">2. Address Details</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="border border-slate-400 p-2.5 space-y-1">
              <div className="text-[10px] font-bold uppercase text-slate-600">From (Supplier)</div>
              <div className="font-mono font-bold">GSTIN: {c.gstin || 'Not set'}</div>
              <div className="font-bold">{c.name || 'Company Name not set'}</div>
              <div className="text-slate-600">{c.state || '—'} ({c.stateCode || '—'})</div>
              <div className="pt-1 border-t border-dashed border-slate-300 text-slate-700">
                <span className="text-[9px] font-bold uppercase block text-slate-500">Dispatch From</span>
                {[c.address, c.city, c.state, c.pincode].filter(Boolean).join(', ') || 'Not set in Company Profile'}
              </div>
            </div>
            <div className="border border-slate-400 p-2.5 space-y-1">
              <div className="text-[10px] font-bold uppercase text-slate-600">To (Recipient)</div>
              <div className="font-mono font-bold">GSTIN: {r.gstin || 'URP / Not set'}</div>
              <div className="font-bold">{r.name || '—'}</div>
              <div className="text-slate-600">{r.state || '—'}{r.stateCode ? ` (${r.stateCode})` : ''}</div>
              <div className="pt-1 border-t border-dashed border-slate-300 text-slate-700">
                <span className="text-[9px] font-bold uppercase block text-slate-500">Ship To</span>
                {[e.deliveryAddress, r.city, e.deliveryPincode].filter(Boolean).join(', ') || 'Address / PIN not recorded'}
              </div>
            </div>
          </div>
        </section>

        {/* 3. Goods Details */}
        <section className="space-y-1.5">
          <h3 className="text-[11px] font-black text-slate-900 uppercase border-b border-slate-300 pb-0.5">3. Goods Details</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border border-slate-400 border-collapse">
              <thead className="bg-slate-100 text-[9px] uppercase font-bold border-b border-slate-400">
                <tr className="divide-x divide-slate-400">
                  <th className="p-1.5">HSN Code</th>
                  <th className="p-1.5">Product Name &amp; Desc.</th>
                  <th className="p-1.5 text-right">Quantity</th>
                  <th className="p-1.5 text-right">Taxable Amt (₹)</th>
                  <th className="p-1.5 text-right">Tax Rate (C+S+I)</th>
                </tr>
              </thead>
              <tbody>
                {items.length > 0 ? (
                  items.map((it, idx) => (
                    <tr key={idx} className="divide-x divide-slate-400 border-b border-slate-300 font-mono">
                      <td className="p-1.5">{it.hsn || '—'}</td>
                      <td className="p-1.5 font-sans font-semibold">{it.description}</td>
                      <td className="p-1.5 text-right">{it.qty} {it.unit}</td>
                      <td className="p-1.5 text-right">{money(it.taxable)}</td>
                      <td className="p-1.5 text-right">{it.cgstRate}% + {it.sgstRate}% + {it.igstRate}%</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="p-2 text-center text-slate-500 font-sans">
                      {e.deliveryChallanNumber ? 'Standalone Delivery Challan — no linked Sales Invoice lines.' : 'No linked invoice item lines found.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-[10px] pt-1">
            {inv && (
              <>
                <span>Tot. Tax&apos;ble Amt: <strong>₹{money(inv.taxableAmount)}</strong></span>
                <span>CGST Amt: <strong>₹{money(inv.cgstAmount)}</strong></span>
                <span>SGST Amt: <strong>₹{money(inv.sgstAmount)}</strong></span>
                <span>IGST Amt: <strong>₹{money(inv.igstAmount)}</strong></span>
              </>
            )}
            <span>Total Consignment Val: <strong>₹{money(e.consignmentValue)}</strong></span>
          </div>
        </section>

        {/* 4. Transportation Details */}
        <section className="space-y-1.5">
          <h3 className="text-[11px] font-black text-slate-900 uppercase border-b border-slate-300 pb-0.5">4. Transportation Details</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div><span className="text-slate-500">Transporter ID &amp; Name:</span> <strong className="font-mono">{[e.transporterId, e.transporterName].filter(Boolean).join(' — ') || '—'}</strong></div>
            <div><span className="text-slate-500">Invoice / Challan Date:</span> <strong className="font-mono">{formatIndianDate(e.invoiceDate)}</strong></div>
          </div>
        </section>

        {/* 5. Vehicle Details */}
        <section className="space-y-1.5">
          <h3 className="text-[11px] font-black text-slate-900 uppercase border-b border-slate-300 pb-0.5">5. Vehicle Details</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border border-slate-400 border-collapse">
              <thead className="bg-slate-100 text-[9px] uppercase font-bold border-b border-slate-400">
                <tr className="divide-x divide-slate-400">
                  <th className="p-1.5">Mode</th>
                  <th className="p-1.5">Vehicle No.</th>
                  <th className="p-1.5">From</th>
                  <th className="p-1.5">Entered Date</th>
                  <th className="p-1.5">Status</th>
                </tr>
              </thead>
              <tbody>
                <tr className="divide-x divide-slate-400 font-mono">
                  <td className="p-1.5 font-sans">Road</td>
                  <td className="p-1.5 font-bold">{e.vehicleNumber || '—'}</td>
                  <td className="p-1.5 font-sans">{c.city || '—'}</td>
                  <td className="p-1.5">{formatIstDateTime(e.validFrom)}</td>
                  <td className="p-1.5 font-sans font-bold">{e.status || 'Active'}</td>
                </tr>
              </tbody>
            </table>
          </div>
          {e.remarks && <div className="text-[10px] text-slate-600 whitespace-pre-line">Remarks: {e.remarks}</div>}
        </section>

        <div className="text-[9px] text-slate-500 border-t border-slate-300 pt-2 text-center">
          ERP summary generated from saved records. For official government verification, scan/verify E-Way Bill #{e.ewayBillNo} on ewaybillgst.gov.in.
        </div>
      </div>
    </div>
  );
}
