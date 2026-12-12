'use client';

import React from 'react';
import { RefreshCw } from 'lucide-react';

const tool = 'h-8 rounded-[10px] border border-[color:var(--line)] bg-[color:var(--panel)] text-[13px] font-semibold text-[color:var(--ink)] cursor-pointer';

/** The view dropdown and the refresh button that sit in a nesting list's toolbar. */
export function ListTools({ value, onChange, options, onRefresh }: { value: string; onChange: (v: string) => void; options: [string, string][]; onRefresh: () => void }) {
  return (
    <>
      <select aria-label="Show" className={`${tool} px-2`} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
      <button type="button" className={`${tool} w-8 flex items-center justify-center`} onClick={onRefresh} title="Refresh" aria-label="Refresh"><RefreshCw className="w-4 h-4" /></button>
    </>
  );
}

export const Problem = ({ text }: { text: string }) =>
  text ? <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 p-3 rounded-xl mb-2">{text}</p> : null;
