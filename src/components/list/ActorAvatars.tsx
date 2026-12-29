'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, X } from 'lucide-react';
import { useERP } from '@/context/ERPContext';

export type ActorRole = 'created' | 'assigned' | 'approved' | 'rejected';

export interface ActorEntry {
  role: ActorRole;
  label: string;
  name: string;
  date?: string;
}

const IGNORED_NAMES = new Set([
  '',
  '-',
  '—',
  '--',
  'n/a',
  'na',
  'null',
  'undefined',
  'none',
  'unknown',
  'unassigned',
  'sales team',
  'design team',
  'team',
]);

function cleanName(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (IGNORED_NAMES.has(trimmed.toLowerCase())) return '';
  // Skip bare numeric/ID-only placeholders if clearly not human names? Keep normal usernames.
  return trimmed;
}

function cleanDate(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return undefined;
  try {
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return trimmed.slice(0, 10);
  }
}

function getActiveRevision(row: Record<string, any>): Record<string, any> | null {
  const revs = row?.revisions;
  if (!Array.isArray(revs) || revs.length === 0) return null;
  const cur = String(row?.currentRevision || row?.current_revision || '').trim().toLowerCase();
  if (cur) {
    const match = revs.find(
      (r) => r && typeof r === 'object' && String(r.revisionNumber || r.revision_number || '').trim().toLowerCase() === cur
    );
    if (match) return match;
  }
  const last = revs[revs.length - 1];
  return last && typeof last === 'object' ? last : null;
}

function firstValid(row: Record<string, any>, candidates: Array<[string, string]>): { name: string; label: string } | null {
  for (const [key, label] of candidates) {
    const name = cleanName(row?.[key]);
    if (name) return { name, label };
  }
  return null;
}

/**
 * Extracts creator / requester and approver / rejector names from any ERP row
 * (supports both camelCase frontend payloads and snake_case Django responses).
 */
