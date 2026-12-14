'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Clock, Hourglass, Layers, Package, Scissors } from 'lucide-react';
import { KpiGrid, KpiTile, ListPanel, panelCls, SectionTitle } from '../../../components/dashboard/DashboardKit';
import { Problem } from '../../../components/shared/nestingList';
import { errText, ProgressBar } from '../../../components/shared/ui';
import { f, nestGet } from '../../../components/shared/nesting';
import { groupByProject } from '../../../components/shared/partStatus';

/** Nesting status board: of all designs uploaded by Design, how many Nesting has cut (overall and per project). */
export default function NestingDashboardPage() {
  const [parts, setParts] = useState<any[] | null>(null);
  const [sheets, setSheets] = useState<any[]>([]);
  const [problem, setProblem] = useState('');

  const load = useCallback(async () => {
    try {
      const [p, s]: any[] = await Promise.all([nestGet('parts/'), nestGet('sheets/')]);
      setParts(p?.items || []);
      setSheets(s?.items || []);
      setProblem('');
    } catch (e: any) {
      setParts([]);
      setProblem(errText(e, 'Could not load the nesting status'));
    }
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]);

  const d = useMemo(() => {
    const all = parts || [];
    const by = (...s: string[]) => all.filter((p) => s.includes(p.status)).length;
    const total = all.length;
    const done = by('cut');
    return {
      total, done, waiting: by('waiting'), cutting: by('cutting', 'partly_cut'), notStarted: by('ready', 'nesting', 'rejected'),
      percent: total ? Math.round((done / total) * 1000) / 10 : 0,
      projects: groupByProject(all),
      recent: all.filter((p) => p.status === 'cut' && f(p, 'cut_at'))
        .sort((a, b) => String(f(b, 'cut_at')).localeCompare(String(f(a, 'cut_at')))).slice(0, 8),
      sheetsInStore: sheets.reduce((n, s) => n + (s.quantity || 0), 0),
    };
  }, [parts, sheets]);

  const loading = parts === null;
  return (
    <div className="space-y-3">
      <Problem text={problem} />
      <KpiGrid cols={6}>
        <KpiTile label="Designs uploaded" value={loading ? '…' : d.total} sub="by Design, part-wise" icon={Layers} href="/nesting/cutting?view=all" />
        <KpiTile label="Completed" value={loading ? '…' : d.done} sub={`${d.percent}% of uploaded`} icon={CheckCircle2} tone="green" />
        <KpiTile label="Cutting now" value={loading ? '…' : d.cutting} sub="approved" icon={Scissors} tone="violet" />
        <KpiTile label="Waiting approval" value={loading ? '…' : d.waiting} sub="with senior / admin" icon={Hourglass} tone="amber" />
        <KpiTile label="Not started" value={loading ? '…' : d.notStarted} sub="to be nested" icon={Clock} tone="slate" />
        <KpiTile label="Sheets in store" value={loading ? '…' : d.sheetsInStore} sub="Nesting Sheet Store" icon={Package} href="/nesting/store" />
      </KpiGrid>

      <div className={`${panelCls} p-4 space-y-2`}>
        <SectionTitle title="Overall progress" subtitle={`${d.done} of ${d.total} uploaded designs cut`} />
        <div className="flex items-center gap-3">
          <div className="flex-1"><ProgressBar value={d.percent} tone={d.percent === 100 ? 'green' : 'brand'} /></div>
          <b className="text-lg">{d.percent}%</b>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className={`${panelCls} p-4 lg:col-span-2`}>
          <SectionTitle title="Status board — by project" subtitle="Designs cut out of the designs uploaded" />
          <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
            {!loading && !d.projects.length && <p className="text-xs text-slate-500 py-8 text-center">No design uploaded part-wise yet.</p>}
            {d.projects.map((g) => (
              <Link key={g.id} href={`/nesting/cutting?design=${encodeURIComponent(g.id)}`} className="block py-2.5 hover:bg-slate-50 rounded-lg px-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span><b>{g.project}</b> · {g.product} <span className="text-slate-500">· {g.customer}</span></span>
                  <span className="font-semibold">{g.done} / {g.total} · <b>{g.percent}%</b></span>
                </div>
                <ProgressBar value={g.percent} tone={g.percent === 100 ? 'green' : 'brand'} />
                <div className="text-[10.5px] text-slate-500 mt-0.5">
                  Cutting {g.cutting} · waiting approval {g.waiting} · not started {g.notStarted}{g.rejected ? ` · rejected ${g.rejected}` : ''}
                </div>
              </Link>
            ))}
          </div>
        </div>
        <ListPanel title="Recently completed" subtitle="Production can start these"
          rows={d.recent.map((p) => ({
            key: String(p.id), primary: `${f(p, 'part_no')} ${f(p, 'part_name')}`,
            secondary: `${f(p, 'project_number') || f(p, 'design_job_number')} · ${new Date(f(p, 'cut_at')).toLocaleString('en-IN')}`,
          }))}
          empty="Nothing completed yet" />
      </div>
    </div>
  );
}
