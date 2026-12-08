'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../../../lib/apiClient';
import NumberInput from '../../common/NumberInput';
import SearchableSelect from '../../common/SearchableSelect';
import { Field, FormModal } from '../jobwork/shared';
import { btnGhost, inputCls, labelCls } from '../common';
import { BASE, MATERIALS, send } from './lib';

const blank = () => ({ partName: '', drawingNumber: '', materialType: 'MS', grade: '', thicknessMm: '', lengthMm: '', widthMm: '', requiredQty: '', rate: '' });
const list = (data: any): any[] => (Array.isArray(data) ? data : data?.results || []);

/** New or edit cutting job: internal (against a project) or external (outside customer). */
export default function JobForm({ type, job, onClose, onSaved }: { type: 'internal' | 'external'; job?: any; onClose: () => void; onSaved: () => void }) {
  const external = type === 'external';
  const [form, setForm] = useState<any>(() => ({
    projectId: '', projectNumber: '', projectName: '', jobOrderNo: '', customerId: '', customerName: '', companyName: '', contact: '', email: '',
    address: '', gstin: '', materialOwnership: 'company', rateUnit: 'pcs', lumpsum: '', gstPercent: 18, expectedDate: '', priority: 'normal', remarks: '',
    ...(job ? { ...job, expectedDate: job.expectedDate || '' } : {}),
  }));
  const [parts, setParts] = useState<any[]>(() => (job?.parts?.length ? job.parts : [blank()]));
  const [options, setOptions] = useState<any[]>([]);

  useEffect(() => {
    api.get(external ? '/customers/' : '/projects/').then((d: any) => setOptions(list(d))).catch(() => setOptions([]));
  }, [external]);

  const set = (key: string, value: any) => setForm((f: any) => ({ ...f, [key]: value }));
  const setPart = (i: number, key: string, value: any) => setParts((p) => p.map((row, n) => (n === i ? { ...row, [key]: value } : row)));

  const pick = (id: string) => {
    const o = options.find((x) => String(x.id) === id);
    if (external) {
      setForm((f: any) => ({ ...f, customerId: id, ...(o ? { companyName: o.companyName || '', customerName: o.contactPerson || '', contact: o.mobile || '', email: o.email || '', address: o.billingAddress || '', gstin: o.gstin || '' } : {}) }));
    } else {
      setForm((f: any) => ({ ...f, projectId: id, ...(o ? { projectNumber: o.projectNumber || '', projectName: o.productName || '', jobOrderNo: o.jobNumber || '' } : {}) }));
    }
  };

  const save = async () => {
    const body = {
      ...Object.fromEntries(['projectId', 'projectNumber', 'projectName', 'jobOrderNo', 'customerId', 'customerName', 'companyName', 'contact', 'email', 'address', 'gstin', 'materialOwnership', 'rateUnit', 'lumpsum', 'gstPercent', 'expectedDate', 'priority', 'remarks'].map((k) => [k, form[k] ?? ''])),
      jobType: type,
      parts,
    };
    if (job) await api.patch(`${BASE}/jobs/${job.id}/`, body);
    else await send('jobs/', body);
    onSaved();
  };

  const input = (key: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input className={inputCls} value={form[key] ?? ''} onChange={(e) => set(key, e.target.value)} {...props} />
  );

  return (
    <FormModal title={job ? `Edit ${job.number}` : external ? 'New external job work' : 'New internal cutting request'} onClose={onClose} onSave={save}>
      {job && ['approved', 'cutting', 'hold', 'cut'].includes(job.status) && (
        <p className="sm:col-span-2 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 p-2.5 rounded-lg">
          This job is approved. If you change a drawing, material or quantity it goes back for approval.
        </p>
      )}
      <div className="sm:col-span-2">
        <span className={labelCls}>{external ? 'Existing customer (optional)' : 'Project *'}</span>
        <SearchableSelect
          value={external ? form.customerId : form.projectId}
          onChange={pick}
          placeholder={external ? 'Search customer, or type the details below' : 'Search project number, product or customer'}
          options={options.map((o) => (external
            ? { value: String(o.id), label: o.companyName, keywords: `${o.contactPerson} ${o.mobile}` }
            : { value: String(o.id), label: `${o.projectNumber} — ${o.productName}`, keywords: `${o.customerName} ${o.jobNumber}` }))}
        />
      </div>
      {external ? (
        <>
          <Field label="Company name *">{input('companyName')}</Field>
          <Field label="Customer / contact person">{input('customerName')}</Field>
          <Field label="Contact number">{input('contact')}</Field>
          <Field label="Email">{input('email', { type: 'email' })}</Field>
          <Field label="GSTIN">{input('gstin')}</Field>
          <Field label="Address">{input('address')}</Field>
          <Field label="Material ownership *">
            <select className={inputCls} value={form.materialOwnership} onChange={(e) => set('materialOwnership', e.target.value)}>
              <option value="company">Company-owned material (ours)</option>
              <option value="customer">Customer-supplied material</option>
            </select>
          </Field>
          <Field label="Cutting rate is">
            <select className={inputCls} value={form.rateUnit} onChange={(e) => set('rateUnit', e.target.value)}>
              <option value="pcs">per piece</option>
              <option value="kg">per kg</option>
              <option value="job">one amount for the whole job</option>
            </select>
          </Field>
          {form.rateUnit === 'job' && <Field label="Job amount (₹)"><NumberInput className={inputCls} min={0} step="any" value={form.lumpsum} onValue={(v) => set('lumpsum', v)} /></Field>}
          <Field label="GST %"><NumberInput className={inputCls} min={0} step="any" value={form.gstPercent} onValue={(v) => set('gstPercent', v)} /></Field>
        </>
      ) : (
        <>
          <Field label="Project number">{input('projectNumber')}</Field>
          <Field label="Job order">{input('jobOrderNo')}</Field>
        </>
      )}
      <Field label={external ? 'Delivery date' : 'Expected completion date'}>{input('expectedDate', { type: 'date' })}</Field>
      <Field label="Priority">
        <select className={inputCls} value={form.priority} onChange={(e) => set('priority', e.target.value)}>
          <option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option>
        </select>
      </Field>

      <div className="sm:col-span-2 space-y-2">
        <span className={labelCls}>Parts to cut *</span>
        {parts.map((p, i) => (
          <div key={p.id || `new-${i}`} className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-2.5 border border-slate-200 rounded-xl bg-slate-50/60">
            <input aria-label="Part name" className={`${inputCls} col-span-2`} placeholder="Part name *" value={p.partName} onChange={(e) => setPart(i, 'partName', e.target.value)} />
            <input aria-label="Drawing number" className={`${inputCls} col-span-2`} placeholder="Drawing number" value={p.drawingNumber} onChange={(e) => setPart(i, 'drawingNumber', e.target.value)} />
            <button type="button" aria-label="Remove part" disabled={parts.length === 1} onClick={() => setParts(parts.filter((_, n) => n !== i))} className="justify-self-end p-1.5 text-rose-500 disabled:opacity-30"><Trash2 className="w-4 h-4" /></button>
            <select aria-label="Material type" className={inputCls} value={p.materialType} onChange={(e) => setPart(i, 'materialType', e.target.value)}>
              {MATERIALS.map((m) => <option key={m}>{m}</option>)}
            </select>
            <input aria-label="Grade" className={inputCls} placeholder="Grade" value={p.grade} onChange={(e) => setPart(i, 'grade', e.target.value)} />
            <NumberInput aria-label="Thickness in mm" placeholder="Thickness mm *" className={inputCls} min={0} step="any" value={p.thicknessMm} onValue={(v) => setPart(i, 'thicknessMm', v)} />
            <NumberInput aria-label="Length in mm" placeholder="Length mm" className={inputCls} min={0} step="any" value={p.lengthMm} onValue={(v) => setPart(i, 'lengthMm', v)} />
            <NumberInput aria-label="Width in mm" placeholder="Width mm" className={inputCls} min={0} step="any" value={p.widthMm} onValue={(v) => setPart(i, 'widthMm', v)} />
            <NumberInput aria-label="Required quantity" placeholder="Quantity (pcs) *" className={inputCls} min={1} value={p.requiredQty} onValue={(v) => setPart(i, 'requiredQty', v)} />
            {external && form.rateUnit !== 'job' && (
              <NumberInput aria-label="Cutting rate" placeholder={`Rate ₹ / ${form.rateUnit === 'kg' ? 'kg' : 'piece'}`} className={inputCls} min={0} step="any" value={p.rate} onValue={(v) => setPart(i, 'rate', v)} />
            )}
          </div>
        ))}
        <button type="button" className={btnGhost} onClick={() => setParts([...parts, blank()])}><Plus className="w-3.5 h-3.5" /> Add part</button>
      </div>
      <Field label="Remarks" wide><textarea className={inputCls} rows={2} value={form.remarks} onChange={(e) => set('remarks', e.target.value)} /></Field>
    </FormModal>
  );
}
