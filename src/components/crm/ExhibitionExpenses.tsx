'use client';

import { DateInput } from '@/components/ui/DateInput';
import React, { useCallback, useEffect, useState } from 'react';
import { Edit2, IndianRupee, Plus, Trash2 } from 'lucide-react';
import { request } from '../../lib/apiClient';
import { formatCurrency, formatDate } from '../../lib/utils';
import { toast } from '../../context/ToastContext';
import { NumInput } from '@/components/ui/NumInput';
import { UmaLoader } from '@/components/common/UmaLoader';

interface Expense {
  id: number;
  exhibitionId: string;
  date: string;
  category: string;
  description: string;
  amount: number;
  paidBy: string;
  paymentMode: string;
}

const CATEGORIES = ['Stall Rent', 'Stall Design & Fabrication', 'Travel', 'Hotel / Stay', 'Food & Refreshment', 'Transport / Material Shifting', 'Printing & Brochures', 'Gifts & Giveaways', 'Staff Allowance', 'Other'];
const MODES = ['Cash', 'Bank Transfer', 'UPI', 'Card', 'Cheque'];
const today = () => new Date().toLocaleDateString('en-CA');
const blank = () => ({ date: today(), category: CATEGORIES[0], description: '', amount: '', paidBy: '', paymentMode: MODES[0] });
const field = 'w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-indigo-600';
const label = 'block text-[10.5px] font-bold text-slate-600 mb-1';

