'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ClipboardList,
  Layers,
  BarChart3,
  Users,
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { DateInput } from '@/components/ui/DateInput';
import { UmaLoader } from '@/components/common/UmaLoader';
import { useERP } from '@/context/ERPContext';
import { toast } from '@/context/ToastContext';
import { api } from '@/lib/apiClient';
import { printContent } from '@/lib/printUtils';
import type { WorkerMaster } from '@/types/production';
import {
  type WorkerDayState,
  downloadCsv,
  emptyDayState,
  fmtFriendlyDate,
  formatItemQty,
  formatWorkSummary,
  isWorkerLogged,
  localISO,
  localMonth,
  newWorkItem,
  normalizeName,
  parseRoutineRecord,
  parseShiftStatus,
  serializeRoutineState,
  shiftDay,
  totalHoursOf,
  totalOtOf,
} from '@/lib/workerRoutineCodec';
import OverviewTab from './_parts/OverviewTab';
import WorkerEntryTab, { type EntryFilter } from './_parts/WorkerEntryTab';
import TeamModeTab from './_parts/TeamModeTab';
import MonthlyReportsTab from './_parts/MonthlyReportsTab';
import WorkersTab, { type BiometricCandidate } from './_parts/WorkersTab';
import EntryDetailDrawer from './_parts/EntryDetailDrawer';

type Tab = 'overview' | 'entry' | 'team' | 'reports' | 'workers';

function asArray(res: any): any[] {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.results)) return res.results;
  return [];
}

function normalizeWorker(raw: any, fallbackSl: number): WorkerMaster {
  return {
    id: String(raw?.id || raw?.workerId || `WRK-${String(fallbackSl).padStart(3, '0')}`),
    slNo: Number(raw?.slNo ?? raw?.sl_no ?? fallbackSl),
    workerName: String(raw?.workerName || raw?.worker_name || raw?.id || 'Worker').trim(),
    trade: String(raw?.trade || 'Fitter / Fabricator').trim(),
    defaultShift: String(raw?.defaultShift || raw?.default_shift || 'General').trim(),
    phone: String(raw?.phone || '').trim(),
    isActive: raw?.isActive !== undefined ? Boolean(raw.isActive) : raw?.is_active !== undefined ? Boolean(raw.is_active) : true,
  };
}

