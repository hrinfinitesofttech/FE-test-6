'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { api } from '../../lib/apiClient';
import { toast } from '../../context/ToastContext';
import { btnGhost, btnPrimary, errText, fmtWhen, inputCls } from './common';

/** The permit that counts for a job: the open one, otherwise the latest. */
export const currentPermit = (permits: any[]) =>
  permits.find((p) => p.status === 'approved') || permits.find((p) => p.status === 'pending') || permits[0] || null;

/** On a nesting job: ask the admin to start cutting, see the answer, and free the machine when done. */
export default function CuttingPermissionStrip({ jobId, machine, permits, isAdmin, partsLeft, onChange }: {
  jobId: string; machine: string; permits: any[]; isAdmin: boolean; partsLeft: number; onChange: () => void;
}) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const permit = currentPermit(permits);
  const state = permit?.status === 'approved' || permit?.status === 'pending' ? permit.status : 'none';

  const send = async (url: string, body: any, message: string) => {
    setBusy(true);
    try {
      await api.post(url, body);
      toast.success(message);
      onChange();
    } catch (e: any) {
      toast.error(errText(e));
    } finally {
      setBusy(false);
    }
  };

  if (state === 'none' && partsLeft <= 0) return null;
  const tone = state === 'approved' ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-amber-300 bg-amber-50 text-amber-900';
  const chosen = (name || machine || '').trim();

  return (
    <div data-testid="cutting-permission" className={`rounded-2xl border-2 p-4 flex items-center justify-between gap-3 flex-wrap text-xs font-semibold ${tone}`}>
      <span>
        {state === 'approved' && `Cutting allowed on ${permit.machine} (permission by ${permit.decidedBy}, ${fmtWhen(permit.decidedAt)}).`}
        {state === 'pending' && `Waiting for admin permission to cut on ${permit.machine} (asked by ${permit.requestedBy}).`}
        {state === 'none' && (permit?.status === 'rejected'
          ? `Permission was refused by ${permit.decidedBy}${permit.reason ? `: ${permit.reason}` : ''}. Ask again when ready.`
          : 'The cutting machine can start only after the admin gives permission.')}
      </span>
      <span className="flex items-center gap-2 flex-wrap">
        {state === 'none' && (
          <>
            <input aria-label="Cutting machine" className={`${inputCls} w-44`} placeholder="Machine name" value={name || machine || ''} onChange={(e) => setName(e.target.value)} />
            <button className={btnPrimary} disabled={busy || !chosen} onClick={() => send('/nesting/cutting-permissions/', { jobId, machine: chosen }, 'Request sent to the admin')}>
              Request cutting permission
            </button>
          </>
        )}
        {state === 'pending' && isAdmin && (
          <button className={btnPrimary} disabled={busy} onClick={() => send(`/nesting/cutting-permissions/${permit.id}/approve/`, {}, 'Permission given')}>Give permission</button>
        )}
        {state === 'approved' && (
          <button className={btnGhost} disabled={busy} onClick={() => send(`/nesting/cutting-permissions/${permit.id}/finish/`, {}, 'Cutting finished, machine is free')}>Cutting finished</button>
        )}
        <Link href="/nesting/cutting-permission" className="underline">All requests</Link>
      </span>
    </div>
  );
}
