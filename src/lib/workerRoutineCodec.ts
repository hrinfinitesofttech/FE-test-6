/**
 * Pure helpers & zero-migration codec for Worker Daily Routine.
 * Stores structured multi-job fields (Target Qty, Actual Qty, Unit, Operation, Status, Remarks,
 * and multiple jobs per worker per day) inside existing WorkerDailyRoutine text columns so the
 * current Django API & SQLite schema work unchanged (no un-migrated columns required).
 */

import type { WorkerMaster } from '@/types/production';

export const SHIFT_STATUSES = ['Present', 'Half Day', 'Absent', 'Weekly Off'] as const;
export type ShiftStatus = (typeof SHIFT_STATUSES)[number];

export const OPERATION_OPTIONS = [
  'Seam Welding',
  'TIG / Argon Welding',
  'MIG / Arc Welding',
  'Gas / Plasma Cutting',
  'Laser Cutting',
  'Plate Bending / Rolling',
  'Nozzle & Flange Fitment',
  'Dish End Work',
  'Fitting / Fabricating',
  'Grinding / Finishing',
  'Drilling / Machining',
  'Assembly & Tacking',
  'Hydro / NDT Support',
  'Painting / Blasting',
  'Material Shifting',
  'Maintenance / Repair',
  'General Shopfloor',
] as const;

export const UNIT_OPTIONS = ['Nos', 'Pcs', 'Mtr', 'Kg', 'Set', 'Lot', '%', 'Job'] as const;

export const TRADE_OPTIONS = [
  'Fitter / Fabricator',
  'Welder (Argon/MIG/Arc)',
  'Gas / Plasma Cutter',
  'Plate Bending & Rolling',
  'CNC / Laser Operator',
  'Grinder / Finishing',
  'Machinist',
  'Painter',
  'Helper / Shifting',
  'Supervisor',
] as const;

export type WorkItemStatus = 'Pending' | 'In Progress' | 'Completed';

export interface WorkItem {
  id: string;
  jobNo: string;
  operation: string;
  description: string;
  targetQty: string;
  actualQty: string;
  unit: string;
  hours: number;
  ot: number;
  status: WorkItemStatus;
  remarks: string;
}

export interface WorkerDayState {
  id: string;
  date: string;
  workerId: string;
  slNo: number;
  workerName: string;
  trade: string;
  shiftStatus: ShiftStatus;
  shiftType: string;
  items: WorkItem[];
  isVerified: boolean;
  supervisorName: string;
  updatedAt?: string;
  /** Optional live biometric hint for display (not persisted on routine row). */
  biometricIn?: string;
  biometricOut?: string;
  biometricStatus?: string;
  biometricHours?: number;
}

