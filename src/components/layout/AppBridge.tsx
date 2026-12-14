'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useERP } from '../../context/ERPContext';
import { isRouteAllowed } from './AppShell';
import { PAGE_REGISTRY, isTrueSuperAdmin } from '@/lib/pageRegistry';
import { isAdminUser } from '@/lib/isAdmin';

/**
 * The UMA ERP mobile app has its own header, tabs and menu and shows these pages inside them.
 * This does nothing in a normal browser. Inside the app it:
 *  - marks <html data-app> (globals.css then hides the web sidebar / top bar and shows tables as cards),
 *  - tells the app which pages this person may open (same rules as the web menu),
 *  - lets the app open a page without reloading the site.
 */
const APP_AGENT = 'UMAERPShell';

const SELF_SERVICE = [
  ['/my/dashboard', 'HR Dashboard'],
  ['/my/attendance', 'My Attendance'],
  ['/my/leaves', 'My Leaves'],
  ['/my/missed-punch', 'Missed Punch'],
  ['/my/overtime', 'My Overtime'],
  ['/my/holidays', 'Holiday Calendar'],
  ['/my/payslips', 'Salary Slips'],
  ['/my/rules', 'Company Rules'],
];

function buildMenu(user: any) {
  const modules = PAGE_REGISTRY.map((m) => {
    const pages = m.pages.map((p) => ({ href: p.href, label: p.label }));
    if (m.id === 'nesting') pages.unshift({ href: '/nesting/dashboard', label: 'Dashboard' }, { href: '/nesting/cutting', label: 'Cutting Work' });
    if (m.id === 'settings' && isAdminUser(user)) pages.unshift({ href: '/settings/approval-setup', label: 'Approval Setup' });
    return { id: m.id, name: m.name, pages: pages.filter((p) => isRouteAllowed(p.href, user)) };
  }).filter((m) => m.pages.length > 0);

  if (!isTrueSuperAdmin(user) && !isAdminUser(user)) {
    modules.unshift({ id: 'self', name: 'My HR', pages: SELF_SERVICE.map(([href, label]) => ({ href, label })) });
  }
  return modules;
}

const send = (msg: object) => (window as any).ReactNativeWebView?.postMessage(JSON.stringify(msg));

/** Give every table cell its column name, so that on a phone each row can be drawn as a card. */
function tagTables() {
  document.querySelectorAll<HTMLTableElement>('main table').forEach((table) => {
    const headRows = table.tHead?.rows;
    const heads = headRows?.length === 1 ? Array.from(headRows[0].cells) : [];
    // grouped headings cannot be turned into one label per cell: such a table stays a table
    if (heads.length < 3 || heads.some((h) => h.colSpan > 1)) return;
    const labels = heads.map((h) => (h.textContent || '').replace(/\s+/g, ' ').trim());
    const title = labels.findIndex((l) => l && !/^(#|s\.?\s?no\.?|sr\.?\s?(no\.?)?|no\.?|select)$/i.test(l));
    if (!table.hasAttribute('data-cards')) table.setAttribute('data-cards', '');
    Array.from(table.tBodies).concat(table.tFoot ? [table.tFoot as HTMLTableSectionElement] : []).forEach((body) => {
      Array.from(body.rows).forEach((row) => {
        let column = 0;
        Array.from(row.cells).forEach((cell) => {
          const label = cell.colSpan > 1 ? '' : labels[column] || '';
          if (cell.getAttribute('data-label') !== label) cell.setAttribute('data-label', label);
          cell.toggleAttribute('data-card-title', column === title && cell.colSpan === 1);
          column += cell.colSpan;
        });
      });
    });
  });
}

export function AppBridge() {
  const router = useRouter();
  const pathname = usePathname();
  const { currentUser, isAuthenticated, dataPreload } = useERP();
  const inApp = typeof navigator !== 'undefined' && navigator.userAgent.includes(APP_AGENT);

  useEffect(() => {
    if (!inApp) return;
    document.documentElement.setAttribute('data-app', '');
    (window as any).__umaGo = (path: string) => router.push(path);

    let frame = 0;
    const run = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(tagTables);
    };
    run();
    const watcher = new MutationObserver(run);
    watcher.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
    };
  }, [inApp, router]);

  useEffect(() => {
    if (inApp) send({ type: 'route', path: pathname });
  }, [inApp, pathname]);

  const ready = isAuthenticated && dataPreload.ready;
  useEffect(() => {
    if (inApp && ready) send({ type: 'menu', modules: buildMenu(currentUser) });
  }, [inApp, ready, currentUser]);

  return null;
}
