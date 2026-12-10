'use client';

import { usePagePerms } from '@/lib/usePagePerms';
import { useHideDenied } from '@/lib/useHideDenied';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { JobTraceabilityModal } from '../traceability/JobTraceabilityModal';
import { PageTransition } from './PageTransition';
import { PageLoader } from './PageLoader';
import { DataPreloader } from './DataPreloader';
import { CompactStats } from './CompactStats';
import { useERP } from '../../context/ERPContext';
import { PAGE_REGISTRY, canViewPageHref, getPageGrants, isTrueSuperAdmin, isUniversalPath } from '@/lib/pageRegistry';
import { ShieldAlert, ArrowLeft, Home } from 'lucide-react';
import { useGlassTheme, readStoredTheme, GlassAmbientBackground } from '../theme/GlassTheme';
import { Breadcrumbs } from './Breadcrumbs';
import { Tooltips } from './Tooltips';

function isRouteAllowed(pathname: string, currentUser: any): boolean {
  if (pathname?.startsWith('/modules/')) {
    const mod = PAGE_REGISTRY.find((m) => m.id === pathname.split('/')[2]);
    return !mod || mod.pages.some((p) => isRouteAllowed(p.href, currentUser));
  }

  if (!pathname || pathname === '/login' || pathname === '/forgot-password') {
    return true;
  }

  // Page-level access (configured in Users & Employees → Access tab): strict allow-list.
  if (currentUser && !isTrueSuperAdmin(currentUser) && getPageGrants(currentUser)) {
    if (isUniversalPath(pathname)) return true;
    return canViewPageHref(currentUser, pathname);
  }

  // Universal profile & notifications
  if (pathname === '/profile' || pathname === '/notifications') {
    return true;
  }

  // Universal employee self-service (Punches, Leaves)
  if (
    pathname === '/hr/attendance' ||
    pathname === '/hr/leaves'
  ) {
    return true;
  }

  const roleStr = String(
    currentUser?.roleName ||
    currentUser?.role ||
    currentUser?.roleType ||
    currentUser?.role_type ||
    ''
  ).toLowerCase();

  const isSuperAdmin =
    roleStr.includes('super admin') ||
    roleStr.includes('super_admin') ||
    roleStr.includes('managing director') ||
    roleStr.includes('director') ||
    roleStr.includes('admin') ||
    currentUser?.roleType === 'super_admin' ||
    (currentUser as any)?.role_type === 'super_admin' ||
    currentUser?.dataScope === 'all' ||
    (currentUser as any)?.data_scope === 'all' ||
    currentUser?.assignedModules?.includes('all') ||
    (currentUser as any)?.assigned_modules?.includes('all') ||
    currentUser?.username === 'admin' ||
    currentUser?.username === 'durgesh.jadav' ||
    currentUser?.username === 'hardik.daki' ||
    currentUser?.username === 'rajesh.admin';

  if (isSuperAdmin) {
    return true;
  }

  // Foundation & Admin routes: Strictly restricted to Super Admin unless explicitly granted
  const isFoundationRoute =
    pathname.startsWith('/users') ||
    pathname.startsWith('/roles') ||
    pathname.startsWith('/permissions') ||
    pathname.startsWith('/departments') ||
    pathname.startsWith('/settings');

  if (isFoundationRoute) {
    const assigned = currentUser?.assignedModules;
    if (Array.isArray(assigned)) {
      return assigned.some((m: string) => {
        const clean = (m || '').toLowerCase().trim();
        return clean === 'settings' || clean === 'foundation' || clean === 'admin' || clean === 'users';
      });
    }
    return false;
  }

  // Operational module detection from URL
  let requiredModule = '';
  if (pathname.startsWith('/crm')) requiredModule = 'crm';
  else if (pathname.startsWith('/projects')) requiredModule = 'projects';
  else if (pathname.startsWith('/designer') || pathname.startsWith('/design')) requiredModule = 'design';
  else if (pathname.startsWith('/nesting')) requiredModule = 'nesting';
  else if (pathname.startsWith('/purchase')) requiredModule = 'purchase';
  else if (pathname.startsWith('/store')) requiredModule = 'store';
  else if (pathname.startsWith('/production')) requiredModule = 'production';
  else if (pathname.startsWith('/quality')) requiredModule = 'quality';
  else if (pathname.startsWith('/maintenance')) requiredModule = 'maintenance';
  else if (pathname.startsWith('/accounting')) requiredModule = 'accounting';
  else if (pathname.startsWith('/hr')) requiredModule = 'hr';
  else if (pathname.startsWith('/integration')) requiredModule = 'integration';
  else if (pathname.startsWith('/testing')) requiredModule = 'testing';

  if (!requiredModule) {
    return true;
  }

  // Explicit restrictions override all
  const restrictions = currentUser?.explicitRestrictions || currentUser?.explicit_restrictions;
  if (Array.isArray(restrictions)) {
    const isRestricted = restrictions.some((r: string) => {
      const cleanR = String(r).toLowerCase().trim();
      return (
        cleanR === `${requiredModule}:*` ||
        cleanR === `${requiredModule}:view` ||
        cleanR === '*:*' ||
        cleanR === '*:view'
      );
    });
    if (isRestricted) return false;
  }

  // Check computed effective permissions from backend
  const effMods =
    currentUser?.effectivePermissions?.allowed_modules ||
    currentUser?.effective_permissions?.allowed_modules;
  if (Array.isArray(effMods) && effMods.length > 0) {
    return effMods.some((m: string) => {
      const cleanM = (m || '').toLowerCase().trim();
      return cleanM === requiredModule || cleanM.includes(requiredModule) || requiredModule.includes(cleanM);
    });
  }

  // Check assignedModules strictly
  if (currentUser?.assignedModules && Array.isArray(currentUser.assignedModules)) {
    if (currentUser.assignedModules.length > 0) {
      return currentUser.assignedModules.some((m: string) => {
        const cleanM = (m || '').toLowerCase().trim();
        if (requiredModule === 'accounting' && (cleanM === 'accounts' || cleanM === 'accounting' || cleanM === 'finance' || cleanM === 'accounts & finance')) return true;
        if (requiredModule === 'design' && (cleanM === 'designer' || cleanM === 'design' || cleanM === 'bom')) return true;
        if (requiredModule === 'projects' && (cleanM === 'project' || cleanM === 'projects' || cleanM === 'planning')) return true;
        if (requiredModule === 'quality' && (cleanM === 'qc' || cleanM === 'quality')) return true;
        if (requiredModule === 'store' && (cleanM === 'store' || cleanM === 'warehouse' || cleanM === 'inventory')) return true;
        if (requiredModule === 'purchase' && (cleanM === 'purchase' || cleanM === 'rfq')) return true;
        return cleanM === requiredModule || cleanM.includes(requiredModule) || requiredModule.includes(cleanM);
      });
    }
    return false;
  }

  // Fallback to department check if assignedModules is undefined
  const deptName = (currentUser?.department || currentUser?.departmentName || '').toLowerCase();
  return deptName.includes(requiredModule);
}

