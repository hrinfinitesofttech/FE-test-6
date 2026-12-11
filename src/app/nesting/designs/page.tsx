'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Download, Eye, EyeOff, RefreshCw, Scissors } from 'lucide-react';
import { usePagePerms } from '@/lib/usePagePerms';
import { DxfViewer } from '../../../components/designer/DxfViewer';
import { NewCuttingWork } from '../../../components/shared/NewCuttingWork';
import { Header } from '../../../components/shared/listKit';
import { btnGhost, btnPrimary, cardCls, errText, inputCls } from '../../../components/shared/ui';
import { f, nestGet, WORK_STATUS } from '../../../components/shared/nesting';
import { UmaLoader } from '@/components/common/UmaLoader';
import { formatDate } from '@/lib/utils';

const TABS: [string, string][] = [['new', 'To nest'], ['running', 'In nesting'], ['cut', 'Cut'], ['all', 'All']];

/** Where a design stands: nothing started, a work still open, or all its works finished. */
const stage = (d: any) => (!d.works?.length ? 'new' : d.works.some((w: any) => !['done', 'rejected'].includes(w.status)) || d.works.every((w: any) => w.status === 'rejected') ? 'running' : 'cut');

export default function NestingDesignsPage() {
  const [designs, setDesigns] = useState<any[] | null>(null);
  const [problem, setProblem] = useState('');
  const [tab, setTab] = useState('new');
  const [only, setOnly] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [starting, setStarting] = useState('');
  const perms = usePagePerms();

  const load = useCallback(async () => {
    try {
      const data: any = await nestGet('designs/');
      setDesigns(data?.items || []);
      setProblem('');
    } catch (e: any) {
      setDesigns([]);
      setProblem(errText(e, 'Could not load the designs'));
    }
  }, []);
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('design') || '';
    if (wanted) { setOnly(wanted); setTab('all'); }
    load();
  }, [load]);

  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (d: any) => words.every((w) => `${d.label} ${f(d, 'design_job_number')} ${d.files.map((x: any) => x.name).join(' ')}`.toLowerCase().includes(w));
  const shown = (designs || []).filter((d) => (only ? d.id === only : (tab === 'all' || stage(d) === tab) && matches(d)));

  return (
    <div className="space-y-3">
      <Header title="Designs for Cutting" problem={problem}
        hint="Projects whose design is uploaded. Open the drawing, then start nesting: take the plate, send for approval, cut."
        action={<div className="flex flex-wrap gap-2">
          <button className={btnGhost} onClick={load}><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
          <Link className={btnGhost} href="/nesting"><Scissors className="w-3.5 h-3.5" /> Nesting Work</Link>
        </div>} />

      <div className="flex flex-wrap items-center gap-2">
        {TABS.map(([key, label]) => (
          <button key={key} onClick={() => { setTab(key); setOnly(''); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${!only && tab === key ? 'bg-crm-brand-700 text-white border-transparent' : 'bg-white border-[color:var(--crm-border-default)]'}`}>
            {label} ({(designs || []).filter((d) => key === 'all' || stage(d) === key).length})
          </button>
        ))}
        <input className={`${inputCls} max-w-xs`} placeholder="Search project, customer, file…" value={q} onChange={(e) => { setQ(e.target.value); setOnly(''); }} />
      </div>

      {designs === null && <UmaLoader variant="block" />}
      {designs && !shown.length && !problem && <p className={`${cardCls} text-xs text-slate-500 p-6 text-center`}>No design here.</p>}

      {shown.map((d) => (
        <div key={d.id} className={`${cardCls} p-4 space-y-3`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-bold">{f(d, 'project_number') || f(d, 'job_number') || f(d, 'design_job_number')} · {f(d, 'product_name')}</div>
              <div className="text-xs text-slate-600">{f(d, 'customer_name')} · Qty {d.quantity}{f(d, 'delivery_date') ? ` · delivery ${formatDate(f(d, 'delivery_date'))}` : ''}</div>
              <div className="text-[11px] text-slate-500">
                {f(d, 'design_job_number')}{d.revision ? ` · ${d.revision}` : ''}{d.designer ? ` · designer ${d.designer}` : ''} · design {String(d.status).replace(/_/g, ' ')}
              </div>
              {d.remarks && <div className="text-xs mt-1 p-2 rounded-lg bg-amber-50 border border-amber-200 whitespace-pre-wrap"><b>Design note:</b> {d.remarks}</div>}
            </div>
            {perms.create && <button className={btnPrimary} onClick={() => setStarting(d.id)}><Scissors className="w-3.5 h-3.5" /> Start nesting</button>}
          </div>

          {d.works?.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {d.works.map((w: any) => (
                <Link key={w.id} href="/nesting" className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${WORK_STATUS[w.status]?.cls || ''}`}>
                  {w.number} · {f(w, 'task_name')} · {WORK_STATUS[w.status]?.label || w.status} ({f(w, 'done_qty')}/{w.quantity})
                </Link>
              ))}
            </div>
          )}

          {d.files.map((file: any, i: number) => {
            const key = `${d.id}-${i}`;
            const dxf = /\.dxf$/i.test(file.name);
            const image = /\.(png|jpe?g|webp)$/i.test(file.name) || String(file.url).startsWith('data:image');
            const visible = open[key] ?? (only === d.id && i === 0);
            return (
              <div key={key} className="border border-slate-200 rounded-xl p-2.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold break-all">{file.name} <span className="font-normal text-slate-500">{file.size}</span></span>
                  <span className="flex gap-2">
                    {(dxf || image) && (
                      <button className={btnGhost} onClick={() => setOpen((o) => ({ ...o, [key]: !visible }))}>
                        {visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />} {visible ? 'Hide' : 'See design'}
                      </button>
                    )}
                    <a className={btnGhost} href={file.url} download={file.name}><Download className="w-3.5 h-3.5" /> Download</a>
                  </span>
                </div>
                {visible && dxf && <DxfViewer url={file.url} name={file.name} />}
                {visible && image && <img src={file.url} alt={file.name} className="max-w-full max-h-[70vh] mx-auto rounded" />}
              </div>
            );
          })}
        </div>
      ))}

      {starting && <NewCuttingWork designId={starting} onClose={() => { setStarting(''); load(); }} />}
    </div>
  );
}