export function extractActors(row: Record<string, any> | null | undefined): ActorEntry[] {
  if (!row || typeof row !== 'object') return [];
  const actors: ActorEntry[] = [];
  const status = String(row.status || row.approvalStatus || row.approval_status || '').trim().toLowerCase();
  const isRejected =
    status.includes('reject') || status.includes('disapprov') || status === 'declined';
  const activeRev = getActiveRevision(row);

  // 1. Creator / Prepared by / Requested by (strictly real actor fields first)
  let creator = firstValid(row, [
    ['createdBy', 'Created by'],
    ['created_by', 'Created by'],
    ['createdByName', 'Created by'],
    ['created_by_name', 'Created by'],
    ['enteredBy', 'Created by'],
    ['entered_by', 'Created by'],
    ['submittedBy', 'Submitted by'],
    ['submitted_by', 'Submitted by'],
    ['raisedBy', 'Raised by'],
    ['raised_by', 'Raised by'],
    ['preparedBy', 'Prepared by'],
    ['prepared_by', 'Prepared by'],
    ['preparedByName', 'Prepared by'],
    ['prepared_by_name', 'Prepared by'],
    ['requestedBy', 'Requested by'],
    ['requested_by', 'Requested by'],
    ['requestedByName', 'Requested by'],
    ['requested_by_name', 'Requested by'],
    ['receivedBy', 'Received by'],
    ['received_by', 'Received by'],
    ['salesPersonName', 'Prepared by'],
    ['sales_person_name', 'Prepared by'],
    ['salesPerson', 'Prepared by'],
    ['sales_person', 'Prepared by'],
  ]);

  let creatorRole: ActorRole = 'created';

  if (!creator && activeRev) {
    creator = firstValid(activeRev, [
      ['preparedBy', 'Prepared by'],
      ['prepared_by', 'Prepared by'],
      ['createdBy', 'Created by'],
      ['created_by', 'Created by'],
    ]);
  }

  // Fallback for legacy Leads with no AuditLog CREATE entry yet — label honestly as "Assigned to"
  if (!creator) {
    const assigned = firstValid(row, [
      ['assignedSalesPersonName', 'Assigned to'],
      ['assigned_sales_person_name', 'Assigned to'],
    ]);
    if (assigned) {
      creator = assigned;
      creatorRole = 'assigned';
    }
  }

  if (creator) {
    const date =
      creatorRole === 'created'
        ? cleanDate(row.createdAt || row.created_at || row.requestedAt || row.requested_at || row.createdDate || row.created_date)
        : undefined;
    actors.push({ role: creatorRole, label: creator.label, name: creator.name, date });
  }

  // 2. Approver / Rejector / Checker
  const rejector = firstValid(row, [
    ['disapprovedBy', 'Rejected by'],
    ['disapproved_by', 'Rejected by'],
    ['rejectedBy', 'Rejected by'],
    ['rejected_by', 'Rejected by'],
  ]);

  if (rejector) {
    const date = cleanDate(row.rejectedAt || row.rejected_at || row.disapprovedAt || row.disapproved_at || row.decidedAt || row.decided_at);
    actors.push({ role: 'rejected', label: rejector.label, name: rejector.name, date });
  } else {
    let approver = firstValid(row, [
      ['approvedBy', isRejected ? 'Rejected by' : 'Approved by'],
      ['approved_by', isRejected ? 'Rejected by' : 'Approved by'],
      ['approvedByName', isRejected ? 'Rejected by' : 'Approved by'],
      ['approved_by_name', isRejected ? 'Rejected by' : 'Approved by'],
      ['authorizedBy', isRejected ? 'Rejected by' : 'Authorized by'],
      ['authorized_by', isRejected ? 'Rejected by' : 'Authorized by'],
      ['decidedBy', isRejected ? 'Rejected by' : 'Approved by'],
      ['decided_by', isRejected ? 'Rejected by' : 'Approved by'],
      ['checkedBy', 'Checked by'],
      ['checked_by', 'Checked by'],
      ['verifiedBy', 'Verified by'],
      ['verified_by', 'Verified by'],
      ['reviewedBy', 'Reviewed by'],
      ['reviewed_by', 'Reviewed by'],
    ]);

    if (!approver && activeRev) {
      approver = firstValid(activeRev, [
        ['approvedBy', isRejected ? 'Rejected by' : 'Approved by'],
        ['approved_by', isRejected ? 'Rejected by' : 'Approved by'],
      ]);
    }

    if (approver) {
      const date = cleanDate(
        row.approvedAt ||
          row.approved_at ||
          row.decidedAt ||
          row.decided_at ||
          activeRev?.approvedAt ||
          activeRev?.approved_at
      );
      actors.push({
        role: isRejected ? 'rejected' : 'approved',
        label: approver.label,
        name: approver.name,
        date,
      });
    }
  }

  return actors;
}

export function formatActorsExport(row: Record<string, any>): string {
  return extractActors(row)
    .map((a) => `${a.label}: ${a.name}`)
    .join(' | ');
}

