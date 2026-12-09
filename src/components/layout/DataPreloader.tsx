'use client';

import React from 'react';
import { Check, Loader2, RefreshCw, WifiOff } from 'lucide-react';

const LABELS: Record<string, string> = {
  company: 'Company & users',
  crm: 'CRM & Sales',
  projects: 'Projects',
  designer: 'Design & BOM',
  purchase: 'Purchase',
  store: 'Store & Stock',
  production: 'Production',
  maintenance: 'Maintenance',
  hr: 'HR & Payroll',
  accounting: 'Accounts',
  integration: 'Approvals & alerts',
};

/** Full-screen loader shown while all ERP data downloads after sign-in. */
export function DataPreloader({
  done,
  total,
  failed,
  onRetry,
  onSkip,
}: {
  done: string[];
  total: number;
  failed: boolean;
  onRetry: () => void;
  onSkip: () => void;
}) {
  // While the data downloads, show the same splash as "Verifying secure session" (logo with a turning ring).
  if (!failed) {
    return (
      <div className="min-h-screen w-screen bg-[#0B1B33] flex flex-col items-center justify-center font-sans antialiased" role="status" aria-live="polite">
        <div className="flex flex-col items-center gap-4">
          <div className="relative flex items-center justify-center">
            <div className="w-16 h-16 rounded-2xl bg-white p-2.5 flex items-center justify-center shadow-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/uma-mark.png" alt="Uma Techno Fab" className="w-full h-full object-contain" />
            </div>
            <div className="absolute -inset-2 rounded-[22px] border-2 border-white/10 border-t-teal-400 animate-spin motion-reduce:animate-none" />
          </div>
          <div className="text-center space-y-1">
            <h3 className="font-bold text-white tracking-[0.18em] text-xs">UMA TECHNO FAB</h3>
            <p className="text-xs font-medium text-slate-400">Preparing your workspace…</p>
          </div>
        </div>
      </div>
    );
  }

  const percent = Math.round((done.length / Math.max(1, total)) * 100);
  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-[#0B1B33] font-sans">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl" role="status" aria-live="polite">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/uma-mark.png" alt="" className="w-11 h-11 object-contain" />
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900">UMA TECHNO FAB ERP</div>
            <div className="text-xs text-slate-500">{failed ? 'Could not reach the server' : 'Loading your data…'}</div>
          </div>
          {!failed && <div className="ml-auto text-xl font-bold text-slate-900 tabular-nums">{percent}%</div>}
        </div>

        {failed ? (
          <div className="mt-5">
            <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-[13px] text-red-800">
              <WifiOff className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>Some data could not be downloaded. Check your internet connection and try again.</span>
            </div>
            <div className="mt-4 flex gap-2">
              <button onClick={onRetry} className="flex-1 h-10 rounded-lg bg-[#0B67C9] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer">
                <RefreshCw className="w-4 h-4" /> Retry
              </button>
              <button onClick={onSkip} className="h-10 px-4 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium cursor-pointer">
                Open anyway
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-4 h-2 rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full rounded-full bg-[#0B67C9] transition-[width] duration-300" style={{ width: `${Math.max(6, percent)}%` }} />
            </div>
            <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-1.5">
              {Object.entries(LABELS).map(([key, label]) => {
                const ok = done.includes(key);
                return (
                  <li key={key} className={`flex items-center gap-1.5 text-xs ${ok ? 'text-slate-800' : 'text-slate-400'}`}>
                    {ok ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {label}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
