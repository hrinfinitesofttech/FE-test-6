'use client';

import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Layers, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { request } from '@/lib/apiClient';
import { toast } from '@/context/ToastContext';
import { useERP } from '@/context/ERPContext';
import { ERPModal } from '@/components/ui/ERPModal';
import { btnGhost, btnPrimary, errText, inputCls, labelCls } from '@/components/shared/ui';
import { CatMain, CatSub, useCategoryTree } from '@/components/store/catalog';

type Edit = { kind: 'main' | 'sub'; id?: string; parent?: CatMain; name: string; code: string; options: string; sortOrder: number };

const codeFrom = (prefix: string, name: string) => {
  const word = name.toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter(Boolean)
    .filter((w) => !['MS', 'SS', 'AND'].includes(w)).map((w) => w.slice(0, 3)).join('').slice(0, 3) || 'NEW';
  return prefix ? `${prefix}-${word}` : word;
};

/** Store category master: main category -> sub category -> types / sizes. */
export default function ItemCategoriesPage() {
  const { tree, reload } = useCategoryTree();
  const { allItemMasters } = useERP() as any;
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [edit, setEdit] = useState<Edit | null>(null);
  const [saving, setSaving] = useState(false);

  // items in each category / sub category
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    (allItemMasters || []).forEach((it: any) => {
      if (String(it.status || '').toLowerCase() === 'inactive') return;
      m.set(it.category, (m.get(it.category) || 0) + 1);
      const k = `${it.category}|${it.subCategory || ''}`;
      m.set(k, (m.get(k) || 0) + 1);
    });
    return m;
  }, [allItemMasters]);

  const q = search.trim().toLowerCase();
  const shown = tree.map((m) => ({
    ...m,
    subs: !q || m.name.toLowerCase().includes(q) ? m.subs
      : m.subs.filter((x) => x.name.toLowerCase().includes(q) || x.options.some((o) => o.toLowerCase().includes(q)) || x.code.toLowerCase().includes(q)),
  })).filter((m) => !q || m.name.toLowerCase().includes(q) || m.subs.length);
  const totalSubs = tree.reduce((t, m) => t + m.subs.length, 0);

  const save = async () => {
    if (!edit) return;
    const name = edit.name.trim(), code = edit.code.trim().toUpperCase();
    if (!name || !code) { toast.error('Write the name and the code.'); return; }
    const body: any = { name, code, options: edit.options.split(/\r?\n|,/).map((x) => x.trim()).filter(Boolean).join('\n'),
      sortOrder: Number(edit.sortOrder) || 0, parentId: edit.kind === 'sub' ? edit.parent?.id : '',
      description: edit.kind === 'sub' ? `${edit.parent?.name} / ${name}` : 'Main category' };
    setSaving(true);
    try {
      if (edit.id) await request(`/item-categories/${encodeURIComponent(edit.id)}/`, { method: 'PATCH', body: JSON.stringify(body) });
      else await request('/item-categories/', { method: 'POST', body: JSON.stringify({ ...body, id: edit.kind === 'main' ? `CAT-${code}` : `CAT-${code}` }) });
      toast.success(`${name} saved.`);
      setEdit(null);
      await reload();
    } catch (e: any) {
      toast.error(errText(e, 'Not saved'));
    } finally {
      setSaving(false);
    }
  };

  const remove = (id: string, name: string) => {
    toast.confirm({
      title: 'Remove category',
      message: `Remove "${name}"? Items must be moved out of it first.`,
      confirmText: 'Remove',
      cancelText: 'Cancel',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await request(`/item-categories/${encodeURIComponent(id)}/`, { method: 'DELETE' });
          toast.success(`"${name}" removed.`);
          await reload();
        } catch (e: any) {
          toast.error(errText(e, 'Not removed'));
        }
      },
    });
  };

  const newSub = (m: CatMain) => setEdit({ kind: 'sub', parent: m, name: '', code: '', options: '',
    sortOrder: (m.subs.reduce((t, x) => Math.max(t, x.sortOrder), m.sortOrder) || 0) + 1 });
  const editSub = (m: CatMain, x: CatSub) => setEdit({ kind: 'sub', id: x.id, parent: m, name: x.name, code: x.code,
    options: x.options.join('\n'), sortOrder: x.sortOrder });

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-xl font-black text-slate-900 flex items-center gap-2"><Layers className="w-5 h-5 text-crm-brand-700" /> Store Category Master</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {tree.length} categories · {totalSubs} sub categories. Category → Sub Category → Type / Size. Item codes follow the sub category code (MS-PLT-001).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search category, size, code"
              className="pl-8 pr-3 py-2 w-64 border border-slate-200 rounded-lg text-xs" />
          </div>
          <button type="button" className={btnPrimary}
            onClick={() => setEdit({ kind: 'main', name: '', code: '', options: '', sortOrder: (tree.length + 1) * 100 })}>
            <Plus className="w-3.5 h-3.5" /> Main category
          </button>
        </div>
      </div>

      {tree.length === 0 && (
        <div className="p-6 text-center text-sm text-slate-500 bg-white rounded-2xl border border-slate-200">
          The category master is not set up on the server yet.
        </div>
      )}

      <div className="space-y-2">
        {shown.map((m) => {
          const isOpen = open[m.id] ?? !!q;
          return (
            <div key={m.id} className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="flex items-center gap-2 px-3 py-2.5 bg-slate-50 border-b border-slate-200">
                <button type="button" onClick={() => setOpen((p) => ({ ...p, [m.id]: !isOpen }))} className="flex items-center gap-2 flex-1 text-left">
                  {isOpen ? <ChevronDown className="w-4 h-4 text-slate-500" /> : <ChevronRight className="w-4 h-4 text-slate-500" />}
                  <span className="font-mono text-[11px] font-bold text-crm-brand-700 w-12">{m.code}</span>
                  <span className="font-bold text-sm text-slate-900">{m.name}</span>
                  <span className="text-[11px] text-slate-500">{m.subs.length} sub · {counts.get(m.name) || 0} items</span>
                </button>
                <button type="button" className={btnGhost} onClick={() => newSub(m)}><Plus className="w-3.5 h-3.5" /> Sub category</button>
                <button type="button" title="Rename" className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600"
                  onClick={() => setEdit({ kind: 'main', id: m.id, name: m.name, code: m.code, options: '', sortOrder: m.sortOrder })}>
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button type="button" title="Remove" className="p-1.5 rounded-lg hover:bg-rose-100 text-rose-600" onClick={() => remove(m.id, m.name)}>
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              {isOpen && (
                <table className="w-full text-xs">
                  <tbody>
                    {m.subs.length === 0 && (
                      <tr><td className="px-4 py-3 text-slate-400">No sub category: items go straight into {m.name}.</td></tr>
                    )}
                    {m.subs.map((x) => (
                      <tr key={x.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                        <td className="px-4 py-2 w-24 font-mono text-[11px] font-bold text-slate-600">{x.code}</td>
                        <td className="px-2 py-2 w-52 font-semibold text-slate-900">{x.name}</td>
                        <td className="px-2 py-2">
                          <div className="flex flex-wrap gap-1">
                            {x.options.map((o) => <span key={o} className="px-1.5 py-0.5 rounded bg-blue-50 border border-blue-100 text-blue-900 text-[11px]">{o}</span>)}
                          </div>
                        </td>
                        <td className="px-2 py-2 w-20 text-right text-slate-500">{counts.get(`${m.name}|${x.name}`) || 0} items</td>
                        <td className="px-2 py-2 w-20 text-right whitespace-nowrap">
                          <button type="button" title="Edit" className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600" onClick={() => editSub(m, x)}>
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" title="Remove" className="p-1.5 rounded-lg hover:bg-rose-100 text-rose-600" onClick={() => remove(x.id, x.name)}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          );
        })}
      </div>

      <ERPModal
        isOpen={!!edit}
        onClose={() => setEdit(null)}
        size="md"
        title={edit ? `${edit.id ? 'Edit' : 'New'} ${edit.kind === 'main' ? 'main category' : `sub category of ${edit.parent?.name}`}` : ''}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className={btnGhost} onClick={() => setEdit(null)}>Cancel</button>
            <button type="button" className={btnPrimary} onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
          </div>
        }
      >
        {edit && (
          <div className="space-y-3 text-xs">
            <div>
              <label className={labelCls}>Name *</label>
              <input className={inputCls} autoFocus value={edit.name} placeholder={edit.kind === 'main' ? 'e.g. Pipe Fittings' : 'e.g. MS Chequered Plate'}
                onChange={(e) => setEdit({ ...edit, name: e.target.value, code: edit.id ? edit.code : codeFrom(edit.kind === 'sub' ? (edit.parent?.code || '') : '', e.target.value) })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Code * {edit.id && <span className="font-normal text-slate-400">(fixed)</span>}</label>
                <input className={inputCls} value={edit.code} disabled={!!edit.id} onChange={(e) => setEdit({ ...edit, code: e.target.value.toUpperCase() })} />
              </div>
              <div>
                <label className={labelCls}>Order</label>
                <input type="number" className={inputCls} value={edit.sortOrder} onChange={(e) => setEdit({ ...edit, sortOrder: Number(e.target.value) })} />
              </div>
            </div>
            {edit.kind === 'sub' && (
              <div>
                <label className={labelCls}>Types / sizes (one per line)</label>
                <textarea rows={6} className={inputCls} value={edit.options} placeholder={'5mm\n6mm\n8mm'}
                  onChange={(e) => setEdit({ ...edit, options: e.target.value })} />
              </div>
            )}
            {edit.id && <p className="text-[11px] text-slate-500">A new name is also put on the items in it.</p>}
          </div>
        )}
      </ERPModal>
    </div>
  );
}
