'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  Keyboard,
  X,
  FilePlus2,
  Building2,
  CalendarRange,
  Calendar,
  ArrowRight,
} from 'lucide-react';
import { DateInput } from '@/components/ui/DateInput';
import { toast } from '@/context/ToastContext';
import { TALLY_SHORTCUTS, emitTallyAction } from '@/lib/tallyShortcuts';

const iso = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const fyRange = () => {
  const t = new Date();
  const y = t.getMonth() >= 3 ? t.getFullYear() : t.getFullYear() - 1;
  return { from: `${y}-04-01`, to: iso(t) };
};

const OTHER_VOUCHERS = [
  { label: 'Credit Notes', sub: 'Sales returns / rate adjustments', href: '/accounting/credit-notes' },
  { label: 'Debit Notes', sub: 'Purchase returns / claims', href: '/accounting/debit-notes' },
  { label: 'Expenses', sub: 'Direct & indirect expense entries', href: '/accounting/expenses' },
  { label: 'Contra Entries', sub: 'Cash ↔ Bank transfers', href: '/accounting/contra-entries' },
  { label: 'Payment Requests', sub: 'Pending vendor payouts', href: '/accounting/payment-requests' },
  { label: 'Customer Receipts', sub: 'Incoming payments register', href: '/accounting/receipts' },
  { label: 'Journal Entries', sub: 'Adjustment & closing journals', href: '/accounting/journal-entries' },
  { label: 'Day Book', sub: 'All postings chronologically', href: '/accounting/day-book' },
];

const COMPANY_MENU = [
  { label: 'Company Profile', href: '/settings/company' },
  { label: 'Accounting Dashboard', href: '/accounting/dashboard' },
  { label: 'Accounting Settings / Features', href: '/accounting/settings' },
  { label: 'Chart of Accounts', href: '/accounting/chart-of-accounts' },
  { label: 'Ledgers Master', href: '/accounting/ledgers' },
  { label: 'Trial Balance', href: '/accounting/reports/trial-balance' },
  { label: 'Profit & Loss', href: '/accounting/reports/profit-loss' },
  { label: 'Balance Sheet', href: '/accounting/reports/balance-sheet' },
  { label: 'GST Compliance', href: '/accounting/gst' },
  { label: 'Day Book & Statement', href: '/accounting/day-book' },
];

type ModalKind = null | 'help' | 'other-vouchers' | 'company-menu' | 'date' | 'period';

