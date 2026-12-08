'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '../../../lib/apiClient';
import { toast } from '../../../context/ToastContext';
import { useERP } from '../../../context/ERPContext';
import { isAdminUser } from '../../../lib/isAdmin';
import { btnGhost, btnPrimary, cardCls, errText, fmtWhen, thCls } from '../../../components/nesting/common';

const LABEL: Record<string, [string, string]> = {
  pending: ['Waiting for admin', 'bg-amber-100 text-amber-800'],
  approved: ['Cutting now', 'bg-emerald-100 text-emerald-800'],
  rejected: ['Refused', 'bg-rose-100 text-rose-800'],
  completed: ['Finished', 'bg-slate-100 text-slate-700'],
};

export default function CuttingPermissionPage() {
  const { currentUser } = useERP();
  const admin = isAdminUser(currentUser);
  const [rows, setRows] = useState<any[] | null>(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data: any = await api.get('/nesting/cutting-permissions/');
      setRows(Array.isArray(data) ? data : data?.results || []);
      setProblem('');
    } catch (e: any) {
      setProblem(e?.status === 404 ? 'Cutting permission needs the server update (backend deploy) before it works.' : errText(e, 'Could not load the requests'));
    }
  }, []);

  // a request or an approval made on another computer shows up by itself
  useEffect(() => {
    load();
    const timer = setInterval(load, 20000);
    return () => clearInterval(timer);
  }, [load]);

  const act = async (row: any, what: string, body: any, message: string) => {
    setBusy(true);
    try {
      await api.post(`/nesting/cutting-permissions/${row.id}/${what}/`, body);
      toast.success(message);
      await load();
    } catch (e: any) {
      toast.error(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-xl font-black text-[color:var(--crm-text-primary)]">Cutting Permission</h1>
        <p className="text-xs text-[color:var(--crm-text-secondary)]">A machine starts only after the admin permits it, and takes the next job after the current cutting is finished.</p>
      </div>
      {problem && <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 p-3 rounded-xl">{problem}</p>}
      <div className={`${cardCls} overflow-x-auto`}>
        <table className="w-full text-xs">
          <thead><tr>{['Job', 'Machine', 'Requested', 'Status', 'Decision', 'Action'].map((h) => <th key={h} className={`${thCls} text-left p-3`}>{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">
            {rows?.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-slate-500">No cutting requests yet. Open a nesting job to ask for permission.</td></tr>}
            {rows?.map((r) => (
              <tr key={r.id}>
                <td className="p-3"><Link href={`/nesting/${encodeURIComponent(r.jobId)}`} className="font-bold text-crm-brand-700">{r.nestingNumber}</Link><div className="text-slate-500">{[r.productName, r.customerName].filter(Boolean).join(' · ')}</div></td>
                <td className="p-3 font-semibold">{r.machine}</td>
                <td className="p-3">{r.requestedBy}<div className="text-slate-500">{fmtWhen(r.requestedAt)}</div></td>
                <td className="p-3"><span className={`px-2 py-0.5 rounded-md font-bold ${LABEL[r.status]?.[1]}`}>{LABEL[r.status]?.[0] || r.status}</span></td>
                <td className="p-3">{r.decidedBy || '—'}{r.reason && <div className="text-rose-600">{r.reason}</div>}</td>
                <td className="p-3">
                  <div className="flex gap-2 flex-wrap">
                    {r.status === 'pending' && admin && (
                      <>
                        <button className={btnPrimary} disabled={busy} onClick={() => act(r, 'approve', {}, 'Permission given')}>Give permission</button>
                        <button className={btnGhost} disabled={busy} onClick={() => act(r, 'reject', { reason: window.prompt('Reason for refusing (optional)') || '' }, 'Request refused')}>Refuse</button>
                      </>
                    )}
                    {r.status === 'approved' && <button className={btnGhost} disabled={busy} onClick={() => act(r, 'finish', {}, 'Cutting finished, machine is free')}>Cutting finished</button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
