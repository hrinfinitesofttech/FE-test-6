'use client';

/** Free GST helpers: e-invoice file, e-way bill file, GSTIN / PAN check and the integration (API) settings. */
import React, { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Download, ExternalLink, FileJson, ShieldCheck } from 'lucide-react';
import { toast } from '../../context/ToastContext';
import {
  DataTable, ErrorBox, FormModal, Loading, Stat, act, api, btn, btnPrimary, card, downloadJson, errText, fmtDate, inputCls, inr, today, useLoad,
} from './FinKit';

const PORTAL = {
  einvoice: 'https://einvoice1.gst.gov.in',
  eway: 'https://ewaybillgst.gov.in',
  gstin: 'https://services.gst.gov.in/services/searchtp',
  pan: 'https://eportal.incometax.gov.in/iec/foservices/#/pre-login/verifyYourPAN',
};

const Mode = ({ mode }: { mode: string }) => (
  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${mode === 'api' ? 'bg-blue-50 text-blue-700' : 'bg-emerald-50 text-emerald-700'}`}>{mode === 'api' ? 'API (paid provider)' : 'Manual - free, no API charge'}</span>
);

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

// ======================================================================================= e-invoice
export function EInvoiceTab({ period }: { period: string }) {
  const { data, loading, error, reload } = useLoad(() => api.get(`/gst-tools/einvoice/?period=${period}`), [period]);
  const [rec, setRec] = useState<any>(null);
  const [open, setOpen] = useState<string>('');
  if (loading) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const s = data.settings;
  const rows = data.rows as any[];
  return (
    <div className="space-y-3">
      <div className={`${card} p-4 text-xs space-y-1`}>
        <div className="flex flex-wrap items-center gap-2"><b className="text-sm">E-invoice (IRN)</b><Mode mode={s.einvoiceMode} /></div>
        {!s.einvoiceRequired && <p className="text-amber-800">Turnover is set to ₹{s.einvoiceTurnoverCr} Cr (₹5 Cr or less): e-invoice is not mandatory. Change it in API Settings if that is not right.</p>}
        <p><b>How (free):</b> download the file below → e-invoice portal ({' '}<a className="underline text-blue-700" href={PORTAL.einvoice} target="_blank" rel="noreferrer">einvoice1.gst.gov.in</a>) → Bulk Generation → upload → download the result → click <b>Record IRN</b> on the invoice. The IRN and Ack No are then saved on the invoice.</p>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3"><Stat label="B2B invoices without IRN" value={data.pending} tone={data.pending ? 'warn' : 'good'} /><Stat label="Ready to upload" value={data.ready} tone="good" />
        <Stat label="Need correction first" value={data.withProblems} tone={data.withProblems ? 'bad' : 'good'} /><Stat label="Invoices this month" value={rows.length} /></div>
      <div className="flex justify-end"><button className={btnPrimary} disabled={!data.ready} onClick={() => fetchFile(`/gst-tools/einvoice-bulk/?period=${period}`, `einvoice-${period}.json`)}><Download className="w-3.5 h-3.5" /> Download file for all ready invoices ({data.ready})</button></div>
      <DataTable rows={rows.map((r) => ({ id: r.invoiceNo, ...r }))} empty="No invoices this month."
        cols={[{ key: 'invoiceNo', label: 'Invoice' }, { key: 'date', label: 'Date', render: (r) => fmtDate(r.date) }, { key: 'customer', label: 'Customer' }, { key: 'gstin', label: 'GSTIN' }, { key: 'value', label: 'Value', money: true },
          { key: 'status', label: 'E-invoice', render: (r) => (r.irn ? <span className="text-emerald-700 font-bold inline-flex items-center gap-1" title={r.irn}><CheckCircle2 className="w-3 h-3" /> {r.irn.slice(0, 10)}…</span>
            : r.problems.length ? <button className="text-rose-700 font-bold inline-flex items-center gap-1 cursor-pointer" onClick={() => setOpen(open === r.invoiceNo ? '' : r.invoiceNo)}><AlertTriangle className="w-3 h-3" /> {r.problems.length} to fix</button>
            : <span className={r.required ? 'text-amber-700 font-bold' : 'text-slate-400'}>{r.status}</span>) },
          { key: 'act', label: '', render: (r) => (!r.required ? null : (
            <span className="inline-flex gap-1">
              {!r.irn && <button className={btn} disabled={!!r.problems.length} onClick={() => fetchFile(`/gst-tools/einvoice/${encodeURIComponent(r.invoiceNo)}/json/`, `einvoice-${r.invoiceNo}.json`)}><FileJson className="w-3 h-3" /> JSON</button>}
              {!r.irn && <button className={btnPrimary} onClick={() => setRec(r)}>Record IRN</button>}
              {r.irn && <button className={btn} onClick={async () => { if (window.confirm('Mark this e-invoice as cancelled (after cancelling it on the portal)?') && await act(() => api.post(`/gst-tools/einvoice/${encodeURIComponent(r.invoiceNo)}/record/`, { cancel: true }), 'Marked cancelled')) reload(); }}>Cancelled</button>}
            </span>)) }]} />
      {open && (
        <div className={`${card} p-3 text-xs bg-rose-50 border-rose-200`}><b>{open} - fix these first:</b>
          <ul className="list-disc pl-5 mt-1 space-y-0.5">{rows.find((r) => r.invoiceNo === open)?.problems.map((p: string, i: number) => <li key={i}>{p}</li>)}</ul></div>
      )}
      {rec && <FormModal title={`Record IRN - ${rec.invoiceNo}`} initial={{ ackDate: today() }} submitLabel="Save IRN" onClose={() => setRec(null)}
        fields={[{ key: 'irn', label: 'IRN (64 characters)', required: true, span: 2, hint: 'Copy it from the portal result / e-invoice PDF.' }, { key: 'ackNo', label: 'Ack No.' }, { key: 'ackDate', label: 'Ack date', type: 'date' }]}
        onSubmit={async (v) => { if (await act(() => api.post(`/gst-tools/einvoice/${encodeURIComponent(rec.invoiceNo)}/record/`, { irn: v.irn, ack_no: v.ackNo, ack_date: v.ackDate }), 'IRN saved on the invoice')) { setRec(null); reload(); } }} />}
    </div>
  );
}

// ======================================================================================= e-way bill
export function EwayTab({ period }: { period: string }) {
  const { data, loading, error, reload } = useLoad(() => api.get(`/gst-tools/eway/?period=${period}`), [period]);
  const [sel, setSel] = useState<string[]>([]);
  const [t, setT] = useState<any>({ mode: '1', vehicleNo: '', distanceKm: '', transporterId: '', transporterName: '' });
  const [rec, setRec] = useState<any>(null);
  if (loading) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const rows = data.rows as any[];
  const todo = rows.filter((r) => r.required && !r.ewayBillNo);
  return (
    <div className="space-y-3">
      <div className={`${card} p-4 text-xs space-y-1`}>
        <div className="flex flex-wrap items-center gap-2"><b className="text-sm">E-way bill</b><Mode mode="manual" /></div>
        <p>Needed when the goods on the vehicle are worth more than <b>₹{inr(data.threshold)}</b>. {data.note}</p>
        <p><b>How (free):</b> tick the invoices on one vehicle, fill the vehicle details, download the file → e-way bill portal ({' '}<a className="underline text-blue-700" href={PORTAL.eway} target="_blank" rel="noreferrer">ewaybillgst.gov.in</a>) → Bulk Generation → upload → note the 12-digit numbers → click <b>Record</b>.</p>
      </div>
      <div className={`${card} p-3 grid grid-cols-2 md:grid-cols-5 gap-2 items-end`}>
        <label className="text-xs font-semibold"><span>Vehicle number</span><input className={`${inputCls} mt-1`} value={t.vehicleNo} onChange={(e) => setT({ ...t, vehicleNo: e.target.value.toUpperCase() })} placeholder="GJ06AX4471" /></label>
        <label className="text-xs font-semibold"><span>Distance (km)</span><input type="number" className={`${inputCls} mt-1`} value={t.distanceKm} onChange={(e) => setT({ ...t, distanceKm: e.target.value })} /></label>
        <label className="text-xs font-semibold"><span>Transporter ID (GSTIN)</span><input className={`${inputCls} mt-1`} value={t.transporterId} onChange={(e) => setT({ ...t, transporterId: e.target.value.toUpperCase() })} /></label>
        <label className="text-xs font-semibold"><span>Transporter name</span><input className={`${inputCls} mt-1`} value={t.transporterName} onChange={(e) => setT({ ...t, transporterName: e.target.value })} /></label>
        <button className={btnPrimary} disabled={!sel.length} onClick={() => fetchFile('/gst-tools/eway/json/', `eway-bill-${period}.json`, 'POST', { invoice_numbers: sel, transport: { mode: t.mode, vehicle_no: t.vehicleNo, distance_km: t.distanceKm, transporter_id: t.transporterId, transporter_name: t.transporterName } })}>
          <Download className="w-3.5 h-3.5" /> Download file ({sel.length})</button>
      </div>
      <div className="grid grid-cols-3 gap-3"><Stat label="E-way bill needed, not recorded" value={todo.length} tone={todo.length ? 'warn' : 'good'} /><Stat label="Recorded" value={rows.filter((r) => r.ewayBillNo).length} tone="good" /><Stat label="Below limit" value={rows.filter((r) => !r.required).length} /></div>
      <DataTable rows={rows.map((r) => ({ id: r.invoiceNo, ...r }))} empty="No invoices this month."
        cols={[{ key: 'sel', label: '', render: (r) => (r.required && !r.ewayBillNo ? <input type="checkbox" aria-label={`Select ${r.invoiceNo}`} checked={sel.includes(r.invoiceNo)} onChange={(e) => setSel((p) => (e.target.checked ? [...p, r.invoiceNo] : p.filter((x) => x !== r.invoiceNo)))} /> : null) },
          { key: 'invoiceNo', label: 'Invoice' }, { key: 'date', label: 'Date', render: (r) => fmtDate(r.date) }, { key: 'customer', label: 'Customer' }, { key: 'value', label: 'Value', money: true },
          { key: 'status', label: 'E-way bill', render: (r) => (r.ewayBillNo ? <b className="text-emerald-700 font-mono">{r.ewayBillNo}</b> : <span className={r.required ? 'text-amber-700 font-bold' : 'text-slate-400'}>{r.status}</span>) },
          { key: 'act', label: '', render: (r) => (r.required && !r.ewayBillNo ? <button className={btn} onClick={() => setRec(r)}>Record</button> : null) }]} />
      {rec && <FormModal title={`Record e-way bill - ${rec.invoiceNo}`} initial={{ vehicleNo: t.vehicleNo, distanceKm: t.distanceKm, transporterName: t.transporterName, transporterId: t.transporterId }} submitLabel="Save" onClose={() => setRec(null)}
        fields={[{ key: 'ewayBillNo', label: 'E-way bill number (12 digits)', required: true, span: 2 }, { key: 'validUpto', label: 'Valid up to', type: 'date' }, { key: 'vehicleNo', label: 'Vehicle number' },
          { key: 'distanceKm', label: 'Distance (km)', type: 'number' }, { key: 'transporterName', label: 'Transporter' }, { key: 'transporterId', label: 'Transporter ID' }]}
        onSubmit={async (v) => { if (await act(() => api.post('/gst-tools/eway/record/', { invoice_number: rec.invoiceNo, eway_bill_no: v.ewayBillNo, valid_upto: v.validUpto || '', vehicle_no: v.vehicleNo, distance_km: v.distanceKm || 0, transporter_name: v.transporterName, transporter_id: v.transporterId }), 'E-way bill recorded on the invoice')) { setRec(null); reload(); } }} />}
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
export function ApiSettingsTab() {
  const { data, loading, error, reload } = useLoad(() => api.get('/gst-tools/settings/'), []);
  const [edit, setEdit] = useState(false);
  if (loading) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const s = data;
  const gv = s.company.gstin;
  return (
    <div className="space-y-3 max-w-4xl">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="E-invoice" value={s.einvoiceMode === 'api' ? 'API' : 'Manual'} sub={s.einvoiceRequired ? 'Mandatory (turnover above ₹5 Cr)' : 'Not mandatory'} tone={s.einvoiceRequired ? 'warn' : 'default'} />
        <Stat label="E-way bill" value={s.ewayMode === 'api' ? 'API' : 'Manual'} sub={`Limit ₹${inr(s.ewayThreshold)}`} /><Stat label="Provider" value={s.provider === 'none' ? 'None' : s.provider} sub={s.connected ? 'Connected' : 'No paid API in use'} />
        <Stat label="API charges so far" value="₹ 0" tone="good" sub="Nothing is called in Manual mode" /></div>
      <div className={`${card} p-4 text-xs space-y-1`}>
        <h3 className="text-sm font-extrabold">Seller details used in every file</h3>
        <p>{s.company.name} · GSTIN <b className={gv ? '' : 'text-rose-700'}>{gv || 'not set'}</b> · PAN {s.company.pan || '—'} · {s.company.address}, {s.company.city} {s.company.pincode}</p>
        <p className="text-slate-500">Set the real GSTIN in Audit &amp; Closing → Approval Limits &amp; Policy, and the address in the Company profile. A wrong GSTIN is caught by the e-invoice readiness check.</p>
      </div>
      <div className={`${card} p-4 text-xs space-y-1`}>
        <div className="flex items-center justify-between"><h3 className="text-sm font-extrabold">Switch to a paid provider later</h3><button className={btn} onClick={() => setEdit(true)}>Edit settings</button></div>
        <p>Everything works free in <b>Manual</b> mode. When you buy an e-invoice / e-way bill API, enter its details here and share its API document: the same files are then sent by the ERP automatically. The adapter for the chosen provider is a small addition - until it is installed the ERP says so and never calls (or charges) anything.</p>
      </div>
      {edit && <FormModal title="Integration settings" initial={{ einvoiceMode: s.einvoiceMode, ewayMode: s.ewayMode, provider: s.provider, baseUrl: s.baseUrl, clientId: s.clientId, clientSecret: '', gstUsername: s.gstUsername, sandbox: s.sandbox, ewayThreshold: s.ewayThreshold, einvoiceTurnoverCr: s.einvoiceTurnoverCr }}
        onClose={() => setEdit(false)} submitLabel="Save"
        fields={[{ key: 'einvoiceTurnoverCr', label: 'Aggregate turnover (₹ crore)', type: 'number', hint: 'All GSTINs under one PAN. Above 5 = e-invoice mandatory.' }, { key: 'ewayThreshold', label: 'E-way bill limit (₹)', type: 'number' },
          { key: 'einvoiceMode', label: 'E-invoice', type: 'select', options: [{ value: 'manual', label: 'Manual (free)' }, { value: 'api', label: 'API (paid provider)' }] }, { key: 'ewayMode', label: 'E-way bill', type: 'select', options: [{ value: 'manual', label: 'Manual (free)' }, { value: 'api', label: 'API (paid provider)' }] },
          { key: 'provider', label: 'Provider', type: 'select', options: [{ value: 'none', label: 'None' }, { value: 'gstinapi', label: 'gstinapi.in' }, { value: 'gstzen', label: 'GSTZen' }, { value: 'other', label: 'Other' }] }, { key: 'baseUrl', label: 'API base URL' },
          { key: 'clientId', label: 'Client ID / API key' }, { key: 'clientSecret', label: 'Client secret', hint: s.hasSecret ? 'A secret is saved. Leave empty to keep it.' : '' }, { key: 'gstUsername', label: 'GST portal API username' },
          { key: 'sandbox', label: 'Sandbox (test) account', type: 'checkbox', hint: 'Use the provider test environment' }]}
        onSubmit={async (v) => { if (await act(() => api.post('/gst-tools/settings/', { einvoice_mode: v.einvoiceMode, eway_mode: v.ewayMode, provider: v.provider, base_url: v.baseUrl, client_id: v.clientId, client_secret: v.clientSecret, gst_username: v.gstUsername, sandbox: v.sandbox, eway_threshold: v.ewayThreshold, einvoice_turnover_cr: v.einvoiceTurnoverCr }), 'Saved')) { setEdit(false); reload(); } }} />}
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
