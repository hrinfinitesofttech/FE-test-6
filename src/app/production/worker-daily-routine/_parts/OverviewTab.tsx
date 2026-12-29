'use client';

import React, { useMemo } from 'react';
import {
  Users,
  UserCheck,
  UserX,
  ClipboardCheck,
  AlertCircle,
  CheckCircle2,
  Clock,
  Fingerprint,
  Copy,
  Layers,
  ArrowRight,
  Wrench,
} from 'lucide-react';
import {
  type WorkerDayState,
  isWorkerLogged,
  totalHoursOf,
  totalOtOf,
  round2,
} from '@/lib/workerRoutineCodec';

interface OverviewTabProps {
  states: WorkerDayState[];
  biometricLoaded: boolean;
  syncingBiometric: boolean;
  copyingYesterday: boolean;
  onPullBiometric: () => void;
  onCopyYesterday: () => void;
  onOpenEntry: (filter?: string) => void;
  onOpenTeamMode: () => void;
  onSelectWorker: (workerId: string) => void;
}

export default function OverviewTab({
  states,
  biometricLoaded,
  syncingBiometric,
  copyingYesterday,
  onPullBiometric,
  onCopyYesterday,
  onOpenEntry,
  onOpenTeamMode,
  onSelectWorker,
}: OverviewTabProps) {
  const stats = useMemo(() => {
    const total = states.length;
    const present = states.filter((s) => s.shiftStatus === 'Present' || s.shiftStatus === 'Half Day');
    const absent = states.filter((s) => s.shiftStatus === 'Absent');
    const weeklyOff = states.filter((s) => s.shiftStatus === 'Weekly Off');
    const logged = present.filter(isWorkerLogged);
    const pending = present.filter((s) => !isWorkerLogged(s));
    const verified = present.filter((s) => s.isVerified);
    const totalHours = round2(present.reduce((sum, s) => sum + totalHoursOf(s), 0));
    const totalOt = round2(present.reduce((sum, s) => sum + totalOtOf(s), 0));
    const completionPct = present.length > 0 ? Math.round((logged.length / present.length) * 100) : 0;

    // Job breakdown
    const jobMap = new Map<string, { workers: Set<string>; hours: number; ot: number; ops: Set<string> }>();
    const opMap = new Map<string, { workers: Set<string>; hours: number; entries: number }>();
    present.forEach((s) => {
      s.items.forEach((it) => {
        const j = it.jobNo.trim();
        const o = it.operation.trim();
        if (j) {
          const entry = jobMap.get(j) || { workers: new Set<string>(), hours: 0, ot: 0, ops: new Set<string>() };
          entry.workers.add(s.workerId);
          entry.hours = round2(entry.hours + (Number(it.hours) || 0));
          entry.ot = round2(entry.ot + (Number(it.ot) || 0));
          if (o) entry.ops.add(o);
          jobMap.set(j, entry);
        }
        if (o) {
          const op = opMap.get(o) || { workers: new Set<string>(), hours: 0, entries: 0 };
          op.workers.add(s.workerId);
          op.hours = round2(op.hours + (Number(it.hours) || 0));
          op.entries += 1;
          opMap.set(o, op);
        }
      });
    });

    return {
      total,
      presentCount: present.length,
      absentCount: absent.length,
      weeklyOffCount: weeklyOff.length,
      loggedCount: logged.length,
      pending,
      verifiedCount: verified.length,
      totalHours,
      totalOt,
      completionPct,
      jobs: Array.from(jobMap.entries())
        .map(([jobNo, v]) => ({ jobNo, workers: v.workers.size, hours: v.hours, ot: v.ot, ops: Array.from(v.ops) }))
        .sort((a, b) => b.workers - a.workers),
      ops: Array.from(opMap.entries())
        .map(([op, v]) => ({ op, workers: v.workers.size, hours: v.hours, entries: v.entries }))
        .sort((a, b) => b.hours - a.hours),
    };
  }, [states]);

  const kpis = [
    { label: 'Total Workers', value: stats.total, sub: `${stats.weeklyOffCount} off`, icon: Users, tone: 'border-slate-200 text-slate-900 bg-white', filter: 'all' },
    { label: 'Present', value: stats.presentCount, sub: stats.total ? `${Math.round((stats.presentCount / stats.total) * 100)}% attendance` : '—', icon: UserCheck, tone: 'border-emerald-200 text-emerald-900 bg-emerald-50/50', filter: 'Present' },
    { label: 'Absent', value: stats.absentCount, sub: 'No work needed', icon: UserX, tone: 'border-rose-200 text-rose-900 bg-rose-50/50', filter: 'Absent' },
    { label: 'Work Entered', value: stats.loggedCount, sub: `of ${stats.presentCount} present`, icon: ClipboardCheck, tone: 'border-sky-200 text-sky-900 bg-sky-50/50', filter: 'logged' },
    { label: 'Pending Entry', value: stats.pending.length, sub: 'Needs work log', icon: AlertCircle, tone: 'border-amber-200 text-amber-900 bg-amber-50/50', filter: 'pending' },
    { label: 'Verified', value: stats.verifiedCount, sub: 'Supervisor approved', icon: CheckCircle2, tone: 'border-teal-200 text-teal-900 bg-teal-50/50', filter: 'verified' },
    { label: 'Hours / OT', value: `${stats.totalHours}`, sub: `+${stats.totalOt} OT hrs`, icon: Clock, tone: 'border-indigo-200 text-indigo-900 bg-indigo-50/50', filter: 'all' },
  ];

  return (
    <div className="space-y-4">
      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3">
        {kpis.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => onOpenEntry(k.filter)}
            className={`text-left p-3.5 rounded-2xl border shadow-2xs hover:shadow-md transition cursor-pointer ${k.tone}`}
          >
            <div className="flex items-center justify-between opacity-75 mb-1">
              <span className="text-[10.5px] font-bold uppercase tracking-wider">{k.label}</span>
              <k.icon className="w-4 h-4 shrink-0" />
            </div>
            <div className="text-2xl font-black leading-tight erp-num">{k.value}</div>
            <div className="text-[11px] opacity-70 mt-0.5 truncate">{k.sub}</div>
          </button>
        ))}
      </div>

      {/* Completion Bar + Quick Actions */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Today&apos;s Work Entry Completion
            </span>
            <span className="text-sm font-black text-slate-900 erp-num">
              {stats.completionPct}%{' '}
              <span className="text-xs font-semibold text-slate-500">
                ({stats.loggedCount} of {stats.presentCount} present workers entered)
              </span>
            </span>
          </div>
          <div className="h-3 rounded-full bg-slate-100 overflow-hidden border border-slate-200/70">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                stats.completionPct >= 90
                  ? 'bg-emerald-500'
                  : stats.completionPct >= 50
                  ? 'bg-sky-500'
                  : 'bg-amber-500'
              }`}
              style={{ width: `${stats.completionPct}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onPullBiometric}
            disabled={syncingBiometric}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60 shadow-2xs"
          >
            <Fingerprint className="w-4 h-4" />
            {syncingBiometric ? 'Pulling…' : biometricLoaded ? 'Refresh Biometric' : 'Pull Biometric'}
          </button>
          <button
            type="button"
            onClick={onCopyYesterday}
            disabled={copyingYesterday}
            className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
          >
            <Copy className="w-4 h-4" />
            {copyingYesterday ? 'Copying…' : 'Copy Yesterday'}
          </button>
          <button
            type="button"
            onClick={onOpenTeamMode}
            className="px-3.5 py-2 rounded-xl bg-crm-brand-700 hover:bg-crm-brand-800 text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer shadow-2xs"
          >
            <Layers className="w-4 h-4" />
            Job / Team Mode
          </button>
        </div>
      </div>

      {/* 3-Column Operational Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Pending Workers */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4" /> Pending Entry ({stats.pending.length})
            </h3>
            {stats.pending.length > 0 && (
              <button
                type="button"
                onClick={() => onOpenEntry('pending')}
                className="text-[11px] font-bold text-crm-brand-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                Enter all <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
          {stats.pending.length === 0 ? (
            <div className="py-8 text-center text-xs text-emerald-700 font-semibold">
              {stats.presentCount > 0
                ? 'All present workers have work logged today!'
                : 'No present workers yet — pull biometric attendance.'}
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {stats.pending.slice(0, 12).map((w) => (
                <li key={w.workerId}>
                  <button
                    type="button"
                    onClick={() => onSelectWorker(w.workerId)}
                    className="w-full py-2 px-1.5 hover:bg-amber-50/70 rounded-lg flex items-center justify-between gap-2 text-left transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">{w.workerName}</div>
                      <div className="text-[11px] text-slate-500 truncate">{w.trade}</div>
                    </div>
                    <span className="text-[10.5px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full shrink-0">
                      {w.biometricIn ? `IN ${w.biometricIn}` : w.shiftStatus}
                    </span>
                  </button>
                </li>
              ))}
              {stats.pending.length > 12 && (
                <li className="pt-2 text-center text-[11px] text-slate-500">
                  +{stats.pending.length - 12} more pending workers
                </li>
              )}
            </ul>
          )}
        </div>

        {/* Active Jobs Today */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-crm-brand-700" /> Active Jobs Today ({stats.jobs.length})
            </h3>
            <button
              type="button"
              onClick={onOpenTeamMode}
              className="text-[11px] font-bold text-crm-brand-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              Manage <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {stats.jobs.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No jobs assigned yet. Use <b>Job / Team Mode</b> to assign fast.
            </div>
          ) : (
            <ul className="space-y-2 max-h-72 overflow-y-auto">
              {stats.jobs.map((j) => (
                <li
                  key={j.jobNo}
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-black text-crm-brand-800 font-mono truncate">{j.jobNo}</div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {j.ops.length > 0 ? j.ops.join(', ') : 'General work'}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-bold text-slate-900">{j.workers} workers</div>
                    <div className="text-[10.5px] text-slate-500 erp-num">
                      {j.hours}h{j.ot > 0 ? ` + ${j.ot} OT` : ''}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Operations Breakdown */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
              <Wrench className="w-4 h-4 text-sky-700" /> Operation Breakdown ({stats.ops.length})
            </h3>
          </div>
          {stats.ops.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Operations will appear once daily work entries are filled.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto">
              {stats.ops.map((o) => {
                const maxHrs = stats.ops[0]?.hours || 1;
                const pct = Math.min(100, Math.round((o.hours / maxHrs) * 100));
                return (
                  <div key={o.op}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-bold text-slate-800 truncate">{o.op}</span>
                      <span className="text-slate-500 shrink-0 erp-num">
                        {o.workers}w · {o.hours}h
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full rounded-full bg-sky-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
