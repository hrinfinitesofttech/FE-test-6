'use client';

import { projectRefs, useProjectNo, UtfNo } from '@/components/list/utfColumn';
import React, { useState } from 'react';
import { useERP } from '../../../context/ERPContext';
import { ScrapEntry, ScrapStatus } from '../../../types/store';
import { Trash2, Plus, AlertTriangle, Cpu, X } from 'lucide-react';
import { ERPListPageLayout } from '../../../components/ui/ERPListPageLayout';
import { toast } from '@/context/ToastContext';
import { NumInput } from '@/components/ui/NumInput';

export default function ScrapPage() {
  const { scrapEntries, addScrapEntry, itemMasters, warehouses, projectJobs } = useERP();
  const projectNo = useProjectNo();
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form State
  const [itemId, setItemId] = useState('');
  const [jobId, setJobId] = useState('');
  const [saving, setSaving] = useState(false);
  const [qty, setQty] = useState(0);
  const [source, setSource] = useState<'Production Scrap' | 'Purchase Rejection' | 'Damaged Material' | 'Quality Rejection' | 'Expired Material' | 'Other'>('Production Scrap');
  const [reason, setReason] = useState('');
  const [val, setVal] = useState(0);

  const selectedItem = itemMasters.find((i) => i.id === itemId);
  const selectedWh = warehouses[0] || null;

  const columns = [
    {
      key: 'source',
      header: 'UTF no.',
      cell: (s: ScrapEntry) => {
        const no = projectNo(...projectRefs(s));
        return (
          <div>
            {no ? <UtfNo value={no} /> : <span className="text-[11px] text-gray-400">Shop Floor General</span>}
            <div className="font-medium text-amber-700 text-[11px]">{s.source}</div>
          </div>
        );
      },
    },
    {
      key: 'scrapNumber',
      header: 'SCRAP ENTRY NO & DATE',
      isCodeLink: true,
      onCodeClick: (s: ScrapEntry) => toast.info(`Scrap Entry #${s.scrapNumber}`, `Reason: ${s.reason || 'N/A'} • Created By: ${s.createdBy || 'N/A'}`),
      cell: (s: ScrapEntry) => (
        <div>
          <div className="font-semibold text-[color:var(--crm-brand-600)] hover:underline cursor-pointer">{s.scrapNumber}</div>
          <div className="text-[11px] text-gray-400">{s.entryDate}</div>
        </div>
      ),
    },
    {
      key: 'itemCode',
      header: 'ITEM CODE & NAME',
      cell: (s: ScrapEntry) => (
        <div>
          <div className="font-semibold text-gray-800">{s.itemCode}</div>
          <div className="text-[11px] text-gray-500">{s.itemName}</div>
        </div>
      ),
    },
    {
      key: 'quantity',
      header: 'SCRAP QTY',
      cell: (s: ScrapEntry) => (
        <span className="font-mono font-semibold text-gray-800">
          {s.quantity?.toLocaleString('en-IN')} {s.uom}
        </span>
      ),
    },
    {
      key: 'estimatedValue',
      header: 'EST. VALUE (₹)',
      cell: (s: ScrapEntry) => (
        <span className="font-mono font-semibold text-emerald-700">
          ₹{s.estimatedValue?.toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'warehouseName',
      header: 'SCRAP YARD & LOCATION',
      cell: (s: ScrapEntry) => (
        <div>
          <div className="text-gray-700">{s.warehouseName}</div>
          <div className="text-[11px] font-mono text-gray-400">{s.scrapLocation}</div>
        </div>
      ),
    },
    {
      key: 'disposalStatus',
      header: 'STATUS',
      cell: (s: ScrapEntry) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          {s.disposalStatus}
        </span>
      ),
    },
    {
      key: 'createdBy',
      header: 'CREATED BY',
      cell: (s: ScrapEntry) => (
        <span className="text-gray-600">{s.createdBy}</span>
      ),
    },
  ];

  const handleExport = () => {
    if (scrapEntries.length === 0) return;
    const headers = ['Scrap No', 'Date', 'Item Code', 'Item Name', 'Source', 'Job', 'Qty', 'UoM', 'Value (INR)', 'Warehouse', 'Location', 'Status'];
    const rows = scrapEntries.map((s) => [
      s.scrapNumber,
      s.entryDate,
      `"${s.itemCode}"`,
      `"${s.itemName}"`,
      `"${s.source}"`,
      `"${s.jobId || ''}"`,
      s.quantity,
      `"${s.uom}"`,
      s.estimatedValue,
      `"${s.warehouseName}"`,
      `"${s.scrapLocation}"`,
      `"${s.disposalStatus}"`,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `scrap_register_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const missing = [!selectedItem && 'item', !(Number(qty) > 0) && 'quantity', !reason.trim() && 'reason'].filter(Boolean);
    if (missing.length) {
      toast.warning(`Please fill: ${missing.join(', ')}`);
      return;
    }
    setSaving(true);
    try {
      const saved = await addScrapEntry({
        entryDate: new Date().toISOString().split('T')[0],
        itemId: selectedItem!.id,
        itemCode: selectedItem!.itemCode,
        itemName: selectedItem!.itemName,
        quantity: Number(qty),
        uom: selectedItem!.uom,
        source,
        jobId,
        reason: reason.trim(),
        warehouseId: selectedWh?.id || '',
        warehouseName: (selectedWh as any)?.warehouseName || (selectedWh as any)?.name || 'Scrap Yard',
        scrapLocation: '',
        estimatedValue: Number(val) || 0,
        disposalStatus: 'Moved to Scrap',
        remarks: '',
        createdBy: '',
      });
      toast.success(`Scrap entry ${saved.scrapNumber} saved`);
      setIsModalOpen(false);
    } catch (err: any) {
      toast.error(err?.message || 'Scrap entry not saved');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <ERPListPageLayout<ScrapEntry>
        breadcrumbs={['DASHBOARD', 'STORE', 'SCRAP & REJECTION REGISTER']}
        columns={columns}
        data={scrapEntries}
        addNewLabel="+ Add Scrap Entry"
        onAddNew={() => { setItemId(''); setJobId(''); setQty(0); setVal(0); setReason(''); setIsModalOpen(true); }}
        onExport={handleExport}
        searchPlaceholder="Search scrap entry no, item, reason..."
      />

      {/* Add Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[color:var(--crm-border-default)] pb-3">
              <h2 className="text-base font-bold text-[color:var(--crm-text-primary)] flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-crm-brand-600" />
                Add Scrap & Rejection Record
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-[color:var(--crm-text-secondary)] hover:text-[color:var(--crm-text-primary)] hover:bg-[color:var(--crm-bg-app)] transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] mb-1">Select Item *</label>
                  <select
                    value={itemId}
                    onChange={(e) => setItemId(e.target.value)}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-yellow-500"
                  >
                    <option value="">Select item…</option>
                    {itemMasters.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.itemCode} - {i.itemName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] mb-1">Target Job Number</label>
                  <select
                    value={jobId}
                    onChange={(e) => setJobId(e.target.value)}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-yellow-500 font-mono"
                  >
                    <option value="">No job / general</option>
                    {projectJobs.map((j) => (
                      <option key={j.id} value={j.jobNumber}>
                        {j.jobNumber} — {j.customerName ? `[${j.customerName}] ` : ''}{j.productName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] mb-1">Scrap Source</label>
                  <select
                    value={source}
                    onChange={(e) => setSource(e.target.value as any)}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-yellow-500"
                  >
                    <option value="Production Scrap">Production Scrap</option>
                    <option value="Purchase Rejection">Purchase Rejection</option>
                    <option value="Damaged Material">Damaged Material</option>
                    <option value="Quality Rejection">Quality Rejection</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] mb-1">Quantity ({selectedItem?.uom})</label>
                  <NumInput
                    type="number"
                    value={qty}
                    onChange={(e) => setQty(Number(e.target.value))}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2 text-yellow-400 font-bold focus:outline-none focus:border-yellow-500"
                  />
                </div>
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] mb-1">Est. Scrap Value (₹)</label>
                  <NumInput
                    type="number"
                    value={val}
                    onChange={(e) => setVal(Number(e.target.value))}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2 text-emerald-400 font-bold focus:outline-none focus:border-yellow-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[color:var(--crm-text-secondary)] mb-1">Scrap Reason & Offcut Description</label>
                <textarea
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-yellow-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[color:var(--crm-border-default)]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[color:var(--crm-bg-app)] text-[color:var(--crm-text-secondary)] hover:bg-[color:var(--crm-bg-app)] text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-yellow-600 text-[color:var(--crm-text-primary)] hover:bg-yellow-500 text-xs font-semibold shadow-lg shadow-yellow-600/30 disabled:opacity-50"
                >
                  {saving ? 'Saving…' : 'Confirm Scrap Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
