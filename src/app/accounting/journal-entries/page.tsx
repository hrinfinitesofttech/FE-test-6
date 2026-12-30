'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useERP } from '../../../context/ERPContext';
import { accountsApi, errMsg, inr } from '../../../lib/accountsApi';
import { useTallyAction } from '@/lib/tallyShortcuts';
import {
  FileSpreadsheet,
  Plus,
  Search,
  Scale,
  X,
  MinusCircle,
  Pencil,
  RotateCcw,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import { toast } from '../../../context/ToastContext';
import { NumInput } from '@/components/ui/NumInput';
import { DateInput } from '@/components/ui/DateInput';

type LineDraft = { ledgerId: string; debitAmount: number | string; creditAmount: number | string; narration: string };
const today = () => new Date().toISOString().split('T')[0];

export default function JournalEntriesPage() {
  const { journalEntries: legacyEntries, deleteJournalEntry } = useERP();
  const [ledgers, setLedgers] = useState<any[]>([]);
  const [vouchers, setVouchers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<{ id: number; voucher_no: string } | null>(null);
  const [reversingJv, setReversingJv] = useState<any | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const [reverseBusy, setReverseBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [voucherDate, setVoucherDate] = useState(today());
  const [reference, setReference] = useState('');
  const [narration, setNarration] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([
    { ledgerId: '', debitAmount: '', creditAmount: '', narration: '' },
    { ledgerId: '', debitAmount: '', creditAmount: '', narration: '' },
  ]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ledRes, vchRes] = await Promise.all([accountsApi.ledgers(), accountsApi.vouchers()]);
      setLedgers((ledRes || []).filter((l: any) => l.status === 'Active'));
      setVouchers((vchRes || []).filter((v: any) => String(v.voucher_type || '').toLowerCase() === 'journal'));
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const ledgerMap = useMemo(() => new Map(ledgers.map((l) => [String(l.id), l])), [ledgers]);

  const handleOpenModal = useCallback(() => {
    setEditing(null);
    setVoucherDate(today());
    setReference('');
    setNarration('');
    setLines([
      { ledgerId: '', debitAmount: '', creditAmount: '', narration: '' },
      { ledgerId: '', debitAmount: '', creditAmount: '', narration: '' },
    ]);
    setIsModalOpen(true);
  }, []);

  // Auto-open modal when navigated via Dashboard's "New Journal Voucher" button (/accounting/journal-entries?new=1)
  useEffect(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('new') === '1') {
      handleOpenModal();
    }
  }, [handleOpenModal]);

  const handleEditVoucher = (v: any) => {
    setEditing({ id: v.id, voucher_no: v.voucher_no });
    setVoucherDate(v.voucher_date || today());
    setReference(v.reference || '');
    setNarration(v.narration || '');
    const vLines: any[] = v.lines?.length ? v.lines : (v.line_details || []);
    setLines(
      vLines.length >= 2
        ? vLines.map((ln) => ({
            ledgerId: String(ln.ledger_id || ''),
            debitAmount: Number(ln.debit) > 0 ? Number(ln.debit) : '',
            creditAmount: Number(ln.credit) > 0 ? Number(ln.credit) : '',
            narration: ln.narration || '',
          }))
        : [
            { ledgerId: '', debitAmount: '', creditAmount: '', narration: '' },
            { ledgerId: '', debitAmount: '', creditAmount: '', narration: '' },
          ]
    );
    setIsModalOpen(true);
  };

  const totalDebit = lines.reduce((acc, l) => acc + (Number(l.debitAmount) || 0), 0);
  const totalCredit = lines.reduce((acc, l) => acc + (Number(l.creditAmount) || 0), 0);
  const allHaveLedger = lines.filter((l) => Number(l.debitAmount) > 0 || Number(l.creditAmount) > 0).every((l) => Boolean(l.ledgerId));
  const isBalanced = totalDebit > 0 && Math.abs(totalDebit - totalCredit) < 0.005 && allHaveLedger;

  const filteredVouchers = vouchers.filter((j) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      String(j.voucher_no || '').toLowerCase().includes(q) ||
      String(j.narration || '').toLowerCase().includes(q) ||
      String(j.reference || '').toLowerCase().includes(q)
    );
  });

  const filteredLegacy = (legacyEntries || []).filter((j) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      String(j.journalNumber || '').toLowerCase().includes(q) ||
      String(j.narration || '').toLowerCase().includes(q)
    );
  });

  const handleAddLine = () => {
    setLines((prev) => [...prev, { ledgerId: '', debitAmount: '', creditAmount: '', narration: '' }]);
  };

  const handleRemoveLine = (index: number) => {
    if (lines.length <= 2) return;
    setLines((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allHaveLedger) {
      toast.warning('Select a real ledger account on every line with an amount.');
      return;
    }
    if (!isBalanced) {
      toast.warning('Cannot post Journal Voucher! Total Debits must equal Total Credits.');
      return;
    }
    const payloadLines = lines
      .filter((l) => l.ledgerId && (Number(l.debitAmount) > 0 || Number(l.creditAmount) > 0))
      .map((l) => ({
        ledger_id: Number(l.ledgerId),
        debit: String(Number(l.debitAmount) || 0),
        credit: String(Number(l.creditAmount) || 0),
        narration: l.narration || '',
      }));
    if (payloadLines.length < 2) {
      toast.warning('At least two ledger lines are required.');
      return;
    }

    setBusy(true);
    try {
      const body = {
        voucher_type: 'Journal',
        voucher_date: voucherDate || today(),
        reference,
        narration: narration.trim() || 'General Journal Adjustment Entry',
        lines: payloadLines,
      };
      const saved: any = editing
        ? await accountsApi.updateVoucher(editing.id, body)
        : await accountsApi.createVoucher(body);
      if (editing && saved?.total_amount !== undefined && Math.abs(Number(saved.total_amount) - totalDebit) > 0.01) {
        toast.error(`Update did not save expected amount ₹${inr(totalDebit, false)} (server returned ₹${inr(saved.total_amount, false)}).`);
        return;
      }
      if (editing && saved?.id) {
        setVouchers((prev) => prev.map((v) => (v.id === saved.id ? saved : v)));
      }
      const vNo = saved?.voucher_no || editing?.voucher_no || '';
      const msg = editing
        ? `Journal Voucher ${vNo} updated to ₹${inr(saved?.total_amount ?? totalDebit, false)} & re-posted to Day Book and ledgers.`
        : `Journal Voucher ${vNo} posted to Day Book and real ledger balances.`;
      toast.success(msg);
      setNotice(msg);
      setIsModalOpen(false);
      setEditing(null);
      await load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const handleReverse = (jv: any) => {
    setReversingJv(jv);
    setReverseReason('');
  };

  const confirmReverse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reversingJv || reverseBusy) return;
    setReverseBusy(true);
    try {
      const target = reversingJv;
      const res: any = await accountsApi.reverseVoucher(target.id, { reason: reverseReason.trim() });
      const revNo = res?.reversal?.voucher_no || '';
      const msg = `Reversed ${target.voucher_no} via ${revNo || 'reversal JV'}. Both appear in Day Book.`;
      toast.success(msg);
      setNotice(msg);
      setReversingJv(null);
      setReverseReason('');
      await load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setReverseBusy(false);
    }
  };

  const handleDeleteLegacy = (id: string, jvNumber: string) => {
    toast.confirm({
      title: 'Delete Legacy Journal Entry',
      message: `Delete legacy record "${jvNumber}"?`,
      confirmText: 'Yes, Delete',
      cancelText: 'Cancel',
      variant: 'danger',
      onConfirm: () => {
        deleteJournalEntry(id);
        toast.success(`Legacy entry "${jvNumber}" deleted.`);
      },
    });
  };

  useTallyAction((d: { action: string; payload?: any }) => {
    const editableVouchers = filteredVouchers.filter((v) => String(v.status || 'Posted').toLowerCase() !== 'reversed');
    switch (d.action) {
      case 'add':
        handleOpenModal();
        return true;
      case 'insert':
        if (isModalOpen) { handleAddLine(); return true; }
        handleOpenModal();
        return true;
      case 'save':
        if (isModalOpen) {
          handleSubmit({ preventDefault: () => {} } as React.FormEvent);
          return true;
        }
        return false;
      case 'cancel':
        if (isModalOpen) { setIsModalOpen(false); setEditing(null); return true; }
        if (editableVouchers[0]) { handleReverse(editableVouchers[0]); return true; }
        return false;
      case 'delete':
        if (editableVouchers[0]) { handleReverse(editableVouchers[0]); return true; }
        toast.info('No reversible Journal Voucher found.');
        return true;
      case 'alter':
        if (editableVouchers[0]) { handleEditVoucher(editableVouchers[0]); return true; }
        toast.info('No editable Journal Voucher found.');
        return true;
      case 'duplicate':
        if (editableVouchers[0]) {
          handleEditVoucher(editableVouchers[0]);
          setEditing(null);
          setVoucherDate(today());
          toast.info(`Duplicated ${editableVouchers[0].voucher_no} — review & save (Alt+2).`);
          return true;
        }
        return false;
      case 'change-date':
        if (d.payload) { setVoucherDate(String(d.payload)); return true; }
        return false;
      case 'find':
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return true;
      case 'print':
        window.print();
        return true;
      default:
        return false;
    }
  });

  return (
    <div className="p-6 space-y-5 bg-[color:var(--crm-bg-app)] text-[color:var(--crm-text-primary)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-[color:var(--crm-border-default)] shadow-lg">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-amber-500/10 rounded-2xl text-amber-600 border border-amber-500/20">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[color:var(--crm-text-primary)]">General Journal Voucher (JV) Register</h1>
            <p className="text-xs text-[color:var(--crm-text-secondary)] mt-0.5">
              Unified with Voucher Entry &amp; Real Ledger Engine • Every JV posts directly to Day Book &amp; Trial Balance
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/accounting/day-book"
            className="px-3.5 py-2.5 rounded-xl border border-[color:var(--crm-border-default)] bg-[color:var(--crm-bg-app)] hover:bg-slate-100 text-xs font-semibold text-[color:var(--crm-text-primary)]"
          >
            Open Day Book
          </Link>
          <button
            onClick={handleOpenModal}
            className="flex items-center gap-2 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition shadow-lg shadow-emerald-700/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Journal Voucher</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/accounting/day-book" className="font-bold underline">View in Day Book →</Link>
            <button onClick={() => setNotice('')} className="text-emerald-700 cursor-pointer" aria-label="Dismiss"><X className="w-4 h-4" /></button>
          </div>
        </div>
      )}

      {/* Filter / Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-[color:var(--crm-border-default)] flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div className="relative w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[color:var(--crm-text-secondary)]" />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search JV no, narration... (Ctrl+F)"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl pl-9 pr-4 py-2 text-xs text-[color:var(--crm-text-primary)] focus:outline-none focus:border-crm-brand-600"
          />
        </div>

        <div className="text-xs text-[color:var(--crm-text-secondary)] font-mono">
          Showing <span className="font-bold text-[color:var(--crm-text-primary)]">{filteredVouchers.length}</span> ledger-posted JV(s)
          {filteredLegacy.length > 0 && ` · ${filteredLegacy.length} legacy`}
        </div>
      </div>

      {/* Real Ledger-Engine Journal Vouchers */}
      <div className="space-y-4">
        {loading ? (
          <div className="bg-white rounded-2xl border border-[color:var(--crm-border-default)] p-8 text-center text-xs text-[color:var(--crm-text-secondary)]">
            Loading Journal Vouchers from real ledger books…
          </div>
        ) : filteredVouchers.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[color:var(--crm-border-default)] p-10 text-center text-[color:var(--crm-text-secondary)] text-xs">
            No live Journal Vouchers yet. Click <strong>+ New Journal Voucher</strong> to post directly to the Day Book &amp; ledgers.
          </div>
        ) : (
          filteredVouchers.map((jv) => {
            const isSys = String(jv.voucher_no || '').startsWith('DEP-');
            const isReversed = String(jv.status || '').toLowerCase() === 'reversed';
            const isReversal = String(jv.narration || '').startsWith('Reversal of ');
            const details: any[] = jv.line_details?.length
              ? jv.line_details
              : (jv.lines || []).map((ln: any) => {
                  const led = ledgerMap.get(String(ln.ledger_id));
                  return {
                    ledger_id: ln.ledger_id,
                    ledger_name: led?.name || ln.ledger_name || `Ledger #${ln.ledger_id}`,
                    group_name: led?.group_name || '',
                    debit: Number(ln.debit) || 0,
                    credit: Number(ln.credit) || 0,
                  };
                });
            return (
              <div key={jv.id} className="bg-white p-5 rounded-2xl border border-[color:var(--crm-border-default)] space-y-3 shadow-lg">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[color:var(--crm-border-default)] pb-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-sm font-mono font-bold text-amber-600">{jv.voucher_no}</span>
                    <span className="text-xs text-[color:var(--crm-text-secondary)]">{jv.voucher_date}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-[color:var(--crm-text-secondary)] text-[10px] font-semibold border border-slate-200">
                      Journal
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${isReversed ? 'bg-rose-50 text-rose-700 border-rose-200' : isReversal ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
                      {isReversed ? 'Reversed' : isReversal ? 'Reversal' : 'Posted to Books'}
                    </span>
                    {jv.reference && <span className="text-[11px] text-slate-500 font-mono">Ref: {jv.reference}</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="text-xs font-mono font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                      Total: ₹{inr(jv.total_amount, false)}
                    </div>
                    {!isSys && !isReversed && !isReversal && (
                      <>
                        <button
                          onClick={() => handleEditVoucher(jv)}
                          className="px-2.5 py-1 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          title="Edit JV & re-post"
                        >
                          <Pencil className="w-3 h-3" /> Edit
                        </button>
                        <button
                          onClick={() => handleReverse(jv)}
                          className="px-2.5 py-1 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          title="Reverse JV with audit trail"
                        >
                          <RotateCcw className="w-3 h-3" /> Reverse
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {jv.narration && <p className="text-xs text-[color:var(--crm-text-secondary)] italic">&ldquo;{jv.narration}&rdquo;</p>}

                <div className="bg-[color:var(--crm-bg-app)] rounded-xl border border-[color:var(--crm-border-default)] overflow-hidden">
                  <table className="w-full text-left text-xs text-[color:var(--crm-text-secondary)]">
                    <thead className="bg-[color:var(--crm-bg-app)] uppercase font-mono text-[9px] tracking-wider border-b border-[color:var(--crm-border-default)]">
                      <tr>
                        <th className="py-2.5 px-4">Ledger Account</th>
                        <th className="py-2.5 px-4 text-right">Debit (Dr) ₹</th>
                        <th className="py-2.5 px-4 text-right">Credit (Cr) ₹</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[color:var(--crm-border-default)] font-mono">
                      {details.map((l: any, i: number) => (
                        <tr key={`${jv.id}-${i}`} className="hover:bg-white/60">
                          <td className="py-2 px-4 text-[color:var(--crm-text-primary)] font-sans font-medium">
                            {l.ledger_name}
                            {l.group_name && <span className="ml-2 text-[10px] font-normal text-slate-500">({l.group_name})</span>}
                          </td>
                          <td className="py-2 px-4 text-right text-emerald-700 font-bold">
                            {Number(l.debit) > 0 ? `₹${inr(l.debit, false)}` : '-'}
                          </td>
                          <td className="py-2 px-4 text-right text-amber-700 font-bold">
                            {Number(l.credit) > 0 ? `₹${inr(l.credit, false)}` : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Legacy Journal Entries (historical records created before unification) */}
      {filteredLegacy.length > 0 && (
        <div className="space-y-3 pt-4 border-t border-[color:var(--crm-border-default)]">
          <div className="text-xs font-bold text-slate-600 uppercase tracking-wide">
            Legacy Journal Entries ({filteredLegacy.length}) — read-only history
          </div>
          {filteredLegacy.map((jv) => (
            <div key={jv.id} className="bg-white/90 p-4 rounded-2xl border border-dashed border-slate-300 space-y-2">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-mono font-bold text-slate-700">{jv.journalNumber}</span>
                  <span className="text-xs text-[color:var(--crm-text-secondary)]">{jv.journalDate}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold border border-slate-200">Legacy</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-slate-700">₹{Number(jv.totalDebit || 0).toLocaleString('en-IN')}</span>
                  <button
                    onClick={() => handleDeleteLegacy(jv.id, jv.journalNumber)}
                    className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                    title="Delete legacy record"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              {jv.narration && <p className="text-xs text-[color:var(--crm-text-secondary)] italic">&ldquo;{jv.narration}&rdquo;</p>}
              <div className="bg-[color:var(--crm-bg-app)] rounded-xl border border-[color:var(--crm-border-default)] overflow-hidden">
                <table className="w-full text-left text-xs text-[color:var(--crm-text-secondary)]">
                  <tbody className="divide-y divide-[color:var(--crm-border-default)] font-mono">
                    {jv.lines?.map((l: any, i: number) => {
                      const code = String(l.accountCode || '').trim();
                      return (
                        <tr key={l.id || i}>
                          <td className="py-1.5 px-4 text-[color:var(--crm-text-primary)] font-sans font-medium">
                            {code && <span className="font-mono text-indigo-600 font-bold mr-1.5">[{code}]</span>}
                            {l.accountName}
                          </td>
                          <td className="py-1.5 px-4 text-right text-emerald-700 font-bold w-32">
                            {Number(l.debitAmount) > 0 ? `₹${Number(l.debitAmount).toLocaleString('en-IN')}` : '-'}
                          </td>
                          <td className="py-1.5 px-4 text-right text-amber-700 font-bold w-32">
                            {Number(l.creditAmount) > 0 ? `₹${Number(l.creditAmount).toLocaleString('en-IN')}` : '-'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE / EDIT JOURNAL VOUCHER MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl w-full max-w-2xl p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[color:var(--crm-border-default)] pb-3">
              <h3 className="text-base font-bold text-[color:var(--crm-text-primary)] flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                {editing ? `Edit Journal Voucher — ${editing.voucher_no}` : 'Create New Journal Voucher (JV)'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-[color:var(--crm-text-secondary)] hover:text-[color:var(--crm-text-primary)] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form noValidate onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Voucher Date *</label>
                  <DateInput
                    value={voucherDate}
                    onChange={(e) => setVoucherDate(e.target.value)}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Reference</label>
                  <input
                    type="text"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="Bill / memo reference"
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Narration / Description</label>
                <input
                  type="text"
                  placeholder="e.g. Provision for factory electricity bill / monthly machine maintenance"
                  value={narration}
                  onChange={(e) => setNarration(e.target.value)}
                  className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2 text-[color:var(--crm-text-primary)]"
                />
              </div>

              <div className="space-y-2 pt-2 border-t border-[color:var(--crm-border-default)]">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[color:var(--crm-text-primary)]">JV Double-Entry Line Items ({ledgers.length} real ledgers loaded)</span>
                  <button
                    type="button"
                    onClick={handleAddLine}
                    className="text-emerald-700 font-bold hover:underline text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Account Line
                  </button>
                </div>

                {lines.map((l, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 p-2.5 bg-[color:var(--crm-bg-app)] rounded-xl border border-[color:var(--crm-border-default)] items-center">
                    <div className="col-span-6">
                      <label className="block text-[color:var(--crm-text-secondary)] text-[9px] mb-0.5">Real Ledger Account</label>
                      <select
                        value={l.ledgerId}
                        onChange={(e) => {
                          const val = e.target.value;
                          setLines((prev) => prev.map((line, i) => (i === idx ? { ...line, ledgerId: val } : line)));
                        }}
                        className="w-full bg-white border border-[color:var(--crm-border-default)] rounded-lg px-2 py-1.5 text-[color:var(--crm-text-primary)] text-xs"
                      >
                        <option value="">Select ledger account…</option>
                        {ledgers.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name} ({a.group_name})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-span-3">
                      <label className="block text-[color:var(--crm-text-secondary)] text-[9px] mb-0.5">Debit (Dr) ₹</label>
                      <NumInput
                        type="number"
                        placeholder="0"
                        value={l.debitAmount}
                        onChange={(e) => {
                          const val = e.target.value === '' ? '' : Number(e.target.value);
                          const numVal = Number(val) || 0;
                          setLines((prev) =>
                            prev.map((line, i) =>
                              i === idx
                                ? { ...line, debitAmount: val, creditAmount: numVal > 0 ? '' : line.creditAmount }
                                : line
                            )
                          );
                        }}
                        className="w-full bg-white border border-[color:var(--crm-border-default)] rounded-lg px-2 py-1.5 text-[color:var(--crm-text-primary)] text-xs font-mono font-bold text-right"
                      />
                    </div>

                    <div className="col-span-2">
                      <label className="block text-[color:var(--crm-text-secondary)] text-[9px] mb-0.5">Credit (Cr) ₹</label>
                      <NumInput
                        type="number"
                        placeholder="0"
                        value={l.creditAmount}
                        onChange={(e) => {
                          const val = e.target.value === '' ? '' : Number(e.target.value);
                          const numVal = Number(val) || 0;
                          setLines((prev) =>
                            prev.map((line, i) =>
                              i === idx
                                ? { ...line, creditAmount: val, debitAmount: numVal > 0 ? '' : line.debitAmount }
                                : line
                            )
                          );
                        }}
                        className="w-full bg-white border border-[color:var(--crm-border-default)] rounded-lg px-2 py-1.5 text-[color:var(--crm-text-primary)] text-xs font-mono font-bold text-right"
                      />
                    </div>

                    <div className="col-span-1 text-center pt-3">
                      {lines.length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveLine(idx)}
                          className="text-rose-500 hover:text-rose-700 cursor-pointer"
                          title="Remove Line"
                        >
                          <MinusCircle className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Total Balance Status */}
              <div
                className={`p-3 rounded-xl border flex items-center justify-between font-mono text-xs ${
                  isBalanced
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-600'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Scale className="w-4 h-4" />
                  <span className="font-sans font-bold">
                    {!allHaveLedger
                      ? 'Select a ledger account for every entered line'
                      : isBalanced
                      ? 'Journal Voucher Balanced (Dr == Cr)'
                      : 'Unbalanced (Dr != Cr)'}
                  </span>
                </div>
                <div className="font-bold">
                  Dr: ₹{inr(totalDebit, false)} | Cr: ₹{inr(totalCredit, false)}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[color:var(--crm-border-default)]">
                <button
                  type="button"
                  data-tally-close
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[color:var(--crm-bg-app)] hover:bg-slate-200 text-[color:var(--crm-text-secondary)] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  data-tally-save
                  disabled={!isBalanced || busy}
                  className="px-4 py-2 rounded-xl font-bold text-white bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-md cursor-pointer"
                >
                  {busy ? 'Posting…' : editing ? `Save & Update ${editing.voucher_no} (Ctrl+A)` : 'Post Journal Voucher (Ctrl+A)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* REVERSE JOURNAL VOUCHER MODAL */}
      {reversingJv && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <form onSubmit={confirmReverse} className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl text-xs">
            <div className="flex items-center justify-between border-b border-[color:var(--crm-border-default)] pb-3">
              <h3 className="text-sm font-bold text-amber-800 flex items-center gap-2">
                <RotateCcw className="w-4 h-4" />
                Reverse {reversingJv.voucher_no}
              </h3>
              <button type="button" onClick={() => setReversingJv(null)} className="text-[color:var(--crm-text-secondary)] hover:text-[color:var(--crm-text-primary)] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[color:var(--crm-text-secondary)] leading-relaxed">
              This posts an offsetting reversal Journal Voucher for <b>₹{inr(reversingJv.total_amount, false)}</b> ({reversingJv.voucher_date}) and marks <b>{reversingJv.voucher_no}</b> as <b>Reversed</b> in the register and Day Book for full audit trail.
            </p>
            <div>
              <label className="block font-semibold text-[color:var(--crm-text-primary)] mb-1">Reversal Reason (optional)</label>
              <textarea
                rows={3}
                autoFocus
                value={reverseReason}
                onChange={(e) => setReverseReason(e.target.value)}
                placeholder="e.g. Wrong amount entered / Duplicate posting / Reclassification"
                className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-amber-500"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[color:var(--crm-border-default)]">
              <button
                type="button"
                disabled={reverseBusy}
                onClick={() => setReversingJv(null)}
                className="px-4 py-2 rounded-xl bg-[color:var(--crm-bg-app)] hover:bg-slate-200 text-[color:var(--crm-text-secondary)] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={reverseBusy}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {reverseBusy ? 'Reversing…' : 'Confirm Reverse'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
