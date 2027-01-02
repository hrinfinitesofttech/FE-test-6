'use client';

import React from 'react';
import { Loader2, ChevronDown } from 'lucide-react';
import {
  LEAD_STATUS_GROUPS,
  LEAD_STATUS_OPTIONS,
  getLeadStatusMeta,
  normalizeLeadStatus,
} from '@/lib/leadStatus';

interface LeadStatusSelectProps {
  value?: string | null;
  onChange: (nextStatus: string) => void;
  disabled?: boolean;
  saving?: boolean;
  variant?: 'inline' | 'field';
  className?: string;
}

export function LeadStatusSelect({
  value,
  onChange,
  disabled = false,
  saving = false,
  variant = 'inline',
  className = '',
}: LeadStatusSelectProps) {
  const normalized = normalizeLeadStatus(value);
  const meta = getLeadStatusMeta(normalized);
  const known = LEAD_STATUS_OPTIONS.some((o) => o.value === normalized);

  const wrapperClass =
    variant === 'inline'
      ? `relative inline-flex items-center rounded-lg border px-2 py-0.5 text-[11.5px] font-semibold shadow-sm transition focus-within:ring-2 focus-within:ring-crm-brand-700/20 ${meta.bg} ${meta.text} ${meta.border} ${disabled || saving ? 'opacity-70' : 'hover:brightness-95'} ${className}`
      : `relative flex items-center w-full rounded-xl border bg-[color:var(--crm-bg-app)] border-[color:var(--crm-border-default)] px-3 py-2 text-xs font-semibold text-[color:var(--crm-text-primary)] focus-within:border-[color:var(--crm-brand-700)] focus-within:ring-2 focus-within:ring-crm-brand-700/15 ${className}`;

  return (
    <div
      className={wrapperClass}
      onClick={(e) => e.stopPropagation()}
    >
      <span className={`w-2 h-2 rounded-full shrink-0 mr-1.5 ${meta.dot}`} aria-hidden="true" />
      <select
        data-no-arrow=""
        value={normalized}
        disabled={disabled || saving}
        onChange={(e) => {
          e.stopPropagation();
          onChange(e.target.value);
        }}
        onClick={(e) => e.stopPropagation()}
        aria-label="Lead status"
        className={`appearance-none bg-transparent pr-5 py-0.5 focus:outline-none cursor-pointer disabled:cursor-wait ${variant === 'field' ? 'w-full' : 'w-auto'}`}
      >
        {!known && (
          <option value={normalized}>{meta.label}</option>
        )}
        {LEAD_STATUS_GROUPS.map((grp) => (
          <optgroup key={grp.key} label={grp.title}>
            {LEAD_STATUS_OPTIONS.filter((o) => o.group === grp.key).map((o) => (
              <option key={o.value} value={o.value} className="text-slate-900 bg-white">
                {o.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <span className={`pointer-events-none absolute flex items-center text-current opacity-70 ${variant === 'field' ? 'right-2.5' : 'right-1.5'}`}>
        {saving ? (
          <Loader2 className="w-3 h-3 animate-spin" />
        ) : (
          <ChevronDown className="w-3 h-3" />
        )}
      </span>
    </div>
  );
}
