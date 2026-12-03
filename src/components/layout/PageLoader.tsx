'use client';

import React from 'react';

/** Skeleton of a typical ERP page, shown while the page's primary data loads for the first time. */
export function PageLoader() {
  return (
    <div role="status" aria-live="polite" aria-label="Loading data" className="w-full space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="erp-skeleton h-6 w-56" />
          <div className="erp-skeleton h-3.5 w-80 max-w-[60vw]" />
        </div>
        <div className="erp-skeleton h-9 w-32" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="erp-card p-4 space-y-3">
            <div className="erp-skeleton h-3 w-24" />
            <div className="erp-skeleton h-7 w-20" />
          </div>
        ))}
      </div>
      <div className="erp-card p-4 space-y-3">
        <div className="erp-skeleton h-9 w-full max-w-sm" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="erp-skeleton h-9 w-full" style={{ opacity: 1 - i * 0.12 }} />
        ))}
      </div>
      <span className="sr-only">Loading data…</span>
    </div>
  );
}
