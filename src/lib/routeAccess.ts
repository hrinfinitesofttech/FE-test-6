import { PAGE_REGISTRY, canViewPageHref, getPageGrants, isTrueSuperAdmin, isUniversalPath, moduleHasAnyPage } from './pageRegistry';
import { isAdminUser } from './isAdmin';

function isApproverUser(currentUser: any): boolean {
  if (!currentUser) return false;
  if (isAdminUser(currentUser) || isTrueSuperAdmin(currentUser)) return true;
  const rt = String(currentUser?.roleType || currentUser?.role_type || '').toLowerCase();
  return (
    rt === 'department_manager' ||
    Boolean(
      currentUser?.canApproveLeaves ||
      currentUser?.can_approve_leaves ||
      currentUser?.canManageAttendance ||
      currentUser?.can_manage_attendance
    )
  );
}

export function isRouteAllowed(pathname: string, currentUser: any): boolean {
  if (pathname?.startsWith('/modules/')) {
    const modId = pathname.split('/')[2];
    if (modId === 'settings' && isAdminUser(currentUser)) return true;
    const mod = PAGE_REGISTRY.find((m) => m.id === modId);
    return !mod || mod.pages.some((p) => isRouteAllowed(p.href, currentUser));
  }

  if (!pathname || pathname === '/login' || pathname === '/forgot-password') {
    return true;
  }

  // Anyone who can decide approvals in the bell can open the server-scoped Approval Center.
  if (pathname === '/integration/approval-center' || pathname.startsWith('/integration/approval-center/')) {
    if (isApproverUser(currentUser)) return true;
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

const NOTIF_DEPT_TO_MODULE: Record<string, { moduleId: string; path: string }> = {
  crm: { moduleId: 'crm', path: '/crm' },
  sales: { moduleId: 'crm', path: '/crm' },
  project: { moduleId: 'projects', path: '/projects/list' },
  projects: { moduleId: 'projects', path: '/projects/list' },
  planning: { moduleId: 'projects', path: '/projects/planning' },
  design: { moduleId: 'designer', path: '/designer' },
  designer: { moduleId: 'designer', path: '/designer' },
  engineering: { moduleId: 'designer', path: '/designer' },
  cad: { moduleId: 'designer', path: '/designer' },
  bom: { moduleId: 'designer', path: '/designer/bom' },
  nesting: { moduleId: 'nesting', path: '/nesting' },
  purchase: { moduleId: 'purchase', path: '/purchase/dashboard' },
  rfq: { moduleId: 'purchase', path: '/purchase/requests' },
  procurement: { moduleId: 'purchase', path: '/purchase/dashboard' },
  store: { moduleId: 'store', path: '/store/dashboard' },
  inventory: { moduleId: 'store', path: '/store/dashboard' },
  warehouse: { moduleId: 'store', path: '/store/dashboard' },
  production: { moduleId: 'production', path: '/production/dashboard' },
  shopfloor: { moduleId: 'production', path: '/production/dashboard' },
  dispatch: { moduleId: 'production', path: '/production/dispatch' },
  quality: { moduleId: 'production', path: '/production/completion' },
  qc: { moduleId: 'production', path: '/production/completion' },
  maintenance: { moduleId: 'maintenance', path: '/maintenance/dashboard' },
  service: { moduleId: 'maintenance', path: '/maintenance/dashboard' },
  accounts: { moduleId: 'accounting', path: '/accounting/dashboard' },
  accounting: { moduleId: 'accounting', path: '/accounting/dashboard' },
  finance: { moduleId: 'accounting', path: '/accounting/dashboard' },
  hr: { moduleId: 'hr', path: '/hr/dashboard' },
  payroll: { moduleId: 'hr', path: '/hr/dashboard' },
  integration: { moduleId: 'integration', path: '/integration/management-dashboard' },
  testing: { moduleId: 'testing', path: '/testing/uat-hub' },
};

const ADMIN_ONLY_NOTIF_DEPTS = new Set(['management', 'admin', 'foundation', 'settings']);

function stripUrlQuery(linkUrl?: string): string {
  return String(linkUrl || '').trim().split('?')[0].split('#')[0];
}

export function canOpenNotificationLink(linkUrl: string | undefined, currentUser: any): boolean {
  const path = stripUrlQuery(linkUrl);
  if (!path || !path.startsWith('/')) return false;
  return isRouteAllowed(path, currentUser);
}

export function canSeeNotificationDepartment(dept: string | undefined, currentUser: any): boolean {
  if (isAdminUser(currentUser) || isTrueSuperAdmin(currentUser)) return true;
  const clean = String(dept || '').toLowerCase().trim();
  if (!clean || clean === 'all') return true;
  if (ADMIN_ONLY_NOTIF_DEPTS.has(clean)) return false;
  const target = NOTIF_DEPT_TO_MODULE[clean];
  if (!target) return false;
  if (getPageGrants(currentUser)) return moduleHasAnyPage(currentUser, target.moduleId);
  return isRouteAllowed(target.path, currentUser);
}

export function canSeeNotification(notif: { department?: string; linkUrl?: string }, currentUser: any): boolean {
  if (isAdminUser(currentUser) || isTrueSuperAdmin(currentUser)) return true;
  const dept = String(notif?.department || '').toLowerCase().trim();
  if (!canSeeNotificationDepartment(dept, currentUser)) return false;
  // For company-wide notices, hide ones whose target link points to a restricted route.
  if ((!dept || dept === 'all') && notif?.linkUrl) {
    return canOpenNotificationLink(notif.linkUrl, currentUser);
  }
  return true;
}
