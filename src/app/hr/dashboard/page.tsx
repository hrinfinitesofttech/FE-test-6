'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { request } from '../../../lib/apiClient';
import { useERP } from '../../../context/ERPContext';
import {
  Users, UserCheck, Clock, CheckCircle2, AlertTriangle, FileCheck2,
  DollarSign, Gift, Award, LogOut, TrendingUp, BarChart3, Plus,
  ArrowRight, CalendarDays, RotateCcw, ShieldCheck, Banknote, Calculator,
} from 'lucide-react';

const asList = (v: any): any[] => (Array.isArray(v) ? v : Array.isArray(v?.results) ? v.results : []);

export default function HRDashboardPage() {
  const {
    availableEmployees = [],
    departments = [],
    salaryStructures = [],
    employeeExits = [],
    overtimeRecords = [],
  } = useERP();

  const [daily, setDaily] = useState<any>(null);
  const [pendingLeaves, setPendingLeaves] = useState<number>(0);
  const [pendingRegs, setPendingRegs] = useState<number>(0);
  const [pendingPayroll, setPendingPayroll] = useState<number>(0);
  const [latestPeriod, setLatestPeriod] = useState<{ period: string; label: string; count: number } | null>(null);
  const [structMissing, setStructMissing] = useState<number | null>(null);

  useEffect(() => {
    const today = new Date().toLocaleDateString('en-CA');
    Promise.allSettled([
      request<any>(`/attendance-records/daily-sheet/?date=${today}`, {}, true),
      request<any>('/leave-requests/?status=Pending', {}, true),
      request<any>('/attendance-regularizations/?status=Pending', {}, true),
      request<any>('/payroll-records/?status=Draft', {}, true),
      request<any>('/payroll-records/available-periods/', {}, true),
      request<any>('/salary-structures/employees/', {}, true),
    ]).then(([dRes, lvRes, rgRes, prRes, apRes, stRes]) => {
      if (dRes.status === 'fulfilled') setDaily(dRes.value);
      if (lvRes.status === 'fulfilled') setPendingLeaves(asList(lvRes.value).filter((x: any) => String(x.status || '').toLowerCase() === 'pending').length);
      if (rgRes.status === 'fulfilled') setPendingRegs(asList(rgRes.value).filter((x: any) => String(x.status || '').toLowerCase() === 'pending').length);
      if (prRes.status === 'fulfilled') setPendingPayroll(asList(prRes.value).filter((x: any) => String(x.status || '').toLowerCase() === 'draft').length);
      if (apRes.status === 'fulfilled') {
        const list = asList(apRes.value);
        if (list.length) setLatestPeriod(list[0]);
      }
      if (stRes.status === 'fulfilled') {
        const list = asList(stRes.value);
        setStructMissing(list.filter((r: any) => !r.structure).length);
      }
    });
  }, []);

  const totalEmployees = availableEmployees.length;
  const activeEmployees = availableEmployees.filter((e: any) => String(e.status || '').toLowerCase() === 'active').length;
  const presentToday = daily?.presentCount ?? 0;
  const absentToday = daily?.absentCount ?? 0;
  const lateToday = daily?.lateCount ?? 0;
  const expectedToday = typeof daily?.expectedCount === 'number' ? daily.expectedCount : (daily?.totalEmployees ?? 0);
  const attendanceRate = expectedToday > 0 ? Math.round(((presentToday + (daily?.halfDayCount ?? 0)) / expectedToday) * 100) : null;

  const thisYm = new Date().toISOString().slice(0, 7);
  const otMonth = (overtimeRecords as any[]).filter((o) => (o.date || '').slice(0, 7) === thisYm && o.status !== 'Rejected');
  const overtimeHours = otMonth.reduce((sum, o) => sum + (Number(o.overtimeHours) || 0), 0);
  const overtimeCost = otMonth.reduce((sum, o) => sum + (Number(o.overtimeAmount) || 0), 0);
  const noticeCount = employeeExits.filter((e: any) => e.status === 'Notice Period').length;
  const totalMonthlyCTC = salaryStructures.reduce((acc, curr) => acc + Number(curr.totalCTC || 0), 0);

  const upcomingBirthdays = (availableEmployees as any[]).filter((e) => {
    if (!e.dob) return false;
    const d = new Date(e.dob);
    if (isNaN(d.getTime())) return false;
    const now = new Date();
    const next = new Date(now.getFullYear(), d.getMonth(), d.getDate());
    if (next < new Date(now.getFullYear(), now.getMonth(), now.getDate())) next.setFullYear(now.getFullYear() + 1);
    return (next.getTime() - now.getTime()) / 86400000 <= 7;
  }).length;

  const kpis = [
    { label: 'Total Headcount', value: totalEmployees, sub: `${activeEmployees} active staff`, icon: Users, accent: 'text-slate-900', ring: 'bg-slate-100 text-slate-700', href: '/hr/employees' },
    { label: 'Present Today', value: daily?.isHoliday ? 'Holiday' : presentToday, sub: daily?.isHoliday ? (daily?.holidayName || 'Public Holiday') : expectedToday ? `${attendanceRate}% of ${expectedToday} expected` : 'Biometric live', icon: CheckCircle2, accent: daily?.isHoliday ? 'text-indigo-700' : 'text-emerald-700', ring: daily?.isHoliday ? 'bg-indigo-50 text-indigo-700' : 'bg-emerald-50 text-emerald-700', href: '/hr/attendance' },
    { label: 'Absent Today', value: daily?.isHoliday ? 0 : absentToday, sub: 'No punch, no leave', icon: AlertTriangle, accent: 'text-rose-700', ring: 'bg-rose-50 text-rose-700', href: '/hr/attendance' },
    { label: 'Late Check-ins', value: daily?.isHoliday ? 0 : lateToday, sub: 'After shift grace', icon: Clock, accent: 'text-amber-700', ring: 'bg-amber-50 text-amber-700', href: '/hr/attendance' },
    { label: 'Pending Leaves', value: pendingLeaves, sub: 'Awaiting approval', icon: FileCheck2, accent: 'text-indigo-700', ring: 'bg-indigo-50 text-indigo-700', href: '/hr/leave-approvals' },
    { label: 'Pending Corrections', value: pendingRegs, sub: 'Regularizations', icon: RotateCcw, accent: 'text-amber-700', ring: 'bg-amber-50 text-amber-700', href: '/hr/regularization' },
  ];

  const workflows = [
    { title: 'Employee Master', desc: 'Add staff, ERP logins & profiles', icon: Users, href: '/hr/employees', badge: `${totalEmployees}` },
    { title: 'Daily Attendance', desc: 'Biometric sync, holidays & shifts', icon: CalendarDays, href: '/hr/attendance', badge: daily?.isHoliday ? 'Holiday' : `${presentToday} In` },
    { title: 'Leave Management', desc: 'Quotas, live balances & requests', icon: FileCheck2, href: '/hr/leaves', badge: pendingLeaves ? `${pendingLeaves} Pending` : undefined },
    { title: 'Attendance Regularization', desc: 'Missed punch & shift corrections', icon: RotateCcw, href: '/hr/regularization', badge: pendingRegs ? `${pendingRegs} Pending` : undefined },
    { title: 'Salary Structures', desc: 'Gross split, PF, ESI, PT & CTC', icon: Calculator, href: '/hr/salary-structures', badge: structMissing ? `${structMissing} Missing` : undefined },
    { title: 'Monthly Payroll', desc: 'Calculate, adjust & disburse', icon: Banknote, href: '/hr/monthly-payroll', badge: pendingPayroll ? `${pendingPayroll} Draft` : undefined },
    { title: 'Payroll Approval', desc: 'Maker-checker & Approval Setup', icon: ShieldCheck, href: '/hr/payroll-approvals', badge: pendingPayroll ? `${pendingPayroll}` : undefined },
    { title: 'Full & Final Settlement', desc: 'Real CTC calc, JV posting & PDF', icon: LogOut, href: '/hr/settlement' },
  ];

  return (
    <div className="p-4 md:p-6 space-y-5 text-slate-900">
      {/* Unified Executive Hero Header */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-white/10 text-indigo-200 text-[10px] font-bold uppercase tracking-wider mb-2">
            HR &amp; Payroll Control Center
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">Workforce &amp; Payroll Overview</h1>
          <p className="text-xs text-slate-300 mt-1">
            Live biometric attendance, leave balances, statutory payroll &amp; F&amp;F settlements — UMA Techno Fab
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/hr/employees/add" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs font-bold shadow-sm transition">
            <Plus className="w-4 h-4" /> Add Employee
          </Link>
          <Link href="/hr/monthly-payroll" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow-sm transition">
            <DollarSign className="w-4 h-4" /> Monthly Payroll
          </Link>
        </div>
      </div>

      {/* Live Alerts Strip */}
      {(daily?.isHoliday || pendingPayroll > 0 || (structMissing !== null && structMissing > 0)) && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {daily?.isHoliday && (
            <Link href="/hr/attendance" className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-semibold hover:bg-indigo-100 transition">
              <span>🎉 Today is Public Holiday: <b>{daily.holidayName || 'Holiday'}</b></span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </Link>
          )}
          {pendingPayroll > 0 && (
            <Link href="/hr/payroll-approvals" className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold hover:bg-amber-100 transition">
              <span><b>{pendingPayroll}</b> draft payslip(s) awaiting review{latestPeriod ? ` (${latestPeriod.label})` : ''}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </Link>
          )}
          {structMissing !== null && structMissing > 0 && (
            <Link href="/hr/salary-structures" className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold hover:bg-rose-100 transition">
              <span><b>{structMissing}</b> employee(s) missing a Salary Structure</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </Link>
          )}
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Link key={k.label} href={k.href} className="bg-white border border-slate-200 hover:border-indigo-300 rounded-2xl p-4 shadow-xs transition group flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">{k.label}</span>
                <span className={`p-1.5 rounded-lg ${k.ring}`}><Icon className="w-4 h-4" /></span>
              </div>
              <div className={`text-2xl font-black mt-2 font-mono ${k.accent}`}>{k.value}</div>
              <div className="text-[11px] text-slate-400 mt-1 truncate">{k.sub}</div>
            </Link>
          );
        })}
      </div>

      {/* Secondary Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between shadow-xs">
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase">Monthly Payroll CTC</div>
            <div className="text-xl font-black text-emerald-700 mt-1 font-mono">₹{(totalMonthlyCTC / 100000).toFixed(2)} L</div>
          </div>
          <span className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700"><DollarSign className="w-5 h-5" /></span>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between shadow-xs">
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase">Overtime (This Month)</div>
            <div className="text-xl font-black text-amber-700 mt-1 font-mono">{overtimeHours} Hrs</div>
            <div className="text-[10px] text-slate-400">₹{overtimeCost.toLocaleString('en-IN')}</div>
          </div>
          <span className="p-2.5 rounded-xl bg-amber-50 text-amber-700"><TrendingUp className="w-5 h-5" /></span>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between shadow-xs">
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase">Notice Period Exits</div>
            <div className="text-xl font-black text-rose-700 mt-1 font-mono">{noticeCount}</div>
          </div>
          <span className="p-2.5 rounded-xl bg-rose-50 text-rose-700"><LogOut className="w-5 h-5" /></span>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between shadow-xs">
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase">Birthdays (Next 7d)</div>
            <div className="text-xl font-black text-indigo-700 mt-1 font-mono">{upcomingBirthdays}</div>
          </div>
          <span className="p-2.5 rounded-xl bg-indigo-50 text-indigo-700"><Gift className="w-5 h-5" /></span>
        </div>
      </div>

      {/* Bottom Split: Department Chart + HRMS Quick Access Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-indigo-600" /> Department Headcount
          </h3>
          <div className="space-y-3">
            {departments.slice(0, 8).map((dept: any, i: number) => {
              const count = (availableEmployees as any[]).filter((e) => e.departmentId === dept.id || e.departmentName === dept.departmentName).length;
              const pct = totalEmployees > 0 ? Math.round((count / totalEmployees) * 100) : 0;
              return (
                <div key={dept.id || i} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-700 truncate pr-2">{dept.departmentName}</span>
                    <span className="text-indigo-700 font-mono shrink-0">{count}</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-indigo-600 to-emerald-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
            {departments.length === 0 && <p className="text-xs text-slate-400 text-center py-6">No departments loaded yet.</p>}
          </div>
        </div>

        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Award className="w-4 h-4 text-emerald-600" /> HR &amp; Payroll Modules
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {workflows.map((w) => {
              const Icon = w.icon;
              return (
                <Link key={w.href} href={w.href} className="p-3.5 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-slate-50/70 transition flex items-start gap-3 group">
                  <span className="p-2 rounded-lg bg-slate-100 group-hover:bg-indigo-100 text-slate-700 group-hover:text-indigo-700 transition shrink-0">
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 truncate">{w.title}</span>
                      {w.badge && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">{w.badge}</span>}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">{w.desc}</p>
                  </div>
                </Link>
              );
            })}
          </div>
          <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2 text-[11px]">
            {[['/hr/payroll-dashboard', 'Payroll Dashboard'], ['/hr/wage-sheet', 'Wage Sheet'], ['/hr/payslips', 'Payslips'], ['/hr/salary-register', 'Salary Register'], ['/hr/holidays', 'Holiday Calendar'], ['/hr/advances', 'Advances & Loans'], ['/hr/letters', 'HR Letters'], ['/settings/approval-setup', 'Approval Setup']].map(([h, l]) => (
              <Link key={h} href={h} className="px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition">{l}</Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
