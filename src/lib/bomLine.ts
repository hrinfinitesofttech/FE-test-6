/**
 * BOM line helpers: process codes (a line may need several, stored as "OC+B") and the weight of a line
 * worked out from its thickness, size and material.
 */

export const PROCESSES: { code: string; label: string; cls: string }[] = [
  { code: 'C', label: 'Cutting Laser & Plasma', cls: 'bg-blue-100 text-blue-900 border-blue-300' },
  { code: 'B', label: 'Bending', cls: 'bg-purple-100 text-purple-900 border-purple-300' },
  { code: 'OC', label: 'Other Cutting', cls: 'bg-amber-100 text-amber-900 border-amber-300' },
  { code: 'P', label: 'Purchase & Store', cls: 'bg-emerald-100 text-emerald-900 border-emerald-300' },
  { code: 'M', label: 'Machining', cls: 'bg-rose-100 text-rose-900 border-rose-300' },
];

/** "OC+B", "oc, b", "C/B" → ['OC', 'B'] (known codes only, in the order given). */
export function processList(code?: string): string[] {
  const known = new Set(PROCESSES.map((p) => p.code));
  const list = String(code || '').toUpperCase().replace(/\./g, '').split(/[\s+,/&]+/).filter((c) => known.has(c));
  return Array.from(new Set(list));
}

export const processCode = (list: string[]) => list.join('+');

/** A line that is bought (P) and needs no own process is a purchase line. */
export const isPurchase = (code?: string) => {
  const list = processList(code);
  return list.length > 0 && list.every((c) => c === 'P');
};

// g/cm³
const DENSITY: [RegExp, number][] = [
  [/\b(AL|ALU|ALUMINI?UM)\b/i, 2.7],
  [/\b(CU|COPPER)\b/i, 8.96],
  [/\bBRASS\b/i, 8.5],
  [/\bSS\s*-?\s*31[06]/i, 7.98],
  [/\bSS\b|STAINLESS/i, 7.93],
  [/\b(MS|M\.S|CS|GI|CRC|HRC|EN\s*\d+|IS\s*2062|MILD)\b/i, 7.85],
];

/** Density of a material name; plain steel when the name says nothing known. */
export function densityOf(mat?: string) {
  const text = String(mat || '');
  return DENSITY.find(([re]) => re.test(text))?.[1] ?? 7.85;
}

const num = (s: string) => {
  const m = s.match(/\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : NaN;
};

/**
 * Weight of ONE piece in kg, or null when the size cannot be read.
 *  - plate / sheet: "7868 X 5500 LG" with THK 5            → L × W × T
 *  - circle:        "OD 2540" (or "DIA 200") with THK 8     → π/4 × OD² × T
 *  - ring:          "OD 500 X ID 300" with THK 10           → π/4 × (OD² − ID²) × T
 * Sizes in mm. A thickness like "5, 4" (two values) is not a single plate, so it is not guessed.
 */
export function pieceWeightKg(thk?: string, size?: string, mat?: string): number | null {
  const t = String(thk || '').trim();
  if (!t || /\d\s*[,/&]\s*\d/.test(t)) return null;
  const T = num(t);
  const s = String(size || '').toUpperCase().replace(/MM/g, ' ');
  if (!(T > 0) || !s.trim()) return null;
  const rho = densityOf(mat);
  const od = s.match(/(?:OD|O\.D|DIA|Ø|⌀)\s*[-:]?\s*(\d+(?:\.\d+)?)/);
  if (od) {
    const id = s.match(/(?:ID|I\.D)\s*[-:]?\s*(\d+(?:\.\d+)?)/);
    const D = Number(od[1]);
    const d = id ? Number(id[1]) : 0;
    if (!(D > 0) || d >= D) return null;
    return (Math.PI / 4) * (D * D - d * d) * T * rho / 1e6;
  }
  const dims = s.split(/\s*[X×*]\s*/).map(num).filter((n) => n > 0);
  if (dims.length >= 2) return dims[0] * dims[1] * T * rho / 1e6;
  return null;
}

/** The line's weight per piece: the one typed in, else the worked-out one. */
export function lineWeight(item: any): { piece: number | null; auto: boolean } {
  const typed = Number(item?.weight);
  if (item?.weight !== undefined && item?.weight !== null && item?.weight !== '' && typed >= 0) return { piece: typed, auto: false };
  return { piece: pieceWeightKg(item?.thk ?? item?.thickness, item?.size, item?.mat ?? item?.materialGrade ?? item?.material), auto: true };
}

export const kg = (n: number | null) => (n === null ? '' : n >= 100 ? n.toFixed(1) : n.toFixed(2));
