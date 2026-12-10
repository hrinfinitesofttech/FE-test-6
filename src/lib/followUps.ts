import { FollowUp } from '../types/crm';

// One follow-up per company: later follow-ups are added into the existing record
// (same follow-up number) and the earlier entries stay in its notes as history.

const PLACEHOLDERS = ['', 'client', 'customer', 'new lead', 'technical inquiry', 'formal quotation', 'n/a'];

/** "ABC Ltd (Ramesh)" / "ABC Ltd - ENQ-2026-001" -> "abc ltd" */
export const companyKey = (name?: string) =>
  (name || '')
    .replace(/\s+-\s+ENQ[-\w/]*$/i, '')
    .replace(/\s*\([^()]*\)\s*$/, '')
    .trim()
    .toLowerCase();

export function findCompanyFollowUp(list: FollowUp[], data: Pick<FollowUp, 'leadOrCustomerId' | 'leadOrCustomerName'>) {
  const key = companyKey(data.leadOrCustomerName);
  const id = data.leadOrCustomerId;
  return list.find(
    (f) =>
      (!!id && id !== 'ID-001' && f.leadOrCustomerId === id) ||
      (!PLACEHOLDERS.includes(key) && companyKey(f.leadOrCustomerName) === key)
  );
}

const entry = (f: Partial<FollowUp>) => {
  const day = (f.date || '').split('-').reverse().join('-');
  const text = [f.purpose, f.notes].filter(Boolean).join(' | ').replace(/\s*\n\s*/g, ' ');
  return `• ${day} ${f.time || ''} (${f.type || 'call'}) ${text}`;
};

export function mergeFollowUp(old: FollowUp, data: Partial<FollowUp>): FollowUp {
  const changes = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined && v !== ''));
  const earlier = (old.notes || '').startsWith('•') ? old.notes : entry(old);
  return {
    ...old,
    ...changes,
    id: old.id,
    followUpNo: old.followUpNo,
    notes: `${entry(data)}\n${earlier}`,
    nextFollowUpDate: data.nextFollowUpDate || '',
    status: data.status || 'pending',
  } as FollowUp;
}

export function nextFollowUpNo(list: FollowUp[]) {
  const max = list.reduce((m, f) => Math.max(m, Number(/(\d+)$/.exec(f.followUpNo || f.id || '')?.[1] || 0)), 0);
  return `FLW-2026-${String(max + 1).padStart(4, '0')}`;
}
