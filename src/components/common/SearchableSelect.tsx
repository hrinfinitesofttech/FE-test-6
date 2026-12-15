'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAnchoredPanel } from '@/components/ui/useAnchoredPanel';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { OptionText } from '@/components/ui/optionText';

export interface SearchOption {
  value: string;
  label: string;
  group?: string;
  /** extra text that should also match the search, e.g. a mobile number */
  keywords?: string;
}

interface Props {
  options: SearchOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}

/** A dropdown you can type into to find an entry. */

export default function SearchableSelect({ options, value, onChange, placeholder }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const style = useAnchoredPanel(open, button, { minWidth: 300, maxHeight: 340 });
  const selected = options.find((o) => o.value === value);

  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return options.filter((o) => {
      const text = `${o.label} ${o.keywords || ''}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const outside = (e: MouseEvent) => { const t = e.target as Node; if (!box.current?.contains(t) && !panel.current?.contains(t)) setOpen(false); };
    document.addEventListener('mousedown', outside);
    return () => document.removeEventListener('mousedown', outside);
  }, [open]);

  useEffect(() => { list.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' }); }, [active]);

  const show = () => { setQuery(''); setActive(0); setOpen(true); };
  const pick = (v: string) => { onChange(v); setOpen(false); };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, shown.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (shown[active]) pick(shown[active].value); }
    else if (e.key === 'Escape') setOpen(false);
  };

  return (
    <div ref={box} className="relative">
      <button ref={button} type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={placeholder} onClick={() => (open ? setOpen(false) : show())}
        className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 text-left cursor-pointer focus:outline-none focus:border-crm-brand-600 focus:ring-2 focus:ring-crm-brand-600/15">
        <span className={`truncate ${selected ? '' : 'text-slate-500'}`}>{selected?.label || placeholder}</span>
        <ChevronDown className="w-4 h-4 shrink-0 text-slate-400" />
      </button>

      {open && style && createPortal(
        <div ref={panel} className="erp-dd" style={style}
          // a click in the list must not reach a clickable row or card around the field
          onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
          <div className="erp-dd-head">
            <label className="erp-dd-search">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <input autoFocus value={query} onChange={(e) => { setQuery(e.target.value); setActive(0); }} onKeyDown={onKey}
                placeholder="Search options..." aria-label="Search" />
              {value && (
                <button type="button" onClick={() => pick('')} className="shrink-0 hover:text-rose-600 cursor-pointer" aria-label="Clear selection">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </label>
          </div>
          <ul ref={list} role="listbox" className="erp-dd-list min-h-0 flex-1">
            {shown.length === 0 && <li className="erp-dd-empty">No matching options found</li>}
            {shown.map((o, i) => (
              <React.Fragment key={o.value}>
                {o.group && o.group !== shown[i - 1]?.group && <li className="erp-dd-group">{o.group}</li>}
                <li role="option" aria-selected={o.value === value} data-active={i === active}
                  onMouseEnter={() => setActive(i)} onClick={() => pick(o.value)} className="erp-dd-item">
                  <OptionText label={o.label} />
                  {o.value === value && <Check className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />}
                </li>
              </React.Fragment>
            ))}
          </ul>
        </div>,
        document.body
      )}
    </div>
  );
}
