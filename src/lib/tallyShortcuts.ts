'use client';

import { useEffect, useRef } from 'react';

export type TallyAction =
  | 'change-date'
  | 'switch-type'
  | 'save'
  | 'add'
  | 'insert'
  | 'alter'
  | 'duplicate'
  | 'delete'
  | 'cancel'
  | 'change-mode'
  | 'toggle-detail'
  | 'detail-on'
  | 'period'
  | 'range-filter'
  | 'find'
  | 'export'
  | 'print'
  | 'email'
  | 'new-ledger';

export interface TallyEventDetail {
  action: TallyAction;
  payload?: any;
  /** Handlers may set handled = true so the global layer skips fallback toast/navigation. */
  handled?: boolean;
}

export const TALLY_EVENT = 'uma:tally-shortcut';

export function emitTallyAction(action: TallyAction, payload?: any): boolean {
  if (typeof window === 'undefined') return false;
  const detail: TallyEventDetail = { action, payload, handled: false };
  window.dispatchEvent(new CustomEvent<TallyEventDetail>(TALLY_EVENT, { detail }));
  return Boolean(detail.handled);
}

export function useTallyAction(handler: (detail: TallyEventDetail) => boolean | void) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const listener = (ev: Event) => {
      const ce = ev as CustomEvent<TallyEventDetail>;
      if (!ce?.detail) return;
      const res = ref.current(ce.detail);
      if (res === true) ce.detail.handled = true;
    };
    window.addEventListener(TALLY_EVENT, listener);
    return () => window.removeEventListener(TALLY_EVENT, listener);
  }, []);
}

export interface ShortcutMeta {
  keys: string;
  label: string;
  description: string;
  category: 'Voucher Shortcuts' | 'General Shortcuts' | 'Voucher Management' | 'Reports & Display';
  id: string;
}

export const TALLY_SHORTCUTS: ShortcutMeta[] = [
  // 1. Voucher Shortcuts
  { id: 'f2', keys: 'F2', label: 'Change Date', description: 'Focus or change voucher / report date', category: 'Voucher Shortcuts' },
  { id: 'f4', keys: 'F4', label: 'Contra Voucher', description: 'Open Contra (Cash ↔ Bank)', category: 'Voucher Shortcuts' },
  { id: 'f5', keys: 'F5', label: 'Payment Voucher', description: 'Open Payment Voucher', category: 'Voucher Shortcuts' },
  { id: 'f6', keys: 'F6', label: 'Receipt Voucher', description: 'Open Receipt Voucher', category: 'Voucher Shortcuts' },
  { id: 'f7', keys: 'F7', label: 'Journal Voucher', description: 'Open Journal Voucher', category: 'Voucher Shortcuts' },
  { id: 'f8', keys: 'F8', label: 'Sales Voucher', description: 'New GST Sales Invoice', category: 'Voucher Shortcuts' },
  { id: 'f9', keys: 'F9', label: 'Purchase Voucher', description: 'New Purchase Invoice / Bill', category: 'Voucher Shortcuts' },
  { id: 'f10', keys: 'F10', label: 'Other Vouchers', description: 'Credit/Debit Notes, Expenses & more', category: 'Voucher Shortcuts' },

  // 2. General Shortcuts
  { id: 'f11', keys: 'F11', label: 'Features', description: 'Accounting Settings & Features', category: 'General Shortcuts' },
  { id: 'f12', keys: 'F12', label: 'Configuration', description: 'Company / System Configuration', category: 'General Shortcuts' },
  { id: 'alt-g', keys: 'Alt + G', label: 'Go To', description: 'Global Quick Jump Search (Ctrl+K)', category: 'General Shortcuts' },
  { id: 'alt-k', keys: 'Alt + K', label: 'Company Menu', description: 'Quick Company & Accounts Menu', category: 'General Shortcuts' },
  { id: 'ctrl-a', keys: 'Ctrl + A', label: 'Save / Accept', description: 'Post active voucher or ledger form', category: 'General Shortcuts' },
  { id: 'esc', keys: 'Esc', label: 'Back / Exit', description: 'Close popup or go back', category: 'General Shortcuts' },
  { id: 'alt-c', keys: 'Alt + C', label: 'Create New Ledger', description: 'Open New Ledger creation popup', category: 'General Shortcuts' },
  { id: 'ctrl-enter', keys: 'Ctrl + Enter', label: 'Alter Selected Master', description: 'Edit selected voucher or ledger', category: 'General Shortcuts' },

  // 3. Voucher Management
  { id: 'alt-d', keys: 'Alt + D', label: 'Delete Voucher', description: 'Audit-safe reverse selected voucher', category: 'Voucher Management' },
  { id: 'alt-x', keys: 'Alt + X', label: 'Cancel Voucher', description: 'Cancel edit or reverse selected voucher', category: 'Voucher Management' },
  { id: 'alt-2', keys: 'Alt + 2', label: 'Duplicate Voucher', description: 'Clone selected voucher into form', category: 'Voucher Management' },
  { id: 'alt-i', keys: 'Alt + I', label: 'Insert Voucher / Line', description: 'Add a new line in voucher entry', category: 'Voucher Management' },
  { id: 'alt-a', keys: 'Alt + A', label: 'Add Voucher', description: 'Start a fresh voucher entry', category: 'Voucher Management' },
  { id: 'ctrl-h', keys: 'Ctrl + H', label: 'Change Mode', description: 'Switch voucher type or report view', category: 'Voucher Management' },

  // 4. Reports & Display
  { id: 'alt-f1', keys: 'Alt + F1', label: 'Detailed / Condensed View', description: 'Toggle detailed lines in reports', category: 'Reports & Display' },
  { id: 'alt-f2', keys: 'Alt + F2', label: 'Change Period', description: 'Pick From / To dates for report', category: 'Reports & Display' },
  { id: 'alt-f5', keys: 'Alt + F5', label: 'Detailed View', description: 'Expand full voucher/ledger details', category: 'Reports & Display' },
  { id: 'alt-f12', keys: 'Alt + F12', label: 'Range Filter', description: 'Open filters or search range', category: 'Reports & Display' },
  { id: 'ctrl-f', keys: 'Ctrl + F', label: 'Find', description: 'Jump to in-page search box', category: 'Reports & Display' },
  { id: 'alt-e', keys: 'Alt + E', label: 'Export', description: 'Download CSV / Excel report', category: 'Reports & Display' },
  { id: 'alt-p', keys: 'Alt + P', label: 'Print', description: 'Print current voucher or report', category: 'Reports & Display' },
  { id: 'alt-m', keys: 'Alt + M', label: 'E-mail', description: 'Trigger email action on screen', category: 'Reports & Display' },
];
