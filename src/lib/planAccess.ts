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

const CORE_PLAN_STAGES: { key: string; label: string; match: (text: string) => boolean }[] = [
  { key: 'design', label: 'Design', match: (t) => t.includes('design') || t.includes('cad') || t.includes('drawing') || t.includes('bom') },
  { key: 'store', label: 'Store / Material', match: (t) => t.includes('store') || t.includes('material') || t.includes('issue') || t.includes('purchase') || t.includes('rfq') || t.includes('stock') },
  { key: 'production', label: 'Production', match: (t) => t.includes('production') || t.includes('cutting') || t.includes('fabricat') || t.includes('weld') || t.includes('machin') || t.includes('rolling') || t.includes('assembly') },
  { key: 'qc', label: 'QC / Testing', match: (t) => t.includes('qc') || t.includes('quality') || t.includes('inspect') || t.includes('ndt') || t.includes('hydro') || t.includes('test') },
  { key: 'dispatch', label: 'Dispatch', match: (t) => t.includes('dispatch') || t.includes('pack') || t.includes('deliver') || t.includes('challan') },
];

export function evaluatePlanCompletion(tasks: Array<{ taskName?: string; department?: string; status?: string; progressPercent?: number }> = []) {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.status === 'completed' || (t.progressPercent || 0) >= 100).length;
  const rawProgress = total > 0 ? Math.round(tasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / total) : 0;
  const allText = tasks.map((t) => `${t.taskName || ''} ${t.department || ''}`.toLowerCase());
  const presentKeys = CORE_PLAN_STAGES.filter((s) => allText.some((txt) => s.match(txt))).map((s) => s.key);
  const missingStages = CORE_PLAN_STAGES.filter((s) => !presentKeys.includes(s.key)).map((s) => s.label);
  const hasExecutionStages = presentKeys.some((k) => k !== 'design');
  const allTasksDone = total > 0 && completed === total;
  // A plan with only Design (no Store / Production / QC / Dispatch stages) cannot mark the project Completed.
  const isTrulyCompleted = allTasksDone && hasExecutionStages;
  const planStatus: 'planned' | 'in_progress' | 'completed' =
    isTrulyCompleted ? 'completed' : rawProgress > 0 || completed > 0 ? 'in_progress' : 'planned';
  return { total, completed, rawProgress, allTasksDone, hasExecutionStages, isTrulyCompleted, missingStages, planStatus };
}