const META_MARKER = '\n[[WDR:';
const META_SUFFIX = ']]';

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar date (IST-safe; avoids UTC toISOString() showing yesterday early morning). */
export function localISO(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function localMonth(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function shiftDay(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return localISO(new Date(y, (m || 1) - 1, (d || 1) + delta));
}

export function fmtFriendlyDate(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function fmtMonthLabel(ym: string): string {
  if (!ym) return '';
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, (m || 1) - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export function newWorkItem(overrides: Partial<WorkItem> = {}): WorkItem {
  return {
    id: overrides.id || `wi-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    jobNo: overrides.jobNo || '',
    operation: overrides.operation || '',
    description: overrides.description || '',
    targetQty: overrides.targetQty || '',
    actualQty: overrides.actualQty || '',
    unit: overrides.unit || 'Nos',
    hours: overrides.hours ?? 8,
    ot: overrides.ot ?? 0,
    status: overrides.status || 'Pending',
    remarks: overrides.remarks || '',
  };
}

export function emptyDayState(worker: WorkerMaster, date: string, supervisorName: string): WorkerDayState {
  return {
    id: `RUT-${date}-${worker.id}`,
    date,
    workerId: worker.id,
    slNo: worker.slNo || 1,
    workerName: worker.workerName || worker.id,
    trade: worker.trade || 'Fitter / Fabricator',
    shiftStatus: 'Present',
    shiftType: worker.defaultShift || 'General',
    items: [newWorkItem({ hours: 8, ot: 0 })],
    isVerified: false,
    supervisorName,
  };
}

function parseQtyString(raw: string): { actualQty: string; targetQty: string; unit: string } {
  const s = String(raw || '').trim();
  if (!s) return { actualQty: '', targetQty: '', unit: 'Nos' };
  const slash = s.match(/^([\d.]+)\s*\/\s*([\d.]+)\s*([a-zA-Z%]*)$/);
  if (slash) {
    return {
      actualQty: slash[1],
      targetQty: slash[2],
      unit: slash[3] || 'Nos',
    };
  }
  const single = s.match(/^([\d.]+)\s*([a-zA-Z%]*)$/);
  if (single) {
    return {
      actualQty: single[1],
      targetQty: '',
      unit: single[2] || 'Nos',
    };
  }
  return { actualQty: s, targetQty: '', unit: 'Nos' };
}

function stripMeta(text: string): { clean: string; meta: any | null } {
  const str = String(text || '');
  const idx = str.indexOf(META_MARKER);
  if (idx === -1) return { clean: str.trim(), meta: null };
  const clean = str.slice(0, idx).trim();
  const tail = str.slice(idx + META_MARKER.length);
  const endIdx = tail.lastIndexOf(META_SUFFIX);
  if (endIdx === -1) return { clean, meta: null };
  try {
    const parsed = JSON.parse(tail.slice(0, endIdx));
    return { clean, meta: parsed };
  } catch {
    return { clean, meta: null };
  }
}

export function extractWorkerIdFromRaw(item: any): string {
  const raw = String(item?.workerId || item?.worker_id_code || item?.worker || '').trim();
  if (raw) {
    const wrk = raw.match(/WRK-\d+/);
    if (wrk) return wrk[0];
    return raw;
  }
  const id = String(item?.id || '').trim();
  if (id.startsWith('RUT-')) {
    const m = id.match(/^RUT-\d{4}-\d{2}-\d{2}-(.+)$/);
    if (m) return m[1];
  }
  return '';
}

export function parseShiftStatus(raw: unknown): ShiftStatus {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'absent' || s === 'a') return 'Absent';
  if (s.includes('half') || s === 'h' || s === 'hd') return 'Half Day';
  if (s.includes('off') || s.includes('holiday') || s === 'wo') return 'Weekly Off';
  return 'Present';
}

export function parseRoutineRecord(
  raw: any,
  fallbackWorker: WorkerMaster | undefined,
  date: string
): WorkerDayState {
  const workerId = extractWorkerIdFromRaw(raw) || fallbackWorker?.id || '';
  const { clean, meta } = stripMeta(raw?.workDetails || raw?.work_details || '');
  const shiftStatus = parseShiftStatus(raw?.shiftStatus || raw?.shift_status);
  const defaultHours = shiftStatus === 'Half Day' ? 4 : shiftStatus === 'Absent' || shiftStatus === 'Weekly Off' ? 0 : 8;
  const rawHours = Number(raw?.hoursWorked ?? raw?.hours_worked ?? defaultHours);
  const rawOt = Number(raw?.overtimeHours ?? raw?.overtime_hours ?? 0);

  let items: WorkItem[] = [];
  if (meta && Array.isArray(meta.items) && meta.items.length > 0) {
    items = meta.items.map((it: any, i: number) =>
      newWorkItem({
        id: it.id || `wi-${i}`,
        jobNo: String(it.j || it.jobNo || '').trim(),
        operation: String(it.o || it.operation || '').trim(),
        description: String(it.d || it.description || '').trim(),
        targetQty: String(it.t ?? it.targetQty ?? '').trim(),
        actualQty: String(it.a ?? it.actualQty ?? '').trim(),
        unit: String(it.u || it.unit || 'Nos').trim() || 'Nos',
        hours: Number.isFinite(Number(it.h ?? it.hours)) ? Number(it.h ?? it.hours) : defaultHours,
        ot: Number.isFinite(Number(it.ot)) ? Number(it.ot) : 0,
        status:
          it.s === 'Completed' || it.status === 'Completed'
            ? 'Completed'
            : it.s === 'In Progress' || it.status === 'In Progress'
            ? 'In Progress'
            : 'Pending',
        remarks: String(it.r || it.remarks || '').trim(),
      })
    );
  } else {
    const qtyParsed = parseQtyString(raw?.quantityNos || raw?.quantity_nos || '');
    const jobNo = String(raw?.jobNo || raw?.job_no || raw?.jobOrProjectNo || '').trim();
    items = [
      newWorkItem({
        jobNo,
        operation: '',
        description: clean === 'Absent' || clean === 'Weekly Off' ? '' : clean,
        targetQty: qtyParsed.targetQty,
        actualQty: qtyParsed.actualQty,
        unit: qtyParsed.unit,
        hours: Number.isFinite(rawHours) ? rawHours : defaultHours,
        ot: Number.isFinite(rawOt) ? rawOt : 0,
        status: Boolean(raw?.isVerified || raw?.is_verified) ? 'Completed' : jobNo || clean ? 'In Progress' : 'Pending',
      }),
    ];
  }

  return {
    id: raw?.id || `RUT-${date}-${workerId}`,
    date: raw?.date || date,
    workerId,
    slNo: Number(raw?.slNo ?? raw?.sl_no ?? fallbackWorker?.slNo ?? 1),
    workerName: raw?.workerName || raw?.worker_name || fallbackWorker?.workerName || workerId,
    trade: raw?.trade || fallbackWorker?.trade || 'Fitter / Fabricator',
    shiftStatus,
    shiftType: raw?.shiftType || raw?.shift_type || fallbackWorker?.defaultShift || 'General',
    items,
    isVerified: Boolean(raw?.isVerified || raw?.is_verified),
    supervisorName: raw?.supervisorName || raw?.supervisor_name || '',
    updatedAt: raw?.updatedAt || raw?.updated_at || '',
  };
}

export function formatItemQty(item: WorkItem): string {
  const a = item.actualQty.trim();
  const t = item.targetQty.trim();
  const u = (item.unit || 'Nos').trim();
  if (!a && !t) return '';
  if (a && t) return `${a}/${t} ${u}`;
  if (a) return `${a} ${u}`;
  return `0/${t} ${u}`;
}

export function formatWorkSummary(state: WorkerDayState): string {
  if (state.shiftStatus === 'Absent') return 'Absent';
  if (state.shiftStatus === 'Weekly Off') return 'Weekly Off';
  const filled = state.items.filter(
    (it) => it.jobNo.trim() || it.operation.trim() || it.description.trim() || it.actualQty.trim()
  );
  if (filled.length === 0) return '';
  return filled
    .map((it) => {
      const parts: string[] = [];
      if (it.jobNo.trim()) parts.push(it.jobNo.trim());
      if (it.operation.trim()) parts.push(`[${it.operation.trim()}]`);
      if (it.description.trim()) parts.push(it.description.trim());
      const qty = formatItemQty(it);
      if (qty) parts.push(`(${qty})`);
      return parts.join(' ');
    })
    .join(' | ');
}

export function totalHoursOf(state: WorkerDayState): number {
  if (state.shiftStatus === 'Absent' || state.shiftStatus === 'Weekly Off') return 0;
  return round2(state.items.reduce((sum, it) => sum + (Number(it.hours) || 0), 0));
}

export function totalOtOf(state: WorkerDayState): number {
  if (state.shiftStatus === 'Absent' || state.shiftStatus === 'Weekly Off') return 0;
  return round2(state.items.reduce((sum, it) => sum + (Number(it.ot) || 0), 0));
}

export function uniqueJobsOf(state: WorkerDayState): string[] {
  const set = new Set<string>();
  state.items.forEach((it) => {
    const j = it.jobNo.trim();
    if (j) set.add(j);
  });
  return Array.from(set);
}

export function isWorkerLogged(state: WorkerDayState): boolean {
  if (state.shiftStatus === 'Absent' || state.shiftStatus === 'Weekly Off') return false;
  return state.items.some(
    (it) => it.jobNo.trim() !== '' || it.operation.trim() !== '' || it.description.trim() !== '' || it.actualQty.trim() !== ''
  );
}

export function serializeRoutineState(state: WorkerDayState): Record<string, any> {
  const jobs = uniqueJobsOf(state);
  const summaryText = formatWorkSummary(state);
  const compactItems = state.items.map((it) => ({
    id: it.id,
    j: it.jobNo.trim(),
    o: it.operation.trim(),
    d: it.description.trim(),
    t: it.targetQty.trim(),
    a: it.actualQty.trim(),
    u: (it.unit || 'Nos').trim(),
    h: Number(it.hours) || 0,
    ot: Number(it.ot) || 0,
    s: it.status,
    r: it.remarks.trim(),
  }));

  const isOff = state.shiftStatus === 'Absent' || state.shiftStatus === 'Weekly Off';
  const workDetails = isOff
    ? state.shiftStatus
    : `${summaryText}${META_MARKER}${JSON.stringify({ v: 1, items: compactItems })}${META_SUFFIX}`;

  const firstFilled = state.items.find((it) => it.jobNo.trim() || it.actualQty.trim() || it.targetQty.trim());
  const quantityNos = isOff
    ? ''
    : state.items.length > 1
    ? `${state.items.filter((it) => it.jobNo.trim() || it.operation.trim() || it.description.trim()).length} jobs`
    : firstFilled
    ? formatItemQty(firstFilled)
    : '';

  return {
    id: state.id || `RUT-${state.date}-${state.workerId}`,
    date: state.date,
    workerId: state.workerId,
    worker_id_code: state.workerId,
    slNo: state.slNo,
    sl_no: state.slNo,
    workerName: state.workerName,
    worker_name: state.workerName,
    trade: state.trade,
    shiftStatus: state.shiftStatus,
    shift_status: state.shiftStatus,
    shiftType: state.shiftType || 'General',
    shift_type: state.shiftType || 'General',
    jobNo: isOff ? '' : jobs.join(', '),
    job_no: isOff ? '' : jobs.join(', '),
    workDetails,
    work_details: workDetails,
    quantityNos,
    quantity_nos: quantityNos,
    hoursWorked: totalHoursOf(state),
    hours_worked: totalHoursOf(state),
    overtimeHours: totalOtOf(state),
    overtime_hours: totalOtOf(state),
    isVerified: Boolean(state.isVerified),
    is_verified: Boolean(state.isVerified),
    supervisorName: state.supervisorName || '',
    supervisor_name: state.supervisorName || '',
  };
}

export function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function normalizeName(name: string): string {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
