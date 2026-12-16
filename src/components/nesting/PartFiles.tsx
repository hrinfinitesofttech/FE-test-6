'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, ClipboardPaste, Download, Eye, FileText, Image as ImageIcon, Loader2, ShieldCheck, Trash2, Upload, X } from 'lucide-react';
import { api } from '../../lib/apiClient';
import { uploadDesignFile } from '../../lib/designFiles';
import { toast } from '../../context/ToastContext';
import { ERPModal } from '../ui/ERPModal';
import { DxfViewer } from '../designer/DxfViewer';
import { btnGhost, btnPrimary, errText } from '../shared/ui';
import { f, NEST } from '../shared/nesting';

/** Pictures, PDF and DXF / DWG: what can be added to a part for the approver to check. */
export const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,image/bmp,.png,.jpg,.jpeg,.webp,.gif,.bmp,.pdf,.dxf,.dwg';
const ALLOWED = /\.(png|jpe?g|webp|gif|bmp|pdf|dxf|dwg)$/i;
const MAX_MB = 25;

const sizeText = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export type FileKind = 'image' | 'dxf' | 'pdf' | 'other';
export const fileKind = (name = '', url = ''): FileKind => (
  /\.(png|jpe?g|webp|gif|bmp)$/i.test(name) || url.startsWith('data:image') ? 'image'
    : /\.dxf$/i.test(name) ? 'dxf' : /\.pdf$/i.test(name) ? 'pdf' : 'other');

export type ShownFile = { name: string; url: string; note?: string };

/** The part's own drawing first, then the images added in Cutting Work. */
export const filesOf = (p: any): ShownFile[] => [
  ...(f(p, 'file_url') ? [{ name: f(p, 'file_name') || 'Drawing', url: f(p, 'file_url'), note: 'Drawing from Design' }] : []),
  ...((p?.images || []) as any[]).map((i) => ({ name: f(i, 'file_name'), url: f(i, 'file_url'), note: `Added by ${f(i, 'uploaded_by') || '—'}` })),
];

/** Name for a picture pasted from the clipboard: P-005-image-3.png */
const pastedName = (part: any, blob: Blob, n: number) => {
  const ext = (blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg').replace(/[^a-z0-9]/gi, '') || 'png';
  return `${String(f(part, 'part_no') || 'part').replace(/[^\w.-]+/g, '-')}-image-${n}.${ext}`;
};

/** Upload a file and add it to the part. Returns the part as the server sends it back (with its images). */
export async function addPartImage(part: any, file: Blob, name: string): Promise<any> {
  if (!ALLOWED.test(name)) throw new Error(`${name}: add a picture (PNG, JPG), a PDF or a DXF / DWG file.`);
  if (file.size > MAX_MB * 1048576) throw new Error(`${name} is bigger than ${MAX_MB} MB.`);
  const url = await uploadDesignFile(file, name, String(f(part, 'design_job_id') || ''));
  return api.post(`${NEST}/parts/${part.id}/images/`, { fileUrl: url, fileName: name, fileSize: sizeText(file.size) });
}

/** Files on the clipboard (a copied picture, or files copied in the file explorer). */
const filesFromClipboard = (data: DataTransfer | null): File[] => {
  if (!data) return [];
  const out: File[] = [];
  Array.from(data.files || []).forEach((file) => out.push(file));
  if (!out.length) {
    Array.from(data.items || []).forEach((it) => {
      if (it.kind === 'file') { const file = it.getAsFile(); if (file) out.push(file); }
    });
  }
  return out;
};

/** One file shown big: picture, DXF drawing, or a PDF / DWG to download. */
export function FileView({ file }: { file: ShownFile }) {
  const kind = fileKind(file.name, file.url);
  if (kind === 'image') return <img src={file.url} alt={file.name} className="max-w-full max-h-[62vh] mx-auto rounded-lg border border-slate-200 bg-white" />;
  if (kind === 'dxf') return <DxfViewer url={file.url} name={file.name} />;
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-600">
      <FileText className="w-10 h-10 text-slate-400" />
      <b>{file.name}</b>
      <span>{kind === 'pdf' ? 'PDF file: download it to see it.' : 'This file cannot be shown here: download it to see it.'}</span>
      <a className={btnPrimary} href={file.url} download={file.name}><Download className="w-3.5 h-3.5" /> Download</a>
    </div>
  );
}

