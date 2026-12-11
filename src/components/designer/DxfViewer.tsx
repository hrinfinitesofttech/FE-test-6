'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Maximize2, Minus, Plus } from 'lucide-react';
import { parseDxf, type DxfDrawing } from '../../lib/dxf';
import { UmaLoader } from '@/components/common/UmaLoader';

/** Shows a DXF drawing inside the ERP (zoom with the wheel, drag to move), with a button to download the original file. */
export function DxfViewer({ url, name }: { url: string; name: string }) {
  const [drawing, setDrawing] = useState<DxfDrawing | null>(null);
  const [error, setError] = useState('');
  const [view, setView] = useState({ x: 0, y: 0, w: 100, h: 100 });
  const box = useRef<HTMLDivElement>(null);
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

  if (error) return <p className="text-xs text-red-600 p-3">{error}</p>;
  if (!drawing || !fit) return <UmaLoader variant="block" />;

  const b = drawing.bounds!;
  const stroke = Math.max(view.w, view.h) / 450;
  return (
    <div className="rounded-lg border border-slate-300 overflow-hidden bg-[#14181f]">
      <div className="flex items-center gap-1.5 px-2 py-1.5 bg-slate-800 text-slate-100 text-[11px]">
        <span className="mr-auto truncate">{(b.maxX - b.minX).toFixed(1)} × {(b.maxY - b.minY).toFixed(1)} units · {drawing.entityCount} objects</span>
        <button type="button" title="Zoom in" onClick={() => zoom(0.7)} className="p-1 rounded hover:bg-slate-700"><Plus className="w-3.5 h-3.5" /></button>
        <button type="button" title="Zoom out" onClick={() => zoom(1.4)} className="p-1 rounded hover:bg-slate-700"><Minus className="w-3.5 h-3.5" /></button>
        <button type="button" title="Fit to screen" onClick={() => setView(fit)} className="p-1 rounded hover:bg-slate-700"><Maximize2 className="w-3.5 h-3.5" /></button>
        <a href={url} download={name} className="ml-1 px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 flex items-center gap-1"><Download className="w-3 h-3" />Download</a>
      </div>
      <div
        ref={box}
        className="h-[480px] touch-none cursor-grab active:cursor-grabbing select-none"
        onWheel={(e) => {
          const r = box.current!.getBoundingClientRect();
          zoom(e.deltaY > 0 ? 1.15 : 0.87, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
        }}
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
            <polyline key={i} fill="none" stroke={p.color} strokeWidth={stroke} strokeLinejoin="round" strokeLinecap="round"
              points={p.pts.map(([x, y]) => `${x},${-y}`).join(' ') + (p.closed ? ` ${p.pts[0][0]},${-p.pts[0][1]}` : '')} />
          ))}
          {drawing.texts.map((t, i) => (
            <text key={i} x={t.at[0]} y={-t.at[1]} fontSize={t.height} fill={t.color} transform={`rotate(${(-t.rot * 180) / Math.PI} ${t.at[0]} ${-t.at[1]})`}>{t.text}</text>
          ))}
        </svg>
      </div>
    </div>
  );
}
