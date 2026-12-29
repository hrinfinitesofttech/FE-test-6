'use client';

import React, { useMemo, useState } from 'react';
import { Download, Printer, BarChart3, Layers, Wrench, AlertCircle } from 'lucide-react';
import {
  type WorkerDayState,
  downloadCsv,
  fmtMonthLabel,
  isWorkerLogged,
  round2,
  totalHoursOf,
  totalOtOf,
} from '@/lib/workerRoutineCodec';
import { printContent } from '@/lib/printUtils';
import { UmaLoader } from '@/components/common/UmaLoader';

type ReportSubView = 'workers' | 'jobs' | 'operations' | 'pending';

interface MonthlyReportsTabProps {
  month: string;
  setMonth: (m: string) => void;
  records: WorkerDayState[];
  loading: boolean;
  supervisorName: string;
}

export default function MonthlyReportsTab({
  month,
  setMonth,
  records,
  loading,
  supervisorName,
}: MonthlyReportsTabProps) {
  const [view, setView] = useState<ReportSubView>('workers');

  const analytics = useMemo(() => {
    const workerMap = new Map<
      string,
      {
        workerId: string;
        workerName: string;
        trade: string;
        present: number;
        halfDay: number;
        absent: number;
        loggedDays: number;
        verifiedDays: number;
        hours: number;
        ot: number;
        jobs: Set<string>;
      }
    >();

    const jobMap = new Map<
      string,
      {
        jobNo: string;
        workers: Set<string>;
        dates: Set<string>;
        hours: number;
        ot: number;
        ops: Set<string>;
        entries: number;
      }
    >();

    const opMap = new Map<
      string,
      {
        operation: string;
        workers: Set<string>;
        hours: number;
        ot: number;
        entries: number;
        completed: number;
      }
    >();

    const pendingRows: Array<{ date: string; workerName: string; trade: string; status: string; issue: string }> = [];

    records.forEach((r) => {
      const w = workerMap.get(r.workerId) || {
        workerId: r.workerId,
        workerName: r.workerName,
        trade: r.trade,
        present: 0,
        halfDay: 0,
        absent: 0,
        loggedDays: 0,
        verifiedDays: 0,
        hours: 0,
        ot: 0,
        jobs: new Set<string>(),
      };

      const isOff = r.shiftStatus === 'Absent' || r.shiftStatus === 'Weekly Off';
      const logged = isWorkerLogged(r);
      if (r.shiftStatus === 'Present') w.present += 1;
      else if (r.shiftStatus === 'Half Day') w.halfDay += 1;
      else if (r.shiftStatus === 'Absent') w.absent += 1;

      if (logged) w.loggedDays += 1;
      if (r.isVerified) w.verifiedDays += 1;
      w.hours = round2(w.hours + totalHoursOf(r));
      w.ot = round2(w.ot + totalOtOf(r));

      if (!isOff && !logged) {
        pendingRows.push({ date: r.date, workerName: r.workerName, trade: r.trade, status: r.shiftStatus, issue: 'Work not logged' });
      } else if (!isOff && logged && !r.isVerified) {
        pendingRows.push({ date: r.date, workerName: r.workerName, trade: r.trade, status: r.shiftStatus, issue: 'Pending verification' });
      }

      if (!isOff) {
        r.items.forEach((it) => {
          const j = it.jobNo.trim();
          const op = it.operation.trim();
          if (j) {
            w.jobs.add(j);
            const je = jobMap.get(j) || {
              jobNo: j,
              workers: new Set<string>(),
              dates: new Set<string>(),
              hours: 0,
              ot: 0,
              ops: new Set<string>(),
              entries: 0,
            };
            je.workers.add(r.workerId);
            je.dates.add(r.date);
            je.hours = round2(je.hours + (Number(it.hours) || 0));
            je.ot = round2(je.ot + (Number(it.ot) || 0));
            if (op) je.ops.add(op);
            je.entries += 1;
            jobMap.set(j, je);
          }
          if (op) {
            const oe = opMap.get(op) || {
              operation: op,
              workers: new Set<string>(),
              hours: 0,
              ot: 0,
              entries: 0,
              completed: 0,
            };
            oe.workers.add(r.workerId);
            oe.hours = round2(oe.hours + (Number(it.hours) || 0));
            oe.ot = round2(oe.ot + (Number(it.ot) || 0));
            oe.entries += 1;
            if (it.status === 'Completed') oe.completed += 1;
            opMap.set(op, oe);
          }
        });
      }

      workerMap.set(r.workerId, w);
    });

    const workers = Array.from(workerMap.values()).sort((a, b) => a.workerName.localeCompare(b.workerName));
    const jobs = Array.from(jobMap.values()).sort((a, b) => b.hours - a.hours);
    const ops = Array.from(opMap.values()).sort((a, b) => b.hours - a.hours);
    const totalHours = round2(workers.reduce((s, w) => s + w.hours, 0));
    const totalOt = round2(workers.reduce((s, w) => s + w.ot, 0));

    return { workers, jobs, ops, pendingRows: pendingRows.sort((a, b) => b.date.localeCompare(a.date)), totalHours, totalOt };
  }, [records]);

  const handleExport = () => {
    if (view === 'workers') {
      downloadCsv(
        `Worker_Monthly_Summary_${month}.csv`,
        ['Worker ID', 'Worker Name', 'Trade', 'Present', 'Half Day', 'Absent', 'Work Logged', 'Verified', 'Total Hours', 'OT Hours', 'Jobs Count'],
        analytics.workers.map((w) => [w.workerId, w.workerName, w.trade, w.present, w.halfDay, w.absent, w.loggedDays, w.verifiedDays, w.hours, w.ot, w.jobs.size])
      );
    } else if (view === 'jobs') {
      downloadCsv(
        `Job_Wise_Man_Hours_${month}.csv`,
        ['Job / UTF No.', 'Unique Workers', 'Active Days', 'Total Hours', 'OT Hours', 'Operations'],
        analytics.jobs.map((j) => [j.jobNo, j.workers.size, j.dates.size, j.hours, j.ot, Array.from(j.ops).join('; ')])
      );
    } else if (view === 'operations') {
      downloadCsv(
        `Operation_Productivity_${month}.csv`,
        ['Operation', 'Workers', 'Entries', 'Completed', 'Total Hours', 'OT Hours'],
        analytics.ops.map((o) => [o.operation, o.workers.size, o.entries, o.completed, o.hours, o.ot])
      );
    } else {
      downloadCsv(
        `Pending_Work_Audit_${month}.csv`,
        ['Date', 'Worker Name', 'Trade', 'Attendance', 'Issue'],
        analytics.pendingRows.map((p) => [p.date, p.workerName, p.trade, p.status, p.issue])
      );
    }
  };

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={month}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
            className="h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold font-mono text-slate-900"
          />
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80">
            {(
              [
                ['workers', 'Worker Summary', BarChart3],
                ['jobs', 'Job Man-Hours', Layers],
                ['operations', 'Operations', Wrench],
                ['pending', `Pending (${analytics.pendingRows.length})`, AlertCircle],
              ] as Array<[ReportSubView, string, any]>
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                  view === id ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export Excel/CSV
          </button>
          <button
            type="button"
            onClick={() => printContent('wdr-monthly-report-print', { title: `Worker_Report_${month}` })}
            className="px-3.5 py-2 rounded-xl bg-crm-brand-700 hover:bg-crm-brand-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> Print PDF
          </button>
        </div>
      </div>

      {/* Summary totals */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          ['Workers Active', analytics.workers.length],
          ['Jobs Worked', analytics.jobs.length],
          ['Total Hours', `${analytics.totalHours} h`],
          ['Total OT', `${analytics.totalOt} h`],
        ].map(([lbl, val]) => (
          <div key={String(lbl)} className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{lbl}</div>
            <div className="text-xl font-black text-slate-900 mt-0.5 erp-num">{val}</div>
          </div>
        ))}
      </div>

      {/* Report Table */}
      <div id="wdr-monthly-report-print" className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="hidden print:block p-4 border-b-2 border-black">
          <h2 className="text-lg font-black uppercase">UMA Techno Fab — Monthly Workforce Report ({fmtMonthLabel(month)})</h2>
          <p className="text-xs mt-1">Supervisor: {supervisorName}</p>
        </div>

        {loading ? (
          <div className="py-12"><UmaLoader variant="block" /></div>
        ) : records.length === 0 ? (
          <div className="py-14 text-center text-xs text-slate-500">
            No saved work routine entries found for <b>{fmtMonthLabel(month)}</b>.
          </div>
        ) : (
          <div className="overflow-x-auto">
            {view === 'workers' && (
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-100 border-b border-slate-200 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-700">
                  <tr>
                    <th className="py-2.5 px-3">Worker</th>
                    <th className="py-2.5 px-3">Trade</th>
                    <th className="py-2.5 px-2 text-center">P</th>
                    <th className="py-2.5 px-2 text-center">H</th>
                    <th className="py-2.5 px-2 text-center">A</th>
                    <th className="py-2.5 px-2 text-center">Logged</th>
                    <th className="py-2.5 px-2 text-center">Verified</th>
                    <th className="py-2.5 px-2 text-center">Jobs</th>
                    <th className="py-2.5 px-3 text-right">Hours</th>
                    <th className="py-2.5 px-3 text-right">OT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analytics.workers.map((w) => (
                    <tr key={w.workerId} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-bold text-slate-900">{w.workerName}</td>
                      <td className="py-2 px-3 text-slate-500">{w.trade}</td>
                      <td className="py-2 px-2 text-center font-bold text-emerald-700 erp-num">{w.present}</td>
                      <td className="py-2 px-2 text-center font-bold text-amber-700 erp-num">{w.halfDay}</td>
                      <td className="py-2 px-2 text-center font-bold text-rose-700 erp-num">{w.absent}</td>
                      <td className="py-2 px-2 text-center erp-num">{w.loggedDays}</td>
                      <td className="py-2 px-2 text-center text-teal-700 font-bold erp-num">{w.verifiedDays}</td>
                      <td className="py-2 px-2 text-center erp-num">{w.jobs.size}</td>
                      <td className="py-2 px-3 text-right font-bold erp-num">{w.hours}</td>
                      <td className="py-2 px-3 text-right font-bold text-amber-700 erp-num">{w.ot}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {view === 'jobs' && (
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-100 border-b border-slate-200 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-700">
                  <tr>
                    <th className="py-2.5 px-3">Job / UTF No.</th>
                    <th className="py-2.5 px-3 text-center">Workers</th>
                    <th className="py-2.5 px-3 text-center">Days</th>
                    <th className="py-2.5 px-3">Operations</th>
                    <th className="py-2.5 px-3 text-right">Man-Hours</th>
                    <th className="py-2.5 px-3 text-right">OT Hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analytics.jobs.map((j) => (
                    <tr key={j.jobNo} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono font-black text-crm-brand-800">{j.jobNo}</td>
                      <td className="py-2 px-3 text-center font-bold erp-num">{j.workers.size}</td>
                      <td className="py-2 px-3 text-center erp-num">{j.dates.size}</td>
                      <td className="py-2 px-3 text-slate-600">{Array.from(j.ops).join(', ') || '—'}</td>
                      <td className="py-2 px-3 text-right font-bold erp-num">{j.hours}</td>
                      <td className="py-2 px-3 text-right font-bold text-amber-700 erp-num">{j.ot}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {view === 'operations' && (
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-100 border-b border-slate-200 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-700">
                  <tr>
                    <th className="py-2.5 px-3">Operation</th>
                    <th className="py-2.5 px-3 text-center">Workers</th>
                    <th className="py-2.5 px-3 text-center">Entries</th>
                    <th className="py-2.5 px-3 text-center">Completed</th>
                    <th className="py-2.5 px-3 text-right">Hours</th>
                    <th className="py-2.5 px-3 text-right">OT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analytics.ops.map((o) => (
                    <tr key={o.operation} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-bold text-slate-900">{o.operation}</td>
                      <td className="py-2 px-3 text-center erp-num">{o.workers.size}</td>
                      <td className="py-2 px-3 text-center erp-num">{o.entries}</td>
                      <td className="py-2 px-3 text-center font-bold text-emerald-700 erp-num">{o.completed}</td>
                      <td className="py-2 px-3 text-right font-bold erp-num">{o.hours}</td>
                      <td className="py-2 px-3 text-right font-bold text-amber-700 erp-num">{o.ot}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {view === 'pending' && (
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-100 border-b border-slate-200 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-700">
                  <tr>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Worker</th>
                    <th className="py-2.5 px-3">Trade</th>
                    <th className="py-2.5 px-3">Attendance</th>
                    <th className="py-2.5 px-3">Issue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analytics.pendingRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-emerald-700 font-semibold">
                        All logged entries are verified!
                      </td>
                    </tr>
                  ) : (
                    analytics.pendingRows.slice(0, 200).map((p, i) => (
                      <tr key={`${p.date}-${p.workerName}-${i}`} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-mono">{p.date}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{p.workerName}</td>
                        <td className="py-2 px-3 text-slate-500">{p.trade}</td>
                        <td className="py-2 px-3">{p.status}</td>
                        <td className="py-2 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                            p.issue === 'Work not logged' ? 'bg-amber-100 text-amber-900' : 'bg-sky-100 text-sky-900'
                          }`}>
                            {p.issue}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        )}

        <div className="hidden print:flex justify-between items-end px-6 py-8 text-xs font-bold">
          <span>Prepared By: {supervisorName}</span>
          <span>Production Head Signature: _____________________</span>
        </div>
      </div>
    </div>
  );
}
