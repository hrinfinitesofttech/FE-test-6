'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Download, Eye, Play, Send, Sparkles, X } from 'lucide-react';
import { usePagePerms } from '@/lib/usePagePerms';
import { api } from '../../../lib/apiClient';
import { DxfViewer } from '../../../components/designer/DxfViewer';
import { NewCuttingWork } from '../../../components/shared/NewCuttingWork';
import { ListFrame, type ListColumn } from '../../../components/list/ListFrame';
import { ListTools, Problem } from '../../../components/shared/nestingList';
import { Field, FormModal } from '../../../components/shared/listKit';
import { ERPModal } from '../../../components/ui/ERPModal';
import SearchableSelect from '../../../components/common/SearchableSelect';
import { NumInput } from '@/components/ui/NumInput';
import { DateInput } from '@/components/ui/DateInput';
import { btnGhost, btnPrimary, errText, inputCls, labelCls, ProgressBar } from '../../../components/shared/ui';
import { f, NEST, nestGet, sheetChoices, sheetLabel, sheetRuleNote, workStatus } from '../../../components/shared/nesting';
import { CuttingWorks } from '../../../components/nesting/CuttingWorks';
import { EndCutting, FlowGuide, RejectWork, RunTimer, StepKey, WorkStepButtons } from '../../../components/nesting/WorkSteps';
import { useProjectNo, UtfNo } from '../../../components/list/utfColumn';
import { groupByProject, isNewPart, partStatus, SELECTABLE } from '../../../components/shared/partStatus';
import { usePoll } from '../../../lib/usePoll';
import { ApproveManualWork, CheckDrawings, PartFiles, PartFilesCell } from '../../../components/nesting/PartFiles';

const viewable = (name: string, url = '') => /\.(dxf|png|jpe?g|webp)$/i.test(name) || url.startsWith('data:image');
const VIEWS: [string, string][] = [['open', 'Work to do'], ['done', 'Fully cut'], ['all', 'All projects']];
const OPEN_WORK = ['planning', 'requested', 'accepted', 'cutting'];

/** Which step a part is at (for the step cards and their filter). */
const stepOf = (status: string): StepKey | '' => (
  SELECTABLE.includes(status as any) || status === 'nesting' ? 'toCut'
    : status === 'waiting' ? 'waiting' : status === 'approved' ? 'approved' : status === 'cutting' ? 'cutting' : status === 'cut' ? 'done' : '');

const stepCounts = (parts: any[]) => {
  const c: Record<StepKey, number> = { toCut: 0, waiting: 0, approved: 0, cutting: 0, done: 0 };
  parts.forEach((p) => { const k = stepOf(p.status); if (k) c[k] += 1; });
  return c;
};

/**
 * Cutting Work. Design uploads part drawings → they show here under their project → Nesting ticks the parts that go on
 * one plate, picks the plate and sends them for approval → after approval: ▶ Start cutting (timer) → ■ End cutting.
 */
