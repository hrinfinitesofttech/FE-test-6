'use client';

import React, { useMemo, useState } from 'react';
import { Layers, Users, CheckCircle2, Plus, Search, AlertCircle } from 'lucide-react';
import {
  OPERATION_OPTIONS,
  UNIT_OPTIONS,
  type WorkerDayState,
  isWorkerLogged,
  round2,
} from '@/lib/workerRoutineCodec';

interface TeamModeTabProps {
  states: WorkerDayState[];
  jobOptions: string[];
  onBulkApply: (
    workerIds: string[],
    payload: {
      jobNo: string;
      operation: string;
      description: string;
      targetQty: string;
      actualQty: string;
      unit: string;
      hours: number;
      ot: number;
    },
    mode: 'replace' | 'append',
    saveNow?: boolean
  ) => void;
  onOpenDrawer: (workerId: string) => void;
}

export default function TeamModeTab({
  states,
  jobOptions,
  onBulkApply,
  onOpenDrawer,
}: TeamModeTabProps) {
  const [jobNo, setJobNo] = useState(jobOptions[0] || '');
  const [operation, setOperation] = useState('');
  const [description, setDescription] = useState('');
  const [targetQty, setTargetQty] = useState('');
  const [actualQty, setActualQty] = useState('');
  const [unit, setUnit] = useState('Nos');
  const [hours, setHours] = useState(8);
  const [ot, setOt] = useState(0);
  const [mode, setMode] = useState<'replace' | 'append'>('append');
  const [tradeFilter, setTradeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());

  const presentWorkers = useMemo(
    () => states.filter((s) => s.shiftStatus === 'Present' || s.shiftStatus === 'Half Day'),
    [states]
  );

  const unassigned = useMemo(
    () => presentWorkers.filter((s) => !isWorkerLogged(s)),
    [presentWorkers]
  );

  const trades = useMemo(() => {
    const s = new Set<string>();
    presentWorkers.forEach((w) => w.trade && s.add(w.trade));
    return Array.from(s).sort();
  }, [presentWorkers]);

  const selectable = useMemo(() => {
    const q = search.trim().toLowerCase();
    return presentWorkers.filter((w) => {
      if (tradeFilter !== 'all' && w.trade !== tradeFilter) return false;
      if (q && !`${w.workerName} ${w.trade} ${w.workerId}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [presentWorkers, tradeFilter, search]);

  const activeGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        jobNo: string;
        entries: Array<{ workerId: string; workerName: string; trade: string; op: string; hours: number; ot: number }>;
        totalHours: number;
        totalOt: number;
      }
    >();
    presentWorkers.forEach((w) => {
      w.items.forEach((it) => {
        const j = it.jobNo.trim();
        if (!j) return;
        const g = map.get(j) || { jobNo: j, entries: [], totalHours: 0, totalOt: 0 };
        g.entries.push({
          workerId: w.workerId,
          workerName: w.workerName,
          trade: w.trade,
          op: it.operation || 'General',
          hours: Number(it.hours) || 0,
          ot: Number(it.ot) || 0,
        });
        g.totalHours = round2(g.totalHours + (Number(it.hours) || 0));
        g.totalOt = round2(g.totalOt + (Number(it.ot) || 0));
        map.set(j, g);
      });
    });
    return Array.from(map.values()).sort((a, b) => b.entries.length - a.entries.length);
  }, [presentWorkers]);

  const toggle = (id: string) => {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectUnassigned = () => {
    setPicked(new Set(unassigned.map((w) => w.workerId)));
  };

  const selectVisible = () => {
    setPicked((prev) => {
      const next = new Set(prev);
      selectable.forEach((w) => next.add(w.workerId));
      return next;
    });
  };

  const handleAssign = () => {
    if (!jobNo.trim() || picked.size === 0) return;
    onBulkApply(
      Array.from(picked),
      {
        jobNo: jobNo.trim(),
        operation: operation.trim(),
        description: description.trim(),
        targetQty: targetQty.trim(),
        actualQty: actualQty.trim(),
        unit,
        hours: Number(hours) || 0,
        ot: Number(ot) || 0,
      },
      mode,
      true
    );
    setPicked(new Set());
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
      {/* Left 2/3: Team Job Assigner */}
      <div className="xl:col-span-2 space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-crm-brand-700" /> Assign Work to a Team in 1 Click
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pick a Job, enter Operation &amp; Target/Actual once, tick workers, and apply instantly.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold erp-num">
              {picked.size} selected
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">1. Job / UTF No. *</label>
              <input
                list="wdr-job-options-team"
                value={jobNo}
                onChange={(e) => setJobNo(e.target.value)}
                placeholder="e.g. UTF-26-203"
                className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-crm-brand-200"
              />
              <datalist id="wdr-job-options-team">
                {jobOptions.map((j) => (
                  <option key={j} value={j} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">2. Operation</label>
              <select
                value={operation}
                onChange={(e) => setOperation(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
              >
                <option value="">-- Select Operation --</option>
                {OPERATION_OPTIONS.map((op) => (
                  <option key={op} value={op}>{op}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Assignment Mode</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as 'replace' | 'append')}
                className="w-full h-9 px-2.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
              >
                <option value="append">Add as extra job (keeps earlier job)</option>
                <option value="replace">Replace worker&apos;s primary job</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Work Description</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Shell seam welding"
                className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Target</label>
              <input
                value={targetQty}
                onChange={(e) => setTargetQty(e.target.value)}
                placeholder="5"
                className="w-full h-9 px-2.5 rounded-xl border border-slate-300 bg-white text-xs erp-num"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Actual</label>
              <input
                value={actualQty}
                onChange={(e) => setActualQty(e.target.value)}
                placeholder="4"
                className="w-full h-9 px-2.5 rounded-xl border border-emerald-200 bg-emerald-50/40 text-xs font-bold text-emerald-900 erp-num"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Unit</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full h-9 px-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
              >
                {UNIT_OPTIONS.map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Hrs</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={hours}
                  onChange={(e) => setHours(Number(e.target.value) || 0)}
                  className="w-full h-9 px-1.5 text-center rounded-xl border border-slate-300 bg-white text-xs font-bold erp-num"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">OT</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={ot}
                  onChange={(e) => setOt(Number(e.target.value) || 0)}
                  className="w-full h-9 px-1.5 text-center rounded-xl border border-amber-200 bg-amber-50/40 text-xs font-bold text-amber-900 erp-num"
                />
              </div>
            </div>
          </div>

          {/* Worker Selection Grid */}
          <div className="border-t border-slate-200 pt-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter workers…"
                    className="h-8 pl-8 pr-2.5 rounded-lg border border-slate-300 text-xs w-44"
                  />
                </div>
                <select
                  value={tradeFilter}
                  onChange={(e) => setTradeFilter(e.target.value)}
                  className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                >
                  <option value="all">All trades ({presentWorkers.length})</option>
                  {trades.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={selectUnassigned}
                  className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold cursor-pointer hover:bg-amber-100"
                >
                  Select Unassigned ({unassigned.length})
                </button>
                <button
                  type="button"
                  onClick={selectVisible}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer hover:bg-slate-200"
                >
                  Select Shown
                </button>
                {picked.size > 0 && (
                  <button
                    type="button"
                    onClick={() => setPicked(new Set())}
                    className="px-2.5 py-1 rounded-lg text-slate-500 text-[11px] font-bold cursor-pointer hover:text-slate-900"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {selectable.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No present workers match this filter.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-72 overflow-y-auto p-0.5">
                {selectable.map((w) => {
                  const isPicked = picked.has(w.workerId);
                  const logged = isWorkerLogged(w);
                  return (
                    <button
                      key={w.workerId}
                      type="button"
                      onClick={() => toggle(w.workerId)}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                        isPicked
                          ? 'bg-crm-brand-50 border-crm-brand-600 ring-1 ring-crm-brand-300'
                          : logged
                          ? 'bg-emerald-50/40 border-emerald-200 hover:border-emerald-400'
                          : 'bg-white border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">{w.workerName}</div>
                        <div className="text-[10.5px] text-slate-500 truncate">{w.trade}</div>
                      </div>
                      {isPicked ? (
                        <CheckCircle2 className="w-4 h-4 text-crm-brand-700 shrink-0" />
                      ) : logged ? (
                        <span className="text-[9.5px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded shrink-0">
                          {w.items.filter((i) => i.jobNo).length || 1} job
                        </span>
                      ) : (
                        <span className="text-[9.5px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded shrink-0">
                          Free
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={!jobNo.trim() || picked.size === 0}
              onClick={handleAssign}
              className="px-5 py-2.5 rounded-xl bg-crm-brand-700 hover:bg-crm-brand-800 disabled:opacity-50 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Assign &amp; Save {picked.size} Worker{picked.size === 1 ? '' : 's'} to {jobNo || 'Job'}
            </button>
          </div>
        </div>

        {/* Active Job Groups */}
        <div className="space-y-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
            Today&apos;s Job Teams ({activeGroups.length})
          </h3>
          {activeGroups.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-400">
              No job teams created yet for today.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeGroups.map((g) => (
                <div key={g.jobNo} className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-black font-mono text-crm-brand-800">{g.jobNo}</div>
                      <div className="text-[11px] text-slate-500">
                        {g.entries.length} assignments · {g.totalHours} hrs
                        {g.totalOt > 0 ? ` + ${g.totalOt} OT` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setJobNo(g.jobNo)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700 cursor-pointer"
                    >
                      + Add Workers
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {g.entries.map((e, i) => (
                      <button
                        key={`${e.workerId}-${i}`}
                        type="button"
                        onClick={() => onOpenDrawer(e.workerId)}
                        className="px-2 py-1 rounded-lg bg-slate-50 hover:bg-crm-brand-50 border border-slate-200 text-[11px] text-slate-800 cursor-pointer"
                        title={`${e.trade} · ${e.op} · ${e.hours}h${e.ot ? ` + ${e.ot} OT` : ''}`}
                      >
                        <b>{e.workerName}</b> <span className="text-slate-500">· {e.op}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right 1/3: Unassigned Present Workers */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 flex flex-col max-h-[760px]">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4" /> Unassigned Present ({unassigned.length})
          </h3>
          <Users className="w-4 h-4 text-slate-400" />
        </div>
        {unassigned.length === 0 ? (
          <div className="py-10 text-center text-xs text-emerald-700 font-semibold">
            Every present worker is assigned!
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 overflow-y-auto flex-1">
            {unassigned.map((w) => (
              <li key={w.workerId} className="py-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => toggle(w.workerId)}
                  className="text-left min-w-0 flex-1 cursor-pointer hover:text-crm-brand-700"
                >
                  <div className="text-xs font-bold text-slate-900 truncate">{w.workerName}</div>
                  <div className="text-[10.5px] text-slate-500 truncate">
                    {w.trade}{w.biometricIn ? ` · IN ${w.biometricIn}` : ''}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenDrawer(w.workerId)}
                  className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[10.5px] font-bold text-slate-700 cursor-pointer shrink-0"
                >
                  Edit
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
