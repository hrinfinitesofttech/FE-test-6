'use client';

import { DateInput } from '@/components/ui/DateInput';
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, ChevronLeft, ChevronRight, ShieldCheck, Undo2, Wallet, Trash2, Pencil } from 'lucide-react';
import { toast } from '../../../context/ToastContext';
import { useERP } from '../../../context/ERPContext';
import { request } from '../../../lib/apiClient';
import { payrollApi, asList, money, errorText, currentPeriod, shiftPeriod, periodLabel } from '../../../lib/payrollApi';
import { card, inputCls, btn, btnPrimary, thCls, Loading, ErrorBanner, Modal, Field, localISO } from '../attendance/_parts/shared';

const n = (v: any) => Number(v) || 0;

function PayrollTable({ list, actions }: { list: any[]; actions: (r: any) => React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table data-keep-labels="" className="w-full min-w-[820px] table-fixed text-xs">
        <colgroup>
          <col className="w-[23%]" />
          <col className="w-[12%]" />
          <col className="w-[23%]" />
          <col className="w-[10%]" />
          <col className="w-[10%]" />
          <col className="w-[22%]" />
        </colgroup>
        <thead className="bg-slate-50 border-b border-[color:var(--crm-border-default)]">
          <tr>
            <th className={thCls}>Employee</th>
            <th className={thCls}>Paid Days</th>
            <th className={thCls}>Maker / Approver</th>
            <th className={`${thCls} text-right`}>Gross</th>
            <th className={`${thCls} text-right`}>Net</th>
            <th className={`${thCls} text-right`}>Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[color:var(--crm-border-default)]">
          {list.map((r) => (
            <tr key={r.id} className={n(r.netSalary) < 0 ? 'bg-rose-50/40' : ''}>
              <td className="px-4 py-2.5 align-middle">
                <div className="font-bold text-slate-900 truncate" title={r.employeeName}>{r.employeeName}</div>
                <div className="text-[11px] text-slate-400 truncate" title={`${r.employeeId} · ${r.department}`}>{r.employeeId} · {r.department}</div>
              </td>
              <td className="px-3 py-2.5 align-middle font-mono whitespace-nowrap">
                {n(r.paidDays)}/{n(r.calendarDays)}
                {n(r.lossOfPayDays) > 0 && <span className="text-rose-600"> · LOP {n(r.lossOfPayDays)}</span>}
              </td>
              <td className="px-3 py-2.5 align-middle text-[11px] text-slate-600">
                <div className="truncate" title={r.makerName || 'HR Payroll'}>By: <span className="font-semibold">{r.makerName || 'HR Payroll'}</span></div>
                <div className="truncate" title={r.approverName || r.approvedBy || 'Dept / Admin Rule'}>Approver: <span className="font-semibold text-indigo-700">{r.approverName || r.approvedBy || 'Dept / Admin Rule'}</span></div>
                {r.paymentVoucherRef && <div className="text-emerald-700 font-mono text-[10px] truncate">JV: {r.paymentVoucherRef}</div>}
              </td>
              <td className="px-3 py-2.5 align-middle text-right font-mono tabular-nums whitespace-nowrap">{money(r.grossEarnings)}</td>
              <td className={`px-3 py-2.5 align-middle text-right font-mono tabular-nums font-bold whitespace-nowrap ${n(r.netSalary) < 0 ? 'text-rose-700' : 'text-emerald-700'}`}>{money(r.netSalary, false)}</td>
              <td className="px-3 py-2.5 align-middle text-right">
                <div className="flex items-center justify-end gap-1.5 flex-nowrap">{actions(r)}</div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function PayrollApprovalPage() {
  const { currentUser } = useERP();
  const [period, setPeriod] = useState(currentPeriod());
  const [rows, setRows] = useState<any[]>([]);
  const [availPeriods, setAvailPeriods] = useState<{ period: string; label: string; count: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [payRow, setPayRow] = useState<any>(null);
  const [deleteRow, setDeleteRow] = useState<any>(null);
  const [accounts, setAccounts] = useState<{ label: string; value: string; isCash: boolean }[]>([]);
  const [payMode, setPayMode] = useState('Bank Transfer');
  const [payBank, setPayBank] = useState('');
  const [payRef, setPayRef] = useState('');
  const [payDate, setPayDate] = useState(localISO());

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [listRes, apRes] = await Promise.allSettled([payrollApi.list(period), payrollApi.availablePeriods()]);
      if (listRes.status === 'fulfilled') setRows(asList(listRes.value).filter((r) => !r.periodYm || r.periodYm === period));
      else throw listRes.reason;
      if (apRes.status === 'fulfilled') setAvailPeriods(asList(apRes.value));
    } catch (e) { setError(errorText(e)); } finally { setLoading(false); }
  }, [period]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    Promise.allSettled([request<any>('/bank-accounts/?page_size=200', {}, true), request<any>('/ledgers/?page_size=500', {}, true)]).then(([baRes, ledRes]) => {
      const opts: { label: string; value: string; isCash: boolean }[] = [];
      const seen = new Set<string>();
      const add = (label: string, value: string, isCash: boolean) => {
        const k = value.trim().toLowerCase();
        if (!k || seen.has(k)) return;
        seen.add(k);
        opts.push({ label, value, isCash });
      };
      if (baRes.status === 'fulfilled') {
        asList(baRes.value).forEach((b: any) => {
          const isCash = String(b.accountType || b.account_type || '').toLowerCase().includes('cash');
          const name = b.accountName || b.account_name || b.bankName || b.bank_name || b.id;
          add(name, name, isCash);
        });
      }
      if (ledRes.status === 'fulfilled') {
        asList(ledRes.value).forEach((l: any) => {
          const g = String(l.groupName || l.group_name || l.group?.name || '').toLowerCase();
          if (g.includes('bank') || g.includes('cash')) add(l.name, l.name, g.includes('cash'));
        });
      }
      if (!opts.length) {
        add('Bank Account (Main)', 'Bank Account (Main)', false);
        add('Cash-in-hand', 'Cash-in-hand', true);
      }
      setAccounts(opts);
      setPayBank((opts.find((o) => !o.isCash) || opts[0]).value);
    });
  }, []);

  const act = async (key: string, fn: () => Promise<any>, ok: string) => {
    setBusy(key);
    try { await fn(); toast.success(ok); await load(); } catch (e) { toast.error(errorText(e)); } finally { setBusy(''); }
  };

  const confirmPay = async () => {
    if (!payRow) return;
    setBusy(`pay-${payRow.id}`);
    try {
      await payrollApi.markPaid(payRow.id, { paidDate: payDate, paymentMode: payMode, paymentRef: payRef, bankLedger: payBank });
      toast.success(`${payRow.employeeName} paid from ${payBank}`);
      setPayRow(null);
      setPayRef('');
      await load();
    } catch (e) { toast.error(errorText(e)); } finally { setBusy(''); }
  };

  const drafts = rows.filter((r) => r.status === 'Draft');
  const approved = rows.filter((r) => r.status === 'Approved');
  const paid = rows.filter((r) => r.status === 'Paid');
  const sum = (l: any[]) => l.reduce((a, r) => a + n(r.netSalary), 0);
  const blocked = drafts.filter((r) => n(r.netSalary) < 0).length;
  const me = (currentUser?.username || '').toLowerCase();

  const filteredAccts = accounts.filter((a) => (payMode === 'Cash' ? a.isCash : !a.isCash));
  const payOpts = filteredAccts.length ? filteredAccts : accounts;

  return (
    <div className="p-4 md:p-6 space-y-4 text-[color:var(--crm-text-primary)]">
      <div className={`${card} p-5 flex flex-wrap items-center justify-between gap-3`}>
        <div>
          <h1 className="text-xl font-extrabold flex items-center gap-2"><ShieldCheck className="w-6 h-6 text-emerald-700" /> Payroll Approval</h1>
          <p className="text-xs text-[color:var(--crm-text-secondary)] mt-0.5">
            Respects <Link href="/settings/approval-setup" className="underline font-bold">Approval Setup</Link> routing &amp; maker-checker. Approving locks payslips, deducts loans &amp; posts the salary journal.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className={btn} onClick={() => setPeriod(shiftPeriod(period, -1))} aria-label="Previous month"><ChevronLeft className="w-3.5 h-3.5" /></button>
          <input type="month" value={period} onChange={(e) => e.target.value && setPeriod(e.target.value)} className={inputCls} aria-label="Month" />
          <button type="button" className={btn} onClick={() => setPeriod(shiftPeriod(period, 1))} aria-label="Next month"><ChevronRight className="w-3.5 h-3.5" /></button>
        </div>
      </div>

      {loading ? <Loading /> : error ? <ErrorBanner msg={error} retry={load} /> : rows.length === 0 ? (
        <div className={`${card} p-12 text-center text-xs text-slate-500 space-y-3`}>
          <p className="font-bold text-slate-700 text-sm">No payroll for {periodLabel(period)}</p>
          <p>Run the calculation first in <Link href="/hr/monthly-payroll" className="underline font-bold text-indigo-700">Monthly Payroll</Link>.</p>
          {availPeriods.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <span className="text-[11px] text-slate-400">Available months:</span>
              {availPeriods.slice(0, 4).map((p) => (
                <button type="button" key={p.period} onClick={() => setPeriod(p.period)} className="px-3 py-1.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold text-[11px] hover:bg-indigo-100 cursor-pointer">
                  {p.label} ({p.count})
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[['Awaiting approval', drafts.length, sum(drafts), 'text-amber-700'], ['Approved — to pay', approved.length, sum(approved), 'text-blue-700'], ['Paid', paid.length, sum(paid), 'text-emerald-700']].map(([l, c, a, t]) => (
              <div key={String(l)} className={`${card} p-4`}>
                <div className="text-[10px] font-bold uppercase text-slate-500">{l}</div>
                <div className={`text-2xl font-black ${t}`}>{String(c)}</div>
                <div className="text-xs font-mono text-slate-500">₹ {money(a, false)}</div>
              </div>
            ))}
          </div>

          <div className={card}>
            <div className="p-4 border-b border-[color:var(--crm-border-default)] flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold">Awaiting approval ({drafts.length})</h2>
              <button type="button" className={btnPrimary} disabled={!drafts.length || !!busy || blocked > 0}
                onClick={() => act('all', () => payrollApi.approveMonth(period), 'Eligible drafts approved')}>
                <CheckCircle2 className="w-3.5 h-3.5" /> Approve all
              </button>
            </div>
            {blocked > 0 && (
              <div className="m-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
                <span>{blocked} payslip(s) have negative net pay. Click <b>Defer EMI</b> or <b>Remove</b> on those row(s) below to unblock approval.</span>
                <Link href="/hr/monthly-payroll" className="underline font-bold">Open Monthly Payroll</Link>
              </div>
            )}
            {drafts.length === 0 ? <p className="p-8 text-center text-xs text-slate-400">Nothing waiting for approval.</p> : (
              <PayrollTable
                list={drafts}
                actions={(r) => {
                  const isSelfMaker = r.makerName && me && r.makerName.toLowerCase() === me;
                  return (
                    <>
                      {n(r.netSalary) < 0 && n(r.loanAdvanceRecovery) > 0 && (
                        <button
                          type="button"
                          disabled={!!busy}
                          onClick={() => act(`def-${r.id}`, () => payrollApi.adjust(r.id, { deferLoan: true }), `Loan EMI deferred for ${r.employeeName}`)}
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-[11px] whitespace-nowrap cursor-pointer disabled:opacity-50"
                        >
                          <Pencil className="w-3 h-3 shrink-0" /> Defer EMI
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={!!busy || n(r.netSalary) < 0}
                        title={isSelfMaker ? 'Maker-checker: another approver may be required' : `Approve ${r.employeeName}`}
                        onClick={() => act(r.id, () => payrollApi.approve(r.id), `${r.employeeName} approved`)}
                        className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-[11px] whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Approve
                      </button>
                      <button
                        type="button"
                        disabled={!!busy}
                        aria-label={`Remove draft for ${r.employeeName}`}
                        title="Remove draft"
                        onClick={() => setDeleteRow(r)}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 shrink-0 cursor-pointer disabled:opacity-45"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  );
                }}
              />
            )}
          </div>

          <div className={card}>
            <div className="p-4 border-b border-[color:var(--crm-border-default)]"><h2 className="text-sm font-bold">Approved, not yet paid ({approved.length})</h2></div>
            {approved.length === 0 ? <p className="p-8 text-center text-xs text-slate-400">No approved payslips waiting for payment.</p> : (
              <PayrollTable
                list={approved}
                actions={(r) => (
                  <>
                    <button
                      type="button"
                      disabled={!!busy}
                      onClick={() => { setPayRow(r); setPayDate(localISO()); }}
                      className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      <Wallet className="w-3.5 h-3.5 shrink-0" /> Pay
                    </button>
                    <button
                      type="button"
                      disabled={!!busy}
                      onClick={() => act(`ro${r.id}`, () => payrollApi.reopen(r.id), 'Reopened as Draft')}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-[11px] whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      <Undo2 className="w-3.5 h-3.5 shrink-0" /> Reopen
                    </button>
                  </>
                )}
              />
            )}
          </div>

          {paid.length > 0 && (
            <div className={card}>
              <div className="p-4 border-b border-[color:var(--crm-border-default)]"><h2 className="text-sm font-bold">Paid ({paid.length})</h2></div>
              <PayrollTable
                list={paid}
                actions={(r) => (
                  <span className="text-[11px] font-bold text-emerald-700 whitespace-nowrap">Paid {r.paidDate || ''}</span>
                )}
              />
            </div>
          )}
        </>
      )}

      {deleteRow && (
        <Modal title={`Remove draft — ${deleteRow.employeeName}?`} onClose={() => setDeleteRow(null)}>
          <div className="space-y-3 text-xs">
            <p className="text-slate-600">
              Remove draft payslip <b>{deleteRow.payrollNumber}</b> ({money(deleteRow.netSalary, false)})? You can recreate it later by recalculating the month in Monthly Payroll.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className={btn} onClick={() => setDeleteRow(null)}>Cancel</button>
              <button
                type="button"
                disabled={!!busy}
                onClick={async () => {
                  const row = deleteRow;
                  setDeleteRow(null);
                  await act(`rm-${row.id}`, () => payrollApi.remove(row.id), `Draft removed for ${row.employeeName}`);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" /> Remove Draft
              </button>
            </div>
          </div>
        </Modal>
      )}

      {payRow && (
        <Modal title={`Pay ${payRow.employeeName} — ₹ ${money(payRow.netSalary, false)}`} onClose={() => setPayRow(null)}>
          <div className="space-y-3 text-xs">
            <Field label="Payment date"><DateInput max={localISO()} className={`${inputCls} w-full`} value={payDate} onChange={(e) => setPayDate(e.target.value)} /></Field>
            <Field label="Mode">
              <select className={`${inputCls} w-full`} value={payMode} onChange={(e) => {
                const m = e.target.value;
                setPayMode(m);
                const pick = accounts.find((a) => (m === 'Cash' ? a.isCash : !a.isCash));
                if (pick) setPayBank(pick.value);
              }}>
                {['Bank Transfer', 'Cheque', 'UPI', 'Cash'].map((m) => <option key={m}>{m}</option>)}
              </select>
            </Field>
            <Field label={payMode === 'Cash' ? 'Cash Account / Ledger' : 'Bank Account / Ledger'}>
              <select className={`${inputCls} w-full`} value={payBank} onChange={(e) => setPayBank(e.target.value)}>
                {payOpts.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
              </select>
            </Field>
            <Field label="Reference / UTR"><input className={`${inputCls} w-full`} value={payRef} onChange={(e) => setPayRef(e.target.value)} /></Field>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className={btn} onClick={() => setPayRow(null)}>Cancel</button>
              <button type="button" className={btnPrimary} disabled={!!busy} onClick={confirmPay}>{busy ? 'Posting…' : 'Confirm Payment'}</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
