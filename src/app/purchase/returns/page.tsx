'use client';

import { DateInput } from '@/components/ui/DateInput';
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useERP } from '../../../context/ERPContext';
import {
  CornerUpLeft,
  Plus,
  Search,
  Eye,
  Building,
  Calendar,
  X,
  FileText,
  CheckCircle2,
} from 'lucide-react';
import { PurchaseReturn, PurchaseReturnItem } from '../../../types/purchase';
import { ERPListPageLayout } from '../../../components/ui/ERPListPageLayout';
import { toast } from '../../../context/ToastContext';

export default function PurchaseReturnsPage() {
  const { purchaseReturns, debitNotes, purchaseOrders, suppliers, addPurchaseReturn, currentUser } = useERP();
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  // Merge physical Purchase Returns with Accounting Debit Notes so the register never shows 0 when Debit Notes exist
  const combinedReturns = useMemo<PurchaseReturn[]>(() => {
    const existingDnRefs = new Set(
      (purchaseReturns || []).map((r) => String(r.debitNoteNumber || '').trim().toLowerCase()).filter(Boolean)
    );
    const dnRows: PurchaseReturn[] = (debitNotes || [])
      .filter((dn: any) => {
        const ref = String(dn.debitNoteNumber || dn.debit_note_number || dn.id || '').trim().toLowerCase();
        return ref && !existingDnRefs.has(ref);
      })
      .map((dn: any) => ({
        id: dn.id || dn.debitNoteNumber,
        returnNumber: `ACCT-${dn.debitNoteNumber || dn.id}`,
        poId: dn.originalInvoiceNumber || dn.purchaseInvoiceNumber || '',
        poNumber: dn.originalInvoiceNumber || dn.purchaseInvoiceNumber || '—',
        supplierId: dn.supplierId || '',
        supplierName: dn.supplierName || 'Supplier',
        returnDate: dn.debitNoteDate || dn.date || '',
        debitNoteNumber: dn.debitNoteNumber || dn.id || '',
        totalReturnAmount: Number(dn.grandTotal ?? dn.totalAmount ?? dn.subTotal ?? 0),
        reasonForReturn: dn.reason || 'Accounting Debit Note',
        status: dn.status || 'Issued',
        actionRequested: 'Debit Note',
        items: [],
        createdBy: dn.createdBy || 'Accounts',
        createdAt: dn.createdAt || dn.debitNoteDate || '',
      }));
    return [...(purchaseReturns || []), ...dnRows];
  }, [purchaseReturns, debitNotes]);

  // Form State
  const [selectedPoId, setSelectedPoId] = useState('');
  const [newReturnDate, setNewReturnDate] = useState(new Date().toISOString().split('T')[0]);
  const [newReason, setNewReason] = useState('');
  const [newActionType, setNewActionType] = useState<'Replacement' | 'Debit Note' | 'Credit Note'>('Debit Note');

  const filteredReturns = purchaseReturns.filter(r => {
    if (searchQuery) {
      const q = searchQuery?.toLowerCase();
      return (
        r.returnNumber?.toLowerCase().includes(q) ||
        r.poNumber?.toLowerCase().includes(q) ||
        r.supplierName?.toLowerCase().includes(q) ||
        r.debitNoteNumber?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleCreateReturnSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPoId) {
      toast.warning('Please select a Purchase Order.');
      return;
    }
    const poObj = purchaseOrders.find(p => p.id === selectedPoId);
    if (!poObj) return;

    const returnItems: PurchaseReturnItem[] = poObj.items.map((it, idx) => ({
      id: `PRI-${Date.now()}-${idx}`,
      returnId: '',
      itemCode: it.itemCode,
      itemName: it.itemName,
      specification: it.specification,
      unitOfMeasure: it.unitOfMeasure,
      returnedQuantity: 10,
      unitPrice: it.unitPrice || it.rate || 0,
      totalRefundPrice: 10 * (it.unitPrice || it.rate || 0),
      rejectionReason: newReason,
    }));

    const totalVal = returnItems.reduce((sum, item) => sum + item.totalRefundPrice, 0);

    const newReturn: PurchaseReturn = {
      id: `PRT-${Date.now()}`,
      returnNumber: `RTV-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      poId: poObj.id,
      poNumber: poObj.poNumber,
      supplierId: poObj.supplierId,
      supplierName: poObj.supplierName,
      returnDate: newReturnDate,
      debitNoteNumber: `DN-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      totalReturnAmount: totalVal,
      reasonForReturn: newReason,
      status: 'Debit Note Issued',
      actionRequested: newActionType,
      items: returnItems,
      createdBy: `${currentUser.firstName} ${currentUser.lastName}`,
      createdAt: new Date().toISOString(),
    };

    addPurchaseReturn(newReturn);
    toast.success(`Purchase Return ${newReturn.returnNumber} created successfully!`);
    setShowAddModal(false);
  };

  const columns = [
    {
      key: 'returnNumber',
      header: 'RETURN NOTE NO',
      isCodeLink: true,
      onCodeClick: (r: PurchaseReturn) =>
        toast.info(`Purchase Return: ${r.returnNumber}\nSupplier: ${r.supplierName}\nPO Ref: ${r.poNumber}\nDebit Note: ${r.debitNoteNumber}\nReason: ${r.reasonForReturn || 'N/A'}`),
      cell: (r: PurchaseReturn) => (
        <span className="font-semibold text-[color:var(--crm-brand-600)] hover:underline cursor-pointer">{r.returnNumber}</span>
      ),
    },
    {
      key: 'debitNoteNumber',
      header: 'DEBIT NOTE REF',
      cell: (r: PurchaseReturn) => (
        <span className="font-mono font-semibold text-emerald-700">{r.debitNoteNumber}</span>
      ),
    },
    {
      key: 'poNumber',
      header: 'PO NUMBER',
      cell: (r: PurchaseReturn) => (
        <span className="font-mono font-semibold text-gray-800">{r.poNumber}</span>
      ),
    },
    {
      key: 'supplierName',
      header: 'SUPPLIER NAME',
      cell: (r: PurchaseReturn) => (
        <span className="font-semibold text-gray-900">{r.supplierName}</span>
      ),
    },
    {
      key: 'returnDate',
      header: 'RETURN DATE',
      cell: (r: PurchaseReturn) => <span className="text-gray-600 font-mono text-[11px]">{r.returnDate}</span>,
    },
    {
      key: 'actionRequested',
      header: 'ACTION REQUESTED',
      cell: (r: PurchaseReturn) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
          {r.actionRequested}
        </span>
      ),
    },
    {
      key: 'totalReturnAmount',
      header: 'RETURN VALUE (₹)',
      cell: (r: PurchaseReturn) => (
        <span className="font-mono font-bold text-gray-900">
          ₹{r.totalReturnAmount?.toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'STATUS',
      cell: (r: PurchaseReturn) => (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
          {r.status}
        </span>
      ),
    },
  ];

  const handleExport = () => {
    if (combinedReturns.length === 0) return;
    const headers = ['Return Note No', 'Debit Note Ref', 'PO / Bill Number', 'Supplier', 'Return Date', 'Action', 'Value (INR)', 'Status'];
    const rows = combinedReturns.map((r) => [
      r.returnNumber,
      `"${r.debitNoteNumber}"`,
      `"${r.poNumber}"`,
      `"${r.supplierName}"`,
      r.returnDate,
      `"${r.actionRequested}"`,
      r.totalReturnAmount,
      `"${r.status}"`,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `purchase_returns_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4">
      <div className="mx-4 sm:mx-6 mt-3 p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex flex-wrap items-center justify-between gap-2">
        <span>
          Financial <b>Debit Notes</b> are booked in Accounting (single source of truth). This register displays both physical returns and posted Accounting Debit Notes.
        </span>
        <Link href="/accounting/debit-notes" className="font-bold text-blue-700 hover:underline whitespace-nowrap">
          Open Accounting → Debit Notes →
        </Link>
      </div>
      <ERPListPageLayout<PurchaseReturn>
        breadcrumbs={['DASHBOARD', 'PURCHASE', 'PURCHASE RETURNS & DEBIT NOTES']}
        columns={columns}
        data={combinedReturns}
        addNewLabel="+ Create Purchase Return Note"
        onAddNew={() => setShowAddModal(true)}
        onExport={handleExport}
        searchPlaceholder="Search Return No, PO No, Supplier, Debit Note..."
      />

      {/* CREATE RETURN MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl">
            <div className="p-5 bg-[color:var(--crm-bg-app)] border-b border-[color:var(--crm-border-default)] flex items-center justify-between">
              <h2 className="text-lg font-black text-[color:var(--crm-text-primary)]">Create Purchase Return & Debit Note</h2>
              <button onClick={() => setShowAddModal(false)} className="text-[color:var(--crm-text-secondary)] hover:text-[color:var(--crm-text-primary)]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateReturnSubmit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-[color:var(--crm-text-secondary)] mb-1">Select Purchase Order *</label>
                <select
                  value={selectedPoId}
                  onChange={(e) => setSelectedPoId(e.target.value)}
                  className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] p-2 rounded-xl text-[color:var(--crm-text-primary)]"
                  required
                >
                  <option value="">-- Select Purchase Order --</option>
                  {purchaseOrders.map(p => (
                    <option key={p.id} value={p.id}>{p.poNumber} - {p.supplierName} ({p.jobId})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] mb-1">Return Date</label>
                  <DateInput
                    value={newReturnDate}
                    onChange={(e) => setNewReturnDate(e.target.value)}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] p-2 rounded-xl text-[color:var(--crm-text-primary)] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] mb-1">Action Requested</label>
                  <select
                    value={newActionType}
                    onChange={(e) => setNewActionType(e.target.value as any)}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] p-2 rounded-xl text-[color:var(--crm-text-primary)]"
                  >
                    <option value="Debit Note">Debit Note Issue</option>
                    <option value="Replacement">Replacement Material Required</option>
                    <option value="Credit Note">Credit Note from Supplier</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[color:var(--crm-text-secondary)] mb-1">QC Rejection Reason</label>
                <textarea
                  value={newReason}
                  onChange={(e) => setNewReason(e.target.value)}
                  placeholder="e.g. QC Inspection Failure - Dimensional Out of Tolerance"
                  className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] p-2 rounded-xl text-[color:var(--crm-text-primary)] h-20"
                />
              </div>

              <div className="pt-4 flex justify-end gap-2 border-t border-[color:var(--crm-border-default)]">
                <button type="button" onClick={() => setShowAddModal(false)} className="px-4 py-2 bg-[color:var(--crm-bg-app)] text-[color:var(--crm-text-primary)] rounded-xl">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 bg-orange-600 hover:bg-orange-500 text-[color:var(--crm-text-primary)] font-bold rounded-xl">
                  Issue Purchase Return & Debit Note
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