/** The expenses of one exhibition: add, correct, delete, and compare the total with the budget. */
export default function ExhibitionExpenses({ exhibitionId, budget, onTotal, onCount, inTab }: {
  exhibitionId: string; budget: number; onTotal: (total: number) => void;
  /** number of expenses, for a tab label */ onCount?: (count: number, spent: number) => void;
  /** shown inside a tab: no top border, the list may be taller */ inTab?: boolean;
}) {
  const [rows, setRows] = useState<Expense[] | null>(null);
  const [problem, setProblem] = useState('');
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await request<Expense[]>(`/exhibition-expenses/?exhibition_id=${encodeURIComponent(exhibitionId)}`, {}, true);
      const list = Array.isArray(data) ? data : [];
      setRows(list);
      setProblem('');
      onCount?.(list.length, list.reduce((sum, r) => sum + Number(r.amount || 0), 0));
      return list;
    } catch (err: any) {
      setProblem(err?.status === 404 ? 'Expenses cannot be saved yet: the server needs to be updated (backend deploy).' : 'Could not load the expenses. Please try again.');
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onCount only reports, it does not change what is loaded
  }, [exhibitionId]);

  useEffect(() => { setRows(null); setEditing(null); setForm(blank()); load(); }, [load]);

  const total = (rows || []).reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const left = (budget || 0) - total;

  const refresh = async () => {
    const list = await load();
    if (list) onTotal(list.reduce((sum, r) => sum + Number(r.amount || 0), 0));
  };

  const save = async () => {
    if (!form.date) return toast.error('Please select the expense date');
    if (!(Number(form.amount) > 0)) return toast.error('Please enter the amount');
    setBusy(true);
    try {
      const body = JSON.stringify({ ...form, exhibitionId, amount: Number(form.amount), description: form.description.trim(), paidBy: form.paidBy.trim() });
      await request(editing ? `/exhibition-expenses/${editing}/` : '/exhibition-expenses/', { method: editing ? 'PATCH' : 'POST', body });
      toast.success(editing ? 'Expense updated' : 'Expense added');
      setForm({ ...blank(), date: form.date, paidBy: form.paidBy, paymentMode: form.paymentMode });
      setEditing(null);
      await refresh();
    } catch (err: any) {
      toast.error(`Expense was NOT saved. ${err?.message || ''}`.trim());
    } finally {
      setBusy(false);
    }
  };

  const edit = (r: Expense) => {
    setEditing(r.id);
    setForm({ date: r.date, category: r.category, description: r.description, amount: String(r.amount), paidBy: r.paidBy, paymentMode: r.paymentMode || MODES[0] });
  };

  const remove = (r: Expense) => toast.confirm({
    title: 'Delete expense',
    message: `Delete ${r.category} of ${formatCurrency(Number(r.amount))}?`,
    confirmText: 'Yes, Delete',
    cancelText: 'Cancel',
    variant: 'danger',
    onConfirm: async () => {
      try {
        await request(`/exhibition-expenses/${r.id}/`, { method: 'DELETE' });
        if (editing === r.id) { setEditing(null); setForm(blank()); }
        await refresh();
      } catch (err: any) {
        toast.error(`Expense was NOT deleted. ${err?.message || ''}`.trim());
      }
    },
  });

  // Enter in a box saves this expense (this block is not a <form>, so it can sit inside any dialog)
  const onEnter = (e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); if (!busy) save(); } };

  return (
    <div className={`${inTab ? '' : 'pt-3 border-t border-slate-100 '}space-y-3`} data-testid="expo-expenses">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
          <IndianRupee className="w-4 h-4 text-crm-brand-700" />
          Exhibition Expenses ({rows?.length || 0})
        </h4>
        <div className="flex items-center gap-2 text-[11px] font-bold">
          <span className="px-2 py-1 rounded-md bg-slate-100 text-slate-700">Budget {formatCurrency(budget || 0)}</span>
          <span className="px-2 py-1 rounded-md bg-amber-50 text-amber-800">Spent {formatCurrency(total)}</span>
          <span className={`px-2 py-1 rounded-md ${left < 0 ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-800'}`}>
            {left < 0 ? 'Over budget' : 'Remaining'} {formatCurrency(Math.abs(left))}
          </span>
        </div>
      </div>

      {problem && <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 p-2.5 rounded-lg">{problem}</p>}

      {!problem && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-2 sm:grid-cols-6 gap-2" onKeyDown={onEnter}>
          <div className="sm:col-span-2"><label className={label}>Date *</label><DateInput aria-label="Expense date" className={field} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
          <div className="sm:col-span-2"><label className={label}>Expense Type *</label>
            <select aria-label="Expense type" className={field} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2"><label className={label}>Amount (₹) *</label><NumInput aria-label="Expense amount" type="number" min={0} step="0.01" className={`${field} font-mono font-bold`} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="0" /></div>
          <div className="col-span-2 sm:col-span-6"><label className={label}>Details</label><input aria-label="Expense details" className={field} maxLength={255} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="e.g. Advance to stall fabricator, bill no. 45" /></div>
          <div className="sm:col-span-2"><label className={label}>Paid By</label><input aria-label="Paid by" className={field} maxLength={150} value={form.paidBy} onChange={(e) => setForm({ ...form, paidBy: e.target.value })} placeholder="Person name" /></div>
          <div className="sm:col-span-2"><label className={label}>Payment Mode</label>
            <select aria-label="Payment mode" className={field} value={form.paymentMode} onChange={(e) => setForm({ ...form, paymentMode: e.target.value })}>
              {MODES.map((m) => <option key={m}>{m}</option>)}
            </select>
          </div>
          <div className="col-span-2 flex items-end justify-end gap-2">
            {editing && <button type="button" onClick={() => { setEditing(null); setForm(blank()); }} className="px-3 py-1.5 border border-slate-200 rounded-lg font-semibold text-slate-600 text-xs cursor-pointer">Cancel</button>}
            <button type="button" disabled={busy} onClick={save} className="px-3 py-1.5 bg-indigo-700 hover:bg-indigo-800 disabled:opacity-50 text-white rounded-lg font-bold text-xs flex items-center gap-1.5 cursor-pointer">
              <Plus className="w-3.5 h-3.5" />{busy ? 'Saving…' : editing ? 'Update Expense' : 'Add Expense'}
            </button>
          </div>
        </div>
      )}

      {!problem && rows === null && <UmaLoader variant="block" />}
      {rows?.length === 0 && <p className="text-[11px] text-slate-500 bg-slate-50 p-3 rounded-lg text-center">No expenses added for this exhibition yet.</p>}
      {rows && rows.length > 0 && (
        <div className={`${inTab ? 'max-h-[45vh]' : 'max-h-60'} overflow-auto rounded-lg border border-slate-200`}>
          <table className="w-full text-xs">
            <thead className="bg-slate-100 text-slate-600 text-[10.5px] uppercase sticky top-0">
              <tr><th className="text-left p-2">Date</th><th className="text-left p-2">Type / Details</th><th className="text-left p-2">Paid By</th><th className="text-right p-2">Amount</th><th className="p-2 w-16" /></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id} className={editing === r.id ? 'bg-indigo-50' : 'bg-white'}>
                  <td className="p-2 font-mono whitespace-nowrap">{formatDate(r.date)}</td>
                  <td className="p-2"><span className="font-bold text-slate-900 block">{r.category}</span>{r.description && <span className="text-[10.5px] text-slate-500">{r.description}</span>}</td>
                  <td className="p-2 text-slate-700">{[r.paidBy, r.paymentMode].filter(Boolean).join(' • ')}</td>
                  <td className="p-2 text-right font-mono font-bold">{formatCurrency(Number(r.amount))}</td>
                  <td className="p-2">
                    <div className="flex justify-end gap-1">
                      <button type="button" onClick={() => edit(r)} title="Edit expense" className="p-1 text-blue-600 hover:bg-blue-50 rounded cursor-pointer"><Edit2 className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => remove(r)} title="Delete expense" className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
