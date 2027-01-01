'use client';

import React from 'react';
import Link from 'next/link';
import {
  Banknote, CalendarCheck, CalendarPlus, ClipboardList, Clock, FileText, FolderPlus, Layers, MapPin,
  PackageCheck, PackageMinus, PackagePlus, PhoneCall, Plus, Receipt, Scissors, ShoppingCart, Truck, UserPlus, Wrench,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { getPageGrants, isTrueSuperAdmin } from '../../lib/pageRegistry';
import { isCompanyAdmin } from '../../lib/companyAdmin';
import { userModuleIds } from '../../lib/departmentModules';

type Action = { label: string; href: string; page?: string; icon: React.ComponentType<{ className?: string }>; view?: boolean };

/** The daily work of each department, most used first. `?new=1` opens the page's add form. */
export const QUICK_ACTIONS: Record<string, Action[]> = {
  crm: [
    { label: 'New Lead', href: '/crm/leads/new', page: 'crm.leads', icon: Plus },
    { label: 'New Inquiry', href: '/crm/enquiries/new', page: 'crm.enquiries', icon: ClipboardList },
    { label: 'New Quotation', href: '/crm/quotations/new', page: 'crm.quotations', icon: FileText },
    { label: 'Add Follow-up', href: '/crm/follow-ups/new', page: 'crm.follow-ups', icon: PhoneCall },
    { label: 'Add Site Visit', href: '/crm/visits/new', page: 'crm.visits', icon: MapPin },
    { label: 'New Customer', href: '/crm/customers/add', page: 'crm.customers', icon: UserPlus },
  ],
  projects: [
    { label: 'Create Project', href: '/projects/list?new=1', page: 'projects.list', icon: FolderPlus },
    { label: 'New Planning', href: '/projects/planning/new', page: 'projects.planning', icon: CalendarPlus },
    { label: 'My Tasks', href: '/projects/tasks', page: 'projects.tasks', icon: ClipboardList, view: true },
  ],
  designer: [
    { label: 'Design Jobs', href: '/designer/jobs', page: 'designer.jobs', icon: ClipboardList, view: true },
    { label: 'New BOM', href: '/designer/bom?new=1', page: 'designer.bom', icon: Layers },
  ],
  nesting: [
    { label: 'New Cutting Work', href: '/nesting/cutting?new=1', page: 'nesting.jobs', icon: Scissors },
    { label: 'Sheet Store', href: '/nesting/store', page: 'nesting.cutting-store', icon: PackageCheck, view: true },
  ],
  purchase: [
    { label: 'Store Material Requisition', href: '/purchase/requisition?new=1', page: 'purchase.requisition', icon: ClipboardList },
    { label: 'Purchase Request', href: '/purchase/requests?new=1', page: 'purchase.requests', icon: Plus },
    { label: 'Purchase Order', href: '/purchase/po?new=1', page: 'purchase.po', icon: ShoppingCart },
    { label: 'New Supplier', href: '/purchase/suppliers/add', page: 'purchase.suppliers', icon: UserPlus },
  ],
  store: [
    { label: 'New GRN', href: '/store/grn?new=1', page: 'store.grn', icon: PackageCheck },
    { label: 'Material Issue', href: '/store/material-issue?new=1', page: 'store.material-issue', icon: PackageMinus },
    { label: 'Material Return', href: '/store/material-return?new=1', page: 'store.material-return', icon: PackagePlus },
    { label: 'New Item', href: '/store/items/add', page: 'store.items', icon: Plus },
  ],
  production: [
    { label: 'Production Planning', href: '/production/planning', page: 'production.planning', icon: CalendarPlus, view: true },
    { label: 'Cutting Request', href: '/production/cutting', page: 'production.cutting', icon: Scissors, view: true },
    { label: 'Daily Routine', href: '/production/worker-daily-routine', page: 'production.worker-daily-routine', icon: ClipboardList, view: true },
    { label: 'Delivery Challan', href: '/production/dispatch', page: 'production.dispatch', icon: Truck, view: true },
  ],
  accounting: [
    { label: 'Sales Invoice', href: '/accounting/sales-invoices?new=1', page: 'accounting.sales-invoices', icon: Receipt },
    { label: 'Purchase Invoice', href: '/accounting/purchase-invoices?new=1', page: 'accounting.purchase-invoices', icon: FileText },
    { label: 'Voucher Entry', href: '/accounting/vouchers', page: 'accounting.vouchers', icon: Banknote, view: true },
    { label: 'Payment Request', href: '/accounting/payment-requests', page: 'accounting.payment-requests', icon: Banknote, view: true },
  ],
  maintenance: [
    { label: 'Add Machine', href: '/maintenance/assets?new=1', page: 'maintenance.assets', icon: Plus },
    { label: 'Service Requests', href: '/maintenance/service-requests', page: 'maintenance.service-requests', icon: Wrench, view: true },
    { label: 'Breakdowns', href: '/maintenance/breakdowns', page: 'maintenance.breakdowns', icon: Wrench, view: true },
  ],
  hr: [
    { label: 'Add Employee', href: '/hr/employees/add', page: 'hr.employees', icon: UserPlus },
    { label: 'Attendance', href: '/hr/attendance', page: 'hr.attendance', icon: CalendarCheck, view: true },
    { label: 'Leave Approvals', href: '/hr/leave-approvals', page: 'hr.leave-approvals', icon: ClipboardList, view: true },
  ],
  // self service: every employee
  hrms: [
    { label: 'Punch In / Out', href: '/my/attendance', icon: Clock },
    { label: 'Apply Leave', href: '/my/leaves', icon: CalendarPlus },
    { label: 'Missed Punch', href: '/my/missed-punch', icon: CalendarCheck },
    { label: 'Overtime', href: '/my/overtime', icon: Clock },
    { label: 'Payslips', href: '/my/payslips', icon: Banknote },
  ],
};

/** Shortcut buttons for the given departments; only what the signed-in user may actually do. */
export function QuickActions({ modules, limit = 6 }: { modules: string[]; limit?: number }) {
  const { currentUser } = useERP();
  const admin = isTrueSuperAdmin(currentUser) || isCompanyAdmin(currentUser);
  const grants = getPageGrants(currentUser);
  const mine = userModuleIds(currentUser);

  const allowed = (module: string, a: Action) => {
    if (!a.page || isTrueSuperAdmin(currentUser)) return true;
    // page access decides, also for an admin who was given only View
    if (grants) return !!grants[a.page]?.includes(a.view ? 'view' : 'create');
    return admin || mine.includes(module);
  };
  // one from each department in turn, so a long first list does not push the others out
  const lists = modules.map((m) => (QUICK_ACTIONS[m] || []).filter((a) => allowed(m, a)));
  const items: Action[] = [];
  for (let i = 0; items.length < limit && lists.some((l) => i < l.length); i++) {
    lists.forEach((l) => { if (l[i] && items.length < limit) items.push(l[i]); });
  }
  if (items.length === 0) return null;

  return (
    <nav aria-label="Quick actions" className="flex flex-wrap items-center gap-2">
      {items.map((a, i) => (
        <Link
          key={a.href}
          href={a.href}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[13px] font-semibold border transition whitespace-nowrap ${i === 0
            ? 'bg-crm-brand-700 text-white border-transparent hover:bg-crm-brand-800'
            : 'bg-white text-[color:var(--crm-text-primary)] border-[color:var(--crm-border-default)] hover:border-crm-brand-700/60 hover:bg-crm-brand-50'}`}
        >
          <a.icon className="w-4 h-4" /> {a.label}
        </Link>
      ))}
    </nav>
  );
}
