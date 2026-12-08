'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { Approvals, DailyEntry, Dispatches, JobsPage, Material, Orders, Planning, Scrap } from '../../../../components/nesting/cutting/pages';
import NestingStore from '../../../../components/nesting/cutting/Store';
import { Dashboard, Reports } from '../../../../components/nesting/cutting/Dashboard';

const SCREENS: Record<string, React.ReactNode> = {
  dashboard: <Dashboard />, internal: <JobsPage type="internal" />, external: <JobsPage type="external" />, approvals: <Approvals />,
  orders: <Orders />, planning: <Planning />, daily: <DailyEntry />, store: <NestingStore />, material: <Material />, scrap: <Scrap />,
  handover: <Dispatches kind="handover" />, delivery: <Dispatches kind="delivery" />, reports: <Reports />,
};

export default function CuttingSectionPage() {
  const section = String(useParams()?.section || 'dashboard');
  return <div key={section} className="p-6 space-y-4">{SCREENS[section] || <p className="text-sm">Page not found.</p>}</div>;
}
