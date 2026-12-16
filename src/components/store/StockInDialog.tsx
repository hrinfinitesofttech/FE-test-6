'use client';

import React, { useEffect, useState } from 'react';
import { PackagePlus } from 'lucide-react';
import { api } from '../../lib/apiClient';
import { toast } from '../../context/ToastContext';
import { ERPModal } from '../ui/ERPModal';
import { btnGhost, btnPrimary, errText, inputCls, labelCls } from '../shared/ui';
import { ItemMaster } from '../../types/store';

export interface StockInResult { itemCode: string; added: number; uom: string; stock: number; location: string }

/** Stock put in by hand: old stock found in the store, a stock count, material that came without a GRN. */
export function StockInDialog({ item, currentStock, onClose, onDone }: {
  item: ItemMaster | null;
  currentStock?: number;
  onClose: () => void;
  onDone?: (r: StockInResult) => void;
}) {
  const [qty, setQty] = useState('');
  const [inAlt, setInAlt] = useState(false);
  const [rate, setRate] = useState('');
  const [location, setLocation] = useState('');
  const [reference, setReference] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!item) return;
    setQty(''); setInAlt(false); setReference('');
    setRate(item.standardCost ? String(item.standardCost) : '');
    setLocation(item.storageLocation || '');
  }, [item]);

  if (!item) return null;
  const unit = item.uom || 'NOS';
  const alt = item.altUnit && Number(item.altFactor) > 0 ? item.altUnit : '';
  const n = Number(qty) || 0;
  const inMain = inAlt && alt ? n * Number(item.altFactor) : n;

  const save = async () => {
    if (n <= 0) { toast.error('Write the quantity first.'); return; }
    setSaving(true);
    try {
      const r = await api.store.items.stockIn(item.id || item.itemCode, {
        quantity: n, inAltUnit: inAlt && !!alt, rate: Number(rate) || 0, location: location.trim(), reference: reference.trim(),
      });
      toast.success(`${Number(Number(r.added).toFixed(3))} ${unit} added to ${item.itemCode}. Stock now ${Number(Number(r.stock).toFixed(3))} ${unit}.`);
      onDone?.(r);
      onClose();
    } catch (e: any) {
      toast.error(errText(e, 'Stock was not added'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ERPModal
      isOpen={!!item}
      onClose={onClose}
      size="md"
      title="Stock In (manual)"
      subtitle={`${item.itemCode} · ${item.itemName}`}
      icon={<PackagePlus className="w-5 h-5" />}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button type="button" className={btnPrimary} onClick={save} disabled={saving || n <= 0}>
            {saving ? 'Saving…' : 'Add to stock'}
          </button>
        </div>
      }
    >
      <div className="space-y-3 text-xs">
        <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-700">
          Stock now: <b className="font-mono">{Number((currentStock ?? item.currentStock ?? 0).toFixed(3))} {unit}</b>
          {alt && <span className="text-slate-500"> · 1 {alt} = {item.altFactor} {unit}</span>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Quantity *</label>
            <input type="number" min="0" step="any" autoFocus className={inputCls} value={qty} onChange={(e) => setQty(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>In unit</label>
            <select className={inputCls} value={inAlt ? 'alt' : 'main'} onChange={(e) => setInAlt(e.target.value === 'alt')} disabled={!alt}>
              <option value="main">{unit}</option>
              {alt && <option value="alt">{alt}</option>}
            </select>
          </div>
          <div>
            <label className={labelCls}>Rate (₹ per {unit})</label>
            <input type="number" min="0" step="any" className={inputCls} value={rate} onChange={(e) => setRate(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Storage location</label>
            <input className={inputCls} value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Rack A-01" />
          </div>
          <div className="col-span-2">
            <label className={labelCls}>Reference (project / job no. or note)</label>
            <input className={inputCls} value={reference} onChange={(e) => setReference(e.target.value)} placeholder="UTF-26-201 or Old stock found" maxLength={64} />
          </div>
        </div>
        {inAlt && alt && n > 0 && (
          <div className="text-emerald-800 font-semibold">= {Number(inMain.toFixed(3))} {unit} will be added</div>
        )}
      </div>
    </ERPModal>
  );
}
