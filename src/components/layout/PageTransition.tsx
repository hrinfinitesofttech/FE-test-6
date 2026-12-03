'use client';

import React from 'react';
import { usePathname } from 'next/navigation';

/** Quick fade between routes. Keyed by path so each page mounts fresh. */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="relative w-full min-h-full">
      <div key={pathname} className="w-full min-h-full animate-page-enter">
        {children}
      </div>
    </div>
  );
}

export default PageTransition;
