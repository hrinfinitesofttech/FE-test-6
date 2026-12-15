'use client';

import { DateInput } from '@/components/ui/DateInput';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../../../lib/apiClient';
import { card, inputCls, btn, btnPrimary, thCls, Loading, ErrorBanner, localISO, downloadCsv, errText } from '../_parts/shared';

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export default function EmployeeCountReportPage() {
  const [from, setFrom] = useState(() => { const d = new Date(); d.setFullYear(d.getFullYear() - 1); return iso(d); });
  const [to, setTo] = useState(() => localISO());
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = useCallback(async (f: string, t: string) => {
    setLoading(true); setErr('');
    try { setData(await api.hr.attendance.countReport({ from_date: f, to_date: t })); }
    catch (e: any) { setErr(errText(e)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(from, to); /* first load only */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const t = data?.totals;
  const cards: [string, number | undefined][] = [
    ['Total Employees', t?.totalEmployees], ['Total Late', t?.late], ['Total Early Check-Out', t?.earlyCheckOut],
    ['Total WFH', t?.wfh], ['Total PL/SL/CL Leave', t?.plSlCl], ['Total LWP Leave', t?.lwp],
  ];
  const rows: any[] = data?.employees || [];
  const download = () => downloadCsv(`employee-count-report-${from}-to-${to}.csv`, [
    ['Name', 'Department', 'Late', 'Early Check-Out', 'WFH', 'PL/SL/CL Leave', 'LWP Leave'],
    ...rows.map((r) => [r.name, r.department, r.late, r.earlyCheckOut, r.wfh, r.plSlCl, r.lwp]),
  ]);

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-xl font-black text-slate-900">📊 Full Employee Count Report</h1>
        <Link href="/hr/attendance" className={btn}>⬅ Back to Attendance</Link>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {cards.map(([label, n]) => (
          <div key={label} className={`${card} p-4`}>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</div>
            <div className="text-2xl font-black text-slate-900 mt-1">{n ?? '–'}</div>
          </div>
        ))}
      </div>

      <div className={`${card} p-3 flex flex-wrap items-end gap-3`}>
        <label className="text-[11px] font-bold text-slate-500">Start Date<DateInput value={from} onChange={(e) => setFrom(e.target.value)} className={`${inputCls} block mt-1`} /></label>
        <label className="text-[11px] font-bold text-slate-500">End Date<DateInput value={to} onChange={(e) => setTo(e.target.value)} className={`${inputCls} block mt-1`} /></label>
        <button className={btnPrimary} onClick={() => load(from, to)} disabled={loading}>🔍 Apply Filter</button>
        <button className={btn} onClick={() => { const d = new Date(); d.setFullYear(d.getFullYear() - 1); const f = iso(d), tt = localISO(); setFrom(f); setTo(tt); load(f, tt); }}>Clear</button>
        <button className={`${btn} ml-auto`} onClick={download} disabled={!rows.length}>⬇ Download Excel</button>
        {data && <span className="text-[11px] text-slate-500 w-full">📅 Range: {data.fromDate} to {data.toDate}</span>}
      </div>

      {err && <ErrorBanner msg={err} retry={() => load(from, to)} />}
      <div className={`${card} overflow-hidden`}>
        {loading && !data ? <Loading /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className={thCls}>Name</th><th className={thCls}>Late</th><th className={thCls}>Early Check-Out</th>
                  <th className={thCls}>WFH</th><th className={thCls}>PL/SL/CL Leave</th><th className={thCls}>LWP Leave</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.length === 0 ? (
                  <tr><td colSpan={6} className="py-10 text-center text-slate-400">No employees in this range.</td></tr>
                ) : rows.map((r) => (
                  <tr key={r.employeeId} className="hover:bg-amber-50/40">
                    <td className="py-3 px-4 font-bold text-slate-900">
                      <a href={`/hr/attendance/employee/${encodeURIComponent(r.employeeId)}?from=${data.fromDate}&to=${data.toDate}`} target="_blank" rel="noreferrer" className="text-amber-800 hover:underline" title="Click to view date-wise details in new tab">{r.name}</a>
                      <div className="text-[11px] font-normal text-slate-400">{r.department}</div>
                    </td>
                    <td className="py-3 px-4">{r.late}</td><td className="py-3 px-4">{r.earlyCheckOut}</td>
                    <td className="py-3 px-4">{r.wfh}</td><td className="py-3 px-4">{r.plSlCl}</td><td className="py-3 px-4">{r.lwp}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
