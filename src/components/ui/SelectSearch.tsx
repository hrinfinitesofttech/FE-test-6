'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Search } from 'lucide-react';

type Option = { value: string; label: string; disabled: boolean; group: string };
type Open = { el: HTMLSelectElement; options: Option[]; style: React.CSSProperties };

const eligible = (t: EventTarget | null): HTMLSelectElement | null => {
  const el = t instanceof Element ? t.closest('select') : null;
  return el && !el.disabled && !el.multiple && el.size <= 1 && !el.dataset.native ? el : null;
};

/**
 * Makes every <select> in the ERP a type-to-search dropdown: the native list is not opened,
 * this panel is shown instead and the chosen value is put back into the same <select>,
 * so each form keeps working through its own onChange.
 */
export function SelectSearch() {
  const [open, setOpen] = useState<Open | null>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const show = (el: HTMLSelectElement, first = '') => {
      const options = Array.from(el.options).map((o) => ({
        value: o.value,
        label: o.label || o.text,
        disabled: o.disabled,
        group: o.parentElement instanceof HTMLOptGroupElement ? o.parentElement.label : '',
      }));
      const r = el.getBoundingClientRect();
      const width = Math.min(Math.max(r.width, 220), window.innerWidth - 16);
      const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
      const below = window.innerHeight - r.bottom;
      const up = below < 260 && r.top > below;
      const height = Math.max(160, Math.min(320, (up ? r.top : below) - 12));
      setQuery(first);
      setActive(Math.max(0, first ? 0 : el.selectedIndex));
      setOpen({ el, options, style: { left, width, maxHeight: height, ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }) } });
    };

    let start = { x: 0, y: 0 };
    const mouse = (e: MouseEvent) => {
      const el = eligible(e.target);
      if (!el || e.button !== 0) return;
      e.preventDefault();
      show(el);
    };
    const touchStart = (e: TouchEvent) => { start = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
    // a tap (not a scroll) on a select: stop the phone's own picker
    const touchEnd = (e: TouchEvent) => {
      const el = eligible(e.target);
      const t = e.changedTouches[0];
      if (!el || Math.hypot(t.clientX - start.x, t.clientY - start.y) > 10) return;
      e.preventDefault();
      show(el);
    };
    const key = (e: KeyboardEvent) => {
      const el = eligible(e.target);
      if (!el || e.ctrlKey || e.metaKey || e.altKey) return;
      const typing = e.key.length === 1 && e.key !== ' ';
      if (!typing && !['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
      e.preventDefault();
      show(el, typing ? e.key : '');
    };
    document.addEventListener('mousedown', mouse, true);
    document.addEventListener('touchstart', touchStart, { capture: true, passive: true });
    document.addEventListener('touchend', touchEnd, { capture: true, passive: false });
    document.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('mousedown', mouse, true);
      document.removeEventListener('touchstart', touchStart, true);
      document.removeEventListener('touchend', touchEnd, true);
      document.removeEventListener('keydown', key, true);
    };
  }, []);

  // close on a click outside, on page scroll or resize
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => { if (!panel.current?.contains(e.target as Node)) setOpen(null); };
    const resize = () => { if (window.innerWidth >= 1024) setOpen(null); };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('scroll', outside, true);
    window.addEventListener('resize', resize);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('scroll', outside, true);
      window.removeEventListener('resize', resize);
    };
  }, [open]);

  useEffect(() => {
    list.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  if (!open) return null;

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = open.options.filter((o) => words.every((w) => `${o.group} ${o.label}`.toLowerCase().includes(w)));
  const index = Math.min(active, Math.max(0, shown.length - 1));

  const close = () => { const el = open.el; setOpen(null); el.focus({ preventScroll: true }); };
  const choose = (o?: Option) => {
    if (!o || o.disabled) return;
    const { el } = open;
    close();
    if (el.value === o.value) return;
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(el, o.value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(Math.min(index + 1, shown.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(Math.max(index - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(shown[index]); }
    else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); close(); }
  };

  return createPortal(
    <div
      ref={panel}
      data-select-search
      style={open.style}
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed z-[9999] flex flex-col rounded-xl border border-[color:var(--crm-border-strong)] bg-white shadow-2xl overflow-hidden text-xs"
    >
      <div className="flex items-center gap-2 px-2.5 border-b border-[color:var(--crm-border-default)]">
        <Search className="w-3.5 h-3.5 text-crm-brand-700 flex-shrink-0" />
        <input
          autoFocus
          value={query}
          onChange={(e) => { setQuery(e.target.value); setActive(0); }}
          onKeyDown={onKey}
          placeholder="Type to search..."
          aria-label="Search options"
          className="flex-1 min-w-0 py-2 bg-transparent outline-none text-[13px] text-slate-800"
        />
      </div>
      <div ref={list} role="listbox" className="overflow-y-auto py-1">
        {!shown.length && <div className="px-3 py-3 text-center text-slate-400">Nothing matches</div>}
        {shown.map((o, i) => (
          <React.Fragment key={`${o.group}-${o.value}-${i}`}>
            {o.group && o.group !== shown[i - 1]?.group && <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase text-slate-400">{o.group}</div>}
            <button
              type="button"
              role="option"
              aria-selected={o.value === open.el.value}
              data-active={i === index}
              disabled={o.disabled}
              onMouseEnter={() => setActive(i)}
              onClick={() => choose(o)}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left cursor-pointer disabled:opacity-50 ${i === index ? 'bg-crm-brand-50 text-crm-brand-800' : 'text-slate-700'}`}
            >
              <span className="min-w-0 break-words">{o.label}</span>
              {o.value === open.el.value && <Check className="w-3.5 h-3.5 flex-shrink-0 text-crm-brand-700" />}
            </button>
          </React.Fragment>
        ))}
      </div>
    </div>,
    document.body
  );
}
