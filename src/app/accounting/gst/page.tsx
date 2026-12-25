'use client';

import React, { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Download, FileJson, Scale, Upload } from 'lucide-react';
import { toast } from '../../../context/ToastContext';
import { ApiSettingsTab, DataCheckTab, EInvoiceTab, EwayTab, LogsTab, VerifyTab, fetchFile } from '../../../components/accounting/GstTools';
import {
  CrudTable, DataTable, ErrorBox, FormModal, Loading, MonthPick, PageHeader, Stat, Tabs, act, api, asList, btn, btnPrimary, card, downloadCsv, downloadJson, fmtDate, inr, thisMonth, today, useLoad,
} from '../../../components/accounting/FinKit';

const VALID_TABS = new Set(['summary', 'output', 'input', 'gstr1', 'gstr3b', 'recon', 'datacheck', 'einvoice', 'eway', 'verify', 'apiset', 'logs', 'payments', 'hsn', 'rates']);

function GSTPageContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams?.get('tab') || 'summary';
  const [tab, setTab] = useState(VALID_TABS.has(initialTab) ? initialTab : 'summary');
  const [period, setPeriod] = useState(thisMonth());
  return (
    <div className="p-4 md:p-6 space-y-4 text-[color:var(--crm-text-primary)]">
      <PageHeader title="GST Management" subtitle="Output GST, input credit, returns and payment — all computed from the ledger, so it always agrees with the books.">
        {['summary', 'output', 'input', 'gstr1', 'gstr3b', 'recon', 'einvoice', 'eway'].includes(tab) && <MonthPick value={period} onChange={setPeriod} />}
      </PageHeader>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'summary', label: 'Dashboard & Payment' }, { key: 'output', label: 'Output Register' }, { key: 'input', label: 'Input Register (ITC)' }, { key: 'gstr1', label: 'GSTR-1' },
        { key: 'gstr3b', label: 'GSTR-3B' }, { key: 'recon', label: 'GSTR-2B Reconciliation' }, { key: 'datacheck', label: 'Data Check' }, { key: 'einvoice', label: 'E-Invoice (IRN)' }, { key: 'eway', label: 'E-Way Bill' }, { key: 'verify', label: 'Verify GSTIN / PAN' }, { key: 'apiset', label: 'API Settings' }, { key: 'logs', label: 'Audit Logs' }, { key: 'payments', label: 'GST Payments' }, { key: 'hsn', label: 'HSN / SAC Master' }, { key: 'rates', label: 'GST Rate Master' }]} />
      {tab === 'summary' && <Summary period={period} />}
      {tab === 'output' && <Register kind="gst-output-register" period={period} />}
      {tab === 'input' && <Register kind="gst-input-register" period={period} />}
      {tab === 'gstr1' && <Gstr1 period={period} />}
      {tab === 'gstr3b' && <Gstr3b period={period} />}
      {tab === 'recon' && <Recon period={period} />}
      {tab === 'datacheck' && <DataCheckTab />}
      {tab === 'einvoice' && <EInvoiceTab period={period} />}
      {tab === 'eway' && <EwayTab period={period} />}
      {tab === 'verify' && <VerifyTab />}
      {tab === 'apiset' && <ApiSettingsTab />}
      {tab === 'logs' && <LogsTab />}
      {tab === 'payments' && <Payments />}
      {tab === 'hsn' && (
        <CrudTable path="/hsn-codes" title="HSN / SAC" addLabel="Add" defaults={{ kind: 'Goods', gstRate: 18, status: 'Active' }}
          fields={[{ key: 'code', label: 'HSN / SAC code', required: true }, { key: 'description', label: 'Description', span: 2 }, { key: 'kind', label: 'Type', type: 'select', options: ['Goods', 'SAC'] },
            { key: 'gstRate', label: 'GST rate (%)', type: 'number', required: true }, { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive'] }]}
          cols={[{ key: 'code', label: 'Code' }, { key: 'description', label: 'Description' }, { key: 'kind', label: 'Type' }, { key: 'gstRate', label: 'GST %', right: true }, { key: 'status', label: 'Status' }]} />
      )}
      {tab === 'rates' && (
        <CrudTable path="/taxes" title="GST rate" addLabel="Add" defaults={{ taxType: 'GST Combination', ratePercent: 18, cgstRate: 9, sgstRate: 9, igstRate: 18, status: 'Active' }}
          beforeSave={(v) => ({ ...v, id: v.id || v.taxCode })}
          fields={[{ key: 'taxCode', label: 'Tax code', required: true }, { key: 'taxName', label: 'Name', required: true }, { key: 'taxType', label: 'Type', type: 'select', options: ['GST Combination', 'IGST', 'Exempt', 'Zero rated'] },
            { key: 'ratePercent', label: 'Total rate (%)', type: 'number', required: true }, { key: 'cgstRate', label: 'CGST (%)', type: 'number' }, { key: 'sgstRate', label: 'SGST (%)', type: 'number' },
            { key: 'igstRate', label: 'IGST (%)', type: 'number' }, { key: 'hsnSacCode', label: 'HSN / SAC' }, { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive'] }]}
          cols={[{ key: 'taxCode', label: 'Code' }, { key: 'taxName', label: 'Name' }, { key: 'ratePercent', label: 'Rate %', right: true }, { key: 'cgstRate', label: 'CGST %', right: true }, { key: 'sgstRate', label: 'SGST %', right: true },
            { key: 'igstRate', label: 'IGST %', right: true }, { key: 'status', label: 'Status' }]} />
      )}
    </div>
  );
}

function Summary({ period }: { period: string }) {
  const { data: s, loading, error, reload } = useLoad(() => api.get(`/finance-reports/gst-summary/?period=${period}`), [period]);
  const [pay, setPay] = useState(false);
  if (loading) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const lp = s.ledgerPosition;
  const settle = async (v: any) => {
    const r = await act(() => api.post('/gst-payments/settle/', { period, challan_no: v.challanNo, bank_name: v.bankName, payment_date: v.paymentDate, force: v.force }), (x: any) => `${x.paymentNo} posted - cash paid ₹ ${inr(x.cashPaid)}`);
    if (r) { setPay(false); reload(); }
  };
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Output GST (sales)" value={`₹ ${inr(s.outputGst.net)}`} sub={`${s.invoices.sales} invoices${s.outputGst.creditNoteTax ? ` · credit notes −${inr(s.outputGst.creditNoteTax)}` : ''}`} />
        <Stat label="Input GST / ITC (purchase)" value={`₹ ${inr(s.inputGst.net)}`} sub={`${s.invoices.purchase} bills`} />
        <Stat label="Net GST payable (month)" value={`₹ ${inr(s.netPayable)}`} tone={s.netPayable > 0 ? 'bad' : 'good'} sub={`CGST ${inr(s.cgstPayable)} · SGST ${inr(s.sgstPayable)}`} />
        <Stat label="Cash to pay now (ledger, after set-off)" value={`₹ ${inr(lp.cashTotal)}`} tone={lp.cashTotal > 0 ? 'warn' : 'good'} sub={s.settled ? 'This month was settled' : 'Not settled yet'} />
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        <div className={`${card} p-4`}>
          <h3 className="text-sm font-extrabold mb-2">Ledger position up to month end</h3>
          <DataTable rows={['CGST', 'SGST', 'IGST'].map((h) => ({ id: h, head: h, out: lp.output[h], inp: lp.input[h], used: lp.creditUsed[h], cash: lp.cashPayable[h] }))}
            cols={[{ key: 'head', label: 'Head' }, { key: 'out', label: 'Output (Cr)', money: true }, { key: 'inp', label: 'Input credit (Dr)', money: true }, { key: 'used', label: 'Credit used', money: true }, { key: 'cash', label: 'Cash payable', money: true }]} />
          <p className="text-[11px] text-slate-500 mt-2">Set-off order: IGST credit → IGST, CGST, SGST · CGST credit → CGST, then IGST · SGST credit → SGST, then IGST.</p>
        </div>
        <div className={`${card} p-4`}>
          <h3 className="text-sm font-extrabold mb-2">Which tax applies</h3>
          <DataTable rows={s.transactionTypes.map((t: any, i: number) => ({ id: i, ...t }))} cols={[{ key: 'route', label: 'Transaction' }, { key: 'tax', label: 'Tax type' }]} />
        </div>
      </div>
      <div className="flex justify-end"><button className={btnPrimary} onClick={() => setPay(true)}><Scale className="w-3.5 h-3.5" /> Set off ITC &amp; record GST payment</button></div>
      {pay && <FormModal title={`GST payment for ${period}`} onClose={() => setPay(false)} onSubmit={settle} submitLabel="Post payment" initial={{ paymentDate: today(), force: false }}
        fields={[{ key: 'paymentDate', label: 'Payment date', type: 'date' }, { key: 'challanNo', label: 'Challan (CPIN) no.', required: true }, { key: 'bankName', label: 'Bank paid from' },
          { key: 'force', label: 'Settle again', type: 'checkbox', hint: 'Only if this month was already settled and you need a second payment' }]} />}
    </div>
  );
}

function Register({ kind, period }: { kind: string; period: string }) {
  const { data, loading, error, reload } = useLoad(() => api.get(`/finance-reports/${kind}/?period=${period}`), [kind, period]);
  if (loading) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const out = kind === 'gst-output-register';
  const cols = [{ key: 'invoiceNo', label: 'Invoice' }, { key: 'date', label: 'Date', render: (r: any) => fmtDate(r.date) }, { key: 'party', label: out ? 'Customer' : 'Supplier' }, { key: 'gstin', label: 'GSTIN' },
    ...(out ? [{ key: 'type', label: 'Type' }] : [{ key: 'vendorInvoice', label: 'Vendor invoice' }]),
    { key: 'taxable', label: 'Taxable', money: true }, { key: 'cgst', label: 'CGST', money: true }, { key: 'sgst', label: 'SGST', money: true }, { key: 'igst', label: 'IGST', money: true }, { key: 'total', label: 'Total', money: true }];
  return (
    <div className="space-y-2">
      <div className="flex justify-end"><button className={btn} onClick={() => downloadCsv(`${kind}-${period}.csv`, [cols.map((c) => c.label), ...data.rows.map((r: any) => cols.map((c) => r[c.key]))])}><Download className="w-3.5 h-3.5" /> CSV</button></div>
      <DataTable rows={data.rows} cols={cols} footer={data.totals} empty={`No ${out ? 'sales' : 'purchase'} invoices in ${period}.`} />
    </div>
  );
}

function Gstr1({ period }: { period: string }) {
  const { data, loading, error, reload } = useLoad(() => api.get(`/finance-reports/gstr1/?period=${period}`), [period]);
  if (loading) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const cols = [{ key: 'invoiceNo', label: 'Invoice' }, { key: 'date', label: 'Date', render: (r: any) => fmtDate(r.date) }, { key: 'party', label: 'Party' }, { key: 'gstin', label: 'GSTIN' }, { key: 'placeOfSupply', label: 'Place of supply' },
    { key: 'taxable', label: 'Taxable', money: true }, { key: 'cgst', label: 'CGST', money: true }, { key: 'sgst', label: 'SGST', money: true }, { key: 'igst', label: 'IGST', money: true }, { key: 'total', label: 'Invoice value', money: true }];
  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center"><p className="text-xs text-slate-500">Outward supplies of {period}. Verify with your CA before filing on the GST portal.</p>
        <button className={btn} onClick={() => fetchFile(`/gst-tools/return/gstr1/?period=${period}`, `GSTR1-${period}.json`)}><FileJson className="w-3.5 h-3.5" /> Download file for GST portal</button></div>
      <h3 className="text-sm font-extrabold">B2B (registered customers)</h3><DataTable rows={data.b2b} cols={cols} footer={data.b2bTotals} empty="No B2B invoices." />
      <h3 className="text-sm font-extrabold">B2C (unregistered customers)</h3><DataTable rows={data.b2c} cols={cols} footer={data.b2cTotals} empty="No B2C invoices." />
      <h3 className="text-sm font-extrabold">HSN-wise summary</h3><DataTable rows={data.hsn.map((h: any) => ({ id: h.hsn, ...h }))} cols={[{ key: 'hsn', label: 'HSN / SAC' }, { key: 'qty', label: 'Quantity', right: true }, { key: 'taxable', label: 'Taxable value', money: true }]} />
    </div>
  );
}

function Gstr3b({ period }: { period: string }) {
  const { data: d, loading, error, reload } = useLoad(() => api.get(`/finance-reports/gstr3b/?period=${period}`), [period]);
  if (loading) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center"><p className="text-xs text-slate-500">{d.note}</p><button className={btn} onClick={() => fetchFile(`/gst-tools/return/gstr3b/?period=${period}`, `GSTR3B-${period}.json`)}><FileJson className="w-3.5 h-3.5" /> Download file for GST portal</button></div>
      <h3 className="text-sm font-extrabold">3.1 Outward supplies</h3>
      <DataTable rows={[{ id: 1, ...d.table31 }]} cols={[{ key: 'outwardTaxable', label: 'Taxable value', money: true }, { key: 'igst', label: 'IGST', money: true }, { key: 'cgst', label: 'CGST', money: true }, { key: 'sgst', label: 'SGST', money: true }]} />
      <h3 className="text-sm font-extrabold">4. Eligible ITC</h3>
      <DataTable rows={[{ id: 1, ...d.table4.itcAvailable, reversed: d.table4.itcReversed }]} cols={[{ key: 'igst', label: 'IGST', money: true }, { key: 'cgst', label: 'CGST', money: true }, { key: 'sgst', label: 'SGST', money: true }, { key: 'reversed', label: 'ITC reversed (debit notes)', money: true }]} />
      <h3 className="text-sm font-extrabold">6. Payment of tax (after set-off)</h3>
      <DataTable rows={['igst', 'cgst', 'sgst'].map((h) => ({ id: h, head: h.toUpperCase(), used: d.table6.creditUsed[h.toUpperCase()], cash: d.table6.cashPayable[h.toUpperCase()] }))}
        cols={[{ key: 'head', label: 'Head' }, { key: 'used', label: 'Paid through ITC', money: true }, { key: 'cash', label: 'Paid in cash', money: true }]} />
      <Stat label="Net GST payable for the month" value={`₹ ${inr(d.netPayable)}`} tone={d.netPayable > 0 ? 'bad' : 'good'} />
    </div>
  );
}

/** Upload the GSTR-2B (CSV: gstin, invoice no, taxable, igst, cgst, sgst) and compare it with the purchase bills in the books. */
function Recon({ period }: { period: string }) {
  const { data, loading, error, reload } = useLoad(() => api.get(`/finance-reports/gst-input-register/?period=${period}`), [period]);
  const [rows, setRows] = useState<any[]>([]);
  const parse = (text: string) => {
    const lines = text.split(/\r?\n/).filter(Boolean).map((l) => l.split(',').map((x) => x.replace(/^"|"$/g, '').trim()));
    const head = lines[0].map((h) => h.toLowerCase());
    const col = (names: string[]) => head.findIndex((h) => names.some((n) => h.includes(n)));
    const ix = { gstin: col(['gstin']), no: col(['invoice no', 'invoice number', 'inv no', 'invoice']), tax: col(['taxable']), igst: col(['igst']), cgst: col(['cgst', 'central']), sgst: col(['sgst', 'state']) };
    if (ix.no < 0) return toast.error('The file needs an "Invoice no" column.');
    setRows(lines.slice(1).map((c) => ({ gstin: c[ix.gstin] || '', invoice: c[ix.no] || '', taxable: Number(c[ix.tax] || 0), igst: Number(c[ix.igst] || 0), cgst: Number(c[ix.cgst] || 0), sgst: Number(c[ix.sgst] || 0) })));
  };
  const result = useMemo(() => {
    if (!rows.length || !data) return null;
    const books = data.rows as any[];
    const key = (g: string, n: string) => `${g.toUpperCase()}|${n.toUpperCase()}`;
    const bookMap = new Map(books.map((b) => [key(b.gstin, b.vendorInvoice || b.invoiceNo), b]));
    const out: any[] = [];
    const seen = new Set<string>();
    rows.forEach((r) => {
      const b = bookMap.get(key(r.gstin, r.invoice));
      seen.add(key(r.gstin, r.invoice));
      if (!b) out.push({ ...r, status: 'In GSTR-2B, not in books', diff: r.cgst + r.sgst + r.igst });
      else {
        const diff = Math.abs(b.cgst + b.sgst + b.igst - (r.cgst + r.sgst + r.igst)) + Math.abs(b.taxable - r.taxable);
        out.push({ ...r, status: diff < 1 ? 'Matched' : 'Amount mismatch', diff, booksTax: b.cgst + b.sgst + b.igst });
      }
    });
    books.forEach((b) => { if (!seen.has(key(b.gstin, b.vendorInvoice || b.invoiceNo))) out.push({ gstin: b.gstin, invoice: b.vendorInvoice || b.invoiceNo, taxable: b.taxable, cgst: b.cgst, sgst: b.sgst, igst: b.igst, status: 'In books, not in GSTR-2B', diff: b.cgst + b.sgst + b.igst }); });
    return out;
  }, [rows, data]);
  if (loading) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const count = (s: string) => (result || []).filter((r) => r.status === s).length;
  return (
    <div className="space-y-3">
      <div className={`${card} p-4 space-y-2`}>
        <h3 className="text-sm font-extrabold">Purchase register vs GSTR-2B</h3>
        <p className="text-[11px] text-slate-500">Upload the GSTR-2B as CSV with columns: GSTIN, Invoice no, Taxable value, IGST, CGST, SGST. It is matched with the {data.rows.length} purchase bills of {period} (by supplier GSTIN and the supplier’s invoice number).</p>
        <label className={`${btnPrimary} w-fit`}><Upload className="w-3.5 h-3.5" /> Choose GSTR-2B CSV<input type="file" accept=".csv,text/csv" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) parse(await f.text()); e.target.value = ''; }} /></label>
      </div>
      {result && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3"><Stat label="Matched" value={count('Matched')} tone="good" /><Stat label="Amount mismatch" value={count('Amount mismatch')} tone="warn" />
            <Stat label="In 2B, not in books" value={count('In GSTR-2B, not in books')} tone="bad" /><Stat label="In books, not in 2B" value={count('In books, not in GSTR-2B')} tone="bad" /></div>
          <DataTable rows={result} cols={[{ key: 'gstin', label: 'Supplier GSTIN' }, { key: 'invoice', label: 'Invoice no.' }, { key: 'taxable', label: 'Taxable', money: true }, { key: 'cgst', label: 'CGST', money: true }, { key: 'sgst', label: 'SGST', money: true },
            { key: 'igst', label: 'IGST', money: true }, { key: 'diff', label: 'Difference', money: true }, { key: 'status', label: 'Status' }]} />
        </>
      )}
    </div>
  );
}

function Payments() {
  const { data, loading, error, reload } = useLoad(() => api.get('/finance-reports/gst-payments/'), []);
  if (loading) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  return <DataTable rows={data.rows.map((r: any) => ({ id: r.paymentNo, ...r }))} empty="No GST payments recorded yet." cols={[{ key: 'paymentNo', label: 'No.' }, { key: 'period', label: 'Period' }, { key: 'date', label: 'Paid on', render: (r: any) => fmtDate(r.date) },
    { key: 'itcUsed', label: 'ITC used', money: true }, { key: 'cash', label: 'Cash paid', money: true }, { key: 'challan', label: 'Challan' }, { key: 'bank', label: 'Bank' }]} />;
}

export default function GSTPage() {
  return (
    <Suspense fallback={<Loading />}>
      <GSTPageContent />
    </Suspense>
  );
}
