'use client';

import { useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react';

/**
 * Where a drop-down list goes on screen. The list is drawn on top of the page (in a portal),
 * not inside the field's box, so a modal, a table or a scrolling panel never cuts it off.
 * It opens below the field, or above it when there is more room there, and follows the
 * field while the page scrolls.
 */
export function useAnchoredPanel(
  open: boolean,
  anchor: RefObject<HTMLElement | null>,
  { minWidth = 260, maxHeight = 360, gap = 6, align = 'left' }: { minWidth?: number; maxHeight?: number; gap?: number; align?: 'left' | 'right' } = {}
): CSSProperties | null {
  const [style, setStyle] = useState<CSSProperties | null>(null);

  useLayoutEffect(() => {
    if (!open) {
      setStyle(null);
      return;
    }
    const place = () => {
      const el = anchor.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const width = Math.min(Math.max(r.width, minWidth), vw - 16);
      const left = Math.max(8, Math.min(align === 'right' ? r.right - width : r.left, vw - width - 8));
      const below = vh - r.bottom - gap - 8;
      const above = r.top - gap - 8;
      const up = below < Math.min(maxHeight, 240) && above > below;
      const room = Math.max(120, Math.min(maxHeight, up ? above : below));
      setStyle({
        position: 'fixed',
        left,
        width,
        maxHeight: room,
        zIndex: 10000,
        display: 'flex',
        flexDirection: 'column',
        ...(up ? { bottom: vh - r.top + gap } : { top: r.bottom + gap }),
      });
    };
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [open, anchor, minWidth, maxHeight, gap, align]);

  return style;
}
