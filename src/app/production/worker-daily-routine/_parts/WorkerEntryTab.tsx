'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Search,
  X,
  Fingerprint,
  Copy,
  Check,
  CheckCircle2,
  Loader2,
  Save,
  EyeOff,
  Eye,
  MoreVertical,
  Plus,
  Users,
} from 'lucide-react';
import {
  OPERATION_OPTIONS,
  SHIFT_STATUSES,
  UNIT_OPTIONS,
  type ShiftStatus,
  type WorkItem,
  type WorkerDayState,
  isWorkerLogged,
  newWorkItem,
  totalHoursOf,
  totalOtOf,
} from '@/lib/workerRoutineCodec';

export type EntryFilter = 'all' | 'Present' | 'Absent' | 'logged' | 'pending' | 'verified';

interface WorkerEntryTabProps {
  states: WorkerDayState[];
  jobOptions: string[];
  dirtyIds: Set<string>;
  saving: boolean;
  syncingBiometric: boolean;
  copyingYesterday: boolean;
  filter: EntryFilter;
  setFilter: (f: EntryFilter) => void;
  onUpdateState: (workerId: string, updater: (prev: WorkerDayState) => WorkerDayState) => void;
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
    mode: 'replace' | 'append'
  ) => void;
  onSaveAll: () => void;
  onVerifyLogged: () => void;
  onPullBiometric: () => void;
  onCopyYesterday: () => void;
  onOpenDrawer: (workerId: string) => void;
  onResetRow: (workerId: string) => void;
  onAddWorker: () => void;
}

const ATT_SHORT: Record<ShiftStatus, string> = {
  Present: 'P',
  'Half Day': 'H',
  Absent: 'A',
  'Weekly Off': 'WO',
};

