'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useERP } from '@/context/ERPContext';
import { readItemName, useStoreStock } from './storeItems';

export interface PickedItem { partNumber: string; description: string; size: string; thk: string; mat: string }

interface Props extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  value: string;
  /** free typing: the item does not have to be in the store */
  onType: (text: string) => void;
  onPick: (item: PickedItem) => void;
}

const SHOW = 50;

/** Description box of a BOM line that suggests the store's items (with their sizes) while typing. */
export function ItemSuggestInput({ value, onType, onPick, ...rest }: Props) {
  const { itemMasters } = useERP();
  const stockOf = useStoreStock();
  const [style, setStyle] = useState<React.CSSProperties | null>(null);
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const open = !!style;

  const found = useMemo(() => {
    if (!open) return [];
    const words = value.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return (itemMasters || []).filter((m: any) => {
      const text = `${m.itemName} ${m.itemCode} ${m.specification || ''}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }, [open, value, itemMasters]);

  const place = () => {
    const r = input.current!.getBoundingClientRect();
    const width = Math.min(Math.max(r.width, 440), window.innerWidth - 16);
    const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
    const below = window.innerHeight - r.bottom;
    const up = below < 260 && r.top > below;
    const maxHeight = Math.max(160, Math.min(320, (up ? r.top : below) - 12));
    setStyle({ left, width, maxHeight, ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }) });
  };

  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => { if (!panel.current?.contains(e.target as Node) && e.target !== input.current) setStyle(null); };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('scroll', outside, true);
    return () => { document.removeEventListener('pointerdown', outside, true); document.removeEventListener('scroll', outside, true); };
  }, [open]);

  useEffect(() => { panel.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' }); }, [active]);

  const choose = (m: any) => {
    onPick({ partNumber: m.itemCode, description: m.itemName, ...readItemName(m.itemName, m.specification) });
    setStyle(null);
  };
  const shown = found.slice(0, SHOW);

  return (
    <>
      <input
        {...rest}
        ref={input}
        type="text"
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        value={value}
        onChange={(e) => { onType(e.target.value); setActive(-1); place(); }}
        onFocus={() => { if (value) place(); }}
        onBlur={() => setTimeout(() => { if (document.activeElement !== input.current) setStyle(null); }, 150)}
        onKeyDown={(e) => {
          if (!open) return;
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, shown.length - 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
          else if (e.key === 'Enter' && shown[active]) { e.preventDefault(); choose(shown[active]); }
          else if (e.key === 'Escape' || e.key === 'Tab') setStyle(null);
        }}
      />
      {open && value.trim() && createPortal(
        <div ref={panel} className="erp-dd fixed z-[9999] flex flex-col" style={style!} onMouseDown={(e) => e.preventDefault()}>
          <div role="listbox" className="erp-dd-list">
            {!shown.length && <div className="erp-dd-empty">Not in the store. Keep the typed name; the store can order it from the BOM.</div>}
            {shown.map((m: any, i) => {
              const s = stockOf(m.itemCode, m.itemName);
              return (
                <button type="button" role="option" aria-selected={false} data-active={i === active} key={m.id || m.itemCode} className="erp-dd-item" onMouseEnter={() => setActive(i)} onClick={() => choose(m)}>
                  <span className="min-w-0 flex-1">
                    <span className="erp-dd-main">{m.itemName}</span>
                    <span className="erp-dd-sub">{m.itemCode}</span>
                  </span>
                  <span className={`shrink-0 text-[11px] font-bold ${s.qty > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{s.qty > 0 ? `Stock ${s.qty} ${s.uom}` : 'No stock'}</span>
                </button>
              );
            })}
            {found.length > SHOW && <div className="erp-dd-empty">{found.length - SHOW} more. Type the size to narrow down.</div>}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

/** "In store: 12 Nos" under a BOM line. */
export function StockNote({ partNumber, name, need }: { partNumber?: string; name: string; need: number }) {
  const stockOf = useStoreStock();
  if (!name.trim()) return null;
  const s = stockOf(partNumber, name);
  const [text, tone] = !s.found ? ['Not in store', 'text-amber-700']
    : s.qty >= need ? [`In store: ${s.qty} ${s.uom}`, 'text-emerald-700']
      : [`In store: ${s.qty} ${s.uom}, short ${+(need - s.qty).toFixed(3)}`, 'text-rose-600'];
  return <span className={`block mt-0.5 text-[10.5px] font-semibold ${tone}`}>{text}</span>;
}
