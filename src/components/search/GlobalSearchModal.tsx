'use client';

import { isAdminUser } from '@/lib/isAdmin';
import { isRouteAllowed } from '@/lib/routeAccess';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useERP } from '../../context/ERPContext';
import {
  Search,
  X,
  Briefcase,
  FileText,
  Building,
  ArrowRight,
  Sparkles,
  Users,
  LayoutDashboard,
  Settings,
  ShoppingCart,
  Package,
  Factory,
  Landmark,
  Wrench,
  UserCheck,
  ShieldCheck,
  Compass,
  Layers,
  Database,
  Calendar,
  PhoneCall,
  MapPin,
  TrendingUp,
  FileCheck2,
  Lock,
  Plus,
  ArrowUpRight,
  CornerDownLeft,
  BookOpen,
  ClipboardList,
  FolderOpen,
  Clock,
  UserPlus,
  Receipt,
  FileSpreadsheet,
  Cpu,
  Workflow,
  Truck,
  RotateCcw,
  Scale,
  CheckCircle2,
  DollarSign,
  Boxes,
  Flag,
  CheckSquare,
  AlertTriangle,
  Box,
  PackageCheck,
  CornerUpLeft,
} from 'lucide-react';
import { StatusBadge } from '../workflow/StatusBadge';
import { formatCurrency, formatDate } from '../../lib/utils';

interface PageItem {
  id: string;
  title: string;
  category: string;
  path: string;
  icon: any;
  description: string;
  keywords: string[];
}

