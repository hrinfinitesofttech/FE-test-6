'use client';

import React, { useState } from 'react';
import { Link2, Wand2 } from 'lucide-react';
import { request } from '../../../lib/apiClient';
import { DataTable, ErrorBox, FormModal, Loading, PageHeader, Stat, Tabs, act, api, asList, btn, btnPrimary, fmtDate, inr, useLoad } from '../../../components/accounting/FinKit';

/** Customer advances (money received before the invoice) and vendor advances (paid before the bill), and their adjustment. */
export default function AdvancesPage() {
  const [kind, setKind] = useState<'customer' | 'vendor'>('customer');
  const [adj, setAdj] = useState<any>(null);
  const adv = useLoad(() => api.get('/advances/'), []);
  const inv = useLoad(async () => ({ sales: asList(await request<any>('/sales-invoices/', {}, true)), purchase: asList(await request<any>('/purchase-invoices/', {}, true)) }), []);
  if (adv.loading || inv.loading) return <div className="p-6"><Loading /></div>;
  if (adv.error) return <div className="p-6"><ErrorBox msg={adv.error} retry={adv.reload} /></div>;
  const rows = (adv.data as any[]).filter((a) => a.kind === kind);
  const open = (list: any[], party: string, partyId: string) => list.filter((i) => (i.customerName === party || i.supplierName === party || String(i.customerId || i.supplierId) === String(partyId)) && Number(i.outstandingAmount ?? Number(i.grandTotal) - Number(i.paidAmount || 0)) > 0 && !['Draft', 'Cancelled'].includes(i.status));
  const invoices = adj ? open(kind === 'customer' ? inv.data!.sales : inv.data!.purchase, adj.party, adj.partyId) : [];
  const autoApply = async (a: any) => {
    const list = open(kind === 'customer' ? inv.data!.sales : inv.data!.purchase, a.party, a.partyId);
    if (!list.length) return act(async () => { throw new Error(`No open ${kind === 'customer' ? 'invoice' : 'bill'} for ${a.party}.`); });
    const first = list.sort((x, y) => String(x.invoiceDate).localeCompare(String(y.invoiceDate)))[0];
    if (await act(() => api.post('/advances/auto-apply/', { kind, invoiceNumber: first.invoiceNumber }), (x: any) => `Adjusted ₹ ${inr(x.total)} against ${first.invoiceNumber}`)) adv.reload();
  };
  return (
    <div className="p-4 md:p-6 space-y-4 text-[color:var(--crm-text-primary)]">
      <PageHeader title="Advances & Adjustment" subtitle="An advance is a liability (customer) or an asset (vendor) until it is adjusted against the invoice. Adjusting never touches the bank - it only moves the balance." />
      <Tabs value={kind} onChange={(k) => setKind(k as any)} tabs={[{ key: 'customer', label: 'Customer advances', badge: (adv.data as any[]).filter((a) => a.kind === 'customer').length }, { key: 'vendor', label: 'Vendor advances', badge: (adv.data as any[]).filter((a) => a.kind === 'vendor').length }]} />
      <div className="grid grid-cols-2 gap-3"><Stat label={`Open ${kind} advances`} value={`₹ ${inr(rows.reduce((a, r) => a + r.balance, 0))}`} /><Stat label="Receipts / payments with balance" value={rows.length} /></div>
      <DataTable rows={rows} empty={`No unadjusted ${kind} advance. A ${kind === 'customer' ? 'receipt' : 'payment'} without an invoice reference becomes an advance.`}
        cols={[{ key: 'number', label: kind === 'customer' ? 'Receipt' : 'Payment' }, { key: 'date', label: 'Date', render: (r) => fmtDate(r.date) }, { key: 'party', label: kind === 'customer' ? 'Customer' : 'Supplier' }, { key: 'reference', label: 'Reference' },
          { key: 'amount', label: 'Amount', money: true }, { key: 'balance', label: 'Unadjusted', money: true },
          { key: 'act', label: '', render: (r) => <span className="inline-flex gap-1"><button className={btnPrimary} onClick={() => setAdj(r)}><Link2 className="w-3 h-3" /> Adjust</button><button className={btn} onClick={() => autoApply(r)} title="Apply to the oldest open invoice"><Wand2 className="w-3 h-3" /> Auto</button></span> }]} />
      {adj && (
        <FormModal title={`Adjust ${adj.number} (₹ ${inr(adj.balance)} available)`} initial={{ amount: adj.balance }} submitLabel="Adjust" onClose={() => setAdj(null)}
          fields={[{ key: 'invoiceNumber', label: kind === 'customer' ? 'Against invoice' : 'Against bill', type: 'select', required: true, span: 2,
            options: invoices.map((i) => ({ value: i.invoiceNumber, label: `${i.invoiceNumber} · outstanding ₹ ${inr(i.outstandingAmount ?? Number(i.grandTotal) - Number(i.paidAmount || 0))}` })) },
            { key: 'amount', label: 'Amount to adjust (₹)', type: 'number', required: true, hint: invoices.length ? '' : 'There is no open invoice for this party yet.' }]}
          onSubmit={async (v) => { if (await act(() => api.post('/advances/', { kind, id: adj.id, invoiceNumber: v.invoiceNumber, amount: Number(v.amount) }), (x: any) => `Adjusted (voucher ${x.voucherNo})`)) { setAdj(null); adv.reload(); inv.reload(); } }} />
      )}
    </div>
  );
}
