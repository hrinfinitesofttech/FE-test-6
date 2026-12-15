'use client';

import { DateInput } from '@/components/ui/DateInput';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, FilePlus2, Search, Trash2, X } from 'lucide-react';
import { request } from '../../../lib/apiClient';
import { toast } from '../../../context/ToastContext';
import { payrollApi, errorText, downloadFile } from '../../../lib/payrollApi';
import { card, inputCls, btn, btnPrimary, Loading, ErrorBanner } from '../attendance/_parts/shared';

const TYPES = [
  { key: 'offer', label: 'Offer Letter', hint: 'Appointment as the chosen designation, with the Company Rules & Regulations attached' },
  { key: 'joining', label: 'Joining Letter', hint: 'Confirms the employee joining date' },
  { key: 'experience', label: 'Experience Letter', hint: 'Certifies the period worked in the company' },
] as const;

const today = () => new Date().toISOString().slice(0, 10);
const fmt = (d?: string) => (d ? d.split('-').reverse().join('-') : '—');

export default function LettersPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [emps, setEmps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [type, setType] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState('');
  const [form, setForm] = useState<any>({ letterType: 'offer', employeeId: '', designation: '', effectiveDate: today(), endDate: '', gender: '', remarks: '' });

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const r: any = await request<any>('/hr/letters/', {}, true);
      setRows(Array.isArray(r) ? r : r?.results || []);
    } catch (e) { setError(errorText(e, 'Could not load letters')); } finally { setLoading(false); }
  }, []);
  useEffect(() => {
    load();
    payrollApi.employeesWithStructure().then(setEmps).catch(() => setEmps([]));
  }, [load]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows.filter((r) => (!type || r.letterType === type) && (!t || [r.employeeName, r.letterNumber, r.designation].some((x: string) => (x || '').toLowerCase().includes(t))));
  }, [rows, q, type]);

  const pick = (id: string) => {
    const e = emps.find((x) => x.employeeId === id);
    setForm((f: any) => ({
      ...f,
      employeeId: id,
      designation: e?.designation || f.designation,
      effectiveDate: f.letterType === 'experience' && e?.joiningDate ? String(e.joiningDate).slice(0, 10) : f.effectiveDate,
    }));
  };

  const save = async () => {
    if (!form.employeeId) return toast.error('Choose the employee.');
    if (!form.designation.trim()) return toast.error('Designation is required.');
    setBusy('save');
    try {
      const body: any = { ...form, endDate: form.endDate || null };
      const made: any = await request<any>('/hr/letters/', { method: 'POST', body: JSON.stringify(body) });
      toast.success(`${made.letterNumber} created`);
      setOpen(false);
      await load();
      await downloadFile(`/hr/letters/${made.id}/pdf/`, `${made.letterNumber}.pdf`);
    } catch (e) { toast.error(errorText(e, 'Could not create the letter')); } finally { setBusy(''); }
  };

  const remove = async (r: any) => {
    if (!window.confirm(`Delete ${r.letterNumber} (${r.employeeName})? It can be restored from Deleted Records.`)) return;
    try { await request<any>(`/hr/letters/${r.id}/`, { method: 'DELETE' }); toast.success('Letter deleted'); load(); } catch (e) { toast.error(errorText(e)); }
  };

  const exp = form.letterType === 'experience';
  const genderSelect = (
    <label className="block text-xs font-semibold">Gender (for his / her)
      <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className={`${inputCls} w-full mt-1`}>
        <option value="">As in employee profile</option><option value="male">Male</option><option value="female">Female</option>
      </select>
    </label>
  );

  return (
    <div className="p-4 md:p-6 space-y-4 text-[color:var(--crm-text-primary)]">
      <div className={`${card} p-5 flex flex-wrap items-center justify-between gap-3`}>
        <div>
          <h1 className="text-xl font-extrabold">HR Letters</h1>
          <p className="text-xs text-[color:var(--crm-text-secondary)] mt-0.5">Offer, Joining and Experience letters in the company format — numbered, saved and downloadable as PDF.</p>
        </div>
        <button className={btnPrimary} onClick={() => setOpen(true)}><FilePlus2 className="w-3.5 h-3.5" /> New letter</button>
      </div>

      <div className={`${card} p-3 flex flex-wrap gap-2 items-center`}>
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name / letter no." className={`${inputCls} pl-8`} aria-label="Search letters" />
        </div>
        <select value={type} onChange={(e) => setType(e.target.value)} className={inputCls} aria-label="Letter type">
          <option value="">All letters</option>
          {TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
        </select>
        <span className="text-xs text-slate-500 ml-auto">{shown.length} letter{shown.length === 1 ? '' : 's'}</span>
      </div>

      {loading ? <Loading /> : error ? <ErrorBanner msg={error} retry={load} /> : (
        <div className={`${card} overflow-x-auto`}>
          <table className="w-full text-xs">
            <thead><tr className="bg-slate-50 text-left text-slate-500">
              {['Letter no.', 'Type', 'Employee', 'Designation', 'Date', 'Period / joining', 'Issued by', ''].map((h) => <th key={h} className="px-3 py-2 font-bold whitespace-nowrap">{h}</th>)}
            </tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className="border-t border-slate-100">
                  <td className="px-3 py-2 font-mono font-semibold">{r.letterNumber}</td>
                  <td className="px-3 py-2">{r.typeLabel}</td>
                  <td className="px-3 py-2 font-semibold">{r.employeeName}<div className="text-[10px] text-slate-400">{r.employeeId}</div></td>
                  <td className="px-3 py-2">{r.designation}</td>
                  <td className="px-3 py-2">{fmt(r.letterDate)}</td>
                  <td className="px-3 py-2">{r.letterType === 'experience' ? `${fmt(r.effectiveDate)} → ${fmt(r.endDate)}` : fmt(r.effectiveDate)}</td>
                  <td className="px-3 py-2">{r.createdBy}</td>
                  <td className="px-3 py-2 whitespace-nowrap text-right">
                    <button className={btn} onClick={() => downloadFile(`/hr/letters/${r.id}/pdf/`, `${r.letterNumber}.pdf`).catch((e) => toast.error(errorText(e)))}><Download className="w-3.5 h-3.5" /> PDF</button>
                    <button className={`${btn} ml-1`} onClick={() => remove(r)} aria-label="Delete letter"><Trash2 className="w-3.5 h-3.5 text-rose-600" /></button>
                  </td>
                </tr>
              ))}
              {shown.length === 0 && <tr><td colSpan={8} className="p-10 text-center text-slate-400">No letters yet. Click New letter.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="New letter">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-5 space-y-3 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold">New letter</h2>
              <button className={btn} onClick={() => setOpen(false)} aria-label="Close"><X className="w-3.5 h-3.5" /></button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {TYPES.map((t) => (
                <button key={t.key} onClick={() => setForm({ ...form, letterType: t.key })} title={t.hint}
                  className={`px-2 py-2 rounded-xl border text-xs font-bold cursor-pointer ${form.letterType === t.key ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-200 hover:bg-slate-50'}`}>{t.label}</button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">{TYPES.find((t) => t.key === form.letterType)?.hint}</p>
            <label className="block text-xs font-semibold">Employee
              <select value={form.employeeId} onChange={(e) => pick(e.target.value)} className={`${inputCls} w-full mt-1`}>
                <option value="">Select employee…</option>
                {emps.map((e) => <option key={e.employeeId} value={e.employeeId}>{e.employeeName} ({e.employeeId})</option>)}
              </select>
            </label>
            <label className="block text-xs font-semibold">Designation
              <input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className={`${inputCls} w-full mt-1`} placeholder="e.g. Welder" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-semibold">{exp ? 'Worked from' : 'Joining date'}
                <DateInput value={form.effectiveDate} onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })} className={`${inputCls} w-full mt-1`} />
              </label>
              {exp ? (
                <label className="block text-xs font-semibold">Worked until
                  <DateInput value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className={`${inputCls} w-full mt-1`} />
                </label>
              ) : genderSelect}
            </div>
            {exp && genderSelect}
            <div className="flex justify-end gap-2 pt-1">
              <button className={btn} onClick={() => setOpen(false)}>Cancel</button>
              <button className={btnPrimary} disabled={busy === 'save'} onClick={save}>{busy === 'save' ? 'Creating…' : 'Create & download PDF'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
