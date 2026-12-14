'use client';

import React from 'react';
import { PROCESSES, processCode, processList } from '@/lib/bomLine';

/** Tick one or more processes for a BOM line (e.g. Other Cutting + Bending). At least one stays ticked. */
export function ProcessPicker({ value, onChange, compact }: { value?: string; onChange: (code: string) => void; compact?: boolean }) {
  const picked = processList(value);
  const toggle = (code: string) => {
    const next = picked.includes(code) ? picked.filter((c) => c !== code) : [...picked, code];
    if (next.length) onChange(processCode(PROCESSES.map((p) => p.code).filter((c) => next.includes(c))));
  };
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label="Process">
      {PROCESSES.map((p) => {
        const on = picked.includes(p.code);
        return (
          <button key={p.code} type="button" onClick={() => toggle(p.code)} aria-pressed={on} title={`${p.code} = ${p.label}`}
            className={`rounded border font-mono font-bold cursor-pointer transition ${compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-[11px]'} ${on ? p.cls : 'bg-white text-slate-400 border-slate-200 hover:border-slate-400'}`}>
            {p.code}{!compact && <span className="font-sans font-semibold ml-1">{p.label}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** The process codes of a line as coloured badges. */
export function ProcessBadges({ code }: { code?: string }) {
  const list = processList(code);
  return (
    <span className="inline-flex flex-wrap justify-center gap-1">
      {(list.length ? list : ['C']).map((c) => {
        const p = PROCESSES.find((x) => x.code === c)!;
        return <span key={c} className={`px-2 py-0.5 rounded font-mono font-black text-[11px] border ${p.cls}`} title={`${c} = ${p.label}`}>{c}</span>;
      })}
    </span>
  );
}
