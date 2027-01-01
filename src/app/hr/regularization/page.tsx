'use client';

import { DateInput } from '@/components/ui/DateInput';
import React, { useCallback, useEffect, useState } from 'react';
import { useERP } from '../../../context/ERPContext';
import { api } from '../../../lib/apiClient';
import { toast } from '../../../context/ToastContext';
import { RotateCcw, Plus, Clock, CheckCircle2, XCircle, RefreshCw, X } from 'lucide-react';

interface RegRow {
  id: string;
  regularizationNo: string;
  employeeId: string;
  employeeName: string;
  date: string;
  originalStatus: string;
  requestedStatus: string;
  correctedCheckIn: string;
  correctedCheckOut: string;
  reason: string;
  status: string;
}

const mapReg = (r: any): RegRow => ({
  id: String(r.id || ''),
  regularizationNo: String(r.regularization_no || r.regularizationNo || r.id || ''),
  employeeId: String(r.employee_id || r.employeeId || ''),
  employeeName: String(r.employee_name || r.employeeName || 'Staff Member'),
  date: String(r.date || ''),
  originalStatus: String(r.original_status || r.originalStatus || 'Absent'),
  requestedStatus: String(r.requested_status || r.requestedStatus || 'Present'),
  correctedCheckIn: String(r.corrected_check_in || r.correctedCheckIn || ''),
  correctedCheckOut: String(r.corrected_check_out || r.correctedCheckOut || ''),
  reason: String(r.reason || ''),
  status: String(r.status || 'Pending'),
});

const asList = (v: any): any[] => (Array.isArray(v) ? v : Array.isArray(v?.results) ? v.results : []);

