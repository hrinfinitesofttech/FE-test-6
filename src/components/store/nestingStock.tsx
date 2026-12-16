'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { f, nestGet, sheetCustomer } from '../shared/nesting';
import { kgPerPiece } from './catalog';

/** One sheet (or reusable piece) of the nesting sheet store, as the store pages show it. */
export interface NestSheet {
  id: string; sheetNo: string; material: string; grade: string; thickness: number; length: number; width: number;
  quantity: number; offcut: boolean; customer: string; location: string; kgEach: number;
}

export const NEST_STORE = 'Nesting Sheet Store';

/** The sheets of the nesting store (read only here: they are changed in Nesting → Sheet Store). */
export function useNestingSheets() {
  const [sheets, setSheets] = useState<NestSheet[] | null>(null);
  const load = useCallback(async () => {
    try {
      const data: any = await nestGet('sheets/');
      setSheets((data?.items || []).map((s: any) => {
        const material = String(s.material || ''), grade = String(s.grade || '');
        const t = Number(f(s, 'thickness_mm')) || 0, l = Number(f(s, 'length_mm')) || 0, w = Number(f(s, 'width_mm')) || 0;
        return {
          id: String(s.id), sheetNo: String(f(s, 'sheet_no') || ''), material, grade, thickness: t, length: l, width: w,
          quantity: Number(s.quantity) || 0, offcut: !!f(s, 'is_offcut'), customer: sheetCustomer(s),
          location: String(s.location || ''),
          // aluminium 2.7 g/cm3; MS / SS as in the item master
          kgEach: /alu/i.test(material) ? Math.round(t * l * w * 2.7 / 1e6 * 1000) / 1000 : kgPerPiece(`${material} ${grade}`, t, l, w),
        };
      }));
    } catch {
      setSheets([]);           // no access to nesting, or not reachable: the store pages still work
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  return { sheets, reload: load };
}

const n = (v: number) => String(Number(v.toFixed(3)));

/** The nesting sheets as a table on the store item page. */
export function NestingSheetTable({ sheets }: { sheets: NestSheet[] | null }) {
  const [q, setQ] = useState('');
  const rows = (sheets || []).filter((s) => {
    const t = q.trim().toLowerCase();
    return !t || [s.sheetNo, s.material, s.grade, s.customer, s.location, `${n(s.thickness)}mm`, `${n(s.length)}x${n(s.width)}`]
      .some((x) => String(x).toLowerCase().includes(t));
  });
  const pcs = rows.reduce((t, s) => t + s.quantity, 0);
  const kg = rows.reduce((t, s) => t + s.quantity * s.kgEach, 0);
  return (
    <div className="mx-4 sm:mx-6 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50">
        <div className="font-bold text-sm text-slate-900">{NEST_STORE}</div>
        <div className="text-xs text-slate-600">
          {rows.length} rows · <b>{pcs}</b> sheets / pieces{kg > 0 && <> · ≈ <b>{n(kg)}</b> kg</>}
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search sheet no., material, thickness…"
          className="ml-auto px-3 py-1.5 w-64 border border-slate-200 rounded-lg text-xs bg-white" />
        <Link href="/nesting/store" className="px-3 py-1.5 rounded-lg bg-crm-brand-700 hover:bg-crm-brand-800 text-white text-xs font-bold">
          Open Nesting store
        </Link>
      </div>
      {sheets === null ? (
        <div className="p-6 text-center text-xs text-slate-500">Loading sheets…</div>
      ) : rows.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-500">No sheets in the nesting store.</div>
      ) : (
        <div className="overflow-auto max-h-[65vh]">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-[#1F4E79] text-white">
              <tr>{['Sheet no.', 'Whose', 'Material / Grade', 'Thickness', 'Size (mm)', 'In store', '≈ kg', 'Location'].map((h) =>
                <th key={h} className="px-3 py-2 text-left font-bold whitespace-nowrap">{h}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono font-bold whitespace-nowrap">
                    {s.sheetNo}{s.offcut && <span className="ml-1 text-[10.5px] text-emerald-700 font-semibold">♻ piece</span>}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {s.customer
                      ? <span className="px-1.5 py-0.5 rounded border border-violet-200 bg-violet-50 text-violet-800 text-[11px] font-bold">Customer · {s.customer}</span>
                      : <span className="text-slate-500 font-semibold">Company</span>}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">{s.material} {s.grade}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{n(s.thickness)} mm</td>
                  <td className="px-3 py-2 whitespace-nowrap">{s.length && s.width ? `${n(s.length)} × ${n(s.width)}` : '—'}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <b className={s.quantity ? 'text-emerald-800' : 'text-rose-600'}>{s.quantity}</b> <span className="text-slate-500">NOS</span>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap text-slate-700">{s.kgEach ? n(s.quantity * s.kgEach) : '—'}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{s.location || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
