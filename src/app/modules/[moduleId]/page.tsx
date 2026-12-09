'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowRight, Search } from 'lucide-react';
import { useERP } from '@/context/ERPContext';
import { PAGE_REGISTRY, canViewPageHref, getPageGrants, isTrueSuperAdmin } from '@/lib/pageRegistry';
import { pageIcon, moduleIcon } from '@/lib/moduleIcons';
import { NESTING_GROUPS } from '@/lib/nestingGroups';

/** Landing page of a module: one card per page the signed-in user may open. Built from the page registry. */
export default function ModuleLandingPage() {
  const params = useParams<{ moduleId: string }>();
  const { currentUser } = useERP();
  const [q, setQ] = useState('');
  const mod = PAGE_REGISTRY.find((m) => m.id === params?.moduleId);

  const pages = useMemo(() => {
    if (!mod) return [];
    const strict = !!getPageGrants(currentUser) && !isTrueSuperAdmin(currentUser);
    const needle = q.trim().toLowerCase();
    const visible = mod.pages.filter((p) => !strict || canViewPageHref(currentUser, p.href));
    // Nesting & Plate Cutting has 26 pages: one card per group, the pages of a group are tabs inside it
    const cards = mod.id === 'nesting'
      ? NESTING_GROUPS.map((g) => {
          const first = g.keys.map((k) => visible.find((p) => p.key === k)).find(Boolean);
          return first ? { ...first, key: `group.${g.id}`, label: g.label } : null;
        }).filter((p): p is (typeof visible)[number] => !!p)
      : visible;
    return cards.filter((p) => !needle || p.label.toLowerCase().includes(needle));
  }, [mod, currentUser, q]);

  if (!mod) {
    return (
      <div className="py-16 text-center">
        <p className="text-sm font-semibold text-[color:var(--ink)]">This module does not exist.</p>
        <Link href="/" className="text-[13px] text-[color:var(--acc)] hover:underline">Go to dashboard</Link>
      </div>
    );
  }

  const ModIcon = moduleIcon(mod.id);

  return (
    <div className="space-y-3">
      <div className="erp-panel px-3 py-2.5 flex flex-wrap items-center gap-3">
        <span className="w-10 h-10 rounded-xl bg-[color:var(--acc)] text-white flex items-center justify-center flex-shrink-0">
          <ModIcon className="w-5 h-5" />
        </span>
        <div className="mr-auto min-w-0">
          <h2 className="font-bold text-[color:var(--ink)] truncate">{mod.name}</h2>
          <p className="text-xs text-[color:var(--muted)]">{pages.length} pages</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[color:var(--muted)] pointer-events-none" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search pages…"
            aria-label="Search pages"
            className="w-full h-9 pl-9 pr-3 rounded-[10px] border border-[color:var(--line)] bg-[color:var(--panel)] text-[color:var(--ink)]"
          />
        </div>
      </div>

      {pages.length === 0 ? (
        <p className="py-12 text-center text-sm text-[color:var(--muted)]">No pages found.</p>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {pages.map((p) => {
            const Icon = pageIcon(p.href, p.label);
            return (
              <li key={p.key}>
                <Link href={p.href} prefetch={false} className="module-card group">
                  <span className="module-card-icon">
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium" title={p.label}>{p.label}</span>
                  <ArrowRight className="w-4 h-4 flex-shrink-0 text-[color:var(--muted)] group-hover:text-[color:var(--acc)] group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