export function TallyShortcuts() {
  const router = useRouter();
  const pathname = usePathname() || '';
  const inAccounting = pathname.startsWith('/accounting');

  const [modal, setModal] = useState<ModalKind>(null);
  const [quickDate, setQuickDate] = useState(() => iso(new Date()));
  const [periodFrom, setPeriodFrom] = useState(() => fyRange().from);
  const [periodTo, setPeriodTo] = useState(() => fyRange().to);

  const openGoTo = useCallback(() => {
    // Reuse existing GlobalSearchModal (Ctrl+K)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
  }, []);

  const clickFirst = (selectors: string[]): boolean => {
    for (const sel of selectors) {
      const el = document.querySelector<HTMLElement>(sel);
      if (el && el.offsetParent !== null) {
        el.click();
        return true;
      }
    }
    return false;
  };

  const focusFirst = (selectors: string[]): boolean => {
    for (const sel of selectors) {
      const el = document.querySelector<HTMLElement>(sel);
      if (el && el.offsetParent !== null) {
        el.focus();
        if (el instanceof HTMLInputElement) el.select();
        return true;
      }
    }
    return false;
  };

  const runShortcut = useCallback(
    (id: string) => {
      setModal(null);
      switch (id) {
        case 'f2': {
          if (focusFirst(['[data-tally-date]', 'input[type="date"]'])) return;
          setQuickDate(iso(new Date()));
          setModal('date');
          return;
        }
        case 'f4':
          if (emitTallyAction('switch-type', 'Contra')) return;
          router.push('/accounting/vouchers?type=Contra');
          return;
        case 'f5':
          if (emitTallyAction('switch-type', 'Payment')) return;
          router.push('/accounting/vouchers?type=Payment');
          return;
        case 'f6':
          if (emitTallyAction('switch-type', 'Receipt')) return;
          router.push('/accounting/vouchers?type=Receipt');
          return;
        case 'f7':
          if (emitTallyAction('switch-type', 'Journal')) return;
          router.push('/accounting/vouchers?type=Journal');
          return;
        case 'f8':
          router.push('/accounting/sales-invoices?new=1');
          return;
        case 'f9':
          router.push('/accounting/purchase-invoices?new=1');
          return;
        case 'f10':
          setModal('other-vouchers');
          return;
        case 'f11':
          router.push('/accounting/settings');
          return;
        case 'f12':
          router.push('/settings/company');
          return;
        case 'alt-g':
          openGoTo();
          return;
        case 'alt-k':
          setModal('company-menu');
          return;
        case 'ctrl-a':
          if (emitTallyAction('save')) return;
          clickFirst(['[data-tally-save]']);
          return;
        case 'esc':
          if (clickFirst(['[data-tally-close]', 'button[aria-label="Close"]'])) return;
          if (inAccounting) router.back();
          return;
        case 'alt-c':
          if (emitTallyAction('new-ledger')) return;
          router.push('/accounting/ledgers?new=1');
          return;
        case 'ctrl-enter':
          if (emitTallyAction('alter')) return;
          router.push('/accounting/ledgers');
          return;
        case 'alt-d':
          if (emitTallyAction('delete')) return;
          toast.info('Open a voucher or select a row to delete/reverse (Alt+D).');
          return;
        case 'alt-x':
          if (emitTallyAction('cancel')) return;
          toast.info('Open a voucher to cancel/reverse (Alt+X).');
          return;
        case 'alt-2':
          if (emitTallyAction('duplicate')) return;
          router.push('/accounting/vouchers');
          toast.info('Select a voucher in Voucher Entry and press Alt+2 to duplicate.');
          return;
        case 'alt-i':
          if (emitTallyAction('insert')) return;
          router.push('/accounting/vouchers');
          return;
        case 'alt-a':
          if (emitTallyAction('add')) return;
          router.push('/accounting/vouchers');
          return;
        case 'ctrl-h':
          if (emitTallyAction('change-mode')) return;
          toast.info('Alt+H / Ctrl+H switches mode inside Voucher Entry or Day Book.');
          return;
        case 'alt-f1':
          if (emitTallyAction('toggle-detail')) return;
          toast.info('Detailed / Condensed toggle is active on Voucher Entry & Day Book.');
          return;
        case 'alt-f2': {
          const r = fyRange();
          setPeriodFrom(r.from);
          setPeriodTo(r.to);
          setModal('period');
          return;
        }
        case 'alt-f5':
          if (emitTallyAction('detail-on')) return;
          toast.info('Detailed view toggle is active on Voucher Entry & Day Book.');
          return;
        case 'alt-f12':
          if (emitTallyAction('range-filter')) return;
          if (!clickFirst(['button[title*="filter" i]', 'button[aria-label*="filter" i]'])) {
            focusFirst(['input[type="search"]', 'input[placeholder*="Search" i]']);
          }
          return;
        case 'ctrl-f':
          if (emitTallyAction('find')) return;
          focusFirst(['input[type="search"]', 'input[placeholder*="Search" i]']);
          return;
        case 'alt-e':
          if (emitTallyAction('export')) return;
          if (!clickFirst(['button[aria-label*="CSV" i]', 'button[title*="CSV" i]', 'button[title*="Export" i]'])) {
            toast.info('No export button on this screen.');
          }
          return;
        case 'alt-p':
          if (emitTallyAction('print')) return;
          if (!clickFirst(['button[aria-label*="Print" i]', 'button[title*="Print" i]'])) {
            window.print();
          }
          return;
        case 'alt-m':
          if (emitTallyAction('email')) return;
          if (!clickFirst(['button[title*="Email" i]', 'button[aria-label*="Email" i]'])) {
            toast.info('Open a Quotation, Sales Invoice or Purchase Order to send email (Alt+M).');
          }
          return;
        default:
          break;
      }
    },
    [inAccounting, openGoTo, router]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        !!target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      const key = (e.key || '').toLowerCase();
      const code = e.code || '';
      const alt = e.altKey;
      const ctrl = e.ctrlKey || e.metaKey;

      // Esc always closes open Tally modals first
      if (key === 'escape' || code === 'Escape') {
        if (modal) {
          e.preventDefault();
          setModal(null);
          return;
        }
        if (inAccounting && !inEditable) {
          e.preventDefault();
          runShortcut('esc');
        }
        return;
      }

      // Function keys (scoped to Accounting so F5 browser refresh works normally elsewhere!)
      if (inAccounting && !alt && !ctrl && !e.shiftKey) {
        if (key === 'f2' || code === 'F2') { e.preventDefault(); runShortcut('f2'); return; }
        if (key === 'f4' || code === 'F4') { e.preventDefault(); runShortcut('f4'); return; }
        if (key === 'f5' || code === 'F5') { e.preventDefault(); runShortcut('f5'); return; }
        if (key === 'f6' || code === 'F6') { e.preventDefault(); runShortcut('f6'); return; }
        if (key === 'f7' || code === 'F7') { e.preventDefault(); runShortcut('f7'); return; }
        if (key === 'f8' || code === 'F8') { e.preventDefault(); runShortcut('f8'); return; }
        if (key === 'f9' || code === 'F9') { e.preventDefault(); runShortcut('f9'); return; }
        if (key === 'f10' || code === 'F10') { e.preventDefault(); runShortcut('f10'); return; }
        if (key === 'f11' || code === 'F11') { e.preventDefault(); runShortcut('f11'); return; }
        if (key === 'f12' || code === 'F12') { e.preventDefault(); runShortcut('f12'); return; }
      }

      // Alt shortcuts (scoped to Accounting; match both e.key and e.code for all keyboard layouts)
      if (inAccounting && alt && !ctrl) {
        if (key === 'f1' || code === 'F1') { e.preventDefault(); runShortcut('alt-f1'); return; }
        if (key === 'f2' || code === 'F2') { e.preventDefault(); runShortcut('alt-f2'); return; }
        if (key === 'f5' || code === 'F5') { e.preventDefault(); runShortcut('alt-f5'); return; }
        if (key === 'f12' || code === 'F12') { e.preventDefault(); runShortcut('alt-f12'); return; }
        if (key === 'g' || code === 'KeyG') { e.preventDefault(); runShortcut('alt-g'); return; }
        if (key === 'k' || code === 'KeyK') { e.preventDefault(); runShortcut('alt-k'); return; }
        if (key === 'c' || code === 'KeyC') { e.preventDefault(); runShortcut('alt-c'); return; }
        if (key === 'd' || code === 'KeyD') { e.preventDefault(); runShortcut('alt-d'); return; }
        if (key === 'x' || code === 'KeyX') { e.preventDefault(); runShortcut('alt-x'); return; }
        if (key === '2' || code === 'Digit2' || code === 'Numpad2') { e.preventDefault(); runShortcut('alt-2'); return; }
        if (key === 'i' || code === 'KeyI') { e.preventDefault(); runShortcut('alt-i'); return; }
        if (key === 'a' || code === 'KeyA') { e.preventDefault(); runShortcut('alt-a'); return; }
        if (key === 'e' || code === 'KeyE') { e.preventDefault(); runShortcut('alt-e'); return; }
        if (key === 'p' || code === 'KeyP') { e.preventDefault(); runShortcut('alt-p'); return; }
        if (key === 'm' || code === 'KeyM') { e.preventDefault(); runShortcut('alt-m'); return; }
      }

      // Ctrl shortcuts (careful not to break standard Select-All / browser Find outside Accounting!)
      if (ctrl && !alt) {
        if ((key === 'enter' || code === 'Enter' || code === 'NumpadEnter') && inAccounting) {
          e.preventDefault();
          runShortcut('ctrl-enter');
          return;
        }
        if ((key === 'h' || code === 'KeyH') && inAccounting) {
          e.preventDefault();
          runShortcut('ctrl-h');
          return;
        }
        if ((key === 'a' || code === 'KeyA') && inAccounting) {
          const hasSave = !!document.querySelector('[data-tally-save]');
          if (hasSave) {
            e.preventDefault();
            runShortcut('ctrl-a');
          }
          return;
        }
        if ((key === 'f' || code === 'KeyF') && inAccounting) {
          const searchEl = document.querySelector<HTMLElement>('input[type="search"], input[placeholder*="Search" i]');
          if (searchEl && searchEl.offsetParent !== null) {
            e.preventDefault();
            runShortcut('ctrl-f');
          }
          return;
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [inAccounting, modal, runShortcut]);

  const applyQuickDate = (e: React.FormEvent) => {
    e.preventDefault();
    setModal(null);
    if (!emitTallyAction('change-date', quickDate)) {
      router.push(`/accounting/day-book?from=${encodeURIComponent(quickDate)}&to=${encodeURIComponent(quickDate)}`);
    }
  };

  const applyPeriod = (e: React.FormEvent) => {
    e.preventDefault();
    setModal(null);
    if (!emitTallyAction('period', { from: periodFrom, to: periodTo })) {
      router.push(`/accounting/day-book?from=${encodeURIComponent(periodFrom)}&to=${encodeURIComponent(periodTo)}`);
    }
  };

  const categories = ['Voucher Shortcuts', 'General Shortcuts', 'Voucher Management', 'Reports & Display'] as const;

  return (
    <>
      {/* Subtle floating cheat-sheet trigger on Accounting pages only */}
      {inAccounting && (
        <button
          type="button"
          onClick={() => setModal('help')}
          className="fixed bottom-3 right-3 z-40 print:hidden px-3 py-1.5 rounded-full bg-slate-900/90 hover:bg-slate-900 text-white text-[11px] font-bold shadow-lg border border-slate-700 inline-flex items-center gap-1.5 cursor-pointer backdrop-blur-xs"
          title="View all 30 Tally Prime keyboard shortcuts"
        >
          <Keyboard className="w-3.5 h-3.5 text-amber-400" />
          <span>Tally Keys</span>
          <span className="text-[10px] text-amber-300/90 font-mono hidden sm:inline">Alt+K</span>
        </button>
      )}

      {/* Cheat-sheet modal */}
      {modal === 'help' && (
        <div className="fixed inset-0 z-[150] bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4" onClick={() => setModal(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Keyboard className="w-5 h-5 text-amber-400" />
                <div>
                  <h2 className="text-sm font-black">Tally Prime Shortcut Keys — UMA ERP</h2>
                  <p className="text-[11px] text-slate-300">Click any shortcut below or press the key directly while working</p>
                </div>
              </div>
              <button type="button" onClick={() => setModal(null)} className="text-slate-300 hover:text-white cursor-pointer" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              {categories.map((cat) => (
                <div key={cat} className="rounded-xl border border-slate-200 overflow-hidden">
                  <div className="px-3.5 py-2 bg-slate-100 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-700">
                    {cat}
                  </div>
                  <div className="divide-y divide-slate-100">
                    {TALLY_SHORTCUTS.filter((s) => s.category === cat).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => runShortcut(s.id)}
                        className="w-full px-3.5 py-2 hover:bg-amber-50/70 flex items-center justify-between gap-3 text-left transition cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900">{s.label}</div>
                          <div className="text-[10.5px] text-slate-500 truncate">{s.description}</div>
                        </div>
                        <kbd className="px-2 py-0.5 rounded-md bg-slate-900 text-amber-300 font-mono text-[10.5px] font-bold shrink-0">
                          {s.keys}
                        </kbd>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* F10 Other Vouchers Picker */}
      {modal === 'other-vouchers' && (
        <div className="fixed inset-0 z-[150] bg-slate-950/50 flex items-center justify-center p-4" onClick={() => setModal(null)}>
          <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-black">
                <FilePlus2 className="w-4 h-4 text-amber-400" /> Other Vouchers (F10)
              </div>
              <button type="button" onClick={() => setModal(null)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {OTHER_VOUCHERS.map((v) => (
                <button
                  key={v.href}
                  type="button"
                  onClick={() => {
                    setModal(null);
                    router.push(v.href);
                  }}
                  className="w-full px-4 py-2.5 hover:bg-blue-50 flex items-center justify-between text-left cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-900">{v.label}</div>
                    <div className="text-[11px] text-slate-500">{v.sub}</div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Alt+K Company Menu */}
      {modal === 'company-menu' && (
        <div className="fixed inset-0 z-[150] bg-slate-950/50 flex items-center justify-center p-4" onClick={() => setModal(null)}>
          <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-black">
                <Building2 className="w-4 h-4 text-amber-400" /> Company &amp; Accounts Menu (Alt+K)
              </div>
              <button type="button" onClick={() => setModal(null)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {COMPANY_MENU.map((m) => (
                <button
                  key={m.href}
                  type="button"
                  onClick={() => {
                    setModal(null);
                    router.push(m.href);
                  }}
                  className="w-full px-4 py-2.5 hover:bg-blue-50 flex items-center justify-between text-left text-xs font-bold text-slate-900 cursor-pointer"
                >
                  <span>{m.label}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                </button>
              ))}
              <button
                type="button"
                onClick={() => setModal('help')}
                className="w-full px-4 py-2.5 bg-amber-50 hover:bg-amber-100 flex items-center justify-between text-left text-xs font-black text-amber-900 cursor-pointer"
              >
                <span>View All Tally Shortcut Keys</span>
                <Keyboard className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* F2 Quick Change Date */}
      {modal === 'date' && (
        <div className="fixed inset-0 z-[150] bg-slate-950/50 flex items-center justify-center p-4" onClick={() => setModal(null)}>
          <form onSubmit={applyQuickDate} onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xs p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-black text-slate-900">
                <Calendar className="w-4 h-4 text-crm-brand-700" /> Change Date (F2)
              </div>
              <button type="button" onClick={() => setModal(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <DateInput value={quickDate} onChange={(e) => e.target.value && setQuickDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-crm-brand-700 text-white text-xs font-bold cursor-pointer">Apply</button>
            </div>
          </form>
        </div>
      )}

      {/* Alt+F2 Change Period */}
      {modal === 'period' && (
        <div className="fixed inset-0 z-[150] bg-slate-950/50 flex items-center justify-center p-4" onClick={() => setModal(null)}>
          <form onSubmit={applyPeriod} onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-black text-slate-900">
                <CalendarRange className="w-4 h-4 text-crm-brand-700" /> Change Period (Alt+F2)
              </div>
              <button type="button" onClick={() => setModal(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const t = iso(new Date());
                  setPeriodFrom(t);
                  setPeriodTo(t);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => {
                  const t = new Date();
                  setPeriodFrom(iso(new Date(t.getFullYear(), t.getMonth(), 1)));
                  setPeriodTo(iso(t));
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold cursor-pointer"
              >
                This Month
              </button>
              <button
                type="button"
                onClick={() => {
                  const r = fyRange();
                  setPeriodFrom(r.from);
                  setPeriodTo(r.to);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold cursor-pointer"
              >
                This FY
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="font-semibold text-slate-600">
                From
                <DateInput value={periodFrom} onChange={(e) => e.target.value && setPeriodFrom(e.target.value)} className="w-full mt-1 px-2.5 py-2 rounded-xl border border-slate-300 font-bold" />
              </label>
              <label className="font-semibold text-slate-600">
                To
                <DateInput value={periodTo} onChange={(e) => e.target.value && setPeriodTo(e.target.value)} className="w-full mt-1 px-2.5 py-2 rounded-xl border border-slate-300 font-bold" />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-crm-brand-700 text-white text-xs font-bold cursor-pointer">Apply Period</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
