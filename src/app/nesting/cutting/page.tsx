'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, CheckCircle2, Download, Eye, Play, Plus, Recycle, RotateCcw, Trash2, X } from 'lucide-react';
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
import { btnGhost, btnPrimary, errText, inputCls, labelCls, ProgressBar } from '../../../components/shared/ui';
import { f, NEST, nestGet, nestPost, sheetChoices, sheetLabel, sheetRuleNote } from '../../../components/shared/nesting';
import { CuttingWorks } from '../../../components/nesting/CuttingWorks';
import { useProjectNo, UtfNo } from '../../../components/list/utfColumn';
import { groupByProject, partStatus } from '../../../components/shared/partStatus';
import { usePoll } from '../../../lib/usePoll';

const viewable = (name: string, url = '') => /\.(dxf|png|jpe?g|webp)$/i.test(name) || url.startsWith('data:image');
const VIEWS: [string, string][] = [['open', 'Work to do'], ['done', 'Fully cut'], ['all', 'All projects']];

/**
 * Cutting Work: every project whose design (part drawings) is uploaded. Open a project to see its designs:
 * look at the drawing, Start (pick the store sheet → goes for approval), then Done ✓ once it is cut.
 */
export default function CuttingWorkPage() {
  const [parts, setParts] = useState<any[] | null>(null);
  const [jobs, setJobs] = useState<any[]>([]);
  const [sheets, setSheets] = useState<any[]>([]);
  const [problem, setProblem] = useState('');
  const [view, setView] = useState('open');
  const [openId, setOpenId] = useState('');
  const [preview, setPreview] = useState<{ name: string; url: string; title: string } | null>(null);
  const [starting, setStarting] = useState<any>(null);
  const [startingJob, setStartingJob] = useState('');
  const [creating, setCreating] = useState(false);
  const [rejecting, setRejecting] = useState<any>(null);
  const [finishing, setFinishing] = useState<any>(null);
  const [section, setSection] = useState<'projects' | 'works'>('projects');
  const [works, setWorks] = useState<any[] | null>(null);
  const [canApprove, setCanApprove] = useState(false);
  const perms = usePagePerms();
  const projectNo = useProjectNo();

  const load = useCallback(async () => {
    try {
      const [p, d, s, w]: any[] = await Promise.all([nestGet('parts/'), nestGet('designs/'), nestGet('sheets/'), nestGet('works/')]);
      setParts(p?.items || []);
      setJobs(d?.items || []);
      // nesting store lots, then store items whose Location is the Nesting store (id "item:<code>")
      setSheets([...(s?.items || []), ...(s?.store_items || s?.storeItems || [])]);
      // works made with "Create new cutting" (not one uploaded part): managed in the Cutting works tab
      setWorks((w?.items || []).filter((x: any) => !f(x, 'design_part_id')));
      setCanApprove(!!f(w, 'can_approve'));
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
  }, []);
  usePoll(load, 30000); // new designs and approvals keep coming (not while the tab is hidden)

  // projects: the ones with part drawings, plus older jobs whose drawing was uploaded on the whole job
  const projects = useMemo(() => {
    const groups = groupByProject(parts || []);
    const known = new Set(groups.map((g) => g.id));
    const whole = jobs.filter((j) => !known.has(String(j.id)) && j.files?.length).map((j) => {
      const works: any[] = j.works || [];
      const done = works.length > 0 && works.every((w) => ['done', 'rejected'].includes(w.status)) && works.some((w) => w.status === 'done');
      return {
        id: String(j.id), project: f(j, 'project_number') || f(j, 'job_number') || f(j, 'design_job_number'), projectId: f(j, 'project_id') || '',
        designJobNumber: f(j, 'design_job_number'), product: f(j, 'product_name'), customer: f(j, 'customer_name'), parts: [],
        total: 1, done: done ? 1 : 0, waiting: 0, cutting: works.length && !done ? 1 : 0, rejected: 0, notStarted: works.length ? 0 : 1,
        percent: done ? 100 : 0, lastUpload: '', wholeJob: j,
      };
    });
    return [...groups, ...whole];
  }, [parts, jobs]);

  const utfOf = (g: any) => projectNo(g.projectId, g.project) || g.project;
  const openWorks = (works || []).filter((w) => !['done', 'cancelled'].includes(w.status)).length;
  const sectionTabs = (
    <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 text-xs font-semibold">
      {([['projects', `Projects (${projects.length})`], ['works', `Cutting works (${openWorks})`]] as const).map(([key, label]) => (
        <button key={key} type="button" onClick={() => setSection(key)}
          className={`h-8 px-3 rounded-lg cursor-pointer whitespace-nowrap ${section === key ? 'bg-crm-brand-700 text-white' : 'text-slate-600 hover:bg-slate-50'}`}>{label}</button>
      ))}
    </div>
  );

  const inView = (g: any, v: string) => (v === 'all' ? true : v === 'done' ? g.done === g.total : g.done < g.total);
  const shown = projects.filter((g) => inView(g, view));
  const current = projects.find((g) => g.id === openId);

  const columns: ListColumn<any>[] = [
    { key: 'project', header: 'UTF no.', exportValue: (g) => utfOf(g), render: (g) => <button className="hover:underline cursor-pointer" onClick={() => setOpenId(g.id)}><UtfNo value={utfOf(g)} /></button> },
    { key: 'product', header: 'Product', render: (g) => g.product },
    { key: 'customer', header: 'Customer', render: (g) => g.customer },
    { key: 'total', header: 'Designs', render: (g) => g.total },
    { key: 'done', header: 'Done', render: (g) => <b className="text-emerald-700">{g.done}</b> },
    { key: 'waiting', header: 'Waiting approval', render: (g) => (g.waiting ? <b className="text-amber-700">{g.waiting}</b> : 0) },
    { key: 'cutting', header: 'Cutting', render: (g) => g.cutting },
    { key: 'notStarted', header: 'Not started', render: (g) => g.notStarted },
    { key: 'percent', header: 'Complete', exportValue: (g) => `${g.percent}%`, render: (g) => (
      <div className="min-w-[120px]"><b>{g.percent}%</b><ProgressBar value={g.percent} tone={g.percent === 100 ? 'green' : 'brand'} /></div>) },
    { key: 'actions', header: 'Actions', isActions: true, render: (g) => <button className={btnGhost} onClick={() => setOpenId(g.id)}><Eye className="w-3.5 h-3.5" /> Open</button> },
  ];

  return (
    <>
      <Problem text={problem} />
      {section === 'works' ? (
        <CuttingWorks works={works} sheets={sheets} canApprove={canApprove} perms={perms} reload={load} header={sectionTabs}
          onCreate={() => setCreating(true)} />
      ) : (
        <ListFrame key="projects" title="Cutting Work" columns={columns} data={shown} getKey={(g) => g.id} onRowClick={(g) => setOpenId(g.id)}
          searchPlaceholder="Search project, product, customer…" isLoading={parts === null}
          addLabel="Create new cutting" onAdd={() => setCreating(true)}
          extra={<>{sectionTabs}<ListTools value={view} onChange={setView} onRefresh={load}
            options={VIEWS.map(([key, label]) => [key, `${label} (${projects.filter((g) => inView(g, key)).length})`])} /></>} />
      )}

      {current && (
        <ProjectDesigns group={current} perms={perms} onClose={() => setOpenId('')} reload={load}
          onView={(name, url, title) => setPreview({ name, url, title })}
          onStart={(part) => setStarting(part)} onStartWhole={() => setStartingJob(current.id)} onReject={setRejecting} onDone={setFinishing} />
      )}

      {preview && (
        <ERPModal isOpen onClose={() => setPreview(null)} size="4xl" title={preview.name} subtitle={preview.title}>
          {/\.dxf$/i.test(preview.name)
            ? <DxfViewer url={preview.url} name={preview.name} />
            : <img src={preview.url} alt={preview.name} className="max-w-full max-h-[70vh] mx-auto rounded" />}
        </ERPModal>
      )}

      {starting && <StartCutting part={starting} sheets={sheets} customer={current?.customer || f(starting, 'customer_name') || ''} onClose={() => { setStarting(null); load(); }} />}
      {startingJob && <NewCuttingWork designId={startingJob} onClose={() => { setStartingJob(''); setOpenId(''); setSection('works'); load(); }} />}
      {creating && <NewCuttingWork onClose={() => { setCreating(false); setSection('works'); load(); }} />}
      {rejecting && <RejectWork work={rejecting} onClose={() => { setRejecting(null); load(); }} />}
      {finishing && <DoneCutting part={finishing} onClose={() => { setFinishing(null); load(); }} />}
    </>
  );
}

/** One project: all its designs (parts) with what to do next on each. */
function ProjectDesigns({ group, perms, onClose, reload, onView, onStart, onStartWhole, onReject, onDone }: {
  group: any; perms: any; onClose: () => void; reload: () => void;
  onView: (name: string, url: string, title: string) => void; onStart: (part: any) => void; onStartWhole: () => void; onReject: (work: any) => void;
  onDone: (part: any) => void;
}) {
  const [busy, setBusy] = useState('');
  const act = async (key: string, path: string, body: any, done: string) => {
    setBusy(key);
    if (await nestPost(path, body, done)) reload();
    setBusy('');
  };

  const columns: ListColumn<any>[] = [
    { key: 'partNo', header: 'Part no.', exportValue: (p) => f(p, 'part_no'), render: (p) => <b>{f(p, 'part_no')}</b> },
    { key: 'partName', header: 'Design / part', exportValue: (p) => f(p, 'part_name'), render: (p) => f(p, 'part_name') },
    { key: 'material', header: 'Material', render: (p) => [p.material, f(p, 'thickness_mm') != null ? `${f(p, 'thickness_mm')} mm` : ''].filter(Boolean).join(', ') || '—' },
    { key: 'quantity', header: 'Qty', render: (p) => p.quantity },
    { key: 'drawing', header: 'Drawing', exportValue: (p) => f(p, 'file_name'), render: (p) => (
      <div className="flex items-center gap-1.5">
        {viewable(f(p, 'file_name') || '', f(p, 'file_url') || '') && (
          <button className={btnGhost} title="See design" aria-label="See design"
            onClick={() => onView(f(p, 'file_name'), f(p, 'file_url'), `${group.project} · ${f(p, 'part_no')} ${f(p, 'part_name')}`)}>
            <Eye className="w-3.5 h-3.5" />
          </button>
        )}
        <a className={btnGhost} href={f(p, 'file_url')} download={f(p, 'file_name')} title="Download" aria-label="Download"><Download className="w-3.5 h-3.5" /></a>
        <span className="truncate max-w-[160px] text-[11px] text-slate-500" title={f(p, 'file_name')}>{f(p, 'file_name')}</span>
        {p.revision > 0 && <span className="text-[10px] font-bold text-amber-700">R{p.revision}</span>}
      </div>) },
    { key: 'status', header: 'Status', exportValue: (p) => partStatus(p.status).label, render: (p) => {
      const w = f(p, 'open_work');
      return (
        <div>
          <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${partStatus(p.status).cls}`}>{partStatus(p.status).label}</span>
          {w?.sheets?.length > 0 && <div className="text-[10px] text-slate-500 mt-0.5">Sheet {w.sheets.join(', ')}</div>}
          {p.status === 'waiting' && <div className="text-[10px] text-amber-700 mt-0.5">With {f(w, 'approver_name') || 'senior / admin'}</div>}
          {p.status === 'rejected' && f(w, 'reject_reason') && <div className="text-[10px] text-rose-700 mt-0.5">{f(w, 'reject_reason')}</div>}
          {p.status === 'cut' && f(p, 'cut_at') && <div className="text-[10px] text-slate-500 mt-0.5">{new Date(f(p, 'cut_at')).toLocaleString('en-IN')}</div>}
        </div>);
    } },
    { key: 'actions', header: 'Actions', isActions: true, render: (p) => {
      const w = f(p, 'open_work');
      const left = w ? w.quantity - Number(f(w, 'done_qty') || 0) : 0;
      return (
        <div className="flex items-center justify-end gap-1.5">
          {perms.create && ['ready', 'partly_cut', 'nesting', 'rejected'].includes(p.status) && (
            <button className={btnPrimary} onClick={() => onStart(p)}>
              {p.status === 'rejected' ? <><RotateCcw className="w-3.5 h-3.5" /> Start again</> : <><Play className="w-3.5 h-3.5" /> Start</>}
            </button>
          )}
          {p.status === 'waiting' && f(w, 'can_decide') && (
            <>
              <button className={btnPrimary} disabled={!!busy} onClick={() => act(`a${p.id}`, `works/${w.id}/accept/`, {}, `${f(p, 'part_no')} approved`)}><Check className="w-3.5 h-3.5" /> Approve</button>
              <button className={btnGhost} disabled={!!busy} onClick={() => onReject(w)}><X className="w-3.5 h-3.5" /> Reject</button>
            </>
          )}
          {p.status === 'cutting' && perms.edit !== false && (
            <button className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              disabled={!!busy} title={`Mark ${left} piece(s) cut and put the left-over back in the store`}
              onClick={() => onDone(p)}>
              <CheckCircle2 className="w-4 h-4" /> Done
            </button>
          )}
          {p.status === 'cut' && <CheckCircle2 className="w-5 h-5 text-emerald-600" aria-label="Done" />}
        </div>);
    } },
  ];

  return (
    <ERPModal isOpen onClose={onClose} size="5xl" title={`${group.project} — ${group.product}`}
      subtitle={`${group.customer} · ${group.done} of ${group.total} design(s) done (${group.percent}%)`}>
      <div className="space-y-3">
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
            {perms.create && <button className={btnPrimary} onClick={onStartWhole}><Play className="w-3.5 h-3.5" /> Start nesting</button>}
          </div>
        ) : (
          <ListFrame title={`${group.project} designs`} columns={columns} data={group.parts} getKey={(p) => p.id}
            searchPlaceholder="Search part, material, file…" defaultPageSize={100} pageSizeOptions={[50, 100, 300, 500]} />
        )}
      </div>
    </ERPModal>
  );
}

/** Start = pick the sheet from the Nesting Sheet Store; it goes to the senior / admin for approval. */
function StartCutting({ part, sheets, customer, onClose }: { part: any; sheets: any[]; customer: string; onClose: () => void }) {
  const kindOf = (m?: string) => (/^\s*SS/i.test(m || '') ? 'SS' : /^\s*M\.?S/i.test(m || '') ? 'MS' : '');
  const [kind, setKind] = useState(kindOf(part.material));
  const [thk, setThk] = useState(f(part, 'thickness_mm') != null ? String(f(part, 'thickness_mm')) : '');
  const [sheetId, setSheetId] = useState('');
  const [count, setCount] = useState('1');
  const left = Math.max(1, part.quantity - Number(f(part, 'cut_qty') || 0));
  const [quantity, setQuantity] = useState(String(left));
  const [remarks, setRemarks] = useState('');

  const choice = sheetChoices(sheets, customer);     // the customer's own material first, never another customer's
  const inStore = choice.usable;
  const note = sheetRuleNote(customer, choice.own, choice.held);
  const thicknesses = Array.from(new Set(inStore.filter((s) => !kind || kindOf(s.material) === kind).map((s) => String(f(s, 'thickness_mm'))))).sort((a, b) => Number(a) - Number(b));
  // reusable left-over pieces are listed first, so they are used up before a new full sheet is cut
  const options = inStore
    .filter((s) => (!kind || kindOf(s.material) === kind) && (!thk || String(f(s, 'thickness_mm')) === thk))
    .map((s) => ({ value: String(s.id), label: sheetLabel(s), reusable: !!f(s, 'is_offcut') }));
  const reusable = options.filter((o) => o.reusable).length;
  const chip = (on: boolean) => `px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${on ? 'bg-crm-brand-700 text-white border-transparent' : 'bg-white border-slate-200'}`;

  return (
    <FormModal title={`Start cutting — ${f(part, 'part_no')} ${f(part, 'part_name')}`} onClose={onClose}
      onSave={() => api.post(`${NEST}/parts/${part.id}/start/`, { sheetId, sheets: count, quantity, remarks })}>
      <div className="sm:col-span-2 lg:col-span-3 text-xs p-3 rounded-xl bg-amber-50 border border-amber-200">
        After saving, this goes to the senior / admin for approval. Cutting can be marked done only after it is approved.
        The sheet is taken out of the store now (it is put back if you change it).
      </div>
      <div>
        <span className={labelCls}>Sheet type</span>
        <div className="flex gap-1.5">
          {[['', 'All'], ['MS', 'MS'], ['SS', 'SS']].map(([k, l]) => (
            <button key={k} type="button" className={chip(kind === k)} onClick={() => { setKind(k); setThk(''); setSheetId(''); }}>{l}</button>
          ))}
        </div>
      </div>
      <Field label="Thickness">
        <select className={inputCls} value={thk} onChange={(e) => { setThk(e.target.value); setSheetId(''); }}>
          <option value="">All thicknesses</option>
          {/* the part's own thickness stays shown even when no such sheet is in the store (it was hidden behind "All") */}
          {thk && !thicknesses.includes(thk) && <option value={thk}>{thk} mm — none in store</option>}
          {thicknesses.map((t) => <option key={t} value={t}>{t} mm</option>)}
        </select>
        {thk && !thicknesses.includes(thk) && (
          <p className="text-[11px] text-amber-700 mt-1">
            No {thk} mm sheet in the store.{' '}
            <button type="button" className="underline font-semibold cursor-pointer" onClick={() => { setThk(''); setSheetId(''); }}>Show all thicknesses</button>
          </p>
        )}
      </Field>
      <div>
        <span className={labelCls}>Sheet from store *</span>
        <SearchableSelect placeholder="Type sheet no., size…" value={sheetId} onChange={setSheetId} options={options} />
        {note && <p className="text-[11px] text-violet-700 mt-1">{note}</p>}
        {reusable > 0 && <p className="text-[11px] text-emerald-700 mt-1">{reusable} reusable left-over piece(s) fit: use them first if the part fits.</p>}
        {!options.length && <p className="text-[11px] text-amber-700 mt-1">No such sheet in the store. Change the type / thickness, or add sheets in the Sheet Store.</p>}
      </div>
      <Field label="Number of sheets *"><NumInput className={inputCls} type="number" min={1} value={count} onChange={(e) => setCount(e.target.value)} /></Field>
      <Field label={`Pieces to cut (${left} left) *`}><NumInput className={inputCls} type="number" min={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} /></Field>
      <Field label="Remarks"><input className={inputCls} value={remarks} onChange={(e) => setRemarks(e.target.value)} /></Field>
    </FormModal>
  );
}

function RejectWork({ work, onClose }: { work: any; onClose: () => void }) {
  const [reason, setReason] = useState('');
  return (
    <FormModal title={`Reject — ${work.number}`} onClose={onClose} onSave={() => api.post(`${NEST}/works/${work.id}/reject/`, { reason })}>
      <Field label="Why is it rejected? *" wide><input className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
    </FormModal>
  );
}


/** Done ✓: how many pieces are cut, and what goes back into the store (unused sheets, reusable left-over pieces). */
function DoneCutting({ part, onClose }: { part: any; onClose: () => void }) {
  const w = f(part, 'open_work');
  const left = w.quantity - Number(f(w, 'done_qty') || 0);
  const [quantity, setQuantity] = useState(String(left));
  const [returned, setReturned] = useState('');
  const blank = { lengthMm: '', widthMm: '', quantity: '' };
  const [pieces, setPieces] = useState([blank]);
  const set = (i: number, k: keyof typeof blank, v: string) => setPieces((rows) => rows.map((r, n) => (n === i ? { ...r, [k]: v } : r)));

  return (
    <FormModal title={`Done — ${f(part, 'part_no')} ${f(part, 'part_name')}`} onClose={onClose}
      onSave={() => api.post(`${NEST}/works/${w.id}/done/`, { quantity, returned, offcuts: pieces })}>
      <Field label={`Pieces cut (${left} left) *`}><NumInput className={inputCls} type="number" min={1} max={left} value={quantity} onChange={(e) => setQuantity(e.target.value)} /></Field>
      <Field label="Unused full sheets to put back"><NumInput className={inputCls} type="number" min={0} value={returned} onChange={(e) => setReturned(e.target.value)} placeholder="0" /></Field>
      <div className="text-[11px] text-slate-500 self-end">Sheet on the machine: {w.sheets?.join(', ') || '—'}</div>

      <div className="sm:col-span-2 lg:col-span-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
          <Recycle className="w-4 h-4" /> Reusable left-over pieces
        </div>
        <p className="text-[11px] text-slate-600">
          Pieces left after cutting that can be used again. Each one goes into the Sheet Store as reusable stock
          (same material and thickness) and can be picked for the next work. Leave it empty if nothing is left.
        </p>
        {pieces.map((r, i) => (
          <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 items-end">
            <Field label="Length (mm)"><NumInput className={inputCls} type="number" min={0} step="any" value={r.lengthMm} onChange={(e) => set(i, 'lengthMm', e.target.value)} /></Field>
            <Field label="Width (mm)"><NumInput className={inputCls} type="number" min={0} step="any" value={r.widthMm} onChange={(e) => set(i, 'widthMm', e.target.value)} /></Field>
            <Field label="Pieces"><NumInput className={inputCls} type="number" min={0} value={r.quantity} onChange={(e) => set(i, 'quantity', e.target.value)} /></Field>
            <button type="button" className={btnGhost} aria-label="Remove row" title="Remove row" disabled={pieces.length === 1}
              onClick={() => setPieces((rows) => rows.filter((_, n) => n !== i))}><Trash2 className="w-3.5 h-3.5" /></button>
          </div>
        ))}
        <button type="button" className={btnGhost} onClick={() => setPieces((rows) => [...rows, blank])}><Plus className="w-3.5 h-3.5" /> Another size</button>
      </div>
    </FormModal>
  );
}