export default function WorkerEntryTab({
  states,
  jobOptions,
  dirtyIds,
  saving,
  syncingBiometric,
  copyingYesterday,
  filter,
  setFilter,
  onUpdateState,
  onBulkApply,
  onSaveAll,
  onVerifyLogged,
  onPullBiometric,
  onCopyYesterday,
  onOpenDrawer,
  onResetRow,
  onAddWorker,
}: WorkerEntryTabProps) {
  const [search, setSearch] = useState('');
  const [tradeFilter, setTradeFilter] = useState('all');
  const [hideAbsent, setHideAbsent] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Bulk bar inputs
  const [bulkJob, setBulkJob] = useState('');
  const [bulkOp, setBulkOp] = useState('');
  const [bulkDesc, setBulkDesc] = useState('');
  const [bulkTarget, setBulkTarget] = useState('');
  const [bulkActual, setBulkActual] = useState('');
  const [bulkUnit, setBulkUnit] = useState('Nos');
  const [bulkHours, setBulkHours] = useState(8);
  const [bulkOt, setBulkOt] = useState(0);
  const [bulkMode, setBulkMode] = useState<'replace' | 'append'>('replace');

  const searchRef = useRef<HTMLInputElement>(null);

  const trades = useMemo(() => {
    const s = new Set<string>();
    states.forEach((w) => {
      if (w.trade?.trim()) s.add(w.trade.trim());
    });
    return Array.from(s).sort();
  }, [states]);

  const counts = useMemo(() => {
    const present = states.filter((s) => s.shiftStatus === 'Present' || s.shiftStatus === 'Half Day');
    return {
      all: states.length,
      Present: present.length,
      Absent: states.filter((s) => s.shiftStatus === 'Absent' || s.shiftStatus === 'Weekly Off').length,
      logged: present.filter(isWorkerLogged).length,
      pending: present.filter((s) => !isWorkerLogged(s)).length,
      verified: present.filter((s) => s.isVerified).length,
    };
  }, [states]);

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return states.filter((s) => {
      const isOff = s.shiftStatus === 'Absent' || s.shiftStatus === 'Weekly Off';
      if (hideAbsent && filter !== 'Absent' && filter !== 'all' && isOff) return false;
      if (hideAbsent && filter === 'all' && isOff) return false;
      if (filter === 'Present' && isOff) return false;
      if (filter === 'Absent' && !isOff) return false;
      if (filter === 'logged' && (isOff || !isWorkerLogged(s))) return false;
      if (filter === 'pending' && (isOff || isWorkerLogged(s))) return false;
      if (filter === 'verified' && (isOff || !s.isVerified)) return false;
      if (tradeFilter !== 'all' && s.trade !== tradeFilter) return false;
      if (q) {
        const hay = `${s.workerName} ${s.workerId} ${s.trade} ${s.items.map((it) => `${it.jobNo} ${it.operation} ${it.description}`).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [states, search, tradeFilter, hideAbsent, filter]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllVisible = () => {
    const presentVisible = visibleRows.filter((r) => r.shiftStatus !== 'Absent' && r.shiftStatus !== 'Weekly Off');
    const allChecked = presentVisible.length > 0 && presentVisible.every((r) => selectedIds.has(r.workerId));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      presentVisible.forEach((r) => {
        if (allChecked) next.delete(r.workerId);
        else next.add(r.workerId);
      });
      return next;
    });
  };

  const updateFirstItem = (workerId: string, patch: Partial<WorkItem>) => {
    onUpdateState(workerId, (prev) => {
      const items =
        prev.items.length > 0
          ? prev.items.map((it, idx) => (idx === 0 ? { ...it, ...patch } : it))
          : [newWorkItem(patch)];
      return { ...prev, items };
    });
  };

  const copyFromAbove = (visibleIdx: number) => {
    for (let i = visibleIdx - 1; i >= 0; i--) {
      const above = visibleRows[i];
      if (above.shiftStatus === 'Absent' || above.shiftStatus === 'Weekly Off') continue;
      const src = above.items[0];
      if (!src) return;
      const target = visibleRows[visibleIdx];
      updateFirstItem(target.workerId, {
        jobNo: src.jobNo,
        operation: src.operation,
        description: src.description,
        targetQty: src.targetQty,
        unit: src.unit,
        hours: src.hours,
      });
      return;
    }
  };

  const handleCellKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>,
    rowIdx: number,
    colKey: string
  ) => {
    if (e.key === 'd' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      copyFromAbove(rowIdx);
      return;
    }
    if (e.key === 'Enter' || (e.key === 'ArrowDown' && (e.target as HTMLElement).tagName !== 'SELECT')) {
      e.preventDefault();
      for (let i = rowIdx + 1; i < visibleRows.length; i++) {
        const w = visibleRows[i];
        if (w.shiftStatus === 'Absent' || w.shiftStatus === 'Weekly Off') continue;
        const el = document.querySelector<HTMLElement>(`[data-wdr-cell="${w.workerId}:${colKey}"]`);
        if (el) {
          el.focus();
          if (el instanceof HTMLInputElement) el.select();
          break;
        }
      }
    }
  };

  const applyBulk = () => {
    if (selectedIds.size === 0) return;
    if (!bulkJob.trim() && !bulkOp.trim() && !bulkDesc.trim()) return;
    onBulkApply(
      Array.from(selectedIds),
      {
        jobNo: bulkJob.trim(),
        operation: bulkOp.trim(),
        description: bulkDesc.trim(),
        targetQty: bulkTarget.trim(),
        actualQty: bulkActual.trim(),
        unit: bulkUnit,
        hours: Number(bulkHours) || 0,
        ot: Number(bulkOt) || 0,
      },
      bulkMode
    );
    setSelectedIds(new Set());
  };

  const allPresentChecked =
    visibleRows.filter((r) => r.shiftStatus !== 'Absent' && r.shiftStatus !== 'Weekly Off').length > 0 &&
    visibleRows
      .filter((r) => r.shiftStatus !== 'Absent' && r.shiftStatus !== 'Weekly Off')
      .every((r) => selectedIds.has(r.workerId));

  return (
    <div className="space-y-3 pb-16" onClick={() => openMenuId && setOpenMenuId(null)}>
      {/* Speed & Filter Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Quick status pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', 'All', counts.all, 'border-slate-800 bg-slate-900 text-white'],
                ['pending', 'Pending', counts.pending, 'border-amber-600 bg-amber-100 text-amber-950'],
                ['logged', 'Entered', counts.logged, 'border-sky-600 bg-sky-100 text-sky-950'],
                ['verified', 'Verified', counts.verified, 'border-emerald-600 bg-emerald-100 text-emerald-950'],
                ['Absent', 'Absent / Off', counts.Absent, 'border-rose-600 bg-rose-100 text-rose-950'],
              ] as Array<[EntryFilter, string, number, string]>
            ).map(([id, label, count, activeCls]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setFilter(id);
                  if (id === 'Absent') setHideAbsent(false);
                }}
                className={`px-2.5 py-1 rounded-full text-xs font-bold border transition cursor-pointer inline-flex items-center gap-1.5 ${
                  filter === id ? activeCls : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {label} <span className="erp-num opacity-80">{count}</span>
              </button>
            ))}
          </div>

          {/* Right action buttons */}
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onPullBiometric}
              disabled={syncingBiometric}
              className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              title="Pull today's P/H/A/WO & IN/OUT times from biometric attendance"
            >
              <Fingerprint className="w-3.5 h-3.5" />
              {syncingBiometric ? 'Syncing…' : 'Pull Biometric'}
            </button>
            <button
              type="button"
              onClick={onCopyYesterday}
              disabled={copyingYesterday}
              className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              title="Copy Job & Operation from yesterday's entries"
            >
              <Copy className="w-3.5 h-3.5" />
              {copyingYesterday ? 'Copying…' : 'Copy Yesterday'}
            </button>
            <button
              type="button"
              onClick={onVerifyLogged}
              className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              title="Mark all entered rows as Verified"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Verify Entered
            </button>
            <button
              type="button"
              onClick={onSaveAll}
              disabled={saving}
              className="px-4 py-1.5 rounded-xl bg-crm-brand-700 hover:bg-crm-brand-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-2xs"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              {saving ? 'Saving…' : dirtyIds.size > 0 ? `Save All (${dirtyIds.size})` : 'Save All'}
            </button>
          </div>
        </div>

        {/* Search + Trade + Hide Absent */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              ref={searchRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search worker, ID, trade, job no. or work…"
              className="w-full h-9 pl-8 pr-8 rounded-xl border border-slate-300 bg-slate-50/50 text-xs text-slate-900 focus:outline-none focus:bg-white focus:ring-2 focus:ring-crm-brand-200"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={tradeFilter}
            onChange={(e) => setTradeFilter(e.target.value)}
            className="h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <option value="all">All trades</option>
            {trades.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setHideAbsent((v) => !v)}
            className={`h-9 px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
              hideAbsent
                ? 'bg-slate-800 border-slate-800 text-white'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {hideAbsent ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {hideAbsent ? `Absent hidden (${counts.Absent})` : 'Showing all'}
          </button>
        </div>
      </div>

      {/* Excel-like Fast Entry Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-100 border-b border-slate-200 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-700 sticky top-0 z-10">
              <tr>
                <th className="py-2.5 px-2 w-8 text-center">
                  <input
                    type="checkbox"
                    checked={allPresentChecked}
                    onChange={toggleAllVisible}
                    className="w-3.5 h-3.5 accent-crm-brand-700 cursor-pointer"
                    aria-label="Select all present"
                  />
                </th>
                <th className="py-2.5 px-2.5 min-w-[175px]">Worker &amp; Trade</th>
                <th className="py-2.5 px-2 w-[116px] text-center">Att.</th>
                <th className="py-2.5 px-2 min-w-[125px]">Job / UTF No.</th>
                <th className="py-2.5 px-2 min-w-[155px]">Operation</th>
                <th className="py-2.5 px-2 min-w-[175px]">Work Description</th>
                <th className="py-2.5 px-2 min-w-[150px] text-center">Target / Actual / Unit</th>
                <th className="py-2.5 px-2 w-[108px] text-center">Hrs / OT</th>
                <th className="py-2.5 px-2 w-[78px] text-center">Done</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {states.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-14 text-center">
                    <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="font-bold text-slate-800 text-sm">No workers added yet</p>
                    <p className="text-xs text-slate-500 mt-1 mb-3">
                      Import your real 60 staff from Biometric Attendance in one click.
                    </p>
                    <button
                      type="button"
                      onClick={onAddWorker}
                      className="px-4 py-2 rounded-xl bg-crm-brand-700 hover:bg-crm-brand-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" /> Manage / Import Workers
                    </button>
                  </td>
                </tr>
              ) : visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500 text-xs">
                    No workers match the current filter.{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setFilter('all');
                        setTradeFilter('all');
                        setSearch('');
                        setHideAbsent(false);
                      }}
                      className="text-crm-brand-700 font-bold underline cursor-pointer"
                    >
                      Show all
                    </button>
                  </td>
                </tr>
              ) : (
                visibleRows.map((row, rIdx) => {
                  const isOff = row.shiftStatus === 'Absent' || row.shiftStatus === 'Weekly Off';
                  const isDirty = dirtyIds.has(row.workerId);
                  const primary = row.items[0] || newWorkItem();
                  const extraJobs = Math.max(0, row.items.length - 1);
                  const totalHrs = totalHoursOf(row);
                  const totalOt = totalOtOf(row);

                  return (
                    <tr
                      key={row.workerId}
                      className={`transition-colors ${
                        isOff
                          ? 'bg-slate-50/70 text-slate-400'
                          : isDirty
                          ? 'bg-amber-50/40'
                          : row.isVerified
                          ? 'bg-emerald-50/25'
                          : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="py-1.5 px-2 text-center">
                        <input
                          type="checkbox"
                          disabled={isOff}
                          checked={selectedIds.has(row.workerId)}
                          onChange={() => toggleSelect(row.workerId)}
                          className="w-3.5 h-3.5 accent-crm-brand-700 cursor-pointer disabled:opacity-30"
                          aria-label={`Select ${row.workerName}`}
                        />
                      </td>

                      {/* Worker name + trade + biometric badge */}
                      <td className="py-1.5 px-2.5">
                        <button
                          type="button"
                          onClick={() => onOpenDrawer(row.workerId)}
                          className="text-left group cursor-pointer block w-full min-w-0"
                          title="Click to edit details or add 2nd job"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-mono text-slate-400 shrink-0">{String(row.slNo).padStart(2, '0')}</span>
                            <span className={`font-bold truncate group-hover:text-crm-brand-700 group-hover:underline ${isOff ? 'text-slate-500' : 'text-slate-900'}`}>
                              {row.workerName}
                            </span>
                            {isDirty && (
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" title="Unsaved changes" />
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5 text-[10.5px] text-slate-500">
                            <span className="truncate">{row.trade}</span>
                            {row.biometricIn && (
                              <span className="px-1.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono text-[9.5px] font-bold shrink-0">
                                {row.biometricIn}
                              </span>
                            )}
                            {extraJobs > 0 && (
                              <span className="px-1.5 rounded bg-sky-100 text-sky-800 font-bold text-[9.5px] shrink-0">
                                +{extraJobs} job
                              </span>
                            )}
                          </div>
                        </button>
                      </td>

                      {/* Attendance toggle */}
                      <td className="py-1.5 px-1.5">
                        <div className="inline-flex items-center gap-0.5">
                          {SHIFT_STATUSES.map((st) => {
                            const active = row.shiftStatus === st;
                            const cls =
                              st === 'Present'
                                ? active ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-500 border-slate-200 hover:border-emerald-400'
                                : st === 'Half Day'
                                ? active ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-slate-500 border-slate-200 hover:border-amber-400'
                                : st === 'Absent'
                                ? active ? 'bg-rose-600 text-white border-rose-600' : 'bg-white text-slate-500 border-slate-200 hover:border-rose-400'
                                : active ? 'bg-slate-600 text-white border-slate-600' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-400';
                            return (
                              <button
                                key={st}
                                type="button"
                                title={st}
                                onClick={() =>
                                  onUpdateState(row.workerId, (prev) => {
                                    const defHrs = st === 'Half Day' ? 4 : st === 'Present' ? 8 : 0;
                                    const items =
                                      prev.items.length === 1 && (prev.items[0].hours === 0 || prev.items[0].hours === 4 || prev.items[0].hours === 8)
                                        ? [{ ...prev.items[0], hours: defHrs }]
                                        : prev.items;
                                    return { ...prev, shiftStatus: st, items };
                                  })
                                }
                                className={`h-6 px-1.5 rounded border text-[10px] font-bold transition cursor-pointer ${cls}`}
                              >
                                {ATT_SHORT[st]}
                              </button>
                            );
                          })}
                        </div>
                      </td>

                      {isOff ? (
                        <td colSpan={5} className="py-1.5 px-3 text-[11px] italic text-slate-400">
                          {row.shiftStatus} — work entry not required
                        </td>
                      ) : (
                        <>
                          {/* Job / UTF No. */}
                          <td className="py-1.5 px-1.5">
                            <input
                              data-wdr-cell={`${row.workerId}:job`}
                              list="wdr-job-options-table"
                              value={primary.jobNo}
                              onChange={(e) => updateFirstItem(row.workerId, { jobNo: e.target.value })}
                              onKeyDown={(e) => handleCellKeyDown(e, rIdx, 'job')}
                              placeholder="UTF-26-..."
                              className="w-full h-7 px-2 rounded-lg border border-slate-200 bg-white text-[11.5px] font-mono font-bold text-slate-900 focus:outline-none focus:border-crm-brand-600 focus:ring-1 focus:ring-crm-brand-200"
                            />
                          </td>

                          {/* Operation */}
                          <td className="py-1.5 px-1.5">
                            <select
                              data-wdr-cell={`${row.workerId}:op`}
                              value={primary.operation}
                              onChange={(e) => updateFirstItem(row.workerId, { operation: e.target.value })}
                              onKeyDown={(e) => handleCellKeyDown(e, rIdx, 'op')}
                              className="w-full h-7 px-1.5 rounded-lg border border-slate-200 bg-white text-[11.5px] text-slate-800 focus:outline-none focus:border-crm-brand-600"
                            >
                              <option value="">— Operation —</option>
                              {OPERATION_OPTIONS.map((op) => (
                                <option key={op} value={op}>{op}</option>
                              ))}
                            </select>
                          </td>

                          {/* Description */}
                          <td className="py-1.5 px-1.5">
                            <input
                              data-wdr-cell={`${row.workerId}:desc`}
                              type="text"
                              value={primary.description}
                              onChange={(e) => updateFirstItem(row.workerId, { description: e.target.value })}
                              onKeyDown={(e) => handleCellKeyDown(e, rIdx, 'desc')}
                              placeholder="Work done today…"
                              className="w-full h-7 px-2 rounded-lg border border-slate-200 bg-white text-[11.5px] text-slate-900 focus:outline-none focus:border-crm-brand-600 focus:ring-1 focus:ring-crm-brand-200"
                            />
                          </td>

                          {/* Target / Actual / Unit */}
                          <td className="py-1.5 px-1.5">
                            <div className="flex items-center gap-1">
                              <input
                                data-wdr-cell={`${row.workerId}:tgt`}
                                type="text"
                                inputMode="decimal"
                                value={primary.targetQty}
                                onChange={(e) => updateFirstItem(row.workerId, { targetQty: e.target.value })}
                                onKeyDown={(e) => handleCellKeyDown(e, rIdx, 'tgt')}
                                placeholder="Tgt"
                                title="Target quantity"
                                className="w-11 h-7 px-1.5 text-center rounded-lg border border-slate-200 bg-white text-[11px] erp-num focus:outline-none focus:border-crm-brand-600"
                              />
                              <input
                                data-wdr-cell={`${row.workerId}:act`}
                                type="text"
                                inputMode="decimal"
                                value={primary.actualQty}
                                onChange={(e) => updateFirstItem(row.workerId, { actualQty: e.target.value })}
                                onKeyDown={(e) => handleCellKeyDown(e, rIdx, 'act')}
                                placeholder="Act"
                                title="Actual completed quantity"
                                className="w-11 h-7 px-1.5 text-center rounded-lg border border-emerald-200 bg-emerald-50/40 text-[11px] font-bold text-emerald-900 erp-num focus:outline-none focus:border-emerald-600"
                              />
                              <select
                                value={primary.unit}
                                onChange={(e) => updateFirstItem(row.workerId, { unit: e.target.value })}
                                className="w-14 h-7 px-1 rounded-lg border border-slate-200 bg-white text-[10.5px] font-semibold"
                                title="Unit"
                              >
                                {UNIT_OPTIONS.map((u) => (
                                  <option key={u} value={u}>{u}</option>
                                ))}
                              </select>
                            </div>
                          </td>

                          {/* Hrs / OT */}
                          <td className="py-1.5 px-1.5">
                            <div className="flex items-center justify-center gap-1" title={extraJobs > 0 ? `Total across ${row.items.length} jobs: ${totalHrs}h / +${totalOt} OT` : undefined}>
                              <input
                                data-wdr-cell={`${row.workerId}:hrs`}
                                type="number"
                                step="0.5"
                                min="0"
                                max="24"
                                value={primary.hours}
                                onChange={(e) => updateFirstItem(row.workerId, { hours: Number(e.target.value) || 0 })}
                                onKeyDown={(e) => handleCellKeyDown(e, rIdx, 'hrs')}
                                title="Hours worked"
                                className="w-11 h-7 px-1 text-center rounded-lg border border-slate-200 bg-white text-[11px] font-semibold erp-num"
                              />
                              <input
                                data-wdr-cell={`${row.workerId}:ot`}
                                type="number"
                                step="0.5"
                                min="0"
                                max="16"
                                value={primary.ot}
                                onChange={(e) => updateFirstItem(row.workerId, { ot: Number(e.target.value) || 0 })}
                                onKeyDown={(e) => handleCellKeyDown(e, rIdx, 'ot')}
                                title="Overtime hours"
                                className="w-10 h-7 px-1 text-center rounded-lg border border-amber-200 bg-amber-50/40 text-[11px] font-semibold text-amber-900 erp-num"
                              />
                            </div>
                          </td>
                        </>
                      )}

                      {/* Done / Overflow menu */}
                      <td className="py-1.5 px-2 text-center relative">
                        <div className="inline-flex items-center gap-1">
                          {!isOff && (
                            <button
                              type="button"
                              onClick={() => onUpdateState(row.workerId, (prev) => ({ ...prev, isVerified: !prev.isVerified }))}
                              title={row.isVerified ? 'Verified (click to undo)' : 'Mark verified'}
                              className={`w-7 h-7 rounded-lg border inline-flex items-center justify-center transition cursor-pointer ${
                                row.isVerified
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : 'bg-white border-slate-200 text-slate-400 hover:border-emerald-400 hover:text-emerald-600'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuId(openMenuId === row.workerId ? null : row.workerId);
                            }}
                            className="w-7 h-7 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 inline-flex items-center justify-center cursor-pointer"
                            aria-label="More options"
                          >
                            <MoreVertical className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {openMenuId === row.workerId && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-2 top-9 z-40 w-44 rounded-xl bg-white border border-slate-200 shadow-xl py-1 text-left text-xs"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                onOpenDrawer(row.workerId);
                              }}
                              className="w-full px-3 py-2 hover:bg-slate-50 font-semibold text-slate-800 flex items-center gap-2 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5 text-crm-brand-700" /> Edit / Add 2nd Job
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                copyFromAbove(rIdx);
                              }}
                              className="w-full px-3 py-2 hover:bg-slate-50 text-slate-700 flex items-center gap-2 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" /> Copy from row above
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                onResetRow(row.workerId);
                              }}
                              className="w-full px-3 py-2 hover:bg-rose-50 text-rose-600 flex items-center gap-2 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" /> Clear today&apos;s entry
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer keyboard tips */}
        <div className="px-3.5 py-2 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <div className="flex flex-wrap items-center gap-3">
            <span>Showing <b className="text-slate-800">{visibleRows.length}</b> of {states.length} workers</span>
            <span className="hidden sm:inline">• <kbd className="px-1 rounded border border-slate-300 bg-white">Enter</kbd> Next worker</span>
            <span className="hidden sm:inline">• <kbd className="px-1 rounded border border-slate-300 bg-white">Ctrl+D</kbd> Copy row above</span>
            <span className="hidden sm:inline">• <kbd className="px-1 rounded border border-slate-300 bg-white">Ctrl+S</kbd> Save all</span>
          </div>
          <span className="font-bold text-slate-700 erp-num">
            {counts.logged} / {counts.Present} entered · {counts.verified} verified
          </span>
        </div>
      </div>

      <datalist id="wdr-job-options-table">
        {jobOptions.map((j) => (
          <option key={j} value={j} />
        ))}
      </datalist>

      {/* Sticky Bottom Bulk Assignment Bar */}
      {selectedIds.size > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-5xl bg-slate-900 text-white rounded-2xl shadow-2xl border border-slate-700 p-3 flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 pr-2 border-r border-slate-700">
            <span className="px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 text-xs font-black">
              {selectedIds.size}
            </span>
            <span className="text-xs font-bold whitespace-nowrap">selected</span>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="text-slate-400 hover:text-white cursor-pointer"
              title="Clear selection"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <input
            list="wdr-job-options-table"
            value={bulkJob}
            onChange={(e) => setBulkJob(e.target.value)}
            placeholder="Job / UTF No."
            className="h-8 px-2.5 w-28 rounded-lg bg-slate-800 border border-slate-600 text-xs font-mono font-bold text-white placeholder-slate-400"
          />
          <select
            value={bulkOp}
            onChange={(e) => setBulkOp(e.target.value)}
            className="h-8 px-2 rounded-lg bg-slate-800 border border-slate-600 text-xs text-white"
          >
            <option value="">Operation…</option>
            {OPERATION_OPTIONS.map((op) => (
              <option key={op} value={op}>{op}</option>
            ))}
          </select>
          <input
            value={bulkDesc}
            onChange={(e) => setBulkDesc(e.target.value)}
            placeholder="Work description"
            className="h-8 px-2.5 flex-1 min-w-[130px] rounded-lg bg-slate-800 border border-slate-600 text-xs text-white placeholder-slate-400"
          />
          <input
            value={bulkTarget}
            onChange={(e) => setBulkTarget(e.target.value)}
            placeholder="Tgt"
            className="h-8 w-12 px-1.5 text-center rounded-lg bg-slate-800 border border-slate-600 text-xs text-white placeholder-slate-400"
          />
          <input
            value={bulkActual}
            onChange={(e) => setBulkActual(e.target.value)}
            placeholder="Act"
            className="h-8 w-12 px-1.5 text-center rounded-lg bg-slate-800 border border-slate-600 text-xs text-emerald-300 placeholder-slate-400"
          />
          <select
            value={bulkUnit}
            onChange={(e) => setBulkUnit(e.target.value)}
            className="h-8 px-1.5 rounded-lg bg-slate-800 border border-slate-600 text-xs text-white"
          >
            {UNIT_OPTIONS.map((u) => (
              <option key={u} value={u}>{u}</option>
            ))}
          </select>
          <input
            type="number"
            step="0.5"
            min="0"
            value={bulkHours}
            onChange={(e) => setBulkHours(Number(e.target.value) || 0)}
            title="Hours"
            className="h-8 w-12 px-1 text-center rounded-lg bg-slate-800 border border-slate-600 text-xs text-white"
          />
          <input
            type="number"
            step="0.5"
            min="0"
            value={bulkOt}
            onChange={(e) => setBulkOt(Number(e.target.value) || 0)}
            title="OT Hours"
            className="h-8 w-12 px-1 text-center rounded-lg bg-slate-800 border border-slate-600 text-xs text-amber-300"
          />
          <select
            value={bulkMode}
            onChange={(e) => setBulkMode(e.target.value as 'replace' | 'append')}
            className="h-8 px-2 rounded-lg bg-slate-800 border border-slate-600 text-[11px] text-white"
          >
            <option value="replace">Replace</option>
            <option value="append">+ Add job</option>
          </select>
          <button
            type="button"
            onClick={applyBulk}
            className="h-8 px-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black whitespace-nowrap cursor-pointer"
          >
            Apply to {selectedIds.size}
          </button>
        </div>
      )}
    </div>
  );
}