/** A small tile: the picture itself, or an icon with the file type. */
function Thumb({ file, active, onClick }: { file: ShownFile; active?: boolean; onClick: () => void }) {
  const kind = fileKind(file.name, file.url);
  return (
    <button type="button" onClick={onClick} title={`${file.name}${file.note ? ` · ${file.note}` : ''}`}
      className={`relative w-24 h-20 rounded-lg border overflow-hidden bg-white flex-shrink-0 cursor-pointer ${active ? 'ring-2 ring-crm-brand-700 border-transparent' : 'border-slate-200 hover:border-crm-brand-400'}`}>
      {kind === 'image'
        ? <img src={file.url} alt={file.name} className="w-full h-full object-cover" loading="lazy" />
        : <span className="w-full h-full flex flex-col items-center justify-center gap-1 text-slate-500">
            <FileText className="w-6 h-6" /><span className="text-[10px] font-bold uppercase">{file.name.split('.').pop()}</span></span>}
      {file.note === 'Drawing from Design' && <span className="absolute left-0 top-0 px-1 rounded-br bg-crm-brand-700 text-white text-[9px] font-bold">DRAWING</span>}
    </button>
  );
}

/**
 * The drawing column of a part: see the drawing / images, download, ⬆ Upload image (picture, PDF, DXF) and 📋 Paste image
 * (copied with Ctrl+C or a screenshot).
 */
export function PartFilesCell({ part, canAdd, onOpen, onChanged }: {
  part: any; canAdd: boolean; onOpen: (part: any, mode?: 'paste') => void; onChanged: () => void;
}) {
  const images = (part.images || []).length;
  const stop = (e: React.MouseEvent) => e.stopPropagation();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const upload = async (list: File[]) => {
    if (!list.length) return;
    setBusy(true);
    let done = 0;
    try {
      for (const file of list) { await addPartImage(part, file, file.name); done += 1; }
      toast.success(`${done} image(s) added to ${f(part, 'part_no')}. The approver sees them with the drawing.`);
    } catch (e: any) {
      toast.error(errText(e, 'The image could not be added'));
    }
    if (done) onChanged();
    setBusy(false);
  };
  return (
    <div className="flex items-center gap-1.5" onClick={stop}>
      <button className={btnGhost} title="See the drawing and images" aria-label="See the drawing and images" onClick={() => onOpen(part)}>
        <Eye className="w-3.5 h-3.5" />
      </button>
      {f(part, 'file_url') && (
        <a className={btnGhost} href={f(part, 'file_url')} download={f(part, 'file_name')} title="Download the drawing" aria-label="Download the drawing">
          <Download className="w-3.5 h-3.5" />
        </a>
      )}
      {images > 0 && (
        <button className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-violet-100 text-violet-800 text-[11px] font-bold cursor-pointer"
          title={`${images} image(s) added for checking`} onClick={() => onOpen(part)}>
          <ImageIcon className="w-3.5 h-3.5" /> {images}
        </button>
      )}
      {canAdd && (
        <>
          <button className={btnGhost} title="Upload image (picture, PDF, DXF)" aria-label="Upload image" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
          </button>
          <input ref={input} type="file" multiple accept={IMAGE_ACCEPT} className="hidden"
            onChange={(e) => { upload(Array.from(e.target.files || [])); e.target.value = ''; }} />
          <button className={btnGhost} title="Paste image (copied picture or screenshot)" aria-label="Paste image" onClick={() => onOpen(part, 'paste')}>
            <ClipboardPaste className="w-3.5 h-3.5" />
          </button>
        </>
      )}
    </div>
  );
}

/**
 * Drawing and images of one part. Add images by Upload, by Paste (Ctrl+V or the Paste button) or by dropping files here.
 * A pasted picture is shown first and added only on "Add".
 */
