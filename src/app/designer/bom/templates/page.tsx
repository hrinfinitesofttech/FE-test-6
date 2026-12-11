'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Copy, Layers, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useERP } from '@/context/ERPContext';
import { request } from '@/lib/apiClient';
import { toast } from '@/context/ToastContext';
import { usePagePerms } from '@/lib/usePagePerms';
import { NumInput } from '@/components/ui/NumInput';
import BomExcelUpload from '@/components/designer/BomExcelUpload';
import { blankLine, BomTemplate, copyLines, loadTemplates, P_CODES, TplLine } from '@/components/designer/bomTemplates';
import { ItemSuggestInput } from '@/components/designer/ItemSuggestInput';
import { UmaLoader } from '@/components/common/UmaLoader';

type Draft = { id?: number; name: string; machineName: string; description: string; lines: TplLine[] };

const input = 'w-full bg-white border border-[color:var(--crm-border-default)] rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:border-crm-brand-700';
const primary = 'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-crm-brand-700 hover:bg-crm-brand-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60';
const ghost = 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[color:var(--crm-border-default)] bg-white text-xs font-bold cursor-pointer';

export default function DefaultBomPage() {
  const { boms } = useERP();
  const perms = usePagePerms();
  const [list, setList] = useState<BomTemplate[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    loadTemplates().then(setList).catch(() => { setList([]); toast.error('Could not load the default BOMs'); });
  }, []);
  useEffect(load, [load]);

  const open = (t?: BomTemplate, asCopy = false) =>
    setDraft(t
      ? { id: asCopy ? undefined : t.id, name: asCopy ? `${t.name} (copy)` : t.name, machineName: t.machineName, description: t.description, lines: copyLines(t.items) }
      : { name: '', machineName: '', description: '', lines: [blankLine()] });

  const setLine = (id: string, patch: Partial<TplLine>) =>
    setDraft((d) => d && { ...d, lines: d.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) });

  /** Put new lines in place of the single empty starting line, else add after what is there. */
  const addLines = (lines: TplLine[]) =>
    setDraft((d) => d && { ...d, lines: [...d.lines.filter((l) => l.description || l.thk || l.size), ...lines] });

  const copyFromBom = (key: string) => {
    const bom: any = (boms || []).find((b: any) => String(b.id) === key);
    if (bom) addLines(copyLines(bom.items));
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const items = draft.lines.filter((l) => l.description.trim()).map(({ id: _id, ...l }, i) => ({ ...l, itemNo: i + 1 }));
    if (!items.length) return toast.warning('Add at least one material line.');
    setSaving(true);
    try {
      const body = JSON.stringify({ name: draft.name.trim(), machineName: draft.machineName.trim(), description: draft.description.trim(), items });
      await request(draft.id ? `/designer/bom-templates/${draft.id}/` : '/designer/bom-templates/', { method: draft.id ? 'PATCH' : 'POST', body });
      toast.success('Default BOM saved');
      setDraft(null);
      load();
    } catch (err: any) {
      toast.error(err?.message || 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (t: BomTemplate) => {
    if (!window.confirm(`Delete default BOM "${t.name}"?`)) return;
    try {
      await request(`/designer/bom-templates/${t.id}/`, { method: 'DELETE' });
      load();
    } catch (err: any) {
      toast.error(err?.message || 'Could not delete');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-[color:var(--crm-text-primary)]">Default BOM</h1>
          <p className="text-xs text-[color:var(--crm-text-secondary)]">Ready BOMs of standard machines. Choose one in “New BOM” and all its items come in.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/designer/bom" className={ghost}><ArrowLeft className="w-3.5 h-3.5" /> BOM</Link>
          {perms.create && <button className={primary} onClick={() => open()}><Plus className="w-3.5 h-3.5" /> New Default BOM</button>}
        </div>
      </div>

      {list === null && <UmaLoader variant="block" />}
      {list?.length === 0 && (
        <p className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl text-xs text-slate-500 p-8 text-center">
          No default BOM yet. Make one by typing, from Excel, or by copying an existing project BOM.
        </p>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {(list || []).map((t) => (
          <div key={t.id} className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-4 space-y-3">
            <div className="flex items-start gap-3">
              <span className="w-9 h-9 rounded-lg bg-crm-brand-50 text-crm-brand-700 flex items-center justify-center shrink-0"><Layers className="w-4 h-4" /></span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold truncate">{t.name}</h2>
                <p className="text-[11px] text-[color:var(--crm-text-secondary)] truncate">{t.machineName || 'Any machine'} · {t.items?.length || 0} items</p>
                <p className="text-[11px] text-[color:var(--crm-text-secondary)] truncate">By {t.createdBy || '—'}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {perms.edit && <button className={ghost} onClick={() => open(t)}><Pencil className="w-3.5 h-3.5" /> Edit</button>}
              {perms.create && <button className={ghost} onClick={() => open(t, true)}><Copy className="w-3.5 h-3.5" /> Copy</button>}
              {perms.delete && <button className={`${ghost} text-rose-700`} onClick={() => remove(t)}><Trash2 className="w-3.5 h-3.5" /> Delete</button>}
            </div>
          </div>
        ))}
      </div>

      {draft && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3">
          <form onSubmit={save} className="bg-white rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[color:var(--crm-border-default)]">
              <h3 className="text-base font-black">{draft.id ? 'Edit Default BOM' : 'New Default BOM'}</h3>
              <button type="button" onClick={() => setDraft(null)} className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="text-[11px] font-bold">Name *<input className={input} required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. SS Reactor 5 KL" /></label>
                <label className="text-[11px] font-bold">Machine<input className={input} value={draft.machineName} onChange={(e) => setDraft({ ...draft, machineName: e.target.value })} /></label>
                <label className="text-[11px] font-bold">Note<input className={input} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></label>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="w-full sm:w-72">
                  <select className={input} value="" onChange={(e) => copyFromBom(e.target.value)} aria-label="Copy items from a project BOM">
                    <option value="">Copy items from a project BOM…</option>
                    {(boms || []).map((b: any) => <option key={b.id} value={b.id}>{b.bomNumber} — {b.machineName || b.product || b.jobNumber} ({b.items?.length || 0})</option>)}
                  </select>
                </div>
                <BomExcelUpload onLines={(lines) => addLines(copyLines(lines))} />
                <button type="button" className={ghost} onClick={() => setDraft({ ...draft, lines: [...draft.lines, blankLine()] })}><Plus className="w-3.5 h-3.5" /> Add line</button>
              </div>
              <div className="border border-[color:var(--crm-border-default)] rounded-xl overflow-x-auto">
                <table className="w-full min-w-[900px] text-xs">
                  <thead className="bg-slate-50 text-[10px] uppercase text-slate-600">
                    <tr>{['#', 'Description', 'P.', 'THK', 'Size', 'MAT', 'Qty', 'Remark', ''].map((h, i) => <th key={i} className="p-2 text-left">{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {draft.lines.map((l, i) => (
                      <tr key={l.id} className="border-t border-[color:var(--crm-border-default)]">
                        <td className="p-1.5 text-slate-500">{i + 1}</td>
                        <td className="p-1.5 min-w-[220px]"><ItemSuggestInput className={input} aria-label="Description" value={l.description} onType={(text) => setLine(l.id, { description: text, partNumber: '' })} onPick={(item) => setLine(l.id, item)} /></td>
                        <td className="p-1.5 w-36"><select className={input} value={l.pCode} onChange={(e) => setLine(l.id, { pCode: e.target.value })}>{P_CODES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></td>
                        <td className="p-1.5 w-20"><input className={input} value={l.thk} onChange={(e) => setLine(l.id, { thk: e.target.value })} /></td>
                        <td className="p-1.5 w-36"><input className={input} value={l.size} onChange={(e) => setLine(l.id, { size: e.target.value })} /></td>
                        <td className="p-1.5 w-24"><input className={input} value={l.mat} onChange={(e) => setLine(l.id, { mat: e.target.value })} /></td>
                        <td className="p-1.5 w-16"><NumInput type="number" min="1" className={input} value={l.quantity} onChange={(e) => setLine(l.id, { quantity: Number(e.target.value) })} /></td>
                        <td className="p-1.5 w-32"><input className={input} value={l.remarks} onChange={(e) => setLine(l.id, { remarks: e.target.value })} /></td>
                        <td className="p-1.5 w-8">
                          <button type="button" aria-label="Remove line" className="p-1 text-rose-600 cursor-pointer"
                            onClick={() => setDraft({ ...draft, lines: draft.lines.length > 1 ? draft.lines.filter((x) => x.id !== l.id) : [blankLine()] })}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="flex justify-end gap-2 px-4 py-3 border-t border-[color:var(--crm-border-default)]">
              <button type="button" className={ghost} onClick={() => setDraft(null)}>Cancel</button>
              <button type="submit" className={primary} disabled={saving}>{saving ? 'Saving…' : `Save (${draft.lines.filter((l) => l.description.trim()).length} items)`}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
