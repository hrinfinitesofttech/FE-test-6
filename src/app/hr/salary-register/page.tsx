'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Printer } from 'lucide-react';
import { printContent } from '../../../lib/printUtils';
import { money, errorText, currentPeriod, shiftPeriod, periodLabel } from '../../../lib/payrollApi';
import { request } from '../../../lib/apiClient';
import { card, inputCls, btn, Loading, ErrorBanner } from '../attendance/_parts/shared';

/** [key in API row, heading, is money] — the same columns as the company's monthly salary sheet. */
const COLS: [string, string, boolean][] = [
  ['salary', 'Salary', true], ['presentDay', 'Present Day', false], ['workingHours', 'Working Hours', false], ['netSalary1', 'Net Salary', true],
  ['advance', 'Advance', true], ['rasan', 'Rasan', true], ['salary2', 'Salary', true], ['totalLoan', 'Total Loan', true], ['dueLoan', 'Due Loan', true],
  ['pendingLoan', 'Pending Loan', true], ['netSalary2', 'Net Salary', true], ['payableSalary', 'Payable Salary', true],
];

const csvCell = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;

function saveCsv(name: string, rows: any[][]) {
  const blob = new Blob(['﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export default function SalaryRegisterPage() {
  const [period, setPeriod] = useState(currentPeriod());
  const [unit, setUnit] = useState('');
  const [data, setData] = useState<any>(null);
  const [availPeriods, setAvailPeriods] = useState<{ period: string; label: string; count: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [reg, ap] = await Promise.all([
        request<any>(`/payroll-records/register/?period=${period}${unit ? `&location=${encodeURIComponent(unit)}` : ''}`, {}, true),
        request<any>('/payroll-records/available-periods/', {}, true).catch(() => []),
      ]);
      setData(reg);
      setAvailPeriods(Array.isArray(ap) ? ap : []);
    } catch (e) { setData(null); setError(errorText(e, 'Could not load the salary register')); } finally { setLoading(false); }
  }, [period, unit]);
  useEffect(() => { load(); }, [load]);

  const cell = (isMoney: boolean, v: any) => (isMoney ? money(v, false) : String(Number(v) || 0));
  const title = `UMA COMPANY ${periodLabel(period).toUpperCase()} SALARY${unit ? ` - ${unit}` : ''}`;

  const csv = () => data && saveCsv(`salary-register-${period}${unit ? `-${unit}` : ''}.csv`, [
    ['No', 'Name', ...COLS.map((c) => c[1]), 'Remarks'],
    ...data.rows.map((r: any) => [r.no, r.name, ...COLS.map((c) => r[c[0]]), r.remarks]),
    ['', 'Total', ...COLS.map((c) => data.totals[c[0]]), ''],
  ]);

  return (
    <div className="p-4 md:p-6 space-y-4 text-[color:var(--crm-text-primary)]">
      <div className={`${card} p-5 flex flex-wrap items-center justify-between gap-3 print:hidden`}>
        <div>
          <h1 className="text-xl font-extrabold">Salary Register</h1>
          <p className="text-xs text-[color:var(--crm-text-secondary)] mt-0.5">The monthly salary sheet — advance, rasan, loan and payable salary for every worker, by unit.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button className={btn} onClick={() => setPeriod(shiftPeriod(period, -1))} aria-label="Previous month"><ChevronLeft className="w-3.5 h-3.5" /></button>
          <input type="month" value={period} onChange={(e) => e.target.value && setPeriod(e.target.value)} className={inputCls} aria-label="Month" />
          <button className={btn} onClick={() => setPeriod(shiftPeriod(period, 1))} aria-label="Next month"><ChevronRight className="w-3.5 h-3.5" /></button>
          <select value={unit} onChange={(e) => setUnit(e.target.value)} className={inputCls} aria-label="Unit">
            <option value="">All units</option>
            {(data?.locations || []).map((l: any) => <option key={l.name} value={l.name}>{l.name} ({l.count})</option>)}
          </select>
          <button className={btn} disabled={!data?.rows?.length} onClick={csv}><Download className="w-3.5 h-3.5" /> CSV</button>
          <button className={btn} disabled={!data?.rows?.length} onClick={() => printContent('printable-salary-register', { title })}><Printer className="w-3.5 h-3.5" /> Print</button>
        </div>
      </div>

      {loading ? <Loading /> : error ? <ErrorBanner msg={error} retry={load} /> : !data?.rows?.length ? (
        <div className={`${card} p-12 text-center text-xs text-slate-500 space-y-2`}>
          <p className="font-bold text-slate-700">No payroll for {periodLabel(period)}</p>
          <p>Run the month first: HR → Monthly Payroll.</p>
          {availPeriods.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <span className="text-[11px] text-slate-400">Available months:</span>
              {availPeriods.slice(0, 4).map((p) => (
                <button key={p.period} onClick={() => setPeriod(p.period)} className="px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold text-[11px] hover:bg-indigo-100 cursor-pointer">
                  {p.label} ({p.count})
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div id="printable-salary-register" className={`${card} overflow-x-auto bg-white`}>
          <div className="px-4 py-3 text-center font-extrabold text-sm border-b border-slate-200">{title}</div>
          <table className="w-full text-[11px] whitespace-nowrap">
            <thead><tr className="bg-slate-50 text-slate-600">
              <th className="px-2 py-2 text-left">No</th><th className="px-2 py-2 text-left">Name</th>
              {COLS.map(([k, label]) => <th key={k} className="px-2 py-2 text-right font-bold">{label}</th>)}
              <th className="px-2 py-2 text-left">Remarks</th>
            </tr></thead>
            <tbody>
              {data.rows.map((r: any) => (
                <tr key={r.recordId} className="border-t border-slate-100">
                  <td className="px-2 py-1.5">{r.no}</td>
                  <td className="px-2 py-1.5 font-semibold">{r.name}</td>
                  {COLS.map(([k, , m]) => <td key={k} className={`px-2 py-1.5 text-right font-mono ${k === 'payableSalary' ? 'font-extrabold' : ''}`}>{cell(m, r[k])}</td>)}
                  <td className="px-2 py-1.5 max-w-[220px] truncate" title={r.remarks}>{r.remarks}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-slate-300 bg-slate-50 font-extrabold">
                <td className="px-2 py-2" colSpan={2}>Total</td>
                {COLS.map(([k, , m]) => <td key={k} className="px-2 py-2 text-right font-mono">{cell(m, data.totals[k])}</td>)}
                <td />
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
