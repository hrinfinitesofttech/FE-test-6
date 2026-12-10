'use client';

import React, { useEffect, useState } from 'react';
import { BarPanel, DonutPanel } from './DashboardKit';
import { nestGet, WORK_STATUS } from '../shared/nesting';

/** Graphs of the cutting works for the Nesting department. */
export default function NestingGraphs() {
  const [works, setWorks] = useState<any[]>([]);
  useEffect(() => { nestGet('works/').then((w: any) => setWorks(w?.items || [])).catch(() => {}); }, []);

  const byStatus = Object.entries(WORK_STATUS).map(([key, s]) => ({ name: s.label, value: works.filter((w) => w.status === key).length }));
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 5 + i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return {
      month: d.toLocaleDateString('en-IN', { month: 'short' }),
      works: works.filter((w) => String(w.createdAt || w.created_at || '').startsWith(key)).length,
    };
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
      <DonutPanel title="Cutting works by status" data={byStatus} centerLabel="works" />
      <BarPanel title="New cutting works" subtitle="Last 6 months" data={works.length ? months : []} xKey="month" series={[{ key: 'works', label: 'Works' }]} />
    </div>
  );
}
