/** Same rule as the server (apps/store/catalog.py full_name): the full item name is name + type / size + other size
 * + thickness + length x width + grade + (brand), each part only when the name does not already say it. */
const norm = (v: unknown) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const g = (n: number) => String(Number(n.toFixed(6)));

export interface NameParts {
  variant?: string;
  size?: string;
  grade?: string;
  brand?: string;
  t?: number | string | null;
  l?: number | string | null;
  w?: number | string | null;
}

export function fullItemName(name: string, p: NameParts = {}): string {
  let out = String(name || '').trim();
  const t = Number(p.t) || 0, l = Number(p.l) || 0, w = Number(p.w) || 0;
  const parts = [p.variant, p.size, t ? `${g(t)}mm` : '', l && w ? `${g(l)}x${g(w)}` : l ? `L ${g(l)}` : '', p.grade];
  for (const raw of parts) {
    const part = String(raw || '').trim();
    if (part && !norm(out).includes(norm(part))) out = `${out} ${part}`;
  }
  const brand = String(p.brand || '').trim();
  if (brand && !norm(out).includes(norm(brand))) out = `${out} (${brand})`;
  return out.slice(0, 200);
}

/** Older form: name + size + material + (brand). */
export function composeItemName(name: string, size = '', material = '', brand = ''): string {
  return fullItemName(name, { size, grade: material, brand });
}
