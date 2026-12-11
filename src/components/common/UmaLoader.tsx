import React from 'react';

type Variant = 'screen' | 'page' | 'block';

/**
 * The one loader of the ERP: the company logo inside turning orange / blue rings.
 *  - screen: whole window (reload, login, first data download)
 *  - page:   inside the workspace while a page loads
 *  - block:  inside a card or table while its records load
 * Pure CSS, so it already turns in the server rendered page, before any script runs.
 */
export function UmaLoader({ variant = 'page', message, className = '' }: { variant?: Variant; message?: string; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={`uma-loader uma-loader--${variant} ${className}`}>
      <div className="uma-loader__dial">
        <span className="uma-loader__halo" aria-hidden />
        <span className="uma-loader__arc uma-loader__arc--main" aria-hidden />
        <span className="uma-loader__arc uma-loader__arc--inner" aria-hidden />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/uma-logo.png" alt="Uma Techno Fab" className="uma-loader__logo" />
      </div>
      {message ? <p className="uma-loader__text">{message}</p> : <span className="sr-only">Loading…</span>}
    </div>
  );
}

export default UmaLoader;