export const ERP_PAGES_MASTER: PageItem[] = [
  // Core & Executive
  {
    id: 'page-dash',
    title: 'Executive Dashboard',
    category: 'Core',
    path: '/',
    icon: LayoutDashboard,
    description: 'Executive overview, real-time manufacturing KPIs, active jobs, and revenue metrics.',
    keywords: ['dashboard', 'home', 'main', 'kpi', 'revenue', 'overview', 'stats', 'analytics'],
  },
  {
    id: 'page-notifications',
    title: 'System Notifications Hub',
    category: 'Core',
    path: '/notifications',
    icon: Sparkles,
    description: 'Alerts, approval requests, system notices, and department updates.',
    keywords: ['notifications', 'alerts', 'messages', 'system', 'reminders'],
  },
  {
    id: 'page-profile',
    title: 'My Profile & Account',
    category: 'Core',
    path: '/profile',
    icon: Users,
    description: 'User details, role access, and account settings.',
    keywords: ['profile', 'account', 'user', 'settings', 'password'],
  },


  // 1. CRM & Sales
  {
    id: 'page-crm-dash',
    title: 'CRM & Sales Dashboard',
    category: 'CRM',
    path: '/crm',
    icon: TrendingUp,
    description: 'Commercial enquiry pipeline, deals winning rate, and monthly sales targets.',
    keywords: ['crm', 'sales', 'pipeline', 'funnel', 'revenue', 'commercial'],
  },
  {
    id: 'page-crm-leads',
    title: 'Active CRM Leads Register',
    category: 'CRM',
    path: '/crm/leads',
    icon: UserPlus,
    description: 'Browse, update, delete, and convert commercial inquiries with 360° view.',
    keywords: ['leads', 'crm', 'inquiries', 'prospective', 'clients', 'register'],
  },
  {
    id: 'page-crm-leads-new',
    title: 'Register New Lead',
    category: 'CRM',
    path: '/crm/leads/new',
    icon: Plus,
    description: 'Create new customer lead, machine specifications, budget, and sales engineer assignment.',
    keywords: ['new lead', 'create lead', 'add lead', 'register lead'],
  },
  {
    id: 'page-crm-customers',
    title: 'Corporate Customers Master',
    category: 'CRM',
    path: '/crm/customers',
    icon: Building,
    description: 'Client corporate directory, credit terms, GSTIN numbers, and contact points.',
    keywords: ['customers', 'clients', 'companies', 'customer master', 'directory', 'gst'],
  },
  {
    id: 'page-crm-followups',
    title: 'Client Follow-ups & Reminders',
    category: 'CRM',
    path: '/crm/follow-ups',
    icon: PhoneCall,
    description: 'Scheduled phone calls, WhatsApp discussions, meetings, and follow-up calendar.',
    keywords: ['followups', 'calls', 'meetings', 'reminders', 'schedule'],
  },
  {
    id: 'page-crm-visits',
    title: 'Site Visits & Factory Audits',
    category: 'CRM',
    path: '/crm/visits',
    icon: MapPin,
    description: 'Client plant audits, customer factory visits, and field survey reports.',
    keywords: ['visits', 'site audit', 'plant visit', 'field report'],
  },
  {
    id: 'page-crm-exhibitions',
    title: 'Exhibitions & Trade Expos',
    category: 'CRM',
    path: '/crm/exhibitions',
    icon: Calendar,
    description: 'Trade fair stalls, expo acquisitions, visitor scans, and event leads.',
    keywords: ['exhibitions', 'expo', 'trade fairs', 'events', 'chemtech', 'engiexpo'],
  },
  {
    id: 'page-crm-quotations',
    title: 'Sales Quotations & Proposals',
    category: 'CRM',
    path: '/crm/quotations',
    icon: FileCheck2,
    description: 'Commercial quotes, revision tracking, price breakdowns, and proposal PDFs.',
    keywords: ['quotations', 'proposals', 'quotes', 'estimates', 'commercial offer'],
  },


  // 2. Project & Job Management
  {
    id: 'page-projects-list',
    title: 'Projects & Master Jobs Register',
    category: 'Projects',
    path: '/projects',
    icon: Briefcase,
    description: 'Active Make-to-Order reactor and pressure vessel manufacturing projects.',
    keywords: ['projects', 'jobs', 'mto', 'manufacturing projects', 'work packages'],
  },
  {
    id: 'page-projects-planning',
    title: 'Project Planning & WBS',
    category: 'Projects',
    path: '/projects/planning',
    icon: Compass,
    description: 'Stage planning, work breakdown structure, and milestone scheduling.',
    keywords: ['planning', 'wbs', 'project plan', 'milestones', 'stages'],
  },
  {
    id: 'page-projects-tasks',
    title: 'Task Management (Department-wise)',
    category: 'Projects',
    path: '/projects/tasks',
    icon: CheckSquare,
    description: 'Manage master tasks department-wise (Design, Store, Purchase, Production, Accounts) with multi-line creation.',
    keywords: ['tasks', 'task management', 'department tasks', 'cutting', 'welding', 'master tasks'],
  },



  // 3. Designer & Engineering
  {
    id: 'page-designer-jobs',
    title: 'Design Engineering Jobs Master',
    category: 'Design',
    path: '/designer/jobs',
    icon: Briefcase,
    description: 'Assigned CAD designer jobs, GA drawing creation, and revision status.',
    keywords: ['design jobs', 'cad jobs', 'ga drawings', 'fabrication drawings'],
  },
  {
    id: 'page-designer-bom',
    title: 'Engineering Bill of Materials (BOM)',
    category: 'Design',
    path: '/designer/bom',
    icon: Layers,
    description: 'Itemized raw material plates, dished ends, nozzles, and bought-out components.',
    keywords: ['bom', 'bill of materials', 'ebom', 'parts list', 'raw material specs'],
  },

  // 4. Purchase Management
  {
    id: 'page-purchase-dash',
    title: 'Purchase & Procurement Dashboard',
    category: 'Purchase',
    path: '/purchase/dashboard',
    icon: ShoppingCart,
    description: 'Procurement spend, pending requisitions, and vendor delivery performance.',
    keywords: ['purchase', 'procurement', 'purchase dashboard', 'spend', 'buyer'],
  },
  {
    id: 'page-purchase-pr',
    title: 'Store Material Requisition',
    category: 'Purchase',
    path: '/purchase/requisition',
    icon: ClipboardList,
    description: 'Material indents from Store/Production, required dates, and procurement indents.',
    keywords: ['store material requisition', 'requisition', 'pr', 'purchase indent', 'material request', 'indent'],
  },
  {
    id: 'page-purchase-requests',
    title: 'Purchase Requests (REQUIRE) / RFQ',
    category: 'Purchase',
    path: '/purchase/requests',
    icon: FileText,
    description: 'Generate official Uma Technofab REQUIRE quotation letters for suppliers with WhatsApp & PDF export.',
    keywords: ['rfq', 'require', 'purchase request', 'rate inquiry', 'vendor request', 'quotation letter'],
  },
  {
    id: 'page-purchase-quotations',
    title: 'Supplier Quotations & Rate Entries',
    category: 'Purchase',
    path: '/purchase/quotations',
    icon: FileCheck2,
    description: 'Record supplier quotation prices, compare vendor rates, and convert into Purchase Orders.',
    keywords: ['quotations', 'supplier quotations', 'vendor quotes', 'rate entry', 'price comparison'],
  },
  {
    id: 'page-purchase-po',
    title: 'Purchase Orders & Approvals Hub',
    category: 'Purchase',
    path: '/purchase/po',
    icon: ShoppingCart,
    description: 'Issue official purchase orders with authentic Uma Technofab letterhead, approvals, and follow-ups.',
    keywords: ['purchase orders', 'po', 'po approval', 'management approval', 'purchase followup', 'expediting'],
  },
  {
    id: 'page-purchase-suppliers',
    title: 'Suppliers & Approved Vendors Master',
    category: 'Purchase',
    path: '/purchase/suppliers',
    icon: Building,
    description: 'Approved vendor list (AVL), ISO certifications, GST numbers, and payment terms.',
    keywords: ['suppliers', 'vendors', 'vendor master', 'avl', 'approved suppliers', 'gst'],
  },
  {
    id: 'page-purchase-returns',
    title: 'Purchase Returns (Debit Notes)',
    category: 'Purchase',
    path: '/purchase/returns',
    icon: RotateCcw,
    description: 'Rejected material returns, debit note issuance, and supplier replacements.',
    keywords: ['purchase returns', 'debit notes', 'rejections', 'return to vendor'],
  },


  // 5. Store & Inventory Warehouse
  {
    id: 'page-store-dash',
    title: 'Store & Warehouse Dashboard',
    category: 'Store',
    path: '/store/dashboard',
    icon: Package,
    description: 'Total inventory valuation, stock turnover, and reorder threshold alerts.',
    keywords: ['store', 'inventory', 'warehouse', 'stock dashboard', 'valuation'],
  },
  {
    id: 'page-store-items',
    title: 'Item Master Register (Raw & Consumables)',
    category: 'Store',
    path: '/store/items',
    icon: Boxes,
    description: 'Complete catalog of steel plates, pipes, fittings, gaskets, and consumables.',
    keywords: ['items', 'item master', 'materials', 'catalog', 'skus', 'raw material'],
  },
  {
    id: 'page-store-grn',
    title: 'Goods Receipt Note (GRN)',
    category: 'Store',
    path: '/store/grn',
    icon: PackageCheck,
    description: 'Gate inward receipts against PO, Challan verification, and delivery logging.',
    keywords: ['grn', 'goods receipt note', 'inward receipt', 'gate entry', 'material inward'],
  },
  {
    id: 'page-store-issue',
    title: 'Material Issue to Shop Floor',
    category: 'Store',
    path: '/store/material-issue',
    icon: Truck,
    description: 'Issue raw materials against Project # and Work Orders with heat number tagging.',
    keywords: ['material issue', 'dispatch to shop', 'job issue', 'store issue voucher'],
  },
  {
    id: 'page-store-return',
    title: 'Material Return from Shop Floor',
    category: 'Store',
    path: '/store/material-return',
    icon: CornerUpLeft,
    description: 'Return unused steel plates, pipe cut pieces, and excess consumables.',
    keywords: ['material return', 'shop return', 'surplus return', 'scrap return'],
  },
  {
    id: 'page-store-reorder',
    title: 'Auto Reorder & Min-Max Levels',
    category: 'Store',
    path: '/store/reorder',
    icon: AlertTriangle,
    description: 'Items below safety stock threshold and automatic PR generation.',
    keywords: ['reorder', 'min max levels', 'safety stock', 'low stock alerts'],
  },
  {
    id: 'page-store-scrap',
    title: 'Metal Scrap & Waste Ledger',
    category: 'Store',
    path: '/store/scrap',
    icon: Trash2Icon,
    description: 'SS304/SS316 plate cutting scrap, turnings, and disposal registers.',
    keywords: ['scrap', 'metal waste', 'scrap ledger', 'disposal', 'offcuts'],
  },
  {
    id: 'page-store-categories',
    title: 'Item Categories & Sub-types',
    category: 'Store',
    path: '/store/categories',
    icon: Layers,
    description: 'Raw Plates, Pipes, Fasteners, Valves, Paints, and Welding Consumables categories.',
    keywords: ['categories', 'item groups', 'material types', 'classification'],
  },
  {
    id: 'page-store-uom',
    title: 'Units of Measurement (UOM)',
    category: 'Store',
    path: '/store/uom',
    icon: Scale,
    description: 'Kg, Metric Ton, Meter, Nos, Litres, Sets, and conversion factors.',
    keywords: ['uom', 'units', 'kg', 'ton', 'meters', 'measurement'],
  },


  // 6. Production & Shop Floor
  {
    id: 'page-prod-dash',
    title: 'Production Control Dashboard',
    category: 'Production',
    path: '/production/dashboard',
    icon: Factory,
    description: 'Active shop jobs, machine capacity utilization, and daily output rates.',
    keywords: ['production', 'shop floor', 'manufacturing', 'oee', 'machine utilization'],
  },
  {
    id: 'page-prod-planning',
    title: 'Production Capacity Planning',
    category: 'Production',
    path: '/production/planning',
    icon: Compass,
    description: 'Workstation load balancing, bottleneck prevention, and target dates.',
    keywords: ['production planning', 'capacity planning', 'shop schedule', 'loading'],
  },
  {
    id: 'page-prod-worker-daily-routine',
    title: 'Worker Profile Daily Routine',
    category: 'Production',
    path: '/production/worker-daily-routine',
    icon: FileText,
    description: 'Shopfloor worker daily routine tasks, attendance, and job logs.',
    keywords: ['worker daily routine', 'worker diary', 'labor log', 'daily work profile', 'attendance'],
  },
  {
    id: 'page-prod-mrp',
    title: 'Material Planning & Issue Hub (MRP)',
    category: 'Production',
    path: '/production/mrp',
    icon: Cpu,
    description: 'BOM material requirements, shortage calculations, store availability check, and material issue requisitions.',
    keywords: ['mrp', 'material planning', 'material availability', 'material issue', 'shortage', 'pr generate', 'bom requisition'],
  },
  {
    id: 'page-prod-completion',
    title: 'Final Job Clearance & Hydro Test',
    category: 'Production',
    path: '/production/completion',
    icon: CheckCircle2,
    description: 'Hydrostatic pressure test clearance, radiography sign-off, and painting approval.',
    keywords: ['job completion', 'hydro test', 'final clearance', 'ndt clearance', 'qa signoff'],
  },
  {
    id: 'page-prod-rework',
    title: 'Weld Rework & Rectification Log',
    category: 'Production',
    path: '/production/rework',
    icon: RotateCcw,
    description: 'Radiography test (RT) defect repairs, weld gouging, and re-inspection.',
    keywords: ['rework', 'rectification', 'weld defects', 'radiography repair'],
  },
  {
    id: 'page-prod-mrp',
    title: 'Production MRP Simulation',
    category: 'Production',
    path: '/production/mrp',
    icon: Cpu,
    description: 'Explode multi-level subassemblies to calculate part requirements.',
    keywords: ['production mrp', 'assembly explosion', 'capacity simulation'],
  },


  // 7. Accounting & Finance
  {
    id: 'page-acc-dash',
    title: 'Finance & Accounts Dashboard',
    category: 'Accounts',
    path: '/accounting',
    icon: Landmark,
    description: 'Receivables, Payables, Bank balances, GST liabilities, and P&L.',
    keywords: ['accounting', 'finance', 'accounts dashboard', 'receivables', 'payables'],
  },
  {
    id: 'page-acc-invoices',
    title: 'Sales Tax Invoices (GST)',
    category: 'Accounts',
    path: '/accounting/invoices',
    icon: Receipt,
    description: 'Generate commercial tax invoices, proforma invoices, and payment status.',
    keywords: ['invoices', 'sales invoices', 'gst invoices', 'proforma', 'tax invoices', 'billing'],
  },
  {
    id: 'page-acc-payments',
    title: 'Customer Payment Receipts',
    category: 'Accounts',
    path: '/accounting/payments',
    icon: DollarSign,
    description: 'Record bank inward RTGS/NEFT receipts, advance payments, and invoice reconciliation.',
    keywords: ['payments', 'receipts', 'customer payment', 'bank inward', 'rtgs', 'collection'],
  },
  {
    id: 'page-acc-purchase-bills',
    title: 'Supplier Purchase Bills',
    category: 'Accounts',
    path: '/accounting/purchase-bills',
    icon: FileCheck2,
    description: 'Record vendor tax bills, verify GRN 3-way matching, and payment schedules.',
    keywords: ['purchase bills', 'vendor bills', '3-way matching', 'supplier invoice'],
  },
  {
    id: 'page-acc-expenses',
    title: 'Vouchers & Factory Expenses',
    category: 'Accounts',
    path: '/accounting/expenses',
    icon: DollarSign,
    description: 'Petty cash, factory power bills, transport freight, and administrative expenses.',
    keywords: ['expenses', 'vouchers', 'petty cash', 'freight expenses', 'factory expense'],
  },
  {
    id: 'page-acc-ledger',
    title: 'General Ledger & Chart of Accounts',
    category: 'Accounts',
    path: '/accounting/ledger',
    icon: BookOpen,
    description: 'Account statements, journal entries, trial balance, and debit/credit ledger.',
    keywords: ['general ledger', 'chart of accounts', 'journal entries', 'account statement'],
  },
  {
    id: 'page-acc-gst',
    title: 'GST Filing & Monthly Summary (GSTR-1 / 3B)',
    category: 'Accounts',
    path: '/accounting/gst',
    icon: Scale,
    description: 'Input tax credit (ITC), outward supply summary, and monthly GST calculation.',
    keywords: ['gst', 'gstr1', 'gstr3b', 'tax filing', 'itc', 'input tax credit'],
  },
  {
    id: 'page-acc-ewaybill',
    title: 'E-Way Bill & E-Invoicing Portal',
    category: 'Accounts',
    path: '/accounting/e-waybill',
    icon: Truck,
    description: 'NIC Portal E-Way bill generation, transporter ID, and vehicle numbers.',
    keywords: ['e-waybill', 'eway bill', 'e-invoice', 'irn', 'transport bill'],
  },
  {
    id: 'page-acc-banking',
    title: 'Banking & Bank Reconciliation',
    category: 'Accounts',
    path: '/accounting/banking',
    icon: Landmark,
    description: 'HDFC / SBI bank accounts, cheque registers, and reconciliation statements.',
    keywords: ['banking', 'bank reconciliation', 'cheque register', 'bank balance'],
  },
  {
    id: 'page-acc-aging',
    title: 'Debtors & Creditors Aging Analysis',
    category: 'Accounts',
    path: '/accounting/aging',
    icon: Clock,
    description: '30 / 60 / 90 / 180+ days payment overdue reports and recovery follow-up.',
    keywords: ['aging', 'debtors aging', 'creditors aging', 'overdue payments', 'outstanding'],
  },



  // 8. Maintenance & Services
  {
    id: 'page-maint-dash',
    title: 'Plant Maintenance Hub Dashboard',
    category: 'Maintenance',
    path: '/maintenance/dashboard',
    icon: Wrench,
    description: 'MTBF, MTTR, asset health, and breakdown downtime analytics.',
    keywords: ['maintenance', 'plant maintenance', 'asset health', 'mtbf', 'mttr'],
  },
  {
    id: 'page-maint-breakdowns',
    title: 'Breakdown Maintenance Tickets',
    category: 'Maintenance',
    path: '/maintenance/breakdowns',
    icon: AlertTriangle,
    description: 'Emergency breakdown logs, machine repair status, and root cause analysis.',
    keywords: ['breakdown', 'emergency repairs', 'machine breakdown', 'downtime ticket'],
  },
  {
    id: 'page-maint-assets',
    title: 'Plant Machinery & Assets Master',
    category: 'Maintenance',
    path: '/maintenance/assets',
    icon: Cpu,
    description: 'EOT Cranes, Plate Bending Machines, CNC Plasma, Lathes, and Compressors.',
    keywords: ['assets', 'machinery', 'plant equipment', 'cranes', 'bending machines'],
  },

  // 9. HR & Payroll
  {
    id: 'page-hr-dash',
    title: 'HR & People Management Dashboard',
    category: 'HR',
    path: '/hr/dashboard',
    icon: UserCheck,
    description: 'Active staff headcount, daily attendance, payroll cost, and open vacancies.',
    keywords: ['hr', 'human resources', 'payroll', 'headcount', 'staff'],
  },
  {
    id: 'page-hr-employees',
    title: 'Employees Master Directory',
    category: 'HR',
    path: '/hr/employees',
    icon: Users,
    description: 'Complete staff roster, KYC, biometric ID, emergency contacts, and blood group.',
    keywords: ['employees', 'staff', 'employee master', 'directory', 'personnel'],
  },
  {
    id: 'page-hr-onboarding',
    title: 'Employee Onboarding & Offer Letters',
    category: 'HR',
    path: '/hr/onboarding',
    icon: UserPlus,
    description: 'New hire candidate verification, offered CTC, reporting managers, and DOJ.',
    keywords: ['onboarding', 'new hire', 'joining', 'offer letter', 'induction'],
  },
  {
    id: 'page-hr-departments',
    title: 'Departments Master & HODs',
    category: 'HR',
    path: '/hr/departments',
    icon: Building,
    description: 'CRM, Design, Production, QA, Store, Purchase, Accounts, and Maintenance departments.',
    keywords: ['departments', 'hod', 'head of department', 'department master'],
  },
  {
    id: 'page-hr-designations',
    title: 'Designations & Role Levels',
    category: 'HR',
    path: '/hr/designations',
    icon: Layers,
    description: 'Staff designation hierarchy, experience bands, and salary grade levels.',
    keywords: ['designations', 'job titles', 'roles', 'grades'],
  },
  {
    id: 'page-hr-roster',
    title: 'Duty Roster & Shift Planning',
    category: 'HR',
    path: '/hr/roster',
    icon: Calendar,
    description: 'Morning, Evening, Night shifts and weekly off planning for factory workers.',
    keywords: ['duty roster', 'shift plan', 'worker roster', 'shift timing'],
  },
  {
    id: 'page-hr-attendance',
    title: 'Biometric Daily Attendance',
    category: 'HR',
    path: '/hr/attendance',
    icon: CheckCircle2,
    description: 'Daily in/out punch logs, late marks, half-days, and overtime hours.',
    keywords: ['attendance', 'biometric', 'punch log', 'present', 'overtime'],
  },
  {
    id: 'page-hr-leaves',
    title: 'Leave Applications & Leave Balances',
    category: 'HR',
    path: '/hr/leaves',
    icon: Calendar,
    description: 'Casual leave, sick leave, paid leave balance, and manager approval workflow.',
    keywords: ['leaves', 'leave application', 'vacation', 'sick leave', 'leave approval'],
  },
  {
    id: 'page-hr-advances',
    title: 'Salary Advances Management',
    category: 'HR',
    path: '/hr/advances',
    icon: DollarSign,
    description: 'Staff emergency advance requests, approvals, and monthly salary deductions.',
    keywords: ['advances', 'salary advance', 'advance deduction'],
  },
  {
    id: 'page-hr-loans',
    title: 'Employee Loans & EMI Ledger',
    category: 'HR',
    path: '/hr/advances',
    icon: Landmark,
    description: 'Company loans, installment schedules, and payroll recovery.',
    keywords: ['loans', 'employee loans', 'emi', 'installments'],
  },
  {
    id: 'page-hr-claims',
    title: 'Expense Claims & Reimbursements',
    category: 'HR',
    path: '/hr/reimbursements',
    icon: Receipt,
    description: 'Site travel allowance (TA), daily allowance (DA), fuel, and hotel bills.',
    keywords: ['claims', 'reimbursements', 'ta da', 'travel expense', 'claims approval'],
  },
  {
    id: 'page-hr-payroll',
    title: 'Monthly Payroll Processing',
    category: 'HR',
    path: '/hr/monthly-payroll',
    icon: Landmark,
    description: 'Automated salary register, PF calculation, ESIC, Professional Tax, and net pay.',
    keywords: ['payroll', 'salary calculation', 'pf', 'esic', 'pt', 'monthly salary', 'wage register'],
  },
  {
    id: 'page-hr-salary-slips',
    title: 'Salary Slips & Payslips Generator',
    category: 'HR',
    path: '/hr/payslips',
    icon: FileText,
    description: 'Downloadable staff payslips with earnings, deductions, and bank details.',
    keywords: ['salary slips', 'payslips', 'pay slip download', 'salary receipts'],
  },
  {
    id: 'page-hr-transfers',
    title: 'Employee Transfers & Mobility',
    category: 'HR',
    path: '/hr/transfers',
    icon: Truck,
    description: 'Internal department transfers, promotions, and designation updates.',
    keywords: ['transfers', 'employee transfers', 'promotions', 'internal mobility'],
  },
  {
    id: 'page-hr-documents',
    title: 'Staff Document Locker & KYC',
    category: 'HR',
    path: '/hr/documents',
    icon: FolderOpen,
    description: 'Aadhaar Card, PAN Card, Certificates, Appointment Letters, and KYC.',
    keywords: ['documents', 'aadhaar', 'pan card', 'kyc', 'certificates', 'hr documents'],
  },
  {
    id: 'page-hr-holidays',
    title: 'Company Holiday Calendar',
    category: 'HR',
    path: '/hr/holidays',
    icon: Calendar,
    description: 'Declared factory holidays, national festivals, and annual calendar.',
    keywords: ['holidays', 'calendar', 'festival holidays', 'company holidays'],
  },


  // 10. Integration & 360° Traceability
  {
    id: 'page-integration-dash',
    title: '360° Integration Hub',
    category: 'Integration',
    path: '/integration/management-dashboard',
    icon: Compass,
    description: 'Complete cross-module connectivity between CRM, Projects, Design, Shop, and Finance.',
    keywords: ['integration', '360', 'traceability', 'connected erp', 'flows'],
  },
  {
    id: 'page-integration-master360',
    title: 'Master 360° Live Cockpit',
    category: 'Integration',
    path: '/integration/job-360',
    icon: Sparkles,
    description: 'Order-to-Cash live stream, milestone heatmaps, and single-pane-of-glass tracking.',
    keywords: ['master 360', 'cockpit', 'live tracking', 'order to cash'],
  },
  {
    id: 'page-integration-traceability',
    title: 'Heat Number & Raw Material Traceability',
    category: 'Integration',
    path: '/integration/traceability',
    icon: ShieldCheck,
    description: 'Trace raw steel plate heat numbers from mill test certificate to finished vessel.',
    keywords: ['traceability', 'heat number', 'mill certificate', 'material genealogy'],
  },

  // 11. Testing, Security & Foundation Admin
  {
    id: 'page-testing-uat',
    title: 'Role-Based UAT Testing Hub',
    category: 'Admin',
    path: '/testing/uat-hub',
    icon: ShieldCheck,
    description: 'Live role switcher to test ERP features from Admin, Sales, Production, or Store view.',
    keywords: ['uat hub', 'testing', 'role switch', 'uat portal'],
  },
  {
    id: 'page-testing-role-matrix',
    title: 'Security & Permission Matrix',
    category: 'Admin',
    path: '/testing/role-matrix',
    icon: Lock,
    description: 'Access rights, view/create/edit/delete matrix by role and department.',
    keywords: ['role matrix', 'permissions matrix', 'security matrix', 'access rights'],
  },
  {
    id: 'page-testing-bug-tracker',
    title: 'ERP Bug & Issue Tracker',
    category: 'Admin',
    path: '/testing/bug-tracker',
    icon: BugIcon,
    description: 'Internal software bugs, feedback tickets, and resolution updates.',
    keywords: ['bug tracker', 'bugs', 'defects', 'issues', 'ticket'],
  },
  {
    id: 'page-users-list',
    title: 'System Users Master',
    category: 'Admin',
    path: '/users',
    icon: Users,
    description: 'User login credentials, active status, department mapping, and password reset.',
    keywords: ['users', 'user accounts', 'login credentials', 'system users'],
  },
  {
    id: 'page-users-new',
    title: 'Create New User Account',
    category: 'Admin',
    path: '/users/new',
    icon: Plus,
    description: 'Register a new employee user account and assign system roles.',
    keywords: ['new user', 'create user', 'add user account'],
  },
  {
    id: 'page-settings-company',
    title: 'Company Profile & Letterhead',
    category: 'Admin',
    path: '/settings/company',
    icon: Building,
    description: 'Company logo, registered address, GSTIN, CIN, bank accounts, and invoice headers.',
    keywords: ['company settings', 'company profile', 'letterhead', 'logo', 'gstin'],
  },
  {
    id: 'page-settings-numbering',
    title: 'Document Auto-Numbering Schemes',
    category: 'Admin',
    path: '/settings/numbering',
    icon: HashIcon,
    description: 'Series prefix/suffix configurations for LEAD, JOB, PO, SO, GRN, and INVOICE.',
    keywords: ['numbering', 'document series', 'auto numbering', 'prefix', 'series'],
  },
  {
    id: 'page-settings-data-import',
    title: 'Data Import & Excel Upload Hub',
    category: 'Admin',
    path: '/settings/data-import',
    icon: UploadCloudIcon,
    description: 'Bulk upload Excel/CSV for Items, Suppliers, Customers, and BOMs.',
    keywords: ['data import', 'excel upload', 'bulk import', 'csv upload', 'migration'],
  },
  {
    id: 'page-settings-backup',
    title: 'Database Backup & Cloud Restore',
    category: 'Admin',
    path: '/settings/backup-restore',
    icon: Database,
    description: 'Automated database snapshots, manual JSON export, and restore points.',
    keywords: ['backup', 'restore', 'database backup', 'export data'],
  },
  {
    id: 'page-settings-audit-logs',
    title: 'System Audit Logs & User Activity',
    category: 'Admin',
    path: '/settings/audit-logs',
    icon: Clock,
    description: 'Immutable record of every user login, IP address, and database modification.',
    keywords: ['audit logs', 'user activity', 'access logs', 'security audit'],
  },
  {
    id: 'page-settings-security',
    title: 'Security Hub & 2FA Policies',
    category: 'Admin',
    path: '/settings/security-hub',
    icon: ShieldCheck,
    description: 'Password complexity rules, session timeout, and IP whitelisting.',
    keywords: ['security hub', '2fa', 'password policy', 'session timeout'],
  },
  {
    id: 'page-settings-release-notes',
    title: 'ERP Release Notes & Build History',
    category: 'Admin',
    path: '/settings/release-notes',
    icon: BookOpen,
    description: 'Version changelog, feature enhancements, and system update history.',
    keywords: ['release notes', 'changelog', 'updates', 'version history'],
  },
];

