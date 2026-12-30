'use client';

import React, { useState } from 'react';
import { useERP } from '../../../context/ERPContext';
import { toast } from '../../../context/ToastContext';
import { CreditCard, Plus, Search, FileText, Trash2 } from 'lucide-react';
import { NumInput } from '@/components/ui/NumInput';

export default function DebitNotesPage() {
  const { currentUser, debitNotes, addDebitNote, deleteDebitNote, suppliers, purchaseInvoices } = useERP();
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [supplierId, setSupplierId] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const supplierBills = purchaseInvoices.filter((p: any) => p.supplierId === supplierId);
  const selectedBill = purchaseInvoices.find((p: any) => p.invoiceNumber === invoiceNumber);
  const existingDebited = debitNotes
    .filter((dn) => dn.originalInvoiceNumber === invoiceNumber)
    .reduce((sum, dn) => sum + (Number(dn.totalAmount) || 0), 0);
  const maxDebitAllowed = selectedBill ? Math.max(0, (Number(selectedBill.grandTotal) || 0) - existingDebited) : Infinity;
  const derivedTaxRate = (() => {
    const base = Number((selectedBill as any)?.taxableAmount ?? selectedBill?.subTotal ?? 0);
    const total = Number(selectedBill?.grandTotal ?? 0);
    return base > 0 && total >= base ? Math.round(((total - base) / base) * 100) : 18;
  })();
  const [reason, setReason] = useState('Material Rejection / Return');
  const [taxableAmount, setTaxableAmount] = useState<number | string>('');
  const [taxAmount, setTaxAmount] = useState<number | string>('');

  const handleTaxableChange = (val: number | string) => {
    setTaxableAmount(val);
    if (val === '' || isNaN(Number(val))) {
      setTaxAmount('');
    } else {
      setTaxAmount(Math.round((Number(val) * derivedTaxRate) / 100));
    }
  };

  const handleBillChange = (billNo: string) => {
    setInvoiceNumber(billNo);
    const bill = purchaseInvoices.find((p: any) => p.invoiceNumber === billNo);
    if (bill) {
      const used = debitNotes.filter((d) => d.originalInvoiceNumber === billNo).reduce((s, d) => s + (Number(d.totalAmount) || 0), 0);
      const rem = Math.max(0, (Number(bill.grandTotal) || 0) - used);
      const base = Number((bill as any).taxableAmount ?? bill.subTotal ?? 0);
      const rate = base > 0 && Number(bill.grandTotal) >= base ? (Number(bill.grandTotal) - base) / base : 0.18;
      const estTaxable = Math.round(rem / (1 + rate));
      setTaxableAmount(estTaxable);
      setTaxAmount(Math.max(0, rem - estTaxable));
    }
  };

  const handleDelete = (id: string, dnNo: string) => {
    toast.confirm({
      title: 'Delete Debit Note',
      message: `Are you sure you want to delete Debit Note "${dnNo}"?`,
      confirmText: 'Yes, Delete',
      cancelText: 'Cancel',
      variant: 'danger',
      onConfirm: () => {
        deleteDebitNote(id);
        toast.success(`Debit Note "${dnNo}" deleted.`);
      },
    });
  };

  const filtered = debitNotes.filter(
    (d) =>

      !searchTerm?.trim() ||

      d.debitNoteNumber?.toLowerCase().includes(searchTerm?.toLowerCase()) ||
      d.supplierName?.toLowerCase().includes(searchTerm?.toLowerCase()) ||
      d.originalInvoiceNumber?.toLowerCase().includes(searchTerm?.toLowerCase())
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const supp = suppliers.find((s) => s.id === supplierId);
    if (!supp) { toast.error('Select the supplier the debit note is for.'); return; }
    if (!(Number(taxableAmount) > 0)) { toast.error('Enter the taxable amount being debited.'); return; }
    const numTaxable = Number(taxableAmount) || 0;
    const numTax = Number(taxAmount) || 0;
    const total = numTaxable + numTax;
    if (selectedBill && total > maxDebitAllowed) {
      toast.warning(
        'Debit Limit Exceeded',
        `Total Debit Note (₹${total.toLocaleString('en-IN')}) exceeds the remaining balance of ₹${maxDebitAllowed.toLocaleString('en-IN')} on Bill ${invoiceNumber}.`
      );
      return;
    }

    addDebitNote({
      debitNoteDate: new Date().toISOString().split('T')[0],
      supplierId: supp.id,
      supplierName: supp.supplierName || (supp as any).name || 'Unknown Supplier',
      originalInvoiceNumber: invoiceNumber,
      reason,
      taxableAmount: numTaxable,
      taxAmount: numTax,
      totalAmount: total,
      status: 'Approved',
      createdBy: `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() || currentUser?.name || currentUser?.username || 'Accounts Team',
    });

    setIsModalOpen(false);
  };

  return (
    <div className="p-6 space-y-6 bg-[color:var(--crm-bg-app)]  text-[color:var(--crm-text-primary)]">
      <div className="flex items-center justify-between bg-white p-6 rounded-2xl border border-[color:var(--crm-border-default)]">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-rose-500/20 rounded-xl text-rose-400">
            <CreditCard className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[color:var(--crm-text-primary)]">Debit Notes (Supplier Rejections / Returns)</h1>
            <p className="text-xs text-[color:var(--crm-text-secondary)] mt-0.5">GST Input Adjustment Vouchers for Purchase Returns & QC Defect Debits</p>
          </div>
        </div>

        <button
          onClick={() => { setSupplierId(''); setInvoiceNumber(''); setReason('Material Rejection / Return'); setTaxableAmount(''); setTaxAmount(''); setIsModalOpen(true); }}
          className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xs transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Issue Debit Note</span>
        </button>
      </div>

      <div className="bg-white p-4 rounded-xl border border-[color:var(--crm-border-default)]">
        <div className="relative w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[color:var(--crm-text-secondary)]" />
          <input
            type="text"
            placeholder="Search DN no, supplier, invoice..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl pl-9 pr-4 py-2 text-xs text-[color:var(--crm-text-primary)]"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[color:var(--crm-border-default)] overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[color:var(--crm-text-secondary)]">
            <thead className="bg-[#F4F6FA]/80 text-[color:var(--crm-text-secondary)] uppercase font-semibold text-[10px] tracking-wider border-b border-[color:var(--crm-border-default)]">
              <tr>
                <th className="py-3.5 px-4">DN Number</th>
                <th className="py-3.5 px-4">Date</th>
                <th className="py-3.5 px-4">Supplier</th>
                <th className="py-3.5 px-4">Original Purchase Invoice</th>
                <th className="py-3.5 px-4">Reason</th>
                <th className="py-3.5 px-4 text-right">Taxable Amount</th>
                <th className="py-3.5 px-4 text-right">ITC Reversal</th>
                <th className="py-3.5 px-4 text-right">Total Debit</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[color:var(--crm-border-default)] font-mono">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-xs text-[color:var(--crm-text-secondary)]">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <FileText className="w-8 h-8 text-[color:var(--crm-text-tertiary)] opacity-50" />
                      <p className="font-semibold text-[color:var(--crm-text-secondary)]">No debit notes recorded</p>
                      <p className="text-[11px] text-[color:var(--crm-text-tertiary)]">No debit note transactions match your search criteria or none have been issued yet.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((dn) => (
                  <tr key={dn.id} className="hover:bg-white/40 transition">
                    <td className="py-3 px-4 font-bold text-rose-400">{dn.debitNoteNumber}</td>
                    <td className="py-3 px-4 text-[color:var(--crm-text-secondary)] font-sans">{dn.debitNoteDate}</td>
                    <td className="py-3 px-4 font-sans font-semibold text-[color:var(--crm-text-primary)]">{dn.supplierName}</td>
                    <td className="py-3 px-4 text-[color:var(--crm-text-secondary)]">{dn.originalInvoiceNumber}</td>
                    <td className="py-3 px-4 font-sans text-[color:var(--crm-text-secondary)]">{dn.reason}</td>
                    <td className="py-3 px-4 text-right text-[color:var(--crm-text-secondary)]">₹{(Number(dn.taxableAmount) || 0).toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right text-crm-brand-500">₹{(Number(dn.taxAmount) || 0).toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right font-bold text-[color:var(--crm-text-primary)]">₹{(Number(dn.totalAmount) || 0).toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-center font-sans">
                      <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-400 font-semibold">{dn.status}</span>
                    </td>
                    <td className="py-3 px-4 text-center font-sans">
                      <button
                        type="button"
                        onClick={() => handleDelete(dn.id, dn.debitNoteNumber)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                        title="Delete Debit Note"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl w-full max-w-md p-6 space-y-4">
            <h3 className="text-base font-bold text-[color:var(--crm-text-primary)] border-b border-[color:var(--crm-border-default)] pb-3">Issue Debit Note</h3>
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block text-[color:var(--crm-text-secondary)] mb-1">Supplier</label>
                <select
                  value={supplierId}
                  required
                  onChange={(e) => { setSupplierId(e.target.value); setInvoiceNumber(''); }}
                  className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2 text-[color:var(--crm-text-primary)]"
                >
                  <option value="">-- Select supplier --</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.supplierName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[color:var(--crm-text-secondary)] mb-1">Original Invoice Number</label>
                <input
                  type="text"
                  required
                  list="debit-note-bills"
                  placeholder={supplierBills.length ? 'Pick or type the bill number' : 'Bill number'}
                  value={invoiceNumber}
                  onChange={(e) => handleBillChange(e.target.value)}
                  className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2 text-[color:var(--crm-text-primary)] font-mono"
                />
                {selectedBill && (
                  <p className="text-[10px] text-[color:var(--crm-text-secondary)] mt-1">
                    Bill total: ₹{(Number(selectedBill.grandTotal) || 0).toLocaleString('en-IN')} · Max allowable debit: ₹{maxDebitAllowed.toLocaleString('en-IN')} · GST ~{derivedTaxRate}%
                  </p>
                )}
                <datalist id="debit-note-bills">
                  {supplierBills.map((p: any) => <option key={p.id || p.invoiceNumber} value={p.invoiceNumber}>{p.vendorInvoiceNumber || ''}</option>)}
                </datalist>
              </div>
              <div>
                <label className="block text-[color:var(--crm-text-secondary)] mb-1">Reason</label>
                <input
                  type="text"
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2 text-[color:var(--crm-text-primary)]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] mb-1">Taxable Amount (₹)</label>
                  <NumInput
                    type="number"
                    placeholder="0"
                    value={taxableAmount}
                    onChange={(e) => handleTaxableChange(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2 text-[color:var(--crm-text-primary)] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] mb-1">GST Tax (₹)</label>
                  <NumInput
                    type="number"
                    placeholder="0"
                    value={taxAmount}
                    onChange={(e) => setTaxAmount(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2 text-[color:var(--crm-text-primary)] font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[color:var(--crm-border-default)]">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 rounded-xl bg-white text-[color:var(--crm-text-secondary)]">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-[color:var(--crm-text-primary)] font-semibold">
                  Issue Note
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
