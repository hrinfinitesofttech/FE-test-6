'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight, Home } from 'lucide-react';
import { PAGE_REGISTRY } from '@/lib/pageRegistry';

/** Humanise a URL segment: "work-orders" -> "Work Orders". */
function humanise(seg: string) {
  return decodeURIComponent(seg).replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Breadcrumb trail built from the page registry (module -> page) so the labels match the sidebar.
 * Unknown tails (record ids, "new", "edit") are shown humanised.
 */
export function Breadcrumbs() {
  const pathname = usePathname() || '/';

  const crumbs = useMemo(() => {
    if (pathname === '/') return [] as { label: string; href?: string }[];
    const parts = pathname.split('/').filter(Boolean);
    // longest registry page whose href is a prefix of the path
    if (parts[0] === 'modules') {
      const mod = PAGE_REGISTRY.find((m) => m.id === parts[1]);
      return [{ label: mod?.name || 'Module' }];
    }
    let bestPage: { label: string; href: string; module: string; moduleId: string } | null = null;
    for (const m of PAGE_REGISTRY) {
      for (const pg of m.pages) {
        if ((pathname === pg.href || pathname.startsWith(pg.href + '/')) && (!bestPage || pg.href.length > bestPage.href.length)) {
          bestPage = { label: pg.label, href: pg.href, module: m.name, moduleId: m.id };
        }
      }
    }
    const out: { label: string; href?: string }[] = [];
    if (bestPage) {
      out.push({ label: bestPage.module, href: `/modules/${bestPage.moduleId}` });
      out.push({ label: bestPage.label, href: bestPage.href });
      const rest = pathname.slice(bestPage.href.length).split('/').filter(Boolean);
      rest.forEach((r) => out.push({ label: humanise(r) }));
    } else {
      parts.forEach((p, i) => out.push({ label: humanise(p), href: i < parts.length - 1 ? '/' + parts.slice(0, i + 1).join('/') : undefined }));
    }
    return out;
  }, [pathname]);

  return (
    <nav aria-label="Breadcrumb" className="hidden md:flex items-center gap-1.5 min-w-0 text-[13px] text-[color:var(--muted)]">
      <Link href="/" className="text-slate-400 hover:text-crm-brand-700 transition-colors flex-shrink-0" aria-label="Dashboard">
        <Home className="w-4 h-4" />
      </Link>
      {crumbs.length === 0 ? (
        <>
          <ChevronRight className="w-3.5 h-3.5 text-slate-300 flex-shrink-0" />
          <span className="font-semibold text-[color:var(--ink)] truncate">Dashboard</span>
        </>
      ) : (
        crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <React.Fragment key={i}>
              <ChevronRight className="w-3.5 h-3.5 text-slate-300 flex-shrink-0" />
              {c.href && !last ? (
                <Link href={c.href} className="text-slate-500 hover:text-crm-brand-700 truncate transition-colors">{c.label}</Link>
              ) : (
                <span className={last ? 'font-semibold text-[color:var(--ink)] truncate' : 'text-slate-500 truncate'}>{c.label}</span>
              )}
            </React.Fragment>
          );
        })
      )}
    </nav>
  );
}