export default function CuttingWorkPage() {
  const [parts, setParts] = useState<any[] | null>(null);
  const [jobs, setJobs] = useState<any[]>([]);
  const [sheets, setSheets] = useState<any[]>([]);
  const [works, setWorks] = useState<any[] | null>(null);
  const [canApprove, setCanApprove] = useState(false);
  const [approver, setApprover] = useState('');
  const [problem, setProblem] = useState('');
  const [view, setView] = useState('open');
  const [step, setStep] = useState<StepKey | ''>('');
  const [openId, setOpenId] = useState('');
  const [preview, setPreview] = useState<{ name: string; url: string; title: string } | null>(null);
  const [sending, setSending] = useState<any[] | null>(null);
  const [ending, setEnding] = useState<any>(null);
  const [rejecting, setRejecting] = useState<any>(null);
  const [startingJob, setStartingJob] = useState('');
  const [creating, setCreating] = useState(false);
  const [section, setSection] = useState<'projects' | 'works'>('projects');
  const [filesFor, setFilesFor] = useState<{ part: any; mode?: 'paste' } | null>(null);
  const [checking, setChecking] = useState<any>(null);
  const [checkId, setCheckId] = useState('');
  const perms = usePagePerms();
  const projectNo = useProjectNo();

  const load = useCallback(async () => {
    try {
      const [p, d, s, w]: any[] = await Promise.all([nestGet('parts/'), nestGet('designs/'), nestGet('sheets/'), nestGet('works/')]);
      setParts(p?.items || []);
      setJobs(d?.items || []);
      // nesting store lots, then store items whose Location is the Nesting store (id "item:<code>")
      setSheets([...(s?.items || []), ...(s?.store_items || s?.storeItems || [])]);
      setWorks(w?.items || []);
      setCanApprove(!!f(w, 'can_approve'));
      setApprover(f(w, 'my_approver') || '');
      setProblem('');
    } catch (e: any) {
      setParts([]);
      setWorks([]);
      setProblem(errText(e, 'Could not load the cutting work'));
    }
  }, []);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const design = q.get('design');
    if (design) setOpenId(design);
    if (q.get('new') === '1') setCreating(true);
    if (q.get('tab') === 'works') setSection('works');
    if (q.get('check')) setCheckId(q.get('check') || '');   // from the approvals box: check the drawings, then approve
  }, []);
  useEffect(() => {
    if (!checkId || !works) return;
    const w = works.find((x) => String(x.id) === checkId);
    if (w && w.status === 'requested') setChecking(w);
    setCheckId('');
  }, [checkId, works]);
  usePoll(load, 30000); // new designs, approvals and the other machine's work keep coming (not while the tab is hidden)

  // projects: the ones with part drawings, plus older jobs whose drawing was uploaded on the whole job
  const projects = useMemo(() => {
    const groups = groupByProject(parts || []);
    const known = new Set(groups.map((g) => g.id));
    const whole = jobs.filter((j) => !known.has(String(j.id)) && j.files?.length).map((j) => {
      const jw: any[] = j.works || [];
      const done = jw.length > 0 && jw.every((w) => ['done', 'rejected'].includes(w.status)) && jw.some((w) => w.status === 'done');
      return {
        id: String(j.id), project: f(j, 'project_number') || f(j, 'job_number') || f(j, 'design_job_number'), projectId: f(j, 'project_id') || '',
        designJobNumber: f(j, 'design_job_number'), product: f(j, 'product_name'), customer: f(j, 'customer_name'), parts: [],
        total: 1, done: done ? 1 : 0, waiting: 0, approved: 0, cuttingNow: 0, cutting: jw.length && !done ? 1 : 0, rejected: 0,
        toCut: jw.length ? 0 : 1, notStarted: jw.length ? 0 : 1, newParts: 0, percent: done ? 100 : 0, lastUpload: '', wholeJob: j,
      };
    });
    return [...groups, ...whole];
  }, [parts, jobs]);

  const approverName = approver || 'Admin';
  const counts = useMemo(() => stepCounts(parts || []), [parts]);
  const utfOf = (g: any) => projectNo(g.projectId, g.project) || g.project;
  const openWorks = (works || []).filter((w) => OPEN_WORK.includes(w.status)).length;
  const sectionTabs = (
    <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 text-xs font-semibold">
      {([['projects', `Projects (${projects.length})`], ['works', `Plate works (${openWorks})`]] as const).map(([key, label]) => (
        <button key={key} type="button" onClick={() => setSection(key)}
          className={`h-8 px-3 rounded-lg cursor-pointer whitespace-nowrap ${section === key ? 'bg-crm-brand-700 text-white' : 'text-slate-600 hover:bg-slate-50'}`}>{label}</button>
      ))}
    </div>
  );

  const inView = (g: any, v: string) => (v === 'all' ? true : v === 'done' ? g.done === g.total : g.done < g.total);
  const atStep = (g: any) => !step || g.parts.some((p: any) => stepOf(p.status) === step);
  const shown = projects.filter((g) => inView(g, step ? 'all' : view) && atStep(g));
  const current = projects.find((g) => g.id === openId);

  const num = (n: number, cls: string) => (n ? <b className={cls}>{n}</b> : <span className="text-slate-300">0</span>);
  const columns: ListColumn<any>[] = [
    { key: 'project', header: 'UTF no.', exportValue: (g) => utfOf(g), render: (g) => <button className="hover:underline cursor-pointer" onClick={() => setOpenId(g.id)}><UtfNo value={utfOf(g)} /></button> },
    { key: 'product', header: 'Product', render: (g) => (
      <div className="min-w-0">
        <div className="truncate max-w-[260px]" title={g.product}>{g.product}</div>
        {g.newParts > 0 && <span className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded bg-fuchsia-100 text-fuchsia-800 text-[10px] font-bold"><Sparkles className="w-3 h-3" /> {g.newParts} new part(s)</span>}
      </div>) },
    { key: 'customer', header: 'Customer', render: (g) => g.customer },
    { key: 'total', header: 'Parts', render: (g) => g.total },
    { key: 'toCut', header: '1 · To cut', exportValue: (g) => g.toCut, render: (g) => num(g.toCut, 'text-slate-800') },
    { key: 'waiting', header: '2 · Approval', exportValue: (g) => g.waiting, render: (g) => num(g.waiting, 'text-amber-700') },
    { key: 'approved', header: '3 · Approved', exportValue: (g) => g.approved, render: (g) => num(g.approved, 'text-sky-700') },
    { key: 'cuttingNow', header: '4 · Cutting now', exportValue: (g) => g.cuttingNow, render: (g) => num(g.cuttingNow, 'text-indigo-700') },
    { key: 'done', header: '5 · Done', exportValue: (g) => g.done, render: (g) => num(g.done, 'text-emerald-700') },
    { key: 'percent', header: 'Complete', exportValue: (g) => `${g.percent}%`, render: (g) => (
      <div className="min-w-[110px]"><b>{g.percent}%</b><ProgressBar value={g.percent} tone={g.percent === 100 ? 'green' : 'brand'} /></div>) },
    { key: 'actions', header: 'Actions', isActions: true, render: (g) => <button className={btnPrimary} onClick={() => setOpenId(g.id)}><Eye className="w-3.5 h-3.5" /> Open</button> },
  ];

  return (
    <>
      <Problem text={problem} />
      <FlowGuide counts={counts} approver={approverName} active={step}
        onPick={(k) => { setStep(k); setSection('projects'); }} />
      {section === 'works' ? (
        <CuttingWorks works={works} sheets={sheets} canApprove={canApprove} perms={perms} reload={load} header={sectionTabs}
          onCreate={() => setCreating(true)} onEnd={setEnding} onReject={setRejecting} onCheck={setChecking} />
      ) : (
        <ListFrame key="projects" title="Cutting Work" columns={columns} data={shown} getKey={(g) => g.id} onRowClick={(g) => setOpenId(g.id)}
          searchPlaceholder="Search project, product, customer…" isLoading={parts === null}
          addLabel={perms.create === false ? undefined : 'Create new cutting'} onAdd={perms.create === false ? undefined : () => setCreating(true)}
          extra={<>{sectionTabs}{step
            ? <button className={btnGhost} onClick={() => setStep('')}><X className="w-3.5 h-3.5" /> Clear step filter</button>
            : <ListTools value={view} onChange={setView} onRefresh={load}
              options={VIEWS.map(([key, label]) => [key, `${label} (${projects.filter((g) => inView(g, key)).length})`])} />}</>} />
      )}

      {current && (
        <ProjectPage group={current} works={works || []} perms={perms} canApprove={canApprove} approver={approverName} startStep={step}
          onClose={() => setOpenId('')} reload={load} onView={(name, url, title) => setPreview({ name, url, title })}
          onSend={setSending} onEnd={setEnding} onReject={setRejecting} onStartWhole={() => setStartingJob(current.id)}
          onFiles={(part, mode) => setFilesFor({ part, mode })} onCheck={setChecking} />
      )}

      {preview && (
        <ERPModal isOpen onClose={() => setPreview(null)} size="4xl" title={preview.name} subtitle={preview.title}>
          {/\.dxf$/i.test(preview.name)
            ? <DxfViewer url={preview.url} name={preview.name} />
            : <img src={preview.url} alt={preview.name} className="max-w-full max-h-[70vh] mx-auto rounded" />}
        </ERPModal>
      )}

      {filesFor && (
        <PartFiles part={filesFor.part} mode={filesFor.mode} canAdd={perms.create !== false || perms.edit !== false}
          title={current ? `${utfOf(current)} · ${current.product}` : ''} onClose={() => setFilesFor(null)} onChanged={load} />
      )}
      {checking && ((checking.lines || []).length > 0 ? (
        <CheckDrawings work={checking} onReject={setRejecting} onClose={(done) => { setChecking(null); if (done) load(); }} />
      ) : (
        <ApproveManualWork work={checking} onReject={setRejecting} onClose={(done) => { setChecking(null); if (done) load(); }} />
      ))}

      {sending && current && <SendForApproval group={current} parts={sending} sheets={sheets} approver={approverName}
        onClose={(sent) => { setSending(null); if (sent) load(); }} />}
      {ending && <EndCutting work={ending} onClose={() => { setEnding(null); load(); }} />}
      {rejecting && <RejectWork work={rejecting} onClose={() => { setRejecting(null); load(); }} />}
      {startingJob && <NewCuttingWork designId={startingJob} onClose={() => { setStartingJob(''); setOpenId(''); setSection('works'); load(); }} />}
      {creating && <NewCuttingWork onClose={() => { setCreating(false); setSection('works'); load(); }} />}
    </>
  );
}

