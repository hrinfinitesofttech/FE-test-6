/** Same rule as the server's store item list: the full item name is name + size + material + (brand), each part only
 * when the name does not already say it. */
const norm = (v: string) => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '');

export function composeItemName(name: string, size = '', material = '', brand = ''): string {
  let out = String(name || '').trim();
  for (const part of [size, material]) {
    if (part && part.trim() && !norm(out).includes(norm(part))) out = `${out} ${part.trim()}`;
  }
  if (brand && brand.trim() && !norm(out).includes(norm(brand))) out = `${out} (${brand.trim()})`;
  return out.slice(0, 200);
}
