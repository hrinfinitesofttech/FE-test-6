'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../../lib/apiClient';
import { toast } from '../../../context/ToastContext';
import { CheckSquare, CheckCircle2, XCircle, Clock, RefreshCw } from 'lucide-react';

const asList = (v: any): any[] => (Array.isArray(v) ? v : Array.isArray(v?.results) ? v.results : []);

export default function LeaveApprovalsPage() {
  const [requests, setRequests] = useState<any[]>([]);
  const [balances, setBalances] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [reqRes, balRes] = await Promise.allSettled([api.hr.leaves.list(), api.hr.leaveBalances.list()]);
      if (reqRes.status === 'fulfilled') setRequests(asList(reqRes.value));
      if (balRes.status === 'fulfilled') setBalances(asList(balRes.value));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const pendingRequests = requests.filter((l) => String(l.status || '').toLowerCase() === 'pending');

  const balanceFor = (req: any) => {
    const empId = String(req.employeeId ?? req.employee_id ?? '');
    const ltId = String(req.leaveTypeId ?? req.leave_type_id ?? '');
    const ltName = String(req.leaveName ?? req.leave_name ?? '').toLowerCase();
    const b = balances.find((x: any) =>
      String(x.employeeId ?? x.employee_id ?? '') === empId &&
      ((ltId && String(x.leaveTypeId ?? x.leave_type_id ?? '') === ltId) ||
        String(x.leaveName ?? x.leave_name ?? '').toLowerCase() === ltName)
    );
    if (!b) return 'Balance synced on decision';
    const avail = Number(b.availableBalance ?? b.available_balance ?? 0);
    const used = Number(b.used ?? b.used_days ?? 0);
    return `${avail} day(s) available · ${used} used`;
  };

  const decide = async (req: any, action: 'approve' | 'reject') => {
    setBusyId(req.id);
    try {
      if (action === 'approve') await api.hr.leaves.approve(req.id);
      else await api.hr.leaves.reject(req.id);
      toast.success(`Leave ${req.leaveNumber || req.leave_number || req.id} ${action === 'approve' ? 'approved' : 'rejected'}.`);
      await load();
    } catch (e: any) {
      toast.error(e?.message || `Failed to ${action} leave.`);
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <span className="p-2 bg-emerald-50 text-emerald-700 rounded-xl"><CheckSquare className="w-5 h-5" /></span>
            Leave Approval Portal
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Live pending leave requests with real-time quota verification &amp; Approval Setup routing.
          </p>
        </div>
        <button onClick={load} disabled={loading} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-white hover:bg-slate-50 text-slate-700 cursor-pointer">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      <div className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
          <Clock className="w-4 h-4 text-amber-600" /> Pending Leave Approvals ({pendingRequests.length})
        </h2>

        {loading ? (
          <div className="p-10 bg-white border border-slate-200 rounded-2xl text-center text-xs text-slate-400">Loading leave approvals…</div>
        ) : pendingRequests.length === 0 ? (
          <div className="p-10 bg-white border border-slate-200 rounded-2xl text-center space-y-2 shadow-xs">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
            <h3 className="text-sm font-bold text-slate-800">All Leave Requests Cleared!</h3>
            <p className="text-xs text-slate-500">No pending leave requests awaiting authorization.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {pendingRequests.map((req) => (
              <div key={req.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs hover:border-emerald-200 transition">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <span className="font-mono text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">{req.leaveNumber || req.leave_number || req.id}</span>
                    <h3 className="text-base font-bold text-slate-900 mt-1">{req.employeeName || req.employee_name}</h3>
                    <div className="text-xs text-slate-500">Dept: {req.department || 'General'}</div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      disabled={busyId === req.id}
                      onClick={() => decide(req, 'reject')}
                      className="inline-flex items-center gap-1 px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                    <button
                      disabled={busyId === req.id}
                      onClick={() => decide(req, 'approve')}
                      className="inline-flex items-center gap-1 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve Leave
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-100 text-xs">
                  <div>
                    <span className="text-slate-500 block font-semibold text-[11px]">Requested Dates</span>
                    <span className="text-slate-900 font-mono">{req.fromDate || req.from_date} to {req.toDate || req.to_date}</span>
                    <span className="text-emerald-700 font-bold block mt-0.5">{req.numberOfDays ?? req.number_of_days} Day(s)</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block font-semibold text-[11px]">Leave Type &amp; Live Balance</span>
                    <span className="text-slate-900 font-bold">{req.leaveName || req.leave_name}</span>
                    <span className="text-amber-700 font-semibold block mt-0.5">{balanceFor(req)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block font-semibold text-[11px]">Reason</span>
                    <span className="text-slate-700 italic">&ldquo;{req.reason || '—'}&rdquo;</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