/** One project: its plate works on top (approve / start / end), then its parts: tick the ones to cut and send them. */
function ProjectPage({ group, works, perms, canApprove, approver, startStep, onClose, reload, onView, onSend, onEnd, onReject, onStartWhole, onFiles, onCheck }: {
  group: any; works: any[]; perms: any; canApprove: boolean; approver: string; startStep: StepKey | '';
  onClose: () => void; reload: () => void; onView: (name: string, url: string, title: string) => void;
  onSend: (parts: any[]) => void; onEnd: (w: any) => void; onReject: (w: any) => void; onStartWhole: () => void;
  onFiles: (part: any, mode?: 'paste') => void; onCheck: (w: any) => void;
}) {
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [step, setStep] = useState<StepKey | ''>(startStep);
  const parts: any[] = group.parts || [];
  const counts = stepCounts(parts);
  const mine = works.filter((w) => String(f(w, 'design_job_id')) === String(group.id) && OPEN_WORK.includes(w.status));
  const shownParts = parts.filter((p) => !step || stepOf(p.status) === step);
  const selectable = (p: any) => SELECTABLE.includes(p.status) && perms.create !== false;
  const chosen = parts.filter((p) => picked.has(p.id) && selectable(p));
  const pieces = chosen.reduce((t, p) => t + Number(f(p, 'left_qty') ?? p.quantity), 0);
  const toggle = (id: number) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const free = shownParts.filter(selectable);
  const allPicked = free.length > 0 && free.every((p) => picked.has(p.id));

  useEffect(() => { setPicked((s) => new Set(Array.from(s).filter((id) => parts.some((p) => p.id === id && selectable(p))))); },
    // keep only parts that can still be chosen after a reload
    [parts]); // eslint-disable-line react-hooks/exhaustive-deps

  const columns: ListColumn<any>[] = [
    { key: 'pick', header: '', render: (p) => (selectable(p)
      ? <input type="checkbox" className="w-4 h-4 accent-crm-brand-700 cursor-pointer" checked={picked.has(p.id)} onChange={() => toggle(p.id)}
        onClick={(e) => e.stopPropagation()} aria-label={`Select ${f(p, 'part_no')}`} />
      : <span className="block w-4" />) },
    { key: 'partNo', header: 'Part no.', exportValue: (p) => f(p, 'part_no'), render: (p) => <b>{f(p, 'part_no')}</b> },
    { key: 'partName', header: 'Design / part', exportValue: (p) => f(p, 'part_name'), render: (p) => (
      <div className="min-w-0">
        <span>{f(p, 'part_name')}</span>
        {isNewPart(p) && <span className="ml-1.5 px-1.5 py-0.5 rounded bg-fuchsia-100 text-fuchsia-800 text-[10px] font-bold">NEW</span>}
        {p.revision > 0 && <span className="ml-1 text-[10px] font-bold text-amber-700">R{p.revision}</span>}
      </div>) },
    { key: 'material', header: 'Material', render: (p) => [p.material, f(p, 'thickness_mm') != null ? `${f(p, 'thickness_mm')} mm` : ''].filter(Boolean).join(', ') || '—' },
    { key: 'quantity', header: 'Cut / qty', exportValue: (p) => `${f(p, 'cut_qty') || 0} / ${p.quantity}`, render: (p) => <span className="tabular-nums">{f(p, 'cut_qty') || 0} / {p.quantity}</span> },
    { key: 'drawing', header: 'Drawing', exportValue: (p) => [f(p, 'file_name'), ...(p.images || []).map((i: any) => f(i, 'file_name'))].filter(Boolean).join(', '),
      render: (p) => <PartFilesCell part={p} canAdd={perms.create !== false || perms.edit !== false} onOpen={onFiles} onChanged={reload} /> },
    { key: 'status', header: 'Step', exportValue: (p) => partStatus(p.status).label, render: (p) => {
      const w = f(p, 'open_work');
      return (
        <div>
          <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap ${partStatus(p.status).cls}`}>{partStatus(p.status).label}</span>
          {w && <div className="text-[10px] text-slate-500 mt-0.5">{w.number}{w.sheets?.length ? ` · ${w.sheets.join(', ')}` : ''}</div>}
          {p.status === 'waiting' && <div className="text-[10px] text-amber-700 mt-0.5">With {f(w, 'approver_name') || approver}</div>}
          {p.status === 'cutting' && f(w, 'running_since') && <div className="mt-0.5"><RunTimer since={f(w, 'running_since')} /></div>}
          {p.status === 'rejected' && <div className="text-[10px] text-rose-700 mt-0.5">{f(p, 'rejected_by')}: {f(p, 'reject_reason')}</div>}
          {p.status === 'cut' && f(p, 'cut_at') && <div className="text-[10px] text-slate-500 mt-0.5">{new Date(f(p, 'cut_at')).toLocaleString('en-IN')}</div>}
        </div>);
    } },
  ];

  return (
    <ERPModal isOpen onClose={onClose} size="5xl" title={`${group.project} — ${group.product}`}
      subtitle={`${group.customer} · ${group.done} of ${group.total} part(s) cut (${group.percent}%)`}>
      <div className="space-y-3 pb-16">
        <ProgressBar value={group.percent} tone={group.percent === 100 ? 'green' : 'brand'} />
        {group.wholeJob ? (
          <div className="space-y-2 text-xs">
            <p className="text-slate-600">This job’s drawing was uploaded for the whole job (not part by part).</p>
            {group.wholeJob.files.map((file: any, i: number) => (
              <div key={i} className="flex items-center gap-2 border border-slate-200 rounded-xl p-2">
                <span className="font-semibold flex-1 truncate">{file.name}</span>
                {viewable(file.name, file.url) && <button className={btnGhost} onClick={() => onView(file.name, file.url, group.project)}><Eye className="w-3.5 h-3.5" /></button>}
                <a className={btnGhost} href={file.url} download={file.name}><Download className="w-3.5 h-3.5" /></a>
              </div>
            ))}
            {perms.create !== false && <button className={btnPrimary} onClick={onStartWhole}><Play className="w-3.5 h-3.5" /> Start nesting</button>}
          </div>
        ) : (
          <>
            <FlowGuide counts={counts} approver={approver} active={step} onPick={setStep} />

            {mine.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white">
                <div className="px-3 py-2 border-b border-slate-100 text-xs font-bold text-slate-700">Plates of this project ({mine.length})</div>
                <div className="divide-y divide-slate-100">
                  {mine.map((w) => {
                    const st = workStatus(w);
                    const lines: any[] = w.lines || [];
                    return (
                      <div key={w.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-xs">
                        <div className="min-w-[110px]"><b className="text-crm-brand-700">{w.number}</b>
                          <div><span className={`inline-block mt-0.5 px-2 py-0.5 rounded-lg border text-[10px] font-bold ${st.cls}`}>{st.label}</span></div></div>
                        <div className="flex-1 min-w-[220px]">
                          <div className="font-semibold">{lines.length ? lines.map((l) => `${f(l, 'part_no')} × ${l.quantity}`).join(', ') : f(w, 'task_name')}</div>
                          <div className="text-[11px] text-slate-500">
                            Plate {(w.uses || []).filter((u: any) => u.quantity > Number(f(u, 'returned_qty') || 0)).map((u: any) => f(u, 'sheet_no')).join(', ') || '—'}
                            {' · '}cut {Number(f(w, 'done_qty') || 0)} of {w.quantity}
                            {w.status === 'requested' && ` · with ${f(w, 'approver_name') || approver}`}
                          </div>
                        </div>
                        <WorkStepButtons work={w} canApprove={canApprove} perms={perms} reload={reload} onEnd={onEnd} onReject={onReject} onCheck={onCheck} />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {free.length > 0 && (
                <button className={btnGhost} onClick={() => setPicked((s) => {
                  const n = new Set(s);
                  free.forEach((p) => (allPicked ? n.delete(p.id) : n.add(p.id)));
                  return n;
                })}>{allPicked ? 'Unselect all' : `Select all to cut (${free.length})`}</button>
              )}
              <span className="text-slate-500">Tick the parts that go on one plate, then press “Send for approval”.</span>
            </div>
            <ListFrame title={`${group.project} parts`} columns={columns} data={shownParts} getKey={(p) => p.id}
              onRowClick={(p) => selectable(p) && toggle(p.id)}
              searchPlaceholder="Search part, material, file…" defaultPageSize={100} pageSizeOptions={[50, 100, 300, 500]} />
          </>
        )}
      </div>

      {chosen.length > 0 && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[80] w-[min(760px,calc(100vw-2rem))] flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-crm-brand-300 bg-white px-4 py-3 shadow-2xl">
          <span className="text-sm font-bold text-crm-brand-800">
            <CheckCircle2 className="inline w-4 h-4 mr-1" />{chosen.length} part(s) selected · {pieces} piece(s)
          </span>
          <div className="flex gap-2">
            <button className={btnGhost} onClick={() => setPicked(new Set())}>Clear</button>
            <button className={btnPrimary} onClick={() => onSend(chosen)}><Send className="w-3.5 h-3.5" /> Send for approval to {approver}</button>
          </div>
        </div>
      )}
    </ERPModal>
  );
}

/** The parts chosen for one plate: pieces of each, the plate from the store → one request to the approver. */
function SendForApproval({ group, parts, sheets, approver, onClose }: {
  group: any; parts: any[]; sheets: any[]; approver: string; onClose: (sent: boolean) => void;
}) {
  const kindOf = (m?: string) => {
    const clean = (m || '').replace(/\s+/g, '').toUpperCase();
    if (clean.startsWith('SS') || clean.startsWith('S.S')) return 'SS';
    if (clean.startsWith('MS') || clean.startsWith('M.S')) return 'MS';
    if (clean.startsWith('GI') || clean.startsWith('G.I')) return 'GI';
    if (clean.startsWith('AL')) return 'AL';
    if (clean.startsWith('CRC')) return 'CRC';
    if (clean.startsWith('HRC')) return 'HRC';
    return '';
  };
  const partKinds = Array.from(new Set(parts.map((p) => kindOf(p.material)).filter(Boolean)));
  const missingThkParts = parts.filter((p) => f(p, 'thickness_mm') == null || Number(f(p, 'thickness_mm')) <= 0);
  const thks = Array.from(new Set(parts.map((p) => f(p, 'thickness_mm')).filter((t) => t != null && Number(t) > 0).map(String)));
  const [kind, setKind] = useState(partKinds.length === 1 ? partKinds[0] : '');
  const [thk, setThk] = useState(thks.length === 1 && missingThkParts.length === 0 ? thks[0] : '');
  const [qty, setQty] = useState<Record<number, string>>(() => Object.fromEntries(parts.map((p) => [p.id, String(f(p, 'left_qty') ?? p.quantity)])));
  const [sheetId, setSheetId] = useState('');
  const [count, setCount] = useState('1');
  const [requiredDate, setRequiredDate] = useState('');
  const [remarks, setRemarks] = useState('');

  const choice = sheetChoices(sheets, group.customer || '');
  const inStore = choice.usable;
  const note = [
    sheetRuleNote(group.customer || '', choice.own, choice.held),
    choice.skippedNoSize ? `${choice.skippedNoSize} sheet(s) with missing dimensions (0 × 0 mm) are hidden — update their length and width in the Sheet Store to use them.` : '',
  ].filter(Boolean).join(' ');
  const thicknesses = Array.from(new Set(inStore.filter((s) => !kind || kindOf(s.material) === kind).map((s) => String(f(s, 'thickness_mm'))))).sort((a, b) => Number(a) - Number(b));
  const options = inStore
    .filter((s) => (!kind || kindOf(s.material) === kind) && (!thk || String(f(s, 'thickness_mm')) === thk))
    .map((s) => ({ value: String(s.id), label: sheetLabel(s) }));
  const selectedSheet = inStore.find((s) => String(s.id) === String(sheetId));
  const blockers: string[] = [];
  if (partKinds.length > 1) {
    blockers.push(`Selected parts mix different materials (${partKinds.join(', ')}). Put parts of one material on each plate.`);
  }
  if (missingThkParts.length > 0) {
    blockers.push(`Thickness is missing for ${missingThkParts.map((p) => f(p, 'part_no')).join(', ')}. Set thickness in Design Parts before cutting.`);
  }
  if (thks.length > 1) {
    blockers.push(`Selected parts have different thicknesses (${thks.join(', ')} mm). Put parts of the same thickness on each plate.`);
  }
  if (selectedSheet) {
    const sk = kindOf(selectedSheet.material);
    if (sk && partKinds.length === 1 && sk !== partKinds[0]) {
      blockers.push(`Plate ${f(selectedSheet, 'sheet_no')} is ${selectedSheet.material}, but the selected parts are ${partKinds[0]}.`);
    }
    const st = Number(f(selectedSheet, 'thickness_mm') || 0);
    if (st > 0 && thks.length === 1 && Math.abs(st - Number(thks[0])) > 1e-6) {
      blockers.push(`Plate ${f(selectedSheet, 'sheet_no')} is ${st} mm, but the selected parts are ${thks[0]} mm.`);
    }
  }
  const chip = (on: boolean) => `px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${on ? 'bg-crm-brand-700 text-white border-transparent' : 'bg-white border-slate-200'}`;

  const save = async () => {
    if (blockers.length > 0) throw { data: { error: blockers[0] } };
    if (!sheetId) throw { data: { error: 'Select the plate from the Sheet Store.' } };
    await api.post(`${NEST}/works/`, {
      designJobId: group.id, sheetId, sheets: count, requiredDate, remarks,
      parts: parts.map((p) => ({ partId: p.id, quantity: Number(qty[p.id]) || 0 })),
    });
  };

  return (
    <FormModal title={`Send for approval — ${parts.length} part(s) on one plate`} onClose={() => onClose(true)} onSave={save}>
      <div className="sm:col-span-2 lg:col-span-3 text-xs p-3 rounded-xl bg-amber-50 border border-amber-200">
        This goes to <b>{approver}</b> for approval: they check each part’s drawing and images first. The plate is kept aside from the store now (it goes back if the request is rejected).
        After approval put the plate on the machine and press <b>▶ Start cutting</b>.
      </div>

      <div className="sm:col-span-2 lg:col-span-3 border border-slate-200 rounded-xl divide-y divide-slate-100">
        {parts.map((p) => {
          const left = Number(f(p, 'left_qty') ?? p.quantity);
          const hasDwg = Boolean(f(p, 'file_url'));
          const imgCount = (p.images || []).length;
          return (
            <div key={p.id} className="grid grid-cols-[1fr_auto_110px] items-center gap-3 px-3 py-2 text-xs">
              <div className="min-w-0"><b>{f(p, 'part_no')}</b> {f(p, 'part_name')}
                <div className="text-[11px] text-slate-500">{[p.material, f(p, 'thickness_mm') != null && Number(f(p, 'thickness_mm')) > 0 ? `${f(p, 'thickness_mm')} mm` : 'No THK'].filter(Boolean).join(', ')}
                  {' · '}{imgCount
                    ? <span className="text-violet-700 font-semibold">{hasDwg ? 'Drawing + ' : ''}{imgCount} image(s)</span>
                    : hasDwg
                      ? <span className="text-sky-700">Drawing attached (no extra photo)</span>
                      : <span className="text-rose-700 font-semibold">No drawing or image added</span>}</div></div>
              <span className="text-[11px] text-slate-500">{left} to cut</span>
              <NumInput className={inputCls} type="number" min={1} max={left} value={qty[p.id] ?? ''} aria-label={`Pieces of ${f(p, 'part_no')}`}
                onChange={(e) => setQty((q) => ({ ...q, [p.id]: e.target.value }))} />
            </div>
          );
        })}
      </div>
      {blockers.length > 0 && (
        <div className="sm:col-span-2 lg:col-span-3 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-800 space-y-1">
          {blockers.map((msg) => <p key={msg}>⚠ {msg}</p>)}
        </div>
      )}

      <div>
        <span className={labelCls}>Plate type</span>
        <div className="flex gap-1.5">
          {[['', 'All'], ['MS', 'MS'], ['SS', 'SS']].map(([k, l]) => (
            <button key={k} type="button" className={chip(kind === k)} onClick={() => { setKind(k); setThk(''); setSheetId(''); }}>{l}</button>
          ))}
        </div>
      </div>
      <Field label="Thickness">
        <select className={inputCls} value={thk} onChange={(e) => { setThk(e.target.value); setSheetId(''); }}>
          <option value="">All thicknesses</option>
          {thk && !thicknesses.includes(thk) && <option value={thk}>{thk} mm — none in store</option>}
          {thicknesses.map((t) => <option key={t} value={t}>{t} mm</option>)}
        </select>
        {thk && !thicknesses.includes(thk) && (
          <p className="text-[11px] text-amber-700 mt-1">No {thk} mm plate in the store.{' '}
            <button type="button" className="underline font-semibold cursor-pointer" onClick={() => { setThk(''); setSheetId(''); }}>Show all thicknesses</button></p>
        )}
      </Field>
      <div>
        <span className={labelCls}>Plate from store *</span>
        <SearchableSelect placeholder="Type sheet no., size…" value={sheetId} onChange={setSheetId} options={options} />
        {note && <p className="text-[11px] text-violet-700 mt-1">{note}</p>}
        {!options.length && <p className="text-[11px] text-amber-700 mt-1">No such plate in the store. Change the type / thickness, or add sheets in the Sheet Store.</p>}
      </div>
      <Field label="Number of plates *"><NumInput className={inputCls} type="number" min={1} value={count} onChange={(e) => setCount(e.target.value)} /></Field>
      <Field label="Needed by"><DateInput className={inputCls} value={requiredDate} onChange={(e) => setRequiredDate(e.target.value)} /></Field>
      <Field label="Remarks"><input className={inputCls} value={remarks} onChange={(e) => setRemarks(e.target.value)} /></Field>
    </FormModal>
  );
}
