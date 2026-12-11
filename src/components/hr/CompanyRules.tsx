'use client';

import React, { useEffect, useState } from 'react';
import { CalendarDays, Clock, Globe, Phone, ScrollText } from 'lucide-react';
import { request } from '../../lib/apiClient';
import { UmaLoader } from '@/components/common/UmaLoader';

/** The company's rules & regulations (served by /api/hr/company-policy/), shown to HR and to every employee. */
export default function CompanyRules() {
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    request<any>('/hr/company-policy/', {}, true).then(setD).catch((e) => setErr(e?.message || 'Could not load the company rules.'));
  }, []);

  if (err) return <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{err}</div>;
  if (!d) return <UmaLoader variant="block" />;

  const entered: Record<string, number> = d.holidayDatesEntered || {};
  const total = Number(d.holidayEntitlementDays) || 0;
  const done = Number(d.holidaysEntered) || 0;

  return (
    <div className="space-y-4 text-[color:var(--crm-text-primary)]">
      <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-5 flex items-center gap-3 flex-wrap">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/uma-logo.png" alt="Uma Techno Fab" className="h-12 object-contain" />
        <div className="min-w-0">
          <h2 className="text-lg font-extrabold flex items-center gap-2"><ScrollText className="w-4 h-4 text-amber-600" /> {d.title}</h2>
          <p className="text-xs text-slate-500">Uma Techno Fab — applies to all employees.</p>
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-3 text-xs">
        {(d.shifts || []).map((s: any) => (
          <div key={s.name} className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-4">
            <div className="flex items-center gap-1.5 font-bold text-slate-500"><Clock className="w-3.5 h-3.5" /> {s.name}</div>
            <div className="text-base font-extrabold mt-1">{s.start} – {s.end}</div>
          </div>
        ))}
        <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-4">
          <div className="flex items-center gap-1.5 font-bold text-slate-500"><CalendarDays className="w-3.5 h-3.5" /> Weekly off</div>
          <div className="text-base font-extrabold mt-1">{d.weeklyOff}</div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-3">
        {(d.sections || []).map((sec: any) => (
          <section key={sec.no} className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-4">
            <h3 className="text-sm font-extrabold mb-2"><span className="text-amber-600 mr-1">{sec.no}.</span>{sec.title}</h3>
            <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
              {sec.points.map((p: string, i: number) => <li key={i}>{p}</li>)}
            </ul>
          </section>
        ))}
      </div>

      <section className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-4 text-xs">
        <h3 className="text-sm font-extrabold mb-1">Festival holidays — {total} days a year</h3>
        <p className="text-slate-500 mb-3">{done} of {total} days have their dates entered for {d.holidayYear} (Holiday Calendar).</p>
        <div className="flex flex-wrap gap-2">
          {(d.holidayEntitlement || []).map((h: any) => {
            const got = Number(entered[h.name]) || 0;
            return (
              <span key={h.name} className={`px-2.5 py-1 rounded-full border font-semibold ${got >= h.days ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>
                {h.name} · {h.days} day{h.days > 1 ? 's' : ''}{got ? ` (${got} entered)` : ''}
              </span>
            );
          })}
        </div>
      </section>

      <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-4 text-xs flex flex-wrap gap-x-6 gap-y-1 text-slate-600">
        <span className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" /> {d.contactNumbers}</span>
        <span className="flex items-center gap-1.5"><Globe className="w-3.5 h-3.5" /> {(d.websites || []).join('  |  ')}</span>
      </div>
    </div>
  );
}
