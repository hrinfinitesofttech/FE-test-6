'use client';

import { DateInput } from '@/components/ui/DateInput';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, FilePlus2, Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { toast } from '../../../context/ToastContext';
import { accountsApi, downloadCSV, inr, errMsg } from '../../../lib/accountsApi';
import { PageHeader, Loading, ErrorBox, useAsync, card, th, td, num, btnPrimary, btnGhost, inputCls, Field } from '../../../components/accounting/AccUI';
import { NumInput } from '@/components/ui/NumInput';
import { useTallyAction } from '@/lib/tallyShortcuts';

type Line = { ledger_id: string; debit: string; credit: string; narration: string };
const TYPES = ['Payment', 'Receipt', 'Journal', 'Contra'] as const;
const today = () => new Date().toISOString().slice(0, 10);
const blank = (): Line => ({ ledger_id: '', debit: '', credit: '', narration: '' });

export default function VoucherEntryPage() {
  const { data, loading, error, reload } = useAsync<{ ledgers: any[]; vouchers: any[] }>(
    async () => { const [ledgers, vouchers] = await Promise.all([accountsApi.ledgers(), accountsApi.vouchers()]); return { ledgers, vouchers }; }, []);
  const [type, setType] = useState<(typeof TYPES)[number]>('Payment');
  const [date, setDate] = useState(today());
  const [reference, setReference] = useState('');
  const [narration, setNarration] = useState('');
  const [account, setAccount] = useState('');           // Payment/Receipt: cash/bank ledger
  const [lines, setLines] = useState<Line[]>([blank(), blank()]);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<{ id: number; voucher_no: string } | null>(null);
  const [reversingV, setReversingV] = useState<any | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const [reverseBusy, setReverseBusy] = useState(false);
  const [notice, setNotice] = useState<{ voucherNo: string; type: string; amount: number; message: string } | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detailedView, setDetailedView] = useState(false);
  const dateRef = useRef<HTMLInputElement>(null);

  // Pick up ?type=Contra|Payment|Receipt|Journal when navigated by Tally keys (F4–F7)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const t = new URLSearchParams(window.location.search).get('type');
    if (t) {
      const match = TYPES.find((x) => x.toLowerCase() === t.toLowerCase());
      if (match) setType(match);
    }
  }, []);

  const ledgers = useMemo(() => data?.ledgers || [], [data]);
  const ledgerById = useMemo(() => new Map(ledgers.map((l) => [String(l.id), l])), [ledgers]);
  const simple = type === 'Payment' || type === 'Receipt';
  const cashBank = useMemo(() => ledgers.filter((l) => ['Cash-in-hand', 'Bank Accounts'].includes(l.group_name)), [ledgers]);
  const cashBankIds = useMemo(() => new Set(cashBank.map((l) => String(l.id))), [cashBank]);
  const active = ledgers.filter((l) => l.status === 'Active');

  const totalDr = lines.reduce((a, l) => a + (Number(l.debit) || 0), 0);
  const totalCr = lines.reduce((a, l) => a + (Number(l.credit) || 0), 0);
  const simpleTotal = lines.reduce((a, l) => a + (Number(l.debit) || 0), 0);

  // Double-entry preview for Payment & Receipt so the user sees both Dr and Cr sides BEFORE posting
  const previewEntries = useMemo(() => {
    if (!simple) return [];
    const used = lines.filter((l) => l.ledger_id && Number(l.debit) > 0);
    if (!used.length && !account) return [];
    const tot = used.reduce((a, l) => a + (Number(l.debit) || 0), 0);
    const partyName = ledgerById.get(String(account))?.name || '(select Cash/Bank account)';
    if (type === 'Payment') {
      return [
        ...used.map((l) => ({ name: ledgerById.get(String(l.ledger_id))?.name || 'Ledger', dr: Number(l.debit) || 0, cr: 0 })),
        { name: partyName, dr: 0, cr: tot },
      ];
    }
    return [
      { name: partyName, dr: tot, cr: 0 },
      ...used.map((l) => ({ name: ledgerById.get(String(l.ledger_id))?.name || 'Ledger', dr: 0, cr: Number(l.debit) || 0 })),
    ];
  }, [simple, type, lines, account, ledgerById]);

  const reset = () => {
    setLines([blank(), blank()]);
    setNarration('');
    setReference('');
    setAccount(''); // Always clear Paid-from / Received-in so next voucher never silently reuses Cash/Bank
    setEditing(null);
  };
  const setLine = (i: number, k: keyof Line, v: string) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  const onType = (t: (typeof TYPES)[number]) => { setType(t); reset(); };

  const startEdit = (v: any) => {
    const vType = (TYPES.includes(v.voucher_type) ? v.voucher_type : 'Journal') as (typeof TYPES)[number];
    const vLines: any[] = v.lines || [];
    setType(vType);
    setDate(v.voucher_date || today());
    setReference(v.reference || '');
    setNarration(v.narration || '');
    setEditing({ id: v.id, voucher_no: v.voucher_no });
    if (vType === 'Payment' || vType === 'Receipt') {
      const bankIdx = vLines.findIndex((ln) =>
        cashBankIds.has(String(ln.ledger_id)) &&
        (vType === 'Payment' ? Number(ln.credit) > 0 : Number(ln.debit) > 0)
      );
      if (bankIdx >= 0) {
        setAccount(String(vLines[bankIdx].ledger_id));
        const rest = vLines.filter((_, idx) => idx !== bankIdx).map((ln) => ({
          ledger_id: String(ln.ledger_id || ''),
          debit: String(vType === 'Payment' ? (ln.debit || '') : (ln.credit || '')),
          credit: '',
          narration: ln.narration || '',
        }));
        setLines(rest.length >= 2 ? rest : [...rest, blank()]);
      } else {
        setAccount('');
        setLines(vLines.map((ln) => ({ ledger_id: String(ln.ledger_id || ''), debit: String(ln.debit || ln.credit || ''), credit: '', narration: ln.narration || '' })));
      }
    } else {
      setAccount('');
      setLines(vLines.length >= 2
        ? vLines.map((ln) => ({ ledger_id: String(ln.ledger_id || ''), debit: String(Number(ln.debit) > 0 ? ln.debit : ''), credit: String(Number(ln.credit) > 0 ? ln.credit : ''), narration: ln.narration || '' }))
        : [blank(), blank()]);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submit = async () => {
    let payload: Line[];
    let amt = 0;
    if (simple) {
      if (!account) return toast.error(`Select the ${type === 'Payment' ? 'paid-from' : 'received-in'} cash/bank account`);
      const used = lines.filter((l) => l.ledger_id && Number(l.debit) > 0);
      if (!used.length) return toast.error('Add at least one account line with an amount');
      const total = used.reduce((a, l) => a + Number(l.debit), 0);
      amt = total;
      payload = type === 'Payment'
        ? [...used.map((l) => ({ ledger_id: l.ledger_id, debit: l.debit, credit: '0', narration: l.narration })), { ledger_id: account, debit: '0', credit: String(total), narration: '' }]
        : [{ ledger_id: account, debit: String(total), credit: '0', narration: '' }, ...used.map((l) => ({ ledger_id: l.ledger_id, debit: '0', credit: l.debit, narration: l.narration }))];
    } else {
      payload = lines.filter((l) => l.ledger_id && (Number(l.debit) > 0 || Number(l.credit) > 0)).map((l) => ({ ...l, debit: l.debit || '0', credit: l.credit || '0' }));
      if (payload.length < 2) return toast.error('At least two ledger lines are required');
      if (Math.abs(totalDr - totalCr) > 0.004) return toast.error(`Not balanced: Dr ${inr(totalDr, false)} ≠ Cr ${inr(totalCr, false)}`);
      amt = totalDr;
    }
    setBusy(true);
    try {
      const body = { voucher_type: type, voucher_date: date, reference, narration, lines: payload.map((l) => ({ ...l, ledger_id: Number(l.ledger_id) })) };
      const saved: any = editing
        ? await accountsApi.updateVoucher(editing.id, body)
        : await accountsApi.createVoucher(body);
      if (editing && saved?.total_amount !== undefined && Math.abs(Number(saved.total_amount) - amt) > 0.01) {
        toast.error(`Update did not save expected amount ₹${inr(amt, false)} (server returned ₹${inr(saved.total_amount, false)}).`);
        return;
      }
      const vNo = saved?.voucher_no || editing?.voucher_no || '';
      const msg = editing ? `${type} voucher ${vNo} updated to ₹${inr(saved?.total_amount ?? amt, false)} & re-posted to ledger.` : `${type} voucher ${vNo} posted to Day Book & ledger.`;
      toast.success(msg);
      setNotice({ voucherNo: vNo, type, amount: Number(saved?.total_amount ?? amt), message: msg });
      reset();
      reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  const reverse = (v: any) => {
    setReversingV(v);
    setReverseReason('');
  };

  const confirmReverse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reversingV || reverseBusy) return;
    setReverseBusy(true);
    try {
      const target = reversingV;
      const res: any = await accountsApi.reverseVoucher(target.id, { reason: reverseReason.trim() });
      const revNo = res?.reversal?.voucher_no || '';
      const msg = `Reversed ${target.voucher_no} via ${revNo || 'reversal entry'}. Both entries remain in Day Book for audit trail.`;
      toast.success(msg);
      setNotice({ voucherNo: revNo || target.voucher_no, type: 'Reversal', amount: Number(target.total_amount || 0), message: msg });
      if (editing?.id === target.id) reset();
      setReversingV(null);
      setReverseReason('');
      reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setReverseBusy(false); }
  };

  const duplicateVoucher = (v: any) => {
    const vType = (TYPES.includes(v.voucher_type) ? v.voucher_type : 'Journal') as (typeof TYPES)[number];
    const vLines: any[] = v.lines || [];
    setEditing(null);
    setType(vType);
    setDate(today());
    setReference(v.reference ? `${v.reference}-COPY` : '');
    setNarration(v.narration || '');
    if (vType === 'Payment' || vType === 'Receipt') {
      const bankIdx = vLines.findIndex((ln) =>
        cashBankIds.has(String(ln.ledger_id)) &&
        (vType === 'Payment' ? Number(ln.credit) > 0 : Number(ln.debit) > 0)
      );
      if (bankIdx >= 0) {
        setAccount(String(vLines[bankIdx].ledger_id));
        const rest = vLines.filter((_, idx) => idx !== bankIdx).map((ln) => ({
          ledger_id: String(ln.ledger_id || ''),
          debit: String(vType === 'Payment' ? (ln.debit || '') : (ln.credit || '')),
          credit: '',
          narration: ln.narration || '',
        }));
        setLines(rest.length >= 2 ? rest : [...rest, blank()]);
      } else {
        setAccount('');
        setLines(vLines.length >= 2 ? vLines.map((ln) => ({ ledger_id: String(ln.ledger_id || ''), debit: String(ln.debit || ln.credit || ''), credit: '', narration: ln.narration || '' })) : [blank(), blank()]);
      }
    } else {
      setAccount('');
      setLines(vLines.length >= 2
        ? vLines.map((ln) => ({ ledger_id: String(ln.ledger_id || ''), debit: String(Number(ln.debit) > 0 ? ln.debit : ''), credit: String(Number(ln.credit) > 0 ? ln.credit : ''), narration: ln.narration || '' }))
        : [blank(), blank()]);
    }
    toast.info(`Duplicated ${v.voucher_no} — review & press Ctrl+A to post.`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const getTargetVoucher = () => {
    const list: any[] = data?.vouchers || [];
    const editable = list.filter((v) => !String(v.voucher_no).startsWith('DEP-') && String(v.status || '').toLowerCase() !== 'reversed' && !String(v.narration || '').startsWith('Reversal of '));
    if (selectedId) {
      const hit = editable.find((v) => v.id === selectedId);
      if (hit) return hit;
    }
    return editable[0] || null;
  };

  const exportVouchersCsv = () => {
    const list: any[] = data?.vouchers || [];
    downloadCSV('vouchers.csv', [['Voucher', 'Type', 'Date', 'Status', 'Narration', 'Amount'], ...list.map((v) => [v.voucher_no, v.voucher_type, v.voucher_date, v.status || 'Posted', v.narration || '', v.total_amount || 0])]);
  };

  useTallyAction((d: { action: string; payload?: any }) => {
    switch (d.action) {
      case 'switch-type': {
        const next = TYPES.find((x) => x.toLowerCase() === String(d.payload || '').toLowerCase());
        if (next) {
          if (editing) {
            toast.warning('Finish or cancel edit (Alt+X) before switching voucher type.');
          } else {
            onType(next);
            toast.info(`Switched to ${next} voucher`);
          }
          return true;
        }
        return false;
      }
      case 'change-date':
        if (d.payload) { setDate(String(d.payload)); return true; }
        dateRef.current?.focus();
        return true;
      case 'save':
        submit();
        return true;
      case 'add':
        reset();
        toast.info('Ready for new voucher (Alt+A).');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return true;
      case 'insert':
        setLines((ls) => [...ls, blank()]);
        toast.info('Added voucher line (Alt+I).');
        return true;
      case 'change-mode': {
        if (editing) { toast.warning('Cancel edit before changing voucher mode.'); return true; }
        const idx = TYPES.indexOf(type);
        const next = TYPES[(idx + 1) % TYPES.length];
        onType(next);
        toast.info(`Mode: ${next} voucher (Ctrl+H)`);
        return true;
      }
      case 'alter': {
        const target = getTargetVoucher();
        if (target) startEdit(target);
        else toast.info('No editable voucher found.');
        return true;
      }
      case 'duplicate': {
        const target = getTargetVoucher();
        if (target) duplicateVoucher(target);
        else toast.info('No voucher found to duplicate.');
        return true;
      }
      case 'delete': {
        const target = getTargetVoucher();
        if (target) reverse(target);
        else toast.info('No reversible voucher found.');
        return true;
      }
      case 'cancel':
        if (editing) { reset(); toast.info('Edit cancelled.'); return true; }
        {
          const target = getTargetVoucher();
          if (target) reverse(target);
          else toast.info('Nothing to cancel.');
        }
        return true;
      case 'toggle-detail':
        setDetailedView((v) => {
          toast.info(!v ? 'Detailed view ON (Alt+F1)' : 'Condensed view ON (Alt+F1)');
          return !v;
        });
        return true;
      case 'detail-on':
        setDetailedView(true);
        toast.info('Detailed view ON (Alt+F5)');
        return true;
      case 'export':
        exportVouchersCsv();
        return true;
      case 'print':
        window.print();
        return true;
      default:
        return false;
    }
  });

  const LedgerSelect = ({ value, onChange, list }: { value: string; onChange: (v: string) => void; list: any[] }) => (
    <select className={inputCls} value={value} onChange={(e) => onChange(e.target.value)} aria-label="Ledger">
      <option value="">Select ledger…</option>
      {list.map((l) => <option key={l.id} value={l.id}>{l.name}  ({l.group_name})</option>)}
    </select>
  );

  return (
    <div className="p-6 space-y-4 bg-[color:var(--crm-bg-app)] text-[color:var(--crm-text-primary)]">
      <PageHeader icon={<FilePlus2 className="w-6 h-6" />} title="Voucher Entry" subtitle="Payment, Receipt, Journal and Contra vouchers — every entry posts double-entry to the ledger instantly" />

      {notice && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 shadow-xs">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice.message} ({notice.voucherNo ? `${notice.voucherNo} · ` : ''}₹{inr(notice.amount, false)})</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/accounting/day-book" className="font-bold text-emerald-800 underline">View in Day Book →</Link>
            {notice.type === 'Journal' && (
              <Link href="/accounting/journal-entries" className="font-bold text-emerald-800 underline">View in Journal Entries →</Link>
            )}
            <button onClick={() => setNotice(null)} className="text-emerald-700 hover:text-emerald-900 cursor-pointer" aria-label="Dismiss"><X className="w-4 h-4" /></button>
          </div>
        </div>
      )}

      {loading ? <Loading /> : error ? <ErrorBox msg={error} retry={reload} /> : (
        <>
          <div className={`${card} p-5 space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {TYPES.map((t) => <button key={t} disabled={Boolean(editing)} onClick={() => onType(t)} className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer border disabled:opacity-50 ${type === t ? 'bg-blue-600 text-white border-blue-600' : 'bg-white border-[color:var(--crm-border-default)]'}`}>{t}</button>)}
              </div>
              {editing && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-bold">Editing {editing.voucher_no}</span>
                  <button className={btnGhost} onClick={reset}><X className="w-3.5 h-3.5" /> Cancel edit</button>
                </div>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <Field label="Date (F2)"><DateInput ref={dateRef as any} data-tally-date className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
              <Field label="Reference / Cheque / UTR"><input className={inputCls} value={reference} onChange={(e) => setReference(e.target.value)} /></Field>
              {simple && <Field label={type === 'Payment' ? 'Paid from (Cash / Bank) *' : 'Received in (Cash / Bank) *'}><LedgerSelect value={account} onChange={setAccount} list={cashBank} /></Field>}
            </div>
            <table className="w-full">
              <thead className="bg-[color:var(--crm-surface-subtle)]"><tr>
                <th className={th}>{simple ? `Particulars (${type === 'Payment' ? 'Dr account' : 'Cr account'})` : 'Ledger'}</th>
                {simple ? <th className={`${th} text-right w-40`}>{type === 'Payment' ? 'Debit (Dr) ₹' : 'Credit (Cr) ₹'}</th> : <><th className={`${th} text-right w-36`}>Debit (₹)</th><th className={`${th} text-right w-36`}>Credit (₹)</th></>}
                <th className={th}>Line narration</th><th className="w-8" />
              </tr></thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={i} className="border-t border-[color:var(--crm-border-default)]/50">
                    <td className="p-1"><LedgerSelect value={l.ledger_id} onChange={(v) => setLine(i, 'ledger_id', v)} list={active} /></td>
                    <td className="p-1"><NumInput type="number" min={0} step="0.01" className={`${inputCls} text-right font-mono`} value={l.debit} onChange={(e) => setLine(i, 'debit', e.target.value)} aria-label="Debit" /></td>
                    {!simple && <td className="p-1"><NumInput type="number" min={0} step="0.01" className={`${inputCls} text-right font-mono`} value={l.credit} onChange={(e) => setLine(i, 'credit', e.target.value)} aria-label="Credit" /></td>}
                    <td className="p-1"><input className={inputCls} value={l.narration} onChange={(e) => setLine(i, 'narration', e.target.value)} /></td>
                    <td className="p-1">{lines.length > 2 && <button onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} className="text-red-600 cursor-pointer" aria-label="Remove line"><Trash2 className="w-4 h-4" /></button>}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr className="border-t-2 border-[color:var(--crm-text-primary)] font-bold">
                <td className={td}><button className={btnGhost} onClick={() => setLines((ls) => [...ls, blank()])}><Plus className="w-3.5 h-3.5" /> Add line</button></td>
                {simple ? <td className={`${td} ${num}`}>{inr(simpleTotal, false)}</td> : <><td className={`${td} ${num}`}>{inr(totalDr, false)}</td><td className={`${td} ${num} ${Math.abs(totalDr - totalCr) > 0.004 ? 'text-red-600' : 'text-emerald-700'}`}>{inr(totalCr, false)}</td></>}
                <td colSpan={2} className={`${td} text-xs font-normal`}>{!simple && (Math.abs(totalDr - totalCr) > 0.004 ? `Difference ₹${inr(Math.abs(totalDr - totalCr), false)}` : totalDr > 0 ? 'Balanced ✓' : '')}</td>
              </tr></tfoot>
            </table>

            {simple && previewEntries.length > 0 && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3 text-xs space-y-1.5">
                <div className="font-bold text-blue-900">Double-entry preview before posting</div>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-[10px] uppercase text-blue-800 border-b border-blue-200">
                      <th className="py-1 text-left">Ledger account</th>
                      <th className="py-1 text-right w-32">Debit (Dr) ₹</th>
                      <th className="py-1 text-right w-32">Credit (Cr) ₹</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewEntries.map((pe, idx) => (
                      <tr key={idx} className="border-b border-blue-100 last:border-b-0">
                        <td className="py-1 font-medium text-slate-800">{pe.name}</td>
                        <td className="py-1 text-right font-mono font-bold text-emerald-700">{pe.dr > 0 ? inr(pe.dr, false) : '—'}</td>
                        <td className="py-1 text-right font-mono font-bold text-amber-700">{pe.cr > 0 ? inr(pe.cr, false) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <Field label="Narration"><textarea className={inputCls} rows={2} value={narration} onChange={(e) => setNarration(e.target.value)} /></Field>
            <button data-tally-save className={btnPrimary} onClick={submit} disabled={busy}>{busy ? 'Posting…' : editing ? `Save & update ${editing.voucher_no} (Ctrl+A)` : `Post ${type} voucher (Ctrl+A)`}</button>
          </div>

          <div className={card}>
            <div className="px-4 py-3 border-b border-[color:var(--crm-border-default)] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold">Recent vouchers <span className="font-normal text-[color:var(--crm-text-secondary)]">· Click row to select (Ctrl+Enter Edit, Alt+2 Duplicate, Alt+D Reverse)</span></span>
              <button className={btnGhost} onClick={() => setDetailedView((v) => !v)}>{detailedView ? 'Condensed (Alt+F1)' : 'Detailed (Alt+F1)'}</button>
            </div>
            <table className="w-full">
              <thead className="bg-[color:var(--crm-surface-subtle)]"><tr><th className={th}>Voucher</th><th className={th}>Type</th><th className={th}>Date</th><th className={th}>Status</th><th className={th}>Narration</th><th className={`${th} text-right`}>Amount</th><th className={`${th} text-right`}>Actions</th></tr></thead>
              <tbody>
                {(data?.vouchers || []).slice(0, 30).map((v) => {
                  const isSys = String(v.voucher_no).startsWith('DEP-');
                  const isReversed = String(v.status || '').toLowerCase() === 'reversed';
                  const isReversal = String(v.narration || '').startsWith('Reversal of ');
                  const isSelected = selectedId === v.id;
                  return (
                    <React.Fragment key={v.id}>
                    <tr onClick={() => setSelectedId(v.id)} className={`border-t border-[color:var(--crm-border-default)]/50 cursor-pointer ${isSelected ? 'bg-amber-50/70' : 'hover:bg-slate-50/60'}`}>
                      <td className={`${td} font-mono`}>{v.voucher_no}</td>
                      <td className={td}>{v.voucher_type}</td>
                      <td className={td}>{v.voucher_date}</td>
                      <td className={td}>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${isReversed ? 'bg-rose-50 text-rose-700 border-rose-200' : isReversal ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
                          {isReversed ? 'Reversed' : isReversal ? 'Reversal' : (v.status || 'Posted')}
                        </span>
                      </td>
                      <td className={td}>{v.narration}</td>
                      <td className={`${td} ${num}`}>{inr(v.total_amount)}</td>
                      <td className={`${td} text-right`}>
                        {!isSys && !isReversed && !isReversal ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button onClick={() => startEdit(v)} className="px-2 py-1 rounded border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer" title="Edit voucher & re-post">
                              <Pencil className="w-3 h-3" /> Edit
                            </button>
                            <button onClick={() => reverse(v)} className="px-2 py-1 rounded border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer" title="Reverse voucher with audit trail">
                              <RotateCcw className="w-3 h-3" /> Reverse
                            </button>
                          </div>
                        ) : <span className="text-[10px] text-slate-400">Audit locked</span>}
                      </td>
                    </tr>
                    {detailedView && Array.isArray(v.lines) && v.lines.length > 0 && (
                      <tr className="bg-slate-50/70">
                        <td colSpan={7} className="px-6 py-2 text-[11px]">
                          <div className="space-y-0.5">
                            {v.lines.map((ln: any, li: number) => (
                              <div key={li} className="flex items-center justify-between gap-4 border-b border-slate-200/50 last:border-b-0 py-0.5">
                                <span className="font-medium text-slate-700">{ln.ledger_name || ledgerById.get(String(ln.ledger_id))?.name || `Ledger #${ln.ledger_id}`}</span>
                                <span className="text-slate-500 flex-1 truncate">{ln.narration}</span>
                                <span className="font-mono w-24 text-right text-emerald-700">{Number(ln.debit) > 0 ? `Dr ₹${inr(ln.debit, false)}` : ''}</span>
                                <span className="font-mono w-24 text-right text-amber-700">{Number(ln.credit) > 0 ? `Cr ₹${inr(ln.credit, false)}` : ''}</span>
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                    </React.Fragment>
                  );
                })}
                {!data?.vouchers?.length && <tr><td colSpan={7} className={`${td} text-center text-[color:var(--crm-text-secondary)]`}>No manual vouchers yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
      {reversingV && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <form onSubmit={confirmReverse} className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl text-xs">
            <div className="flex items-center justify-between border-b border-[color:var(--crm-border-default)] pb-3">
              <h3 className="text-sm font-bold text-amber-800 flex items-center gap-2">
                <RotateCcw className="w-4 h-4" /> Reverse {reversingV.voucher_no}
              </h3>
              <button type="button" onClick={() => setReversingV(null)} className="text-[color:var(--crm-text-secondary)] cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-[color:var(--crm-text-secondary)] leading-relaxed">
              This posts an offsetting reversal entry for <b>₹{inr(reversingV.total_amount, false)}</b> ({reversingV.voucher_date}) and marks <b>{reversingV.voucher_no}</b> as <b>Reversed</b> in the register and Day Book for full audit trail.
            </p>
            <div>
              <label className="block font-semibold mb-1">Reversal Reason (optional)</label>
              <textarea
                rows={3}
                autoFocus
                value={reverseReason}
                onChange={(e) => setReverseReason(e.target.value)}
                placeholder="e.g. Wrong amount entered / Duplicate posting"
                className={inputCls}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[color:var(--crm-border-default)]">
              <button type="button" disabled={reverseBusy} onClick={() => setReversingV(null)} className={btnGhost}>Cancel</button>
              <button type="submit" disabled={reverseBusy} className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold disabled:opacity-50 cursor-pointer flex items-center gap-1.5">
                <RotateCcw className="w-3.5 h-3.5" /> {reverseBusy ? 'Reversing…' : 'Confirm Reverse'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
