'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ClipboardPaste, Download, FileArchive, Loader2, Plus, RefreshCw, Save, Search, Trash2, Upload, UploadCloud, X } from 'lucide-react';
import { api } from '../../lib/apiClient';
import { limited, uploadDesignFile, UPLOADS_AT_ONCE } from '../../lib/designFiles';
import { isZip, readZip } from '../../lib/zip';
import { toast } from '../../context/ToastContext';
import { ERPModal } from '../ui/ERPModal';
import { btnGhost, btnPrimary, errText, inputCls, ProgressBar } from '../shared/ui';
import { f, NEST, nestGet } from '../shared/nesting';
import { PART_STATUS, PartStatus } from '../shared/partStatus';

const sizeText = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const DRAWINGS = '.dxf,.dwg,.pdf,.step,.stp,.igs,.iges,image/*';
const DRAWING_FILE = /\.(dxf|dwg|pdf|step|stp|igs|iges|png|jpe?g|webp|bmp|tiff?)$/i;

const PART_NO = /PART\s*NO\.?\s*[-:#]?\s*([A-Z0-9][\w./]*)/i;
const THICKNESS = /(?:THK|THICK(?:NESS)?)\s*[-:]?\s*(\d+(?:\.\d+)?)\s*(?:MM)?/i;
const THICKNESS_MM = /(?<![A-Z0-9])(\d+(?:\.\d+)?)\s*MM\b/i;
const QUANTITY = /QTY\s*[-:]?\s*(\d+)/i;
const QUANTITY_UNIT = /(?<![A-Z0-9])(\d+)\s*(?:NOS?|PCS?|PIECES?)\b/i;
const QUANTITY_X = /(?<![A-Z0-9])(?:X\s*(\d+)|(\d+)\s*X)(?![A-Z0-9])/i;
const MATERIAL = /\b(SS\s?-?\s?3(?:04|16)L?|SS\s?-?\s?202|MS|GI|CRC|HRC|ALUMINI?UM|AL)\b/i;

/**
 * What a CAD file name usually tells: "PART NO -1 THK -3MM QTY -2 SS304 SIDE PLATE", "P-012 Side plate 8mm 4pcs MS",
 * "P-101 Side Plate 8 4 MS", "12 - Side plate" or "12_side_plate".
 * What is left after the part no., thickness, qty and material is the name.
 */
export function guessFromFileName(fileName: string) {
  const base = fileName.replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '').replace(/_+/g, ' ').trim();
  let partNo = base.match(PART_NO)?.[1] || '';
  let thickness = base.match(THICKNESS)?.[1] || '';
  let quantity = base.match(QUANTITY)?.[1] || '';
  const material = (base.match(MATERIAL)?.[1] || '').toUpperCase().replace(/^SS\s?-?\s?/, 'SS ');
  let name = base.replace(PART_NO, ' ').replace(THICKNESS, ' ').replace(QUANTITY, ' ').replace(MATERIAL, ' ');

  if (!thickness) {
    const mmMatch = name.match(THICKNESS_MM);
    if (mmMatch) {
      thickness = mmMatch[1];
      name = name.replace(THICKNESS_MM, ' ');
    }
  }
  if (!quantity) {
    const qUnit = name.match(QUANTITY_UNIT);
    if (qUnit) {
      quantity = qUnit[1];
      name = name.replace(QUANTITY_UNIT, ' ');
    } else {
      const qX = name.match(QUANTITY_X);
      if (qX) {
        quantity = qX[1] || qX[2] || '';
        name = name.replace(QUANTITY_X, ' ');
      }
    }
  }
  if (!partNo) {
    const lead = name.match(/^\s*((?:P(?:ART)?\s*[-.]?\s*)?\d+[A-Z]?)(?:\s*[-.)]\s*|\s+)(.*)$/i);
    if (lead) { partNo = lead[1].replace(/\s+/g, '').toUpperCase(); name = lead[2]; }
  }
  // Fallback for bare "<thickness> <qty>" numbers at the end (e.g. "P-101 Side Plate 8 4 MS.png" or "Bottom Plate 6 2 SS304.png")
  if (!thickness && !quantity) {
    const pair = name.match(/^(.*?)\s+(\d+(?:\.\d+)?)\s+(\d+)\s*$/);
    if (pair && Number(pair[2]) > 0 && Number(pair[2]) <= 200 && Number(pair[3]) >= 1) {
      name = pair[1];
      thickness = pair[2];
      quantity = pair[3];
    }
  }
  name = name.replace(/\s*[-,]+\s*(?=[-,]|$)/g, ' ').replace(/^[\s\-,.]+|[\s\-,.]+$/g, '').replace(/\s{2,}/g, ' ');
  return { partNo, partName: name || base, thickness, quantity: quantity || '1', material };
}

