import React from 'react';
import { cn } from '../../lib/utils';
import { JobStatus } from '../../types/erp';

interface StatusBadgeProps {
  status: JobStatus | 'completed' | 'in_progress' | 'pending' | 'delayed' | 'urgent' | 'high' | 'medium' | 'low' | 'approved' | 'rejected' | 'draft' | 'won' | 'lost' | 'new' | 'contacted' | 'converted' | 'quotation_sent' | 'quotation_generated' | 'technical_review' | string;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const getStatusConfig = () => {
    switch (status) {
      case 'completed':
      case 'won':
      case 'converted':
      case 'connected':
      case 'po_received':
      case 'order_confirmed':
      case 'project_completed':
      case 'quotation_generated':
      case 'accepted':
        return {
          label:
            status === 'won'
              ? 'WON (ORDER BOOKED)'
              : status === 'converted'
              ? 'CONVERTED'
              : status === 'accepted'
              ? 'ACCEPTED'
              : status === 'connected'
              ? 'CONNECTED'
              : status === 'po_received'
              ? 'PO RECEIVED'
              : status === 'order_confirmed'
              ? 'ORDER CONFIRMED'
              : status === 'project_completed'
              ? 'PROJECT COMPLETED'
              : status === 'quotation_generated'
              ? 'QUOTATION GENERATED'
              : 'COMPLETED',
          bg: 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]',
          dot: 'bg-[#15803D]',
        };
      case 'approved':
        return {
          label: 'APPROVED',
          bg: 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]',
          dot: 'bg-[#15803D]',
        };
      case 'sent':
      case 'quotation_sent':
        return {
          label: status === 'quotation_sent' ? 'QUOTATION SENT' : 'SENT',
          bg: 'bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]',
          dot: 'bg-[#0284C7]',
        };
      case 'internal_review':
        return {
          label: 'INTERNAL REVIEW',
          bg: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]',
          dot: 'bg-[#D97706]',
        };
      case 'enquiry_created':
      case 'requirement_received':
      case 'project_created':
      case 'project_in_design':
      case 'project_in_progress':
      case 'project_dispatched':
        return {
          label:
            status === 'project_created'
              ? 'PROJECT CREATED'
              : status === 'project_in_design'
              ? 'IN DESIGN'
              : status === 'project_in_progress'
              ? 'IN PRODUCTION'
              : status === 'project_dispatched'
              ? 'DISPATCHED'
              : 'ENQUIRY CREATED',
          bg: 'bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]',
          dot: 'bg-[#0284C7]',
        };
      case 'not_connected':
      case 'on_hold':
      case 'follow_up':
        return {
          label:
            status === 'not_connected'
              ? 'NOT CONNECTED'
              : status === 'on_hold'
              ? 'ON HOLD'
              : 'FOLLOW-UP',
          bg: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]',
          dot: 'bg-[#D97706]',
        };
      case 'quotation_rejected':
        return {
          label: 'QUOTATION REJECTED',
          bg: 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]',
          dot: 'bg-[#DC2626]',
        };
      case 'technical_review':
        return {
          label: 'TECHNICAL REVIEW',
          bg: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]',
          dot: 'bg-[#D97706]',
        };
      case 'production':
      case 'in_progress':
        return {
          label: 'IN PRODUCTION',
          bg: 'bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]',
          dot: 'bg-[#0284C7] animate-pulse',
        };
      case 'qc':
        return {
          label: 'QUALITY INSPECTION',
          bg: 'bg-[var(--crm-brand-50)] text-[var(--crm-brand-700)] border-[var(--crm-brand-100)]',
          dot: 'bg-[var(--crm-brand-700)]',
        };
      case 'design':
      case 'material_planning':
        return {
          label: status === 'design' ? 'DESIGN RELEASE' : 'MATERIAL PLANNING',
          bg: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]',
          dot: 'bg-[#D97706]',
        };
      case 'purchase':
        return {
          label: 'PURCHASE & STORE',
          bg: 'bg-[#FFEDD5] text-[#C2410C] border-[#FED7AA]',
          dot: 'bg-[#EA580C]',
        };
      case 'ready_for_dispatch':
      case 'dispatched':
        return {
          label: status === 'dispatched' ? 'DISPATCHED' : 'READY FOR DISPATCH',
          bg: 'bg-crm-brand-100 text-crm-brand-700 border-[#99F6E4]',
          dot: 'bg-crm-brand-600',
        };
      case 'delayed':
      case 'rejected':
      case 'lost':
        return {
          label: status === 'lost' ? 'LOST' : status === 'rejected' ? 'REJECTED' : 'DELAYED',
          bg: 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]',
          dot: 'bg-[#DC2626]',
        };
      case 'urgent':
        return {
          label: 'URGENT PRIORITY',
          bg: 'bg-[#991B1B] text-white border-[#7F1D1D] shadow-xs font-bold',
          dot: 'bg-white animate-ping',
        };
      case 'high':
        return {
          label: 'HIGH PRIORITY',
          bg: 'bg-[#FFEDD5] text-[#C2410C] border-[#FED7AA]',
          dot: 'bg-[#EA580C]',
        };
      case 'new':
      case 'contacted':
        return {
          label: status === 'new' ? 'NEW LEAD' : 'CONTACTED',
          bg: 'bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]',
          dot: 'bg-[#0284C7]',
        };
      case 'draft':
      case 'planning':
      case 'pending':
      default: {
        const raw = status ? String(status) : 'planning';
        return {
          label: raw.replace(/_/g, ' ').toUpperCase(),
          bg: 'bg-[color:var(--crm-surface-subtle)] text-[color:var(--crm-text-secondary)] border-[color:var(--crm-border-default)]',
          dot: 'bg-[color:var(--crm-text-tertiary)]',
        };
      }
    }
  };

  const config = getStatusConfig();
  // tone comes from the colour the case above picked; the pill background itself is no longer drawn
  const tone = /15803D/.test(config.bg)
    ? 'ok'
    : /B45309|C2410C/.test(config.bg)
    ? 'wait'
    : /0369A1|crm-brand/.test(config.bg)
    ? 'info'
    : /B91C1C|991B1B/.test(config.bg)
    ? 'bad'
    : /7E22CE/.test(config.bg)
    ? 'check'
    : 'neutral';
  const label = config.label.toLowerCase().replace(/(^|[\s(/])(\S)/g, (_m, sp, c) => sp + c.toUpperCase());

  return (
    <span data-tone={tone} className={cn('erp-status', className)}>
      <span className="erp-status-dot" aria-hidden />
      <span className="whitespace-nowrap">{label}</span>
    </span>
  );
}
