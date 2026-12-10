'use client';

import { ApprovalsBox } from './ApprovalsBox';
import { QuickActions } from './QuickActions';
import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Clock, UserCheck } from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { api } from '../../lib/apiClient';
import { PAGE_REGISTRY, canViewPageHref, getPageGrants, isTrueSuperAdmin } from '../../lib/pageRegistry';
import { userModuleIds } from '../../lib/departmentModules';
import { moduleIcon } from '../../lib/moduleIcons';
import MyHrmsDashboardPage from '../../app/my/dashboard/page';

const loading = () => <div className="erp-skeleton h-60 w-full rounded-2xl" />;

/** The graph dashboard of each department. */
const DASHBOARDS: Record<string, { href: string; View: React.ComponentType }> = {
  crm: { href: '/crm', View: dynamic(() => import('../../app/crm/page'), { loading }) },
  projects: { href: '/projects/dashboard', View: dynamic(() => import('../../app/projects/dashboard/page'), { loading }) },
  designer: { href: '/designer', View: dynamic(() => import('../../app/designer/page'), { loading }) },
  purchase: { href: '/purchase/dashboard', View: dynamic(() => import('../../app/purchase/dashboard/page'), { loading }) },
  store: { href: '/store/dashboard', View: dynamic(() => import('../../app/store/dashboard/page'), { loading }) },
  production: { href: '/production/dashboard', View: dynamic(() => import('../../app/production/dashboard/page'), { loading }) },
  accounting: { href: '/accounting/dashboard', View: dynamic(() => import('../../app/accounting/dashboard/page'), { loading }) },
  maintenance: { href: '/maintenance/dashboard', View: dynamic(() => import('../../app/maintenance/dashboard/page'), { loading }) },
  nesting: { href: '/nesting', View: dynamic(() => import('./NestingGraphs'), { loading }) },
  hr: { href: '/hr/dashboard', View: dynamic(() => import('../../app/hr/dashboard/page'), { loading }) },
};

export function EmployeeHome() {
  const { currentUser } = useERP();
  const strict = !!getPageGrants(currentUser) && !isTrueSuperAdmin(currentUser);
  const modules = useMemo(() => userModuleIds(currentUser), [currentUser]);
  const deptName = (currentUser as any)?.departmentName || (currentUser as any)?.department || 'My Department';
  const [picked, setPicked] = useState('');
  const [today, setToday] = useState<any>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    try { setPicked(localStorage.getItem('uma_home_tab') || ''); } catch { /* ignore */ }
  }, []);
  const choose = (t: string) => { setPicked(t); try { localStorage.setItem('uma_home_tab', t); } catch { /* ignore */ } };

  useEffect(() => {
    api.hr.employeeDashboard().then((d: any) => setToday(d?.todayAttendance || null)).catch(() => {});
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const tabs = [
    ...modules
      .filter((id) => DASHBOARDS[id] && (!strict || canViewPageHref(currentUser, DASHBOARDS[id].href)))
      .map((id) => ({ key: id, label: PAGE_REGISTRY.find((m) => m.id === id)?.name || id, Icon: moduleIcon(id) })),
    { key: 'hrms', label: 'HRMS', Icon: UserCheck },
  ];
  const tab = tabs.some((t) => t.key === picked) ? picked : tabs[0].key;
  const View = tab === 'hrms' ? MyHrmsDashboardPage : DASHBOARDS[tab].View;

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

      <ApprovalsBox />

      <div className="flex gap-1 bg-slate-200/60 p-1 rounded-xl w-fit max-w-full overflow-x-auto" role="tablist" aria-label="Dashboard view">
        {tabs.map(({ key, label, Icon }) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => choose(key)}
            className={`px-3.5 py-1.5 rounded-lg text-[13px] font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer ${tab === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>

      {/* shortcuts for the work done most in this tab */}
      <QuickActions modules={[tab]} />

      {/* the department's own graph dashboard */}
      <div data-embedded-dashboard className="min-w-0">
        <View />
      </div>
    </div>
  );
}
