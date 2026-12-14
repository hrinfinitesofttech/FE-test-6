'use client';

import React, { useCallback, useEffect, useState } from 'react';

import { ListFrame, type ListColumn } from '../../../components/list/ListFrame';
import { ListTools, Problem } from '../../../components/shared/nestingList';
import { errText, ProgressBar } from '../../../components/shared/ui';
import { f, nestGet, WORK_STATUS, when } from '../../../components/shared/nesting';
import { PART_STATUS, PartStatus } from '../../../components/shared/partStatus';

type Row = {
  key: string; project: string; product: string; partNo: string; partName: string; material: string;
  quantity: number; cut: number; status: PartStatus; label: { label: string; cls: string }; works: string; cutAt: string;
};

const VIEWS: [string, string][] = [['cut', 'Cut — ready for production'], ['partly_cut', 'Partly cut'], ['waiting', 'Not cut yet'], ['all', 'All parts']];
const inView = (r: Row, v: string) => (v === 'all' ? true : v === 'waiting' ? !['cut', 'partly_cut'].includes(r.status) : r.status === v);

/** Production's view of Nesting: part by part, what is cut and can go to the shop floor. */
export default function ProductionCuttingPage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [problem, setProblem] = useState('');
  const [view, setView] = useState('cut');
  const [project, setProject] = useState('');

  const load = useCallback(async () => {
    try {
      const [p, w]: any[] = await Promise.all([nestGet('parts/'), nestGet('works/')]);
      const parts: Row[] = (p?.items || []).map((x: any) => ({
        key: `p${x.id}`, project: f(x, 'project_number') || f(x, 'design_job_number') || '', product: f(x, 'product_name') || '',
        partNo: f(x, 'part_no'), partName: f(x, 'part_name'),
        material: [x.material, f(x, 'thickness_mm') != null ? `${f(x, 'thickness_mm')} mm` : ''].filter(Boolean).join(', '),
        quantity: x.quantity, cut: Number(f(x, 'cut_qty') || 0), status: x.status, label: PART_STATUS[x.status as PartStatus] || PART_STATUS.ready,
        works: (x.works || []).map((k: any) => k.number).join(', '), cutAt: f(x, 'cut_at') ? when(f(x, 'cut_at')) : '',
      }));
      // works not made from an uploaded part (external jobs, whole-job designs) still show, as one row each
      const others: Row[] = (w?.items || []).filter((x: any) => !f(x, 'design_part_id') && ['accepted', 'cutting', 'done'].includes(x.status)).map((x: any) => {
        const done = Number(f(x, 'done_qty') || 0);
        const status: PartStatus = done >= x.quantity ? 'cut' : done ? 'partly_cut' : 'nesting';
        return {
          key: `w${x.id}`, project: f(x, 'project_type') === 'external' ? f(x, 'customer_name') : f(x, 'project_name'), product: '',
          partNo: '', partName: f(x, 'task_name'), material: f(x, 'material_note') || '', quantity: x.quantity, cut: done, status,
          label: status === 'nesting' ? WORK_STATUS[x.status] : PART_STATUS[status], works: x.number, cutAt: f(x, 'done_at') ? when(f(x, 'done_at')) : '',
        };
      });
      setRows([...parts, ...others]);
      setProblem('');
    } catch (e: any) {
      setRows([]);
      setProblem(errText(e, 'Could not load the cutting status'));
    }
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]);

  const all = rows || [];
  const projects = Array.from(new Set(all.map((r) => r.project).filter(Boolean))).sort();
  const inProject = (r: Row) => !project || r.project === project;
  const shown = all.filter((r) => inView(r, view) && inProject(r));

  const columns: ListColumn<Row>[] = [
    { key: 'project', header: 'Project', render: (r) => <b>{r.project}</b> },
    { key: 'product', header: 'Product', render: (r) => r.product || '—' },
    { key: 'partNo', header: 'Part no.', render: (r) => (r.partNo ? <b>{r.partNo}</b> : '—') },
    { key: 'partName', header: 'Part', render: (r) => r.partName },
    { key: 'material', header: 'Material', render: (r) => r.material || '—' },
    { key: 'cut', header: 'Cut', exportValue: (r) => `${r.cut} / ${r.quantity}`, render: (r) => (
      <div className="min-w-[110px]"><b>{r.cut}</b> of {r.quantity}<ProgressBar value={(r.cut / Math.max(1, r.quantity)) * 100} tone={r.status === 'cut' ? 'green' : 'brand'} /></div>) },
    { key: 'status', header: 'Status', exportValue: (r) => r.label?.label || '', render: (r) => <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${r.label?.cls || ''}`}>{r.label?.label}</span> },
    { key: 'cutAt', header: 'Cut on', render: (r) => r.cutAt || '—' },
    { key: 'works', header: 'Cutting work', render: (r) => r.works || '—' },
  ];

  return (
    <>
      <Problem text={problem} />
      <ListFrame title="Cutting Status" columns={columns} data={shown} getKey={(r) => r.key}
        searchPlaceholder="Search project, part…" isLoading={rows === null}
        extra={<>
          <select aria-label="Project" className="h-8 rounded-[10px] border border-[color:var(--line)] bg-[color:var(--panel)] text-[13px] font-semibold px-2 max-w-[180px]"
            value={project} onChange={(e) => setProject(e.target.value)}>
            <option value="">All projects ({projects.length})</option>
            {projects.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <ListTools value={view} onChange={setView} onRefresh={load}
            options={VIEWS.map(([key, label]) => [key, `${label} (${all.filter((r) => inView(r, key) && inProject(r)).length})`])} />
        </>} />
    </>
  );
}
