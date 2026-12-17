// Who may change a task's progress in a project plan: only people of the task's own department
// (Production cannot mark Design, BOM or Nesting done). The company's admins may update every task.
// The server applies the same rule (apps/projects/plan_access.py); this one only hides the buttons.
import { isAdminUser } from './isAdmin';
import { isCompanyAdmin } from './companyAdmin';

const KEYS: [string, string[]][] = [
  ['nesting', ['nest']],
  ['design', ['design']],
  ['qc', ['quality', 'qc', 'inspection']],
  ['dispatch', ['dispatch', 'packing', 'packaging']],
  ['production', ['production', 'shop floor', 'shopfloor', 'manufactur', 'fabricat']],
  ['store', ['store', 'inventory']],
  ['purchase', ['purchase']],
  ['project', ['project']],
  ['crm', ['crm', 'sales']],
  ['accounts', ['account', 'finance']],
  ['maintenance', ['maintenance']],
  ['hr', ['hr ', 'hr&', 'payroll', 'human']],
  ['documents', ['document']],
];

export function deptKey(name?: string | null): string {
  const text = ` ${String(name || '').toLowerCase().replace(/\s+/g, ' ').trim()} `;
  if (!text.trim()) return '';
  for (const [key, words] of KEYS) if (words.some((w) => text.includes(w))) return key;
  return text.trim();
}

export function canUpdatePlanTask(user: any, task: { department?: string } | null | undefined): boolean {
  if (isAdminUser(user) || isCompanyAdmin(user)) return true;
  const want = deptKey(task?.department);
  if (!want) return true;
  return want === deptKey(user?.departmentName || user?.department || user?.department_name);
}
