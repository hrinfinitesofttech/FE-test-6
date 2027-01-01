'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useERP } from '../../../context/ERPContext';
import { request } from '../../../lib/apiClient';
import { downloadFile, money, asList } from '../../../lib/payrollApi';
import { toast } from '../../../context/ToastContext';
import {
  Calculator,
  DollarSign,
  CheckCircle2,
  FileText,
  Plus,
  Landmark,
  ShieldCheck,
  X,
  Search,
  Trash2,
  AlertTriangle,
  UserCheck,
  TrendingDown,
  TrendingUp,
  Clock,
  ArrowRight,
  Filter,
  RefreshCw,
  AlertCircle,
  Briefcase,
  Calendar,
  Download,
  Printer,
  Wallet,
} from 'lucide-react';
import { FullAndFinalSettlementItem } from '../../../types/hr';
import { NumInput } from '@/components/ui/NumInput';
import { UmaLoader } from '@/components/common/UmaLoader';

export default function FullAndFinalSettlementPage() {
  const {
    fullAndFinalSettlements = [],
    addFullAndFinalSettlement,
    updateFinalSettlementStatus,
    deleteFullAndFinalSettlement,
    employeeExits = [],
    availableEmployees = [],
  } = useERP();

  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [calcMeta, setCalcMeta] = useState<{ dailyRate: number; monthlyGross: number; note: string }>({ dailyRate: 0, monthlyGross: 0, note: '' });
  const [liveRows, setLiveRows] = useState<any[] | null>(null);
  const [busyId, setBusyId] = useState('');
  const [payModalFnf, setPayModalFnf] = useState<any>(null);
  const [payMode, setPayMode] = useState('Bank Transfer');
  const [payBank, setPayBank] = useState('');
  const [payRef, setPayRef] = useState('');
  const [payAccts, setPayAccts] = useState<{ label: string; value: string; isCash: boolean }[]>([]);

  const loadSettlements = async () => {
    try {
      const res = await request<any>('/full-final-settlements/?page_size=200', {}, true);
      const list = asList(res).map((r: any) => ({
        id: r.id,
        employeeId: r.employee_id || r.employeeId || '',
        employeeName: r.employee_name || r.employeeName || 'Staff Member',
        exitId: r.exit_id || r.exitId || '',
        lastWorkingDate: r.last_working_date || r.lastWorkingDate || '',
        pendingSalaryDays: Number(r.pending_salary_days ?? r.pendingSalaryDays ?? 0),
        pendingSalaryAmount: Number(r.pending_salary_amount ?? r.pendingSalaryAmount ?? 0),
        leaveEncashmentDays: Number(r.leave_encashment_days ?? r.leaveEncashmentDays ?? 0),
        leaveEncashmentAmount: Number(r.leave_encashment_amount ?? r.leaveEncashmentAmount ?? 0),
        bonusIncentive: Number(r.bonus_incentive ?? r.bonusIncentive ?? 0),
        overtimeAmount: Number(r.overtime_amount ?? r.overtimeAmount ?? 0),
        reimbursementsAmount: Number(r.reimbursements_amount ?? r.reimbursementsAmount ?? 0),
        advanceRecovery: Number(r.advance_recovery ?? r.advanceRecovery ?? 0),
        loanRecovery: Number(r.loan_recovery ?? r.loanRecovery ?? 0),
        noticePeriodRecovery: Number(r.notice_period_recovery ?? r.noticePeriodRecovery ?? 0),
        otherDeductions: Number(r.other_deductions ?? r.otherDeductions ?? 0),
        netFinalPayable: Number(r.net_final_payable ?? r.netFinalPayable ?? 0),
        settlementDate: r.settlement_date || r.settlementDate || '',
        paymentStatus: r.payment_status || r.paymentStatus || 'Pending Accounting Clearance',
        accountingVoucherRef: r.accounting_voucher_ref || r.accountingVoucherRef || '',
        paymentVoucherRef: r.payment_voucher_ref || r.paymentVoucherRef || '',
      }));
      setLiveRows(list);
    } catch {
      setLiveRows(null);
    }
  };

  useEffect(() => {
    loadSettlements();
    Promise.allSettled([request<any>('/bank-accounts/?page_size=200', {}, true), request<any>('/ledgers/?page_size=500', {}, true)]).then(([baRes, ledRes]) => {
      const opts: { label: string; value: string; isCash: boolean }[] = [];
      const seen = new Set<string>();
      const add = (label: string, value: string, isCash: boolean) => {
        const k = value.trim().toLowerCase();
        if (!k || seen.has(k)) return;
        seen.add(k);
        opts.push({ label, value, isCash });
      };
      if (baRes.status === 'fulfilled') asList(baRes.value).forEach((b: any) => {
        const isCash = String(b.accountType || b.account_type || '').toLowerCase().includes('cash');
        const name = b.accountName || b.account_name || b.bankName || b.bank_name || b.id;
        add(name, name, isCash);
      });
      if (ledRes.status === 'fulfilled') asList(ledRes.value).forEach((l: any) => {
        const g = String(l.groupName || l.group_name || l.group?.name || '').toLowerCase();
        if (g.includes('bank') || g.includes('cash')) add(l.name, l.name, g.includes('cash'));
      });
      if (!opts.length) {
        add('Bank Account (Main)', 'Bank Account (Main)', false);
        add('Cash-in-hand', 'Cash-in-hand', true);
      }
      setPayAccts(opts);
      setPayBank((opts.find((o) => !o.isCash) || opts[0]).value);
    });
  }, []);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Form states
  const [formLoading, setFormLoading] = useState(false);
  const [formLoadError, setFormLoadError] = useState<string | null>(null);

  const initialFormState = {
    employeeId: '',
    employeeName: '',
    department: '',
    designation: '',
    joiningDate: '',
    exitId: '',
    lastWorkingDate: '',
    pendingSalaryDays: 15,
    pendingSalaryAmount: 0,
    leaveEncashmentDays: 0,
    leaveEncashmentAmount: 0,
    bonusIncentive: 0,
    overtimeAmount: 0,
    reimbursementsAmount: 0,
    advanceRecovery: 0,
    loanRecovery: 0,
    noticePeriodRecovery: 0,
    otherDeductions: 0,
  };

  const [formData, setFormData] = useState(initialFormState);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Active resigned staff pool
  const resignedEmployees = useMemo(() => {
    return availableEmployees.filter((e) => {
      const hasExit = employeeExits.some((x) => x.employeeId === e.id);
      const isNotice = (e as any).status === 'Notice Period' || (e as any).status === 'Resigned';
      return hasExit || isNotice;
    });
  }, [availableEmployees, employeeExits]);

  // Handle employee selection from dropdown
  const handleEmployeeChange = (empId: string) => {
    if (!empId) {
      setFormData(initialFormState);
      setFormLoadError(null);
      return;
    }

    setFormLoading(true);
    setFormLoadError(null);

    // Clear previous employee details immediately
    setFormData((prev) => ({
      ...initialFormState,
      employeeId: empId,
    }));

    setTimeout(() => {
      const selectedEmp = availableEmployees.find((e) => e.id === empId);
      const exitRecord = employeeExits.find((e) => e.employeeId === empId);

      if (!selectedEmp && !exitRecord) {
        setFormLoadError('The employee details could not be loaded correctly. Please select the employee again.');
        setFormLoading(false);
        return;
      }

      const empName = selectedEmp?.name || exitRecord?.employeeName || 'Staff Member';
      const dept = selectedEmp?.department || exitRecord?.department || 'Production';
      const desg = (selectedEmp as any)?.designation || (selectedEmp as any)?.role || exitRecord?.designation || 'Staff';
      const joining = (selectedEmp as any)?.joiningDate || (selectedEmp as any)?.createdAt?.split('T')[0] || '2024-01-15';
      const lwd = exitRecord?.lastWorkingDate || new Date().toISOString().split('T')[0];
      const exitRef = exitRecord?.id || `EXIT-${empId}`;

      // Pull employee's REAL saved SalaryStructure, LeaveBalance, loans & reimbursements from backend
      request<any>(`/full-final-settlements/calculate/?employee_id=${encodeURIComponent(empId)}&last_working_date=${encodeURIComponent(lwd)}`, {}, true)
        .then((calc) => {
          const dr = Number(calc.dailyRate ?? calc.daily_rate ?? 0);
          const mg = Number(calc.monthlyGross ?? calc.monthly_gross ?? 0);
          setCalcMeta({ dailyRate: dr, monthlyGross: mg, note: calc.note || '' });
          setFormData({
            employeeId: empId,
            employeeName: calc.employeeName || empName,
            department: calc.department || dept,
            designation: calc.designation || desg,
            joiningDate: joining,
            exitId: calc.exitId || exitRef,
            lastWorkingDate: calc.lastWorkingDate || lwd,
            pendingSalaryDays: Number(calc.pendingSalaryDays ?? 0),
            pendingSalaryAmount: Number(calc.pendingSalaryAmount ?? 0),
            leaveEncashmentDays: Number(calc.leaveEncashmentDays ?? 0),
            leaveEncashmentAmount: Number(calc.leaveEncashmentAmount ?? 0),
            bonusIncentive: Number(calc.bonusIncentive ?? 0),
            overtimeAmount: Number(calc.overtimeAmount ?? 0),
            reimbursementsAmount: Number(calc.reimbursementsAmount ?? 0),
            advanceRecovery: Number(calc.advanceRecovery ?? 0),
            loanRecovery: Number(calc.loanRecovery ?? 0),
            noticePeriodRecovery: Number(calc.noticePeriodRecovery ?? 0),
            otherDeductions: Number(calc.otherDeductions ?? 0),
          });
        })
        .catch((err) => {
          setCalcMeta({ dailyRate: 0, monthlyGross: 0, note: 'Could not auto-fetch salary structure — please verify amounts manually.' });
          toast.error(err?.message || 'Failed to fetch salary structure for F&F.');
          setFormData({
            employeeId: empId, employeeName: empName, department: dept, designation: desg,
            joiningDate: joining, exitId: exitRef, lastWorkingDate: lwd,
            pendingSalaryDays: 0, pendingSalaryAmount: 0, leaveEncashmentDays: 0, leaveEncashmentAmount: 0,
            bonusIncentive: 0, overtimeAmount: 0, reimbursementsAmount: 0, advanceRecovery: 0,
            loanRecovery: 0, noticePeriodRecovery: 0, otherDeductions: 0,
          });
        })
        .finally(() => setFormLoading(false));
    }, 100);

    if (formErrors.employeeId) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next.employeeId;
        return next;
      });
    }
  };

  const totalEarnings =
    Number(formData.pendingSalaryAmount || 0) +
    Number(formData.leaveEncashmentAmount || 0) +
    Number(formData.bonusIncentive || 0) +
    Number(formData.overtimeAmount || 0) +
    Number(formData.reimbursementsAmount || 0);

  const totalDeductions =
    Number(formData.advanceRecovery || 0) +
    Number(formData.loanRecovery || 0) +
    Number(formData.noticePeriodRecovery || 0) +
    Number(formData.otherDeductions || 0);

  const netPayable = Math.max(0, totalEarnings - totalDeductions);

  // Form dirty check
  const isFormDirty = useMemo(() => {
    return formData.employeeId !== '' && formData.pendingSalaryAmount > 0;
  }, [formData]);

  const closeModalWithConfirm = () => {
    if (isFormDirty) {
      const confirmClose = window.confirm('You have unsaved changes. Are you sure you want to close?');
      if (!confirmClose) return;
    }
    setShowModal(false);
    setFormData(initialFormState);
    setFormErrors({});
    setFormLoadError(null);
  };

  // Close on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showModal) closeModalWithConfirm();
        if (deleteConfirmId) setDeleteConfirmId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showModal, isFormDirty, deleteConfirmId]);

  const validateForm = () => {
    const errors: Record<string, string> = {};
    if (!formData.employeeId) {
      errors.employeeId = 'Please select the employee.';
    }
    if (!formData.lastWorkingDate) {
      errors.lastWorkingDate = 'Please select the last working date.';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) return;

    try {
      addFullAndFinalSettlement({
        employeeId: formData.employeeId,
        employeeName: formData.employeeName,
        exitId: formData.exitId,
        lastWorkingDate: formData.lastWorkingDate,
        pendingSalaryDays: Number(formData.pendingSalaryDays),
        pendingSalaryAmount: Number(formData.pendingSalaryAmount),
        leaveEncashmentDays: Number(formData.leaveEncashmentDays),
        leaveEncashmentAmount: Number(formData.leaveEncashmentAmount),
        bonusIncentive: Number(formData.bonusIncentive),
        overtimeAmount: Number(formData.overtimeAmount),
        reimbursementsAmount: Number(formData.reimbursementsAmount),
        advanceRecovery: Number(formData.advanceRecovery),
        loanRecovery: Number(formData.loanRecovery),
        noticePeriodRecovery: Number(formData.noticePeriodRecovery),
        otherDeductions: Number(formData.otherDeductions),
        netFinalPayable: netPayable,
        settlementDate: new Date().toISOString().split('T')[0],
        paymentStatus: 'Pending Accounting Clearance',
      });

      setShowModal(false);
      setFormData(initialFormState);
      setFormErrors({});
      setSuccessToast(`F&F settlement calculated successfully for ${formData.employeeName} (Net: ₹${netPayable.toLocaleString()}).`);
      setTimeout(() => loadSettlements(), 600);
      setTimeout(() => setSuccessToast(null), 4000);
    } catch (err) {
      console.error('Failed to create settlement:', err);
      setLoadError('The settlement details could not be loaded. Please refresh the page and try again.');
    }
  };

  const executeDelete = () => {
    if (!deleteConfirmId) return;
    deleteFullAndFinalSettlement(deleteConfirmId);
    setLiveRows((prev) => (prev ? prev.filter((x) => x.id !== deleteConfirmId) : prev));
    setSuccessToast(`Settlement record ${deleteConfirmId} deleted successfully.`);
    setDeleteConfirmId(null);
    setTimeout(() => setSuccessToast(null), 4000);
  };

  const handleRefresh = async () => {
    setIsLoading(true);
    setLoadError(null);
    await loadSettlements();
    setIsLoading(false);
  };

  const allSettlements = liveRows ?? fullAndFinalSettlements ?? [];

  // Filtered settlements list
  const filteredSettlements = useMemo(() => {
    return allSettlements.filter((s) => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        s.employeeName.toLowerCase().includes(q) ||
        s.employeeId.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        (s.exitId && s.exitId.toLowerCase().includes(q));

      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'pending' && (s.paymentStatus === 'Pending Accounting Clearance' || s.paymentStatus === 'Cleared - Posted to Accounts')) ||
        (statusFilter === 'paid' && s.paymentStatus === 'Paid') ||
        (statusFilter === 'hold' && s.paymentStatus === 'Hold');

      return matchesSearch && matchesStatus;
    });
  }, [allSettlements, searchTerm, statusFilter]);

  // Summary Metrics
  const totalSettlementCount = allSettlements.length;
  const pendingAmount = allSettlements
    .filter((s) => s.paymentStatus !== 'Paid')
    .reduce((sum, s) => sum + Number(s.netFinalPayable || 0), 0);
  const paidAmount = allSettlements
    .filter((s) => s.paymentStatus === 'Paid')
    .reduce((sum, s) => sum + Number(s.netFinalPayable || 0), 0);

  return (
    <div className="p-6 space-y-6 bg-[color:var(--crm-bg-app)] min-h-screen text-[color:var(--crm-text-primary)]">
      {/* Toast Notification */}
      {successToast && (
        <div className="fixed top-6 right-6 z-50 bg-emerald-600 text-white px-5 py-3 rounded-xl shadow-xl flex items-center gap-3 animate-in fade-in slide-in-from-top-4 duration-300">
          <CheckCircle2 className="w-5 h-5 text-emerald-100" />
          <span className="font-semibold text-sm">{successToast}</span>
        </div>
      )}

      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[color:var(--crm-border-default)] pb-5">
        <div>
          <h1 className="text-2xl font-extrabold text-[color:var(--crm-text-primary)] tracking-tight flex items-center gap-2.5">
            <div className="p-2 bg-emerald-500/10 rounded-lg text-emerald-600">
              <Calculator className="w-6 h-6" />
            </div>
            Full & Final (F&F) Settlement Engine
          </h1>
          <p className="text-sm text-[color:var(--crm-text-secondary)] mt-1">
            Automated Exit Settlement: Unpaid Salary + Leave Encashment + Expenses - Advance/Loan Recoveries → Accounting Posting
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleRefresh}
            className="flex items-center gap-1.5 px-3 py-2 bg-white border border-[color:var(--crm-border-default)] hover:bg-[#F5EFEB] text-[color:var(--crm-text-secondary)] font-semibold text-xs rounded-lg transition shadow-sm"
            title="Reload settlement records"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={() => {
              setFormData(initialFormState);
              setFormErrors({});
              setFormLoadError(null);
              setShowModal(true);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-semibold text-sm rounded-lg shadow-md transition"
          >
            <Plus className="w-4 h-4" /> Create F&F Calculation
          </button>
        </div>
      </div>

      {/* Fallback Error Banner */}
      {loadError && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between gap-3 text-rose-800 text-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            onClick={handleRefresh}
            className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs rounded-lg transition"
          >
            Retry
          </button>
        </div>
      )}

      {/* Metric Cards Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-[color:var(--crm-border-default)] p-4 rounded-xl shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-[color:var(--crm-text-secondary)] uppercase tracking-wider block">
              Total Settlements
            </span>
            <span className="text-2xl font-black text-[color:var(--crm-text-primary)]">
              {totalSettlementCount}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-crm-brand-50 flex items-center justify-center text-crm-brand-700">
            <Calculator className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[color:var(--crm-border-default)] p-4 rounded-xl shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-[color:var(--crm-text-secondary)] uppercase tracking-wider block">
              Pending Clearance
            </span>
            <span className="text-2xl font-black text-amber-700">
              ₹{pendingAmount.toLocaleString()}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-crm-brand-50 flex items-center justify-center text-crm-brand-700">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[color:var(--crm-border-default)] p-4 rounded-xl shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-[color:var(--crm-text-secondary)] uppercase tracking-wider block">
              Paid / Cleared
            </span>
            <span className="text-2xl font-black text-emerald-700">
              ₹{paidAmount.toLocaleString()}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-crm-brand-50 flex items-center justify-center text-crm-brand-700">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[color:var(--crm-border-default)] p-4 rounded-xl shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-[color:var(--crm-text-secondary)] uppercase tracking-wider block">
              Resigned Staff Pool
            </span>
            <span className="text-2xl font-black text-blue-700">
              {employeeExits.length} Exits Logged
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-crm-brand-50 flex items-center justify-center text-crm-brand-700">
            <Landmark className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Accounting Integration Info Banner */}
      <div className="p-3.5 bg-emerald-50/60 border border-emerald-200/80 rounded-xl flex items-center gap-3 text-xs text-emerald-950">
        <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
        <div>
          <strong>Accounting Source of Truth Integration:</strong> HR performs statutory F&F audit calculations, and final clearance posts directly to the Accounting journal vouchers. Selecting an employee from the dropdown automatically synchronizes exit records, pending recoveries, and statutory dues.
        </div>
      </div>

      {/* Search & Status Filters */}
      <div className="bg-white border border-[color:var(--crm-border-default)] rounded-xl p-3.5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-[color:var(--crm-text-tertiary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by Employee, Exit ID, Voucher..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg text-xs text-[color:var(--crm-text-primary)] focus:outline-none focus:border-emerald-600 focus:bg-white transition"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          {['all', 'pending', 'paid', 'hold'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition ${
                statusFilter === st
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'bg-[color:var(--crm-bg-app)] text-[color:var(--crm-text-secondary)] hover:bg-[color:var(--crm-border-default)]'
              }`}
            >
              {st === 'all' ? 'All Status' : st === 'pending' ? 'Pending Accounting Clearance' : st}
            </button>
          ))}
        </div>
      </div>

      {/* Settlements List */}
      {isLoading ? (
        <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-12 text-center">
          <UmaLoader variant="block" />
        </div>
      ) : filteredSettlements.length === 0 ? (
        <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-12 text-center space-y-3 shadow-sm">
          <Calculator className="w-12 h-12 text-[color:var(--crm-text-tertiary)] mx-auto" />
          <h3 className="text-base font-bold text-[color:var(--crm-text-primary)]">No Full & Final Settlements Found</h3>
          <p className="text-xs text-[color:var(--crm-text-secondary)] max-w-md mx-auto">
            {searchTerm || statusFilter !== 'all'
              ? 'No settlement records match your search filter.'
              : 'Click "Create F&F Calculation" above to calculate and record an employee exit settlement.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredSettlements.map((fnf) => (
            <div
              key={fnf.id}
              className="bg-white border border-[color:var(--crm-border-default)] hover:border-emerald-300 rounded-2xl p-5 space-y-4 shadow-sm hover:shadow-md transition duration-200"
            >
              {/* Header Row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E2E7EF]/60 pb-3">
                <div className="flex items-center gap-3">
                  <span className="px-2.5 py-1 bg-emerald-50 text-emerald-800 text-xs font-mono font-bold rounded-md border border-emerald-200">
                    {fnf.id}
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-[color:var(--crm-text-primary)] flex items-center gap-2">
                      {fnf.employeeName}
                      <span className="text-xs font-normal text-[color:var(--crm-text-secondary)]">({fnf.employeeId})</span>
                    </h3>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold ${
                      fnf.paymentStatus === 'Paid'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : fnf.paymentStatus === 'Cleared - Posted to Accounts'
                        ? 'bg-blue-50 text-blue-700 border border-blue-200'
                        : fnf.paymentStatus === 'Hold'
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {fnf.paymentStatus}
                  </span>

                  <button
                    onClick={() => downloadFile(`/full-final-settlements/${fnf.id}/pdf/`, `FNF-${fnf.id}.pdf`).then(() => toast.success(`Downloaded FNF-${fnf.id}.pdf`)).catch((e) => toast.error(e?.message || 'PDF download failed'))}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg cursor-pointer"
                    title="Download Settlement Letter PDF"
                  >
                    <Download className="w-3.5 h-3.5 text-indigo-600" /> PDF
                  </button>

                  {!(fnf as any).accountingVoucherRef && fnf.paymentStatus !== 'Paid' && (
                    <button
                      disabled={busyId === fnf.id}
                      onClick={async () => {
                        setBusyId(fnf.id);
                        try {
                          await request(`/full-final-settlements/${fnf.id}/post-accounting/`, { method: 'POST' });
                          toast.success(`Posted Journal Voucher FNF-${fnf.id} to Accounts!`);
                          await loadSettlements();
                        } catch (e: any) {
                          toast.error(e?.message || 'Failed to post to Accounting.');
                        } finally {
                          setBusyId('');
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      <Landmark className="w-3.5 h-3.5" /> Post to Accounts
                    </button>
                  )}

                  {(fnf as any).accountingVoucherRef && fnf.paymentStatus !== 'Paid' && (
                    <button
                      disabled={busyId === fnf.id}
                      onClick={() => { setPayModalFnf(fnf); setPayRef(''); }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      <Wallet className="w-3.5 h-3.5" /> Mark Paid
                    </button>
                  )}

                  <button
                    onClick={() => setDeleteConfirmId(fnf.id)}
                    className="p-1.5 text-[color:var(--crm-text-secondary)] hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                    title="Delete settlement calculation"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Financial Summary */}
              {(() => {
                const addTotal =
                  Number(fnf.pendingSalaryAmount || 0) +
                  Number(fnf.leaveEncashmentAmount || 0) +
                  Number(fnf.bonusIncentive || 0) +
                  Number(fnf.overtimeAmount || 0) +
                  Number(fnf.reimbursementsAmount || 0);
                const dedTotal =
                  Number(fnf.advanceRecovery || 0) +
                  Number(fnf.loanRecovery || 0) +
                  Number(fnf.noticePeriodRecovery || 0) +
                  Number(fnf.otherDeductions || 0);
                const finalNet = Number(fnf.netFinalPayable || (addTotal - dedTotal));

                return (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3 bg-[color:var(--crm-bg-app)] rounded-xl border border-[color:var(--crm-border-default)] space-y-1 text-xs">
                      <span className="text-[11px] font-bold text-[color:var(--crm-text-secondary)] uppercase block">Total Additions</span>
                      <div className="text-emerald-700 font-bold text-base">₹{addTotal.toLocaleString()}</div>
                      <div className="text-[11px] text-[color:var(--crm-text-secondary)]">
                        Salary: ₹{fnf.pendingSalaryAmount.toLocaleString()} ({fnf.pendingSalaryDays}d) • Leave: ₹{fnf.leaveEncashmentAmount.toLocaleString()}
                      </div>
                    </div>

                    <div className="p-3 bg-[color:var(--crm-bg-app)] rounded-xl border border-[color:var(--crm-border-default)] space-y-1 text-xs">
                      <span className="text-[11px] font-bold text-[color:var(--crm-text-secondary)] uppercase block">Total Deductions</span>
                      <div className="text-rose-700 font-bold text-base">₹{dedTotal.toLocaleString()}</div>
                      <div className="text-[11px] text-[color:var(--crm-text-secondary)]">
                        Advance: ₹{fnf.advanceRecovery.toLocaleString()} • Notice/Other: ₹{(fnf.noticePeriodRecovery + fnf.otherDeductions).toLocaleString()}
                      </div>
                    </div>

                    <div className="p-3 bg-emerald-50/70 rounded-xl border border-emerald-200 space-y-1 text-xs">
                      <span className="text-[11px] font-bold text-emerald-900 uppercase block">Calculated Net Payable</span>
                      <div className="text-emerald-800 font-black text-lg">₹{finalNet.toLocaleString()}</div>
                      <div className="text-[11px] text-emerald-800/80">LWD: {fnf.lastWorkingDate} • Exit Ref: {fnf.exitId || '—'}</div>
                    </div>
                  </div>
                );
              })()}
            </div>
          ))}
        </div>
      )}

      {/* New F&F Calculation Modal */}
      {showModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModalWithConfirm();
          }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl w-full max-w-2xl p-6 space-y-5 shadow-2xl relative my-8"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[color:var(--crm-border-default)] pb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-500/10 rounded-lg text-emerald-600">
                  <Calculator className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[color:var(--crm-text-primary)]">New Full & Final Settlement</h2>
                  <p className="text-xs text-[color:var(--crm-text-secondary)]">
                    Select employee from the dropdown to auto-link exit data & calculate final settlement
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModalWithConfirm}
                className="text-[color:var(--crm-text-secondary)] hover:text-[color:var(--crm-text-primary)] p-1.5 rounded-lg hover:bg-[#F5EFEB] transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Load Error Banner */}
            {formLoadError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{formLoadError}</span>
              </div>
            )}

            {/* Modal Form */}
            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              {/* Employee Selection & Exit Reference */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">
                    Select Employee <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.employeeId}
                    onChange={(e) => handleEmployeeChange(e.target.value)}
                    className={`w-full px-3.5 py-2.5 bg-white border rounded-lg text-xs text-[color:var(--crm-text-primary)] focus:outline-none transition ${
                      formErrors.employeeId
                        ? 'border-rose-400 bg-rose-50/20 focus:border-rose-500'
                        : 'border-[color:var(--crm-border-default)] focus:border-emerald-600'
                    }`}
                  >
                    <option value="">-- Select Resigned / Exited Employee --</option>
                    {availableEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name || `${(emp as any).firstName || ''} ${(emp as any).lastName || ''}`.trim()} ({emp.id} - {emp.department || 'Production'})
                      </option>
                    ))}
                  </select>
                  {formErrors.employeeId && (
                    <p className="text-rose-600 text-[11px] mt-1 flex items-center gap-1 font-medium">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      {formErrors.employeeId}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">
                    Exit Reference / Reason ID
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={formData.exitId || (formLoading ? 'Loading...' : '—')}
                    className="w-full px-3.5 py-2.5 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg text-xs text-[color:var(--crm-text-secondary)] font-mono"
                  />
                </div>
              </div>

              {/* Employee Snapshot when Loaded */}
              {formLoading ? (
                <div className="p-4 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl text-center flex items-center justify-center gap-2 text-xs text-[color:var(--crm-text-secondary)]">
                  <UmaLoader variant="block" /></div>
              ) : formData.employeeId && formData.employeeName ? (
                <div className="p-3 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  <div>
                    <span className="text-[color:var(--crm-text-secondary)] block">Name:</span>
                    <strong className="text-[color:var(--crm-text-primary)]">{formData.employeeName}</strong>
                  </div>
                  <div>
                    <span className="text-[color:var(--crm-text-secondary)] block">Department:</span>
                    <span className="text-[color:var(--crm-text-primary)]">{formData.department}</span>
                  </div>
                  <div>
                    <span className="text-[color:var(--crm-text-secondary)] block">Designation:</span>
                    <span className="text-[color:var(--crm-text-primary)]">{formData.designation}</span>
                  </div>
                  <div>
                    <span className="text-[color:var(--crm-text-secondary)] block">Last Working Date:</span>
                    <span className="text-amber-800 font-semibold">{formData.lastWorkingDate}</span>
                  </div>
                  {calcMeta.dailyRate > 0 && (
                    <div className="col-span-full text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1">
                      Saved Salary Structure: ₹{calcMeta.monthlyGross.toLocaleString('en-IN')}/month ÷ 30 = <b>₹{calcMeta.dailyRate.toLocaleString('en-IN')}/day</b>
                      {calcMeta.note ? ` · ${calcMeta.note}` : ''}
                    </div>
                  )}
                  {calcMeta.dailyRate === 0 && calcMeta.note && (
                    <div className="col-span-full text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
                      {calcMeta.note}
                    </div>
                  )}
                </div>
              ) : null}

              {/* Additions & Recoveries Containers */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Earnings & Additions */}
                <div className="bg-emerald-50/40 p-4 rounded-xl border border-emerald-200/80 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900 border-b border-emerald-200 pb-1.5">
                    <TrendingUp className="w-4 h-4 text-emerald-600" /> Earnings & Additions
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] text-[color:var(--crm-text-secondary)] block">Pending Salary (Days)</label>
                      <NumInput
                        type="number"
                        value={formData.pendingSalaryDays}
                        onChange={(e) => {
                          const d = Number(e.target.value);
                          const amt = Math.round(d * calcMeta.dailyRate);
                          setFormData({ ...formData, pendingSalaryDays: d, pendingSalaryAmount: amt });
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-[color:var(--crm-text-secondary)] block">Pending Salary (₹)</label>
                      <NumInput
                        type="number"
                        value={formData.pendingSalaryAmount}
                        onChange={(e) => setFormData({ ...formData, pendingSalaryAmount: Number(e.target.value) })}
                        className="w-full px-2.5 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded text-xs font-semibold"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] text-[color:var(--crm-text-secondary)] block">Leave Encash. (Days)</label>
                      <NumInput
                        type="number"
                        value={formData.leaveEncashmentDays}
                        onChange={(e) => {
                          const d = Number(e.target.value);
                          const amt = Math.round(d * calcMeta.dailyRate);
                          setFormData({ ...formData, leaveEncashmentDays: d, leaveEncashmentAmount: amt });
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-[color:var(--crm-text-secondary)] block">Leave Encash. (₹)</label>
                      <NumInput
                        type="number"
                        value={formData.leaveEncashmentAmount}
                        onChange={(e) => setFormData({ ...formData, leaveEncashmentAmount: Number(e.target.value) })}
                        className="w-full px-2.5 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded text-xs font-semibold"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] text-[color:var(--crm-text-secondary)] block">Bonus (₹)</label>
                      <NumInput
                        type="number"
                        value={formData.bonusIncentive}
                        onChange={(e) => setFormData({ ...formData, bonusIncentive: Number(e.target.value) })}
                        className="w-full px-2 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-[color:var(--crm-text-secondary)] block">Overtime (₹)</label>
                      <NumInput
                        type="number"
                        value={formData.overtimeAmount}
                        onChange={(e) => setFormData({ ...formData, overtimeAmount: Number(e.target.value) })}
                        className="w-full px-2 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-[color:var(--crm-text-secondary)] block">Expense (₹)</label>
                      <NumInput
                        type="number"
                        value={formData.reimbursementsAmount}
                        onChange={(e) => setFormData({ ...formData, reimbursementsAmount: Number(e.target.value) })}
                        className="w-full px-2 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded text-xs"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-emerald-200/80 flex justify-between font-bold text-xs text-emerald-900">
                    <span>Total Additions:</span>
                    <span>₹{totalEarnings.toLocaleString()}</span>
                  </div>
                </div>

                {/* Recoveries & Deductions */}
                <div className="bg-rose-50/40 p-4 rounded-xl border border-rose-200/80 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-rose-900 border-b border-rose-200 pb-1.5">
                    <TrendingDown className="w-4 h-4 text-rose-600" /> Recoveries & Deductions
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] text-[color:var(--crm-text-secondary)] block">Advance Recovery (₹)</label>
                      <NumInput
                        type="number"
                        value={formData.advanceRecovery}
                        onChange={(e) => setFormData({ ...formData, advanceRecovery: Number(e.target.value) })}
                        className="w-full px-2.5 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-[color:var(--crm-text-secondary)] block">Loan Recovery (₹)</label>
                      <NumInput
                        type="number"
                        value={formData.loanRecovery}
                        onChange={(e) => setFormData({ ...formData, loanRecovery: Number(e.target.value) })}
                        className="w-full px-2.5 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] text-[color:var(--crm-text-secondary)] block">Notice Shortfall (₹)</label>
                      <NumInput
                        type="number"
                        value={formData.noticePeriodRecovery}
                        onChange={(e) => setFormData({ ...formData, noticePeriodRecovery: Number(e.target.value) })}
                        className="w-full px-2.5 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-[color:var(--crm-text-secondary)] block">Other Deductions (₹)</label>
                      <NumInput
                        type="number"
                        value={formData.otherDeductions}
                        onChange={(e) => setFormData({ ...formData, otherDeductions: Number(e.target.value) })}
                        className="w-full px-2.5 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded text-xs"
                      />
                    </div>
                  </div>

                  <div className="pt-8 border-t border-rose-200/80 flex justify-between font-bold text-xs text-rose-900">
                    <span>Total Deductions:</span>
                    <span>-₹{totalDeductions.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              {/* Calculated Net Payable Banner */}
              <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-emerald-900 uppercase block tracking-wider">
                    Calculated Net Payable (Additions - Deductions)
                  </span>
                  <span className="text-[11px] text-emerald-700">
                    Automated statutory exit settlement calculation
                  </span>
                </div>
                <div className="text-2xl font-black text-emerald-700">
                  ₹{netPayable.toLocaleString()}
                </div>
              </div>

              {/* Form Buttons */}
              <div className="pt-4 border-t border-[color:var(--crm-border-default)] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={closeModalWithConfirm}
                  className="px-4 py-2.5 bg-[color:var(--crm-bg-app)] hover:bg-[color:var(--crm-border-default)] text-[color:var(--crm-text-secondary)] font-semibold text-xs rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white font-semibold text-xs rounded-lg shadow-md transition flex items-center gap-2"
                >
                  <Calculator className="w-4 h-4" /> Save F&F Calculation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteConfirmId(null);
          }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center gap-3">
              <div className="p-3 bg-rose-100 text-rose-600 rounded-xl">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[color:var(--crm-text-primary)]">Delete Settlement Record</h3>
                <p className="text-xs text-[color:var(--crm-text-secondary)]">Record ID: {deleteConfirmId}</p>
              </div>
            </div>

            <p className="text-sm text-[color:var(--crm-text-secondary)] leading-relaxed">
              Are you sure you want to delete this settlement calculation record? This action will remove the F&F record from the audit log.
            </p>

            <div className="pt-3 border-t border-[color:var(--crm-border-default)] flex items-center justify-end gap-3 text-xs">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 bg-[color:var(--crm-bg-app)] hover:bg-[color:var(--crm-border-default)] text-[color:var(--crm-text-secondary)] font-semibold rounded-lg transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeDelete}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg shadow transition"
              >
                Yes, Delete Record
              </button>
            </div>
          </div>
        </div>
      )}
      {payModalFnf && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-5 space-y-3 shadow-2xl text-xs">
            <h3 className="text-sm font-bold text-slate-900">Pay F&amp;F — {payModalFnf.employeeName}</h3>
            <p className="text-slate-500">Ref: {payModalFnf.id} · Net ₹{Number(payModalFnf.netFinalPayable || 0).toLocaleString('en-IN')}</p>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Mode</label>
              <select className="w-full px-3 py-2 border border-slate-200 rounded-lg" value={payMode} onChange={(e) => {
                const m = e.target.value;
                setPayMode(m);
                const pick = payAccts.find((a) => (m === 'Cash' ? a.isCash : !a.isCash));
                if (pick) setPayBank(pick.value);
              }}>
                {['Bank Transfer', 'Cheque', 'UPI', 'Cash'].map((m) => <option key={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">{payMode === 'Cash' ? 'Cash Account' : 'Bank Account'}</label>
              <select className="w-full px-3 py-2 border border-slate-200 rounded-lg" value={payBank} onChange={(e) => setPayBank(e.target.value)}>
                {(payAccts.filter((a) => (payMode === 'Cash' ? a.isCash : !a.isCash)).length ? payAccts.filter((a) => (payMode === 'Cash' ? a.isCash : !a.isCash)) : payAccts).map((a) => (
                  <option key={a.value} value={a.value}>{a.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">UTR / Reference</label>
              <input className="w-full px-3 py-2 border border-slate-200 rounded-lg" value={payRef} onChange={(e) => setPayRef(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setPayModalFnf(null)} className="px-3 py-1.5 border border-slate-200 rounded-lg cursor-pointer">Cancel</button>
              <button
                disabled={busyId === payModalFnf.id}
                onClick={async () => {
                  setBusyId(payModalFnf.id);
                  try {
                    await request(`/full-final-settlements/${payModalFnf.id}/mark-paid/`, {
                      method: 'POST',
                      body: JSON.stringify({ paymentMode: payMode, bankLedger: payBank, paymentRef: payRef }),
                    });
                    toast.success(`F&F ${payModalFnf.id} marked Paid from ${payBank}!`);
                    setPayModalFnf(null);
                    await loadSettlements();
                  } catch (e: any) {
                    toast.error(e?.message || 'Could not mark F&F as paid.');
                  } finally {
                    setBusyId('');
                  }
                }}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg cursor-pointer disabled:opacity-50"
              >
                Confirm Payment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