export default function WorkerDailyRoutinePage() {
  const { projectJobs, currentUser } = useERP() as any;

  const defaultSupervisor = useMemo(() => {
    const full = currentUser?.name || `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim();
    return full || 'Production Supervisor';
  }, [currentUser]);

  const [tab, setTab] = useState<Tab>('overview');
  const [date, setDate] = useState<string>(() => localISO());
  const [month, setMonth] = useState<string>(() => localMonth());
  const [entryFilter, setEntryFilter] = useState<EntryFilter>('all');

  const [workers, setWorkers] = useState<WorkerMaster[]>([]);
  const [dayStates, setDayStates] = useState<Record<string, WorkerDayState>>({});
  const [dirtyIds, setDirtyIds] = useState<Set<string>>(new Set());
  const [monthRecords, setMonthRecords] = useState<WorkerDayState[]>([]);
  const [biometricStaff, setBiometricStaff] = useState<BiometricCandidate[]>([]);
  const [biometricLoaded, setBiometricLoaded] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingMonth, setLoadingMonth] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncingBio, setSyncingBio] = useState(false);
  const [copyingYesterday, setCopyingYesterday] = useState(false);
  const [drawerWorkerId, setDrawerWorkerId] = useState<string | null>(null);

  const loadSeq = useRef(0);
  const dirtyRef = useRef(dirtyIds);
  dirtyRef.current = dirtyIds;

  // Dynamic live job numbers from ERP projects + General shopfloor
  const jobOptions = useMemo(() => {
    const set = new Set<string>();
    (projectJobs || []).forEach((p: any) => {
      const code = String(p?.projectNumber || p?.jobNumber || '').trim();
      if (code) set.add(code);
    });
    Object.values(dayStates).forEach((s) =>
      s.items.forEach((it) => {
        if (it.jobNo.trim()) set.add(it.jobNo.trim());
      })
    );
    set.add('GEN-SHOP');
    return Array.from(set).sort();
  }, [projectJobs, dayStates]);

  const loadWorkersAndDay = useCallback(
    async (targetDate: string) => {
      const seq = ++loadSeq.current;
      setLoading(true);
      try {
        const [wRes, rRes] = await Promise.all([
          api.production.workers.list({ isActive: true }),
          api.production.workerRoutines.list({ date: targetDate }),
        ]);
        if (seq !== loadSeq.current) return;

        const wList = asArray(wRes)
          .map((w, i) => normalizeWorker(w, i + 1))
          .sort((a, b) => a.slNo - b.slNo || a.workerName.localeCompare(b.workerName));
        setWorkers(wList);

        const workerById = new Map(wList.map((w) => [w.id, w]));
        const nextMap: Record<string, WorkerDayState> = {};

        // Seed every active worker with an empty state first
        wList.forEach((w) => {
          nextMap[w.id] = emptyDayState(w, targetDate, defaultSupervisor);
        });

        // Overlay saved DB routines
        asArray(rRes).forEach((raw) => {
          const parsed = parseRoutineRecord(raw, undefined, targetDate);
          if (!parsed.workerId) return;
          const matched =
            workerById.get(parsed.workerId) ||
            wList.find((w) => normalizeName(w.workerName) === normalizeName(parsed.workerName));
          if (matched) {
            nextMap[matched.id] = {
              ...parsed,
              workerId: matched.id,
              workerName: matched.workerName,
              trade: parsed.trade || matched.trade,
              slNo: matched.slNo,
              supervisorName: parsed.supervisorName || defaultSupervisor,
            };
          }
        });

        setDayStates(nextMap);
        setDirtyIds(new Set());
        setBiometricLoaded(false);
      } catch (err: any) {
        toast.error(err?.message || 'Could not load worker daily routines');
      } finally {
        if (seq === loadSeq.current) setLoading(false);
      }
    },
    [defaultSupervisor]
  );

  const loadMonth = useCallback(async (targetMonth: string) => {
    setLoadingMonth(true);
    try {
      const res = await api.production.workerRoutines.list({ month: targetMonth });
      const parsed = asArray(res).map((raw) => parseRoutineRecord(raw, undefined, raw?.date || `${targetMonth}-01`));
      setMonthRecords(parsed);
    } catch (err: any) {
      toast.error(err?.message || 'Could not load monthly report');
    } finally {
      setLoadingMonth(false);
    }
  }, []);

  useEffect(() => {
    loadWorkersAndDay(date);
  }, [date, loadWorkersAndDay]);

  useEffect(() => {
    if (tab === 'reports') loadMonth(month);
  }, [tab, month, loadMonth]);

  // Warn before closing tab with unsaved changes
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current.size > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  const orderedStates = useMemo(
    () =>
      workers
        .map((w) => dayStates[w.id] || emptyDayState(w, date, defaultSupervisor))
        .sort((a, b) => a.slNo - b.slNo || a.workerName.localeCompare(b.workerName)),
    [workers, dayStates, date, defaultSupervisor]
  );

  const saveRows = useCallback(
    async (idsToSave: string[], customMap?: Record<string, WorkerDayState>, quiet = false) => {
      const source = customMap || dayStates;
      const payload = idsToSave
        .map((id) => source[id])
        .filter(Boolean)
        .map((st) => serializeRoutineState({ ...st, supervisorName: st.supervisorName || defaultSupervisor }));
      if (payload.length === 0) {
        if (!quiet) toast.info('No unsaved changes');
        return;
      }
      setSaving(true);
      try {
        await api.production.workerRoutines.bulkUpsert(payload);
        setDirtyIds((prev) => {
          const next = new Set(prev);
          idsToSave.forEach((id) => next.delete(id));
          return next;
        });
        if (!quiet) toast.success(`Saved ${payload.length} worker entr${payload.length === 1 ? 'y' : 'ies'}`);
      } catch (err: any) {
        toast.error(err?.message || 'Failed to save work routines');
      } finally {
        setSaving(false);
      }
    },
    [dayStates, defaultSupervisor]
  );

  const handleSaveAll = useCallback(async () => {
    const ids = dirtyIds.size > 0 ? Array.from(dirtyIds) : orderedStates.filter(isWorkerLogged).map((s) => s.workerId);
    await saveRows(ids);
  }, [dirtyIds, orderedStates, saveRows]);

  // Global Ctrl+S shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveAll();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleSaveAll]);

  const updateWorkerState = useCallback((workerId: string, updater: (prev: WorkerDayState) => WorkerDayState) => {
    setDayStates((prev) => {
      const cur = prev[workerId];
      if (!cur) return prev;
      return { ...prev, [workerId]: updater(cur) };
    });
    setDirtyIds((prev) => new Set(prev).add(workerId));
  }, []);

  const fetchBiometricList = useCallback(async (): Promise<BiometricCandidate[]> => {
    const res: any = await api.hr.attendance.dailySheet({ date }, true);
    const list: BiometricCandidate[] = (res?.employees || []).map((e: any) => ({
      employeeId: String(e.employeeId || e.employeeCode || ''),
      employeeName: String(e.employeeName || '').trim(),
      department: String(e.department || '').trim(),
      designation: String(e.designation || '').trim(),
      mobile: String(e.mobile || '').trim(),
    }));
    setBiometricStaff(list);
    return list;
  }, [date]);

  const handlePullBiometric = useCallback(async () => {
    setSyncingBio(true);
    try {
      const res: any = await api.hr.attendance.dailySheet({ date }, true);
      const emps: any[] = res?.employees || [];
      if (emps.length === 0) {
        toast.warning('No biometric attendance records found for this date.');
        return;
      }
      setBiometricStaff(
        emps.map((e: any) => ({
          employeeId: String(e.employeeId || e.employeeCode || ''),
          employeeName: String(e.employeeName || '').trim(),
          department: String(e.department || '').trim(),
          designation: String(e.designation || '').trim(),
          mobile: String(e.mobile || '').trim(),
        }))
      );

      const byId = new Map<string, any>();
      const byName = new Map<string, any>();
      emps.forEach((e) => {
        if (e.employeeId) byId.set(String(e.employeeId).toLowerCase(), e);
        if (e.employeeName) byName.set(normalizeName(e.employeeName), e);
      });

      let matchedCount = 0;
      const changed: string[] = [];
      setDayStates((prev) => {
        const next = { ...prev };
        workers.forEach((w) => {
          const hit = byId.get(w.id.toLowerCase()) || byName.get(normalizeName(w.workerName));
          if (!hit) return;
          matchedCount += 1;
          const status = parseShiftStatus(hit.status);
          const cur = prev[w.id] || emptyDayState(w, date, defaultSupervisor);
          const bioHours = Number(hit.totalHours || 0);
          const defaultHrs = status === 'Half Day' ? 4 : status === 'Present' ? (bioHours > 0 ? bioHours : 8) : 0;
          const items =
            cur.items.length === 1 && !isWorkerLogged(cur)
              ? [{ ...cur.items[0], hours: defaultHrs }]
              : cur.items;
          next[w.id] = {
            ...cur,
            shiftStatus: status,
            biometricIn: hit.firstIn || '',
            biometricOut: hit.lastOut || '',
            biometricStatus: hit.status || '',
            biometricHours: bioHours || undefined,
            items,
          };
          changed.push(w.id);
        });
        return next;
      });
      if (changed.length > 0) {
        setDirtyIds((prev) => {
          const s = new Set(prev);
          changed.forEach((id) => s.add(id));
          return s;
        });
      }
      setBiometricLoaded(true);
      if (matchedCount === 0) {
        toast.warning('0 workers matched biometric staff. Use Worker Management → Import from Biometric.');
      } else {
        toast.success(`Matched ${matchedCount} worker(s) from biometric attendance. Click Save All to persist.`);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to pull biometric attendance');
    } finally {
      setSyncingBio(false);
    }
  }, [date, workers, defaultSupervisor]);

  const handleCopyYesterday = useCallback(async () => {
    setCopyingYesterday(true);
    try {
      let foundRows: any[] = [];
      let foundDate = '';
      for (let back = 1; back <= 4; back++) {
        const d = shiftDay(date, -back);
        const res = asArray(await api.production.workerRoutines.list({ date: d }));
        const hasWork = res.some((r) => {
          const p = parseRoutineRecord(r, undefined, d);
          return isWorkerLogged(p);
        });
        if (hasWork) {
          foundRows = res;
          foundDate = d;
          break;
        }
      }
      if (!foundDate) {
        toast.warning('No logged work entries found in the last 4 days.');
        return;
      }
      const prevMap = new Map<string, ReturnType<typeof parseRoutineRecord>>();
      foundRows.forEach((raw) => {
        const p = parseRoutineRecord(raw, undefined, foundDate);
        if (p.workerId) prevMap.set(p.workerId, p);
        if (p.workerName) prevMap.set(normalizeName(p.workerName), p);
      });

      let copied = 0;
      const changed: string[] = [];
      setDayStates((prev) => {
        const next = { ...prev };
        workers.forEach((w) => {
          const cur = prev[w.id];
          if (!cur || cur.shiftStatus === 'Absent' || cur.shiftStatus === 'Weekly Off') return;
          if (isWorkerLogged(cur)) return; // never overwrite already entered work
          const old = prevMap.get(w.id) || prevMap.get(normalizeName(w.workerName));
          if (!old || !isWorkerLogged(old)) return;
          next[w.id] = {
            ...cur,
            isVerified: false,
            items: old.items.map((it) =>
              newWorkItem({
                jobNo: it.jobNo,
                operation: it.operation,
                description: it.description,
                targetQty: it.targetQty,
                actualQty: '',
                unit: it.unit,
                hours: it.hours || (cur.shiftStatus === 'Half Day' ? 4 : 8),
                ot: 0,
                status: 'In Progress',
                remarks: '',
              })
            ),
          };
          changed.push(w.id);
          copied += 1;
        });
        return next;
      });
      if (changed.length > 0) {
        setDirtyIds((prev) => {
          const s = new Set(prev);
          changed.forEach((id) => s.add(id));
          return s;
        });
        toast.success(`Copied ${copied} worker entries from ${fmtFriendlyDate(foundDate)}. Update Actual Qty & Save All.`);
      } else {
        toast.info('All present workers already have entries filled.');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to copy previous day entries');
    } finally {
      setCopyingYesterday(false);
    }
  }, [date, workers]);

  const handleBulkApply = useCallback(
    async (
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
      saveNow = false
    ) => {
      const nextMap: Record<string, WorkerDayState> = { ...dayStates };
      workerIds.forEach((id) => {
        const cur = nextMap[id];
        if (!cur) return;
        const item = newWorkItem({
          jobNo: payload.jobNo,
          operation: payload.operation,
          description: payload.description,
          targetQty: payload.targetQty,
          actualQty: payload.actualQty,
          unit: payload.unit,
          hours: payload.hours,
          ot: payload.ot,
          status: payload.actualQty ? 'Completed' : 'In Progress',
        });
        const items =
          mode === 'append' && isWorkerLogged(cur)
            ? [...cur.items, item]
            : [item];
        nextMap[id] = {
          ...cur,
          shiftStatus: cur.shiftStatus === 'Absent' || cur.shiftStatus === 'Weekly Off' ? 'Present' : cur.shiftStatus,
          items,
        };
      });
      setDayStates(nextMap);
      setDirtyIds((prev) => {
        const s = new Set(prev);
        workerIds.forEach((id) => s.add(id));
        return s;
      });
      if (saveNow) {
        await saveRows(workerIds, nextMap);
      } else {
        toast.success(`Applied to ${workerIds.length} workers. Click Save All to persist.`);
      }
    },
    [dayStates, saveRows]
  );

  const handleVerifyLogged = useCallback(() => {
    const ids: string[] = [];
    setDayStates((prev) => {
      const next = { ...prev };
      Object.values(prev).forEach((s) => {
        if (s.shiftStatus !== 'Absent' && s.shiftStatus !== 'Weekly Off' && isWorkerLogged(s) && !s.isVerified) {
          next[s.workerId] = { ...s, isVerified: true };
          ids.push(s.workerId);
        }
      });
      return next;
    });
    if (ids.length === 0) {
      toast.info('No unverified entered rows found.');
      return;
    }
    setDirtyIds((prev) => {
      const s = new Set(prev);
      ids.forEach((id) => s.add(id));
      return s;
    });
    toast.success(`Marked ${ids.length} rows Verified. Click Save All to persist.`);
  }, []);

  const handleResetRow = useCallback((workerId: string) => {
    const w = workers.find((x) => x.id === workerId);
    if (!w) return;
    setDayStates((prev) => ({
      ...prev,
      [workerId]: emptyDayState(w, date, defaultSupervisor),
    }));
    setDirtyIds((prev) => new Set(prev).add(workerId));
  }, [workers, date, defaultSupervisor]);

  const handleDrawerSave = useCallback(
    async (nextState: WorkerDayState, goNext: boolean) => {
      const nextMap = { ...dayStates, [nextState.workerId]: nextState };
      setDayStates(nextMap);
      await saveRows([nextState.workerId], nextMap, true);
      toast.success(`Saved ${nextState.workerName}`);
      if (goNext) {
        const present = orderedStates.filter((s) => s.shiftStatus !== 'Absent' && s.shiftStatus !== 'Weekly Off');
        const idx = present.findIndex((s) => s.workerId === nextState.workerId);
        if (idx >= 0 && idx + 1 < present.length) {
          setDrawerWorkerId(present[idx + 1].workerId);
          return;
        }
      }
      setDrawerWorkerId(null);
    },
    [dayStates, saveRows, orderedStates]
  );

  // Worker CRUD handlers
  const handleAddWorker = useCallback(
    async (data: { workerName: string; trade: string; phone: string; defaultShift: string }) => {
      const maxSl = workers.reduce((m, w) => Math.max(m, w.slNo || 0), 0);
      const res = await api.production.workers.create({
        slNo: maxSl + 1,
        workerName: data.workerName,
        trade: data.trade,
        phone: data.phone,
        defaultShift: data.defaultShift,
        isActive: true,
      });
      if (res) {
        toast.success(`Added ${data.workerName}`);
        await loadWorkersAndDay(date);
      }
    },
    [workers, date, loadWorkersAndDay]
  );

  const handleUpdateWorker = useCallback(
    async (id: string, data: Partial<WorkerMaster>) => {
      await api.production.workers.update(id, data);
      toast.success('Worker updated');
      await loadWorkersAndDay(date);
    },
    [date, loadWorkersAndDay]
  );

  const handleDeleteWorker = useCallback(
    async (id: string) => {
      await api.production.workers.delete(id);
      toast.success('Worker removed');
      await loadWorkersAndDay(date);
    },
    [date, loadWorkersAndDay]
  );

  const handleBulkImportWorkers = useCallback(
    async (candidates: BiometricCandidate[]) => {
      let nextSl = workers.reduce((m, w) => Math.max(m, w.slNo || 0), 0) + 1;
      let created = 0;
      for (const c of candidates) {
        try {
          await api.production.workers.create({
            id: c.employeeId,
            slNo: nextSl++,
            workerName: c.employeeName,
            trade: c.designation && c.designation !== 'Machine Staff' ? c.designation : c.department || 'Production Staff',
            phone: c.mobile || '',
            defaultShift: 'General',
            isActive: true,
          });
          created += 1;
        } catch {
          /* skip already-existing id */
        }
      }
      toast.success(`Imported ${created} worker(s) from biometric attendance`);
      await loadWorkersAndDay(date);
    },
    [workers, date, loadWorkersAndDay]
  );

  const handleRemoveDuplicates = useCallback(
    async (ids: string[]) => {
      for (const id of ids) {
        try {
          await api.production.workers.delete(id);
        } catch {
          /* continue */
        }
      }
      toast.success(`Removed ${ids.length} duplicate worker row(s)`);
      await loadWorkersAndDay(date);
    },
    [date, loadWorkersAndDay]
  );

  const handleDailyExport = () => {
    downloadCsv(
      `Worker_Daily_Routine_${date}.csv`,
      ['SL #', 'Worker ID', 'Worker Name', 'Trade', 'Attendance', 'Job No.', 'Work Summary', 'Qty', 'Hours', 'OT', 'Verified'],
      orderedStates.map((s) => [
        s.slNo,
        s.workerId,
        s.workerName,
        s.trade,
        s.shiftStatus,
        s.items.map((it) => it.jobNo).filter(Boolean).join(', '),
        formatWorkSummary(s),
        s.items.map(formatItemQty).filter(Boolean).join(' | '),
        totalHoursOf(s),
        totalOtOf(s),
        s.isVerified ? 'Yes' : 'No',
      ])
    );
  };

  const drawerState = drawerWorkerId ? dayStates[drawerWorkerId] || null : null;
  const drawerHasNext = useMemo(() => {
    if (!drawerWorkerId) return false;
    const present = orderedStates.filter((s) => s.shiftStatus !== 'Absent' && s.shiftStatus !== 'Weekly Off');
    const idx = present.findIndex((s) => s.workerId === drawerWorkerId);
    return idx >= 0 && idx + 1 < present.length;
  }, [drawerWorkerId, orderedStates]);

  const today = localISO();
  const pendingCount = orderedStates.filter((s) => s.shiftStatus !== 'Absent' && s.shiftStatus !== 'Weekly Off' && !isWorkerLogged(s)).length;

  const tabs: Array<{ id: Tab; label: string; icon: any; badge?: number }> = [
    { id: 'overview', label: 'Daily Overview', icon: Activity },
    { id: 'entry', label: 'Worker Entry', icon: ClipboardList, badge: pendingCount || undefined },
    { id: 'team', label: 'Job / Team Mode', icon: Layers },
    { id: 'reports', label: 'Monthly Reports', icon: BarChart3 },
    { id: 'workers', label: 'Workers', icon: Users, badge: workers.length || undefined },
  ];

  return (
    <div className="space-y-4 pb-8">
      {/* Compact Header Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs px-4 py-3 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h1 className="text-lg font-black tracking-tight text-slate-900 leading-tight">
              Worker Daily Management
            </h1>
            <p className="text-[11px] text-slate-500">
              Supervisor: <b className="text-slate-800">{defaultSupervisor}</b>
            </p>
          </div>

          {tab !== 'reports' && tab !== 'workers' && (
            <div className="flex items-center gap-1.5 pl-3 border-l border-slate-200">
              <button
                type="button"
                onClick={() => setDate(shiftDay(date, -1))}
                className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center cursor-pointer"
                aria-label="Previous day"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <DateInput
                value={date}
                max={today}
                onChange={(e) => e.target.value && setDate(e.target.value)}
                className="h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-900"
                aria-label="Select date"
              />
              <button
                type="button"
                disabled={date >= today}
                onClick={() => setDate(shiftDay(date, 1))}
                className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center cursor-pointer disabled:opacity-40"
                aria-label="Next day"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              {date !== today && (
                <button
                  type="button"
                  onClick={() => setDate(today)}
                  className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Today
                </button>
              )}
              <span className="hidden md:inline text-xs font-semibold text-slate-500 ml-1">
                {fmtFriendlyDate(date)}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border border-slate-200 bg-slate-50">
            {saving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-crm-brand-600" />
                <span className="text-crm-brand-700">Saving…</span>
              </>
            ) : dirtyIds.size > 0 ? (
              <>
                <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                <span className="text-amber-800">{dirtyIds.size} unsaved</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700">Synced</span>
              </>
            )}
          </span>
          <button
            type="button"
            onClick={handleDailyExport}
            className="h-8 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => printContent('wdr-daily-print-sheet', { title: `Worker_Daily_Routine_${date}` })}
            className="h-8 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
        </div>
      </div>

      {/* 5 Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200 print:hidden" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition cursor-pointer shrink-0 ${
              tab === t.id
                ? 'bg-crm-brand-700 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <t.icon className="w-4 h-4" />
            {t.label}
            {t.badge !== undefined && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                  tab === t.id ? 'bg-white/20 text-white' : t.id === 'entry' ? 'bg-amber-100 text-amber-900' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {t.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      {loading && workers.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 py-14">
          <UmaLoader variant="block" />
        </div>
      ) : (
        <>
          {tab === 'overview' && (
            <OverviewTab
              states={orderedStates}
              biometricLoaded={biometricLoaded}
              syncingBiometric={syncingBio}
              copyingYesterday={copyingYesterday}
              onPullBiometric={handlePullBiometric}
              onCopyYesterday={handleCopyYesterday}
              onOpenEntry={(f) => {
                if (f) setEntryFilter(f as EntryFilter);
                setTab('entry');
              }}
              onOpenTeamMode={() => setTab('team')}
              onSelectWorker={(id) => setDrawerWorkerId(id)}
            />
          )}

          {tab === 'entry' && (
            <WorkerEntryTab
              states={orderedStates}
              jobOptions={jobOptions}
              dirtyIds={dirtyIds}
              saving={saving}
              syncingBiometric={syncingBio}
              copyingYesterday={copyingYesterday}
              filter={entryFilter}
              setFilter={setEntryFilter}
              onUpdateState={updateWorkerState}
              onBulkApply={handleBulkApply}
              onSaveAll={handleSaveAll}
              onVerifyLogged={handleVerifyLogged}
              onPullBiometric={handlePullBiometric}
              onCopyYesterday={handleCopyYesterday}
              onOpenDrawer={(id) => setDrawerWorkerId(id)}
              onResetRow={handleResetRow}
              onAddWorker={() => setTab('workers')}
            />
          )}

          {tab === 'team' && (
            <TeamModeTab
              states={orderedStates}
              jobOptions={jobOptions}
              onBulkApply={handleBulkApply}
              onOpenDrawer={(id) => setDrawerWorkerId(id)}
            />
          )}

          {tab === 'reports' && (
            <MonthlyReportsTab
              month={month}
              setMonth={setMonth}
              records={monthRecords}
              loading={loadingMonth}
              supervisorName={defaultSupervisor}
            />
          )}

          {tab === 'workers' && (
            <WorkersTab
              workers={workers}
              biometricStaff={biometricStaff}
              onRefreshBiometric={fetchBiometricList}
              onAddWorker={handleAddWorker}
              onUpdateWorker={handleUpdateWorker}
              onDeleteWorker={handleDeleteWorker}
              onBulkImport={handleBulkImportWorkers}
              onRemoveDuplicates={handleRemoveDuplicates}
            />
          )}
        </>
      )}

      {/* Printable A4 Daily Shopfloor Sheet */}
      <div id="wdr-daily-print-sheet" className="hidden print:block p-4 text-xs">
        <h2 className="text-base font-black uppercase border-b-2 border-black pb-1">
          UMA Techno Fab — Daily Worker Work Sheet ({fmtFriendlyDate(date)})
        </h2>
        <p className="mt-1 mb-3 font-semibold">Supervisor: {defaultSupervisor}</p>
        <table className="w-full border-collapse border border-black text-[10px]">
          <thead>
            <tr className="bg-slate-200">
              <th className="border border-black p-1">#</th>
              <th className="border border-black p-1 text-left">Worker</th>
              <th className="border border-black p-1">Trade</th>
              <th className="border border-black p-1">Att.</th>
              <th className="border border-black p-1 text-left">Job / Work Summary</th>
              <th className="border border-black p-1">Hrs</th>
              <th className="border border-black p-1">OT</th>
              <th className="border border-black p-1">✓</th>
            </tr>
          </thead>
          <tbody>
            {orderedStates.map((s) => (
              <tr key={s.workerId}>
                <td className="border border-black p-1 text-center">{s.slNo}</td>
                <td className="border border-black p-1 font-bold">{s.workerName}</td>
                <td className="border border-black p-1">{s.trade}</td>
                <td className="border border-black p-1 text-center">{s.shiftStatus}</td>
                <td className="border border-black p-1">{formatWorkSummary(s) || '—'}</td>
                <td className="border border-black p-1 text-center">{totalHoursOf(s)}</td>
                <td className="border border-black p-1 text-center">{totalOtOf(s)}</td>
                <td className="border border-black p-1 text-center">{s.isVerified ? '✓' : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Slide-over Detail Drawer (supports multiple jobs per worker per day) */}
      <EntryDetailDrawer
        state={drawerState}
        jobOptions={jobOptions}
        hasNext={drawerHasNext}
        onClose={() => setDrawerWorkerId(null)}
        onSave={handleDrawerSave}
      />
    </div>
  );
}
