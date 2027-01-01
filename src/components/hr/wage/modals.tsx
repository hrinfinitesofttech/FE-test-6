'use client';

import { DateInput } from '@/components/ui/DateInput';
import React, { useCallback, useEffect, useState } from 'react';
import { Printer, Trash2 } from 'lucide-react';
import { api, request } from '../../../lib/apiClient';
import { toast } from '../../../context/ToastContext';
import NumberInput from '../../common/NumberInput';
import { ERPModal } from '../../ui/ERPModal';
import { btnGhost, btnPrimary, errText, inputCls, thCls } from '../../shared/ui';
import { Field, FormModal, today } from '../../shared/listKit';
import { BASE, hm, monthName, printSlip, rupees, shortDate } from './lib';

const cell = 'p-2 align-middle';
const matches = (r: any, q: string) => `${r.name} ${r.department}`.toLowerCase().includes(q.trim().toLowerCase());

/** Daily rate (and own timing, if different) of every employee. */
export function RatesModal({ rows, settings, onClose }: { rows: any[]; settings: any; onClose: () => void }) {
  const [edit, setEdit] = useState<Record<string, any>>({});
  const [q, setQ] = useState('');
  const value = (r: any, key: string) => edit[r.employeeId]?.[key] ?? (key === 'dailyRate' ? r.dailyRate : r[key === 'shiftStart' ? 'ownStart' : 'ownEnd']);
  const set = (r: any, key: string, v: string) => setEdit((e) => ({
    ...e,
    [r.employeeId]: { dailyRate: r.dailyRate, shiftStart: r.ownStart, shiftEnd: r.ownEnd, ...e[r.employeeId], [key]: v },
  }));
  return (
    <FormModal title="Daily salary rate" onClose={onClose}
      onSave={() => api.post(`${BASE}/rates/`, { rows: Object.entries(edit).map(([employeeId, v]) => ({ employeeId, ...v })) })}>
      <p className="sm:col-span-2 lg:col-span-3 text-[11px] text-slate-500">
        Rate = salary for one full day ({settings.shiftStart} to {settings.shiftEnd}). Fill own timing only for people whose time is different.
      </p>
      <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center gap-2">
        <input aria-label="Search employee" className={`${inputCls} flex-1 min-w-[200px]`} placeholder="Search employee…" value={q} onChange={(e) => setQ(e.target.value)} />
        {rows.some((r) => !r.dailyRate && r.suggestedRate > 0) && (
          <button
            type="button"
            className={btnGhost}
            onClick={() => {
              const next = { ...edit };
              let filled = 0;
              rows.forEach((r) => {
                if (!r.dailyRate && r.suggestedRate > 0) {
                  next[r.employeeId] = { dailyRate: r.suggestedRate, shiftStart: r.ownStart, shiftEnd: r.ownEnd };
                  filled += 1;
                }
              });
              setEdit(next);
              toast.success(`Pre-filled ${filled} suggested rate(s) from Salary Structure — click Save to confirm.`);
            }}
          >
            Fill Suggested Rates
          </button>
        )}
      </div>
      <div className="sm:col-span-2 lg:col-span-3 overflow-x-auto">
        <table className="w-full text-xs">
          <thead><tr>{['Employee', 'Rate per day (₹)', 'Own IN time', 'Own OUT time'].map((h) => <th key={h} className={thCls}>{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">
            {rows.filter((r) => matches(r, q)).map((r) => (
              <tr key={r.employeeId}>
                <td className={cell}><b>{r.name}</b><div className="text-slate-500">{r.department}</div>{!r.dailyRate && r.suggestedRate > 0 && <div className="text-[10px] text-indigo-600">Suggested: ₹{r.suggestedRate}/day</div>}</td>
                <td className={cell}><NumberInput aria-label={`Daily rate ${r.name}`} min={0} step="any" value={value(r, 'dailyRate')} onValue={(v) => set(r, 'dailyRate', v)} className={`${inputCls} w-28 text-right`} /></td>
                <td className={cell}><input aria-label={`Own IN ${r.name}`} type="time" className={`${inputCls} w-32`} value={value(r, 'shiftStart')} onChange={(e) => set(r, 'shiftStart', e.target.value)} /></td>
                <td className={cell}><input aria-label={`Own OUT ${r.name}`} type="time" className={`${inputCls} w-32`} value={value(r, 'shiftEnd')} onChange={(e) => set(r, 'shiftEnd', e.target.value)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </FormModal>
  );
}

/** Kharchi (or any other amount) for many employees at once. */
export function AdvanceModal({ rows, month, settings, onClose }: { rows: any[]; month: string; settings: any; onClose: () => void }) {
  const [kind, setKind] = useState('kharchi');
  const [date, setDate] = useState(`${month}-${String(settings.kharchiDay || 22).padStart(2, '0')}`);
  const [note, setNote] = useState('');
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [q, setQ] = useState('');
  const entered = Object.entries(amounts).filter(([, a]) => Number(a) > 0);
  return (
    <FormModal title={`Kharchi / deduction — ${monthName(month)}`} onClose={onClose}
      onSave={() => api.post(`${BASE}/advances/`, { month, kind, date, note, rows: entered.map(([employeeId, amount]) => ({ employeeId, amount })) })}>
      <Field label="Type">
        <select aria-label="Type" className={inputCls} value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="kharchi">Kharchi (limit {rupees(settings.kharchiLimit)} a month)</option>
          <option value="deduction">Other deduction (minus)</option>
          <option value="addition">Other addition (plus)</option>
        </select>
      </Field>
      <Field label="Date given"><DateInput aria-label="Date given" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Field label="Note" wide><input aria-label="Note" className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      <input aria-label="Search employee" className={inputCls} placeholder="Search employee…" value={q} onChange={(e) => setQ(e.target.value)} />
      <p className="text-xs font-bold self-center">{entered.length} employees · {rupees(entered.reduce((s, [, a]) => s + Number(a), 0))}</p>
      <div className="sm:col-span-2 lg:col-span-3 overflow-x-auto">
        <table className="w-full text-xs">
          <thead><tr>{['Employee', 'Kharchi already given', 'Amount now (₹)'].map((h) => <th key={h} className={thCls}>{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">
            {rows.filter((r) => matches(r, q)).map((r) => (
              <tr key={r.employeeId}>
                <td className={cell}><b>{r.name}</b><div className="text-slate-500">{r.department}</div></td>
                <td className={cell}>{rupees(r.kharchi)}</td>
                <td className={cell}>
                  {r.paid ? <span className="text-emerald-700 font-bold">Salary paid</span>
                    : <NumberInput aria-label={`Amount ${r.name}`} min={0} step="any" value={amounts[r.employeeId] || ''} onValue={(v) => setAmounts((a) => ({ ...a, [r.employeeId]: v }))} className={`${inputCls} w-32 text-right`} />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </FormModal>
  );
}

function DayRow({ day, employeeId, locked, onSaved }: { day: any; employeeId: string; locked: boolean; onSaved: () => void }) {
  const [checkIn, setIn] = useState(day.checkIn || '');
  const [checkOut, setOut] = useState(day.checkOut || '');
  useEffect(() => { setIn(day.checkIn || ''); setOut(day.checkOut || ''); }, [day.checkIn, day.checkOut]);
  const changed = checkIn !== (day.checkIn || '') || checkOut !== (day.checkOut || '');
  const save = async () => {
    try {
      await api.post(`${BASE}/correct-day/`, { employeeId, date: day.date, checkIn, checkOut });
      toast.success('Punch corrected');
      onSaved();
    } catch (e: any) { toast.error(errText(e)); }
  };
  return (
    <tr className={day.missing ? 'bg-amber-50' : ''}>
      <td className={`${cell} whitespace-nowrap`}>{shortDate(day.date)}{day.corrected && <span className="ml-1 text-sky-700" title="Corrected by hand">✎</span>}</td>
      <td className={cell}><input aria-label={`IN ${day.date}`} type="time" disabled={locked} className={`${inputCls} w-28`} value={checkIn} onChange={(e) => setIn(e.target.value)} /></td>
      <td className={cell}><input aria-label={`OUT ${day.date}`} type="time" disabled={locked} className={`${inputCls} w-28`} value={checkOut} onChange={(e) => setOut(e.target.value)} /></td>
      <td className={cell}>{hm(day.normalHours)}</td>
      <td className={cell}>{day.otHours ? <b className="text-indigo-700">{hm(day.otHours)}</b> : '-'}</td>
      <td className={`${cell} text-right`}>{day.missing ? <span className="font-bold text-amber-700">Punch missing</span> : rupees(day.amount)}</td>
      <td className={cell}>{changed && <button className={btnPrimary} onClick={save}>Save</button>}</td>
    </tr>
  );
}

/** One employee's month: every day, advances taken and the final figure. */
export function EmployeeModal({ employeeId, month, onClose, onChanged }: { employeeId: string; month: string; onClose: () => void; onChanged: () => void }) {
  const [row, setRow] = useState<any>(null);
  const [newDate, setNewDate] = useState('');
  const [newIn, setNewIn] = useState('');
  const [newOut, setNewOut] = useState('');
  const load = useCallback(async () => {
    try {
      const data: any = await request(`${BASE}/employee/${employeeId}/?month=${month}`, {}, true);
      setRow(data.rows[0]);
    } catch (e: any) { toast.error(errText(e)); onClose(); }
  }, [employeeId, month]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);
  const changed = () => { load(); onChanged(); };
  const act = async (work: () => Promise<any>, message: string) => {
    try { await work(); toast.success(message); changed(); } catch (e: any) { toast.error(errText(e)); }
  };

  const money: [string, number, string?][] = row ? [
    ['Normal pay', row.normalPay], ['Overtime pay', row.otPay], ['Total salary', row.gross, 'font-bold'],
    ['Kharchi (−)', row.kharchi], ['Other deduction (−)', row.deduction], ['Other addition (+)', row.addition], ['Previous balance', row.carried],
  ] : [];

  return (
    <ERPModal isOpen onClose={onClose} size="4xl" title={row ? `${row.name} — ${monthName(month)}` : 'Loading…'}
      footer={<div className="flex justify-between gap-2 flex-wrap">
        <button className={btnGhost} disabled={!row} onClick={() => printSlip(month, row) || toast.error('Allow pop-ups to print')}><Printer className="w-3.5 h-3.5" /> Salary slip</button>
        <button className={btnGhost} onClick={onClose}>Close</button>
      </div>}>
      {row && (
        <div className="space-y-4 text-xs">
          <p className="text-slate-600">{rupees(row.dailyRate)} per day · {rupees(row.hourRate)} per hour ({row.shiftHours} hour day) · {row.presentDays} days · {hm(row.totalHours)} total hours</p>
          {row.paid && (
            <div className="flex items-center justify-between gap-2 flex-wrap p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <b className="text-emerald-800">Paid {rupees(row.paid.amount)} by {row.paid.mode} on {row.paid.date}{row.paid.balance < 0 && ` · ${rupees(-row.paid.balance)} to be recovered next month`}</b>
              <button className={btnGhost} onClick={() => window.confirm('Undo this salary payment?') && act(() => api.post(`${BASE}/unpay/`, { month, employeeId }), 'Payment undone')}>Undo payment</button>
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr>{['Date', 'IN', 'OUT', 'Normal', 'OT', 'Amount', ''].map((h, i) => <th key={i} className={thCls}>{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100">
                {row.days.length === 0 && <tr><td colSpan={7} className="p-3 text-center text-slate-500">No attendance this month.</td></tr>}
                {row.days.map((d: any) => <DayRow key={d.date} day={d} employeeId={employeeId} locked={!!row.paid} onSaved={changed} />)}
              </tbody>
            </table>
          </div>
          {!row.paid && (
            <div className="flex gap-2 items-end flex-wrap">
              <Field label="Add a day the machine missed"><DateInput aria-label="Missed date" min={`${month}-01`} max={month === today().slice(0, 7) ? today() : `${month}-31`} className={inputCls} value={newDate} onChange={(e) => setNewDate(e.target.value)} /></Field>
              <Field label="IN"><input aria-label="Missed IN" type="time" className={inputCls} value={newIn} onChange={(e) => setNewIn(e.target.value)} /></Field>
              <Field label="OUT"><input aria-label="Missed OUT" type="time" className={inputCls} value={newOut} onChange={(e) => setNewOut(e.target.value)} /></Field>
              <button className={btnGhost} disabled={!newDate || !newIn || !newOut || row.days.some((d: any) => d.date === newDate)}
                onClick={() => act(() => api.post(`${BASE}/correct-day/`, { employeeId, date: newDate, checkIn: newIn, checkOut: newOut }), 'Day added')}>Add day</button>
            </div>
          )}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <h3 className="font-bold mb-1">Kharchi / other entries</h3>
              {row.advances.length === 0 && <p className="text-slate-500">Nothing this month.</p>}
              {row.advances.map((a: any) => (
                <div key={a.id} className="flex items-center justify-between gap-2 border-b border-slate-100 py-1">
                  <span>{shortDate(a.date)} · {a.kind === 'kharchi' ? 'Kharchi' : a.kind === 'addition' ? 'Addition' : 'Deduction'} {a.note && `· ${a.note}`}</span>
                  <span className="flex items-center gap-2"><b>{rupees(a.amount)}</b>
                    {!row.paid && <button aria-label="Delete entry" className="text-rose-500" onClick={() => window.confirm(`Delete this entry of ${rupees(a.amount)}?`) && act(() => api.delete(`${BASE}/advances/${a.id}/`), 'Deleted')}><Trash2 className="w-3.5 h-3.5" /></button>}
                  </span>
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              {money.map(([label, amount, cls]) => <div key={label} className={`flex justify-between py-0.5 ${cls || ''}`}><span>{label}</span><span>{rupees(amount)}</span></div>)}
              <div className="flex justify-between border-t border-slate-300 mt-1 pt-1 text-sm font-black"><span>To pay</span><span>{rupees(row.net)}</span></div>
            </div>
          </div>
        </div>
      )}
    </ERPModal>
  );
}

export function PayModal({ rows, month, monthOver, onClose }: { rows: any[]; month: string; monthOver: boolean; onClose: () => void }) {
  const [mode, setMode] = useState('Cash');
  const [early, setEarly] = useState(false);
  const [ignore, setIgnore] = useState(false);
  const missing = rows.filter((r) => r.missingDays.length);
  return (
    <FormModal title={`Give salary — ${monthName(month)}`} onClose={onClose}
      onSave={() => api.post(`${BASE}/pay/`, { month, mode, early, ignoreMissing: ignore, employeeIds: rows.map((r) => r.employeeId) })}>
      <p className="sm:col-span-2 lg:col-span-3 text-sm font-black">{rows.length} employees · {rupees(rows.reduce((s, r) => s + Math.max(0, r.net), 0))}</p>
      <Field label="Paid by">
        <select aria-label="Paid by" className={inputCls} value={mode} onChange={(e) => setMode(e.target.value)}>
          {['Cash', 'Bank transfer', 'UPI', 'Cheque'].map((m) => <option key={m}>{m}</option>)}
        </select>
      </Field>
      {!monthOver && (
        <label className="sm:col-span-2 lg:col-span-3 flex gap-2 text-xs p-2 rounded-lg bg-amber-50 border border-amber-200">
          <input type="checkbox" checked={early} onChange={(e) => setEarly(e.target.checked)} /> The month is not over yet. Days after today will not be paid. Pay anyway.
        </label>
      )}
      {missing.length > 0 && (
        <label className="sm:col-span-2 lg:col-span-3 flex gap-2 text-xs p-2 rounded-lg bg-amber-50 border border-amber-200">
          <input type="checkbox" checked={ignore} onChange={(e) => setIgnore(e.target.checked)} /> {missing.map((r) => `${r.name} (${r.missingDays.length})`).join(', ')} have missing punches; those days are paid ₹0. Pay anyway.
        </label>
      )}
      <p className="sm:col-span-2 lg:col-span-3 text-[11px] text-slate-500">After payment the month is locked for these employees.</p>
    </FormModal>
  );
}

export function SettingsModal({ settings, onClose }: { settings: any; onClose: () => void }) {
  const [f, setF] = useState<any>(settings);
  const set = (k: string, v: string) => setF((s: any) => ({ ...s, [k]: v }));
  const num = (k: string, label: string) => (
    <Field label={label}><NumberInput aria-label={label} min={0} step="any" value={f[k]} onValue={(v) => set(k, v)} className={inputCls} /></Field>
  );
  return (
    <FormModal title="Salary rules" onClose={onClose} onSave={() => api.post(`${BASE}/settings/`, f)}>
      <Field label="Day starts"><input aria-label="Day starts" type="time" className={inputCls} value={f.shiftStart} onChange={(e) => set('shiftStart', e.target.value)} /></Field>
      <Field label="Day ends (overtime after this)"><input aria-label="Day ends" type="time" className={inputCls} value={f.shiftEnd} onChange={(e) => set('shiftEnd', e.target.value)} /></Field>
      {num('breakMinutes', 'Break (minutes)')}
      {num('graceMinutes', 'Late allowed (minutes)')}
      {num('otMultiplier', 'Overtime rate (1 = same as normal, 2 = double)')}
      {num('otBlockMinutes', 'Count overtime in blocks of (minutes)')}
      {num('kharchiDay', 'Kharchi date of the month')}
      {num('kharchiLimit', 'Kharchi limit per month (₹)')}
      <p className="sm:col-span-2 lg:col-span-3 text-[11px] text-slate-500">Changes recalculate every month that is not paid yet.</p>
    </FormModal>
  );
}
