/** Small DXF reader for the drawing preview: LINE, ARC, CIRCLE, ELLIPSE, LWPOLYLINE, POLYLINE, SPLINE, POINT, TEXT/MTEXT and INSERT (blocks). */

export type Pt = [number, number];
export interface DxfPath { pts: Pt[]; color: string; closed?: boolean }
export interface DxfText { at: Pt; text: string; height: number; rot: number; color: string }
export interface DxfDrawing { paths: DxfPath[]; texts: DxfText[]; bounds: { minX: number; minY: number; maxX: number; maxY: number } | null; entityCount: number; unsupported: string[] }

type Group = [number, string];
type Ent = { type: string; g: Group[] };

const ACI: Record<number, string> = { 1: '#ff3b3b', 2: '#ffe14d', 3: '#3ddc6b', 4: '#3de0e0', 5: '#4d7dff', 6: '#ff4dff', 7: '#ffffff', 8: '#808080', 9: '#c0c0c0' };
const aciColor = (n: number) => ACI[n] || (n >= 10 && n < 250 ? `hsl(${((n - 10) * 15) % 360},80%,60%)` : '#ffffff');

const num = (g: Group[], code: number, d = 0) => { const x = g.find((a) => a[0] === code); return x ? parseFloat(x[1]) : d; };
const all = (g: Group[], code: number) => g.filter((a) => a[0] === code).map((a) => parseFloat(a[1]));

function readGroups(text: string): Group[] {
  const lines = text.split(/\r?\n/);
  const out: Group[] = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = parseInt(lines[i].trim(), 10);
    if (Number.isNaN(code)) { i -= 1; continue; }
    out.push([code, lines[i + 1].trim()]);
  }
  return out;
}

function splitEntities(groups: Group[], from: number, to: number): Ent[] {
  const ents: Ent[] = [];
  let cur: Ent | null = null;
  for (let i = from; i < to; i++) {
    const [c, v] = groups[i];
    if (c === 0) { cur = { type: v, g: [] }; ents.push(cur); } else if (cur) cur.g.push([c, v]);
  }
  return ents;
}

function arcPoints(cx: number, cy: number, r: number, a0: number, a1: number): Pt[] {
  let sweep = a1 - a0;
  while (sweep <= 0) sweep += 360;
  const n = Math.max(8, Math.ceil(sweep / 4));
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) { const a = ((a0 + (sweep * i) / n) * Math.PI) / 180; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return pts;
}

function bulgePoints(p: Pt, q: Pt, bulge: number): Pt[] {
  if (!bulge) return [q];
  const dx = q[0] - p[0], dy = q[1] - p[1];
  const d = Math.hypot(dx, dy);
  if (d === 0) return [q];
  const theta = 4 * Math.atan(bulge);
  const r = d / (2 * Math.sin(theta / 2));
  const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
  const h = r * Math.cos(theta / 2);
  const cx = mx - (dy / d) * h, cy = my + (dx / d) * h;
  const a0 = Math.atan2(p[1] - cy, p[0] - cx);
  const n = Math.max(4, Math.ceil(Math.abs(theta) / 0.07));
  const pts: Pt[] = [];
  for (let i = 1; i <= n; i++) { const a = a0 + (theta * i) / n; pts.push([cx + Math.abs(r) * Math.cos(a), cy + Math.abs(r) * Math.sin(a)]); }
  pts[pts.length - 1] = q;
  return pts;
}

function splinePoints(g: Group[]): Pt[] {
  const fx = all(g, 11), fy = all(g, 21);
  if (fx.length >= 2) return fx.map((x, i) => [x, fy[i]] as Pt);
  const cx = all(g, 10), cy = all(g, 20), knots = all(g, 40), deg = num(g, 71, 3);
  const ctrl = cx.map((x, i) => [x, cy[i]] as Pt);
  if (ctrl.length <= deg || knots.length < ctrl.length + deg + 1) return ctrl;
  const t0 = knots[deg], t1 = knots[ctrl.length];
  const out: Pt[] = [];
  const steps = Math.max(40, ctrl.length * 12);
  for (let s = 0; s <= steps; s++) {
    const t = Math.min(t1 - 1e-9, t0 + ((t1 - t0) * s) / steps);
    let k = deg;
    while (k < ctrl.length - 1 && t >= knots[k + 1]) k++;
    const d = ctrl.slice(k - deg, k + 1).map((p) => [...p] as Pt);
    for (let r = 1; r <= deg; r++) for (let j = deg; j >= r; j--) {
      const den = knots[j + 1 + k - r] - knots[j + k - deg];
      const a = den === 0 ? 0 : (t - knots[j + k - deg]) / den;
      d[j] = [(1 - a) * d[j - 1][0] + a * d[j][0], (1 - a) * d[j - 1][1] + a * d[j][1]];
    }
    out.push(d[deg]);
  }
  return out;
}