function SendIcon(props: any) {
  return <ArrowRight {...props} />;
}
function Trash2Icon(props: any) {
  return <RotateCcw {...props} />;
}
function BugIcon(props: any) {
  return <ShieldCheck {...props} />;
}
function HashIcon(props: any) {
  return <LayoutDashboard {...props} />;
}
function UploadCloudIcon(props: any) {
  return <Database {...props} />;
}

export function GlobalSearch() {
  const router = useRouter();
  const {
    currentUser,
    isSearchOpen,
    setIsSearchOpen,
    jobs,
    openJobModal,
    leads,
    customers,
    quotations,
    salesOrders,
    purchaseOrders,
    itemMasters,
    employees,
  } = useERP();
  const showAmounts = isAdminUser(currentUser); // project amounts: admins only

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Ctrl+K / Cmd+K puts the cursor in the search box from anywhere
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key?.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setIsSearchOpen]);

  // On phones the box is hidden until opened, so focus it once it is on screen
  useEffect(() => {
    if (isSearchOpen) inputRef.current?.focus();
  }, [isSearchOpen]);

  const cleanQuery = query.trim().toLowerCase();
  const showResults = isSearchOpen && cleanQuery !== '';

  // 1. Filter Pages (only show pages this user is allowed to open)
  const matchedPages = useMemo(() => {
    if (!cleanQuery) return [];
    return ERP_PAGES_MASTER.filter((page) => {
      if (!isRouteAllowed(page.path, currentUser)) return false;
      return (
        page.title.toLowerCase().includes(cleanQuery) ||
        page.path.toLowerCase().includes(cleanQuery) ||
        page.description.toLowerCase().includes(cleanQuery) ||
        page.keywords.some((kw) => kw.toLowerCase().includes(cleanQuery))
      );
    }).sort(
      (a, b) => Number(b.title.toLowerCase().includes(cleanQuery)) - Number(a.title.toLowerCase().includes(cleanQuery))
    );
  }, [cleanQuery, currentUser]);

  // 2. Filter Live Records (only show records whose target route this user can open)
  const matchedRecords = useMemo(() => {
    if (!cleanQuery) return [];
    const results: Array<{
      id: string;
      title: string;
      subtitle: string;
      tag: string;
      badge?: string;
      type: 'job' | 'lead' | 'customer' | 'quotation' | 'so' | 'po' | 'item' | 'employee';
      action: () => void;
    }> = [];

    const canJobs =
      isRouteAllowed('/projects/list', currentUser) ||
      isRouteAllowed('/integration/job-360', currentUser) ||
      isRouteAllowed('/crm/customer-po', currentUser);
    const canLeads = isRouteAllowed('/crm/leads', currentUser);
    const canCustomers = isRouteAllowed('/crm/customers', currentUser);
    const canItems = isRouteAllowed('/store/items', currentUser);
    const canEmployees = isRouteAllowed('/hr/employees', currentUser);
    const canQuotations = isRouteAllowed('/crm/quotations', currentUser);
    const canSalesOrders = isRouteAllowed('/crm/customer-po', currentUser) || isRouteAllowed('/projects/list', currentUser);
    const canPurchaseOrders = isRouteAllowed('/purchase/po', currentUser);

    // Filter Jobs
    if (canJobs) jobs.forEach((j) => {
      if (
        j.jobNumber?.toLowerCase().includes(cleanQuery) ||
        j.customerName?.toLowerCase().includes(cleanQuery) ||
        j.productName?.toLowerCase().includes(cleanQuery) ||
        j.customerPoNumber?.toLowerCase().includes(cleanQuery)
      ) {
        results.push({
          id: `job-${j.jobNumber}`,
          title: `${j.jobNumber}: ${j.productName || 'Manufacturing Job'}`,
          subtitle: `Customer: ${j.customerName} • PO: ${j.customerPoNumber || '-'} • ${showAmounts ? formatCurrency(j.orderValue || 0) : '—'}`,
          tag: 'Job Master',
          badge: j.currentStatus,
          type: 'job',
          action: () => {
            openJobModal(j.jobNumber);
          },
        });
      }
    });

    // Filter Leads
    if (canLeads) leads.forEach((l) => {
      if (
        l.leadNo?.toLowerCase().includes(cleanQuery) ||
        l.companyName?.toLowerCase().includes(cleanQuery) ||
        l.productName?.toLowerCase().includes(cleanQuery) ||
        l.contactPerson?.toLowerCase().includes(cleanQuery) ||
        l.mobile?.includes(cleanQuery)
      ) {
        results.push({
          id: `lead-${l.id}`,
          title: `${l.leadNo}: ${l.companyName}`,
          subtitle: `Req: ${l.productName} • Contact: ${l.contactPerson} (${l.mobile})`,
          tag: 'CRM Lead',
          badge: l.status,
          type: 'lead',
          action: () => {
            router.push(`/crm/leads/${l.id}`);
          },
        });
      }
    });

    // Filter Customers
    if (canCustomers) customers.forEach((c) => {
      if (
        c.customerCode?.toLowerCase().includes(cleanQuery) ||
        c.companyName?.toLowerCase().includes(cleanQuery) ||
        c.city?.toLowerCase().includes(cleanQuery) ||
        c.gstin?.toLowerCase().includes(cleanQuery)
      ) {
        results.push({
          id: `cust-${c.id}`,
          title: `${c.customerCode}: ${c.companyName}`,
          subtitle: `City: ${c.city || 'Vadodara'} • GST: ${c.gstin || '-'}`,
          tag: 'Customer',
          type: 'customer',
          action: () => {
            router.push('/crm/customers');
          },
        });
      }
    });

    // Filter Items
    if (canItems) itemMasters?.forEach((it) => {
      if (
        it.itemCode?.toLowerCase().includes(cleanQuery) ||
        it.itemName?.toLowerCase().includes(cleanQuery) ||
        it.category?.toLowerCase().includes(cleanQuery)
      ) {
        results.push({
          id: `item-${it.id}`,
          title: `${it.itemCode}: ${it.itemName}`,
          subtitle: `Category: ${it.category || 'Raw Material'} • UOM: ${it.uom || 'Nos'}`,
          tag: 'Store Item',
          type: 'item',
          action: () => {
            router.push('/store/items');
          },
        });
      }
    });

    // Filter Employees
    if (canEmployees) employees?.forEach((emp) => {
      const name = emp.name || (emp as any).employeeName || `${emp.firstName || ''} ${emp.lastName || ''}`.trim();
      const code = (emp as any).employeeCode || (emp as any).employeeId || emp.id;
      if (
        code?.toLowerCase().includes(cleanQuery) ||
        name?.toLowerCase().includes(cleanQuery) ||
        emp.department?.toLowerCase().includes(cleanQuery) ||
        emp.designation?.toLowerCase().includes(cleanQuery)
      ) {
        results.push({
          id: `emp-${emp.id}`,
          title: `${code}: ${name}`,
          subtitle: `Dept: ${emp.department} • Designation: ${emp.designation}`,
          tag: 'Employee',
          type: 'employee',
          action: () => {
            router.push('/hr/employees');
          },
        });
      }
    });

    // Filter Quotations, Sales Orders and Purchase Orders
    const has = (...values: unknown[]) => values.some((v) => String(v ?? '').toLowerCase().includes(cleanQuery));

    if (canQuotations) quotations?.forEach((q) => {
      if (has(q.quotationNumber, q.customerName, q.contactPerson, q.latestSummary?.machineProduct)) {
        results.push({
          id: `qt-${q.id}`,
          title: `${q.quotationNumber}: ${q.customerName}`,
          subtitle: `${q.latestSummary?.machineProduct || '-'} • ${formatCurrency(q.latestSummary?.grandTotal || 0)}`,
          tag: 'Quotation',
          badge: q.latestSummary?.status,
          type: 'quotation',
          action: () => router.push(`/crm/quotations/${q.id}`),
        });
      }
    });

    if (canSalesOrders) salesOrders?.forEach((so) => {
      if (has(so.salesOrderNumber, so.customerName, so.customerPoNumber, so.jobNumber)) {
        results.push({
          id: `so-${so.id}`,
          title: `${so.salesOrderNumber}: ${so.customerName}`,
          subtitle: `Customer PO: ${so.customerPoNumber || '-'} • Job: ${so.jobNumber || '-'} • ${showAmounts ? formatCurrency(so.orderValue || 0) : '—'}`,
          tag: 'Sales Order',
          badge: so.status,
          type: 'so',
          action: () => (so.jobNumber ? openJobModal(so.jobNumber) : router.push('/crm/customer-po')),
        });
      }
    });

    if (canPurchaseOrders) purchaseOrders?.forEach((po) => {
      if (has(po.poNumber, po.supplierName, po.jobNumber, po.prNumber)) {
        results.push({
          id: `po-${po.id}`,
          title: `${po.poNumber}: ${po.supplierName}`,
          subtitle: `Job: ${po.jobNumber || '-'} • PR: ${po.prNumber || '-'}`,
          tag: 'Purchase Order',
          badge: po.status,
          type: 'po',
          action: () => router.push('/purchase/po'),
        });
      }
    });

    return results;
  }, [cleanQuery, currentUser, showAmounts, jobs, leads, customers, itemMasters, employees, quotations, salesOrders, purchaseOrders, openJobModal, router]);

  const shownRecords = matchedRecords.slice(0, 15);
  const shownPages = matchedPages.slice(0, 8);
  const total = shownRecords.length + shownPages.length;

  const finish = () => {
    setIsSearchOpen(false);
    setQuery('');
    setSelectedIndex(0);
    inputRef.current?.blur();
  };

  const openRecord = (rec: (typeof matchedRecords)[number]) => {
    finish();
    rec.action();
  };

  const openPage = (path: string) => {
    finish();
    router.push(path);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      finish();
      return;
    }
    if (!showResults || total === 0) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = (selectedIndex + (e.key === 'ArrowDown' ? 1 : total - 1)) % total;
      setSelectedIndex(next);
      listRef.current?.querySelector(`[data-index="${next}"]`)?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIndex < shownRecords.length) openRecord(shownRecords[selectedIndex]);
      else if (shownPages[selectedIndex - shownRecords.length]) openPage(shownPages[selectedIndex - shownRecords.length].path);
    }
  };

  const rowClass = (index: number) =>
    `w-full text-left px-3 py-2 rounded-lg flex items-center gap-3 cursor-pointer ${
      selectedIndex === index ? 'bg-[color:var(--crm-brand-50)]' : 'bg-white'
    }`;
  const headingClass = 'px-3 pt-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-[color:var(--crm-brand-700)]';

  return (
    <div
      className={`flex-shrink-0 sm:flex-1 sm:min-w-0 sm:max-w-[360px] mx-auto lg:relative ${isSearchOpen ? 'max-sm:absolute max-sm:inset-x-2 max-sm:top-2 max-sm:z-10' : ''}`}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsSearchOpen(false);
      }}
    >
      {/* Phones: icon that reveals the search box */}
      <button
        type="button"
        onClick={() => setIsSearchOpen(true)}
        className={`${isSearchOpen ? 'hidden' : 'flex sm:hidden'} w-10 h-10 items-center justify-center rounded-xl bg-[color:var(--hover)] border border-[color:var(--line)] text-[color:var(--muted)] cursor-pointer`}
        aria-label="Search anything"
      >
        <Search className="w-[18px] h-[18px]" />
      </button>

      <div
        className={`${isSearchOpen ? 'flex' : 'hidden sm:flex'} items-center gap-2 px-3 min-h-[40px] w-full rounded-xl border border-[color:var(--line)] text-[color:var(--muted)] focus-within:border-[color:var(--crm-brand-600)] max-sm:bg-white sm:bg-[color:var(--hover)]`}
      >
        <Search className="w-[18px] h-[18px] flex-shrink-0" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={showResults}
          aria-controls="global-search-results"
          aria-label="Search anything"
          autoComplete="off"
          value={query}
          onFocus={() => setIsSearchOpen(true)}
          onClick={() => setIsSearchOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelectedIndex(0);
            setIsSearchOpen(true);
          }}
          onKeyDown={handleInputKeyDown}
          placeholder="Search anything…"
          className="flex-1 min-w-0 !p-0 !border-0 !bg-transparent !shadow-none !outline-none text-[14px] text-[color:var(--ink)]"
        />
        {query ? (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setQuery('');
              setSelectedIndex(0);
              inputRef.current?.focus();
            }}
            className="flex-shrink-0 cursor-pointer"
            aria-label="Clear search"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <kbd className="hidden xl:inline-flex items-center px-1.5 py-0.5 text-[11px] font-semibold border border-[color:var(--line)] rounded">
            Ctrl K
          </kbd>
        )}
      </div>

      {showResults && (
        <div
          ref={listRef}
          id="global-search-results"
          // keeps the cursor in the box while the list is clicked or scrolled
          onMouseDown={(e) => e.preventDefault()}
          className="absolute top-full left-2 right-2 lg:left-0 lg:right-auto lg:w-[520px] mt-1.5 max-h-[min(70vh,460px)] overflow-y-auto bg-white border border-[color:var(--crm-border-default)] rounded-xl shadow-2xl p-1.5 z-50 text-xs"
        >
          {shownRecords.length > 0 && (
            <div>
              <div className={headingClass}>Records ({matchedRecords.length})</div>
              {shownRecords.map((rec, index) => (
                <button
                  key={rec.id}
                  type="button"
                  data-index={index}
                  onMouseEnter={() => setSelectedIndex(index)}
                  onClick={() => openRecord(rec)}
                  className={rowClass(index)}
                >
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-[color:var(--crm-text-primary)] truncate">{rec.title}</div>
                    <div className="text-[11px] text-[color:var(--crm-text-secondary)] truncate">{rec.subtitle}</div>
                  </div>
                  <span className="px-1.5 py-0.5 rounded-md bg-[#F1F4FA] text-crm-brand-700 text-[10px] font-bold flex-shrink-0">{rec.tag}</span>
                </button>
              ))}
            </div>
          )}

          {shownPages.length > 0 && (
            <div>
              <div className={headingClass}>Pages ({matchedPages.length})</div>
              {shownPages.map((page, pageIndex) => {
                const Icon = page.icon || FileText;
                const index = shownRecords.length + pageIndex;
                return (
                  <button
                    key={page.id}
                    type="button"
                    data-index={index}
                    onMouseEnter={() => setSelectedIndex(index)}
                    onClick={() => openPage(page.path)}
                    className={rowClass(index)}
                  >
                    <Icon className="w-4 h-4 text-crm-brand-700 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-[color:var(--crm-text-primary)] truncate">{page.title}</div>
                      <div className="text-[11px] text-[color:var(--crm-text-secondary)] truncate">{page.description}</div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded-md bg-[#F1F4FA] text-crm-brand-700 text-[10px] font-bold flex-shrink-0">{page.category}</span>
                  </button>
                );
              })}
            </div>
          )}

          {total === 0 && (
            <div className="py-6 text-center text-[color:var(--crm-text-secondary)]">
              No results for &ldquo;{query}&rdquo;
            </div>
          )}
        </div>
      )}
    </div>
  );
}
