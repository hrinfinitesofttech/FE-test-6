'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  CheckCircle2,
  Clock,
  ChevronRight,
  Save,
  Fingerprint,
} from 'lucide-react';
import {
  OPERATION_OPTIONS,
  SHIFT_STATUSES,
  UNIT_OPTIONS,
  type ShiftStatus,
  type WorkItem,
  type WorkItemStatus,
  type WorkerDayState,
  newWorkItem,
  round2,
} from '@/lib/workerRoutineCodec';

interface EntryDetailDrawerProps {
  state: WorkerDayState | null;
  jobOptions: string[];
  hasNext: boolean;
  onClose: () => void;
  onSave: (nextState: WorkerDayState, goNext: boolean) => void;
}

export default function EntryDetailDrawer({
  state,
  jobOptions,
  hasNext,
  onClose,
  onSave,
}: EntryDetailDrawerProps) {
  const [draft, setDraft] = useState<WorkerDayState | null>(null);

  useEffect(() => {
    if (!state) {
      setDraft(null);
      return;
    }
    setDraft({
      ...state,
      items: state.items.length > 0 ? state.items.map((it) => ({ ...it })) : [newWorkItem()],
    });
  }, [state]);

  if (!draft) return null;

  const isOff = draft.shiftStatus === 'Absent' || draft.shiftStatus === 'Weekly Off';
  const totalHrs = isOff ? 0 : round2(draft.items.reduce((s, it) => s + (Number(it.hours) || 0), 0));
  const totalOt = isOff ? 0 : round2(draft.items.reduce((s, it) => s + (Number(it.ot) || 0), 0));

  const updateItem = (idx: number, patch: Partial<WorkItem>) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const items = prev.items.map((it, i) => (i === idx ? { ...it, ...patch } : it));
      return { ...prev, items };
    });
  };

  const addJob = () => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        shiftStatus: prev.shiftStatus === 'Absent' || prev.shiftStatus === 'Weekly Off' ? 'Present' : prev.shiftStatus,
        items: [...prev.items, newWorkItem({ hours: 0, ot: 0 })],
      };
    });
  };

  const removeJob = (idx: number) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const next = prev.items.filter((_, i) => i !== idx);
      return { ...prev, items: next.length > 0 ? next : [newWorkItem({ hours: 8, ot: 0 })] };
    });
  };

  const setAttendance = (shiftStatus: ShiftStatus) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const defaultHrs = shiftStatus === 'Half Day' ? 4 : shiftStatus === 'Present' ? 8 : 0;
      const items =
        prev.items.length === 1 && (shiftStatus === 'Half Day' || shiftStatus === 'Present') && (prev.items[0].hours === 0 || prev.items[0].hours === 4 || prev.items[0].hours === 8)
          ? [{ ...prev.items[0], hours: defaultHrs }]
          : prev.items;
      return { ...prev, shiftStatus, items };
    });
  };

  return (
    <div className="fixed inset-0 z-[120] bg-slate-900/40 backdrop-blur-[1px] flex justify-end" onClick={onClose}>
      <div
        className="w-full max-w-xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col animate-in slide-in-from-right duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-black text-slate-900 truncate">{draft.workerName}</h2>
              <span className="px-2 py-0.5 rounded-full text-[10.5px] font-mono font-bold bg-slate-200 text-slate-700">
                {draft.workerId}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-500">
              <span>{draft.trade}</span>
              <span>·</span>
              <span className="font-mono">{draft.date}</span>
              {(draft.biometricIn || draft.biometricOut) && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10.5px] font-bold">
                  <Fingerprint className="w-3 h-3" />
                  IN {draft.biometricIn || '--'} / OUT {draft.biometricOut || '--'}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 hover:text-slate-900 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Attendance selector */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">Attendance</span>
            <div className="flex items-center gap-1.5">
              {SHIFT_STATUSES.map((st) => {
                const active = draft.shiftStatus === st;
                const cls =
                  st === 'Present'
                    ? active ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50'
                    : st === 'Half Day'
                    ? active ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-50'
                    : st === 'Absent'
                    ? active ? 'bg-rose-600 text-white border-rose-600' : 'bg-white text-rose-800 border-rose-200 hover:bg-rose-50'
                    : active ? 'bg-slate-700 text-white border-slate-700' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50';
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setAttendance(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${cls}`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
          </div>

          {isOff ? (
            <div className="p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center text-xs text-slate-500">
              Marked as <b className="text-slate-800">{draft.shiftStatus}</b>. Work entry is not required.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                  Daily Work Entries ({draft.items.length})
                </span>
                <button
                  type="button"
                  onClick={addJob}
                  className="px-3 py-1.5 rounded-lg bg-crm-brand-50 hover:bg-crm-brand-100 text-crm-brand-800 border border-crm-brand-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add 2nd Job
                </button>
              </div>

              {draft.items.map((item, idx) => (
                <div key={item.id} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-crm-brand-700">
                      Job Entry #{idx + 1}
                    </span>
                    <div className="flex items-center gap-2">
                      <select
                        value={item.status}
                        onChange={(e) => updateItem(idx, { status: e.target.value as WorkItemStatus })}
                        className="px-2 py-1 text-[11px] font-bold rounded-lg border border-slate-300 bg-white text-slate-800"
                      >
                        <option value="Pending">Pending</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                      </select>
                      {draft.items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeJob(idx)}
                          className="p-1 text-rose-500 hover:bg-rose-50 rounded-md cursor-pointer"
                          title="Remove job entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Job / UTF No.</label>
                      <input
                        list="wdr-job-options-drawer"
                        value={item.jobNo}
                        onChange={(e) => updateItem(idx, { jobNo: e.target.value })}
                        placeholder="e.g. UTF-26-203 or GEN-SHOP"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-crm-brand-200"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Operation</label>
                      <select
                        value={item.operation}
                        onChange={(e) => updateItem(idx, { operation: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-crm-brand-200"
                      >
                        <option value="">-- Select Operation --</option>
                        {OPERATION_OPTIONS.map((op) => (
                          <option key={op} value={op}>{op}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Work Description</label>
                    <textarea
                      rows={2}
                      value={item.description}
                      onChange={(e) => updateItem(idx, { description: e.target.value })}
                      placeholder="Describe what work was done today…"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-crm-brand-200"
                    />
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Target Qty</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={item.targetQty}
                        onChange={(e) => updateItem(idx, { targetQty: e.target.value })}
                        placeholder="5"
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold erp-num focus:outline-none focus:ring-2 focus:ring-crm-brand-200"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Actual Qty</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={item.actualQty}
                        onChange={(e) => updateItem(idx, { actualQty: e.target.value })}
                        placeholder="4"
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-emerald-800 erp-num focus:outline-none focus:ring-2 focus:ring-crm-brand-200"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Unit</label>
                      <select
                        value={item.unit}
                        onChange={(e) => updateItem(idx, { unit: e.target.value })}
                        className="w-full px-2 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                      >
                        {UNIT_OPTIONS.map((u) => (
                          <option key={u} value={u}>{u}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Hours</label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max="24"
                        value={item.hours}
                        onChange={(e) => updateItem(idx, { hours: Number(e.target.value) || 0 })}
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold erp-num"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">OT Hrs</label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max="16"
                        value={item.ot}
                        onChange={(e) => updateItem(idx, { ot: Number(e.target.value) || 0 })}
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-amber-800 erp-num"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Remarks (Optional)</label>
                    <input
                      type="text"
                      value={item.remarks}
                      onChange={(e) => updateItem(idx, { remarks: e.target.value })}
                      placeholder="Any delay, rework or material note…"
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs"
                    />
                  </div>
                </div>
              ))}

              <datalist id="wdr-job-options-drawer">
                {jobOptions.map((j) => (
                  <option key={j} value={j} />
                ))}
              </datalist>
            </div>
          )}

          {/* Verification toggle */}
          <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 bg-white cursor-pointer hover:bg-slate-50">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className={`w-5 h-5 ${draft.isVerified ? 'text-emerald-600' : 'text-slate-300'}`} />
              <div>
                <div className="text-xs font-bold text-slate-900">Supervisor Verified</div>
                <div className="text-[11px] text-slate-500">Mark this worker&apos;s daily entry as checked &amp; approved</div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={draft.isVerified}
              onChange={(e) => setDraft((prev) => (prev ? { ...prev, isVerified: e.target.checked } : prev))}
              className="w-4 h-4 accent-emerald-600 cursor-pointer"
            />
          </label>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1 font-bold text-slate-900 erp-num">
              <Clock className="w-3.5 h-3.5 text-crm-brand-700" /> {totalHrs} hrs
            </span>
            <span className="font-bold text-amber-700 erp-num">+{totalOt} OT</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onSave(draft, false)}
              className="px-4 py-2 rounded-xl bg-crm-brand-700 hover:bg-crm-brand-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Save
            </button>
            {hasNext && (
              <button
                type="button"
                onClick={() => onSave(draft, true)}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                Save &amp; Next <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
