'use client';

import { useEffect, useMemo, useState } from 'react';
import { request } from '@/lib/apiClient';
import { useERP } from '@/context/ERPContext';

/** Store category master: main category -> sub-category -> types / sizes (set up on the server). */
export interface CatSub { id: string; name: string; code: string; options: string[]; sortOrder: number; parentId: string }
export interface CatMain { id: string; name: string; code: string; subs: CatSub[]; sortOrder: number }

export const GRADES = ['IS 2062', 'SS304', 'SS304L', 'SS316', 'SS316L', 'SS310', 'SS202', 'SS308L', 'MS', 'GI', 'CI',
  'Aluminium', 'Brass', 'Copper', 'PVC', 'PTFE', 'Nylon', 'Rubber'];
export const UNITS = ['KG', 'NOS', 'MTR', 'LTR', 'PKT', 'BOX', 'SET', 'PAIR', 'ROLL', 'SQM', 'SHEET', 'LENGTH', 'CYL'];

const pick = (c: any, ...keys: string[]) => {
  for (const k of keys) if (c?.[k] !== undefined && c?.[k] !== null) return c[k];
  return undefined;
};

export function categoryTree(cats: any[]): CatMain[] {
  const rows = (cats || []).filter((c) => c && (c.isActive ?? c.is_active ?? true) !== false);
  const parentOf = (c: any) => String(pick(c, 'parentId', 'parent_id') || '');
  const mains: CatMain[] = rows.filter((c) => !parentOf(c)).map((c) => ({
    id: String(c.id), name: String(pick(c, 'name', 'categoryName') || ''), code: String(pick(c, 'code', 'categoryCode') || ''),
    sortOrder: Number(pick(c, 'sortOrder', 'sort_order') || 0), subs: [],
  }));
  const byId = new Map(mains.map((m) => [m.id, m]));
  rows.filter((c) => parentOf(c)).forEach((c) => {
    const m = byId.get(parentOf(c));
    if (!m) return;
    m.subs.push({
      id: String(c.id), name: String(pick(c, 'name', 'categoryName') || ''), code: String(pick(c, 'code', 'categoryCode') || ''),
      sortOrder: Number(pick(c, 'sortOrder', 'sort_order') || 0), parentId: m.id,
      options: String(c.options || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean),
    });
  });
  const order = (a: { sortOrder: number; name: string }, b: { sortOrder: number; name: string }) =>
    (a.sortOrder || 9999) - (b.sortOrder || 9999) || a.name.localeCompare(b.name);
  mains.forEach((m) => m.subs.sort(order));
  // only the set-up tree: main categories that have sub-categories or a sort order (old flat categories are left out)
  const tree = mains.filter((m) => m.subs.length || m.sortOrder).sort(order);
  // server without the category master yet: the old flat categories, so the item form still works
  return tree.length ? tree : mains.sort(order);
}

/** The category tree, from the app data at once and then fresh from the server. */
export function useCategoryTree() {
  const { itemCategories } = useERP();
  const [fresh, setFresh] = useState<any[] | null>(null);
  const reload = async () => {
    try {
      const res = await request<any[]>('/item-categories/', {}, true);
      if (Array.isArray(res)) setFresh(res);
    } catch { /* keep what the app has */ }
  };
  useEffect(() => { reload(); }, []);
  const tree = useMemo(() => categoryTree(fresh || (itemCategories as any[]) || []), [fresh, itemCategories]);
  return { tree, reload, raw: fresh || (itemCategories as any[]) || [] };
}

/** kg of one plate / sheet from thickness x length x width in mm: MS 7.85, SS 8.0 g/cm3. */
export function kgPerPiece(grade: string, t: unknown, l: unknown, w: unknown): number {
  const T = Number(t) || 0, L = Number(l) || 0, W = Number(w) || 0;
  if (!(T && L && W)) return 0;
  const ss = /ss|stainless|\b3[01]\dl?\b|\b20[12]\b/i.test(grade || '');
  return Math.round(T * L * W * (ss ? 8.0 : 7.85) / 1e6 * 1000) / 1000;
}

/** Prefix of the next item code: the sub-category code (MS-PLT), else the main category code. */
export function codePrefix(tree: CatMain[], main: string, sub: string): string {
  const m = tree.find((x) => x.name === main);
  const s = m?.subs.find((x) => x.name === sub);
  return s?.code || m?.code || 'ITM';
}