type Xf = { sx: number; sy: number; rot: number; tx: number; ty: number; bx: number; by: number };
const apply = (p: Pt, f: Xf): Pt => {
  const x = (p[0] - f.bx) * f.sx, y = (p[1] - f.by) * f.sy;
  const c = Math.cos(f.rot), s = Math.sin(f.rot);
  return [x * c - y * s + f.tx, x * s + y * c + f.ty];
};

export function parseDxf(text: string): DxfDrawing {
  const groups = readGroups(text);
  const sections: Record<string, [number, number]> = {};
  for (let i = 0; i < groups.length - 1; i++) {
    if (groups[i][0] === 0 && groups[i][1] === 'SECTION' && groups[i + 1][0] === 2) {
      let j = i + 2;
      while (j < groups.length && !(groups[j][0] === 0 && groups[j][1] === 'ENDSEC')) j++;
      sections[groups[i + 1][1]] = [i + 2, j];
    }
  }
  const layerColor: Record<string, string> = {};
  if (sections.TABLES) {
    for (const e of splitEntities(groups, ...sections.TABLES)) {
      if (e.type === 'LAYER') {
        const name = e.g.find((a) => a[0] === 2)?.[1] || '';
        layerColor[name] = aciColor(Math.abs(num(e.g, 62, 7)));
      }
    }
  }
  const blocks: Record<string, { base: Pt; ents: Ent[] }> = {};
  if (sections.BLOCKS) {
    let cur: { name: string; base: Pt; ents: Ent[] } | null = null;
    for (const e of splitEntities(groups, ...sections.BLOCKS)) {
      if (e.type === 'BLOCK') cur = { name: e.g.find((a) => a[0] === 2)?.[1] || '', base: [num(e.g, 10), num(e.g, 20)], ents: [] };
      else if (e.type === 'ENDBLK') { if (cur) blocks[cur.name] = cur; cur = null; }
      else if (cur) cur.ents.push(e);
    }
  }

  const paths: DxfPath[] = [];
  const texts: DxfText[] = [];
  const unsupported = new Set<string>();
  let count = 0;

  const colorOf = (e: Ent, inherit: string) => {
    const c = num(e.g, 62, 256);
    const t = num(e.g, 420, -1);
    if (t >= 0) return `rgb(${(t >> 16) & 255},${(t >> 8) & 255},${t & 255})`;
    if (c > 0 && c < 256) return aciColor(c);
    const layer = e.g.find((a) => a[0] === 8)?.[1] || '0';
    return inherit || layerColor[layer] || '#ffffff';
  };

  const walk = (ents: Ent[], f: Xf, inherit: string, depth: number) => {
    const add = (pts: Pt[], color: string, closed = false) => { if (pts.length > 1) paths.push({ pts: pts.map((p) => apply(p, f)), color, closed }); };
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      const col = colorOf(e, inherit);
      count++;
      switch (e.type) {
        case 'LINE': add([[num(e.g, 10), num(e.g, 20)], [num(e.g, 11), num(e.g, 21)]], col); break;
        case 'CIRCLE': add(arcPoints(num(e.g, 10), num(e.g, 20), num(e.g, 40), 0, 360), col, true); break;
        case 'ARC': add(arcPoints(num(e.g, 10), num(e.g, 20), num(e.g, 40), num(e.g, 50), num(e.g, 51, 360)), col); break;
        case 'ELLIPSE': {
          const cx = num(e.g, 10), cy = num(e.g, 20), mx = num(e.g, 11), my = num(e.g, 21), ratio = num(e.g, 40, 1);
          const t0 = num(e.g, 41, 0), t1 = num(e.g, 42, Math.PI * 2);
          const pts: Pt[] = [];
          let sw = t1 - t0; while (sw <= 0) sw += Math.PI * 2;
          for (let k = 0; k <= 72; k++) { const t = t0 + (sw * k) / 72; pts.push([cx + mx * Math.cos(t) - my * ratio * Math.sin(t), cy + my * Math.cos(t) + mx * ratio * Math.sin(t)]); }
          add(pts, col); break;
        }
        case 'LWPOLYLINE': {
          const xs: Pt[] = []; const bulges: number[] = [];
          for (const [c, v] of e.g) {
            if (c === 10) { xs.push([parseFloat(v), 0]); bulges.push(0); }
            else if (c === 20 && xs.length) xs[xs.length - 1][1] = parseFloat(v);
            else if (c === 42 && xs.length) bulges[bulges.length - 1] = parseFloat(v);
          }
          const closed = (num(e.g, 70, 0) & 1) === 1;
          const pts: Pt[] = xs.length ? [xs[0]] : [];
          for (let k = 0; k < xs.length - (closed ? 0 : 1); k++) pts.push(...bulgePoints(xs[k], xs[(k + 1) % xs.length], bulges[k]));
          add(pts, col, closed); break;
        }
        case 'POLYLINE': {
          const xs: Pt[] = []; const bulges: number[] = [];
          const closed = (num(e.g, 70, 0) & 1) === 1;
          let j = i + 1;
          while (j < ents.length && ents[j].type !== 'SEQEND') { if (ents[j].type === 'VERTEX') { xs.push([num(ents[j].g, 10), num(ents[j].g, 20)]); bulges.push(num(ents[j].g, 42, 0)); } j++; }
          i = j;
          const pts: Pt[] = xs.length ? [xs[0]] : [];
          for (let k = 0; k < xs.length - (closed ? 0 : 1); k++) pts.push(...bulgePoints(xs[k], xs[(k + 1) % xs.length], bulges[k]));
          add(pts, col, closed); break;
        }
        case 'SPLINE': add(splinePoints(e.g), col, (num(e.g, 70, 0) & 1) === 1); break;
        case 'SOLID': case '3DFACE': {
          const q: Pt[] = [0, 1, 2, 3].map((k) => [num(e.g, 10 + k), num(e.g, 20 + k)] as Pt);
          add([q[0], q[1], q[3], q[2]], col, true); break;
        }
        case 'POINT': { const x = num(e.g, 10), y = num(e.g, 20); add([[x - 0.5, y], [x + 0.5, y]], col); add([[x, y - 0.5], [x, y + 0.5]], col); break; }
        case 'TEXT': case 'MTEXT': case 'ATTRIB': {
          const raw = e.g.filter((a) => a[0] === 1 || a[0] === 3).map((a) => a[1]).join('');
          const textValue = raw.replace(/\\P/g, ' ').replace(/\\[A-Za-z][^;]*;/g, '').replace(/[{}]/g, '').replace(/%%c/gi, 'Ø').replace(/%%d/gi, '°').replace(/%%p/gi, '±');
          const at = apply([num(e.g, 10), num(e.g, 20)], f);
          if (textValue) texts.push({ at, text: textValue, height: num(e.g, 40, 2.5) * Math.abs(f.sy), rot: (num(e.g, 50, 0) * Math.PI) / 180 + f.rot, color: col });
          break;
        }
        case 'INSERT': {
          const b = blocks[e.g.find((a) => a[0] === 2)?.[1] || ''];
          if (!b || depth > 6) break;
          const ins: Xf = { sx: num(e.g, 41, 1), sy: num(e.g, 42, 1), rot: (num(e.g, 50, 0) * Math.PI) / 180, tx: num(e.g, 10), ty: num(e.g, 20), bx: b.base[0], by: b.base[1] };
          const origin = apply([0, 0], f);
          const nested: Xf = { ...ins, sx: ins.sx * f.sx, sy: ins.sy * f.sy, rot: ins.rot + f.rot, tx: apply([ins.tx, ins.ty], { ...f, bx: 0, by: 0 })[0], ty: apply([ins.tx, ins.ty], { ...f, bx: 0, by: 0 })[1] };
          void origin;
          walk(b.ents, nested, col === '#ffffff' ? '' : col, depth + 1);
          break;
        }
        case 'VERTEX': case 'SEQEND': case 'ENDBLK': break;
        default: unsupported.add(e.type); count--;
      }
    }
  };
  const main = sections.ENTITIES ? splitEntities(groups, ...sections.ENTITIES) : [];
  walk(main, { sx: 1, sy: 1, rot: 0, tx: 0, ty: 0, bx: 0, by: 0 }, '', 0);

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of paths) for (const [x, y] of p.pts) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  const bounds = paths.length ? { minX, minY, maxX, maxY } : null;
  return { paths, texts, bounds, entityCount: count, unsupported: [...unsupported] };
}
