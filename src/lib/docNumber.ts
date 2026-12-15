// A numbering prefix may hold the year: {YY} becomes 26, {YYYY} becomes 2026 (UTF-{YY}- gives UTF-26-011).
export function fillYear(prefix: string, when: Date = new Date()): string {
  const y = when.getFullYear();
  return String(prefix || '').replace(/\{YYYY\}/g, String(y)).replace(/\{YY\}/g, String(y % 100).padStart(2, '0'));
}

/** Project numbers used to be PRJ-2026-0809; new ones are UTF-26-011. Both are project numbers. */
export const isProjectNumber = (v?: string) => /^(PRJ|UTF)-/i.test(String(v || ''));
