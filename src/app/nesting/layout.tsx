'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useERP } from '@/context/ERPContext';
import { groupOfPath, visibleGroupPages } from '@/lib/nestingGroups';

/** Tabs of the group the open page belongs to, so the 26 pages of Nesting & Plate Cutting need only a few menu entries. */
export default function NestingLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '';
  const { currentUser } = useERP();
  const group = groupOfPath(pathname);
  const pages = group ? visibleGroupPages(currentUser, group.keys) : [];

  return (
    <>
      {group && !group.ownTabs && pages.length > 1 && (
        <nav aria-label={group.label} className="mb-3 flex gap-1 overflow-x-auto border-b border-[color:var(--line)]">
          {pages.map((p) => {
            const active = pathname === p.href || (p.href !== '/nesting' && pathname.startsWith(p.href + '/')) || (p.href === '/nesting' && group.id === 'work' && !pages.some((x) => x.href !== '/nesting' && pathname.startsWith(x.href)));
            return (
              <Link
                key={p.key}
                href={p.href}
                aria-current={active ? 'page' : undefined}
                className={`whitespace-nowrap px-3 py-2 text-[13px] font-semibold border-b-2 -mb-px transition-colors ${
                  active
                    ? 'border-crm-brand-700 text-crm-brand-700'
                    : 'border-transparent text-[color:var(--muted)] hover:text-[color:var(--ink)]'
                }`}
              >
                {p.label.replace(' (Accept / Rework)', '')}
              </Link>
            );
          })}
        </nav>
      )}
      {children}
    </>
  );
}
