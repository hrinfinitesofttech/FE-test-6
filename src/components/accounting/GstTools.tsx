'use client';

/** Free GST helpers: e-invoice file, e-way bill file, GSTIN / PAN check and the integration (API) settings. */
import React, { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Download, ExternalLink, FileJson, History, PlugZap, Printer, QrCode, RefreshCw, ShieldCheck, Truck, XCircle, Zap } from 'lucide-react';
import { toast } from '../../context/ToastContext';
import { printContent } from '@/lib/printUtils';
import { formatIstDateTime } from '@/lib/amountInWords';
import { EWayBillPrintView, TaxInvoicePrintView } from './GstDocumentPrint';
import {
  DataTable, ErrorBox, FormModal, Loading, Stat, act, api, btn, btnPrimary, card, downloadJson, errText, fmtDate, inputCls, inr, today, useLoad,
} from './FinKit';
import { NumInput } from '@/components/ui/NumInput';

const PORTAL = {
  einvoice: 'https://einvoice1.gst.gov.in',
  eway: 'https://ewaybillgst.gov.in',
  gstin: 'https://services.gst.gov.in/services/searchtp',
  pan: 'https://eportal.incometax.gov.in/iec/foservices/#/pre-login/verifyYourPAN',
};

const Mode = ({ mode, sandbox }: { mode: string; sandbox?: boolean }) => (
  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${mode === 'api' ? 'bg-blue-50 text-blue-700' : 'bg-emerald-50 text-emerald-700'}`}>{mode === 'api' ? `API${sandbox ? ' - SANDBOX (test)' : ' - LIVE'}` : 'Manual - free, no API charge'}</span>
);

const CANCEL_REASONS = [{ value: '1', label: 'Duplicate' }, { value: '2', label: 'Data entry mistake' }, { value: '3', label: 'Order cancelled' }, { value: '4', label: 'Other' }];

const TRANSPORT_FIELDS = [
  { key: 'vehicleNo', label: 'Vehicle number', placeholder: 'GJ06AX4471', hint: 'Vehicle number or Transporter ID is needed.' },
  { key: 'distanceKm', label: 'Distance (km)', type: 'number' as const, hint: '0 = the portal works it out from the pincodes.' },
  { key: 'transporterId', label: 'Transporter ID (GSTIN)' }, { key: 'transporterName', label: 'Transporter name' },
  { key: 'docNo', label: 'LR / transport doc no.' }, { key: 'docDate', label: 'LR date', type: 'date' as const },
];

const ddmmyyyy = (d?: string) => (d ? d.split('-').reverse().join('/') : '');

/** Sends one invoice's e-way bill request (API mode, invoice must have an IRN). */
export async function generateEway(invoiceNo: string, t: any) {
  return act(() => api.post('/gst-tools/eway/generate/', { invoice_number: invoiceNo, transport: { mode: '1', vehicle_no: t.vehicleNo, distance_km: t.distanceKm ?? 0, transporter_id: t.transporterId, transporter_name: t.transporterName, doc_no: t.docNo, doc_date: ddmmyyyy(t.docDate) } }),
    (x: any) => `E-way bill ${x.ewayBillNo} generated`);
}

/** IRN, Ack No and the signed QR of one invoice, ready to print. */
function EInvoiceDetail({ invoiceNo, onClose }: { invoiceNo: string; onClose: () => void }) {
  const { data, loading, error, reload } = useLoad(() => api.get(`/gst-tools/einvoice/${encodeURIComponent(invoiceNo)}/detail/`), [invoiceNo]);
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={`E-invoice ${invoiceNo}`} onClick={onClose}>
      <div className={`${card} bg-white w-full max-w-lg p-5 space-y-3 text-xs`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between"><h2 className="font-extrabold text-sm">E-invoice - {invoiceNo}</h2><button className={btn} onClick={onClose}>Close</button></div>
        {loading ? <Loading /> : error ? <ErrorBox msg={error} retry={reload} /> : (
          <>
            <div className="grid grid-cols-[90px_1fr] gap-y-1.5">
              <span className="text-slate-500">IRN</span><b className="font-mono break-all">{data.irn}</b>
              <span className="text-slate-500">Ack No.</span><b>{data.ackNo || '—'}</b>
              <span className="text-slate-500">Ack date</span><b>{data.ackDate ? new Date(data.ackDate).toLocaleString('en-IN') : '—'}</b>
              <span className="text-slate-500">Status</span><b className={data.status === 'Cancelled' ? 'text-rose-700' : 'text-emerald-700'}>{data.status}</b>
              {data.ewayBillNo && (<><span className="text-slate-500">E-way bill</span><b className="font-mono">{data.ewayBillNo}</b></>)}
            </div>
            {data.qrCodeImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`data:image/png;base64,${data.qrCodeImage}`} alt={`E-invoice QR code of ${invoiceNo}`} className="w-44 h-44 mx-auto border rounded-lg" />
            ) : data.signedQrCode ? (
              <p className="text-slate-500">The signed QR text is saved; the QR picture was not sent by the provider. Press Refresh to ask the portal again.</p>
            ) : <p className="text-slate-500">No QR saved (IRN was recorded by hand).</p>}
            <button className={btn} onClick={async () => { if (await act(() => api.get(`/gst-tools/einvoice/${encodeURIComponent(invoiceNo)}/detail/?refresh=1`), 'Refreshed from the portal')) reload(); }}>Refresh from portal</button>
          </>
        )}
      </div>
    </div>
  );
}

export async function fetchFile(path: string, name: string, method: 'GET' | 'POST' = 'GET', body?: any) {
  try {
    const data = method === 'GET' ? await api.get(path) : await api.post(path, body);
    downloadJson(name, data);
    toast.success(`${name} downloaded`);
    return data;
  } catch (e: any) {
    const probs = e?.data?.problems;
    if (probs) {
      const list = Array.isArray(probs) ? probs : Object.entries(probs).map(([k, v]: any) => `${k}: ${v.join('; ')}`);
      toast.error(`${e.data.error || 'Not ready'}\n- ${list.slice(0, 4).join('\n- ')}`);
    } else toast.error(errText(e));
    return null;
  }
}

const actBtn = 'px-2 py-1 rounded-lg border border-slate-200 text-[10px] font-bold hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap';
const actBtnPrimary = 'px-2 py-1 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap';

function PrintModal({ title, printId, fileTitle, onClose, loader, render }: { title: string; printId: string; fileTitle: string; onClose: () => void; loader: () => Promise<any>; render: (data: any) => React.ReactNode }) {
  const { data, loading, error, reload } = useLoad(loader, [fileTitle]);
  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto p-5 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 print:hidden">
          <h2 className="font-extrabold text-sm">{title}</h2>
          <span className="inline-flex gap-2">
            {data && <button className={btnPrimary} onClick={() => printContent(printId, { title: fileTitle })}><Printer className="w-3.5 h-3.5" /> Print / Save PDF</button>}
            <button className={btn} onClick={onClose}>Close</button>
          </span>
        </div>
        {loading ? <Loading /> : error ? <ErrorBox msg={error} retry={reload} /> : render(data)}
      </div>
    </div>
  );
}

// ======================================================================================= e-invoice
export function EInvoiceTab({ period }: { period: string }) {
  const { data, loading, error, reload } = useLoad(() => api.get(`/gst-tools/einvoice/?period=${period}`), [period]);
  const [rec, setRec] = useState<any>(null);
  const [open, setOpen] = useState<string>('');
  const [busy, setBusy] = useState('');
  const [detail, setDetail] = useState('');
  const [printInv, setPrintInv] = useState('');
  const [cancel, setCancel] = useState<any>(null);
  const [eway, setEway] = useState<any>(null);
  if (loading) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const s = data.settings;
  const rows = data.rows as any[];
  const api_ = s.einvoiceMode === 'api';
  const generate = async (r: any) => {
    setBusy(r.invoiceNo);
    const x = await act(() => api.post(`/gst-tools/einvoice/${encodeURIComponent(r.invoiceNo)}/generate/`, {}), (y: any) => `IRN generated for ${r.invoiceNo}${y.duplicate ? (y.reconciled ? ' (recovered after timeout)' : ' (already registered - fetched)') : ''}`);
    setBusy('');
    if (x) reload();
  };
  const reconcile = async (r: any) => {
    setBusy(r.invoiceNo);
    const x = await act(() => api.post(`/gst-tools/einvoice/${encodeURIComponent(r.invoiceNo)}/reconcile/`, {}), (y: any) => (y.found ? `IRN synced for ${r.invoiceNo} (${y.status})` : `No IRN found on IRP for ${r.invoiceNo}`));
    setBusy('');
    if (x) reload();
  };
  return (
    <div className="space-y-3">
      <div className={`${card} p-4 text-xs space-y-1`}>
        <div className="flex flex-wrap items-center gap-2"><b className="text-sm">E-invoice (IRN)</b><Mode mode={s.einvoiceMode} sandbox={s.sandbox} /></div>
        {api_ && <p><b>API mode:</b> press <b>Generate IRN</b> on an invoice - the IRN, Ack No and QR are saved on it at once.{s.sandbox && <b className="text-amber-700"> Sandbox is on: nothing is registered with the government.</b>}</p>}
        {!s.einvoiceRequired && <p className="text-amber-800">Turnover is set to ₹{s.einvoiceTurnoverCr} Cr (₹5 Cr or less): e-invoice is not mandatory. Change it in API Settings if that is not right.</p>}
        <p className={api_ ? 'text-slate-500' : ''}><b>{api_ ? 'Without API' : 'How (free)'}:</b> download the file below → e-invoice portal ({' '}<a className="underline text-blue-700" href={PORTAL.einvoice} target="_blank" rel="noreferrer">einvoice1.gst.gov.in</a>) → Bulk Generation → upload → download the result → click <b>Record IRN</b> on the invoice. The IRN and Ack No are then saved on the invoice.</p>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3"><Stat label="B2B invoices without IRN" value={data.pending} tone={data.pending ? 'warn' : 'good'} /><Stat label="Ready to upload" value={data.ready} tone="good" />
        <Stat label="Need correction first" value={data.withProblems} tone={data.withProblems ? 'bad' : 'good'} /><Stat label="Invoices this month" value={rows.length} /></div>
      <div className="flex justify-end"><button className={btnPrimary} disabled={!data.ready} onClick={() => fetchFile(`/gst-tools/einvoice-bulk/?period=${period}`, `einvoice-${period}.json`)}><Download className="w-3.5 h-3.5" /> Download file for all ready invoices ({data.ready})</button></div>
      <DataTable rows={rows.map((r) => ({ id: r.invoiceNo, ...r }))} empty="No invoices this month."
        cols={[{ key: 'invoiceNo', label: 'Invoice' }, { key: 'date', label: 'Date', render: (r) => fmtDate(r.date) }, { key: 'customer', label: 'Customer' }, { key: 'gstin', label: 'GSTIN' }, { key: 'value', label: 'Value', money: true },
          { key: 'status', label: 'E-invoice', render: (r) => (r.status === 'Cancelled' ? <span className="text-rose-700 font-bold inline-flex items-center gap-1"><XCircle className="w-3 h-3" /> Cancelled</span> : r.irn ? <span className="text-emerald-700 font-bold inline-flex items-center gap-1" title={r.irn}><CheckCircle2 className="w-3 h-3" /> {r.hasQr ? (s.sandbox ? 'Sandbox' : 'API') : 'Manual'} · {r.irn.slice(0, 8)}…</span>
            : r.problems.length ? <button className="text-rose-700 font-bold inline-flex items-center gap-1 cursor-pointer" onClick={() => setOpen(open === r.invoiceNo ? '' : r.invoiceNo)}><AlertTriangle className="w-3 h-3" /> {r.problems.length} to fix</button>
            : <span className={r.required ? 'text-amber-700 font-bold' : 'text-slate-400'}>{r.status}</span>) },
          { key: 'act', label: '', render: (r) => (!r.required ? null : (
            <span className="inline-flex flex-wrap gap-1">
              {!r.irn && api_ && <button className={actBtnPrimary} disabled={!!r.problems.length || !!busy} onClick={() => generate(r)}><Zap className="w-3 h-3" /> {busy === r.invoiceNo ? 'Generating…' : 'Generate IRN'}</button>}
              {api_ && <button className={actBtn} disabled={!!busy} onClick={() => reconcile(r)} title="Check IRP status without generating a duplicate"><RefreshCw className="w-3 h-3" /> Check</button>}
              {!r.irn && <button className={actBtn} disabled={!!r.problems.length} onClick={() => fetchFile(`/gst-tools/einvoice/${encodeURIComponent(r.invoiceNo)}/json/`, `einvoice-${r.invoiceNo}.json`)}><FileJson className="w-3 h-3" /> JSON</button>}
              {!r.irn && !api_ && <button className={actBtnPrimary} onClick={() => setRec(r)}>Record IRN</button>}
              {r.irn && <button className={actBtn} onClick={() => setDetail(r.invoiceNo)}><QrCode className="w-3 h-3" /> IRN / QR</button>}
              <button className={actBtn} onClick={() => setPrintInv(r.invoiceNo)}><Printer className="w-3 h-3" /> Print</button>
              {r.irn && r.status !== 'Cancelled' && api_ && s.ewayMode === 'api' && !r.ewayBillNo && <button className={actBtn} onClick={() => setEway(r)}><Truck className="w-3 h-3" /> E-way bill</button>}
              {r.irn && r.status !== 'Cancelled' && <button className={actBtn} onClick={() => setCancel(r)}><XCircle className="w-3 h-3" /> Cancel</button>}
            </span>)) }]} />
      {open && (
        <div className={`${card} p-3 text-xs bg-rose-50 border-rose-200`}><b>{open} - fix these first:</b>
          <ul className="list-disc pl-5 mt-1 space-y-0.5">{rows.find((r) => r.invoiceNo === open)?.problems.map((p: string, i: number) => <li key={i}>{p}</li>)}</ul></div>
      )}
      {rec && <FormModal title={`Record IRN - ${rec.invoiceNo}`} initial={{ ackDate: today() }} submitLabel="Save IRN" onClose={() => setRec(null)}
        fields={[{ key: 'irn', label: 'IRN (64 characters)', required: true, span: 2, hint: 'Copy it from the portal result / e-invoice PDF.' }, { key: 'ackNo', label: 'Ack No.' }, { key: 'ackDate', label: 'Ack date', type: 'date' }]}
        onSubmit={async (v) => { if (await act(() => api.post(`/gst-tools/einvoice/${encodeURIComponent(rec.invoiceNo)}/record/`, { irn: v.irn, ack_no: v.ackNo, ack_date: v.ackDate }), 'IRN saved on the invoice')) { setRec(null); reload(); } }} />}
      {detail && <EInvoiceDetail invoiceNo={detail} onClose={() => setDetail('')} />}
      {printInv && <PrintModal title={`Tax Invoice / e-Invoice — ${printInv}`} printId="printable-sales-invoice" fileTitle={`Invoice_${printInv}`} onClose={() => setPrintInv('')}
        loader={() => api.get(`/gst-tools/einvoice/${encodeURIComponent(printInv)}/document/`)} render={(doc) => <TaxInvoicePrintView doc={doc} />} />}
      {cancel && <FormModal title={`Cancel e-invoice - ${cancel.invoiceNo}`} initial={{ reason: '2', remark: '' }} submitLabel={api_ ? 'Cancel IRN on the portal' : 'Mark cancelled'} onClose={() => setCancel(null)}
        fields={[{ key: 'reason', label: 'Reason', type: 'select', options: CANCEL_REASONS, required: true }, { key: 'remark', label: 'Remark', required: true, span: 2,
          hint: api_ ? 'The portal allows cancelling only within 24 hours of the IRN. An active e-way bill must be cancelled first.' : 'Cancel it on the e-invoice portal first; this only marks it here.' }]}
        onSubmit={async (v) => { if (await act(() => api.post(`/gst-tools/einvoice/${encodeURIComponent(cancel.invoiceNo)}/cancel/`, v), 'E-invoice cancelled')) { setCancel(null); reload(); } }} />}
      {eway && <FormModal title={`E-way bill - ${eway.invoiceNo}`} initial={{ distanceKm: '', docDate: today() }} submitLabel="Generate e-way bill" onClose={() => setEway(null)} fields={TRANSPORT_FIELDS}
        onSubmit={async (v) => { if (await generateEway(eway.invoiceNo, v)) { setEway(null); reload(); } }} />}
    </div>
  );
}

// ======================================================================================= e-way bill
export function EwayTab({ period }: { period: string }) {
  const { data, loading, error, reload } = useLoad(() => api.get(`/gst-tools/eway/?period=${period}`), [period]);
  const [sel, setSel] = useState<string[]>([]);
  const [t, setT] = useState<any>({ mode: '1', vehicleNo: '', distanceKm: '', transporterId: '', transporterName: '' });
  const [rec, setRec] = useState<any>(null);
  const [upd, setUpd] = useState<any>(null);
  const [cancel, setCancel] = useState<any>(null);
  const [printEwb, setPrintEwb] = useState('');
  if (loading) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const rows = data.rows as any[];
  const todo = rows.filter((r) => r.required && (!r.ewayBillNo || r.ewbStatus === 'Cancelled'));
  return (
    <div className="space-y-3">
      <div className={`${card} p-4 text-xs space-y-1`}>
        <div className="flex flex-wrap items-center gap-2"><b className="text-sm">E-way bill</b><Mode mode={data.mode} sandbox={data.sandbox} /></div>
        {data.mode === 'api' && <p><b>API mode:</b> fill the vehicle details below and press <b>Generate</b> on an invoice that has an IRN. Invoices without an IRN still use the file.</p>}
        <p>Needed when the goods on the vehicle are worth more than <b>₹{inr(data.threshold)}</b>. {data.note}</p>
        <p><b>How (free):</b> tick the invoices on one vehicle, fill the vehicle details, download the file → e-way bill portal ({' '}<a className="underline text-blue-700" href={PORTAL.eway} target="_blank" rel="noreferrer">ewaybillgst.gov.in</a>) → Bulk Generation → upload → note the 12-digit numbers → click <b>Record</b>.</p>
      </div>
      <div className={`${card} p-3 grid grid-cols-2 md:grid-cols-5 gap-2 items-end`}>
        <label className="text-xs font-semibold"><span>Vehicle number</span><input className={`${inputCls} mt-1`} value={t.vehicleNo} onChange={(e) => setT({ ...t, vehicleNo: e.target.value.toUpperCase() })} placeholder="GJ06AX4471" /></label>
        <label className="text-xs font-semibold"><span>Distance (km)</span><NumInput type="number" className={`${inputCls} mt-1`} value={t.distanceKm} onChange={(e) => setT({ ...t, distanceKm: e.target.value })} /></label>
        <label className="text-xs font-semibold"><span>Transporter ID (GSTIN)</span><input className={`${inputCls} mt-1`} value={t.transporterId} onChange={(e) => setT({ ...t, transporterId: e.target.value.toUpperCase() })} /></label>
        <label className="text-xs font-semibold"><span>Transporter name</span><input className={`${inputCls} mt-1`} value={t.transporterName} onChange={(e) => setT({ ...t, transporterName: e.target.value })} /></label>
        <button className={btnPrimary} disabled={!sel.length} onClick={() => fetchFile('/gst-tools/eway/json/', `eway-bill-${period}.json`, 'POST', { invoice_numbers: sel, transport: { mode: t.mode, vehicle_no: t.vehicleNo, distance_km: t.distanceKm, transporter_id: t.transporterId, transporter_name: t.transporterName } })}>
          <Download className="w-3.5 h-3.5" /> Download file ({sel.length})</button>
      </div>
      <div className="grid grid-cols-3 gap-3"><Stat label="E-way bill needed, not active" value={todo.length} tone={todo.length ? 'warn' : 'good'} /><Stat label="Active / Recorded" value={rows.filter((r) => r.ewayBillNo && r.ewbStatus !== 'Cancelled').length} tone="good" /><Stat label="Below limit" value={rows.filter((r) => !r.required).length} /></div>
      <DataTable rows={rows.map((r) => ({ id: r.invoiceNo, ...r }))} empty="No invoices this month."
        cols={[{ key: 'sel', label: '', render: (r) => (r.required && (!r.ewayBillNo || r.ewbStatus === 'Cancelled') ? <input type="checkbox" aria-label={`Select ${r.invoiceNo}`} checked={sel.includes(r.invoiceNo)} onChange={(e) => setSel((p) => (e.target.checked ? [...p, r.invoiceNo] : p.filter((x) => x !== r.invoiceNo)))} /> : null) },
          { key: 'invoiceNo', label: 'Invoice' }, { key: 'date', label: 'Date', render: (r) => fmtDate(r.date) }, { key: 'customer', label: 'Customer' }, { key: 'value', label: 'Value', money: true },
          { key: 'irn', label: 'IRN', render: (r) => (r.irn ? <span className="text-emerald-700 font-bold text-[10px]">Ready</span> : <span className="text-slate-400 text-[10px]">—</span>) },
          { key: 'status', label: 'E-way bill', render: (r) => (r.ewayBillNo ? (
            <div className="space-y-0.5">
              <b className={`font-mono block ${r.ewbStatus === 'Cancelled' ? 'text-rose-700 line-through' : 'text-emerald-700'}`}>{r.ewayBillNo}</b>
              {r.mismatch && <span className="text-[10px] text-amber-800 inline-flex items-center gap-0.5" title={r.mismatch}><AlertTriangle className="w-3 h-3" /> Mismatch</span>}
              {r.validUpto && r.ewbStatus !== 'Cancelled' && <span className="text-[10px] text-slate-500 block">Valid: {formatIstDateTime(r.validUpto)}</span>}
            </div>
          ) : <span className={r.required ? 'text-amber-700 font-bold' : 'text-slate-400'}>{r.status}</span>) },
          { key: 'act', label: '', render: (r) => (
            <span className="inline-flex flex-wrap gap-1">
              {r.required && (!r.ewayBillNo || r.ewbStatus === 'Cancelled') && data.mode === 'api' && r.irn && <button className={actBtnPrimary} onClick={async () => { if (await generateEway(r.invoiceNo, t)) reload(); }}><Truck className="w-3 h-3" /> Generate</button>}
              {r.required && (!r.ewayBillNo || r.ewbStatus === 'Cancelled') && <button className={actBtn} onClick={() => setRec(r)}>Record</button>}
              {r.ewayBillNo && <button className={actBtn} onClick={() => setPrintEwb(r.ewayBillNo)}><Printer className="w-3 h-3" /> Print</button>}
              {r.ewayBillNo && r.ewbStatus !== 'Cancelled' && <button className={actBtn} onClick={() => setUpd(r)}>Vehicle</button>}
              {r.ewayBillNo && r.ewbStatus !== 'Cancelled' && <button className={actBtn} onClick={() => setCancel(r)}><XCircle className="w-3 h-3" /> Cancel</button>}
            </span>) }]} />
      {rec && <FormModal title={`Record e-way bill - ${rec.invoiceNo}`} initial={{ vehicleNo: t.vehicleNo, distanceKm: t.distanceKm, transporterName: t.transporterName, transporterId: t.transporterId }} submitLabel="Save" onClose={() => setRec(null)}
        fields={[{ key: 'ewayBillNo', label: 'E-way bill number (12 digits)', required: true, span: 2 }, { key: 'validUpto', label: 'Valid up to', type: 'date' }, { key: 'vehicleNo', label: 'Vehicle number' },
          { key: 'distanceKm', label: 'Distance (km)', type: 'number' }, { key: 'transporterName', label: 'Transporter' }, { key: 'transporterId', label: 'Transporter ID' }]}
        onSubmit={async (v) => { if (await act(() => api.post('/gst-tools/eway/record/', { invoice_number: rec.invoiceNo, eway_bill_no: v.ewayBillNo, valid_upto: v.validUpto || '', vehicle_no: v.vehicleNo, distance_km: v.distanceKm || 0, transporter_name: v.transporterName, transporter_id: v.transporterId }), 'E-way bill recorded on the invoice')) { setRec(null); reload(); } }} />}
      {upd && <FormModal title={`Update Vehicle (Part-B) — ${upd.ewayBillNo}`} initial={{ vehicleNo: upd.vehicleNumber || '', distanceKm: upd.distanceKm || '', transporterName: upd.transporterName || '', transporterId: '', reason: '' }} submitLabel="Record Update" onClose={() => setUpd(null)}
        fields={[{ key: 'vehicleNo', label: 'New Vehicle Number', placeholder: 'GJ06AX4471' }, { key: 'distanceKm', label: 'Distance (km)', type: 'number' },
          { key: 'transporterName', label: 'Transporter Name' }, { key: 'transporterId', label: 'Transporter ID (GSTIN)' },
          { key: 'reason', label: 'Reason for change', span: 2, hint: 'Also update Part-B on ewaybillgst.gov.in until TaxPro standalone EWB API docs are integrated.' }]}
        onSubmit={async (v) => { if (await act(() => api.post(`/gst-tools/eway/${encodeURIComponent(upd.ewayBillNo)}/update-vehicle/`, { vehicle_no: v.vehicleNo, distance_km: v.distanceKm, transporter_name: v.transporterName, transporter_id: v.transporterId, reason: v.reason }), (x: any) => x.note || 'Vehicle updated')) { setUpd(null); reload(); } }} />}
      {cancel && <FormModal title={`Cancel E-Way Bill — ${cancel.ewayBillNo}`} initial={{ remark: '', confirmPortalCancelled: false }} submitLabel="Mark Cancelled" onClose={() => setCancel(null)}
        fields={[{ key: 'remark', label: 'Cancellation Remark', required: true, span: 2 },
          { key: 'confirmPortalCancelled', label: 'Already cancelled on ewaybillgst.gov.in (needed if >24 hours old)', type: 'checkbox' }]}
        onSubmit={async (v) => { if (await act(() => api.post(`/gst-tools/eway/${encodeURIComponent(cancel.ewayBillNo)}/cancel/`, { remark: v.remark, confirm_portal_cancelled: v.confirmPortalCancelled }), (x: any) => x.note || 'E-Way Bill cancelled')) { setCancel(null); reload(); } }} />}
      {printEwb && <PrintModal title={`E-Way Bill Summary — ${printEwb}`} printId="printable-ewaybill-slip" fileTitle={`EWayBill_${printEwb}`} onClose={() => setPrintEwb('')}
        loader={() => api.get(`/gst-tools/eway/${encodeURIComponent(printEwb)}/detail/`)} render={(d) => <EWayBillPrintView data={d} />} />}
    </div>
  );
}

// ======================================================================================= verify GSTIN / PAN
export function VerifyTab() {
  const [g, setG] = useState('');
  const [p, setP] = useState('');
  const [r, setR] = useState<any>(null);
  const run = async () => { const x = await act(() => api.get(`/gst-tools/validate/?gstin=${encodeURIComponent(g)}&pan=${encodeURIComponent(p)}`)); if (x) setR(x); };
  return (
    <div className="space-y-3 max-w-3xl">
      <div className={`${card} p-4 space-y-3`}>
        <h3 className="text-sm font-extrabold flex items-center gap-2"><ShieldCheck className="w-4 h-4" /> Check GSTIN / PAN (free, no API)</h3>
        <p className="text-[11px] text-slate-500">This catches typing mistakes at once: the format, the state code and the GSTIN check character. It cannot tell whether the GSTIN is still <b>active</b> - for that open the free GST portal search (button below).</p>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="text-xs font-semibold"><span>GSTIN</span><input className={`${inputCls} mt-1 font-mono`} value={g} onChange={(e) => setG(e.target.value.toUpperCase())} maxLength={15} placeholder="24AAAAA0000A1Z5" /></label>
          <label className="text-xs font-semibold"><span>PAN</span><input className={`${inputCls} mt-1 font-mono`} value={p} onChange={(e) => setP(e.target.value.toUpperCase())} maxLength={10} placeholder="AAAAA0000A" /></label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className={btnPrimary} onClick={run} disabled={!g && !p}>Check</button>
          <a className={btn} href={PORTAL.gstin} target="_blank" rel="noreferrer"><ExternalLink className="w-3.5 h-3.5" /> Is this GSTIN active? (GST portal)</a>
          <a className={btn} href={PORTAL.pan} target="_blank" rel="noreferrer"><ExternalLink className="w-3.5 h-3.5" /> Verify PAN (Income Tax portal)</a>
        </div>
      </div>
      {r?.gstin && (
        <div className={`${card} p-4 text-xs ${r.gstin.valid ? 'border-emerald-300' : 'border-rose-300'}`}>
          <b className={r.gstin.valid ? 'text-emerald-700' : 'text-rose-700'}>{r.gstin.valid ? 'GSTIN format is correct' : 'GSTIN is not correct'}</b>
          {r.gstin.reason && <p className="mt-1">{r.gstin.reason}</p>}
          {r.gstin.valid && <p className="mt-1">State: <b>{r.gstin.state} ({r.gstin.stateCode})</b> · PAN inside: <b>{r.gstin.pan}</b> ({r.gstin.panType})</p>}
        </div>
      )}
      {r?.pan && (
        <div className={`${card} p-4 text-xs ${r.pan.valid ? 'border-emerald-300' : 'border-rose-300'}`}>
          <b className={r.pan.valid ? 'text-emerald-700' : 'text-rose-700'}>{r.pan.valid ? `PAN format is correct - ${r.pan.type}` : 'PAN is not correct'}</b>
          {r.pan.reason && <p className="mt-1">{r.pan.reason}</p>}
        </div>
      )}
    </div>
  );
}

// ======================================================================================= settings
const PROVIDERS = [{ value: 'none', label: 'None (manual)' }, { value: 'taxpro', label: 'TaxPro GSP (Chartered Information Systems)' }, { value: 'gstinapi', label: 'gstinapi.in' }, { value: 'gstzen', label: 'GSTZen' }, { value: 'other', label: 'Other' }];

export function ApiSettingsTab() {
  const { data, loading, error, reload } = useLoad(() => api.get('/gst-tools/settings/'), []);
  const [edit, setEdit] = useState(false);
  const [testing, setTesting] = useState(false);
  if (loading) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const s = data;
  const gv = s.company.gstin;
  const taxpro = s.provider === 'taxpro';
  const test = async () => {
    setTesting(true);
    await act(() => api.post('/gst-tools/connection-test/', {}), (x: any) => `Connected to TaxPro ${x.sandbox ? 'sandbox' : 'LIVE'} as GSTIN ${x.gstin}`);
    setTesting(false);
    reload();
  };
  return (
    <div className="space-y-3 max-w-4xl">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="E-invoice" value={s.einvoiceMode === 'api' ? 'API' : 'Manual'} sub={s.einvoiceRequired ? 'Mandatory (turnover above ₹5 Cr)' : 'Not mandatory'} tone={s.einvoiceRequired ? 'warn' : 'default'} />
        <Stat label="E-way bill" value={s.ewayMode === 'api' ? 'API' : 'Manual'} sub={`Limit ₹${inr(s.ewayThreshold)}`} />
        <Stat label="Provider" value={s.provider === 'none' ? 'None' : taxpro ? 'TaxPro GSP' : s.provider} sub={s.connected ? (s.sandbox ? 'Sandbox (test)' : 'LIVE') : 'No API in use'} tone={s.connected && !s.sandbox ? 'good' : 'default'} />
        <Stat label="Session" value={s.sessionValidTill ? 'Logged in' : '—'} sub={s.sessionValidTill ? `till ${new Date(s.sessionValidTill).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` : 'Logs in on the first call'} /></div>
      <div className={`${card} p-4 text-xs space-y-1`}>
        <h3 className="text-sm font-extrabold">Seller details used in every file</h3>
        <p>{s.company.name} · GSTIN <b className={gv ? '' : 'text-rose-700'}>{gv || 'not set'}</b> · PAN {s.company.pan || '—'} · {s.company.address}, {s.company.city} {s.company.pincode}</p>
        <p className="text-slate-500">Set the real GSTIN in Audit &amp; Closing → Approval Limits &amp; Policy, and the address in the Company profile. A wrong GSTIN is caught by the e-invoice readiness check.</p>
      </div>
      <div className={`${card} p-4 text-xs space-y-2`}>
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-extrabold flex items-center gap-2"><PlugZap className="w-4 h-4" /> API provider</h3>
          <span className="inline-flex gap-2">{s.provider !== 'none' && <button className={btn} disabled={testing} onClick={test}>{testing ? 'Testing…' : 'Test connection'}</button>}<button className={btnPrimary} onClick={() => setEdit(true)}>Edit settings</button></span></div>
        {taxpro ? (
          <div className="space-y-1">
            <p>Provider <b>TaxPro GSP</b> · ASP ID <b>{s.clientId || 'not set'}</b> · API user <b>{s.gstUsername || 'not set'}</b> · ASP password {s.hasSecret ? '✓ saved' : <b className="text-rose-700">missing</b>} · API password {s.hasGstPassword ? '✓ saved' : <b className="text-rose-700">missing</b>} · GSTIN <b>{s.apiGstin || (s.sandbox ? '34AACCC1596Q002 (sandbox)' : gv)}</b></p>
            <ol className="list-decimal pl-5 space-y-0.5 text-slate-600">
              <li>Get the <b>ASP ID</b> and <b>ASP password</b> from TaxPro (crm.gstefiling.co.in / their mail).</li>
              <li>Sandbox first: tick Sandbox, API username <b>TaxProEnvPON</b>, API password from TaxPro&apos;s mail, GSTIN <b>34AACCC1596Q002</b> → Save → Test connection.</li>
              <li>Live: on einvoice1.gst.gov.in → API Registration → User Credentials → Create API User → Through GSP → <b>Chartered Information Systems</b>. Enter that username / password here, untick Sandbox, leave GSTIN empty (the company GSTIN is used).</li>
            </ol>
          </div>
        ) : <p>Everything works free in <b>Manual</b> mode. To generate IRN and e-way bills from the ERP, choose <b>TaxPro GSP</b> and enter its keys.</p>}
      </div>
      {edit && <FormModal title="Integration settings" initial={{ einvoiceMode: s.einvoiceMode, ewayMode: s.ewayMode, provider: s.provider, baseUrl: s.baseUrl, clientId: s.clientId, clientSecret: '', gstUsername: s.gstUsername, gstPassword: '', apiGstin: s.apiGstin, sandbox: s.sandbox, ewayThreshold: s.ewayThreshold, einvoiceTurnoverCr: s.einvoiceTurnoverCr }}
        onClose={() => setEdit(false)} submitLabel="Save"
        fields={[{ key: 'einvoiceTurnoverCr', label: 'Aggregate turnover (₹ crore)', type: 'number', hint: 'All GSTINs under one PAN. Above 5 = e-invoice mandatory.' }, { key: 'ewayThreshold', label: 'E-way bill limit (₹)', type: 'number' },
          { key: 'einvoiceMode', label: 'E-invoice', type: 'select', options: [{ value: 'manual', label: 'Manual (free)' }, { value: 'api', label: 'API (provider)' }] }, { key: 'ewayMode', label: 'E-way bill', type: 'select', options: [{ value: 'manual', label: 'Manual (free)' }, { value: 'api', label: 'API (provider)' }] },
          { key: 'provider', label: 'Provider', type: 'select', options: PROVIDERS, span: 2 },
          { key: 'clientId', label: 'ASP ID / Client ID', show: (v) => v.provider !== 'none' }, { key: 'clientSecret', label: 'ASP password / Client secret', type: 'password', show: (v) => v.provider !== 'none', hint: s.hasSecret ? 'Saved. Leave empty to keep it.' : '' },
          { key: 'gstUsername', label: 'API username (e-invoice portal)', show: (v) => v.provider !== 'none' }, { key: 'gstPassword', label: 'API password', type: 'password', show: (v) => v.provider !== 'none', hint: s.hasGstPassword ? 'Saved. Leave empty to keep it.' : '' },
          { key: 'apiGstin', label: 'GSTIN of the API user', show: (v) => v.provider !== 'none', hint: 'Empty = sandbox 34AACCC1596Q002 / live company GSTIN.' }, { key: 'baseUrl', label: 'Server URL (optional)', show: (v) => v.provider !== 'none', hint: 'Leave empty: the provider default (with backups) is used.' },
          { key: 'sandbox', label: 'Sandbox (test) account', type: 'checkbox', show: (v) => v.provider !== 'none', hint: 'Test environment - nothing is registered with the government' }]}
        onSubmit={async (v) => { if (await act(() => api.post('/gst-tools/settings/', { einvoice_mode: v.einvoiceMode, eway_mode: v.ewayMode, provider: v.provider, base_url: v.baseUrl, client_id: v.clientId, client_secret: v.clientSecret, gst_username: v.gstUsername, gst_password: v.gstPassword, api_gstin: v.apiGstin, sandbox: v.sandbox, eway_threshold: v.ewayThreshold, einvoice_turnover_cr: v.einvoiceTurnoverCr }), 'Saved')) { setEdit(false); reload(); } }} />}
    </div>
  );
}


// ======================================================================================= data check
export function DataCheckTab() {
  const { data, loading, error, reload } = useLoad(() => api.get('/gst-tools/data-check/'), []);
  if (loading) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  return (
    <div className="space-y-3">
      <div className={`${card} p-4 text-xs`}>
        <h3 className="text-sm font-extrabold mb-1">GST data check</h3>
        <p className="text-slate-600">Finds, before you upload anything, what the e-invoice / e-way bill / GST return would be rejected for: the company GSTIN, customer and supplier GSTIN / PAN, pincodes and cities, HSN codes and invoice numbers. Fix each line where it says, then press Check again.</p>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Stat label="Problems" value={data.count} tone={data.count ? 'bad' : 'good'} />
        {['Company', 'Customer', 'Supplier', 'Invoice'].map((a) => <Stat key={a} label={a} value={data.summary[a] || 0} tone={data.summary[a] ? 'warn' : 'good'} />)}
      </div>
      {data.ok ? <div className={`${card} p-6 text-center text-xs text-emerald-700 font-bold`}><CheckCircle2 className="w-5 h-5 inline mr-1" /> Everything the portals check is in order.</div> : (
        <DataTable rows={data.issues.map((x: any, i: number) => ({ id: i, ...x }))}
          cols={[{ key: 'area', label: 'Where' }, { key: 'who', label: 'Record' }, { key: 'problem', label: 'Problem' }, { key: 'fix', label: 'Fix', render: (r: any) => <Link className="text-blue-700 underline" href={r.fixUrl}>{r.fixLabel}</Link> }]} />
      )}
      <button className={btn} onClick={reload}>Check again</button>
    </div>
  );
}

// ======================================================================================= audit logs
export function LogsTab() {
  const { data, loading, error, reload } = useLoad(() => api.get('/gst-tools/logs/'), []);
  if (loading) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const rows = (data.logs || []) as any[];
  return (
    <div className="space-y-3">
      <div className={`${card} p-4 text-xs flex flex-wrap items-center justify-between gap-2`}>
        <div>
          <h3 className="text-sm font-extrabold flex items-center gap-2"><History className="w-4 h-4" /> GST Compliance Audit Trail &amp; API Logs</h3>
          <p className="text-slate-500">Every IRN, E-Way Bill, reconciliation, settings update, and API error (secrets and tokens are never logged).</p>
        </div>
        <button className={btn} onClick={reload}><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
      </div>
      <DataTable rows={rows} empty="No GST compliance events logged yet."
        cols={[
          { key: 'timestamp', label: 'Time (IST)', render: (r) => <span className="font-mono text-[10px]">{formatIstDateTime(r.timestamp)}</span> },
          { key: 'action', label: 'Action', render: (r) => (
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
              r.action === 'ERROR' || r.action === 'REJECT' ? 'bg-rose-50 text-rose-700' : r.action === 'APPROVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-blue-50 text-blue-700'
            }`}>{r.action}</span>
          ) },
          { key: 'page', label: 'Area' },
          { key: 'recordId', label: 'Document', render: (r) => <span className="font-mono font-bold">{r.recordId}</span> },
          { key: 'userName', label: 'User' },
          { key: 'notes', label: 'Details' },
        ]} />
    </div>
  );
}