export default function AttendanceRegularizationPage() {
  const { availableEmployees, currentUser } = useERP();
  const [rows, setRows] = useState<RegRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Pending' | 'Approved' | 'Rejected'>('ALL');
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rejectRow, setRejectRow] = useState<RegRow | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const [formData, setFormData] = useState({
    employeeId: '',
    date: new Date().toISOString().split('T')[0],
    originalStatus: 'Absent',
    requestedStatus: 'Present',
    correctedCheckIn: '09:00',
    correctedCheckOut: '18:00',
    reason: '',
  });

  useEffect(() => {
    if (!formData.employeeId) {
      const def = currentUser?.id || availableEmployees[0]?.id || '';
      if (def) setFormData((p) => ({ ...p, employeeId: String(def) }));
    }
  }, [availableEmployees, currentUser?.id, formData.employeeId]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.hr.regularization.list();
      setRows(asList(res).map(mapReg));
    } catch (err: any) {
      toast.error(err?.message || 'Could not load regularization requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.reason.trim()) {
      toast.warning('Please enter a reason for regularization.');
      return;
    }
    const emp = availableEmployees.find((e) => e.id === formData.employeeId);
    setSaving(true);
    try {
      await api.hr.regularization.create({
        employee_id: formData.employeeId || currentUser?.id,
        employee_name: emp?.name || currentUser?.name || 'Staff Member',
        date: formData.date,
        original_status: formData.originalStatus,
        requested_status: formData.requestedStatus,
        corrected_check_in: formData.correctedCheckIn,
        corrected_check_out: formData.correctedCheckOut,
        reason: formData.reason.trim(),
      });
      toast.success('Attendance regularization request submitted.');
      setShowModal(false);
      setFormData((p) => ({ ...p, reason: '' }));
      await load();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to submit regularization request.');
    } finally {
      setSaving(false);
    }
  };

  const approve = async (reg: RegRow) => {
    try {
      await api.hr.regularization.approve(reg.id);
      toast.success(`Approved ${reg.regularizationNo}. Attendance updated.`);
      await load();
    } catch (err: any) {
      toast.error(err?.message || 'Could not approve request.');
    }
  };

  const submitReject = async () => {
    if (!rejectRow) return;
    try {
      await api.hr.regularization.reject(rejectRow.id, rejectReason.trim() ? { remarks: rejectReason.trim() } : {});
      toast.success(`Rejected ${rejectRow.regularizationNo}.`);
      setRejectRow(null);
      setRejectReason('');
      await load();
    } catch (err: any) {
      toast.error(err?.message || 'Could not reject request.');
    }
  };

  const filtered = rows.filter((r) => statusFilter === 'ALL' || r.status.toLowerCase() === statusFilter.toLowerCase());
  const counts = {
    ALL: rows.length,
    Pending: rows.filter((r) => r.status === 'Pending').length,
    Approved: rows.filter((r) => r.status === 'Approved').length,
    Rejected: rows.filter((r) => r.status === 'Rejected').length,
  };

  return (
    <div className="p-4 md:p-6 space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <span className="p-2 bg-indigo-50 text-indigo-700 rounded-xl"><RotateCcw className="w-5 h-5" /></span>
            Attendance Regularization
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Submit and approve attendance correction requests with full raw-punch audit trail.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-slate-900 hover:bg-slate-800 text-white shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Request Regularization
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(['ALL', 'Pending', 'Approved', 'Rejected'] as const).map((k) => {
          const on = statusFilter === k;
          return (
            <button
              key={k}
              onClick={() => setStatusFilter(k)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                on ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {k === 'ALL' ? 'All Requests' : k} <span className="font-mono ml-1">{counts[k]}</span>
            </button>
          );
        })}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[780px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="p-3.5">Reg No.</th>
                <th className="p-3.5">Employee</th>
                <th className="p-3.5">Date</th>
                <th className="p-3.5">Status Change</th>
                <th className="p-3.5">Corrected Timings</th>
                <th className="p-3.5">Reason</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800">
              {loading ? (
                <tr><td colSpan={8} className="py-12 text-center text-slate-400">Loading regularization requests…</td></tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-14 text-center">
                    <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                      <Clock className="w-8 h-8 opacity-40" />
                      <p className="font-bold text-slate-600">No regularization requests found</p>
                      <p className="text-[11px]">Click &ldquo;Request Regularization&rdquo; to submit a missed punch or status correction.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((reg) => (
                  <tr key={reg.id} className="hover:bg-slate-50/70 transition">
                    <td className="p-3.5 font-mono font-bold text-indigo-700">{reg.regularizationNo}</td>
                    <td className="p-3.5">
                      <div className="font-bold text-slate-900">{reg.employeeName}</div>
                      <div className="text-[10px] font-mono text-slate-400">{reg.employeeId}</div>
                    </td>
                    <td className="p-3.5 font-mono text-slate-600">{reg.date}</td>
                    <td className="p-3.5">
                      <div className="text-rose-500 line-through text-[11px]">{reg.originalStatus}</div>
                      <div className="text-emerald-700 font-bold">{reg.requestedStatus}</div>
                    </td>
                    <td className="p-3.5 font-mono text-slate-600">
                      <div>IN: {reg.correctedCheckIn || '—'}</div>
                      <div>OUT: {reg.correctedCheckOut || '—'}</div>
                    </td>
                    <td className="p-3.5 max-w-[220px] truncate text-slate-600" title={reg.reason}>{reg.reason}</td>
                    <td className="p-3.5">
                      <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        reg.status === 'Approved' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : reg.status === 'Rejected' ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}>
                        {reg.status}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      {reg.status === 'Pending' && (
                        <div className="inline-flex items-center gap-1.5">
                          <button onClick={() => approve(reg)} className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold rounded-lg cursor-pointer">
                            <CheckCircle2 className="w-3 h-3" /> Approve
                          </button>
                          <button onClick={() => { setRejectRow(reg); setRejectReason(''); }} className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold rounded-lg cursor-pointer">
                            <XCircle className="w-3 h-3" /> Reject
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-indigo-600" /> Submit Attendance Regularization
              </h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Employee</label>
                <select value={formData.employeeId} onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-800">
                  {availableEmployees.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.id})</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Date</label>
                  <DateInput value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-800" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Requested Status</label>
                  <select value={formData.requestedStatus} onChange={(e) => setFormData({ ...formData, requestedStatus: e.target.value })} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-800">
                    <option value="Present">Present</option>
                    <option value="Half Day">Half Day</option>
                    <option value="WFH">WFH</option>
                    <option value="On Leave">On Leave</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Corrected Check-In</label>
                  <input type="time" value={formData.correctedCheckIn} onChange={(e) => setFormData({ ...formData, correctedCheckIn: e.target.value })} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-mono" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Corrected Check-Out</label>
                  <input type="time" value={formData.correctedCheckOut} onChange={(e) => setFormData({ ...formData, correctedCheckOut: e.target.value })} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-mono" />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Reason <span className="text-rose-500">*</span></label>
                <textarea rows={2} required value={formData.reason} onChange={(e) => setFormData({ ...formData, reason: e.target.value })} placeholder="Explain why attendance needs correction..." className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-800" />
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 border border-slate-200 text-slate-700 font-semibold rounded-lg cursor-pointer">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg disabled:opacity-50 cursor-pointer">
                  {saving ? 'Submitting…' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {rejectRow && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-5 space-y-3 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-900">Reject {rejectRow.regularizationNo}</h3>
            <p className="text-xs text-slate-500">Provide an optional rejection reason for {rejectRow.employeeName}:</p>
            <textarea rows={2} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Rejection reason..." className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg" />
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setRejectRow(null)} className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg cursor-pointer">Cancel</button>
              <button onClick={submitReject} className="px-3 py-1.5 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg cursor-pointer">Confirm Reject</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
