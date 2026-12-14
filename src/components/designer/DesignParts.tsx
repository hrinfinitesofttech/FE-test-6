'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Loader2, RefreshCw, Trash2, Upload, UploadCloud, X } from 'lucide-react';
import { api } from '../../lib/apiClient';
import { uploadDesignFile } from '../../lib/designFiles';
import { toast } from '../../context/ToastContext';
import { ERPModal } from '../ui/ERPModal';
import { btnGhost, btnPrimary, errText, inputCls } from '../shared/ui';
import { f, NEST, nestGet } from '../shared/nesting';
import { PART_STATUS, PartStatus } from '../shared/partStatus';

const sizeText = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** What a CAD file name usually tells: "... PART NO -1 THK -3MM QTY -2 SS304 ..." */
export function guessFromFileName(fileName: string) {
  const base = fileName.replace(/\.[^.]+$/, '');
  const partNo = base.match(/PART\s*NO\.?\s*[-:#]?\s*([A-Z0-9][\w./]*)/i)?.[1] || '';
  const thickness = base.match(/(?:THK|THICK(?:NESS)?)\s*[-:]?\s*(\d+(?:\.\d+)?)\s*(?:MM)?/i)?.[1] || '';
  const quantity = base.match(/QTY\s*[-:]?\s*(\d+)/i)?.[1] || '1';
  const material = (base.match(/\b(SS\s?-?\s?3(?:04|16)L?|SS\s?-?\s?202|MS|GI|CRC|HRC|ALUMINI?UM|AL)\b/i)?.[1] || '').toUpperCase().replace(/^SS\s?-?\s?/, 'SS ');
  return { partNo, partName: base.trim(), thickness, quantity, material };
}

type Row = { key: string; file: File; partNo: string; partName: string; material: string; thickness: string; quantity: string };

/** All parts of one design job: each part has its own drawing, and shows how far Nesting has cut it. */
export function DesignParts({ job, onClose }: { job: { id: string; designJobNumber?: string; productName?: string; projectNumber?: string; customerName?: string }; onClose: () => void }) {
  const [parts, setParts] = useState<any[] | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const pickRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const [replacing, setReplacing] = useState<any>(null);

  const load = useCallback(async () => {
    try {
      const data: any = await nestGet(`parts/?design_job_id=${encodeURIComponent(job.id)}`);
      setParts(data?.items || []);
    } catch (e: any) {
      setParts([]);
      toast.error(errText(e, 'Could not load the parts'));
    }
  }, [job.id]);
  useEffect(() => { load(); }, [load]);

  const addFiles = (files: FileList | File[]) => {
    const list = Array.from(files);
    setRows((old) => [...old, ...list.map((file, i) => {
      const g = guessFromFileName(file.name);
      return { key: `${Date.now()}-${old.length + i}`, file, partNo: g.partNo, partName: g.partName, material: g.material, thickness: g.thickness, quantity: g.quantity };
    })]);
  };
  const setRow = (key: string, field: keyof Row, value: string) => setRows((r) => r.map((x) => (x.key === key ? { ...x, [field]: value } : x)));

  /** Files go up in small groups and each group is saved at once, so a dropped connection loses little. */
  const save = async () => {
    const bad = rows.find((r) => !r.partName.trim() || !(Number(r.quantity) >= 1));
    if (bad) { toast.error(`Fill the part name and quantity of ${bad.file.name}`); return; }
    const total = rows.length;
    setProgress({ done: 0, total });
    let left = [...rows];
    try {
      while (left.length) {
        const group = left.slice(0, 10);
        const uploaded = [];
        for (const r of group) {
          const url = await uploadDesignFile(r.file, r.file.name, job.designJobNumber || job.id);
          uploaded.push({
            partNo: r.partNo.trim(), partName: r.partName.trim(), material: r.material.trim(),
            thicknessMm: r.thickness === '' ? null : r.thickness, quantity: r.quantity,
            fileName: r.file.name, fileUrl: url, fileSize: sizeText(r.file.size),
          });
        }
        await api.post(`${NEST}/parts/`, { designJobId: job.id, parts: uploaded });
        left = left.slice(group.length);
        setRows(left);
        setProgress({ done: total - left.length, total });
      }
      toast.success(`${total} part(s) uploaded. Nesting can see them now.`);
    } catch (e: any) {
      toast.error(errText(e, 'Upload stopped. The parts still listed below were not saved.'));
    } finally {
      setProgress(null);
      load();
    }
  };

  const replace = async (file: File) => {
    const part = replacing;
    setReplacing(null);
    if (!part) return;
    try {
      const url = await uploadDesignFile(file, file.name, job.designJobNumber || job.id);
      await api.patch(`${NEST}/parts/${part.id}/`, { fileUrl: url, fileName: file.name, fileSize: sizeText(file.size) });
      toast.success(`New drawing saved for ${f(part, 'part_no')}`);
      load();
    } catch (e: any) {
      toast.error(errText(e));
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

  const count = (s: PartStatus) => (parts || []).filter((p) => p.status === s).length;
  const busy = !!progress;

  return (
    <ERPModal isOpen onClose={() => !busy && onClose()} size="5xl" backdropDismiss={false}
      title={`Parts — ${job.designJobNumber || job.id}`}
      subtitle={[job.projectNumber, job.productName, job.customerName].filter(Boolean).join(' · ')}
      footer={<div className="flex justify-end gap-2"><button className={btnGhost} disabled={busy} onClick={onClose}>Close</button></div>}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold">{(parts || []).length} part(s)</span>
          {(Object.keys(PART_STATUS) as PartStatus[]).map((s) => (
            <span key={s} className={`px-2 py-0.5 rounded-lg border font-semibold ${PART_STATUS[s].cls}`}>{PART_STATUS[s].label}: {count(s)}</span>
          ))}
          <button className={`${btnGhost} ml-auto`} onClick={load}><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
        </div>

        {/* ───── add parts ───── */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files); }}
          onClick={() => !busy && pickRef.current?.click()}
          className={`p-5 border-2 border-dashed rounded-2xl flex flex-col items-center gap-1 text-center cursor-pointer ${dragging ? 'border-crm-brand-600 bg-crm-brand-50' : 'border-slate-300 bg-slate-50 hover:bg-white'}`}>
          <input ref={pickRef} type="file" multiple className="hidden" accept=".dxf,.dwg,.pdf,.step,.stp,image/*"
            onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ''; }} />
          <UploadCloud className="w-6 h-6 text-crm-brand-700" />
          <span className="text-xs font-bold">Drop the part drawings here, or click to pick them (many at once)</span>
          <span className="text-[11px] text-slate-500">One file = one part. Part no., thickness, quantity and material are read from the file name when it has them (e.g. “PART NO -1 THK -3MM QTY -2 SS304”).</span>
        </div>

        {rows.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold">New parts to upload ({rows.length})</span>
              <div className="flex gap-2">
                <button className={btnGhost} disabled={busy} onClick={() => setRows([])}>Clear</button>
                <button className={btnPrimary} disabled={busy} onClick={save}>
                  {busy ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Uploading {progress!.done} / {progress!.total}</> : <><Upload className="w-3.5 h-3.5" /> Upload {rows.length} part(s)</>}
                </button>
              </div>
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-[45vh]">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 sticky top-0 z-10"><tr className="[&_th]:p-2 [&_th]:text-left">
                  <th>File</th><th>Part no. (blank = auto)</th><th>Part name *</th><th>Material</th><th>Thickness mm</th><th>Qty *</th><th></th>
                </tr></thead>
                <tbody className="divide-y divide-slate-100 [&_td]:p-1.5">
                  {rows.map((r) => (
                    <tr key={r.key}>
                      <td className="max-w-[200px] truncate" title={r.file.name}>{r.file.name}</td>
                      <td><input className={`${inputCls} w-24`} value={r.partNo} onChange={(e) => setRow(r.key, 'partNo', e.target.value)} /></td>
                      <td><input className={`${inputCls} min-w-[200px]`} value={r.partName} onChange={(e) => setRow(r.key, 'partName', e.target.value)} /></td>
                      <td><input className={`${inputCls} w-24`} value={r.material} onChange={(e) => setRow(r.key, 'material', e.target.value)} placeholder="SS 304" /></td>
                      <td><input className={`${inputCls} w-20`} type="number" min={0} step="any" value={r.thickness} onChange={(e) => setRow(r.key, 'thickness', e.target.value)} /></td>
                      <td><input className={`${inputCls} w-16`} type="number" min={1} value={r.quantity} onChange={(e) => setRow(r.key, 'quantity', e.target.value)} /></td>
                      <td><button className={btnGhost} disabled={busy} onClick={() => setRows((x) => x.filter((y) => y.key !== r.key))} aria-label="Remove"><X className="w-3.5 h-3.5" /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ───── uploaded parts ───── */}
        <input ref={replaceRef} type="file" className="hidden" accept=".dxf,.dwg,.pdf,.step,.stp,image/*"
          onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) replace(file); }} />
        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-xs">
            <thead className="bg-slate-50"><tr className="[&_th]:p-2 [&_th]:text-left">
              <th>Part no.</th><th>Part name</th><th>Material</th><th>Thk</th><th>Qty</th><th>Drawing</th><th>Nesting / cutting</th><th></th>
            </tr></thead>
            <tbody className="divide-y divide-slate-100 [&_td]:p-2">
              {parts === null && <tr><td colSpan={8} className="text-center text-slate-500"><Loader2 className="w-4 h-4 animate-spin inline" /></td></tr>}
              {parts?.length === 0 && <tr><td colSpan={8} className="text-center text-slate-500 py-6">No part uploaded yet.</td></tr>}
              {parts?.map((p) => {
                const st = PART_STATUS[p.status as PartStatus] || PART_STATUS.ready;
                return (
                  <tr key={p.id}>
                    <td className="font-bold">{f(p, 'part_no')}</td>
                    <td>{f(p, 'part_name')}</td>
                    <td>{p.material || '—'}</td>
                    <td>{f(p, 'thickness_mm') ?? '—'}</td>
                    <td>{p.quantity}</td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <span className="truncate max-w-[180px]" title={f(p, 'file_name')}>{f(p, 'file_name') || '—'}</span>
                        {p.revision > 0 && <span className="text-[10px] font-bold text-amber-700">R{p.revision}</span>}
                        {f(p, 'file_url') && <a className={btnGhost} href={f(p, 'file_url')} download={f(p, 'file_name')} title="Download" aria-label="Download"><Download className="w-3.5 h-3.5" /></a>}
                        <button className={btnGhost} onClick={() => { setReplacing(p); replaceRef.current?.click(); }} title="Upload a new drawing (new revision)">New drawing</button>
                      </div>
                    </td>
                    <td><span className={`px-2 py-0.5 rounded-lg border font-semibold ${st.cls}`}>{st.label}</span>
                      <span className="text-slate-500 ml-1">{f(p, 'cut_qty')} / {p.quantity} cut</span></td>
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
