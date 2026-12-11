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
