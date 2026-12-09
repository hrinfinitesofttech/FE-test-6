'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Briefcase, Clock, UserCheck } from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { api } from '../../lib/apiClient';
import { PAGE_REGISTRY, canViewPageHref, getPageGrants, isTrueSuperAdmin, type PageDef } from '../../lib/pageRegistry';
import { userModuleIds } from '../../lib/departmentModules';
import { NESTING_GROUPS, visibleGroupPages } from '../../lib/nestingGroups';
import { moduleIcon, pageIcon } from '../../lib/moduleIcons';
import MyHrmsDashboardPage from '../../app/my/dashboard/page';

/** The pages each department uses most, in order. A module that is not listed shows its first pages. */
const MOST_USED: Record<string, string[]> = {
  crm: ['leads', 'enquiries', 'customers', 'follow-ups', 'quotations', 'customer-po', 'visits', 'dashboard'],
  projects: ['list', 'planning', 'tasks', 'dashboard'],
  designer: ['jobs', 'bom', 'dashboard'],
  purchase: ['requisition', 'requests', 'po', 'suppliers', 'quotations', 'payment-status', 'dashboard'],
  store: ['grn', 'material-issue', 'items', 'material-return', 'reorder', 'scrap', 'dashboard'],
  production: ['planning', 'worker-daily-routine', 'cutting', 'completion', 'packaging', 'dispatch', 'dashboard'],
  accounting: ['sales-invoices', 'purchase-invoices', 'receipts', 'payments', 'expenses', 'outstanding', 'day-book', 'dashboard'],
  maintenance: ['service-requests', 'breakdowns', 'assets', 'amc', 'dashboard'],
  hr: ['attendance', 'leaves', 'employees', 'payroll-dashboard', 'wage-sheet', 'monthly-payroll', 'dashboard'],
};

type Tile = { key: string; label: string; href: string };

export function EmployeeHome() {
  const { currentUser } = useERP();
  const strict = !!getPageGrants(currentUser) && !isTrueSuperAdmin(currentUser);
  const modules = useMemo(() => userModuleIds(currentUser), [currentUser]);
  const deptName = (currentUser as any)?.departmentName || (currentUser as any)?.department || 'My Department';
  const [tab, setTab] = useState<'dept' | 'hrms'>('dept');
  const [today, setToday] = useState<any>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    try { const t = localStorage.getItem('uma_home_tab'); if (t === 'hrms' || t === 'dept') setTab(t); } catch { /* ignore */ }
  }, []);
  const choose = (t: 'dept' | 'hrms') => { setTab(t); try { localStorage.setItem('uma_home_tab', t); } catch { /* ignore */ } };

  useEffect(() => {
    api.hr.employeeDashboard().then((d: any) => setToday(d?.todayAttendance || null)).catch(() => {});
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const sections = useMemo(() => {
    const allowed = (p: PageDef) => !strict || canViewPageHref(currentUser, p.href);
    return modules.map((id) => {
      const mod = PAGE_REGISTRY.find((m) => m.id === id)!;
      let tiles: Tile[];
      if (id === 'nesting') {
        tiles = NESTING_GROUPS.map((g) => visibleGroupPages(currentUser, g.keys)[0] && { key: g.id, label: g.label, href: visibleGroupPages(currentUser, g.keys)[0].href }).filter(Boolean) as Tile[];
      } else {
        const order = MOST_USED[id];
        const pages = mod.pages.filter(allowed);
        const picked = order ? order.map((k) => pages.find((p) => p.key === `${id}.${k}`)).filter(Boolean) as PageDef[] : pages.slice(0, 8);
        tiles = picked.map((p) => ({ key: p.key, label: p.label, href: p.href }));
      }
      return { id, name: mod.name, tiles };
    }).filter((s) => s.tiles.length > 0);
  }, [modules, currentUser, strict]);

  const hour = now.getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const first = String((currentUser as any)?.name || (currentUser as any)?.firstName || '').replace(/^(mr|mrs|ms|shri|smt)\.?\s+/i, '').split(' ')[0] || 'there';
  const punched = !!today?.checkIn;

  return (
    <div className="space-y-4 pb-4 max-w-6xl mx-auto">
      <div className="rounded-2xl bg-white border border-[color:var(--crm-border-default)] border-l-4 border-l-crm-brand-700 px-5 py-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[color:var(--crm-text-primary)]">Hello, {first}! 👋</h2>
          <p className="text-[13px] text-[color:var(--crm-text-secondary)] mt-0.5">
            {hello} · {deptName} · {now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}
          </p>
        </div>
        <Link href="/my/attendance" className="flex items-center gap-2 rounded-xl bg-crm-brand-50 text-crm-brand-700 hover:bg-crm-brand-100 transition px-3.5 py-2 text-[13px] font-semibold">
          {punched ? <UserCheck className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
          {punched ? `Checked in ${today.checkIn}` : 'Not punched in yet'}
        </Link>
      </div>

      <div className="inline-flex items-center bg-slate-200/60 p-1 rounded-xl" role="tablist" aria-label="Dashboard view">
        {([['dept', deptName, Briefcase], ['hrms', 'HRMS', UserCheck]] as const).map(([k, label, Icon]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => choose(k)}
            className={`px-4 py-2 rounded-lg text-[13px] font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${tab === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>

      {tab === 'hrms' ? (
        <MyHrmsDashboardPage />
      ) : sections.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No department pages have been given to you yet. Ask your administrator, or open the HRMS tab for your attendance, leave and salary.
        </div>
      ) : (
        sections.map((s) => {
          const Mod = moduleIcon(s.id);
          return (
            <section key={s.id} className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[color:var(--crm-text-primary)] flex items-center gap-2"><Mod className="w-4 h-4 text-crm-brand-700" />{s.name} — most used</h2>
                <Link href={`/modules/${s.id}`} className="text-[12px] font-semibold text-crm-brand-700 hover:underline flex items-center gap-1">All pages <ArrowRight className="w-3 h-3" /></Link>
              </div>
              <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {s.tiles.map((t) => {
                  const Icon = pageIcon(t.href, t.label);
                  return (
                    <li key={t.key}>
                      <Link href={t.href} prefetch={false} className="module-card group">
                        <span className="module-card-icon"><Icon className="w-5 h-5" /></span>
                        <span className="min-w-0 flex-1 truncate font-medium" title={t.label}>{t.label}</span>
                        <ArrowRight className="w-4 h-4 flex-shrink-0 text-[color:var(--muted)] group-hover:text-[color:var(--acc)] group-hover:translate-x-0.5 transition-transform" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}