const sameNo = (a?: string, b?: string) => !!a && !!b && a.replace(/\s+/g, '').toUpperCase() === b.replace(/\s+/g, '').toUpperCase();

/** A part being added: the drawing is optional, it can be uploaded later against the part. */
type Row = { key: string; file: File | null; partNo: string; partName: string; material: string; thickness: string; quantity: string; attachTo?: any };
let rowSeq = 0;
const newRow = (v: Partial<Row> = {}): Row => ({ key: `r${++rowSeq}`, file: null, partNo: '', partName: '', material: '', thickness: '', quantity: '1', ...v });
const isBlank = (r: Row) => !r.file && !r.partNo.trim() && !r.partName.trim();

/** Excel / sheet rows pasted as text: Part no. | Part name | Material | Thickness | Qty (tab or comma separated). */
function rowsFromPaste(text: string): Row[] {
  return text.split(/\r?\n/).map((line) => line.split(line.includes('\t') ? '\t' : ',').map((c) => c.trim()))
    .filter((c) => c.some(Boolean))
    .filter((c) => !/part\s*(no|name)/i.test(c.join(' ')))           // the header row, if copied
    .map(([partNo = '', partName = '', material = '', thickness = '', quantity = '']) =>
      newRow({ partNo, partName: partName || partNo, material, thickness: thickness.replace(/mm$/i, '').trim(), quantity: quantity || '1' }));
}

type View = 'all' | 'pending' | 'uploaded';
const hasDrawing = (p: any) => !!f(p, 'file_url');

/**
 * All parts of one design job (one project / machine can have hundreds): list the parts first, then upload the
 * drawing of each one. A part reaches Nesting as soon as its drawing is uploaded, and shows how far it is cut.
 */
