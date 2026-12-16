import { api, request } from '../../lib/apiClient';
import { errText } from './ui';
import { toast } from '../../context/ToastContext';

export const NEST = '/nesting';

/** Always from the server: stock and approval state must never come from the browser's cached copy. */
export const nestGet = (path: string) => request<any>(`${NEST}/${path}`, { method: 'GET' }, true);

export const WORK_STATUS: Record<string, { label: string; cls: string }> = {
  planning: { label: 'Nesting (plate setting)', cls: 'bg-violet-100 text-violet-800 border-violet-200' },
  requested: { label: 'Waiting for approval', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
  accepted: { label: 'Approved — cut now', cls: 'bg-sky-100 text-sky-800 border-sky-200' },
  cutting: { label: 'Cutting in progress', cls: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
  done: { label: 'Done', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  rejected: { label: 'Rejected', cls: 'bg-rose-100 text-rose-800 border-rose-200' },
  cancelled: { label: 'Cancelled', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
};

/** The API client may hand back camelCase or snake_case keys; read either. */
export const f = (row: any, snake: string) => row?.[snake] ?? row?.[snake.replace(/_([a-z])/g, (_, c) => c.toUpperCase())];

export const sheetSize = (s: any) =>
  `${s.material}${s.grade ? ` ${s.grade}` : ''} · ${f(s, 'thickness_mm')} mm · ${f(s, 'length_mm')} × ${f(s, 'width_mm')}`;

export const when = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '');

export async function nestPost(path: string, body: any = {}, done?: string): Promise<boolean> {
  try {
    await api.post(`${NEST}/${path}`, body);
    if (done) toast.success(done);
    return true;
  } catch (e: any) {
    toast.error(errText(e));
    return false;
  }
}

const party = (s = '') => s.toLowerCase().split(/\s+/).filter(Boolean).join(' ');
const kindOfSheet = (s: any) => `${String(s.material || '').toLowerCase().replace(/\s+/g, '')}|${Number(f(s, 'thickness_mm'))}`;

/** Whose material a store sheet is: blank for company stock. */
export const sheetCustomer = (s: any): string => f(s, 'customer_name') || '';

/**
 * The store sheets a work for this customer may take (the same rule the server checks): the customer's own
 * material first, other customers' material never, and company stock of a material / thickness only when the
 * customer has none of their own of it left. `held` counts company sheets kept back for that reason.
 */
export function sheetChoices(sheets: any[], customer: string) {
  const inStore = sheets.filter((s) => s.quantity > 0);
  const mine = (s: any) => !!sheetCustomer(s) && party(sheetCustomer(s)) === party(customer);
  const ownKinds = new Set(inStore.filter(mine).map(kindOfSheet));
  const usable = inStore
    .filter((s) => (sheetCustomer(s) ? mine(s) : !ownKinds.has(kindOfSheet(s))))
    .sort((a, b) => Number(mine(b)) - Number(mine(a)) || Number(!!f(b, 'is_offcut')) - Number(!!f(a, 'is_offcut')));
  const held = inStore.filter((s) => !sheetCustomer(s) && ownKinds.has(kindOfSheet(s))).length;
  return { usable, held, own: inStore.filter(mine).length };
}

/** A store item kept at the Nesting store (Location: Nesting), listed in the sheet pickers with the nesting lots. */
export const isStoreItem = (s: any) => s?.source === 'store';

export const sheetLabel = (s: any) => isStoreItem(s)
  ? `🏬 Store · ${f(s, 'item_code')} · ${f(s, 'item_name')} · ${s.quantity} sheet(s) in store${Number(f(s, 'per_sheet')) !== 1 ? ` (${Number(f(s, 'stock')).toLocaleString('en-IN', { maximumFractionDigits: 3 })} ${s.uom})` : ''}`
  : `${sheetCustomer(s) ? `Customer material (${sheetCustomer(s)}) · ` : ''}${f(s, 'is_offcut') ? '♻ Reusable · ' : ''}${f(s, 'sheet_no')} · ${sheetSize(s)} · ${s.quantity} in store`;

/** A line under the sheet picker telling why some sheets are not listed. */
export function sheetRuleNote(customer: string, own: number, held: number) {
  if (own && held) return `${customer}'s own material is listed first. ${held} company sheet(s) of the same material and thickness are kept back until it is used up.`;
  if (own) return `${customer}'s own material is listed first.`;
  return '';
}
