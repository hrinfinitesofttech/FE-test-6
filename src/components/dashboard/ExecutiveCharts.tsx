'use client';

import React, { useMemo } from 'react';
import { useERP } from '../../context/ERPContext';
import { BarPanel, CHART_COLORS, DonutPanel, count, titleCase } from './DashboardKit';
import { HrInsights } from './HrInsights';

const slices = (rows: any[], pick: (r: any) => string) =>
  Object.entries(count(rows || [], (r: any) => titleCase(pick(r) || 'Not set')))
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);

/** The whole company as graphs: sales, projects, purchase, stock and HR. */
export function ExecutiveCharts() {
  const { leads, quotations, projectJobs, purchaseOrders, itemMasters, stockBalances } = useERP();

  const d = useMemo(() => {
    const qty = new Map<string, number>();
    (stockBalances || []).forEach((b: any) => {
      qty.set(b.itemId, (qty.get(b.itemId) || 0) + (Number(b.usableQty) || 0));
    });
    const stock = { 'Out of stock': 0, 'Below reorder': 0, Enough: 0 };
    (itemMasters || []).forEach((it: any) => {
      if (String(it.status || 'Active') === 'Inactive') return;
      const have = qty.get(it.id) ?? 0;
      if (have <= 0) stock['Out of stock'] += 1;
      else if (have <= Number(it.reorderLevel || 0)) stock['Below reorder'] += 1;
      else stock.Enough += 1;
    });
    return {
      leads: slices(leads, (l) => l.status),
      quotations: slices(quotations, (q) => q.status),
      jobs: slices(projectJobs, (j) => j.currentStage || (j as any).stage || j.currentStatus || j.status).map((s) => ({ name: s.name, jobs: s.value })),
      orders: slices(purchaseOrders, (p) => p.status).map((s) => ({ name: s.name, orders: s.value })),
      stock: Object.entries(stock).filter(([, v]) => v > 0).map(([name, value]) => ({ name, value })),
    };
  }, [leads, quotations, projectJobs, purchaseOrders, itemMasters, stockBalances]);

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        <DonutPanel title="Leads by status" data={d.leads} height={200} centerLabel="leads" />
        <DonutPanel title="Quotations by status" data={d.quotations} height={200} centerLabel="quotations" />
        <DonutPanel title="Stock position" data={d.stock} height={200} centerLabel="items" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
        <BarPanel title="Jobs by stage" data={d.jobs} xKey="name" height={200} series={[{ key: 'jobs', label: 'Jobs', color: CHART_COLORS[0] }]} />
        <BarPanel title="Purchase orders by status" data={d.orders} xKey="name" height={200} series={[{ key: 'orders', label: 'Orders', color: CHART_COLORS[2] }]} />
      </div>
      <div className="[&>div]:!p-0">
        <HrInsights />
      </div>
    </div>
  );
}
