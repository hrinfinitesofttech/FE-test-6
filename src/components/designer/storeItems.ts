import { useMemo } from 'react';
import { useERP } from '@/context/ERPContext';

const low = (v: any) => String(v ?? '').trim().toLowerCase();
const baseName = (v: any) => low(String(v ?? '').split(' (')[0]);

/** "UTF-26-3" and "UTF-03" are line numbers the BOM form gives out, not store item codes. */
export const isPlaceholderCode = (code?: string) => /^utf-(26-)?\d+$/i.test(String(code || '').trim());

/** Code a purchase asks for when the item is not in the store yet: one per item name, so stocks never mix. */
export const newItemCode = (name: string) => `NEW-${String(name).toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 56)}`;

/** Size, thickness and material as written inside an item name, e.g. `SSF 03- 6" x 150# SS 316 Flange`. */
export function readItemName(name: string, specification = '') {
  const text = name.replace(/^[A-Z]{2,5}\s*\d+\s*-\s*/i, '');
  const matFound = text.match(/\bSS\s*-?\s*(?:316L?|304L?|310S?|202)\b|\b(?:316L?|304L?)\b|\bM\.?\s?S\b\.?|\bC\.?S\b|\bG\.?I\b|\bSS\b/i);
  const mat = matFound ? matFound[0].replace(/\s+/g, ' ').trim() : '';
  const rest = matFound ? text.replace(matFound[0], ' ') : text;
  const num = String.raw`(?:OD\s*|Sch-?\s*)?\d+(?:[./ ]\d+)*\s*(?:''|"|mm|#|NB|MTR)?`;
  const many = rest.match(new RegExp(`${num}(?:\\s*[x×*]\\s*${num})+`, 'i'));
  const one = rest.match(/\d+(?:[./ ]\d+)*\s*(?:''|"|mm|NB)/i);
  const thk = rest.match(/(\d+(?:\.\d+)?)\s*(?:mm\s*)?(?:thk|thick)/i);
  return { size: (many?.[0] || one?.[0] || specification || '').trim(), thk: thk?.[1] || '', mat };
}

/** What the store holds of a BOM line: found = the item exists in the store / item master. */
export function useStoreStock() {
  const { itemMasters, stockBalances } = useERP();
  const index = useMemo(() => {
    const qtyByCode = new Map<string, number>();
    const qtyByName = new Map<string, number>();
    (stockBalances || []).forEach((s: any) => {
      const q = Number(s.usableQty ?? s.availableQty ?? s.quantity ?? 0) || 0;
      const code = low(s.itemCode || s.item_code);
      const name = baseName(s.itemName || s.item_name);
      if (code) qtyByCode.set(code, (qtyByCode.get(code) || 0) + q);
      if (name) qtyByName.set(name, (qtyByName.get(name) || 0) + q);
    });
    const byCode = new Map<string, any>();
    const byName = new Map<string, any>();
    (itemMasters || []).forEach((m: any) => {
      if (m.itemCode && !byCode.has(low(m.itemCode))) byCode.set(low(m.itemCode), m);
      if (m.itemName && !byName.has(low(m.itemName))) byName.set(low(m.itemName), m);
    });
    return { qtyByCode, qtyByName, byCode, byName };
  }, [itemMasters, stockBalances]);

  return (partNumber?: string, name?: string) => {
    const part = isPlaceholderCode(partNumber) ? '' : low(partNumber);
    const item = (part && index.byCode.get(part)) || index.byName.get(low(name)) || index.byName.get(baseName(name));
    const code = low(item?.itemCode) || part;
    const qty = index.qtyByCode.get(code) ?? index.qtyByName.get(baseName(item?.itemName || name)) ?? (Number(item?.currentStock) || 0);
    return { found: !!item || index.qtyByCode.has(code), qty: Math.max(0, qty), uom: String(item?.uom || '') };
  };
}
