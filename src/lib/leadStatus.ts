export interface LeadStatusOption {
  value: string;
  label: string;
  dot: string;
  text: string;
  bg: string;
  border: string;
  group: 'manual' | 'pipeline' | 'order';
}

export const LEAD_STATUS_OPTIONS: LeadStatusOption[] = [
  // Manual calling / follow-up stages
  { value: 'new', label: 'New Lead', dot: 'bg-sky-500', text: 'text-sky-800', bg: 'bg-sky-50', border: 'border-sky-200', group: 'manual' },
  { value: 'connected', label: 'Connected', dot: 'bg-emerald-500', text: 'text-emerald-800', bg: 'bg-emerald-50', border: 'border-emerald-200', group: 'manual' },
  { value: 'contacted', label: 'Contacted', dot: 'bg-cyan-500', text: 'text-cyan-800', bg: 'bg-cyan-50', border: 'border-cyan-200', group: 'manual' },
  { value: 'not_connected', label: 'Not Connected', dot: 'bg-slate-400', text: 'text-slate-700', bg: 'bg-slate-100', border: 'border-slate-300', group: 'manual' },
  { value: 'follow_up', label: 'Follow-Up', dot: 'bg-amber-500', text: 'text-amber-800', bg: 'bg-amber-50', border: 'border-amber-200', group: 'manual' },
  { value: 'qualified', label: 'Qualified', dot: 'bg-teal-500', text: 'text-teal-800', bg: 'bg-teal-50', border: 'border-teal-200', group: 'manual' },
  { value: 'on_hold', label: 'On Hold', dot: 'bg-orange-500', text: 'text-orange-800', bg: 'bg-orange-50', border: 'border-orange-200', group: 'manual' },
  { value: 'rejected', label: 'Rejected', dot: 'bg-rose-500', text: 'text-rose-800', bg: 'bg-rose-50', border: 'border-rose-200', group: 'manual' },
  { value: 'lost', label: 'Lost', dot: 'bg-red-600', text: 'text-red-800', bg: 'bg-red-50', border: 'border-red-200', group: 'manual' },

  // Enquiry & Quotation lifecycle (auto-synced)
  { value: 'enquiry_created', label: 'Enquiry Created', dot: 'bg-indigo-500', text: 'text-indigo-800', bg: 'bg-indigo-50', border: 'border-indigo-200', group: 'pipeline' },
  { value: 'quotation_pending', label: 'Quotation Pending', dot: 'bg-amber-500', text: 'text-amber-800', bg: 'bg-amber-50', border: 'border-amber-200', group: 'pipeline' },
  { value: 'quotation_generated', label: 'Quotation Generated', dot: 'bg-blue-500', text: 'text-blue-800', bg: 'bg-blue-50', border: 'border-blue-200', group: 'pipeline' },
  { value: 'quotation_sent', label: 'Quotation Sent', dot: 'bg-violet-500', text: 'text-violet-800', bg: 'bg-violet-50', border: 'border-violet-200', group: 'pipeline' },
  { value: 'quotation_rejected', label: 'Quotation Rejected', dot: 'bg-rose-500', text: 'text-rose-800', bg: 'bg-rose-50', border: 'border-rose-200', group: 'pipeline' },
  { value: 'negotiation', label: 'Negotiation', dot: 'bg-purple-500', text: 'text-purple-800', bg: 'bg-purple-50', border: 'border-purple-200', group: 'pipeline' },

  // Order & Project lifecycle (auto-synced)
  { value: 'po_received', label: 'PO Received', dot: 'bg-emerald-500', text: 'text-emerald-800', bg: 'bg-emerald-50', border: 'border-emerald-200', group: 'order' },
  { value: 'order_confirmed', label: 'Order Confirmed', dot: 'bg-emerald-600', text: 'text-emerald-800', bg: 'bg-emerald-50', border: 'border-emerald-200', group: 'order' },
  { value: 'won', label: 'Won (Order Booked)', dot: 'bg-green-600', text: 'text-green-800', bg: 'bg-green-50', border: 'border-green-200', group: 'order' },
  { value: 'project_created', label: 'Project Created', dot: 'bg-blue-600', text: 'text-blue-900', bg: 'bg-blue-50', border: 'border-blue-200', group: 'order' },
  { value: 'project_in_design', label: 'In Design', dot: 'bg-amber-600', text: 'text-amber-900', bg: 'bg-amber-50', border: 'border-amber-200', group: 'order' },
  { value: 'project_in_progress', label: 'In Production', dot: 'bg-sky-600', text: 'text-sky-900', bg: 'bg-sky-50', border: 'border-sky-200', group: 'order' },
  { value: 'project_dispatched', label: 'Dispatched', dot: 'bg-teal-600', text: 'text-teal-900', bg: 'bg-teal-50', border: 'border-teal-200', group: 'order' },
  { value: 'project_completed', label: 'Project Completed', dot: 'bg-emerald-700', text: 'text-emerald-900', bg: 'bg-emerald-50', border: 'border-emerald-300', group: 'order' },
];

export const LEAD_STATUS_GROUPS: { key: LeadStatusOption['group']; title: string }[] = [
  { key: 'manual', title: 'Calling / Lead Status' },
  { key: 'pipeline', title: 'Enquiry & Quotation (Auto)' },
  { key: 'order', title: 'PO, Order & Project (Auto)' },
];

const STATUS_MAP = new Map(LEAD_STATUS_OPTIONS.map((o) => [o.value, o]));

const LEGACY_ALIASES: Record<string, string> = {
  requirement_received: 'enquiry_created',
  proposal: 'quotation_generated',
  converted: 'won',
};

export function normalizeLeadStatus(status?: string | null): string {
  const s = String(status || 'new').trim().toLowerCase();
  if (!s) return 'new';
  return LEGACY_ALIASES[s] || s;
}

export function getLeadStatusMeta(status?: string | null): LeadStatusOption {
  const key = normalizeLeadStatus(status);
  const found = STATUS_MAP.get(key);
  if (found) return found;
  return {
    value: key,
    label: key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    dot: 'bg-slate-400',
    text: 'text-slate-700',
    bg: 'bg-slate-100',
    border: 'border-slate-300',
    group: 'manual',
  };
}

const WON_SET = new Set([
  'won',
  'converted',
  'po_received',
  'order_confirmed',
  'project_created',
  'project_in_design',
  'project_in_progress',
  'project_dispatched',
  'project_completed',
]);

const CLOSED_SET = new Set([
  'won',
  'converted',
  'lost',
  'rejected',
  'project_dispatched',
  'project_completed',
]);

export const isWonLeadStatus = (status?: string | null) => WON_SET.has(String(status || '').toLowerCase());
export const isActiveLeadStatus = (status?: string | null) => !CLOSED_SET.has(String(status || '').toLowerCase());
