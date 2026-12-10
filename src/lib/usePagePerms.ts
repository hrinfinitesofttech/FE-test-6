'use client';

import { usePathname } from 'next/navigation';
import { useERP } from '@/context/ERPContext';
import { findPageByPath, getModule, getPageGrants, isTrueSuperAdmin, ActionId } from './pageRegistry';

/**
 * What the signed-in user may do on the page that is open, from Users & Employees → Access.
 * Admins, users without page-level access and pages outside the registry are not limited here.
 */
export function usePagePerms(): Record<ActionId, boolean> {
  const pathname = usePathname() || '';
  const { currentUser } = useERP();
  const page = findPageByPath(pathname);
  const grants = getPageGrants(currentUser);
  const limited = !!page && !!grants && !isTrueSuperAdmin(currentUser);
  // a dashboard only has View of its own: its buttons follow what the user may do anywhere in the module
  const keys = page?.readOnly ? getModule(page.moduleId)?.pages.map((p) => p.key) || [] : page ? [page.key] : [];
  const has = (a: ActionId) => !limited || keys.some((k) => !!grants![k]?.includes(a));
  return {
    view: has('view'), create: has('create'), edit: has('edit'), delete: has('delete'),
    approve: has('approve'), export: has('export'), print: has('print'),
  };
}
