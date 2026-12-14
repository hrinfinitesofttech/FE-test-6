'use client';

import { useEffect, useRef } from 'react';

/**
 * Call `load` now and every `ms` while the tab is visible; when a hidden tab is shown again it loads at once.
 * The live server answers one request at a time, so background tabs that keep polling slow down everyone.
 */
export function usePoll(load: () => unknown, ms: number) {
  const latest = useRef(load);
  latest.current = load;
  useEffect(() => {
    const run = () => { if (!document.hidden) latest.current(); };
    latest.current();
    const timer = window.setInterval(run, ms);
    document.addEventListener('visibilitychange', run);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', run);
    };
  }, [ms]);
}
