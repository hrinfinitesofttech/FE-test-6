'use client';

import { JOB_WORK_SECTIONS } from '../nesting/jobwork/sections';
import { CUTTING_SECTIONS } from '../nesting/cutting/sections';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useERP } from '../../context/ERPContext';
import { canViewPageHref, getPageGrants, isTrueSuperAdmin, moduleHasAnyPage, normalizeModuleId } from '@/lib/pageRegistry';
import {
  Users,
  Briefcase,
  UserCheck,
  Award,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Building,
  Hash,
  History,
  Bell,
  FileText,
  UserPlus,
  PhoneCall,
  Calendar,
  Layers,
  MapPin,
  TrendingUp,
  FileCheck2,
  Lock,
  Sparkles,
  Zap,
  CheckSquare,
  Flag,
  Clock,
  Folder,
  DollarSign,
  AlertTriangle,
  RotateCcw,
  Activity as ActivityIcon,
  BarChart3,
  Cpu,
  Workflow,
  Palette,
  Compass,
  DraftingCompass,
  Box,
  Warehouse,
  Boxes,
  ShoppingBag,
  FolderKanban,
  Trash2,
  FileSpreadsheet,
  GitBranch,
  FolderOpen,
  FileCheck,
  ShoppingCart,
  Truck,
  ClipboardList,
  Package,
  PackageCheck,
  CornerUpLeft,
  Factory,
  Wrench,
  PlayCircle,
  PauseCircle,
  CheckCircle2,
  Landmark,
  Receipt,
  CreditCard,
  Coins,
  Scale,
  FileBarChart,
  Calculator,
  Wallet,
  Banknote,
  Database,
  UploadCloud,
  Bug,
  ShieldAlert,
  BookOpen,
  Send,
  X,
  Fingerprint,
  Timer,
  CalendarDays,
  ScrollText,
  FilePlus2,
  Percent,
  Gauge,
  HandCoins,
  Building2,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { PAGE_REGISTRY } from '@/lib/pageRegistry';

export function Sidebar() {
  const {
    currentUser,
    hasDepartmentAccess,
    sidebarCollapsed: railPreferred,
    setSidebarCollapsed,
    sidebarMobileOpen,
    setSidebarMobileOpen,
    leads,
    enquiries,
    customers,
    quotations,
    salesOrders,
    projectJobs,
    isProjectsLoading,
    designJobs,
    purchaseOrders,
    purchaseRequisitions,
    rfqs,
    supplierQuotations,
    itemMasters,
    goodsReceipts,
    workOrders,
    productionOrders,
    masterTasks = [],
    purchaseInvoices = [],
  } = useERP();

  const [isNarrow, setIsNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const sync = () => setIsNarrow(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  const sidebarCollapsed = railPreferred && !isNarrow;

  const roleStr = String(
    currentUser?.roleName ||
    currentUser?.role ||
    currentUser?.roleType ||
    currentUser?.role_type ||
    ''
  ).toLowerCase();

  const legacyIsSuperAdmin =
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

  // Page-level access (Users & Employees → Access tab). When configured, ONLY the ticked pages are shown.
  const strictPages = !!currentUser && !!getPageGrants(currentUser) && !isTrueSuperAdmin(currentUser);
  const isSuperAdmin = !strictPages && legacyIsSuperAdmin;
  const pageVisible = (href: string) => !strictPages || canViewPageHref(currentUser, href);

  const hasModule = (moduleKey: string) => {
    const cleanK = moduleKey.toLowerCase().trim();

    if (strictPages) return moduleHasAnyPage(currentUser, normalizeModuleId(cleanK));

    // 1. Check explicit restrictions first (overrides all grants)
    const restrictions = currentUser?.explicitRestrictions || currentUser?.explicit_restrictions;
    if (Array.isArray(restrictions)) {
      const isRestricted = restrictions.some((r: string) => {
        const cleanR = String(r).toLowerCase().trim();
        return cleanR === `${cleanK}:*` || cleanR === `${cleanK}:view` || cleanR === '*:*' || cleanR === '*:view';
      });
      if (isRestricted) return false;
    }

    // 2. Only Super Admin has unrestricted access to all modules
    if (isSuperAdmin) return true;

    // 3. Check computed effective permissions from backend if available
    const effMods = currentUser?.effectivePermissions?.allowed_modules || (currentUser as any)?.effective_permissions?.allowed_modules;
    if (Array.isArray(effMods) && effMods.length > 0) {
      return effMods.some((m: string) => {
        const cleanM = (m || '').toLowerCase().trim();
        return cleanM === cleanK || cleanM.includes(cleanK) || cleanK.includes(cleanM);
      });
    }

    // 4. Check assignedModules strictly (controls employee & Tier 2 admin module visibility)
    if (currentUser?.assignedModules && Array.isArray(currentUser.assignedModules)) {
      if (currentUser.assignedModules.length > 0) {
        return currentUser.assignedModules.some((m: string) => {
          const cleanM = (m || '').toLowerCase().trim();
          if (cleanK === 'accounting' && (cleanM === 'accounts' || cleanM === 'accounting' || cleanM === 'finance' || cleanM === 'accounts & finance')) return true;
          if (cleanK === 'design' && (cleanM === 'designer' || cleanM === 'design' || cleanM === 'bom')) return true;
          if (cleanK === 'projects' && (cleanM === 'project' || cleanM === 'projects' || cleanM === 'planning')) return true;
          if (cleanK === 'quality' && (cleanM === 'qc' || cleanM === 'quality')) return true;
          if (cleanK === 'store' && (cleanM === 'store' || cleanM === 'warehouse' || cleanM === 'inventory')) return true;
          if (cleanK === 'purchase' && (cleanM === 'purchase' || cleanM === 'rfq')) return true;
          return cleanM === cleanK || cleanM.includes(cleanK) || cleanK.includes(cleanM);
        });
      }
      // If assignedModules is empty array, user has no operational modules granted
      return false;
    }

    // 5. Department fallback only when assignedModules is undefined
    return hasDepartmentAccess ? hasDepartmentAccess(moduleKey) : false;
  };

  const pathname = usePathname();
  // When collapsed to icons every link gets a tooltip with its name
  useEffect(() => {
    const labels = new Map<string, string>();
    PAGE_REGISTRY.forEach((m) => m.pages.forEach((p) => labels.set(p.href, p.label)));
    document.querySelectorAll<HTMLAnchorElement>('aside.erp-sidebar a[href]').forEach((a) => {
      const href = a.getAttribute('href') || '';
      const label = sidebarCollapsed ? labels.get(href) || (href === '/' ? 'Dashboard' : '') : '';
      if (label) a.setAttribute('title', label);
      else if (!sidebarCollapsed && a.getAttribute('title') && labels.has(href)) a.removeAttribute('title');
    });
  });
  // collapsed rail: module buttons get a tooltip and the current module is highlighted
  useEffect(() => {
    const current = PAGE_REGISTRY.find((m) => m.pages.some((p) => pathname === p.href || pathname.startsWith(p.href + '/')));
    document.querySelectorAll<HTMLElement>('aside.erp-sidebar [data-module]').forEach((b) => {
      const label = (b.querySelector('div > span')?.textContent || '').trim();
      if (!label) return;
      if (sidebarCollapsed) b.setAttribute('title', label);
      else b.removeAttribute('title');
      b.toggleAttribute('data-current', sidebarCollapsed && !!current && current.name.split(' ')[0] === label.split(' ')[0]);
    });
  });
  const [crmOpen, setCrmOpen] = useState(false);
  const [projectOpen, setProjectOpen] = useState(false);
  const [designerOpen, setDesignerOpen] = useState(false);
  const [nestingOpen, setNestingOpen] = useState(false);
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [storeOpen, setStoreOpen] = useState(false);
  const [productionOpen, setProductionOpen] = useState(false);
  const [accountingOpen, setAccountingOpen] = useState(false);
  const [maintenanceOpen, setMaintenanceOpen] = useState(false);
  const [hrOpen, setHrOpen] = useState(false);
  const [integrationOpen, setIntegrationOpen] = useState(false);
  const [testingOpen, setTestingOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    if (!pathname) return;
    if (pathname === '/crm' || pathname.startsWith('/crm/')) setCrmOpen(true);
    if (pathname === '/projects' || pathname.startsWith('/projects/')) setProjectOpen(true);
    if (pathname === '/designer' || pathname.startsWith('/designer/')) setDesignerOpen(true);
    if (pathname === '/nesting' || pathname.startsWith('/nesting/')) setNestingOpen(true);
    if (pathname === '/purchase' || pathname.startsWith('/purchase/')) setPurchaseOpen(true);
    if (pathname === '/store' || pathname.startsWith('/store/')) setStoreOpen(true);
    if (pathname === '/production' || pathname.startsWith('/production/')) setProductionOpen(true);
    if (pathname === '/accounting' || pathname.startsWith('/accounting/')) setAccountingOpen(true);
    if (pathname === '/maintenance' || pathname.startsWith('/maintenance/')) setMaintenanceOpen(true);
    if (pathname === '/hr' || pathname.startsWith('/hr/')) setHrOpen(true);
    if (pathname === '/qc' || pathname.startsWith('/qc/') || pathname.startsWith('/quality')) setTestingOpen(true);
    if (pathname === '/integration' || pathname.startsWith('/integration/')) setIntegrationOpen(true);
    if (pathname === '/testing' || pathname.startsWith('/testing/')) setTestingOpen(true);
    if (
      pathname.startsWith('/settings') ||
      pathname.startsWith('/users') ||
      pathname.startsWith('/roles') ||
      pathname.startsWith('/departments') ||
      pathname.startsWith('/permissions') ||
      pathname.startsWith('/notifications')
    ) {
      setSettingsOpen(true);
    }
  }, [pathname]);

  useEffect(() => {
    const id = pathname?.startsWith('/modules/') ? pathname.split('/')[2] : '';
    if (!id) return;
    const open: Record<string, (v: boolean) => void> = { crm: setCrmOpen, projects: setProjectOpen, designer: setDesignerOpen, nesting: setNestingOpen, purchase: setPurchaseOpen, store: setStoreOpen, production: setProductionOpen, accounting: setAccountingOpen, maintenance: setMaintenanceOpen, hr: setHrOpen, integration: setIntegrationOpen, testing: setTestingOpen, settings: setSettingsOpen };
    open[id]?.(true);
  }, [pathname]);

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    if (pathname === href) return true;
    if (href === '/crm' || href === '/designer') return pathname === href;
    // Nesting dashboard / job pages: highlighted for /nesting and /nesting/<job>, but not for its two report pages
    if (href === '/nesting') return !['production-review', 'material-estimate', 'cutting', 'job-work'].some((x) => pathname.startsWith(`/nesting/${x}`)) && pathname.startsWith('/nesting');
    return pathname.startsWith(href + '/');
  };

  const navItemClass = (href: string) => {
    const active = isActive(href);
    return cn(
      'flex items-center gap-2.5 px-3 min-h-[36px] rounded-[10px] text-[13px] font-semibold transition-colors group relative',
      active
        ? 'bg-crm-brand-700 text-white shadow-xs font-semibold hover:bg-crm-brand-800 hover:text-white [&_svg]:!text-white [&_span]:!text-white'
        : 'text-[color:var(--crm-text-primary)] hover:text-[color:var(--crm-text-primary)] hover:bg-[color:var(--crm-surface-subtle)]'
    );
  };

  const subNavItemClass = (href: string) => {
    const active = isActive(href);
    return cn(
      'flex items-center gap-2 px-2.5 min-h-[32px] rounded-lg text-[12.5px] font-medium transition-colors group relative',
      active
        ? 'bg-crm-brand-700 text-white font-medium shadow-xs hover:bg-crm-brand-800 hover:text-white [&_svg]:!text-white [&_span:not(.font-mono)]:!text-white [&_span.font-mono]:!bg-white/20 [&_span.font-mono]:!text-white [&_span.font-mono]:!border-white/30'
        : 'text-[#4B5876] hover:text-[color:var(--crm-text-primary)] hover:bg-[color:var(--crm-surface-subtle)]'
    );
  };

  return (
    <aside
      className={cn(
        sidebarCollapsed && 'is-collapsed',
        'erp-sidebar glass flex flex-col h-full transition-transform lg:transition-[width] duration-200 select-none',
        'fixed inset-y-3 left-3 z-50 w-72 max-w-[85vw] lg:static lg:inset-auto lg:h-full lg:max-w-none lg:z-30 lg:flex-shrink-0',
        sidebarMobileOpen ? 'translate-x-0' : '-translate-x-[110%] lg:translate-x-0',
        sidebarCollapsed ? 'lg:w-[76px]' : 'lg:w-[264px]'
      )}
    >
      {/* Brand header */}
      <div className={cn('relative flex items-center border-b border-[color:var(--line)] flex-shrink-0', sidebarCollapsed ? 'h-14 px-2 justify-center' : 'h-16 pl-2 pr-9')}>
        {!sidebarCollapsed ? (
          <Link
            href="/"
            onClick={() => setSidebarMobileOpen(false)}
            className="flex items-center gap-2 min-w-0"
          >
            <span className="flex-shrink-0 rounded-lg px-1 py-0.5 dark:bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/login/uma-logo.png" alt="Uma Techno Fab" className="h-11 w-auto object-contain select-none mix-blend-multiply dark:mix-blend-normal" />
            </span>
            <span className="leading-tight min-w-0">
              <span className="block text-[13.5px] font-bold text-[color:var(--ink)] truncate">UMA Techno Fab</span>
              <span className="block text-[11.5px] text-[color:var(--muted)] truncate">Current Company</span>
            </span>
          </Link>
        ) : (
          <Link
            href="/"
            onClick={() => setSidebarMobileOpen(false)}
            title="UMA Techno Fab"
            className="mx-auto w-12 h-11 rounded-xl !bg-white border border-[color:var(--line)] p-0.5 flex items-center justify-center"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/login/uma-logo.png" alt="Uma Techno Fab" className="w-full h-full object-contain select-none" />
          </Link>
        )}

        {/* Mobile close (< 1024px) */}
        <button
          onClick={() => setSidebarMobileOpen(false)}
          className="absolute right-1 top-1 p-2 rounded-lg hover:bg-[color:var(--hover)] lg:hidden flex transition min-w-[40px] min-h-[40px] items-center justify-center cursor-pointer"
          aria-label="Close navigation drawer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Desktop collapse toggle (>= 1024px) */}
        {!sidebarCollapsed && (
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="absolute right-2 top-2 p-1.5 rounded-md hover:bg-[color:var(--hover)] hidden lg:flex transition cursor-pointer"
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}
      </div>
      {sidebarCollapsed && (
        <button
          onClick={() => setSidebarCollapsed(false)}
          className="hidden lg:flex mx-auto mt-2 p-1.5 rounded-md hover:bg-[color:var(--hover)] transition cursor-pointer"
          aria-label="Expand sidebar"
          title="Expand sidebar"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      )}

      {/* Navigation Links Scrollable */}
      <div
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('a')) {
            setSidebarMobileOpen(false);
          }
        }}
        className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5 scrollbar-none [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
      >
        {/* Executive Dashboard */}
        <Link
          href="/"
          className={cn(
            'flex items-center gap-2.5 px-3 min-h-[36px] rounded-[10px] text-[13px] font-semibold transition-colors group relative',
            isActive('/')
              ? 'bg-crm-brand-700 text-white shadow-xs hover:bg-crm-brand-800 hover:text-white [&_svg]:!text-white'
              : 'text-[color:var(--crm-text-primary)] hover:text-[color:var(--crm-text-primary)] hover:bg-[color:var(--crm-surface-subtle)]'
          )}
        >
          <LayoutDashboard className={cn('w-4 h-4 flex-shrink-0', isActive('/') ? 'text-white' : 'text-crm-brand-700')} />
          {!sidebarCollapsed && <span>Dashboard</span>}
        </Link>

        {/* HRMS — personal self-service (attendance, leave, salary) for every employee, shown right under Dashboard */}
        {!isSuperAdmin && (
          <div className="my-1.5 py-1 px-1 bg-[#E8EBF3] rounded-xl border border-[#D3D9E8] space-y-0.5">
            {!sidebarCollapsed && (
              <div className="px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-crm-brand-800 flex items-center justify-between">
                <span>HRMS</span>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-crm-brand-100 text-crm-brand-700">
                  {currentUser?.roleType === 'department_manager' ? 'Manager' : 'Staff'}
                </span>
              </div>
            )}
            {[
              { href: '/my/dashboard', label: 'HRMS Dashboard', Icon: LayoutDashboard },
              { href: '/my/attendance', label: 'My Attendance', Icon: Clock },
              { href: '/my/leaves', label: 'Leave Management', Icon: FileCheck2 },
              { href: '/my/missed-punch', label: 'Missed Punch', Icon: Fingerprint },
              { href: '/my/overtime', label: 'Overtime', Icon: Timer },
              { href: '/my/holidays', label: 'Holiday Calendar', Icon: CalendarDays },
              { href: '/my/payslips', label: 'Salary Slips', Icon: Banknote },
              { href: '/my/rules', label: 'Company Rules', Icon: FileText },
            ].map(({ href, label, Icon }) => (
              <Link key={href} href={href} className={subNavItemClass(href)}>
                <Icon className="w-3.5 h-3.5 flex-shrink-0 text-crm-brand-700" />
                {!sidebarCollapsed && <span>{label}</span>}
              </Link>
            ))}
          </div>
        )}

        {/* 1. CRM MODULE (MODULE 1 BUSINESS CORE) */}
        {hasModule('crm') && (
        <div className="py-0.5">
          {(
            <Link
              href="/modules/crm"
              data-module="crm"
              aria-current={pathname === '/modules/crm' ? 'page' : undefined}
              onClick={() => setCrmOpen(true)}
              className={cn(
                'w-full flex items-center justify-between px-2.5 min-h-[36px] rounded-[10px] text-[13px] font-semibold transition-colors group',
                crmOpen
                  ? 'text-[color:var(--crm-text-primary)] bg-[#EEF1F7]/60 hover:bg-[color:var(--crm-surface-subtle)]'
                  : 'text-[color:var(--crm-text-primary)] hover:text-[color:var(--crm-text-primary)] hover:bg-[color:var(--crm-surface-subtle)]'
              )}
            >
              <div className="flex items-center gap-2.5">
                <Users className="w-4 h-4 text-crm-brand-700 flex-shrink-0" />
                <span>CRM & Sales</span>
              </div>
              <span
                role="button"
                aria-label="Show or hide pages"
                data-chevron
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setCrmOpen(!crmOpen);
                }}
                className="p-1.5 -mr-1.5 rounded-md flex-shrink-0 hover:bg-[color:var(--crm-surface-subtle)]"
              >
                <ChevronDown
                className={cn(
                  'w-3.5 h-3.5 text-[color:var(--crm-text-tertiary)] transition-transform duration-200',
                  crmOpen ? 'rotate-0' : '-rotate-90'
                )}
              />
              </span>
            </Link>
          )}

          {crmOpen && !sidebarCollapsed && (
            <div className="ml-3.5 pl-2.5 my-1 border-l border-[color:var(--crm-border-default)] space-y-0.5">
              {pageVisible('/crm') && (
<Link href="/crm" className={subNavItemClass('/crm')}>
                <TrendingUp className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>CRM Dashboard</span>}
              </Link>
)}
              {pageVisible('/crm/leads') && (
<Link href="/crm/leads" className={subNavItemClass('/crm/leads')}>
                <Layers className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && (
                  <div className="flex items-center justify-between w-full">
                    <span>Leads</span>
                  </div>
                )}
              </Link>
)}
              {pageVisible('/crm/enquiries') && (
<Link href="/crm/enquiries" className={subNavItemClass('/crm/enquiries')}>
                <ClipboardList className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && (
                  <div className="flex items-center justify-between w-full">
                    <span>Lead &amp; Inquiry</span>
                  </div>
                )}
              </Link>
)}
              {pageVisible('/crm/customers') && (
<Link href="/crm/customers" className={subNavItemClass('/crm/customers')}>
                <Building className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && (
                  <div className="flex items-center justify-between w-full">
                    <span>Customers</span>
                  </div>
                )}
              </Link>
)}
              {pageVisible('/crm/follow-ups') && (
<Link href="/crm/follow-ups" className={subNavItemClass('/crm/follow-ups')}>
                <PhoneCall className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Follow-ups (Today)</span>}
              </Link>
)}
              {pageVisible('/crm/visits') && (
<Link href="/crm/visits" className={subNavItemClass('/crm/visits')}>
                <MapPin className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Site Visits</span>}
              </Link>
)}
              {pageVisible('/crm/exhibitions') && (
<Link href="/crm/exhibitions" className={subNavItemClass('/crm/exhibitions')}>
                <Calendar className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Exhibitions / Expo</span>}
              </Link>
)}
              {pageVisible('/crm/quotations') && (
<Link href="/crm/quotations" className={subNavItemClass('/crm/quotations')}>
                <FileCheck2 className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && (
                  <div className="flex items-center justify-between w-full">
                    <span>Quotations & Rev</span>
                  </div>
                )}
              </Link>
)}
              {pageVisible('/crm/customer-po') && (
<Link href="/crm/customer-po" className={subNavItemClass('/crm/customer-po')}>
                <FileCheck className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Customer POs</span>}
              </Link>
)}
            </div>
          )}
        </div>
        )}

        {/* 2. PROJECT MANAGEMENT & JOB MANAGEMENT (MODULE 2) */}
        {hasModule('projects') && (
        <div className="py-0.5">
          {(
            <Link
              href="/modules/projects"
              data-module="projects"
              aria-current={pathname === '/modules/projects' ? 'page' : undefined}
              onClick={() => setProjectOpen(true)}
              className={cn(
                'w-full flex items-center justify-between px-2.5 min-h-[36px] rounded-[10px] text-[13px] font-semibold transition-colors group',
                projectOpen
                  ? 'text-[color:var(--crm-text-primary)] bg-[#EEF1F7]/60 hover:bg-[color:var(--crm-surface-subtle)]'
                  : 'text-[color:var(--crm-text-primary)] hover:text-[color:var(--crm-text-primary)] hover:bg-[color:var(--crm-surface-subtle)]'
              )}
            >
              <div className="flex items-center gap-2.5">
                <FolderKanban className="w-4 h-4 text-crm-brand-700 flex-shrink-0" />
                <span>Project Management</span>
              </div>
              <span
                role="button"
                aria-label="Show or hide pages"
                data-chevron
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setProjectOpen(!projectOpen);
                }}
                className="p-1.5 -mr-1.5 rounded-md flex-shrink-0 hover:bg-[color:var(--crm-surface-subtle)]"
              >
                <ChevronDown
                className={cn(
                  'w-3.5 h-3.5 text-[color:var(--crm-text-tertiary)] transition-transform duration-200',
                  projectOpen ? 'rotate-0' : '-rotate-90'
                )}
              />
              </span>
            </Link>
          )}

          {projectOpen && !sidebarCollapsed && (
            <div className="ml-3.5 pl-2.5 my-1 border-l border-[color:var(--crm-border-default)] space-y-0.5">
              {pageVisible('/projects/dashboard') && (
<Link href="/projects/dashboard" className={subNavItemClass('/projects/dashboard')}>
                <LayoutDashboard className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Dashboard</span>}
              </Link>
)}
              {pageVisible('/projects/list') && (
<Link href="/projects/list" className={subNavItemClass('/projects/list')}>
                <FolderKanban className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && (
                  <div className="flex items-center justify-between w-full">
                    <span>Projects</span>
                  </div>
                )}
              </Link>
)}
              {pageVisible('/projects/planning') && (
<Link href="/projects/planning" className={subNavItemClass('/projects/planning')}>
                <Workflow className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Project Planning</span>}
              </Link>
)}
              {pageVisible('/projects/tasks') && (
<Link href="/projects/tasks" className={subNavItemClass('/projects/tasks')}>
                <CheckSquare className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && (
                  <div className="flex items-center justify-between w-full">
                    <span>Task Management</span>
                  </div>
                )}
              </Link>
)}
            </div>
          )}
        </div>
        )}

        {/* 3. DESIGNER / ENGINEERING MANAGEMENT (MODULE 3) */}
        {hasModule('design') && (
        <div className="py-0.5">
          {(
            <Link
              href="/modules/designer"
              data-module="designer"
              aria-current={pathname === '/modules/designer' ? 'page' : undefined}
              onClick={() => setDesignerOpen(true)}
              className={cn(
                'w-full flex items-center justify-between px-2.5 min-h-[36px] rounded-[10px] text-[13px] font-semibold transition-colors group',
                designerOpen
                  ? 'text-[color:var(--crm-text-primary)] bg-[#EEF1F7]/60 hover:bg-[color:var(--crm-surface-subtle)]'
                  : 'text-[color:var(--crm-text-primary)] hover:text-[color:var(--crm-text-primary)] hover:bg-[color:var(--crm-surface-subtle)]'
              )}
            >
              <div className="flex items-center gap-2.5">
                <DraftingCompass className="w-4 h-4 text-crm-brand-700 flex-shrink-0" />
                <span>Designer & Engineering</span>
              </div>
              <span
                role="button"
                aria-label="Show or hide pages"
                data-chevron
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDesignerOpen(!designerOpen);
                }}
                className="p-1.5 -mr-1.5 rounded-md flex-shrink-0 hover:bg-[color:var(--crm-surface-subtle)]"
              >
                <ChevronDown
                className={cn(
                  'w-3.5 h-3.5 text-[color:var(--crm-text-tertiary)] transition-transform duration-200',
                  designerOpen ? 'rotate-0' : '-rotate-90'
                )}
              />
              </span>
            </Link>
          )}

          {designerOpen && !sidebarCollapsed && (
            <div className="ml-3.5 pl-2.5 my-1 border-l border-[color:var(--crm-border-default)] space-y-0.5">
              {pageVisible('/designer') && (
<Link href="/designer" className={subNavItemClass('/designer')}>
                <LayoutDashboard className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Design Dashboard</span>}
              </Link>
)}
              {pageVisible('/designer/jobs') && (
<Link href="/designer/jobs" className={subNavItemClass('/designer/jobs')}>
                <Compass className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && (
                  <div className="flex items-center justify-between w-full">
                    <span>Design Jobs</span>
                  </div>
                )}
              </Link>
)}
              {pageVisible('/designer/bom') && (
<Link href="/designer/bom" className={subNavItemClass('/designer/bom')}>
                <FileSpreadsheet className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>BOM</span>}
              </Link>
)}
            </div>
          )}
        </div>
        )}

        {/* MODULE: NESTING & PLATE CUTTING */}
        {hasModule('nesting') && (
        <div className="py-0.5">
          {(
            <Link
              href="/modules/nesting"
              data-module="nesting"
              aria-current={pathname === '/modules/nesting' ? 'page' : undefined}
              onClick={() => setNestingOpen(true)}
              className={cn(
                'w-full flex items-center justify-between px-2.5 min-h-[36px] rounded-[10px] text-[13px] font-semibold transition-colors group',
                nestingOpen
                  ? 'text-[color:var(--crm-text-primary)] bg-[#EEF1F7]/60 hover:bg-[color:var(--crm-surface-subtle)]'
                  : 'text-[color:var(--crm-text-primary)] hover:text-[color:var(--crm-text-primary)] hover:bg-[color:var(--crm-surface-subtle)]'
              )}
            >
              <div className="flex items-center gap-2.5">
                <Layers className="w-4 h-4 text-crm-brand-700 flex-shrink-0" />
                <span>Nesting & Plate Cutting</span>
              </div>
              <span
                role="button"
                aria-label="Show or hide pages"
                data-chevron
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setNestingOpen(!nestingOpen);
                }}
                className="p-1.5 -mr-1.5 rounded-md flex-shrink-0 hover:bg-[color:var(--crm-surface-subtle)]"
              >
                <ChevronDown
                className={cn(
                  'w-3.5 h-3.5 text-[color:var(--crm-text-tertiary)] transition-transform duration-200',
                  nestingOpen ? 'rotate-0' : '-rotate-90'
                )}
              />
              </span>
            </Link>
          )}

          {nestingOpen && !sidebarCollapsed && (
            <div className="ml-3.5 pl-2.5 my-1 border-l border-[color:var(--crm-border-default)] space-y-0.5">
              {CUTTING_SECTIONS.filter((s) => pageVisible(`/nesting/cutting/${s.slug}`)).map((s) => (
                <Link key={s.slug} href={`/nesting/cutting/${s.slug}`} className={subNavItemClass(`/nesting/cutting/${s.slug}`)}>
                  <Layers className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                  <span>{s.label}</span>
                </Link>
              ))}
              {(pageVisible('/nesting') || pageVisible('/nesting/cutting-permission')) && (
                <p className="px-2 pt-2 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-[color:var(--crm-text-tertiary)]">Design File Cutting</p>
              )}
              {pageVisible('/nesting') && (
<Link href="/nesting" className={subNavItemClass('/nesting')}>
                <Layers className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Nesting Dashboard & Jobs</span>}
              </Link>
)}
              {pageVisible('/nesting/cutting-permission') && (
<Link href="/nesting/cutting-permission" className={subNavItemClass('/nesting/cutting-permission')}>
                <ShieldCheck className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Cutting Permission</span>}
              </Link>
)}
              {pageVisible('/nesting/production-review') && (
<Link href="/nesting/production-review" className={subNavItemClass('/nesting/production-review')}>
                <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Production Review</span>}
              </Link>
)}
              {pageVisible('/nesting/material-estimate') && (
<Link href="/nesting/material-estimate" className={subNavItemClass('/nesting/material-estimate')}>
                <Package className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Sheet & Material Estimate</span>}
              </Link>
)}
              {JOB_WORK_SECTIONS.some((s) => pageVisible(`/nesting/job-work/${s.slug}`)) && (
                <p className="px-2 pt-2 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-[color:var(--crm-text-tertiary)]">Job Work Management (outside vendors)</p>
              )}
              {JOB_WORK_SECTIONS.filter((s) => pageVisible(`/nesting/job-work/${s.slug}`)).map((s) => (
                <Link key={s.slug} href={`/nesting/job-work/${s.slug}`} className={subNavItemClass(`/nesting/job-work/${s.slug}`)}>
                  <Package className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                  <span>{s.label}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
        )}

        {/* 4. PURCHASE MANAGEMENT (MODULE 4) */}
        {hasModule('purchase') && (
        <div className="py-0.5">
          {(
            <Link
              href="/modules/purchase"
              data-module="purchase"
              aria-current={pathname === '/modules/purchase' ? 'page' : undefined}
              onClick={() => setPurchaseOpen(true)}
              className={cn(
                'w-full flex items-center justify-between px-2.5 min-h-[36px] rounded-[10px] text-[13px] font-semibold transition-colors group',
                purchaseOpen
                  ? 'text-[color:var(--crm-text-primary)] bg-[#EEF1F7]/60 hover:bg-[color:var(--crm-surface-subtle)]'
                  : 'text-[color:var(--crm-text-primary)] hover:text-[color:var(--crm-text-primary)] hover:bg-[color:var(--crm-surface-subtle)]'
              )}
            >
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-4 h-4 text-crm-brand-700 flex-shrink-0" />
                <span>Purchase Management</span>
              </div>
              <span
                role="button"
                aria-label="Show or hide pages"
                data-chevron
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setPurchaseOpen(!purchaseOpen);
                }}
                className="p-1.5 -mr-1.5 rounded-md flex-shrink-0 hover:bg-[color:var(--crm-surface-subtle)]"
              >
                <ChevronDown
                className={cn(
                  'w-3.5 h-3.5 text-[color:var(--crm-text-tertiary)] transition-transform duration-200',
                  purchaseOpen ? 'rotate-0' : '-rotate-90'
                )}
              />
              </span>
            </Link>
          )}

          {purchaseOpen && !sidebarCollapsed && (
            <div className="ml-3.5 pl-2.5 my-1 border-l border-[color:var(--crm-border-default)] space-y-0.5">
              {pageVisible('/purchase/dashboard') && (
<Link href="/purchase/dashboard" className={subNavItemClass('/purchase/dashboard')}>
                <LayoutDashboard className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Purchase Dashboard</span>}
              </Link>
)}
              {pageVisible('/purchase/requisition') && (
<Link href="/purchase/requisition" className={subNavItemClass('/purchase/requisition')}>
                <FileText className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && (
                  <div className="flex items-center justify-between w-full">
                    <span>Material Requisition</span>
                  </div>
                )}
              </Link>
)}
              {pageVisible('/purchase/requests') && (
<Link href="/purchase/requests" className={subNavItemClass('/purchase/requests')}>
                <Send className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && (
                  <div className="flex items-center justify-between w-full">
                    <span>Purchase Requests (REQUIRE)</span>
                  </div>
                )}
              </Link>
)}
              {pageVisible('/purchase/quotations') && (
<Link href="/purchase/quotations" className={subNavItemClass('/purchase/quotations')}>
                <FileCheck2 className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && (
                  <div className="flex items-center justify-between w-full">
                    <span>Supplier Quotations</span>
                  </div>
                )}
              </Link>
)}
              {pageVisible('/purchase/po') && (
<Link href="/purchase/po" className={subNavItemClass('/purchase/po')}>
                <ShoppingBag className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && (
                  <div className="flex items-center justify-between w-full">
                    <span>Purchase Orders & Approvals</span>
                  </div>
                )}
              </Link>
)}
              {pageVisible('/purchase/suppliers') && (
<Link href="/purchase/suppliers" className={subNavItemClass('/purchase/suppliers')}>
                <Building className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Supplier Master</span>}
              </Link>
)}
              {pageVisible('/purchase/returns') && (
<Link href="/purchase/returns" className={subNavItemClass('/purchase/returns')}>
                <CornerUpLeft className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Purchase Returns</span>}
              </Link>
)}
              {pageVisible('/purchase/payment-status') && (
<Link href="/purchase/payment-status" className={subNavItemClass('/purchase/payment-status')}>
                <Wallet className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Supplier Payment Status</span>}
              </Link>
)}

            </div>
          )}
        </div>
        )}

        {/* 5. STORE & WAREHOUSE MANAGEMENT (MODULE 5) */}
        {hasModule('store') && (
        <div className="py-0.5">
          {(
            <Link
              href="/modules/store"
              data-module="store"
              aria-current={pathname === '/modules/store' ? 'page' : undefined}
              onClick={() => setStoreOpen(true)}
              className={cn(
                'w-full flex items-center justify-between px-2.5 min-h-[36px] rounded-[10px] text-[13px] font-semibold transition-colors group',
                storeOpen
                  ? 'text-[color:var(--crm-text-primary)] bg-[#EEF1F7]/60 hover:bg-[color:var(--crm-surface-subtle)]'
                  : 'text-[color:var(--crm-text-primary)] hover:text-[color:var(--crm-text-primary)] hover:bg-[color:var(--crm-surface-subtle)]'
              )}
            >
              <div className="flex items-center gap-2.5">
                <Warehouse className="w-4 h-4 text-crm-brand-700 flex-shrink-0" />
                <span>Store & Warehouse</span>
              </div>
              <span
                role="button"
                aria-label="Show or hide pages"
                data-chevron
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setStoreOpen(!storeOpen);
                }}
                className="p-1.5 -mr-1.5 rounded-md flex-shrink-0 hover:bg-[color:var(--crm-surface-subtle)]"
              >
                <ChevronDown
                className={cn(
                  'w-3.5 h-3.5 text-[color:var(--crm-text-tertiary)] transition-transform duration-200',
                  storeOpen ? 'rotate-0' : '-rotate-90'
                )}
              />
              </span>
            </Link>
          )}

          {storeOpen && !sidebarCollapsed && (
            <div className="ml-3.5 pl-2.5 my-1 border-l border-[color:var(--crm-border-default)] space-y-0.5">
              {pageVisible('/store/dashboard') && (
<Link href="/store/dashboard" className={subNavItemClass('/store/dashboard')}>
                <LayoutDashboard className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Store Dashboard</span>}
              </Link>
)}
              {pageVisible('/store/items') && (
<Link href="/store/items" className={subNavItemClass('/store/items')}>
                <Package className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && (
                  <div className="flex items-center justify-between w-full">
                    <span>Item / Material Master</span>
                  </div>
                )}
              </Link>
)}
              {pageVisible('/store/categories') && (
<Link href="/store/categories" className={subNavItemClass('/store/categories')}>
                <Layers className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Item Categories</span>}
              </Link>
)}
              {pageVisible('/store/uom') && (
<Link href="/store/uom" className={subNavItemClass('/store/uom')}>
                <Scale className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Units of Measurement</span>}
              </Link>
)}
              {pageVisible('/store/grn') && (
<Link href="/store/grn" className={subNavItemClass('/store/grn')}>
                <PackageCheck className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && (
                  <div className="flex items-center justify-between w-full">
                    <span>Goods Receipt / GRN</span>
                  </div>
                )}
              </Link>
)}
              {pageVisible('/store/bom-verification') && (
<Link href="/store/bom-verification" className={subNavItemClass('/store/bom-verification')}>
                <FileSpreadsheet className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && (
                  <div className="flex items-center justify-between w-full">
                    <span>BOM Material Verify</span>
                    <span className="px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800 font-mono text-[9px] font-bold border border-emerald-300">
                      Stock Check
                    </span>
                  </div>
                )}
              </Link>
)}
              {pageVisible('/store/material-issue') && (
<Link href="/store/material-issue" className={subNavItemClass('/store/material-issue')}>
                <Truck className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Material Issue</span>}
              </Link>
)}
              {pageVisible('/store/material-return') && (
<Link href="/store/material-return" className={subNavItemClass('/store/material-return')}>
                <CornerUpLeft className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Material Return</span>}
              </Link>
)}
              {pageVisible('/store/partial-return') && (
<Link href="/store/partial-return" className={subNavItemClass('/store/partial-return')}>
                <CornerUpLeft className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Partial Return & Consumption</span>}
              </Link>
)}
              {pageVisible('/store/scrap') && (
<Link href="/store/scrap" className={subNavItemClass('/store/scrap')}>
                <Trash2 className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Scrap & Rejection</span>}
              </Link>
)}
              {pageVisible('/store/reorder') && (
<Link href="/store/reorder" className={subNavItemClass('/store/reorder')}>
                <Boxes className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Low Stock / Reorder</span>}
              </Link>
)}

            </div>
          )}
        </div>
        )}

        {/* MODULE 6: PRODUCTION / MANUFACTURING / MRP */}
        {hasModule('production') && (
        <div className="py-0.5">
          {(
            <Link
              href="/modules/production"
              data-module="production"
              aria-current={pathname === '/modules/production' ? 'page' : undefined}
              onClick={() => setProductionOpen(true)}
              className={cn(
                'w-full flex items-center justify-between px-2.5 min-h-[36px] rounded-[10px] text-[13px] font-semibold transition-colors group',
                productionOpen
                  ? 'text-[color:var(--crm-text-primary)] bg-[#EEF1F7]/60 hover:bg-[color:var(--crm-surface-subtle)]'
                  : 'text-[color:var(--crm-text-primary)] hover:text-[color:var(--crm-text-primary)] hover:bg-[color:var(--crm-surface-subtle)]'
              )}
            >
              <div className="flex items-center gap-2.5">
                <Factory className="w-4 h-4 text-crm-brand-700 flex-shrink-0" />
                <span>Production & Shop Floor</span>
              </div>
              <span
                role="button"
                aria-label="Show or hide pages"
                data-chevron
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setProductionOpen(!productionOpen);
                }}
                className="p-1.5 -mr-1.5 rounded-md flex-shrink-0 hover:bg-[color:var(--crm-surface-subtle)]"
              >
                <ChevronDown
                className={cn(
                  'w-3.5 h-3.5 text-[color:var(--crm-text-tertiary)] transition-transform duration-200',
                  productionOpen ? 'rotate-0' : '-rotate-90'
                )}
              />
              </span>
            </Link>
          )}

          {productionOpen && !sidebarCollapsed && (
            <div className="ml-3.5 pl-2.5 my-1 border-l border-[color:var(--crm-border-default)] space-y-0.5">
              {pageVisible('/production/dashboard') && (
<Link href="/production/dashboard" className={subNavItemClass('/production/dashboard')}>
                <LayoutDashboard className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Production Dashboard</span>}
              </Link>
)}
              {pageVisible('/production/planning') && (
<Link href="/production/planning" className={subNavItemClass('/production/planning')}>
                <Compass className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && (
                  <div className="flex items-center justify-between w-full">
                    <span>Production Planning</span>
                  </div>
                )}
              </Link>
)}
              {pageVisible('/production/worker-daily-routine') && (
<Link href="/production/worker-daily-routine" className={subNavItemClass('/production/worker-daily-routine')}>
                <ClipboardList className="w-3.5 h-3.5 flex-shrink-0 text-purple-600 group-hover:text-purple-800 transition-colors" />
                {!sidebarCollapsed && (
                  <div className="flex items-center justify-between w-full">
                    <span>Worker Daily Routine</span>
                    <span className="px-1.5 py-0.2 rounded-full bg-purple-100 text-purple-800 font-mono text-[9px] font-bold border border-purple-300">
                      Daily
                    </span>
                  </div>
                )}
              </Link>
)}
              {pageVisible('/production/mrp') && (
<Link href="/production/mrp" className={subNavItemClass('/production/mrp')}>
                <Cpu className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Material Planning & Issue (MRP)</span>}
              </Link>
)}
              {pageVisible('/production/cutting') && (
<Link href="/production/cutting" className={subNavItemClass('/production/cutting')}>
                <Layers className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Cutting Requests & Progress</span>}
              </Link>
)}
              {pageVisible('/production/completion') && (
<Link href="/production/completion" className={subNavItemClass('/production/completion')}>
                <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Completion & QC Clearance</span>}
              </Link>
)}
              {pageVisible('/production/packaging') && (
<Link href="/production/packaging" className={subNavItemClass('/production/packaging')}>
                <Package className="w-3.5 h-3.5 flex-shrink-0 text-crm-brand-600 group-hover:text-crm-brand-600 transition-colors" />
                {!sidebarCollapsed && <span>Dispatch & Packaging</span>}
              </Link>
)}
              {pageVisible('/production/dispatch') && (
<Link href="/production/dispatch" className={subNavItemClass('/production/dispatch')}>
                <Truck className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Delivery Challan</span>}
              </Link>
)}
              {pageVisible('/accounting/e-waybill') && (
<Link href="/accounting/e-waybill" className={subNavItemClass('/accounting/e-waybill')}>
                <Truck className="w-3.5 h-3.5 flex-shrink-0 text-sky-600 group-hover:text-sky-800 transition-colors" />
                {!sidebarCollapsed && <span>GST E-Way Bill (Logistics)</span>}
              </Link>
)}

            </div>
          )}
        </div>
        )}

        {/* MODULE 7: ACCOUNTING & FINANCE */}
        {hasModule('accounting') && (
        <div className="py-0.5">
          {(
            <Link
              href="/modules/accounting"
              data-module="accounting"
              aria-current={pathname === '/modules/accounting' ? 'page' : undefined}
              onClick={() => setAccountingOpen(true)}
              className={cn(
                'w-full flex items-center justify-between px-2.5 min-h-[36px] rounded-[10px] text-[13px] font-semibold transition-colors group',
                accountingOpen
                  ? 'text-[color:var(--crm-text-primary)] bg-[#EEF1F7]/60 hover:bg-[color:var(--crm-surface-subtle)]'
                  : 'text-[color:var(--crm-text-primary)] hover:text-[color:var(--crm-text-primary)] hover:bg-[color:var(--crm-surface-subtle)]'
              )}
            >
              <div className="flex items-center gap-2.5">
                <Landmark className="w-4 h-4 text-crm-brand-700 flex-shrink-0" />
                <span>Accounting & Finance</span>
              </div>
              <span
                role="button"
                aria-label="Show or hide pages"
                data-chevron
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setAccountingOpen(!accountingOpen);
                }}
                className="p-1.5 -mr-1.5 rounded-md flex-shrink-0 hover:bg-[color:var(--crm-surface-subtle)]"
              >
                <ChevronDown
                className={cn(
                  'w-3.5 h-3.5 text-[color:var(--crm-text-tertiary)] transition-transform duration-200',
                  accountingOpen ? 'rotate-0' : '-rotate-90'
                )}
              />
              </span>
            </Link>
          )}

          {accountingOpen && !sidebarCollapsed && (
            <div className="ml-3.5 pl-2.5 my-1 border-l border-[color:var(--crm-border-default)] space-y-0.5">
              {pageVisible('/accounting/dashboard') && (
<Link href="/accounting/dashboard" className={subNavItemClass('/accounting/dashboard')}>
                <LayoutDashboard className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Accounting Dashboard</span>}
              </Link>
)}
              {pageVisible('/accounting/chart-of-accounts') && (
<Link href="/accounting/chart-of-accounts" className={subNavItemClass('/accounting/chart-of-accounts')}>
                <GitBranch className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Chart of Accounts</span>}
              </Link>
)}
              {pageVisible('/accounting/account-groups') && (
<Link href="/accounting/account-groups" className={subNavItemClass('/accounting/account-groups')}>
                <Folder className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Account Groups</span>}
              </Link>
)}
              {pageVisible('/accounting/customers') && (
<Link href="/accounting/customers" className={subNavItemClass('/accounting/customers')}>
                <Users className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Customer Ledgers</span>}
              </Link>
)}
              {pageVisible('/accounting/suppliers') && (
<Link href="/accounting/suppliers" className={subNavItemClass('/accounting/suppliers')}>
                <Building className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Supplier Ledgers</span>}
              </Link>
)}
              {pageVisible('/accounting/sales-invoices') && (
<Link href="/accounting/sales-invoices" className={subNavItemClass('/accounting/sales-invoices')}>
                <Receipt className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Sales Invoices</span>}
              </Link>
)}
              {pageVisible('/accounting/e-waybill') && (
<Link href="/accounting/e-waybill" className={subNavItemClass('/accounting/e-waybill')}>
                <Truck className="w-3.5 h-3.5 flex-shrink-0 text-sky-600 group-hover:text-sky-800 transition-colors" />
                {!sidebarCollapsed && (
                  <div className="flex items-center justify-between w-full">
                    <span>GST E-Way Bill</span>
                    <span className="px-1.5 py-0.2 rounded-full bg-sky-100 text-sky-800 font-mono text-[9px] font-bold border border-sky-300">
                      Rule 138
                    </span>
                  </div>
                )}
              </Link>
)}
              {pageVisible('/accounting/purchase-invoices') && (
<Link href="/accounting/purchase-invoices" className={subNavItemClass('/accounting/purchase-invoices')}>
                <FileText className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Purchase Invoices</span>}
              </Link>
)}
              {pageVisible('/accounting/credit-notes') && (
<Link href="/accounting/credit-notes" className={subNavItemClass('/accounting/credit-notes')}>
                <CreditCard className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Credit Notes</span>}
              </Link>
)}
              {pageVisible('/accounting/debit-notes') && (
<Link href="/accounting/debit-notes" className={subNavItemClass('/accounting/debit-notes')}>
                <CreditCard className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Debit Notes</span>}
              </Link>
)}
              {pageVisible('/accounting/receipts') && (
<Link href="/accounting/receipts" className={subNavItemClass('/accounting/receipts')}>
                <Coins className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Customer Receipts</span>}
              </Link>
)}
              {pageVisible('/accounting/payments') && (
<Link href="/accounting/payments" className={subNavItemClass('/accounting/payments')}>
                <Banknote className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Supplier Payments</span>}
              </Link>
)}
              {pageVisible('/accounting/journal-entries') && (
<Link href="/accounting/journal-entries" className={subNavItemClass('/accounting/journal-entries')}>
                <FileSpreadsheet className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Journal Entries (JV)</span>}
              </Link>
)}
              {pageVisible('/accounting/contra-entries') && (
<Link href="/accounting/contra-entries" className={subNavItemClass('/accounting/contra-entries')}>
                <RotateCcw className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Contra Entries</span>}
              </Link>
)}
              {pageVisible('/accounting/expenses') && (
<Link href="/accounting/expenses" className={subNavItemClass('/accounting/expenses')}>
                <Wallet className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Expense Management</span>}
              </Link>
)}
              {pageVisible('/accounting/cash-bank') && (
<Link href="/accounting/cash-bank" className={subNavItemClass('/accounting/cash-bank')}>
                <Landmark className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Cash & Bank Accounts</span>}
              </Link>
)}
              {pageVisible('/accounting/bank-reconciliation') && (
<Link href="/accounting/bank-reconciliation" className={subNavItemClass('/accounting/bank-reconciliation')}>
                <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Bank Reconciliation</span>}
              </Link>
)}
              {pageVisible('/accounting/gst') && (
<Link href="/accounting/gst" className={subNavItemClass('/accounting/gst')}>
                <Scale className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>GST Management</span>}
              </Link>
)}
              {pageVisible('/accounting/tds') && (
<Link href="/accounting/tds" className={subNavItemClass('/accounting/tds')}>
                <Calculator className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>TDS Compliance</span>}
              </Link>
)}
              {pageVisible('/accounting/accounts-receivable') && (
<Link href="/accounting/accounts-receivable" className={subNavItemClass('/accounting/accounts-receivable')}>
                <TrendingUp className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Accounts Receivable (AR)</span>}
              </Link>
)}
              {pageVisible('/accounting/accounts-payable') && (
<Link href="/accounting/accounts-payable" className={subNavItemClass('/accounting/accounts-payable')}>
                <Clock className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Accounts Payable (AP)</span>}
              </Link>
)}
              {pageVisible('/accounting/outstanding') && (
<Link href="/accounting/outstanding" className={subNavItemClass('/accounting/outstanding')}>
                <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Outstanding & Reminders</span>}
              </Link>
)}
              {pageVisible('/accounting/job-costing') && (
<Link href="/accounting/job-costing" className={subNavItemClass('/accounting/job-costing')}>
                <DollarSign className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Job-wise Costing</span>}
              </Link>
)}
              {pageVisible('/accounting/project-costing') && (
<Link href="/accounting/project-costing" className={subNavItemClass('/accounting/project-costing')}>
                <Briefcase className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Project Financial Costing</span>}
              </Link>
)}
              {pageVisible('/accounting/inventory-valuation') && (
<Link href="/accounting/inventory-valuation" className={subNavItemClass('/accounting/inventory-valuation')}>
                <Box className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Inventory Financial Valuation</span>}
              </Link>
)}
              {pageVisible('/accounting/fixed-assets') && (
<Link href="/accounting/fixed-assets" className={subNavItemClass('/accounting/fixed-assets')}>
                <Building className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Fixed Assets Master</span>}
              </Link>
)}
              {pageVisible('/accounting/depreciation') && (
<Link href="/accounting/depreciation" className={subNavItemClass('/accounting/depreciation')}>
                <History className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Depreciation Schedule</span>}
              </Link>
)}

              {pageVisible('/accounting/books') && (
<Link href="/accounting/books" className={subNavItemClass('/accounting/books')}>
                <Landmark className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Books of Accounts (Hub)</span>}
              </Link>
)}
              {pageVisible('/accounting/ledgers') && (
<Link href="/accounting/ledgers" className={subNavItemClass('/accounting/ledgers')}>
                <BookOpen className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Ledger Master</span>}
              </Link>
)}
              {pageVisible('/accounting/vouchers') && (
<Link href="/accounting/vouchers" className={subNavItemClass('/accounting/vouchers')}>
                <FilePlus2 className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Voucher Entry</span>}
              </Link>
)}
              {pageVisible('/accounting/day-book') && (
<Link href="/accounting/day-book" className={subNavItemClass('/accounting/day-book')}>
                <ScrollText className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Day Book / Ledger</span>}
              </Link>
)}
              {pageVisible('/accounting/advances') && (
<Link href="/accounting/advances" className={subNavItemClass('/accounting/advances')}>
                <Calculator className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Advances & Adjustment</span>}
              </Link>
)}
              {pageVisible('/accounting/aging') && (
<Link href="/accounting/aging" className={subNavItemClass('/accounting/aging')}>
                <TrendingUp className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Outstanding Aging</span>}
              </Link>
)}
              {pageVisible('/accounting/manufacturing-costing') && (
<Link href="/accounting/manufacturing-costing" className={subNavItemClass('/accounting/manufacturing-costing')}>
                <Calculator className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Manufacturing Costing</span>}
              </Link>
)}
              {pageVisible('/accounting/partners') && (
<Link href="/accounting/partners" className={subNavItemClass('/accounting/partners')}>
                <Landmark className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Partner Management</span>}
              </Link>
)}
              {pageVisible('/accounting/finance') && (
<Link href="/accounting/finance" className={subNavItemClass('/accounting/finance')}>
                <Landmark className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Budget & Finance</span>}
              </Link>
)}
              {pageVisible('/accounting/compliance') && (
<Link href="/accounting/compliance" className={subNavItemClass('/accounting/compliance')}>
                <FileText className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Statutory Compliance</span>}
              </Link>
)}
              {pageVisible('/accounting/closing') && (
<Link href="/accounting/closing" className={subNavItemClass('/accounting/closing')}>
                <Lock className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Audit & Closing</span>}
              </Link>
)}
              {pageVisible('/accounting/cost-centres') && (
<Link href="/accounting/cost-centres" className={subNavItemClass('/accounting/cost-centres')}>
                <Calculator className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Cost Centres</span>}
              </Link>
)}
              {pageVisible('/accounting/payment-requests') && (
<Link href="/accounting/payment-requests" className={subNavItemClass('/accounting/payment-requests')}>
                <HandCoins className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Payment Requests</span>}
              </Link>
)}
              {pageVisible('/accounting/reports/trial-balance') && (
<Link href="/accounting/reports/trial-balance" className={subNavItemClass('/accounting/reports/trial-balance')}>
                <Scale className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Trial Balance</span>}
              </Link>
)}
              {pageVisible('/accounting/reports/profit-loss') && (
<Link href="/accounting/reports/profit-loss" className={subNavItemClass('/accounting/reports/profit-loss')}>
                <TrendingUp className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Profit & Loss A/c</span>}
              </Link>
)}
              {pageVisible('/accounting/reports/balance-sheet') && (
<Link href="/accounting/reports/balance-sheet" className={subNavItemClass('/accounting/reports/balance-sheet')}>
                <Building2 className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Balance Sheet</span>}
              </Link>
)}
              {pageVisible('/accounting/reports/ratio-analysis') && (
<Link href="/accounting/reports/ratio-analysis" className={subNavItemClass('/accounting/reports/ratio-analysis')}>
                <Gauge className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Ratio Analysis</span>}
              </Link>
)}
              {pageVisible('/accounting/depreciation-chart') && (
<Link href="/accounting/depreciation-chart" className={subNavItemClass('/accounting/depreciation-chart')}>
                <Percent className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Depreciation Chart</span>}
              </Link>
)}
              {pageVisible('/accounting/stock-summary') && (
<Link href="/accounting/stock-summary" className={subNavItemClass('/accounting/stock-summary')}>
                <Boxes className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Stock Summary</span>}
              </Link>
)}

              {pageVisible('/accounting/settings') && (
<Link href="/accounting/settings" className={subNavItemClass('/accounting/settings')}>
                <Settings className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Accounting Settings</span>}
              </Link>
)}
            </div>
          )}
        </div>
        )}

        {/* MODULE 8: MAINTENANCE & SERVICES */}
        {hasModule('maintenance') && (
        <div className="py-0.5">
          {(
            <Link
              href="/modules/maintenance"
              data-module="maintenance"
              aria-current={pathname === '/modules/maintenance' ? 'page' : undefined}
              onClick={() => setMaintenanceOpen(true)}
              className={cn(
                'w-full flex items-center justify-between px-2.5 min-h-[36px] rounded-[10px] text-[13px] font-semibold transition-colors group',
                maintenanceOpen
                  ? 'text-[color:var(--crm-text-primary)] bg-[#EEF1F7]/60 hover:bg-[color:var(--crm-surface-subtle)]'
                  : 'text-[color:var(--crm-text-primary)] hover:text-[color:var(--crm-text-primary)] hover:bg-[color:var(--crm-surface-subtle)]'
              )}
            >
              <div className="flex items-center gap-2.5">
                <Wrench className="w-4 h-4 text-crm-brand-700 flex-shrink-0" />
                <span>Maintenance & Services</span>
              </div>
              <span
                role="button"
                aria-label="Show or hide pages"
                data-chevron
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setMaintenanceOpen(!maintenanceOpen);
                }}
                className="p-1.5 -mr-1.5 rounded-md flex-shrink-0 hover:bg-[color:var(--crm-surface-subtle)]"
              >
                <ChevronDown
                className={cn(
                  'w-3.5 h-3.5 text-[color:var(--crm-text-tertiary)] transition-transform duration-200',
                  maintenanceOpen ? 'rotate-0' : '-rotate-90'
                )}
              />
              </span>
            </Link>
          )}

          {maintenanceOpen && !sidebarCollapsed && (
            <div className="ml-3.5 pl-2.5 my-1 border-l border-[color:var(--crm-border-default)] space-y-0.5">
              {pageVisible('/maintenance/dashboard') && (
<Link href="/maintenance/dashboard" className={subNavItemClass('/maintenance/dashboard')}>
                <LayoutDashboard className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Maintenance Dashboard</span>}
              </Link>
)}
              {pageVisible('/maintenance/assets') && (
<Link href="/maintenance/assets" className={subNavItemClass('/maintenance/assets')}>
                <Cpu className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Asset / Machine Master</span>}
              </Link>
)}
              {pageVisible('/maintenance/service-requests') && (
<Link href="/maintenance/service-requests" className={subNavItemClass('/maintenance/service-requests')}>
                <PhoneCall className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Service Requests</span>}
              </Link>
)}
              {pageVisible('/maintenance/amc') && (
<Link href="/maintenance/amc" className={subNavItemClass('/maintenance/amc')}>
                <PhoneCall className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>AMC & Customer Machines</span>}
              </Link>
)}
              {pageVisible('/maintenance/breakdowns') && (
<Link href="/maintenance/breakdowns" className={subNavItemClass('/maintenance/breakdowns')}>
                <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Breakdown Management</span>}
              </Link>
)}
            </div>
          )}
        </div>
        )}

        {/* MODULE 9: HR & PAYROLL */}
        {hasModule('hr') && (
        <div className="py-0.5">
          {(
            <Link
              href="/modules/hr"
              data-module="hr"
              aria-current={pathname === '/modules/hr' ? 'page' : undefined}
              onClick={() => setHrOpen(true)}
              className={cn(
                'w-full flex items-center justify-between px-2.5 min-h-[36px] rounded-[10px] text-[13px] font-semibold transition-colors group',
                hrOpen
                  ? 'text-[color:var(--crm-text-primary)] bg-[#EEF1F7]/60 hover:bg-[color:var(--crm-surface-subtle)]'
                  : 'text-[color:var(--crm-text-primary)] hover:text-[color:var(--crm-text-primary)] hover:bg-[color:var(--crm-surface-subtle)]'
              )}
            >
              <div className="flex items-center gap-2.5">
                <UserCheck className="w-4 h-4 text-crm-brand-700 flex-shrink-0" />
                <span>HR & Payroll</span>
              </div>
              <span
                role="button"
                aria-label="Show or hide pages"
                data-chevron
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setHrOpen(!hrOpen);
                }}
                className="p-1.5 -mr-1.5 rounded-md flex-shrink-0 hover:bg-[color:var(--crm-surface-subtle)]"
              >
                <ChevronDown
                className={cn(
                  'w-3.5 h-3.5 text-[color:var(--crm-text-tertiary)] transition-transform duration-200',
                  hrOpen ? 'rotate-0' : '-rotate-90'
                )}
              />
              </span>
            </Link>
          )}

          {hrOpen && !sidebarCollapsed && (
            <div className="ml-3.5 pl-2.5 my-1 border-l border-[color:var(--crm-border-default)] space-y-0.5">
              {/* HR */}
              {!sidebarCollapsed && <div className="px-3 pt-1 text-[9px] font-semibold text-slate-500 uppercase tracking-wider">HR</div>}
              {pageVisible('/hr/dashboard') && (
<Link href="/hr/dashboard" className={subNavItemClass('/hr/dashboard')}>
                <LayoutDashboard className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>1. HR Dashboard</span>}
              </Link>
)}
              {pageVisible('/hr/employees') && (
<Link href="/hr/employees" className={subNavItemClass('/hr/employees')}>
                <UserCheck className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>2. Employee Master</span>}
              </Link>
)}
              {pageVisible('/hr/departments') && (
<Link href="/hr/departments" className={subNavItemClass('/hr/departments')}>
                <Building className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>3. Departments</span>}
              </Link>
)}
              {pageVisible('/hr/designations') && (
<Link href="/hr/designations" className={subNavItemClass('/hr/designations')}>
                <Briefcase className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>4. Designations</span>}
              </Link>
)}
              {pageVisible('/hr/documents') && (
<Link href="/hr/documents" className={subNavItemClass('/hr/documents')}>
                <FileText className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>5. Employee Documents</span>}
              </Link>
)}
              {pageVisible('/hr/onboarding') && (
<Link href="/hr/onboarding" className={subNavItemClass('/hr/onboarding')}>
                <UserPlus className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>6. Employee Onboarding</span>}
              </Link>
)}
              {pageVisible('/hr/transfers') && (
<Link href="/hr/transfers" className={subNavItemClass('/hr/transfers')}>
                <Workflow className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>7. Employee Transfers</span>}
              </Link>
)}
              {pageVisible('/hr/promotions') && (
<Link href="/hr/promotions" className={subNavItemClass('/hr/promotions')}>
                <TrendingUp className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>8. Promotion & Increment</span>}
              </Link>
)}
              {pageVisible('/hr/exits') && (
<Link href="/hr/exits" className={subNavItemClass('/hr/exits')}>
                <History className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>9. Resignation / Exit</span>}
              </Link>
)}
              {pageVisible('/hr/settlement') && (
<Link href="/hr/settlement" className={subNavItemClass('/hr/settlement')}>
                <Calculator className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>10. Full & Final Settlement</span>}
              </Link>
)}

              {/* Attendance */}
              {!sidebarCollapsed && <div className="px-3 pt-2 text-[9px] font-semibold text-slate-500 uppercase tracking-wider">Attendance</div>}
              {pageVisible('/hr/attendance') && (
<Link href="/hr/attendance" className={subNavItemClass('/hr/attendance')}>
                <Clock className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>11. Attendance</span>}
              </Link>
)}
              {pageVisible('/hr/shifts') && (
<Link href="/hr/shifts" className={subNavItemClass('/hr/shifts')}>
                <Layers className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>12. Shift Management</span>}
              </Link>
)}
              {pageVisible('/hr/roster') && (
<Link href="/hr/roster" className={subNavItemClass('/hr/roster')}>
                <Calendar className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>13. Shift Roster</span>}
              </Link>
)}
              {pageVisible('/hr/holidays') && (
<Link href="/hr/holidays" className={subNavItemClass('/hr/holidays')}>
                <Sparkles className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>14. Holiday Calendar</span>}
              </Link>
)}
              {pageVisible('/hr/leaves') && (
<Link href="/hr/leaves" className={subNavItemClass('/hr/leaves')}>
                <FileCheck2 className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>15. Leave Management</span>}
              </Link>
)}
              {pageVisible('/hr/leave-approvals') && (
<Link href="/hr/leave-approvals" className={subNavItemClass('/hr/leave-approvals')}>
                <CheckSquare className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>16. Leave Approvals</span>}
              </Link>
)}
              {pageVisible('/hr/wfh') && (
<Link href="/hr/wfh" className={subNavItemClass('/hr/wfh')}>
                <Compass className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>17. WFH / Remote Work</span>}
              </Link>
)}
              {pageVisible('/hr/missed-punch') && (
<Link href="/hr/missed-punch" className={subNavItemClass('/hr/missed-punch')}>
                <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>18. Missed Punch</span>}
              </Link>
)}
              {pageVisible('/hr/regularization') && (
<Link href="/hr/regularization" className={subNavItemClass('/hr/regularization')}>
                <RotateCcw className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>19. Attendance Regularization</span>}
              </Link>
)}
              {pageVisible('/hr/overtime') && (
<Link href="/hr/overtime" className={subNavItemClass('/hr/overtime')}>
                <Zap className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>20. Overtime</span>}
              </Link>
)}
              {pageVisible('/hr/early-checkout') && (
<Link href="/hr/early-checkout" className={subNavItemClass('/hr/early-checkout')}>
                <History className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>21. Early Checkout</span>}
              </Link>
)}

              {/* Payroll */}
              {!sidebarCollapsed && <div className="px-3 pt-2 text-[9px] font-semibold text-slate-500 uppercase tracking-wider">Payroll</div>}
              {pageVisible('/hr/payroll-dashboard') && (
<Link href="/hr/payroll-dashboard" className={subNavItemClass('/hr/payroll-dashboard')}>
                <LayoutDashboard className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>22. Payroll Dashboard</span>}
              </Link>
)}
              {pageVisible('/hr/wage-sheet') && (
<Link href="/hr/wage-sheet" className={subNavItemClass('/hr/wage-sheet')}>
                <Banknote className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Wage Sheet (પગાર)</span>}
              </Link>
)}
              {pageVisible('/hr/salary-structures') && (
<Link href="/hr/salary-structures" className={subNavItemClass('/hr/salary-structures')}>
                <Layers className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>23. Salary Structure</span>}
              </Link>
)}
              {pageVisible('/hr/salary-components') && (
<Link href="/hr/salary-components" className={subNavItemClass('/hr/salary-components')}>
                <Calculator className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>24. Salary Components</span>}
              </Link>
)}
              {pageVisible('/hr/monthly-payroll') && (
<Link href="/hr/monthly-payroll" className={subNavItemClass('/hr/monthly-payroll')}>
                <Banknote className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>25. Monthly Payroll</span>}
              </Link>
)}
              {pageVisible('/hr/payroll-approvals') && (
<Link href="/hr/payroll-approvals" className={subNavItemClass('/hr/payroll-approvals')}>
                <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>26. Payroll Approval</span>}
              </Link>
)}
              {pageVisible('/hr/advances') && (
<Link href="/hr/advances" className={subNavItemClass('/hr/advances')}>
                <Wallet className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>27. Employee Advances / Loans</span>}
              </Link>
)}
              {pageVisible('/hr/reimbursements') && (
<Link href="/hr/reimbursements" className={subNavItemClass('/hr/reimbursements')}>
                <Receipt className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>28. Reimbursements / Expenses</span>}
              </Link>
)}
              {pageVisible('/hr/payslips') && (
<Link href="/hr/payslips" className={subNavItemClass('/hr/payslips')}>
                <FileText className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>29. Payslips</span>}
              </Link>
)}
              {pageVisible('/hr/salary-register') && (
<Link href="/hr/salary-register" className={subNavItemClass('/hr/salary-register')}>
                <FileText className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>30. Salary Register</span>}
              </Link>
)}
              {pageVisible('/hr/letters') && (
<Link href="/hr/letters" className={subNavItemClass('/hr/letters')}>
                <FileText className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>31. HR Letters</span>}
              </Link>
)}
              {pageVisible('/hr/policies') && (
<Link href="/hr/policies" className={subNavItemClass('/hr/policies')}>
                <FileText className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>32. Company Rules</span>}
              </Link>
)}


            </div>
          )}
        </div>
        )}

        {/* MODULE 10: INTEGRATION & MANAGEMENT 360° */}
        {hasModule('integration') && (
        <div className="py-0.5">
          {(
            <Link
              href="/modules/integration"
              data-module="integration"
              aria-current={pathname === '/modules/integration' ? 'page' : undefined}
              onClick={() => setIntegrationOpen(true)}
              className={cn(
                'w-full flex items-center justify-between px-2.5 min-h-[36px] rounded-[10px] text-[13px] font-semibold transition-colors group',
                integrationOpen
                  ? 'text-[color:var(--crm-text-primary)] bg-[#EEF1F7]/60 hover:bg-[color:var(--crm-surface-subtle)]'
                  : 'text-[color:var(--crm-text-primary)] hover:text-[color:var(--crm-text-primary)] hover:bg-[color:var(--crm-surface-subtle)]'
              )}
            >
              <div className="flex items-center gap-2.5">
                <Workflow className="w-4 h-4 text-crm-brand-700 flex-shrink-0" />
                <span>Integration & 360°</span>
              </div>
              <span
                role="button"
                aria-label="Show or hide pages"
                data-chevron
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIntegrationOpen(!integrationOpen);
                }}
                className="p-1.5 -mr-1.5 rounded-md flex-shrink-0 hover:bg-[color:var(--crm-surface-subtle)]"
              >
                <ChevronDown
                className={cn(
                  'w-3.5 h-3.5 text-[color:var(--crm-text-tertiary)] transition-transform duration-200',
                  integrationOpen ? 'rotate-0' : '-rotate-90'
                )}
              />
              </span>
            </Link>
          )}

          {integrationOpen && !sidebarCollapsed && (
            <div className="ml-3.5 pl-2.5 my-1 border-l border-[color:var(--crm-border-default)] space-y-0.5">
              {pageVisible('/integration/job-360') && (
<Link href="/integration/job-360" className={subNavItemClass('/integration/job-360')}>
                <Compass className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>1. Job 360° Overview</span>}
              </Link>
)}
              {pageVisible('/integration/management-dashboard') && (
<Link href="/integration/management-dashboard" className={subNavItemClass('/integration/management-dashboard')}>
                <BarChart3 className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>2. Executive Dashboard</span>}
              </Link>
)}
              {pageVisible('/integration/alert-center') && (
<Link href="/integration/alert-center" className={subNavItemClass('/integration/alert-center')}>
                <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>3. Action & Alert Center</span>}
              </Link>
)}
              {pageVisible('/integration/approval-center') && (
<Link href="/integration/approval-center" className={subNavItemClass('/integration/approval-center')}>
                <CheckSquare className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>4. Approval Center</span>}
              </Link>
)}
              {pageVisible('/integration/customer-360') && (
<Link href="/integration/customer-360" className={subNavItemClass('/integration/customer-360')}>
                <UserCheck className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>5. Customer 360°</span>}
              </Link>
)}
              {pageVisible('/integration/supplier-360') && (
<Link href="/integration/supplier-360" className={subNavItemClass('/integration/supplier-360')}>
                <Truck className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>6. Supplier 360°</span>}
              </Link>
)}
              {pageVisible('/integration/item-360') && (
<Link href="/integration/item-360" className={subNavItemClass('/integration/item-360')}>
                <Box className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>7. Item / Material 360°</span>}
              </Link>
)}
              {pageVisible('/integration/employee-360') && (
<Link href="/integration/employee-360" className={subNavItemClass('/integration/employee-360')}>
                <Users className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>8. Employee 360°</span>}
              </Link>
)}
              {pageVisible('/integration/activity-log') && (
<Link href="/integration/activity-log" className={subNavItemClass('/integration/activity-log')}>
                <ActivityIcon className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>9. Global Activity Trail</span>}
              </Link>
)}

            </div>
          )}
        </div>
        )}

        {/* MODULE 11: TESTING, SECURITY & PRODUCTION DEPLOYMENT */}
        {hasModule('testing') && (
        <div className="py-0.5">
          {(
            <Link
              href="/modules/testing"
              data-module="testing"
              aria-current={pathname === '/modules/testing' ? 'page' : undefined}
              onClick={() => setTestingOpen(true)}
              className={cn(
                'w-full flex items-center justify-between px-2.5 min-h-[36px] rounded-[10px] text-[13px] font-semibold transition-colors group',
                testingOpen
                  ? 'text-[color:var(--crm-text-primary)] bg-[#EEF1F7]/60 hover:bg-[color:var(--crm-surface-subtle)]'
                  : 'text-[color:var(--crm-text-primary)] hover:text-[color:var(--crm-text-primary)] hover:bg-[color:var(--crm-surface-subtle)]'
              )}
            >
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-crm-brand-700 flex-shrink-0" />
                <span>Testing & Security</span>
              </div>
              <span
                role="button"
                aria-label="Show or hide pages"
                data-chevron
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setTestingOpen(!testingOpen);
                }}
                className="p-1.5 -mr-1.5 rounded-md flex-shrink-0 hover:bg-[color:var(--crm-surface-subtle)]"
              >
                <ChevronDown
                className={cn(
                  'w-3.5 h-3.5 text-[color:var(--crm-text-tertiary)] transition-transform duration-200',
                  testingOpen ? 'rotate-0' : '-rotate-90'
                )}
              />
              </span>
            </Link>
          )}

          {testingOpen && !sidebarCollapsed && (
            <div className="ml-3.5 pl-2.5 my-1 border-l border-[color:var(--crm-border-default)] space-y-0.5">
              {pageVisible('/testing/uat-hub') && (
<Link href="/testing/uat-hub" className={subNavItemClass('/testing/uat-hub')}>
                <FileCheck className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>1. ERP UAT & Test Matrix</span>}
              </Link>
)}
              {pageVisible('/testing/role-matrix') && (
<Link href="/testing/role-matrix" className={subNavItemClass('/testing/role-matrix')}>
                <ShieldCheck className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>2. Role & Scope Tester</span>}
              </Link>
)}
              {pageVisible('/testing/bug-tracker') && (
<Link href="/testing/bug-tracker" className={subNavItemClass('/testing/bug-tracker')}>
                <Bug className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>3. Internal Bug Tracker</span>}
              </Link>
)}
              {pageVisible('/settings/backup-restore') && (
<Link href="/settings/backup-restore" className={subNavItemClass('/settings/backup-restore')}>
                <Database className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>4. Backup & Recovery</span>}
              </Link>
)}
              {pageVisible('/settings/data-import') && (
<Link href="/settings/data-import" className={subNavItemClass('/settings/data-import')}>
                <UploadCloud className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>5. Data Import Wizard</span>}
              </Link>
)}
              {pageVisible('/settings/security-hub') && (
<Link href="/settings/security-hub" className={subNavItemClass('/settings/security-hub')}>
                <ShieldAlert className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>6. Security & Audit Hub</span>}
              </Link>
)}
              {pageVisible('/settings/release-notes') && (
<Link href="/settings/release-notes" className={subNavItemClass('/settings/release-notes')}>
                <BookOpen className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>7. Go-Live & Release Notes</span>}
              </Link>
)}
            </div>
          )}
        </div>
        )}

        {/* 2. COMMON ERP FOUNDATION & USER/ROLE MANAGEMENT */}
        {(isSuperAdmin || hasModule('settings') || hasModule('foundation')) && (
        <div className="py-0.5">
          {(
            <Link
              href="/modules/settings"
              data-module="settings"
              aria-current={pathname === '/modules/settings' ? 'page' : undefined}
              onClick={() => setSettingsOpen(true)}
              className={cn(
                'w-full flex items-center justify-between px-2.5 min-h-[36px] rounded-[10px] text-[13px] font-semibold transition-colors group',
                settingsOpen
                  ? 'text-[color:var(--crm-text-primary)] bg-[#EEF1F7]/60 hover:bg-[color:var(--crm-surface-subtle)]'
                  : 'text-[color:var(--crm-text-primary)] hover:text-[color:var(--crm-text-primary)] hover:bg-[color:var(--crm-surface-subtle)]'
              )}
            >
              <div className="flex items-center gap-2.5">
                <Settings className="w-4 h-4 text-crm-brand-700 flex-shrink-0" />
                <span>Foundation & Admin</span>
              </div>
              <span
                role="button"
                aria-label="Show or hide pages"
                data-chevron
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setSettingsOpen(!settingsOpen);
                }}
                className="p-1.5 -mr-1.5 rounded-md flex-shrink-0 hover:bg-[color:var(--crm-surface-subtle)]"
              >
                <ChevronDown
                className={cn(
                  'w-3.5 h-3.5 text-[color:var(--crm-text-tertiary)] transition-transform duration-200',
                  settingsOpen ? 'rotate-0' : '-rotate-90'
                )}
              />
              </span>
            </Link>
          )}

          {settingsOpen && !sidebarCollapsed && (
            <div className="ml-3.5 pl-2.5 my-1 border-l border-[color:var(--crm-border-default)] space-y-0.5">
              {pageVisible('/users') && (
<Link href="/users" className={subNavItemClass('/users')}>
                <UserCheck className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Users & Employees</span>}
              </Link>
)}
              {pageVisible('/departments') && (
<Link href="/departments" className={subNavItemClass('/departments')}>
                <Building className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Departments (9 Core)</span>}
              </Link>
)}
              {pageVisible('/settings/company') && (
<Link href="/settings/company" className={subNavItemClass('/settings/company')}>
                <Settings className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Company Profile</span>}
              </Link>
)}
              {pageVisible('/settings/numbering') && (
<Link href="/settings/numbering" className={subNavItemClass('/settings/numbering')}>
                <Hash className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Numbering Series</span>}
              </Link>
)}
              {pageVisible('/settings/audit-logs') && (
<Link href="/settings/audit-logs" className={subNavItemClass('/settings/audit-logs')}>
                <History className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Audit Trail Logs</span>}
              </Link>
)}
              <Link href="/notifications" className={subNavItemClass('/notifications')}>
                <Bell className="w-3.5 h-3.5 flex-shrink-0 text-[color:var(--crm-text-tertiary)] group-hover:text-[color:var(--crm-text-primary)] transition-colors" />
                {!sidebarCollapsed && <span>Notifications</span>}
              </Link>
            </div>
          )}
        </div>
        )}
      </div>

      {/* Footer: Nirghos ERP logo */}
      <div className="px-2 py-1.5 border-t border-[color:var(--line)] flex-shrink-0">
        {!sidebarCollapsed ? (
          <div className="flex items-center justify-center gap-1.5">
            <span className="text-[9px] font-semibold uppercase tracking-wide whitespace-nowrap text-[color:var(--muted)]">Powered by</span>
            <div className="rounded dark:bg-white dark:px-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/login/nirghos-logo.png" alt="Nirghos ERP" className="w-[108px] h-auto select-none mix-blend-multiply dark:mix-blend-normal" />
            </div>
          </div>
        ) : (
          <div className="mx-auto w-11 h-10 rounded-lg overflow-hidden bg-white" title="Nirghos ERP">
            {/* only the leading N fits in the narrow sidebar */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/login/nirghos-logo.png" alt="Nirghos ERP" className="w-full h-full object-cover object-left select-none" />
          </div>
        )}
      </div>
    </aside>
  );
}
