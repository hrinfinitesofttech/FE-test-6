import React from 'react';
import { HrInsights } from '@/components/dashboard/HrInsights';

/** HR dashboard: quick shortcuts and analytics charts above the existing summary. */
export default function HrDashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <HrInsights />
      {children}
    </>
  );
}
