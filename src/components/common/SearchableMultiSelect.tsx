'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, X } from 'lucide-react';
import { useAnchoredPanel } from '@/components/ui/useAnchoredPanel';
import type { SearchOption } from './SearchableSelect';

interface Props {
  options: SearchOption[];
  value: string[];
  onChange: (value: string[]) => void;
  placeholder: string;
}

/** Type a name, pick it, type the next one: every pick is added and shown as a tag above the search box. */
export default function SearchableMultiSelect({ options, value, onChange, placeholder }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const style = useAnchoredPanel(open, field, { minWidth: 240, maxHeight: 260, gap: 4 });
  const list = useRef<HTMLUListElement>(null);

  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return options.filter((o) => {
      if (value.includes(o.value)) return false;
      const text = `${o.label} ${o.keywords || ''}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }, [options, query, value]);

  useEffect(() => {
    if (!open) return;
    const outside = (e: MouseEvent) => { const t = e.target as Node; if (!box.current?.contains(t) && !list.current?.contains(t)) setOpen(false); };
    document.addEventListener('mousedown', outside);
    return () => document.removeEventListener('mousedown', outside);
  }, [open]);

  useEffect(() => { list.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' }); }, [active]);

  const add = (id: string) => {
    onChange([...value, id]);
    setQuery('');
    setActive(0);
    input.current?.focus();
  };
  const remove = (id: string) => onChange(value.filter((v) => v !== id));
  const nameOf = (id: string) => options.find((o) => o.value === id)?.label || id;

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((i) => Math.min(i + 1, shown.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (open && shown[active]) add(shown[active].value); }
    else if (e.key === 'Escape') setOpen(false);
    else if (e.key === 'Backspace' && !query && value.length) remove(value[value.length - 1]);
  };

  return (
    <div ref={box} className="space-y-2">
      {value.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {value.map((id) => (
            <span key={id} className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-bold">
              {nameOf(id)}
              <button type="button" onClick={() => remove(id)} aria-label={`Remove ${nameOf(id)}`} className="p-0.5 rounded hover:bg-indigo-200 cursor-pointer"><X className="w-3 h-3" /></button>
            </span>
          ))}
          <span className="text-[11px] text-slate-500 font-semibold ml-1">{value.length} selected</span>
        </div>
      )}
      <div ref={field} className="relative">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input ref={input} type="text" role="combobox" aria-expanded={open} aria-label={placeholder} placeholder={placeholder} value={query} autoComplete="off"
          onChange={(e) => { setQuery(e.target.value); setActive(0); setOpen(true); }}
          onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={onKey}
          className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15" />
        {open && style && createPortal(
          <ul ref={list} role="listbox" aria-multiselectable="true" style={{ ...style, display: 'block' }}
            onClick={(e) => e.stopPropagation()}
            className="overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-lg py-1">
            {shown.length === 0 && <li className="px-3 py-2 text-xs text-slate-500">{query ? 'No name matches' : 'Everyone is already selected'}</li>}
            {shown.map((o, i) => (
              <li key={o.value} role="option" aria-selected="false" data-active={i === active} onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => { e.preventDefault(); add(o.value); }}
                className={`px-3 py-2 text-xs cursor-pointer flex items-center justify-between gap-3 ${i === active ? 'bg-indigo-50 text-indigo-900' : 'text-slate-700'}`}>
                <span className="font-semibold truncate">{o.label}</span>
                {o.group && <span className="text-[10px] text-slate-400 shrink-0">{o.group}</span>}
              </li>
            ))}
          </ul>,
          document.body
        )}
      </div>
    </div>
  );
}
