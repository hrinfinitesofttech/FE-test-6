import { PAGE_REGISTRY, canViewPageHref, getPageGrants, isTrueSuperAdmin, type PageDef } from './pageRegistry';

/**
 * The Nesting & Plate Cutting module has 26 pages. They are shown as a few groups: one menu entry and one card per group,
 * with the pages of the group as tabs on top of each page. The pages, their addresses and their permissions are unchanged.
 */
export const NESTING_GROUPS: { id: string; label: string; keys: string[]; ownTabs?: boolean }[] = [
  { id: 'overview', label: 'Cutting Dashboard & Reports', keys: ['nesting.cutting-dashboard', 'nesting.cutting-reports'] },
  { id: 'requests', label: 'Cutting Requests', keys: ['nesting.cutting-internal', 'nesting.cutting-external', 'nesting.cutting-approvals', 'nesting.cutting-permission'] },
  { id: 'work', label: 'Cutting Work', keys: ['nesting.cutting-orders', 'nesting.cutting-planning', 'nesting.cutting-daily', 'nesting.jobs', 'nesting.production-review'] },
  { id: 'material', label: 'Material & Store', keys: ['nesting.cutting-store', 'nesting.cutting-material', 'nesting.cutting-scrap', 'nesting.material-estimate'] },
  { id: 'dispatch', label: 'Handover & Delivery', keys: ['nesting.cutting-handover', 'nesting.cutting-delivery'] },
  // The Job Work pages already show their own tab strip with all nine pages
  { id: 'jobwork', label: 'Job Work (outside vendors)', ownTabs: true, keys: ['nesting.job-work-requests', 'nesting.job-work-orders', 'nesting.job-work-outward', 'nesting.job-work-inward', 'nesting.job-work-challans', 'nesting.job-work-vendors', 'nesting.job-work-tracking', 'nesting.job-work-billing', 'nesting.job-work-reports'] },
];

const nestingPages = (): PageDef[] => PAGE_REGISTRY.find((m) => m.id === 'nesting')?.pages || [];

/** Pages of a group that this user may open, in menu order. */
export function visibleGroupPages(user: any, keys: string[]): PageDef[] {
  const strict = !!getPageGrants(user) && !isTrueSuperAdmin(user);
  const pages = nestingPages();
  return keys
    .map((k) => pages.find((p) => p.key === k))
    .filter((p): p is PageDef => !!p && (!strict || canViewPageHref(user, p.href)));
}

/** The group a page address belongs to (the first page whose address is the longest match). */
export function groupOfPath(pathname: string) {
  const pages = nestingPages();
  let best: { group: (typeof NESTING_GROUPS)[number]; len: number } | null = null;
  for (const g of NESTING_GROUPS) {
    for (const k of g.keys) {
      const p = pages.find((x) => x.key === k);
      if (!p) continue;
      const hit = pathname === p.href || (p.href !== '/nesting' && pathname.startsWith(p.href + '/'));
      if (hit && (!best || p.href.length > best.len)) best = { group: g, len: p.href.length };
    }
  }
  // /nesting/<job id> is the job page of the Nesting Jobs tab
  if (!best && pathname.startsWith('/nesting/') && !/^\/nesting\/(cutting|job-work|cutting-permission|production-review|material-estimate)/.test(pathname)) {
    return NESTING_GROUPS.find((g) => g.id === 'work') || null;
  }
  return best?.group || null;
}
