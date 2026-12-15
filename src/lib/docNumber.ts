// A numbering prefix may hold the year: {YY} becomes 26, {YYYY} becomes 2026 (UTF-{YY}- gives UTF-26-011).
export function fillYear(prefix: string, when: Date = new Date()): string {
  const y = when.getFullYear();
  return String(prefix || '').replace(/\{YYYY\}/g, String(y)).replace(/\{YY\}/g, String(y % 100).padStart(2, '0'));
}

/** Project numbers used to be PRJ-2026-0809; new ones are UTF-26-011. Both are project numbers. */
export const isProjectNumber = (v?: string) => /^(PRJ|UTF)-/i.test(String(v || ''));

/**
 * Once the server has changed the old PRJ project numbers to UTF numbers, this browser's stored copies
 * (design jobs, plans, lists …) still name the old numbers. The first time the new project list arrives,
 * every stored copy is updated the same way and the page is opened again. Runs once per browser.
 */
export function updateStoredProjectNumbers(projects: any[]): void {
  if (typeof window === 'undefined' || !Array.isArray(projects)) return;
  const FLAG = 'UMA_ERP_utf_project_numbers';
  try {
    if (localStorage.getItem(FLAG)) return;
    const map: Record<string, string> = {};
    projects.forEach((p) => {
      const old = p?.linkedRecords?.oldProjectNumber || p?.linked_records?.oldProjectNumber;
      const now = p?.projectNumber || p?.project_number;
      if (old && now && old !== now) map[old] = now;
    });
    const olds = Object.keys(map).sort((a, b) => b.length - a.length);
    if (!olds.length) return;   // the server has not changed the numbers yet
    const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`(^|[^0-9A-Za-z])(${olds.map(esc).join('|')})(?![0-9])`, 'g');
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (!key) continue;
      if (key.startsWith('UMA_CACHE_')) { localStorage.removeItem(key); continue; }   // read again from the server
      if (!key.startsWith('UMA_ERP_')) continue;
      const value = localStorage.getItem(key);
      if (!value || !value.includes('PRJ-')) continue;
      localStorage.setItem(key, value.replace(pattern, (_m, before, old) => before + map[old]));
    }
    localStorage.setItem(FLAG, new Date().toISOString());
    window.location.reload();
  } catch (_) {}
}
