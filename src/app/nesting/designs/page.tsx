'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Download, Eye, Scissors } from 'lucide-react';
import { usePagePerms } from '@/lib/usePagePerms';
import { DxfViewer } from '../../../components/designer/DxfViewer';
import { NewCuttingWork } from '../../../components/shared/NewCuttingWork';
import { ListFrame, type ListColumn } from '../../../components/list/ListFrame';
import { ListTools, Problem } from '../../../components/shared/nestingList';
import { ERPModal } from '../../../components/ui/ERPModal';
import { btnGhost, btnPrimary, errText } from '../../../components/shared/ui';
import { f, nestGet, WORK_STATUS } from '../../../components/shared/nesting';
import { formatDate } from '@/lib/utils';

const TABS: [string, string][] = [['new', 'To nest'], ['running', 'In nesting'], ['cut', 'Cut'], ['all', 'All']];

const viewable = (file: any) => /\.(dxf|png|jpe?g|webp)$/i.test(file.name) || String(file.url).startsWith('data:image');
/** Where a design stands: nothing started, a work still open, or all its works finished. */
const stage = (d: any) => (!d.works?.length ? 'new' : d.works.some((w: any) => !['done', 'rejected'].includes(w.status)) || d.works.every((w: any) => w.status === 'rejected') ? 'running' : 'cut');

export default function NestingDesignsPage() {
  const [designs, setDesigns] = useState<any[] | null>(null);
  const [problem, setProblem] = useState('');
  const [tab, setTab] = useState('new');
  const [only, setOnly] = useState('');
  const [preview, setPreview] = useState<{ design: any; file: any } | null>(null);
  const [starting, setStarting] = useState('');
  const perms = usePagePerms();

  const load = useCallback(async () => {
    try {
      const data: any = await nestGet('designs/');
      const items: any[] = data?.items || [];
      setDesigns(items);
      setProblem('');
      return items;
    } catch (e: any) {
      setDesigns([]);
      setProblem(errText(e, 'Could not load the designs'));
      return [];
    }
  }, []);
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('design') || '';
    if (wanted) { setOnly(wanted); setTab('all'); }
    load().then((items) => {
      // the linked design opens with its first drawing on screen
      const design = items.find((d) => String(d.id) === wanted);
      const file = design?.files.find(viewable);
      if (file) setPreview({ design, file });
    });
  }, [load]);

  const all = designs || [];
  // `?design=…` (the “See design” link of a work) shows that design alone
  const shown = all.filter((d) => (only ? String(d.id) === only : tab === 'all' || stage(d) === tab))
    .map((d) => ({ ...d, searchText: `${d.label} ${f(d, 'design_job_number')} ${d.files.map((x: any) => x.name).join(' ')}` }));

  const projectNo = (d: any) => f(d, 'project_number') || f(d, 'job_number') || f(d, 'design_job_number');
  const columns: ListColumn<any>[] = [
    { key: 'project', header: 'Project no.', exportValue: projectNo, render: (d) => <b>{projectNo(d)}</b> },
    { key: 'product', header: 'Product', exportValue: (d) => f(d, 'product_name'), render: (d) => f(d, 'product_name') },
    { key: 'customer', header: 'Customer', exportValue: (d) => f(d, 'customer_name'), render: (d) => f(d, 'customer_name') },
    { key: 'quantity', header: 'Qty', render: (d) => d.quantity },
    { key: 'delivery', header: 'Delivery', exportValue: (d) => String(f(d, 'delivery_date') || ''), render: (d) => (f(d, 'delivery_date') ? formatDate(f(d, 'delivery_date')) : '—') },
    { key: 'files', header: 'Design files', exportValue: (d) => d.files.map((x: any) => x.name).join(', '), render: (d) => (
      <div className="space-y-1">
        {d.files.map((file: any, i: number) => (
          <div key={i} className="flex items-center gap-1.5">
            <span className="truncate max-w-[220px]" title={`${file.name} ${file.size}`}>{file.name}</span>
            {viewable(file) && <button className={btnGhost} onClick={() => setPreview({ design: d, file })} title="See design" aria-label="See design"><Eye className="w-3.5 h-3.5" /></button>}
            <a className={btnGhost} href={file.url} download={file.name} title="Download" aria-label="Download"><Download className="w-3.5 h-3.5" /></a>
          </div>
        ))}
      </div>) },
    { key: 'designNo', header: 'Design no.', exportValue: (d) => f(d, 'design_job_number'), render: (d) => `${f(d, 'design_job_number')}${d.revision ? ` · ${d.revision}` : ''}` },
    { key: 'designer', header: 'Designer', render: (d) => d.designer || '—' },
    { key: 'status', header: 'Design status', render: (d) => String(d.status).replace(/_/g, ' ') },
    { key: 'remarks', header: 'Design note', render: (d) => (d.remarks ? <span className="block truncate max-w-[240px]" title={d.remarks}>{d.remarks}</span> : '—') },
    { key: 'works', header: 'Cutting works', exportValue: (d) => (d.works || []).map((w: any) => w.number).join(', '), render: (d) => (d.works?.length ? (
      <div className="space-y-1">
        {d.works.map((w: any) => (
          <Link key={w.id} href="/nesting" title={f(w, 'task_name')} className={`block px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${WORK_STATUS[w.status]?.cls || ''}`}>
            {w.number} · {WORK_STATUS[w.status]?.label || w.status} ({f(w, 'done_qty')}/{w.quantity})
          </Link>
        ))}
      </div>) : '—') },
    { key: 'actions', header: 'Actions', isActions: true, render: (d) => (perms.create ? <button className={btnPrimary} onClick={() => setStarting(d.id)}><Scissors className="w-3.5 h-3.5" /> Start nesting</button> : null) },
  ];

  return (
    <>
      <Problem text={problem} />
      <ListFrame title="Designs for Cutting" columns={columns} data={shown} getKey={(d) => d.id}
        searchPlaceholder="Search project, customer, file…" isLoading={designs === null}
        extra={<ListTools value={only ? 'one' : tab} onRefresh={load} onChange={(v) => { if (v !== 'one') { setTab(v); setOnly(''); } }}
          options={[
            ...(only ? [['one', 'Selected design'] as [string, string]] : []),
            ...TABS.map(([key, label]) => [key, `${label} (${all.filter((d) => key === 'all' || stage(d) === key).length})`] as [string, string]),
          ]} />} />

      {preview && (
        <ERPModal isOpen onClose={() => setPreview(null)} size="4xl" title={preview.file.name} subtitle={`${projectNo(preview.design)} · ${f(preview.design, 'product_name')}`}>
          {/\.dxf$/i.test(preview.file.name)
            ? <DxfViewer url={preview.file.url} name={preview.file.name} />
            : <img src={preview.file.url} alt={preview.file.name} className="max-w-full max-h-[70vh] mx-auto rounded" />}
        </ERPModal>
      )}

      {starting && <NewCuttingWork designId={starting} onClose={() => { setStarting(''); load(); }} />}
    </>
  );
}
