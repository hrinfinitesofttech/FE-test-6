// A BOM task is done on the BOM page (the BOM is created there), so it is never a design job.
export const isBomTask = (title?: string) => /\bbom\b/i.test(title || '');

// Is this project-planning task design work that belongs on the Design Jobs page?
export function isDesignTask(taskName?: string, persons: string[] = []) {
  const t = (taskName || '').toLowerCase();
  if (isBomTask(t)) return false;
  const p = persons.join(' ').toLowerCase();
  return (
    t.includes('design') ||
    t.includes('drawing') ||
    t.includes('draft') ||
    t.includes('cad') ||
    t.includes('model') ||
    t.includes('ga') ||
    t.includes('p&id') ||
    t.includes('layout') ||
    t.includes('schematic') ||
    p.includes('design')
  );
}
