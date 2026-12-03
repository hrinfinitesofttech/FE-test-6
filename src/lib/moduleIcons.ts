import {
  Banknote, BarChart3, Bell, Boxes, Briefcase, Building2, CalendarDays, ClipboardList, Clock, Factory, FileSpreadsheet, FileText,
  FolderKanban, Gauge, Landmark, Layers, LayoutDashboard, MapPin, Package, PencilRuler, PhoneCall, Receipt, Settings, ShieldCheck,
  ShoppingBag, Truck, UserCheck, Users, Warehouse, Workflow, Wrench, type LucideIcon,
} from 'lucide-react';

const MODULE_ICONS: Record<string, LucideIcon> = {
  crm: Users, projects: FolderKanban, designer: PencilRuler, nesting: Layers, purchase: ShoppingBag, store: Warehouse,
  production: Factory, accounting: Landmark, maintenance: Wrench, hr: UserCheck, integration: Workflow, testing: ShieldCheck,
  settings: Settings,
};

/** First match wins, so the more specific words come first. */
const PAGE_ICONS: [RegExp, LucideIcon][] = [
  [/dashboard/i, LayoutDashboard],
  [/attendance|punch|shift|roster|overtime|checkout/i, Clock],
  [/holiday|leave|calendar|exhibition/i, CalendarDays],
  [/follow/i, PhoneCall],
  [/visit/i, MapPin],
  [/report|balance|profit|ratio|analysis|ledger|book|register/i, BarChart3],
  [/payroll|salary|payslip|advance|reimburse|settlement|payment|receipt|bank|cash/i, Banknote],
  [/invoice|credit|debit|voucher|expense|gst|tds|waybill|account/i, Receipt],
  [/dispatch|challan|gate|packag/i, Truck],
  [/stock|item|material|grn|goods|scrap|store|inventory|valuation/i, Boxes],
  [/bom|drawing|design/i, FileSpreadsheet],
  [/purchase|supplier|requisition|rfq|order/i, Package],
  [/project|job|task|planning|work/i, ClipboardList],
  [/customer|compan|department|asset/i, Building2],
  [/employee|user|role|permission|partner|candidate/i, Users],
  [/lead|enquir|inquir|quotation/i, Briefcase],
  [/maintenance|breakdown|service|amc/i, Wrench],
  [/alert|notification/i, Bell],
  [/performance|costing|health/i, Gauge],
];

export const moduleIcon = (id: string): LucideIcon => MODULE_ICONS[id] || Layers;

export const pageIcon = (href: string, label: string): LucideIcon => PAGE_ICONS.find(([re]) => re.test(label) || re.test(href))?.[1] || FileText;
