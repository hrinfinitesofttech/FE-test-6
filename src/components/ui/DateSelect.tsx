'use client';

import React, { useMemo } from 'react';
import { formatDate } from '@/lib/utils';

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * A date picked from a plain drop-down list (no calendar): last 30 days to one year ahead.
 * Like every <select> in the ERP it can be searched by typing, e.g. "15 Dec".
 */
export function DateSelect({ value, onChange, ...rest }: { value: string; onChange: (v: string) => void; className?: string; 'aria-label': string }) {
  const options = useMemo(() => {
    const now = new Date();
    const list = Array.from({ length: 396 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i - 30);
      const day = d.toLocaleDateString('en-GB', { weekday: 'short' });
      const near = i === 30 ? ' · Today' : i === 31 ? ' · Tomorrow' : '';
      return { value: iso(d), label: `${formatDate(iso(d))} (${day})${near}` };
    });
    // a saved date outside the list stays selectable
    if (value && !list.some((o) => o.value === value)) list.unshift({ value, label: formatDate(value) });
    return list;
  }, [value]);

  return (
    <select value={value || ''} onChange={(e) => onChange(e.target.value)} {...rest}>
      <option value="">Select date...</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}