export function PartFiles({ part: start, title, canAdd, mode, onClose, onChanged }: {
  part: any; title: string; canAdd: boolean; mode?: 'paste'; onClose: () => void; onChanged: () => void;
}) {
  const [part, setPart] = useState<any>(start);
  const files = filesOf(part);
  const [shown, setShown] = useState(0);
  const [pending, setPending] = useState<{ file: File; name: string; preview: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const added = useRef((start.images || []).length);

  const queue = (list: File[], fromPaste: boolean) => {
    const rows: { file: File; name: string; preview: string }[] = [];
    list.forEach((file) => {
      // a pasted screenshot has no real name ("image.png"): it is named after the part
      const own = file.name && file.name !== 'image.png' && ALLOWED.test(file.name);
      if (!own && !file.type.startsWith('image/')) {
        toast.error(`${file.name || 'This file'}: add a picture (PNG, JPG), a PDF or a DXF / DWG file.`);
        return;
      }
      const name = own ? file.name : pastedName(part, file, ++added.current);
      rows.push({ file, name, preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : '' });
    });
    if (!rows.length) return;
    if (fromPaste) setPending((p) => [...p, ...rows]);
    else save(rows);
  };

  const save = async (rows: { file: File; name: string; preview: string }[]) => {
    setBusy(true);
    let last: any = null, done = 0;
    try {
      for (const r of rows) {
        last = await addPartImage(part, r.file, r.name);
        done += 1;
      }
      toast.success(`${done} image(s) added to ${f(part, 'part_no')}. The approver sees them with the drawing.`);
    } catch (e: any) {
      toast.error(errText(e, 'The image could not be added'));
    }
    if (last) {
      setPart(last);
      setShown(filesOf(last).length - 1);
      onChanged();
    }
    rows.forEach((r) => r.preview && URL.revokeObjectURL(r.preview));
    setPending((p) => p.filter((x) => !rows.includes(x)));
    setBusy(false);
  };

  // Ctrl+V anywhere while this is open
  useEffect(() => {
    if (!canAdd) return;
    const onPaste = (e: ClipboardEvent) => {
      const list = filesFromClipboard(e.clipboardData);
      if (!list.length) return;
      e.preventDefault();
      queue(list, true);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  // the Paste button of the list: read the clipboard at once (else Ctrl+V here)
  useEffect(() => {
    if (mode === 'paste') pasteFromClipboard(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pasteFromClipboard = async (quiet = false) => {
    try {
      const clip: any = (navigator as any).clipboard;
      if (!clip?.read) throw new Error('no clipboard');
      const items = await clip.read();
      const list: File[] = [];
      for (const it of items) {
        const type = (it.types as string[]).find((t) => t.startsWith('image/'));
        if (type) {
          const blob = await it.getType(type);
          list.push(new File([blob], 'image.png', { type }));
        }
      }
      if (!list.length) throw new Error('no image');
      queue(list, true);
    } catch {
      if (!quiet) toast.info('No picture on the clipboard. Copy a picture or take a screenshot, then press Ctrl+V here.');
    }
  };

  const remove = async (image: any) => {
    if (!window.confirm(`Remove ${f(image, 'file_name')} from ${f(part, 'part_no')}?`)) return;
    try {
      await api.delete(`${NEST}/part-images/${image.id}/`);
      const next = { ...part, images: (part.images || []).filter((i: any) => i.id !== image.id) };
      setPart(next);
      setShown(0);
      onChanged();
      toast.success('Image removed');
    } catch (e: any) {
      toast.error(errText(e));
    }
  };

  const current = files[Math.min(shown, files.length - 1)];
  const drawingCount = f(part, 'file_url') ? 1 : 0;
  const imageOf = (i: number) => (i >= drawingCount ? (part.images || [])[i - drawingCount] : null);

  return (
    <ERPModal isOpen onClose={onClose} size="4xl" title={`Drawing & images — ${f(part, 'part_no')} ${f(part, 'part_name')}`} subtitle={title}>
      <div className={`space-y-3 ${dragOver ? 'ring-2 ring-crm-brand-500 rounded-xl' : ''}`}
        onDragOver={(e) => { if (canAdd) { e.preventDefault(); setDragOver(true); } }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { if (!canAdd) return; e.preventDefault(); setDragOver(false); queue(Array.from(e.dataTransfer.files || []), false); }}>

        {canAdd && (
          <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl border border-violet-200 bg-violet-50 text-xs">
            <button className={btnPrimary} disabled={busy} onClick={() => input.current?.click()}><Upload className="w-3.5 h-3.5" /> Upload image</button>
            <button className={btnGhost} disabled={busy} onClick={() => pasteFromClipboard()}><ClipboardPaste className="w-3.5 h-3.5" /> Paste image</button>
            <span className="text-violet-800">Picture, PDF or DXF · or press <b>Ctrl+V</b> to paste a copied picture / screenshot · or drop files here.</span>
            {busy && <span className="inline-flex items-center gap-1 text-violet-800 font-semibold"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving…</span>}
            <input ref={input} type="file" multiple accept={IMAGE_ACCEPT} className="hidden"
              onChange={(e) => { queue(Array.from(e.target.files || []), false); e.target.value = ''; }} />
          </div>
        )}

        {pending.length > 0 && (
          <div className="p-3 rounded-xl border-2 border-dashed border-crm-brand-400 bg-crm-brand-50/40 space-y-2">
            <div className="text-xs font-bold text-crm-brand-800">Pasted — check and press “Add”</div>
            <div className="flex flex-wrap gap-3">
              {pending.map((r, i) => (
                <div key={i} className="w-48 rounded-lg border border-slate-200 bg-white overflow-hidden">
                  {r.preview ? <img src={r.preview} alt={r.name} className="w-full h-32 object-contain bg-slate-50" />
                    : <div className="h-32 flex items-center justify-center"><FileText className="w-8 h-8 text-slate-400" /></div>}
                  <div className="px-2 py-1 text-[10px] truncate" title={r.name}>{r.name}</div>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <button className={btnPrimary} disabled={busy} onClick={() => save(pending)}><Check className="w-3.5 h-3.5" /> Add {pending.length} image(s)</button>
              <button className={btnGhost} disabled={busy} onClick={() => { pending.forEach((r) => r.preview && URL.revokeObjectURL(r.preview)); setPending([]); }}>
                <X className="w-3.5 h-3.5" /> Cancel</button>
            </div>
          </div>
        )}

        {files.length ? (
          <>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {files.map((file, i) => <Thumb key={`${file.url}-${i}`} file={file} active={i === shown} onClick={() => setShown(i)} />)}
            </div>
            {current && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span><b>{current.name}</b> <span className="text-slate-500">· {current.note}</span></span>
                  <div className="flex gap-1.5">
                    <a className={btnGhost} href={current.url} download={current.name}><Download className="w-3.5 h-3.5" /> Download</a>
                    {canAdd && imageOf(shown) && (
                      <button className={btnGhost} onClick={() => remove(imageOf(shown))}><Trash2 className="w-3.5 h-3.5" /> Remove</button>
                    )}
                  </div>
                </div>
                <FileView file={current} />
              </div>
            )}
          </>
        ) : (
          <p className="text-xs text-slate-500 py-8 text-center">No drawing or image yet.</p>
        )}
      </div>
    </ERPModal>
  );
}

/**
 * The approver's check: each part of the plate with its drawing and the images added for it. Every part is ticked
 * "checked" after looking at it; then Approve. Reject sends the plate back to the store.
 */
export function CheckDrawings({ work, onClose, onReject }: { work: any; onClose: (approved: boolean) => void; onReject: (w: any) => void }) {
  const lines: any[] = work.lines || [];
  const [ok, setOk] = useState<Set<number>>(new Set());
  const [open, setOpen] = useState<{ line: number; file: number }>({ line: lines[0]?.id, file: 0 });
  const [busy, setBusy] = useState(false);
  const all = lines.length > 0 && lines.every((l) => ok.has(l.id));
  const plate = (work.uses || []).filter((u: any) => u.quantity > Number(f(u, 'returned_qty') || 0)).map((u: any) => f(u, 'sheet_no')).join(', ');
  const openLine = lines.find((l) => l.id === open.line);
  const openFile = openLine ? filesOf(openLine)[open.file] : null;

  const approve = async () => {
    setBusy(true);
    try {
      await api.post(`${NEST}/works/${work.id}/accept/`, { checked: true });
      toast.success(`${work.number} approved. Nesting can put the plate on the machine.`);
      onClose(true);
    } catch (e: any) {
      toast.error(errText(e));
    }
    setBusy(false);
  };

  return (
    <ERPModal isOpen onClose={() => onClose(false)} size="5xl" title={`Check drawings & approve — ${work.number}`}
      subtitle={`${work.project_name || f(work, 'project_name') || ''} · Plate ${plate || '—'} · ${lines.length} part(s) · from ${f(work, 'requested_by') || '—'}`}
      footer={(
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          <span className={`text-xs font-semibold ${all ? 'text-emerald-700' : 'text-amber-700'}`}>
            {all ? 'All parts checked.' : `Tick each part after checking its drawing and images (${ok.size} of ${lines.length}).`}
          </span>
          <div className="flex gap-2">
            <button className={btnGhost} disabled={busy} onClick={() => { onClose(false); onReject(work); }}><X className="w-3.5 h-3.5" /> Reject</button>
            <button className={btnPrimary} disabled={busy || !all} onClick={approve}><ShieldCheck className="w-3.5 h-3.5" /> Drawings checked — Approve</button>
          </div>
        </div>
      )}>
      <div className="grid lg:grid-cols-[minmax(0,340px)_1fr] gap-3">
        <div className="space-y-2">
          {lines.map((l) => {
            const files = filesOf(l);
            const images = (l.images || []).length;
            return (
              <div key={l.id} className={`rounded-xl border p-2.5 text-xs ${ok.has(l.id) ? 'border-emerald-300 bg-emerald-50/60' : 'border-slate-200 bg-white'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <b>{f(l, 'part_no')}</b> {f(l, 'part_name')}
                    <div className="text-[11px] text-slate-500">
                      {[l.material, f(l, 'thickness_mm') != null ? `${f(l, 'thickness_mm')} mm` : '', `${l.quantity} pcs`].filter(Boolean).join(' · ')}
                      {l.revision > 0 ? ` · R${l.revision}` : ''}
                    </div>
                  </div>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${images ? 'bg-violet-100 text-violet-800' : 'bg-slate-100 text-slate-500'}`}>
                    {images ? `${images} image(s)` : 'no image'}</span>
                </div>
                <div className="flex gap-1.5 overflow-x-auto mt-2">
                  {files.map((file, i) => (
                    <Thumb key={i} file={file} active={open.line === l.id && open.file === i} onClick={() => setOpen({ line: l.id, file: i })} />
                  ))}
                </div>
                <label className="mt-2 flex items-center gap-2 font-semibold cursor-pointer">
                  <input type="checkbox" className="w-4 h-4 accent-emerald-600" checked={ok.has(l.id)}
                    onChange={() => setOk((s) => { const n = new Set(s); if (n.has(l.id)) n.delete(l.id); else n.add(l.id); return n; })} />
                  Checked — design is right
                </label>
              </div>
            );
          })}
        </div>
        <div className="min-w-0">
          {openFile ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span><b>{f(openLine, 'part_no')}</b> · {openFile.name} <span className="text-slate-500">· {openFile.note}</span></span>
                <a className={btnGhost} href={openFile.url} download={openFile.name}><Download className="w-3.5 h-3.5" /> Download</a>
              </div>
              <FileView file={openFile} />
            </div>
          ) : <p className="text-xs text-slate-500 py-10 text-center">Click a drawing or image on the left to see it here.</p>}
        </div>
      </div>
    </ERPModal>
  );
}
