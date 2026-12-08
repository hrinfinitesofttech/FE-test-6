'use client';

import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Orders, Requests } from '../../../../components/nesting/jobwork/RequestsOrders';
import { Challans, Movements } from '../../../../components/nesting/jobwork/Movements';
import { Billing, Reports, Tracking, Vendors } from '../../../../components/nesting/jobwork/VendorsBillingReports';
import { JOB_WORK_SECTIONS } from '../../../../components/nesting/jobwork/sections';

const SCREENS: Record<string, React.ReactNode> = {
  requests: <Requests />, orders: <Orders />, outward: <Movements kind="outward" />, inward: <Movements kind="inward" />,
  challans: <Challans />, vendors: <Vendors />, tracking: <Tracking />, billing: <Billing />, reports: <Reports />,
};

export default function JobWorkPage() {
  const section = String(useParams()?.section || 'requests');
  return (
    <div className="p-6 space-y-4">
      <nav className="flex gap-1.5 flex-wrap" aria-label="Job work">
        {JOB_WORK_SECTIONS.map((s) => (
          <Link key={s.slug} href={`/nesting/job-work/${s.slug}`}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${s.slug === section ? 'bg-crm-brand-700 text-white border-crm-brand-700' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}>
            {s.label.replace('Job Work ', '')}
          </Link>
        ))}
      </nav>
      <div key={section} className="space-y-4">{SCREENS[section] || <p className="text-sm">Page not found.</p>}</div>
    </div>
  );
}