function getPrimaryHref(currentUser: any): string {
  const assigned = currentUser?.assignedModules;
  if (Array.isArray(assigned) && assigned.length > 0) {
    const first = (assigned[0] || '').toLowerCase().trim();
    if (first.includes('account') || first.includes('fin')) return '/accounting/sales-invoices';
    if (first.includes('crm') || first.includes('sales')) return '/crm/leads';
    if (first.includes('project')) return '/projects/list';
    if (first.includes('design')) return '/designer/bom';
    if (first.includes('purch')) return '/purchase/orders';
    if (first.includes('store') || first.includes('wareh')) return '/store/material-issue';
    if (first.includes('prod')) return '/production/planning';
  }
  return '/';
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { currentUser, isAuthenticated, isAuthReady, sidebarMobileOpen, setSidebarMobileOpen, isRouteDataLoading, sidebarCollapsed, setSidebarCollapsed, dataPreload, retryDataPreload, skipDataPreload } = useERP();
  const perms = usePagePerms();
  useHideDenied(perms);
  const { saveSidebarCollapsed } = useGlassTheme();
  const [sidebarRestored, setSidebarRestored] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  // Publish the page content area's box as CSS variables so that form / detail "modals" can be
  // rendered as full pages that fill exactly this area (sidebar + top bar stay visible).
  const pageAreaCleanup = useRef<(() => void) | null>(null);
  const mainRef = useCallback((node: HTMLElement | null) => {
    pageAreaCleanup.current?.();
    pageAreaCleanup.current = null;
    if (!node) return;
    const root = document.documentElement;
    const apply = () => {
      const r = node.getBoundingClientRect();
      root.style.setProperty('--page-top', `${Math.max(0, r.top)}px`);
      root.style.setProperty('--page-left', `${Math.max(0, r.left)}px`);
      root.style.setProperty('--page-right', `${Math.max(0, window.innerWidth - r.right)}px`);
      root.style.setProperty('--page-bottom', `${Math.max(0, window.innerHeight - r.bottom)}px`);
    };
    apply();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(apply) : null;
    ro?.observe(node);
    window.addEventListener('resize', apply);
    pageAreaCleanup.current = () => {
      ro?.disconnect();
      window.removeEventListener('resize', apply);
    };
  }, []);

  useEffect(() => {
    setIsMounted(true);
    // restore the saved sidebar state (stored together with the theme settings)
    setSidebarCollapsed(!!readStoredTheme().sidebarCollapsed);
    setSidebarRestored(true);
  }, [setSidebarCollapsed]);

  useEffect(() => {
    if (sidebarRestored) saveSidebarCollapsed(sidebarCollapsed);
  }, [sidebarRestored, sidebarCollapsed, saveSidebarCollapsed]);

  // Close mobile sidebar drawer automatically on route navigation
  useEffect(() => {
    setSidebarMobileOpen(false);
  }, [pathname, setSidebarMobileOpen]);

  const isAuthPage = pathname === '/login' || pathname === '/forgot-password';

  // Strict Authentication Guard: ONLY redirect after client-side auth rehydration is confirmed ready
  useEffect(() => {
    if (isMounted && isAuthReady && !isAuthPage && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isMounted, isAuthReady, isAuthPage, isAuthenticated, router]);

  if (isAuthPage) {
    return (
      <div className="min-h-screen w-screen bg-bg-app text-text-primary font-sans antialiased">
        {children}
      </div>
    );
  }

  // If session is still loading from browser storage, or user is unauthenticated, render splash screen
  if (!isMounted || !isAuthReady || !isAuthenticated) {
    return (
      <div className="min-h-screen w-screen bg-[#0B1B33] flex flex-col items-center justify-center font-sans antialiased">
        <div className="flex flex-col items-center gap-4">
          <div className="relative flex items-center justify-center">
            <div className="w-16 h-16 rounded-2xl bg-white p-2.5 flex items-center justify-center shadow-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/uma-mark.png" alt="Uma Techno Fab" className="w-full h-full object-contain" />
            </div>
            <div className="absolute -inset-2 rounded-[22px] border-2 border-white/10 border-t-teal-400 animate-spin motion-reduce:animate-none" />
          </div>
          <div className="text-center space-y-1">
            <h3 className="font-bold text-white tracking-[0.18em] text-xs">UMA TECHNO FAB</h3>
            <p className="text-xs font-medium text-slate-400">
              {!isAuthReady ? 'Verifying secure session…' : !isAuthenticated ? 'Redirecting to login…' : 'Preparing your workspace…'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!dataPreload.ready) {
    return <DataPreloader done={dataPreload.done} total={dataPreload.total} failed={dataPreload.failed} onRetry={retryDataPreload} onSkip={skipDataPreload} />;
  }

  const allowed = isRouteAllowed(pathname, currentUser);
  const primaryHref = getPrimaryHref(currentUser);

  return (
    <div className="h-screen w-screen overflow-hidden text-[color:var(--ink)] font-sans antialiased p-2 sm:p-2.5 flex gap-2.5">
      <GlassAmbientBackground />
      <Tooltips />

      {/* Mobile backdrop (< 1024px) */}
      {sidebarMobileOpen && (
        <div
          onClick={() => setSidebarMobileOpen(false)}
          className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px] z-40 lg:hidden cursor-pointer"
          aria-label="Close navigation backdrop"
        />
      )}

      {/* Floating sidebar, full height */}
      <Sidebar />

      <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-2.5">
        {/* Floating app bar */}
        <Topbar />

        {/* Workspace */}
        <main
          ref={mainRef}
          className="glass-flat glass-content flex-1 min-w-0 min-h-0 overflow-y-auto p-2.5 md:px-3.5 md:py-3 scrollbar-thin"
          data-no-edit={perms.edit ? undefined : ''}
          data-no-delete={perms.delete ? undefined : ''}
        >
          <div className="erp-crumbrow pb-2">
            <Breadcrumbs />
          </div>
          {allowed ? (
            <>
              {isRouteDataLoading && <PageLoader />}
              {/* Page is mounted while loading (so its own fetches start in parallel) but stays hidden until its primary data is in */}
              <div style={isRouteDataLoading ? { visibility: 'hidden', height: 0, overflow: 'hidden' } : undefined}>
                <PageTransition>
                  {children}
                </PageTransition>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center min-h-[500px]">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mb-4">
                <ShieldAlert className="w-7 h-7" />
              </div>
              <h2 className="text-xl font-bold text-[color:var(--crm-text-primary)] mb-2">Access restricted</h2>
              <p className="text-sm text-[color:var(--crm-text-secondary)] max-w-md mb-6 leading-relaxed">
                Your account does not have permission to open this page (<code className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 text-xs">{pathname}</code>). You can only access the modules assigned to your role.
              </p>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => router.back()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[color:var(--crm-border-strong)] bg-white text-xs font-semibold text-[color:var(--crm-text-primary)] hover:bg-slate-50 transition cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Go back</span>
                </button>
                <button
                  onClick={() => router.push(primaryHref)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-crm-brand-700 hover:bg-crm-brand-800 text-white text-xs font-semibold transition cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  <span>Go to my dashboard</span>
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      <CompactStats target="main" />

      {/* 360° Job Traceability Modal Dialog */}
      <JobTraceabilityModal />
    </div>
  );
}