export function DesignParts({ job, onClose }: { job: { id: string; designJobNumber?: string; productName?: string; projectNumber?: string; customerName?: string }; onClose: () => void }) {
  const [parts, setParts] = useState<any[] | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [view, setView] = useState<View>('all');
  const [query, setQuery] = useState('');
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  const pickRef = useRef<HTMLInputElement>(null);
  const rowFileRef = useRef<HTMLInputElement>(null);
  const partFileRef = useRef<HTMLInputElement>(null);
  const rowForFile = useRef('');
  const partForFile = useRef<any>(null);
  const jobKey = job.designJobNumber || job.id;

  const load = useCallback(async () => {
    try {
      const data: any = await nestGet(`parts/?design_job_id=${encodeURIComponent(job.id)}&pending=1`);
      setParts(data?.items || []);
    } catch (e: any) {
      setParts([]);
      toast.error(errText(e, 'Could not load the parts'));
    }
  }, [job.id]);
  useEffect(() => { load(); }, [load]);

  const all = useMemo(() => parts || [], [parts]);
  const uploaded = all.filter(hasDrawing).length;
  const pending = all.length - uploaded;
  const percent = all.length ? Math.round((uploaded / all.length) * 100) : 0;
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((p) => (view === 'all' || (view === 'pending') === !hasDrawing(p))
      && (!q || [f(p, 'part_no'), f(p, 'part_name'), p.material, f(p, 'file_name')].some((x) => String(x || '').toLowerCase().includes(q))));
  }, [all, view, query]);

  // ───── new parts ─────
  const addRows = (list: Row[]) => setRows((old) => [...old.filter((r) => !isBlank(r)), ...list]);
  const [reading, setReading] = useState(false);
  /** Drawings and zips of drawings: each drawing becomes a part, or the new drawing of a part already listed. */
  const addFiles = async (picked: FileList | File[]) => {
    const files: File[] = [];
    let skipped = 0, zips = 0;
    setReading(true);
    try {
      for (const file of Array.from(picked)) {
        if (!isZip(file)) { if (DRAWING_FILE.test(file.name)) files.push(file); else skipped++; continue; }
        zips++;
        const inside = await readZip(file);
        for (const { path, file: f2 } of inside) {
          if (/(^|\/)(__MACOSX|\.)/.test(path) || /^thumbs\.db$/i.test(f2.name)) continue;
          if (DRAWING_FILE.test(f2.name)) files.push(f2); else skipped++;
        }
      }
    } catch (e: any) {
      toast.error(e?.message || 'Could not open the zip');
    } finally {
      setReading(false);
    }
    files.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
    if (!files.length) { if (zips || skipped) toast.error('No drawing found (DXF, DWG, PDF, STEP or image).'); return; }
    addRows(files.map((file) => {
      const g = guessFromFileName(file.name);
      const attachTo = g.partNo ? all.find((p) => sameNo(f(p, 'part_no'), g.partNo)) : undefined;
      return newRow({ file, partNo: g.partNo, partName: attachTo ? f(attachTo, 'part_name') : g.partName, material: g.material, thickness: g.thickness, quantity: g.quantity, attachTo });
    }));
    const attached = files.filter((file) => { const n = guessFromFileName(file.name).partNo; return n && all.some((p) => sameNo(f(p, 'part_no'), n)); }).length;
    toast.success(`${files.length} drawing(s) read${zips ? ` from ${zips} zip file(s)` : ''}: ${files.length - attached} new part(s)`
      + `${attached ? `, ${attached} for parts already listed` : ''}${skipped ? ` · ${skipped} other file(s) left out` : ''}. Check and press Save.`);
  };
  const setRow = (key: string, field: keyof Row, value: any) => setRows((r) => r.map((x) => (x.key === key ? { ...x, [field]: value } : x)));
  const filled = rows.filter((r) => !isBlank(r));

  /**
   * Drawings go up several at a time; the new parts are saved in groups of 10, in list order, as soon as the drawings of
   * a group are up, so a dropped connection loses little and the parts keep their order.
   */
  const save = async () => {
    const bad = filled.find((r) => !(r.partName.trim() || r.partNo.trim()) || !(Number(r.quantity) >= 1));
    if (bad) { toast.error(`Fill the part name and quantity of ${bad.file?.name || bad.partNo || 'every row'}`); return; }
    const nos = filled.filter((r) => !r.attachTo && r.partNo.trim()).map((r) => r.partNo.trim().toUpperCase());
    const twice = nos.find((n, i) => nos.indexOf(n) !== i);
    if (twice) { toast.error(`Part no. ${twice} is in the list twice. Change one of them, or clear it to number it automatically.`); return; }
    const taken = filled.find((r) => (r.attachTo && !r.file) || (!r.attachTo && all.some((p) => sameNo(f(p, 'part_no'), r.partNo))));
    if (taken) { toast.error(`Part no. ${taken.partNo} is already in this project. Change it, or clear it to number it automatically.`); return; }
    const total = filled.length;
    setProgress({ done: 0, total });
    let done = 0, over = false;                       // after a failure, uploads still running must not show progress again
    const tick = () => { if (!over) setProgress({ done: ++done, total }); };
    const saved = (keys: string[]) => setRows((old) => old.filter((x) => !keys.includes(x.key)));
    const run = limited(UPLOADS_AT_ONCE);
    try {
      // drawings for parts already listed: each one is saved on that part (first drawing, or a new revision)
      const attached = filled.filter((r) => r.attachTo && r.file).map((r) => run(async () => {
        const url = await uploadDesignFile(r.file!, r.file!.name, jobKey);
        await api.patch(`${NEST}/parts/${r.attachTo.id}/`, { fileUrl: url, fileName: r.file!.name, fileSize: sizeText(r.file!.size) });
        saved([r.key]);
        tick();
      }));
      const fresh = filled.filter((r) => !r.attachTo);
      const urls = fresh.map((r) => (r.file ? run(() => uploadDesignFile(r.file!, r.file!.name, jobKey)).then((url) => { tick(); return url; }) : Promise.resolve('')));
      [...attached, ...urls].forEach((p) => p.catch(() => undefined));   // the first failure is reported below
      for (let i = 0; i < fresh.length; i += 10) {
        const group = fresh.slice(i, i + 10);
        const got = await Promise.all(urls.slice(i, i + 10));
        await api.post(`${NEST}/parts/`, {
          designJobId: job.id,
          parts: group.map((r, j) => ({
            partNo: r.partNo.trim(), partName: (r.partName || r.partNo).trim(), material: r.material.trim(),
            thicknessMm: r.thickness === '' ? null : r.thickness, quantity: r.quantity,
            fileName: r.file?.name || '', fileUrl: got[j], fileSize: r.file ? sizeText(r.file.size) : '',
          })),
        });
        saved(group.map((r) => r.key));
        group.filter((r) => !r.file).forEach(tick);
      }
      await Promise.all(attached);
      toast.success(`${total} part(s) saved. Parts with a drawing go to Nesting now.`);
    } catch (e: any) {
      run.stop();
      toast.error(errText(e, 'Saving stopped. The parts still listed above were not saved.'));
    } finally {
      over = true;
      setProgress(null);
      load();
    }
  };

  // ───── drawing of a saved part ─────
  const uploadFor = async (part: any, file: File) => {
    setUploadingId(part.id);
    try {
      const url = await uploadDesignFile(file, file.name, jobKey);
      await api.patch(`${NEST}/parts/${part.id}/`, { fileUrl: url, fileName: file.name, fileSize: sizeText(file.size) });
      toast.success(hasDrawing(part) ? `New drawing saved for ${f(part, 'part_no')}` : `${f(part, 'part_no')} uploaded. Nesting can cut it now.`);
      load();
    } catch (e: any) {
      toast.error(errText(e));
    } finally {
      setUploadingId(null);
    }
  };

  const remove = async (part: any) => {
    if (!window.confirm(`Delete part ${f(part, 'part_no')} ${f(part, 'part_name')}?`)) return;
    try {
      await api.delete(`${NEST}/parts/${part.id}/`);
      load();
    } catch (e: any) {
      toast.error(errText(e));
    }
  };

  const busy = !!progress;
  const tab = (on: boolean) => `h-8 px-2.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${on ? 'bg-white text-crm-brand-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`;

  return (
    <ERPModal isOpen onClose={() => !busy && onClose()} size="5xl" backdropDismiss={false}
      title={`Parts — ${job.projectNumber || jobKey}`}
      subtitle={[jobKey, job.productName, job.customerName].filter(Boolean).join(' · ')}
      footer={<div className="flex justify-end gap-2"><button className={btnGhost} disabled={busy} onClick={onClose}>Close</button></div>}>
      <div className="space-y-4">
        {/* ───── how many parts, how many designs uploaded ───── */}
        <div className="grid grid-cols-3 gap-3">
          {[['Parts to design', all.length, 'text-slate-900'], ['Designs uploaded', uploaded, 'text-emerald-700'], ['Design pending', pending, 'text-amber-700']].map(([label, n, cls]) => (
            <div key={label as string} className="p-3 rounded-xl border border-slate-200 bg-white">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</div>
              <div className={`text-2xl font-black ${cls}`}>{parts === null ? '…' : n}</div>
            </div>
          ))}
        </div>
        <div className="space-y-1">
          <ProgressBar value={percent} tone={percent === 100 ? 'green' : 'brand'} />
          <div className="text-[11px] text-slate-500">{uploaded} of {all.length} design(s) uploaded ({percent}%)</div>
        </div>

        {/* ───── add parts ───── */}
        <div className="rounded-2xl border border-slate-200 p-3 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold mr-auto">Add parts</span>
            <button className={btnGhost} disabled={busy} onClick={() => addRows([newRow()])}><Plus className="w-3.5 h-3.5" /> Add part</button>
            <button className={btnGhost} disabled={busy} onClick={() => addRows(Array.from({ length: 10 }, () => newRow()))}><Plus className="w-3.5 h-3.5" /> 10 rows</button>
            <button className={btnGhost} disabled={busy} onClick={() => setPasting((x) => !x)}><ClipboardPaste className="w-3.5 h-3.5" /> Paste from Excel</button>
            <button className={btnGhost} disabled={busy || reading} onClick={() => pickRef.current?.click()}><UploadCloud className="w-3.5 h-3.5" /> Upload ZIP / drawings</button>
          </div>

          {pasting && (
            <div className="space-y-2">
              <textarea className={`${inputCls} h-28 font-mono`} value={pasteText} onChange={(e) => setPasteText(e.target.value)}
                placeholder={'Copy the rows from Excel and paste here. Columns: Part no. | Part name | Material | Thickness | Qty\nP-001\tSide plate\tSS 304\t3\t2'} />
              <div className="flex gap-2 justify-end">
                <button className={btnGhost} onClick={() => { setPasting(false); setPasteText(''); }}>Cancel</button>
                <button className={btnPrimary} onClick={() => {
                  const list = rowsFromPaste(pasteText);
                  if (!list.length) { toast.error('Nothing to add: paste the rows from Excel.'); return; }
                  addRows(list); setPasting(false); setPasteText('');
                }}>Add {rowsFromPaste(pasteText).length} row(s)</button>
              </div>
            </div>
          )}

          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); addFiles(Array.from(e.dataTransfer.files)); }}
            onClick={() => !busy && !reading && pickRef.current?.click()}
            className={`p-3 border-2 border-dashed rounded-xl flex items-center justify-center gap-2 text-center cursor-pointer ${dragging ? 'border-crm-brand-600 bg-crm-brand-50' : 'border-slate-300 bg-slate-50 hover:bg-white'}`}>
            <input ref={pickRef} type="file" multiple className="hidden" accept={`${DRAWINGS},.zip`}
              onChange={(e) => { if (e.target.files) addFiles(Array.from(e.target.files)); e.target.value = ''; }} />
            {reading ? <Loader2 className="w-5 h-5 text-crm-brand-700 shrink-0 animate-spin" /> : <FileArchive className="w-5 h-5 text-crm-brand-700 shrink-0" />}
            <span className="text-[11px] text-slate-600">
              {reading ? 'Opening the zip…' : <>
                <b>Drop the ZIP from the design program here</b> (or many drawings). One drawing = one part: part no., name, thickness,
                qty and material are read from each file name. New parts are added below the ones already in this project.
                <span className="block text-[10px] text-slate-500 mt-0.5">
                  Example formats: <b>P-101 Side Plate THK-8mm QTY-4 MS.dxf</b> · <b>P-101_Side_Plate_8mm_4pcs_SS304.png</b> · <b>P-101 Side Plate 8 4 MS.png</b> (name, thickness mm, qty, material)
                </span>
              </>}
            </span>
          </div>

          {rows.length > 0 && (
            <div className="space-y-2">
              <input ref={rowFileRef} type="file" className="hidden" accept={DRAWINGS}
                onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) setRow(rowForFile.current, 'file', file); }} />
              <div className="overflow-auto border border-slate-200 rounded-xl max-h-[45vh]">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 sticky top-0 z-10"><tr className="[&_th]:p-2 [&_th]:text-left">
                    <th>#</th><th>Part no. (blank = auto)</th><th>Part name *</th><th>Material</th><th>Thk mm</th><th>Qty *</th><th>Drawing (can be later)</th><th></th>
                  </tr></thead>
                  <tbody className="divide-y divide-slate-100 [&_td]:p-1.5">
                    {rows.map((r, i) => (
                      <tr key={r.key}>
                        <td className="text-slate-400">{i + 1}</td>
                        <td><input className={`${inputCls} w-24`} value={r.partNo} onChange={(e) => setRows((x) => x.map((y) => (y.key === r.key
                          ? { ...y, partNo: e.target.value, attachTo: e.target.value ? all.find((p) => sameNo(f(p, 'part_no'), e.target.value)) : undefined } : y)))} /></td>
                        <td><input className={`${inputCls} min-w-[180px]`} value={r.partName} onChange={(e) => setRow(r.key, 'partName', e.target.value)} /></td>
                        <td><input className={`${inputCls} w-24`} value={r.material} onChange={(e) => setRow(r.key, 'material', e.target.value)} placeholder="SS 304" /></td>
                        <td><input className={`${inputCls} w-16`} type="number" min={0} step="any" value={r.thickness} onChange={(e) => setRow(r.key, 'thickness', e.target.value)} /></td>
                        <td><input className={`${inputCls} w-16`} type="number" min={1} value={r.quantity} onChange={(e) => setRow(r.key, 'quantity', e.target.value)} /></td>
                        <td>
                          {r.file ? (
                            <span className="inline-flex items-center gap-1 max-w-[220px]">
                              {r.attachTo && (
                                <span className="shrink-0 px-1.5 py-0.5 rounded border border-amber-300 bg-amber-50 text-[10px] font-bold text-amber-800"
                                  title={hasDrawing(r.attachTo) ? 'This part already has a drawing: this one becomes its new revision' : 'This part is already listed: the drawing is saved on it'}>
                                  {hasDrawing(r.attachTo) ? 'New revision' : 'Listed part'}
                                </span>
                              )}
                              <span className="truncate" title={r.file.name}>{r.file.name}</span>
                              <button className="text-slate-400 hover:text-rose-600 cursor-pointer" aria-label="Remove drawing" onClick={() => setRow(r.key, 'file', null)}><X className="w-3 h-3" /></button>
                            </span>
                          ) : (
                            <button className={btnGhost} disabled={busy} onClick={() => { rowForFile.current = r.key; rowFileRef.current?.click(); }}><Upload className="w-3.5 h-3.5" /> Choose</button>
                          )}
                        </td>
                        <td><button className={btnGhost} disabled={busy} onClick={() => setRows((x) => x.filter((y) => y.key !== r.key))} aria-label="Remove row"><X className="w-3.5 h-3.5" /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button className={btnGhost} disabled={busy} onClick={() => setRows([])}>Clear</button>
                <button className={btnPrimary} disabled={busy || !filled.length} onClick={save}>
                  {busy ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving {progress!.done} / {progress!.total}</> : <><Save className="w-3.5 h-3.5" /> Save {filled.length} part(s)</>}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ───── the parts of this project ───── */}
        <input ref={partFileRef} type="file" className="hidden" accept={DRAWINGS}
          onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file && partForFile.current) uploadFor(partForFile.current, file); }} />
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-lg" role="group" aria-label="Parts shown">
            {([['all', `All (${all.length})`], ['pending', `Design pending (${pending})`], ['uploaded', `Uploaded (${uploaded})`]] as [View, string][]).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={view === id} className={tab(view === id)} onClick={() => setView(id)}>{label}</button>
            ))}
          </div>
          <div className="relative ml-auto">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className={`${inputCls} pl-8 w-56`} placeholder="Search part no., name…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <button className={btnGhost} onClick={load} aria-label="Refresh" title="Refresh"><RefreshCw className="w-3.5 h-3.5" /></button>
        </div>
        <div className="overflow-auto border border-slate-200 rounded-xl max-h-[60vh]">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 sticky top-0 z-10"><tr className="[&_th]:p-2 [&_th]:text-left">
              <th>Part no.</th><th>Part name</th><th>Material</th><th>Thk</th><th>Qty</th><th>Design</th><th>Nesting / cutting</th><th></th>
            </tr></thead>
            <tbody className="divide-y divide-slate-100 [&_td]:p-2">
              {parts === null && <tr><td colSpan={8} className="text-center text-slate-500"><Loader2 className="w-4 h-4 animate-spin inline" /></td></tr>}
              {parts !== null && shown.length === 0 && (
                <tr><td colSpan={8} className="text-center text-slate-500 py-6">{all.length ? 'No part matches.' : 'No part added yet. Use “Add part”, “Paste from Excel” or drop the drawings above.'}</td></tr>
              )}
              {shown.map((p) => {
                const st = PART_STATUS[p.status as PartStatus] || PART_STATUS.ready;
                const sending = uploadingId === p.id;
                const pick = () => { partForFile.current = p; partFileRef.current?.click(); };
                return (
                  <tr key={p.id} className={hasDrawing(p) ? '' : 'bg-amber-50/40'}>
                    <td className="font-bold whitespace-nowrap">{f(p, 'part_no')}</td>
                    <td>{f(p, 'part_name')}</td>
                    <td>{p.material || '—'}</td>
                    <td>{f(p, 'thickness_mm') ?? '—'}</td>
                    <td>{p.quantity}</td>
                    <td>
                      {hasDrawing(p) ? (
                        <div className="flex items-center gap-1.5">
                          <span className="truncate max-w-[160px]" title={f(p, 'file_name')}>{f(p, 'file_name') || 'Drawing'}</span>
                          {p.revision > 0 && <span className="text-[10px] font-bold text-amber-700">R{p.revision}</span>}
                          <a className={btnGhost} href={f(p, 'file_url')} download={f(p, 'file_name')} title="Download" aria-label="Download"><Download className="w-3.5 h-3.5" /></a>
                          <button className={btnGhost} disabled={sending} onClick={pick} title="Upload a new drawing (new revision)">
                            {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'New drawing'}
                          </button>
                        </div>
                      ) : (
                        <button className={btnPrimary} disabled={sending} onClick={pick}>
                          {sending ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Uploading…</> : <><Upload className="w-3.5 h-3.5" /> Upload design</>}
                        </button>
                      )}
                    </td>
                    <td className="whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-lg border font-semibold ${st.cls}`}>{st.label}</span>
                      {hasDrawing(p) && <span className="text-slate-500 ml-1">{f(p, 'cut_qty')} / {p.quantity} cut</span>}
                    </td>
                    <td>{!p.works?.length && <button className={btnGhost} onClick={() => remove(p)} title="Delete" aria-label="Delete"><Trash2 className="w-3.5 h-3.5 text-rose-600" /></button>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </ERPModal>
  );
}
