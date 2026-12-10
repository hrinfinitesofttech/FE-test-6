'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useERP } from '../../../context/ERPContext';
import { MaterialReturn, ReturnCondition, MaterialIssue, MaterialIssueItem } from '../../../types/store';
import { CornerUpLeft, Plus, Search, Cpu, CheckCircle, Printer, X, Eye, AlertCircle } from 'lucide-react';
import { ERPListPageLayout } from '../../../components/ui/ERPListPageLayout';
import { toast } from '../../../context/ToastContext';
import { printContent } from '@/lib/printUtils';
import { NumInput } from '@/components/ui/NumInput';

function MaterialReturnContent() {
  const searchParams = useSearchParams();
  const { currentUser, materialReturns, addMaterialReturn, projectJobs, itemMasters, warehouses, materialIssues } = useERP();

  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedVoucher, setSelectedVoucher] = useState<MaterialReturn | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Form State
  const [jobId, setJobId] = useState('');
  const [woNo, setWoNo] = useState('');
  const [issueNo, setIssueNo] = useState('');
  const [itemId, setItemId] = useState('');
  const [returnQty, setReturnQty] = useState<number | string>(1);
  const [condition, setCondition] = useState<ReturnCondition>('Usable');
  const [returnedBy, setReturnedBy] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [remarks, setRemarks] = useState('');

  // Sync warehouseId when warehouses load asynchronously
  useEffect(() => {
    if (warehouses.length > 0 && (!warehouseId || !warehouses.some((w) => w.id === warehouseId))) {
      setWarehouseId(warehouses[0].id);
    }
  }, [warehouses, warehouseId]);

  // Handle URL Query Params (?jobNumber=...)
  useEffect(() => {
    const paramJob = searchParams.get('jobNumber');
    if (paramJob) {
      setJobId(paramJob);
      const issues = materialIssues.filter(
        (m: MaterialIssue) =>
          m.jobId === paramJob ||
          (m as any).jobNumber === paramJob ||
          (m as any).job_number === paramJob
      );
      if (issues.length > 0) {
        setIssueNo(issues[0].issueNumber);
        setWoNo(issues[0].workOrderNumber || (issues[0] as any).work_order_number || '');
        const itm = issues[0].items?.[0];
        if (itm) {
          setItemId(itm.itemId || itm.id || '');
          const maxQ = Number(itm.issuedQuantity || itm.requiredQuantity || (itm as any).quantity || 1);
          setReturnQty(maxQ >= 1 ? Math.min(10, maxQ) : maxQ);
        }
      }
      setIsModalOpen(true);
    }
  }, [searchParams, materialIssues]);

  // Find matching job object
  const selectedJob = useMemo(() => {
    return projectJobs.find((j) => j.jobNumber === jobId || j.id === jobId) || projectJobs[0];
  }, [projectJobs, jobId]);

  // Find material issues for this job
  const jobIssues = useMemo(() => {
    if (!jobId) return [];
    return materialIssues.filter(
      (m: MaterialIssue) =>
        m.jobId === jobId ||
        (m as any).jobNumber === jobId ||
        (m as any).job_number === jobId ||
        m.jobId === selectedJob?.jobNumber ||
        m.jobId === selectedJob?.id
    );
  }, [materialIssues, jobId, selectedJob]);

  const alreadyReturned = (issueNumber: string, code: string) =>
    (materialReturns || [])
      .filter((r: any) => (r.materialIssueNumber || r.material_issue_number) === issueNumber)
      .flatMap((r: any) => r.items || [])
      .filter((x: any) => (x.itemCode || x.itemId) === code)
      .reduce((a: number, x: any) => a + Number(x.returnQuantity || x.returnQty || 0), 0);

  // Available issued items for this job / selected issue
  const issuedItemsList = useMemo(() => {
    const items: Array<{
      itemId: string;
      itemCode: string;
      itemName: string;
      uom: string;
      issuedQty: number;
      unitPrice: number;
      issueNumber?: string;
    }> = [];
    const seen = new Set<string>();

    const targetIssues = issueNo ? jobIssues.filter((iss) => iss.issueNumber === issueNo) : jobIssues;
    const issuesToScan = targetIssues.length > 0 ? targetIssues : jobIssues;

    issuesToScan.forEach((issue) => {
      (issue.items || []).forEach((it: MaterialIssueItem) => {
        const idKey = it.itemId || it.itemCode || it.id;
        if (!seen.has(idKey)) {
          seen.add(idKey);
          items.push({
            itemId: it.itemId || it.id || idKey,
            itemCode: it.itemCode || '',
            itemName: it.itemName || it.itemCode || '',
            uom: it.uom || 'Kg',
            // what can still come back: issued on this slip minus what was already returned against it
            issuedQty: Math.max(0, Number(it.issuedQuantity || (it as any).quantity || 0) - alreadyReturned(issue.issueNumber, it.itemCode || it.itemId)),
            unitPrice: Number(it.unitPrice || 0),
            issueNumber: issue.issueNumber,
          });
        }
      });
    });

    // Only material that was issued can come back (there is no fallback to the whole item list any more)
    return items;
  }, [issueNo, jobIssues, materialReturns]);

  // Keep itemId and issueNo valid
  useEffect(() => {
    if (issuedItemsList.length > 0 && (!itemId || !issuedItemsList.some((i) => i.itemId === itemId))) {
      const firstItem = issuedItemsList[0];
      setItemId(firstItem.itemId);
      const maxQ = Number(firstItem.issuedQty || 1);
      setReturnQty((prev) => {
        const current = Number(prev) || 0;
        if (current <= 0 || current > maxQ) {
          return maxQ >= 1 ? Math.min(10, maxQ) : maxQ;
        }
        return current;
      });
    }
    if (jobIssues.length > 0 && !issueNo) {
      setIssueNo(jobIssues[0].issueNumber);
      setWoNo(jobIssues[0].workOrderNumber || (jobIssues[0] as any).work_order_number || '');
    }
  }, [issuedItemsList, jobIssues, itemId, issueNo]);

  const selectedItem = useMemo(() => {
    return issuedItemsList.find((i) => i.itemId === itemId) || issuedItemsList[0];
  }, [issuedItemsList, itemId]);

  const selectedWh = useMemo(() => {
    return warehouses.find((w) => w.id === warehouseId) || warehouses[0];
  }, [warehouses, warehouseId]);

  // Open modal with smart pre-population
  const handleOpenModal = () => {
    const activeJob = projectJobs.find((j) => j.jobNumber === jobId || j.id === jobId) || projectJobs[0];
    const targetJobNumber = activeJob?.jobNumber || activeJob?.id || '';
    setJobId(targetJobNumber);

    const issuesForJob = materialIssues.filter(
      (m: MaterialIssue) =>
        m.jobId === targetJobNumber ||
        (m as any).jobNumber === targetJobNumber ||
        (m as any).job_number === targetJobNumber
    );

    let currentItemIssuedQty = 100;
    if (issuesForJob.length > 0) {
      const firstIssue = issuesForJob[0];
      setIssueNo(firstIssue.issueNumber);
      setWoNo(firstIssue.workOrderNumber || (firstIssue as any).work_order_number || '');
      const firstItm = firstIssue.items?.[0];
      if (firstItm) {
        setItemId(firstItm.itemId || firstItm.id || '');
        currentItemIssuedQty = Number(
          firstItm.issuedQuantity || firstItm.requiredQuantity || (firstItm as any).quantity || 100
        );
      }
    } else {
      setIssueNo('');
      setWoNo('');
      if (itemMasters.length > 0) {
        setItemId(itemMasters[0].id);
        currentItemIssuedQty = 250;
      }
    }

    const initialQty = currentItemIssuedQty >= 1 ? Math.min(10, currentItemIssuedQty) : currentItemIssuedQty;
    setReturnQty(initialQty);

    if (warehouses.length > 0 && !warehouseId) {
      setWarehouseId(warehouses[0].id);
    }

    setIsModalOpen(true);
  };

  // Job selection change
  const handleJobChange = (newJobId: string) => {
    setJobId(newJobId);
    const issuesForJob = materialIssues.filter(
      (m: MaterialIssue) =>
        m.jobId === newJobId ||
        (m as any).jobNumber === newJobId ||
        (m as any).job_number === newJobId
    );
    if (issuesForJob.length > 0) {
      const firstIssue = issuesForJob[0];
      setIssueNo(firstIssue.issueNumber);
      setWoNo(firstIssue.workOrderNumber || (firstIssue as any).work_order_number || '');
      const firstItm = firstIssue.items?.[0];
      if (firstItm) {
        setItemId(firstItm.itemId || firstItm.id || '');
        const maxQ = Number(
          firstItm.issuedQuantity || firstItm.requiredQuantity || (firstItm as any).quantity || 100
        );
        setReturnQty(maxQ >= 1 ? Math.min(10, maxQ) : maxQ);
      }
    } else {
      setIssueNo('');
      setWoNo('');
      if (itemMasters.length > 0) {
        setItemId(itemMasters[0].id);
        setReturnQty(10);
      }
    }
  };

  // Issue selection change
  const handleIssueChange = (newIssueNo: string) => {
    setIssueNo(newIssueNo);
    const matchingIssue = jobIssues.find((iss) => iss.issueNumber === newIssueNo);
    if (matchingIssue) {
      setWoNo(matchingIssue.workOrderNumber || (matchingIssue as any).work_order_number || '');
      const firstItm = matchingIssue.items?.[0];
      if (firstItm) {
        setItemId(firstItm.itemId || firstItm.id || '');
        const maxQ = Number(
          firstItm.issuedQuantity || firstItm.requiredQuantity || (firstItm as any).quantity || 100
        );
        setReturnQty(maxQ >= 1 ? Math.min(10, maxQ) : maxQ);
      }
    }
  };

  // Item selection change
  const handleItemChange = (newItemId: string) => {
    setItemId(newItemId);
    const itm = issuedItemsList.find((i) => i.itemId === newItemId);
    if (itm) {
      const maxQ = Number(itm.issuedQty || 100);
      setReturnQty((prev) => {
        const current = Number(prev) || 0;
        if (current <= 0 || current > maxQ) {
          return maxQ >= 1 ? Math.min(10, maxQ) : maxQ;
        }
        return current;
      });
    }
  };

  // Validation states
  const numReturnQty = Number(returnQty) || 0;
  const maxIssued = Number(selectedItem?.issuedQty || 0);
  const isOverLimit = maxIssued > 0 && numReturnQty > maxIssued;
  const isZeroOrNegative = numReturnQty <= 0;
  const isSubmitDisabled = isSubmitting || isOverLimit || isZeroOrNegative;

  const filtered = useMemo(() => {
    return materialReturns.filter((r) => {
      const term = searchTerm.toLowerCase().trim();
      if (!term) return true;
      const rNo = (r.returnNumber || (r as any).return_number || '').toLowerCase();
      const jId = (r.jobId || (r as any).job_number || (r as any).jobNumber || '').toLowerCase();
      const retBy = (r.returnedBy || (r as any).returned_by || '').toLowerCase();
      const whName = (r.warehouseName || (r as any).warehouse_name || '').toLowerCase();
      return rNo.includes(term) || jId.includes(term) || retBy.includes(term) || whName.includes(term);
    });
  }, [materialReturns, searchTerm]);

  const columns = [
    {
      key: 'returnNumber',
      header: 'RETURN SLIP NO',
      isCodeLink: true,
      onCodeClick: (r: MaterialReturn) => setSelectedVoucher(r),
      cell: (r: MaterialReturn) => {
        const retNo = r.returnNumber || (r as any).return_number || r.id;
        const retDate = r.returnDate || (r as any).return_date || new Date().toISOString().split('T')[0];
        return (
          <div>
            <div className="font-semibold text-[color:var(--crm-brand-600)] hover:underline cursor-pointer">{retNo}</div>
            <div className="text-[11px] text-gray-400">{retDate}</div>
          </div>
        );
      },
    },
    {
      key: 'jobId',
      header: 'JOB / ISSUE SLIP',
      cell: (r: MaterialReturn) => {
        const jobCode = r.jobId || (r as any).job_number || (r as any).jobNumber || '—';
        const issueSlip = r.materialIssueNumber || (r as any).material_issue_number || '—';
        return (
          <div>
            <div className="font-semibold text-gray-800 flex items-center gap-1">
              <Cpu className="w-3.5 h-3.5 text-[color:var(--crm-brand-600)]" />
              {jobCode}
            </div>
            <div className="text-[11px] text-gray-400">Issue: {issueSlip}</div>
          </div>
        );
      },
    },
    {
      key: 'returnedBy',
      header: 'RETURNED BY',
      cell: (r: MaterialReturn) => (
        <span className="font-medium text-gray-800">{r.returnedBy || (r as any).returned_by || '—'}</span>
      ),
    },
    {
      key: 'warehouseName',
      header: 'RECEIVING WAREHOUSE',
      cell: (r: MaterialReturn) => (
        <span className="text-gray-600">{r.warehouseName || (r as any).warehouse_name || 'Raw Material Yard'}</span>
      ),
    },
    {
      key: 'totalReturnValue',
      header: 'RETURN VALUE (₹)',
      cell: (r: MaterialReturn) => {
        const retVal = Number(r.totalReturnValue ?? (r as any).total_return_value ?? 0);
        return (
          <span className="font-mono font-semibold text-emerald-700">
            ₹{retVal.toLocaleString('en-IN')}
          </span>
        );
      },
    },
    {
      key: 'condition',
      header: 'CONDITION',
      cell: (r: MaterialReturn) => {
        const firstItem = r.items?.[0];
        const cond = firstItem?.condition || 'Usable';
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
            {cond}
          </span>
        );
      },
    },
    {
      key: 'receivedBy',
      header: 'STORE RECEIVER',
      cell: (r: MaterialReturn) => (
        <span className="text-gray-600">{r.receivedBy || (r as any).received_by || 'Store Incharge'}</span>
      ),
    },
    {
      key: 'actions',
      header: 'ACTION',
      cell: (r: MaterialReturn) => (
        <button
          onClick={() => setSelectedVoucher(r)}
          className="p-1 hover:bg-purple-50 rounded text-gray-500 hover:text-[color:var(--crm-brand-600)] transition cursor-pointer"
          title="View Official Return Slip"
        >
          <Eye className="w-4 h-4" />
        </button>
      ),
    },
  ];

  const handleExport = () => {
    if (materialReturns.length === 0) return;
    const headers = ['Return No', 'Date', 'Project No', 'Issue No', 'Returned By', 'Warehouse', 'Value (INR)', 'Receiver'];
    const rows = materialReturns.map((r) => [
      r.returnNumber || (r as any).return_number || r.id,
      r.returnDate || '',
      r.projectId || r.jobId || '',
      r.materialIssueNumber || '',
      `"${r.returnedBy || ''}"`,
      `"${r.warehouseName || ''}"`,
      Number(r.totalReturnValue || 0),
      `"${r.receivedBy || ''}"`,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `material_returns_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem || !selectedWh) {
      toast.warning(issuedItemsList.length ? 'Please select the item and the receiving warehouse.' : 'No material was issued for this job, so nothing can be returned.');
      return;
    }
    if (!(Number(selectedItem.issuedQty) > 0)) {
      toast.warning(`Everything issued of ${selectedItem.itemName} on ${selectedItem.issueNumber || issueNo} has already been returned.`);
      return;
    }

    if (numReturnQty <= 0) {
      toast.warning('Please enter a valid return quantity greater than 0.');
      return;
    }

    const issuedQty = Number(selectedItem.issuedQty) || 0;
    if (numReturnQty > issuedQty) {
      toast.warning(
        `Invalid Return Quantity: Return quantity (${numReturnQty} ${selectedItem.uom}) cannot exceed issued quantity (${issuedQty} ${selectedItem.uom}). Please enter ${issuedQty} or less.`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const unitPrice = Number(selectedItem.unitPrice) || 0;
      const calculatedValue = numReturnQty * unitPrice;
      const usedQty = Math.max(0, issuedQty - numReturnQty);

      const createdRet = await addMaterialReturn({
        returnDate: new Date().toISOString().split('T')[0],
        projectId: selectedJob?.id || '',
        jobId: selectedJob?.jobNumber || jobId,
        workOrderNumber: woNo || '',
        materialIssueNumber: selectedItem.issueNumber || issueNo,
        warehouseId: selectedWh.id,
        warehouseName: selectedWh.warehouseName,
        returnedBy: returnedBy.trim(),
        receivedBy: currentUser?.name || '',
        totalReturnValue: calculatedValue,
        remarks: remarks || `Returned ${numReturnQty} ${selectedItem.uom} ${condition} material back to store stock`,
        items: [
          {
            id: `ret-item-${Date.now().toString().slice(-4)}`,
            returnId: '',
            itemId: selectedItem.itemId,
            itemCode: selectedItem.itemCode,
            itemName: selectedItem.itemName,
            issuedQuantity: issuedQty,
            usedQuantity: usedQty,
            returnQuantity: numReturnQty,
            uom: selectedItem.uom,
            condition,
            unitPrice,
            totalReturnValue: calculatedValue,
            locationCode: '',
            remarks: remarks || '',
          },
        ],
      });

      const retNumber = (createdRet as any)?.returnNumber || `RET-${new Date().getFullYear()}`;
      toast.success(
        `Material Return Slip ${retNumber} created successfully! ${numReturnQty} ${selectedItem.uom} of ${selectedItem.itemName} inwarded back to ${selectedWh.warehouseName}.`
      );
      setSuccessMessage(
        `Material Return Slip ${retNumber} created successfully! ${numReturnQty} ${selectedItem.uom} of ${selectedItem.itemName} inwarded back to ${selectedWh.warehouseName}.`
      );
      setIsModalOpen(false);
    } catch (err: any) {
      console.error('Error creating material return:', err);
      toast.error(err?.message || 'Material return not saved');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Success Banner */}
      {successMessage && (
        <div className="flex items-center justify-between p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 shadow-sm animate-in fade-in">
          <div className="flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="text-xs font-bold">{successMessage}</span>
          </div>
          <button
            onClick={() => setSuccessMessage(null)}
            className="p-1 text-emerald-700 hover:text-emerald-900 rounded-lg hover:bg-emerald-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <ERPListPageLayout<MaterialReturn>
        breadcrumbs={['DASHBOARD', 'STORE', 'MATERIAL RETURNS']}
        columns={columns}
        data={materialReturns}
        addNewLabel="+ Return Material / Offcut"
        onAddNew={handleOpenModal}
        onExport={handleExport}
        searchPlaceholder="Search return slip #, project #, returned by..."
      />

      {/* Add Return Slip Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl text-xs max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[color:var(--crm-border-default)] pb-3">
              <div>
                <h2 className="text-base font-black text-[color:var(--crm-text-primary)] flex items-center gap-2">
                  <CornerUpLeft className="w-5 h-5 text-crm-brand-600" />
                  Return Material & Offcuts to Store
                </h2>
                <p className="text-[11px] text-[color:var(--crm-text-secondary)]">
                  Re-inwards unconsumed raw materials back into warehouse stock
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-[#68789E] hover:text-[color:var(--crm-text-primary)] text-base p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* Project selection */}
              <div>
                <label className="block text-[color:var(--crm-text-secondary)] font-bold mb-1">Target Project *</label>
                <select
                  value={jobId}
                  onChange={(e) => handleJobChange(e.target.value)}
                  className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2 text-[color:var(--crm-text-primary)] font-mono font-bold"
                  required
                >
                  <option value="">-- Select Target Project --</option>
                  {projectJobs.map((j) => (
                    <option key={j.id} value={j.jobNumber}>
                      {j.jobNumber} — {j.customerName ? `[${j.customerName}] ` : ''}
                      {j.productName}
                    </option>
                  ))}
                </select>
              </div>

              {/* Material Issue Slip Reference */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-bold mb-1">Material Issue Ref</label>
                  {jobIssues.length > 0 ? (
                    <select
                      value={issueNo}
                      onChange={(e) => handleIssueChange(e.target.value)}
                      className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2 text-[color:var(--crm-text-primary)] font-mono"
                    >
                      <option value="">-- Select --</option>
                      {jobIssues.map((iss) => (
                        <option key={iss.id} value={iss.issueNumber}>
                          {iss.issueNumber} ({iss.items?.length || 1} items)
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      placeholder="e.g. ISS-2026-0012"
                      value={issueNo}
                      onChange={(e) => setIssueNo(e.target.value)}
                      className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2 text-[color:var(--crm-text-primary)] font-mono"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-bold mb-1">Work Order Ref</label>
                  <input
                    type="text"
                    placeholder="e.g. WO-2026-0001"
                    value={woNo}
                    onChange={(e) => setWoNo(e.target.value)}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2 text-[color:var(--crm-text-primary)] font-mono"
                  />
                </div>
              </div>

              {/* Item Selection from Actual Issued Items */}
              <div>
                <label className="block text-[color:var(--crm-text-secondary)] font-bold mb-1">Select Item to Return *</label>
                <select
                  value={itemId}
                  onChange={(e) => handleItemChange(e.target.value)}
                  className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2 text-[color:var(--crm-text-primary)] font-bold"
                  required
                >
                  <option value="">-- Select Item to Return --</option>
                  {issuedItemsList.map((i) => (
                    <option key={i.itemId} value={i.itemId}>
                      {i.itemCode} - {i.itemName} (Issued: {i.issuedQty} {i.uom})
                    </option>
                  ))}
                </select>
              </div>

              {/* Return Condition & Receiving Warehouse */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-bold mb-1">Return Condition *</label>
                  <select
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as ReturnCondition)}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2 text-[color:var(--crm-text-primary)] font-semibold"
                  >
                    <option value="Usable">Usable Full Material (100% Inward)</option>
                    <option value="Reusable">Reusable Offcut (Plate / Pipe Nipple)</option>
                    <option value="Damaged">Damaged / Needs Straightening</option>
                    <option value="Scrap">Scrap Yard Disposition</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-bold mb-1">Receiving Warehouse *</label>
                  <select
                    value={warehouseId}
                    onChange={(e) => setWarehouseId(e.target.value)}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2 text-[color:var(--crm-text-primary)] font-semibold"
                    required
                  >
                    <option value="">-- Select Receiving Warehouse --</option>
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.warehouseName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Quantity & Returned By */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[color:var(--crm-text-secondary)] font-bold">
                      Return Quantity ({selectedItem?.uom || 'Kg'}) *
                    </label>
                    {maxIssued > 0 && (
                      <button
                        type="button"
                        onClick={() => setReturnQty(maxIssued)}
                        className="text-[10px] font-bold text-[color:var(--crm-brand-700)] hover:underline cursor-pointer bg-amber-50 hover:bg-amber-100 px-2 py-0.5 rounded border border-amber-200 transition"
                      >
                        Max: {maxIssued} {selectedItem?.uom} [Fill Max]
                      </button>
                    )}
                  </div>
                  <NumInput
                    type="number"
                    required
                    min="0.01"
                    max={maxIssued > 0 ? maxIssued : undefined}
                    step="any"
                    value={returnQty}
                    onChange={(e) => setReturnQty(e.target.value === '' ? '' : Number(e.target.value))}
                    className={`w-full bg-[color:var(--crm-bg-app)] border rounded-xl px-3 py-2 text-[color:var(--crm-brand-700)] font-black text-sm font-mono focus:outline-hidden ${
                      isOverLimit
                        ? 'border-red-500 bg-red-50/40 text-red-700 focus:border-red-600'
                        : 'border-[color:var(--crm-border-default)] focus:border-[color:var(--crm-brand-700)]'
                    }`}
                  />
                  {isOverLimit ? (
                    <div className="flex items-center gap-1.5 p-2 bg-red-50 border border-red-200 rounded-lg text-red-700 text-[11px] font-semibold mt-1.5 animate-in fade-in">
                      <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                      <span>
                        Cannot exceed issued quantity ({maxIssued} {selectedItem?.uom}). Click &quot;Fill Max&quot; or enter {maxIssued} or less.
                      </span>
                    </div>
                  ) : (
                    selectedItem && (
                      <div className="text-[10px] text-[color:var(--crm-text-secondary)] mt-1 flex items-center justify-between">
                        <span>Rate: ₹{selectedItem.unitPrice || 185}/{selectedItem.uom || 'uom'}</span>
                        <span className="font-semibold text-emerald-800">
                          Est Value: ₹{(numReturnQty * (selectedItem.unitPrice || 185)).toLocaleString('en-IN')}
                        </span>
                      </div>
                    )
                  )}
                </div>
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-bold mb-1">Returned By (Supervisor) *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Raju Prajapati (Shop Floor Supervisor)"
                    value={returnedBy}
                    onChange={(e) => setReturnedBy(e.target.value)}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2 text-[color:var(--crm-text-primary)] font-semibold"
                  />
                </div>
              </div>

              {/* Remarks */}
              <div>
                <label className="block text-[color:var(--crm-text-secondary)] font-bold mb-1">Remarks / Offcut Description</label>
                <textarea
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="e.g. Shell plate offcut 1200mm x 800mm x 25mm thickness marked with heat no"
                  className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2 text-[color:var(--crm-text-primary)]"
                />
              </div>

              {/* Action buttons */}
              <div className="flex justify-end gap-2 pt-3 border-t border-[color:var(--crm-border-default)]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[color:var(--crm-bg-app)] text-[color:var(--crm-text-secondary)] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitDisabled}
                  className={`px-5 py-2.5 rounded-xl text-white font-bold shadow-xs transition active:scale-95 flex items-center gap-1.5 ${
                    isSubmitDisabled
                      ? 'bg-stone-400 cursor-not-allowed opacity-70'
                      : 'bg-[color:var(--crm-brand-700)] hover:bg-crm-brand-800 cursor-pointer'
                  }`}
                >
                  {isSubmitting ? (
                    <>
                      <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Saving Material Return...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle className="w-4 h-4" />
                      <span>Confirm Inward to Store Stock</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Official Voucher Preview Modal */}
      {selectedVoucher && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div id="printable-material-return-slip" className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[color:var(--crm-border-default)] pb-3">
              <div>
                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-mono text-[10px] font-bold">
                  OFFICIAL MATERIAL RETURN SLIP
                </span>
                <h3 className="text-xl font-black text-[color:var(--crm-brand-700)] font-mono mt-1">
                  {selectedVoucher.returnNumber || selectedVoucher.id}
                </h3>
              </div>
              <button
                onClick={() => setSelectedVoucher(null)}
                className="p-1 rounded-lg text-[#68789E] hover:bg-[color:var(--crm-bg-app)] cursor-pointer print:hidden"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[color:var(--crm-bg-app)] p-4 rounded-xl border border-[color:var(--crm-border-default)] space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[color:var(--crm-text-secondary)]">Job Number:</span>
                <span className="font-mono font-bold text-[color:var(--crm-text-primary)]">{selectedVoucher.jobId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[color:var(--crm-text-secondary)]">Material Issue Ref:</span>
                <span className="font-mono font-bold text-[color:var(--crm-brand-700)]">{selectedVoucher.materialIssueNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[color:var(--crm-text-secondary)]">Warehouse Credited:</span>
                <span className="font-semibold text-[color:var(--crm-text-primary)]">{selectedVoucher.warehouseName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[color:var(--crm-text-secondary)]">Returned By:</span>
                <span className="font-bold text-[color:var(--crm-text-primary)]">{selectedVoucher.returnedBy}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[color:var(--crm-text-secondary)]">Store Receiver:</span>
                <span className="font-bold text-[color:var(--crm-text-primary)]">{selectedVoucher.receivedBy}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[color:var(--crm-border-default)]">
                <span className="font-bold text-[color:var(--crm-text-primary)]">Returned Value Inwarded:</span>
                <span className="font-mono font-black text-emerald-800 text-base">
                  ₹{Number(selectedVoucher.totalReturnValue || 0).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 print:hidden">
              <button
                onClick={() => printContent('printable-material-return-slip', { title: selectedVoucher ? `Material_Return_${selectedVoucher.returnNumber}` : 'Material_Return_Slip' })}
                className="px-4 py-2 rounded-xl bg-[color:var(--crm-bg-app)] hover:bg-[color:var(--crm-surface-subtle)] text-[color:var(--crm-text-primary)] text-xs font-bold border border-[color:var(--crm-border-default)] flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4 text-[color:var(--crm-brand-700)]" />
                <span>Print Return Slip</span>
              </button>
              <button
                onClick={() => setSelectedVoucher(null)}
                className="px-4 py-2 rounded-xl bg-[color:var(--crm-brand-700)] hover:bg-crm-brand-800 text-white text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function MaterialReturnPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-stone-500 font-semibold bg-[color:var(--crm-bg-app)] min-h-screen flex items-center justify-center">
          Loading Material Return Portal...
        </div>
      }
    >
      <MaterialReturnContent />
    </Suspense>
  );
}
