'use client';

import { DateInput } from '@/components/ui/DateInput';
import React, { useState, useMemo } from 'react';
import { request } from '../../../lib/apiClient';
import { useERP } from '../../../context/ERPContext';
import { toast } from '../../../context/ToastContext';
import {
  Wallet,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  Trash2,
  X,
  Building,
  DollarSign,
  Receipt,
  Check,
  AlertCircle,
  TrendingUp,
  FileText,
  User,
  CreditCard,
  Calendar,
} from 'lucide-react';
import { NumInput } from '@/components/ui/NumInput';

export default function ExpensesPage() {
  const { currentUser,
    expenseEntries,
    addExpenseEntry,
    approveExpenseEntry,
    deleteExpenseEntry,
    employees,
    costCenters,
  } = useERP();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState('');

  // Form State
  const [category, setCategory] = useState('Power & Electricity');
  const [subTotal, setSubTotal] = useState<number | string>('');
  const [gstRate, setGstRate] = useState<number>(18);
  const [claimedBy, setClaimedBy] = useState(currentUser?.name || '');
  const [vendorName, setVendorName] = useState('');
  const [paymentMode, setPaymentMode] = useState('Bank_Transfer');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().split('T')[0]);
  const [description, setDescription] = useState('');
  const [vendorPan, setVendorPan] = useState('');
  const [tdsSection, setTdsSection] = useState('');
  const [tdsRate, setTdsRate] = useState(0);
  const [tdsAmount, setTdsAmount] = useState<number | string>('');
  const [costCenterCode, setCostCenterCode] = useState('');

  const numSubTotal = Number(subTotal) || 0;
  const taxAmount = (numSubTotal * gstRate) / 100;
  const grandTotal = numSubTotal + taxAmount;

  // Filtered expenses
  const filtered = useMemo(() => {
    return (expenseEntries || []).filter((e) => {
      const matchesSearch =
        !searchTerm.trim() ||
        e.expenseNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        e.category?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (e.claimedBy || '')?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (e.vendorName || '')?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (e.description || '')?.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesStatus =
        statusFilter === 'All' ||
        e.status?.toLowerCase() === statusFilter.toLowerCase() ||
        (statusFilter === 'Pending' && e.status === 'Pending_Approval');

      return matchesSearch && matchesStatus;
    });
  }, [expenseEntries, searchTerm, statusFilter]);

  // KPI Stats
  const stats = useMemo(() => {
    const list = expenseEntries || [];
    const totalCount = list.length;
    const totalAmount = list.reduce(
      (sum, e) => sum + Number(e.grandTotal ?? e.totalAmount ?? e.amount ?? 0),
      0
    );
    const approvedList = list.filter((e) => e.status === 'Approved');
    const approvedAmount = approvedList.reduce(
      (sum, e) => sum + Number(e.grandTotal ?? e.totalAmount ?? e.amount ?? 0),
      0
    );
    const pendingList = list.filter(
      (e) => e.status === 'Pending_Approval' || e.status === 'Pending' || e.status === 'Draft'
    );
    const pendingAmount = pendingList.reduce(
      (sum, e) => sum + Number(e.grandTotal ?? e.totalAmount ?? e.amount ?? 0),
      0
    );

    return {
      totalCount,
      totalAmount,
      approvedCount: approvedList.length,
      approvedAmount,
      pendingCount: pendingList.length,
      pendingAmount,
    };
  }, [expenseEntries]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!numSubTotal || numSubTotal <= 0) {
      toast.warning('Invalid Amount', 'Please enter a Taxable SubTotal greater than 0.');
      return;
    }

    const tds = tdsSection ? Math.max(0, Number(tdsAmount) || 0) : 0;
    if (tds >= grandTotal) {
      toast.warning('Invalid TDS', 'TDS amount must be less than the Grand Total.');
      return;
    }
    addExpenseEntry({
      tdsSection: tdsSection || '', tdsRate: tdsSection ? tdsRate : 0, tdsAmount: tds, vendorPan,
      costCenterCode,
      expenseDate,
      category,
      subTotal: numSubTotal,
      taxAmount,
      grandTotal,
      amount: grandTotal,
      claimedBy,
      vendorName,
      paymentMode,
      status: 'Pending_Approval',
      description,
    } as any);

    setToastMessage(`Expense of ₹${grandTotal.toLocaleString('en-IN')} logged successfully!`);
    setTimeout(() => setToastMessage(''), 4000);

    // Reset Form
    setSubTotal('');
    setDescription('');
    setVendorName('');
    setCostCenterCode('');
    setIsModalOpen(false);
  };

  const handleApprove = (id: string) => {
    const approver = `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() || currentUser?.name || currentUser?.username || 'Accounts Approver';
    approveExpenseEntry(id, approver);
    setToastMessage(`Expense ${id} approved successfully!`);
    setTimeout(() => setToastMessage(''), 4000);
  };

  const handleDelete = (id: string) => {
    deleteExpenseEntry(id);
    setDeleteConfirmId(null);
    setToastMessage(`Expense ${id} deleted.`);
    setTimeout(() => setToastMessage(''), 4000);
  };

  return (
    <div className="p-6 space-y-6 bg-[color:var(--crm-bg-app)] min-h-screen text-[color:var(--crm-text-primary)]">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-[color:var(--crm-border-default)] shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-orange-500/10 text-orange-600 rounded-xl border border-orange-500/20">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[color:var(--crm-text-primary)]">Factory & Operating Expense Tracker</h1>
            <p className="text-xs text-[color:var(--crm-text-secondary)] mt-0.5">
              Admin & Manufacturing Overhead Vouchers • Direct Database & Cash-Flow Sync
            </p>
          </div>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 bg-crm-brand-700 hover:bg-crm-brand-800 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-sm hover:shadow transition"
        >
          <Plus className="w-4 h-4" />
          <span>Log Expense Entry</span>
        </button>
      </div>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="p-3.5 bg-emerald-50 text-emerald-800 rounded-xl text-xs font-semibold border border-emerald-200 flex items-center justify-between animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>{toastMessage}</span>
          </div>
          <button onClick={() => setToastMessage('')} className="text-emerald-700 hover:text-emerald-900">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[color:var(--crm-border-default)] p-4 rounded-xl shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[color:var(--crm-text-secondary)]">Total Expenses</span>
            <Receipt className="w-5 h-5 text-crm-brand-700" />
          </div>
          <div className="text-2xl font-extrabold text-[color:var(--crm-text-primary)] mt-2 font-mono">{stats.totalCount}</div>
          <div className="text-[11px] text-[color:var(--crm-text-secondary)] mt-1">₹{stats.totalAmount.toLocaleString()} Total Spent</div>
        </div>

        <div className="bg-white border border-[color:var(--crm-border-default)] p-4 rounded-xl shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[color:var(--crm-text-secondary)]">Pending Approval</span>
            <Clock className="w-5 h-5 text-crm-brand-600" />
          </div>
          <div className="text-2xl font-extrabold text-amber-600 mt-2 font-mono">{stats.pendingCount}</div>
          <div className="text-[11px] text-amber-700 font-medium mt-1">₹{stats.pendingAmount.toLocaleString()} Awaiting Approval</div>
        </div>

        <div className="bg-white border border-[color:var(--crm-border-default)] p-4 rounded-xl shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[color:var(--crm-text-secondary)]">Approved Vouchers</span>
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-600 mt-2 font-mono">{stats.approvedCount}</div>
          <div className="text-[11px] text-emerald-700 font-medium mt-1">₹{stats.approvedAmount.toLocaleString()} Passed for Payment</div>
        </div>

        <div className="bg-white border border-[color:var(--crm-border-default)] p-4 rounded-xl shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[color:var(--crm-text-secondary)]">Total Expense Volume</span>
            <TrendingUp className="w-5 h-5 text-crm-brand-600" />
          </div>
          <div className="text-2xl font-extrabold text-[color:var(--crm-text-primary)] mt-2 font-mono">
            ₹{stats.totalAmount.toLocaleString()}
          </div>
          <div className="text-[11px] text-[color:var(--crm-text-secondary)] mt-1">Across all categories</div>
        </div>
      </div>

      {/* Filter & Search Controls */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-[color:var(--crm-border-default)] shadow-sm">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[color:var(--crm-text-secondary)]" />
          <input
            type="text"
            placeholder="Search expense no, category, claimed by, vendor..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg pl-9 pr-4 py-1.5 text-xs text-[color:var(--crm-text-primary)] focus:outline-none focus:border-crm-brand-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <span className="text-xs text-[color:var(--crm-text-secondary)] font-semibold">Status:</span>
          {['All', 'Pending_Approval', 'Approved'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
                statusFilter === st
                  ? 'bg-crm-brand-700 text-white shadow-xs'
                  : 'bg-[color:var(--crm-bg-app)] text-[color:var(--crm-text-secondary)] hover:bg-[color:var(--crm-border-default)]'
              }`}
            >
              {st === 'Pending_Approval' ? 'Pending' : st}
            </button>
          ))}
        </div>
      </div>

      {/* Expenses Table */}
      <div className="bg-white rounded-2xl border border-[color:var(--crm-border-default)] overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[color:var(--crm-text-secondary)]">
            <thead className="bg-[color:var(--crm-bg-app)] text-[color:var(--crm-text-secondary)] uppercase font-bold text-[10px] tracking-wider border-b border-[color:var(--crm-border-default)]">
              <tr>
                <th className="py-3.5 px-4">Expense No</th>
                <th className="py-3.5 px-4">Date</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Claimed By / Vendor</th>
                <th className="py-3.5 px-4">Description / Ref</th>
                <th className="py-3.5 px-4 text-right">Taxable SubTotal</th>
                <th className="py-3.5 px-4 text-right">Grand Total (Inc GST)</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[color:var(--crm-border-default)]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-[color:var(--crm-text-secondary)]">
                    No expense records found. Click &quot;+ Log Expense Entry&quot; to add a new expense.
                  </td>
                </tr>
              ) : (
                filtered.map((e) => {
                  const displaySubTotal = Number(e.subTotal ?? e.amount ?? 0);
                  const displayGrandTotal = Number(e.grandTotal ?? e.totalAmount ?? e.amount ?? 0);

                  return (
                    <tr key={e.id} className="hover:bg-[#F4F6FA]/60 transition font-sans">
                      <td className="py-3 px-4 font-mono font-bold text-orange-600">{e.expenseNumber || e.id}</td>
                      <td className="py-3 px-4 text-[color:var(--crm-text-secondary)] whitespace-nowrap">{e.expenseDate || e.date}</td>
                      <td className="py-3 px-4 font-semibold text-[color:var(--crm-text-primary)]">{e.category}</td>
                      <td className="py-3 px-4 text-[color:var(--crm-text-secondary)]">
                        <div className="font-medium text-[color:var(--crm-text-primary)]">{e.claimedBy}</div>
                        {e.vendorName && <div className="text-[10px] text-[color:var(--crm-text-secondary)] font-mono">Vendor: {e.vendorName}</div>}
                      </td>
                      <td className="py-3 px-4 text-[color:var(--crm-text-secondary)] max-w-xs truncate" title={e.description}>
                        {e.description || '-'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[color:var(--crm-text-secondary)]">
                        ₹{displaySubTotal.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-[color:var(--crm-text-primary)]">
                        ₹{displayGrandTotal.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            e.status === 'Approved'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {e.status === 'Pending_Approval' ? 'Pending' : e.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {e.status !== 'Approved' && (
                            <button
                              onClick={() => handleApprove(e.id)}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold rounded-lg transition shadow-xs"
                            >
                              Approve
                            </button>
                          )}

                          {deleteConfirmId === e.id ? (
                            <div className="flex items-center gap-1 bg-red-50 p-1 rounded-lg border border-red-200">
                              <button
                                onClick={() => handleDelete(e.id)}
                                className="px-2 py-0.5 bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold rounded"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteConfirmId(null)}
                                className="p-1 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded transition"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setDeleteConfirmId(e.id)}
                              className="p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition"
                              title="Delete Expense"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Log Expense Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between border-b border-[color:var(--crm-border-default)] pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-orange-100 rounded-xl text-orange-700">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[color:var(--crm-text-primary)]">Log Factory / Operating Expense</h3>
                  <p className="text-[11px] text-[color:var(--crm-text-secondary)]">Submit overhead expense voucher for approval</p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-[color:var(--crm-text-secondary)] hover:text-[color:var(--crm-text-primary)] p-1 rounded-lg hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Expense Category *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-crm-brand-500"
                  >
                    <option value="Power & Electricity">Power & Electricity</option>
                    <option value="Factory Maintenance">Factory Maintenance</option>
                    <option value="Machine Fuel & Lubricants">Machine Fuel & Lubricants</option>
                    <option value="Logistics & Freight">Logistics & Freight</option>
                    <option value="Office & Admin">Office & Admin</option>
                    <option value="Safety & PPE Equipment">Safety & PPE Equipment</option>
                    <option value="Consumables & Tools">Consumables & Tools</option>
                    <option value="Legal & Professional Fees">Legal & Professional Fees</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Expense Date *</label>
                  <DateInput
                    required
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-crm-brand-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Taxable SubTotal (₹) *</label>
                  <NumInput
                    type="number"
                    required
                    min={1}
                    placeholder="e.g. 145000"
                    value={subTotal}
                    onChange={(e) => setSubTotal(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] font-mono focus:outline-none focus:border-crm-brand-500 font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">GST Rate</label>
                  <select
                    value={gstRate}
                    onChange={(e) => setGstRate(Number(e.target.value))}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-crm-brand-500"
                  >
                    <option value={0}>0% (Exempted)</option>
                    <option value={5}>5% GST</option>
                    <option value={12}>12% GST</option>
                    <option value={18}>18% GST (Standard)</option>
                    <option value={28}>28% GST</option>
                  </select>
                </div>
              </div>

              {/* Tax & Total Summary Preview */}
              {numSubTotal > 0 && (
                <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[color:var(--crm-text-secondary)]">GST ({gstRate}%): </span>
                    <strong className="font-mono text-[color:var(--crm-text-primary)]">₹{taxAmount.toLocaleString()}</strong>
                  </div>
                  <div>
                    <span className="text-[color:var(--crm-text-secondary)]">Grand Total: </span>
                    <strong className="font-mono text-base text-crm-brand-800">
                      ₹{grandTotal.toLocaleString()}
                    </strong>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Claimed By *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rajesh Patel"
                    value={claimedBy}
                    onChange={(e) => setClaimedBy(e.target.value)}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-crm-brand-500"
                  />
                </div>

                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Payment Mode</label>
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value)}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-crm-brand-500"
                  >
                    <option value="Bank_Transfer">Bank Transfer (NEFT/RTGS)</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Cash">Petty Cash</option>
                    <option value="UPI">UPI / Digital</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Vendor / Payee Name (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. MGVCL / Torrent Power / Local Supplier"
                    value={vendorName}
                    onChange={(e) => setVendorName(e.target.value)}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-crm-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Cost Centre (Optional)</label>
                  <select
                    value={costCenterCode}
                    onChange={(e) => setCostCenterCode(e.target.value)}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-crm-brand-500"
                  >
                    <option value="">-- None --</option>
                    {(costCenters || []).map((cc: any) => (
                      <option key={cc.id || cc.costCenterCode} value={cc.costCenterCode || cc.id}>
                        {cc.costCenterName || cc.costCenterCode} ({cc.costCenterCode})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-lg border border-[color:var(--crm-border-default)] bg-slate-50 p-3 space-y-2">
                <div className="flex flex-wrap items-end gap-2">
                  <label className="text-[11px] font-semibold">Payee PAN
                    <input value={vendorPan} onChange={(e) => setVendorPan(e.target.value.toUpperCase())} placeholder="Optional" className="block mt-1 w-32 bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-mono" />
                  </label>
                  <label className="text-[11px] font-semibold">TDS section
                    <select value={tdsSection} onChange={(e) => { setTdsSection(e.target.value); setTdsAmount(''); setTdsRate(0); }} className="block mt-1 bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs">
                      <option value="">No TDS</option>{['194C', '194H', '194I', '194J', '194A'].map((x) => <option key={x}>{x}</option>)}
                    </select>
                  </label>
                  {tdsSection && (
                    <button type="button" className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold hover:bg-slate-100 cursor-pointer"
                      onClick={async () => {
                        try {
                          const r: any = await request<any>('/accounting/tds-entries/calculate/', { method: 'POST', body: JSON.stringify({ section: tdsSection, amount: numSubTotal, party_pan: vendorPan, date: expenseDate }) });
                          setTdsRate(r.rate); setTdsAmount(r.tds);
                        } catch (e) { /* the amount can be typed by hand */ }
                      }}>Calculate TDS on base amount</button>
                  )}
                  {tdsSection && (
                    <label className="text-[11px] font-semibold">Rate (%)
                      <NumInput
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        value={tdsRate || ''}
                        onChange={(e) => {
                          const nr = e.target.value === '' ? 0 : Number(e.target.value);
                          setTdsRate(nr);
                          if (numSubTotal > 0 && nr >= 0) {
                            setTdsAmount(Math.round((numSubTotal * nr) / 100 * 100) / 100);
                          }
                        }}
                        className="block mt-1 w-20 bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-mono"
                      />
                    </label>
                  )}
                  {tdsSection && (
                    <label className="text-[11px] font-semibold">TDS (₹)
                      <NumInput
                        type="number"
                        step="0.01"
                        value={tdsAmount}
                        onChange={(e) => {
                          const val = e.target.value === '' ? '' : Number(e.target.value);
                          setTdsAmount(val);
                          if (val !== '' && grandTotal > 0) {
                            const denom = numSubTotal > 0 ? numSubTotal : grandTotal;
                            setTdsRate(Math.round(((Number(val) / denom) * 100) * 100) / 100);
                          } else if (val === '') {
                            setTdsRate(0);
                          }
                        }}
                        className="block mt-1 w-28 bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-mono"
                      />
                    </label>
                  )}
                </div>
                {tdsSection && !vendorPan.trim() && (
                  <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                    No PAN entered — Calculate applies the 20% Sec. 206AA rate. Add payee PAN or adjust Rate % / TDS amount manually.
                  </p>
                )}
                {tdsSection && <p className="text-[11px] text-slate-600">Paid from the bank / cash: ₹{(grandTotal - (Number(tdsAmount) || 0)).toLocaleString('en-IN')}. TDS ({tdsRate}%) goes to TDS Payable and is deposited by challan.</p>}
              </div>

              <div>
                <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Description / Bill Ref</label>
                <textarea
                  rows={2}
                  placeholder="e.g. MGVCL Plant 1 Industrial Power Bill - Sep 2026"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-crm-brand-500"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-[color:var(--crm-border-default)]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[color:var(--crm-bg-app)] hover:bg-[color:var(--crm-border-default)] text-[color:var(--crm-text-secondary)] font-semibold transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-crm-brand-700 hover:bg-crm-brand-800 text-white font-semibold shadow-sm transition"
                >
                  Submit Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