function getInitials(name: string): string {
  const cleaned = name
    .replace(/^(mr\.?|mrs\.?|ms\.?|miss|dr\.?|er\.?|shri|smt\.?)\s+/i, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return name.slice(0, 2).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const AVATAR_PALETTES = [
  'bg-indigo-100 text-indigo-800 border-indigo-200',
  'bg-sky-100 text-sky-800 border-sky-200',
  'bg-teal-100 text-teal-800 border-teal-200',
  'bg-violet-100 text-violet-800 border-violet-200',
  'bg-amber-100 text-amber-800 border-amber-200',
  'bg-cyan-100 text-cyan-800 border-cyan-200',
  'bg-emerald-100 text-emerald-800 border-emerald-200',
  'bg-blue-100 text-blue-800 border-blue-200',
];

function paletteForName(name: string, role: ActorRole): string {
  if (role === 'approved') return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  if (role === 'rejected') return 'bg-rose-100 text-rose-800 border-rose-300';
  if (role === 'assigned') return 'bg-slate-100 text-slate-600 border-slate-300 border-dashed';
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
}

function useEmployeePhotoMap(): Map<string, string> {
  const { employees } = useERP();
  return useMemo(() => {
    const map = new Map<string, string>();
    for (const emp of employees || []) {
      const photo = (emp as any)?.profilePhoto || (emp as any)?.profile_photo || '';
      if (!photo) continue;
      const keys = [
        emp.name,
        `${emp.firstName || ''} ${emp.lastName || ''}`.trim(),
        emp.username,
        emp.id,
      ];
      for (const k of keys) {
        const clean = String(k || '').trim().toLowerCase();
        if (clean) map.set(clean, photo);
      }
    }
    return map;
  }, [employees]);
}

interface TooltipState {
  actor: ActorEntry;
  top: number;
  left: number;
  placement: 'top' | 'bottom';
}

function ActorAvatarBadge({ actor, photoUrl }: { actor: ActorEntry; photoUrl?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const show = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const placement: 'top' | 'bottom' = rect.top < 74 ? 'bottom' : 'top';
    const rawCenter = rect.left + rect.width / 2;
    const clampedLeft = Math.max(90, Math.min(window.innerWidth - 90, rawCenter));
    const top = placement === 'top' ? rect.top - 8 : rect.bottom + 8;
    setTooltip({ actor, top, left: clampedLeft, placement });
  }, [actor]);

  const hide = useCallback(() => setTooltip(null), []);

  useEffect(() => {
    if (!tooltip) return;
    const onScroll = () => setTooltip(null);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [tooltip]);

  const initials = getInitials(actor.name);
  const palette = paletteForName(actor.name, actor.role);
  const labelColor =
    actor.role === 'approved'
      ? 'text-emerald-300'
      : actor.role === 'rejected'
      ? 'text-rose-300'
      : actor.role === 'assigned'
      ? 'text-slate-300'
      : 'text-sky-300';

  return (
    <>
      <button
        ref={ref}
        type="button"
        data-no-row-click
        aria-label={`${actor.label}: ${actor.name}`}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        onClick={(e) => {
          e.stopPropagation();
          if (tooltip) {
            hide();
          } else {
            show();
          }
        }}
        className={`relative w-7 h-7 rounded-full border flex items-center justify-center text-[10px] font-bold leading-none select-none cursor-pointer transition-transform hover:scale-110 hover:z-10 focus:outline-none focus:ring-2 focus:ring-crm-brand-400 shrink-0 ${palette}`}
      >
        {photoUrl && !imgFailed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photoUrl}
            alt={actor.name}
            onError={() => setImgFailed(true)}
            className="w-full h-full rounded-full object-cover"
          />
        ) : (
          <span>{initials}</span>
        )}
        {actor.role === 'approved' && (
          <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-600 text-white ring-1 ring-white flex items-center justify-center">
            <Check className="w-2.5 h-2.5 stroke-[3]" />
          </span>
        )}
        {actor.role === 'rejected' && (
          <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-rose-600 text-white ring-1 ring-white flex items-center justify-center">
            <X className="w-2.5 h-2.5 stroke-[3]" />
          </span>
        )}
      </button>

      {tooltip &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="tooltip"
            style={{
              position: 'fixed',
              top: tooltip.top,
              left: tooltip.left,
              transform: tooltip.placement === 'top' ? 'translate(-50%, -100%)' : 'translate(-50%, 0)',
            }}
            className="z-[9999] pointer-events-none bg-slate-900/95 text-white rounded-lg px-2.5 py-1.5 shadow-xl border border-slate-700/60 whitespace-nowrap text-left"
          >
            <div className={`text-[10px] font-semibold leading-tight uppercase tracking-wide ${labelColor}`}>
              {tooltip.actor.label}
            </div>
            <div className="text-[12px] font-bold leading-snug text-white">{tooltip.actor.name}</div>
            {tooltip.actor.date && (
              <div className="text-[10px] leading-tight text-slate-400 mt-0.5">{tooltip.actor.date}</div>
            )}
          </div>,
          document.body
        )}
    </>
  );
}

export function ActorAvatars({ row }: { row: Record<string, any> }) {
  const photoMap = useEmployeePhotoMap();
  const actors = useMemo(() => extractActors(row), [row]);

  if (actors.length === 0) {
    return <span className="text-slate-300 text-xs select-none">—</span>;
  }

  return (
    <div
      data-no-row-click
      onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center justify-center gap-1"
    >
      {actors.map((actor, idx) => (
        <ActorAvatarBadge
          key={`${actor.role}-${actor.name}-${idx}`}
          actor={actor}
          photoUrl={photoMap.get(actor.name.trim().toLowerCase())}
        />
      ))}
    </div>
  );
}
