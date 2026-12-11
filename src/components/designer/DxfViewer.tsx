'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Contrast, Download, Expand, Maximize2, Minus, Plus, Shrink } from 'lucide-react';
import { parseDxf, type DxfDrawing } from '../../lib/dxf';
import { UmaLoader } from '@/components/common/UmaLoader';

/** DXF colours are chosen for a black screen: on white paper the pale ones are darkened. */
const onPaper = (c: string) => {
  const fixed: Record<string, string> = { '#ffffff': '#111827', '#ffe14d': '#a16207', '#3ddc6b': '#15803d', '#3de0e0': '#0e7490', '#c0c0c0': '#4b5563' };
  if (fixed[c]) return fixed[c];
  if (c.startsWith('hsl')) return c.replace('60%)', '36%)');
  const rgb = c.match(/^rgb\((\d+),(\d+),(\d+)\)$/);
  return rgb && Number(rgb[1]) + Number(rgb[2]) + Number(rgb[3]) > 600 ? '#111827' : c;
};

/** Shows a DXF drawing inside the ERP (zoom with the wheel, drag to move, full screen), with a button to download the original file. */
export function DxfViewer({ url, name }: { url: string; name: string }) {
  const [drawing, setDrawing] = useState<DxfDrawing | null>(null);
  const [error, setError] = useState('');
  const [view, setView] = useState({ x: 0, y: 0, w: 100, h: 100 });
  const box = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [paper, setPaper] = useState(true);
  const [full, setFull] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let live = true;
    setDrawing(null); setError('');
    fetch(url)
      .then((r) => { if (!r.ok) throw new Error('The file could not be loaded'); return r.arrayBuffer(); })
      .then((buf) => {
        const d = parseDxf(new TextDecoder('utf-8').decode(buf));
        if (!live) return;
        if (!d.bounds) throw new Error('No drawing lines found in this file');
        setDrawing(d);
      })
      .catch((e) => live && setError(e?.message || 'The drawing could not be shown'));
    return () => { live = false; };
  }, [url]);

  const fit = useMemo(() => {
    if (!drawing?.bounds) return null;
    const { minX, minY, maxX, maxY } = drawing.bounds;
    const w = Math.max(maxX - minX, 1), h = Math.max(maxY - minY, 1), pad = Math.max(w, h) * 0.05;
    // y is flipped for the screen
    return { x: minX - pad, y: -maxY - pad, w: w + pad * 2, h: h + pad * 2 };
  }, [drawing]);
  useEffect(() => { if (fit) setView(fit); }, [fit]);

  const zoom = (k: number, cx = 0.5, cy = 0.5) => setView((v) => ({ x: v.x + v.w * cx * (1 - k), y: v.y + v.h * cy * (1 - k), w: v.w * k, h: v.h * k }));

  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === wrap.current);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // a native, non-passive listener: the wheel zooms the drawing without also scrolling the page
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoom(e.deltaY > 0 ? 1.15 : 0.87, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [drawing, fit]);

  if (error) return <p className="text-xs text-red-600 p-3">{error}</p>;
  if (!drawing || !fit) return <UmaLoader variant="block" />;

  const b = drawing.bounds!;
  const ink = (c: string) => (paper ? onPaper(c) : c);
  const btn = 'p-1 rounded hover:bg-slate-700 cursor-pointer';
  return (
    <div ref={wrap} className={`rounded-lg border border-slate-300 overflow-hidden flex flex-col ${paper ? 'bg-[#ffffff]' : 'bg-[#14181f]'}`}>
      <div className="flex items-center gap-1.5 px-2 py-1.5 bg-slate-800 text-slate-100 text-[11px]">
        <span className="mr-auto truncate">{(b.maxX - b.minX).toFixed(1)} × {(b.maxY - b.minY).toFixed(1)} units · {drawing.entityCount} objects</span>
        <button type="button" title="Zoom in" onClick={() => zoom(0.7)} className="p-1 rounded hover:bg-slate-700"><Plus className="w-3.5 h-3.5" /></button>
        <button type="button" title="Zoom out" onClick={() => zoom(1.4)} className="p-1 rounded hover:bg-slate-700"><Minus className="w-3.5 h-3.5" /></button>
        <button type="button" title="Fit to screen" onClick={() => setView(fit)} className={btn}><Maximize2 className="w-3.5 h-3.5" /></button>
        <button type="button" title={paper ? 'Black background' : 'White background'} onClick={() => setPaper((v) => !v)} className={btn}><Contrast className="w-3.5 h-3.5" /></button>
        <button type="button" title={full ? 'Close full screen' : 'Full screen'} onClick={() => (full ? document.exitFullscreen() : wrap.current?.requestFullscreen())} className={btn}>
          {full ? <Shrink className="w-3.5 h-3.5" /> : <Expand className="w-3.5 h-3.5" />}
        </button>
        <a href={url} download={name} className="ml-1 px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 flex items-center gap-1"><Download className="w-3 h-3" />Download</a>
      </div>
      <div
        ref={box}
        className={`${full ? 'flex-1 min-h-0' : 'h-[65vh] min-h-[360px]'} touch-none cursor-grab active:cursor-grabbing select-none`}
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}
        onPointerUp={() => { drag.current = null; }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const r = box.current!.getBoundingClientRect();
          const dx = ((e.clientX - drag.current.x) / r.width) * view.w, dy = ((e.clientY - drag.current.y) / r.height) * view.h;
          drag.current = { x: e.clientX, y: e.clientY };
          setView((v) => ({ ...v, x: v.x - dx, y: v.y - dy }));
        }}
      >
        <svg viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} preserveAspectRatio="xMidYMid meet" className="w-full h-full" data-testid="dxf-svg">
          {drawing.paths.map((p, i) => (
            <polyline key={i} fill="none" stroke={ink(p.color)} strokeWidth={1.6} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round"
              points={p.pts.map(([x, y]) => `${x},${-y}`).join(' ') + (p.closed ? ` ${p.pts[0][0]},${-p.pts[0][1]}` : '')} />
          ))}
          {drawing.texts.map((t, i) => (
            <text key={i} x={t.at[0]} y={-t.at[1]} fontSize={t.height} fill={ink(t.color)} transform={`rotate(${(-t.rot * 180) / Math.PI} ${t.at[0]} ${-t.at[1]})`}>{t.text}</text>
          ))}
        </svg>
      </div>
    </div>
  );
}
