'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Banknote, Download, HandCoins, IndianRupee, Printer, Settings2 } from 'lucide-react';
import { request } from '../../../lib/apiClient';
import { toast } from '../../../context/ToastContext';
import { btnGhost, btnPrimary, cardCls, errText, inputCls, thCls } from '../../../components/shared/ui';
import { BASE, exportSheet, hm, monthName, printSheet, rupees, thisMonth } from '../../../components/hr/wage/lib';
import { AdvanceModal, EmployeeModal, PayModal, RatesModal, SettingsModal } from '../../../components/hr/wage/modals';
import { UmaLoader } from '@/components/common/UmaLoader';

export default function WageSheetPage() {
  const [month, setMonth] = useState(thisMonth());
  const [sheet, setSheet] = useState<any>(null);
  const [problem, setProblem] = useState('');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [modal, setModal] = useState<'' | 'rates' | 'advance' | 'pay' | 'settings'>('');
  const [open, setOpen] = useState('');

  const load = useCallback(async () => {
    try {
      setSheet(await request(`${BASE}/?month=${month}`, {}, true));
      setProblem('');
    } catch (e: any) {
      setSheet(null);
      setProblem(e?.status === 404 ? 'Wage sheet needs the server update (backend deploy) before it works.' : errText(e, 'Could not load the wage sheet'));
    }
  }, [month]);
  useEffect(() => { setPicked([]); setSheet(null); load(); }, [load]);

  const all: any[] = sheet?.rows || [];
  const rows = all.filter((r) => `${r.name} ${r.department}`.toLowerCase().includes(q.trim().toLowerCase()));
  const total = (key: string) => rows.reduce((s, r) => s + Number(r[key] || 0), 0);
  const toPay = rows.filter((r) => !r.paid).reduce((s, r) => s + Math.max(0, r.net), 0);
  const paid = rows.reduce((s, r) => s + (r.paid?.amount || 0), 0);
  const noRate = all.filter((r) => !r.dailyRate && r.presentDays && !r.paid);
  const missing = all.filter((r) => r.missingDays.length && !r.paid);
  const payable = rows.filter((r) => !r.paid && r.dailyRate && (r.presentDays || r.kharchi || r.addition || r.carried));
  const chosen = all.filter((r) => picked.includes(r.employeeId) && !r.paid);
  const close = () => { setModal(''); setPicked([]); load(); };

  const tiles: [string, string][] = [
    ['Total hours', `${hm(total('totalHours'))} (OT ${hm(total('otHours'))})`], ['Total salary', rupees(total('gross'))],
    ['Kharchi given', rupees(total('kharchi'))], ['Still to pay', rupees(toPay)], ['Paid', rupees(paid)],
  ];
  const num = 'p-2.5 text-right whitespace-nowrap';

  return (
    <div className="p-4 sm:p-6 space-y-4">
      {sheet && (
        <div className="flex gap-2 !flex-wrap">
          <button className={btnGhost} onClick={() => setModal('rates')}><IndianRupee className="w-3.5 h-3.5" /> Daily rates</button>
          <button className={btnPrimary} onClick={() => setModal('advance')}><HandCoins className="w-3.5 h-3.5" /> Give kharchi</button>
          <button className={btnGhost} onClick={() => setModal('settings')}><Settings2 className="w-3.5 h-3.5" /> Rules</button>
          <button className={btnGhost} disabled={!rows.length} onClick={() => {
            if (!rows.length) { toast.warning('No wage sheet rows to export.'); return; }
            exportSheet(month, rows);
            toast.success(`Downloaded wage_sheet_${month}.csv (${rows.length} rows)`);
          }}><Download className="w-3.5 h-3.5" /> Excel / CSV</button>
          <button className={btnGhost} onClick={() => printSheet(month, rows) || toast.error('Allow pop-ups to print')}><Printer className="w-3.5 h-3.5" /> Print</button>
        </div>
      )}
      {sheet && (
        <p className="text-xs text-[color:var(--crm-text-secondary)]">
          Day {sheet.settings.shiftStart}–{sheet.settings.shiftEnd}, {sheet.settings.breakMinutes} min break = {sheet.shiftHours} hours.
          Hour rate = day rate ÷ {sheet.shiftHours}. Time after {sheet.settings.shiftEnd} is overtime.
        </p>
      )}
      {problem && <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 p-3 rounded-xl">{problem}</p>}

      <div className="flex gap-2 flex-wrap items-center">
        <input aria-label="Salary month" type="month" className={`${inputCls} !w-44`} value={month} max={thisMonth()} onChange={(e) => e.target.value && setMonth(e.target.value)} />
        <input aria-label="Search employee" className={`${inputCls} !w-60`} placeholder="Search name / department…" value={q} onChange={(e) => setQ(e.target.value)} />
        {sheet && (
          <button className={`${btnPrimary} ml-auto`} disabled={!payable.length} onClick={() => { if (!chosen.length) setPicked(payable.map((r) => r.employeeId)); setModal('pay'); }}>
            <Banknote className="w-3.5 h-3.5" /> {chosen.length ? `Give salary (${chosen.length})` : 'Give salary to all'}
          </button>
        )}
      </div>

      {sheet && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {tiles.map(([label, value]) => (
            <div key={label} className={`${cardCls} p-3`}><div className="text-[11px] text-slate-500">{label}</div><div className="text-base font-black">{value}</div></div>
          ))}
        </div>
      )}
      {noRate.length > 0 && <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 p-3 rounded-xl">{noRate.length} employees have attendance but no daily rate, so their salary shows ₹0. Press “Daily rates” and fill them.</p>}
      {missing.length > 0 && <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 p-3 rounded-xl">Punch missing: {missing.slice(0, 6).map((r) => `${r.name} (${r.missingDays.length})`).join(', ')}{missing.length > 6 && ` and ${missing.length - 6} more`}. Click the name and fill the time.</p>}

      {!problem && (
        <div className={`${cardCls} overflow-auto max-h-[70vh]`}>
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-white shadow-sm z-10">
              <tr>
                <th className={thCls}>
                  <input type="checkbox" aria-label="Select all" checked={payable.length > 0 && payable.every((r) => picked.includes(r.employeeId))}
                    onChange={(e) => setPicked(e.target.checked ? payable.map((r) => r.employeeId) : [])} />
                </th>
                {['Employee', 'Rate/day', 'Days', 'Hours', 'OT', 'Total hrs', 'Normal pay', 'OT pay', 'Salary', 'Kharchi', 'Other +/−', 'To pay', 'Status'].map((h) => <th key={h} className={`${thCls} !px-2.5 whitespace-nowrap`}>{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!sheet && <tr><td colSpan={14} className="p-4 text-center text-slate-500"><UmaLoader variant="block" /></td></tr>}
              {sheet && rows.length === 0 && <tr><td colSpan={14} className="p-4 text-center text-slate-500">No employees found.</td></tr>}
              {rows.map((r) => (
                <tr key={r.employeeId} className="hover:bg-slate-50">
                  <td className="p-3">
                    {!r.paid && !!r.dailyRate && <input type="checkbox" aria-label={`Select ${r.name}`} checked={picked.includes(r.employeeId)}
                      onChange={(e) => setPicked((p) => (e.target.checked ? [...p, r.employeeId] : p.filter((id) => id !== r.employeeId)))} />}
                  </td>
                  <td className="p-2.5 min-w-40">
                    <button className="font-bold text-left text-crm-brand-700 hover:underline" onClick={() => setOpen(r.employeeId)}>{r.name}</button>
                    <div className="text-slate-500">{r.department}</div>
                  </td>
                  <td className={num}>{r.dailyRate ? <>{rupees(r.dailyRate)}<div className="text-slate-400">{rupees(r.hourRate)}/hr</div></> : <><span className="text-amber-700 font-bold">Not set</span>{r.suggestedRate > 0 && <div className="text-[10px] text-slate-400">Est: {rupees(r.suggestedRate)}/d</div>}</>}</td>
                  <td className={num}>{r.presentDays}{r.missingDays.length > 0 && <div className="text-amber-700 font-bold">{r.missingDays.length} missing</div>}</td>
                  <td className={num}>{hm(r.normalHours)}</td>
                  <td className={`${num} font-bold text-indigo-700`}>{hm(r.otHours)}</td>
                  <td className={num}>{hm(r.totalHours)}</td>
                  <td className={num}>{rupees(r.normalPay)}</td>
                  <td className={num}>{rupees(r.otPay)}</td>
                  <td className={`${num} font-bold`}>{rupees(r.gross)}</td>
                  <td className={`${num} text-rose-700`}>{r.kharchi ? `−${rupees(r.kharchi)}` : '-'}</td>
                  <td className={num}>{r.addition - r.deduction + r.carried ? rupees(r.addition - r.deduction + r.carried) : '-'}</td>
                  <td className={`${num} font-black text-sm ${r.net < 0 ? 'text-rose-700' : ''}`}>{rupees(r.net)}</td>
                  <td className="p-2.5 whitespace-nowrap">
                    {r.paid ? <span className="px-2 py-0.5 rounded-md font-bold bg-emerald-100 text-emerald-800">Paid {rupees(r.paid.amount)}</span>
                      : <span className="px-2 py-0.5 rounded-md font-bold bg-amber-100 text-amber-800">Not paid</span>}
                  </td>
                </tr>
              ))}
            </tbody>
            {rows.length > 0 && (
              <tfoot className="sticky bottom-0 bg-slate-100 font-black">
                <tr>
                  <td className="p-2.5" colSpan={3}>Total — {monthName(month)} ({rows.length})</td>
                  <td className={num}>{total('presentDays')}</td><td className={num}>{hm(total('normalHours'))}</td><td className={num}>{hm(total('otHours'))}</td>
                  <td className={num}>{hm(total('totalHours'))}</td><td className={num}>{rupees(total('normalPay'))}</td><td className={num}>{rupees(total('otPay'))}</td>
                  <td className={num}>{rupees(total('gross'))}</td><td className={num}>{rupees(total('kharchi'))}</td>
                  <td className={num}>{rupees(total('addition') - total('deduction') + total('carried'))}</td><td className={num}>{rupees(total('net'))}</td><td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}

      {sheet && modal === 'rates' && <RatesModal rows={all} settings={sheet.settings} onClose={close} />}
      {sheet && modal === 'advance' && <AdvanceModal rows={all} month={month} settings={sheet.settings} onClose={close} />}
      {sheet && modal === 'settings' && <SettingsModal settings={sheet.settings} onClose={close} />}
      {sheet && modal === 'pay' && chosen.length > 0 && <PayModal rows={chosen} month={month} monthOver={sheet.monthOver} onClose={close} />}
      {open && <EmployeeModal employeeId={open} month={month} onClose={() => setOpen('')} onChanged={load} />}
    </div>
  );
}
