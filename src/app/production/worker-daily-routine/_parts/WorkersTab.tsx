'use client';

import React, { useMemo, useState } from 'react';
import {
  Plus,
  Fingerprint,
  Trash2,
  Pencil,
  AlertTriangle,
  CheckCircle2,
  X,
  Search,
  Loader2,
} from 'lucide-react';
import type { WorkerMaster } from '@/types/production';
import { TRADE_OPTIONS, normalizeName } from '@/lib/workerRoutineCodec';

export interface BiometricCandidate {
  employeeId: string;
  employeeName: string;
  department: string;
  designation: string;
  mobile?: string;
}

interface WorkersTabProps {
  workers: WorkerMaster[];
  biometricStaff: BiometricCandidate[];
  onRefreshBiometric: () => Promise<BiometricCandidate[]>;
  onAddWorker: (data: { workerName: string; trade: string; phone: string; defaultShift: string }) => Promise<void>;
  onUpdateWorker: (id: string, data: Partial<WorkerMaster>) => Promise<void>;
  onDeleteWorker: (id: string) => Promise<void>;
  onBulkImport: (candidates: BiometricCandidate[]) => Promise<void>;
  onRemoveDuplicates: (ids: string[]) => Promise<void>;
}

export default function WorkersTab({
  workers,
  biometricStaff,
  onRefreshBiometric,
  onAddWorker,
  onUpdateWorker,
  onDeleteWorker,
  onBulkImport,
  onRemoveDuplicates,
}: WorkersTabProps) {
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<WorkerMaster | null>(null);
  const [formName, setFormName] = useState('');
  const [formTrade, setFormTrade] = useState<string>(TRADE_OPTIONS[0]);
  const [formPhone, setFormPhone] = useState('');
  const [formShift, setFormShift] = useState('General');
  const [busy, setBusy] = useState(false);

  // Biometric import modal
  const [showImport, setShowImport] = useState(false);
  const [importDept, setImportDept] = useState('all');
  const [importList, setImportList] = useState<BiometricCandidate[]>([]);
  const [selectedImport, setSelectedImport] = useState<Set<string>>(new Set());
  const [loadingImport, setLoadingImport] = useState(false);

  const duplicateInfo = useMemo(() => {
    const byName = new Map<string, WorkerMaster[]>();
    workers.forEach((w) => {
      const k = normalizeName(w.workerName);
      if (!k) return;
      const arr = byName.get(k) || [];
      arr.push(w);
      byName.set(k, arr);
    });
    const dupSet = new Set<string>();
    const extraIds: string[] = [];
    byName.forEach((arr) => {
      if (arr.length > 1) {
        arr.forEach((w) => dupSet.add(w.id));
        // keep first, mark rest for cleanup
        arr.slice(1).forEach((w) => extraIds.push(w.id));
      }
    });
    return { dupSet, extraIds };
  }, [workers]);

  const existingKeys = useMemo(() => {
    const ids = new Set(workers.map((w) => w.id.toLowerCase()));
    const names = new Set(workers.map((w) => normalizeName(w.workerName)));
    return { ids, names };
  }, [workers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workers.filter((w) => !q || `${w.workerName} ${w.id} ${w.trade}`.toLowerCase().includes(q));
  }, [workers, search]);

  const openAdd = () => {
    setEditing(null);
    setFormName('');
    setFormTrade(TRADE_OPTIONS[0]);
    setFormPhone('');
    setFormShift('General');
    setShowModal(true);
  };

  const openEdit = (w: WorkerMaster) => {
    setEditing(w);
    setFormName(w.workerName);
    setFormTrade(w.trade || TRADE_OPTIONS[0]);
    setFormPhone(w.phone || '');
    setFormShift(w.defaultShift || 'General');
    setShowModal(true);
  };

  const submitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    setBusy(true);
    try {
      if (editing) {
        await onUpdateWorker(editing.id, {
          workerName: formName.trim(),
          trade: formTrade,
          phone: formPhone.trim(),
          defaultShift: formShift,
        });
      } else {
        await onAddWorker({
          workerName: formName.trim(),
          trade: formTrade,
          phone: formPhone.trim(),
          defaultShift: formShift,
        });
      }
      setShowModal(false);
    } finally {
      setBusy(false);
    }
  };

  const openImportModal = async () => {
    setShowImport(true);
    setLoadingImport(true);
    try {
      const list = biometricStaff.length > 0 ? biometricStaff : await onRefreshBiometric();
      setImportList(list);
      const pre = new Set<string>();
      list.forEach((c) => {
        if (!existingKeys.ids.has(c.employeeId.toLowerCase()) && !existingKeys.names.has(normalizeName(c.employeeName))) {
          pre.add(c.employeeId);
        }
      });
      setSelectedImport(pre);
    } finally {
      setLoadingImport(false);
    }
  };

  const importDepts = useMemo(() => {
    const s = new Set<string>();
    importList.forEach((c) => c.department && s.add(c.department));
    return Array.from(s).sort();
  }, [importList]);

  const visibleImport = useMemo(
    () => importList.filter((c) => importDept === 'all' || c.department === importDept),
    [importList, importDept]
  );

  const handleConfirmImport = async () => {
    const chosen = importList.filter((c) => selectedImport.has(c.employeeId));
    if (chosen.length === 0) return;
    setBusy(true);
    try {
      await onBulkImport(chosen);
      setShowImport(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search workers…"
            className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-300 text-xs"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {duplicateInfo.extraIds.length > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onRemoveDuplicates(duplicateInfo.extraIds);
                } finally {
                  setBusy(false);
                }
              }}
              className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5" /> Clean {duplicateInfo.extraIds.length} Duplicate{duplicateInfo.extraIds.length === 1 ? '' : 's'}
            </button>
          )}
          <button
            type="button"
            onClick={openImportModal}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Fingerprint className="w-3.5 h-3.5" /> Import from Biometric
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="px-3.5 py-2 rounded-xl bg-crm-brand-700 hover:bg-crm-brand-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Worker
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-100 border-b border-slate-200 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-700">
              <tr>
                <th className="py-2.5 px-3 w-14">#</th>
                <th className="py-2.5 px-3">ID</th>
                <th className="py-2.5 px-3">Worker Name</th>
                <th className="py-2.5 px-3">Trade</th>
                <th className="py-2.5 px-3">Shift</th>
                <th className="py-2.5 px-3">Phone</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs text-slate-500">
                    No workers found. Click <b>Import from Biometric</b> to load your real staff.
                  </td>
                </tr>
              ) : (
                filtered.map((w) => {
                  const isDup = duplicateInfo.dupSet.has(w.id);
                  return (
                    <tr key={w.id} className={isDup ? 'bg-rose-50/40' : 'hover:bg-slate-50'}>
                      <td className="py-2 px-3 font-mono text-slate-500">{w.slNo}</td>
                      <td className="py-2 px-3 font-mono font-semibold text-slate-700">{w.id}</td>
                      <td className="py-2 px-3 font-bold text-slate-900">
                        {w.workerName}
                        {isDup && (
                          <span className="ml-2 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">
                            Duplicate
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-slate-600">{w.trade}</td>
                      <td className="py-2 px-3 text-slate-600">{w.defaultShift || 'General'}</td>
                      <td className="py-2 px-3 font-mono text-slate-500">{w.phone || '—'}</td>
                      <td className="py-2 px-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(w)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-crm-brand-50 hover:text-crm-brand-700 cursor-pointer"
                            title="Edit"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteWorker(w.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Worker Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[130] bg-slate-900/40 flex items-center justify-center p-4" onClick={() => setShowModal(false)}>
          <form
            onSubmit={submitForm}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900">{editing ? 'Edit Worker' : 'Add Worker'}</h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-600 mb-1">Worker Name *</label>
                <input required value={formName} onChange={(e) => setFormName(e.target.value)} className="w-full h-9 px-3 rounded-xl border border-slate-300" />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Trade</label>
                <select value={formTrade} onChange={(e) => setFormTrade(e.target.value)} className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white">
                  {TRADE_OPTIONS.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Default Shift</label>
                  <select value={formShift} onChange={(e) => setFormShift(e.target.value)} className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white">
                    <option value="General">General</option>
                    <option value="Day">Day</option>
                    <option value="Night">Night</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Phone</label>
                  <input value={formPhone} onChange={(e) => setFormPhone(e.target.value)} className="w-full h-9 px-3 rounded-xl border border-slate-300 font-mono" />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl bg-crm-brand-700 hover:bg-crm-brand-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60">
                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {editing ? 'Update' : 'Save Worker'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Import from Biometric Modal */}
      {showImport && (
        <div className="fixed inset-0 z-[130] bg-slate-900/40 flex items-center justify-center p-4" onClick={() => setShowImport(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-slate-900">Import Workers from Biometric Attendance</h3>
                <p className="text-xs text-slate-500">Existing workers are skipped automatically (no duplicates).</p>
              </div>
              <button type="button" onClick={() => setShowImport(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <select
                value={importDept}
                onChange={(e) => setImportDept(e.target.value)}
                className="h-8 px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
              >
                <option value="all">All departments ({importList.length})</option>
                {importDepts.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    const next = new Set(selectedImport);
                    visibleImport.forEach((c) => {
                      if (!existingKeys.ids.has(c.employeeId.toLowerCase()) && !existingKeys.names.has(normalizeName(c.employeeName))) {
                        next.add(c.employeeId);
                      }
                    });
                    setSelectedImport(next);
                  }}
                  className="font-bold text-crm-brand-700 hover:underline cursor-pointer"
                >
                  Select all new
                </button>
                <button type="button" onClick={() => setSelectedImport(new Set())} className="text-slate-500 hover:underline cursor-pointer">
                  Clear
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {loadingImport ? (
                <div className="col-span-full py-12 text-center text-xs text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" /> Loading biometric staff…
                </div>
              ) : visibleImport.length === 0 ? (
                <div className="col-span-full py-10 text-center text-xs text-slate-400">No biometric employees returned.</div>
              ) : (
                visibleImport.map((c) => {
                  const exists =
                    existingKeys.ids.has(c.employeeId.toLowerCase()) || existingKeys.names.has(normalizeName(c.employeeName));
                  const checked = selectedImport.has(c.employeeId);
                  return (
                    <button
                      key={c.employeeId}
                      type="button"
                      disabled={exists}
                      onClick={() => {
                        setSelectedImport((prev) => {
                          const next = new Set(prev);
                          if (next.has(c.employeeId)) next.delete(c.employeeId);
                          else next.add(c.employeeId);
                          return next;
                        });
                      }}
                      className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 text-xs ${
                        exists
                          ? 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed'
                          : checked
                          ? 'bg-emerald-50 border-emerald-500 cursor-pointer'
                          : 'bg-white border-slate-200 hover:border-slate-400 cursor-pointer'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">{c.employeeName}</div>
                        <div className="text-[10.5px] text-slate-500 truncate">{c.employeeId} · {c.department || c.designation}</div>
                      </div>
                      {exists ? (
                        <span className="text-[10px] font-bold text-slate-500 shrink-0">Added</span>
                      ) : checked ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">{selectedImport.size} selected to import</span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setShowImport(false)} className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer">
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy || selectedImport.size === 0}
                  onClick={handleConfirmImport}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Import {selectedImport.size} Workers
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
