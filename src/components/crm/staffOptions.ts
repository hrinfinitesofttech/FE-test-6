import type { SearchOption } from '../common/SearchableSelect';

/** Employees as search entries: found by name, ID, department or mobile number. */
export const staffOptions = (staff: any[]): SearchOption[] =>
  (staff || []).map((s) => ({
    value: s.id,
    label: s.name || `${s.firstName || ''} ${s.lastName || ''}`.trim() || s.id,
    group: s.departmentName || s.department || '',
    keywords: [s.id, s.departmentName, s.department, s.mobile].filter(Boolean).join(' '),
  }));
