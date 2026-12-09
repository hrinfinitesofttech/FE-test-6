import { normalizeModuleId, PAGE_REGISTRY } from './pageRegistry';

/** Module(s) of each department, for employees whose module list is still empty. */
const DEPARTMENT_MODULES: [RegExp, string[]][] = [
  [/crm|sales/i, ['crm']],
  [/project/i, ['projects']],
  [/design|engineer/i, ['designer']],
  [/nesting|cutting/i, ['nesting']],
  [/purchase/i, ['purchase']],
  [/store|inventory|warehouse/i, ['store']],
  [/production|manufactur|operation|fabricat/i, ['production']],
  [/account|finance/i, ['accounting']],
  [/maintenance|service/i, ['maintenance']],
  [/^hr|payroll|human/i, ['hr']],
];

/** Ids of the modules a person works in: the ones given to them, else those of their department. */
export function userModuleIds(user: any): string[] {
  const known = new Set(PAGE_REGISTRY.map((m) => m.id));
  const given = (Array.isArray(user?.assignedModules) ? user.assignedModules : [])
    .map((m: string) => normalizeModuleId(m))
    .filter((m: string) => known.has(m) && m !== 'integration' && m !== 'testing' && m !== 'settings');
  if (given.length > 0) return Array.from(new Set<string>(given));
  const dept = String(user?.departmentName || user?.department_name || '');
  const hit = DEPARTMENT_MODULES.find(([re]) => re.test(dept));
  return hit ? hit[1] : [];
}
