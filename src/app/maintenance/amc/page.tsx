'use client';

import { DateInput } from '@/components/ui/DateInput';
import React, { useMemo, useState } from 'react';
import { CalendarCheck, Cpu, FilePlus2, Search, X } from 'lucide-react';
import { useERP } from '../../../context/ERPContext';
import { request } from '../../../lib/apiClient';
import { toast } from '../../../context/ToastContext';
import { NumInput } from '@/components/ui/NumInput';

const card = 'bg-white border border-[color:var(--crm-border-default)] rounded-2xl';
const inputCls = 'px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-200';
const btn = 'px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50';
const btnPrimary = 'px-3 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50';
const today = () => new Date().toISOString().slice(0, 10);
const addYear = (d: string) => { const x = new Date(d || today()); x.setFullYear(x.getFullYear() + 1); x.setDate(x.getDate() - 1); return x.toISOString().slice(0, 10); };

/** Machines supplied to customers (warranty / AMC) and their AMC contracts with visit tracking. */
export default function AmcPage() {
  const { customerMachines = [], addCustomerMachine, amcContracts = [], addAMCContract, customers = [], projectJobs = [] } = useERP() as any;
  const [tab, setTab] = useState<'machines' | 'amc'>('machines');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<'' | 'machine' | 'amc'>('');
  const [visits, setVisits] = useState<Record<string, number>>({});
  const [m, setM] = useState<any>({ customerId: '', projectId: '', machineName: '', machineModel: '', serialNumber: '', installationDate: today(), machineLocation: '', contactPhone: '' });
  const [a, setA] = useState<any>({ customerMachineId: '', contractStart: today(), contractEnd: addYear(today()), contractValue: '', totalVisitsIncluded: 4, billingFrequency: 'Yearly' });

  const t = q.trim().toLowerCase();
  const machines = useMemo(() => customerMachines.filter((x: any) => !t || [x.customerName, x.machineName, x.serialNumber].some((v: string) => (v || '').toLowerCase().includes(t))), [customerMachines, t]);
  const amcs = useMemo(() => amcContracts.filter((x: any) => !t || [x.customerName, x.machineName, x.amcNumber].some((v: string) => (v || '').toLowerCase().includes(t))), [amcContracts, t]);

  const saveMachine = () => {
    const c = customers.find((x: any) => x.id === m.customerId);
    if (!c || !m.machineName.trim() || !m.serialNumber.trim()) return toast.error('Customer, machine name and serial number are required.');
    const p = projectJobs.find((x: any) => x.id === m.projectId);
    const inst = m.installationDate || today();
    addCustomerMachine({
      customerMachineId: '', customerId: c.id, customerName: c.companyName || c.name, projectId: p?.id || '', projectName: p?.productName || '', jobNumber: p?.jobNumber || '',
      machineName: m.machineName.trim(), machineModel: m.machineModel.trim(), serialNumber: m.serialNumber.trim(), manufacturingDate: inst, installationDate: inst, commissioningDate: inst,
      warrantyStart: inst, warrantyEnd: addYear(inst), machineLocation: m.machineLocation || c.city || '', customerContact: c.contactPerson || '', contactPhone: m.contactPhone || c.mobile || '',
      contactEmail: c.email || '', serviceEngineer: '', status: 'In Warranty', documents: [],
    });
    toast.success('Customer machine added');
    setOpen('');
  };

  const saveAmc = () => {
    const mc = customerMachines.find((x: any) => x.id === a.customerMachineId);
    if (!mc || !(Number(a.contractValue) > 0)) return toast.error('Choose the machine and enter the contract value.');
    addAMCContract({
      customerId: mc.customerId, customerName: mc.customerName, customerMachineId: mc.id, machineName: mc.machineName, serialNumber: mc.serialNumber,
      contractStart: a.contractStart, contractEnd: a.contractEnd, contractValue: Number(a.contractValue), billingFrequency: a.billingFrequency,
      totalVisitsIncluded: Number(a.totalVisitsIncluded) || 4, visitsCompleted: 0, preventiveVisits: Number(a.totalVisitsIncluded) || 4, breakdownSupport: true,
      partsIncluded: false, labourIncluded: true, responseTimeHours: 48, termsAndConditions: 'Preventive visits as per schedule. Spares charged extra.',
      assignedTechnicianId: '', assignedTechnicianName: '', status: 'Active',
    });
    toast.success('AMC contract created');
    setOpen('');
  };

  const recordVisit = async (amc: any) => {
    try {
      const r: any = await request<any>(`/amc-contracts/${encodeURIComponent(amc.id)}/record-visit/`, { method: 'POST', body: '{}' });
      setVisits((v) => ({ ...v, [amc.id]: Number(r?.visitsCompleted ?? (amc.visitsCompleted || 0) + 1) }));
      toast.success(`Visit recorded for ${amc.amcNumber}`);
    } catch (e: any) { toast.error(e?.message || 'Could not record the visit'); }
  };

  return (
    <div className="p-4 md:p-6 space-y-4 text-[color:var(--crm-text-primary)]">
      <div className={`${card} p-5 flex flex-wrap items-center justify-between gap-3`}>
        <div>
          <h1 className="text-xl font-extrabold">AMC & Customer Machines</h1>
          <p className="text-xs text-[color:var(--crm-text-secondary)] mt-0.5">Machines supplied to customers (warranty) and their Annual Maintenance Contracts with visit tracking.</p>
        </div>
        <div className="flex gap-2">
          <button className={btn} onClick={() => setOpen('machine')}><Cpu className="w-3.5 h-3.5" /> Add machine</button>
          <button className={btnPrimary} onClick={() => setOpen('amc')} disabled={!customerMachines.length}><FilePlus2 className="w-3.5 h-3.5" /> New AMC</button>
        </div>
      </div>

      <div className={`${card} p-3 flex flex-wrap items-center gap-2`}>
        {(['machines', 'amc'] as const).map((k) => (
          <button key={k} onClick={() => setTab(k)} className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${tab === k ? 'bg-blue-50 text-blue-800 border border-blue-200' : 'border border-transparent hover:bg-slate-50'}`}>
            {k === 'machines' ? `Customer machines (${customerMachines.length})` : `AMC contracts (${amcContracts.length})`}
          </button>
        ))}
        <div className="relative ml-auto">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search customer / machine" className={`${inputCls} pl-8`} aria-label="Search" />
        </div>
      </div>

      <div className={`${card} overflow-x-auto`}>
        {tab === 'machines' ? (
          <table className="w-full text-xs">
            <thead><tr className="bg-slate-50 text-left text-slate-500">{['Customer', 'Machine', 'Serial no.', 'Job', 'Installed', 'Warranty till', 'Status'].map((h) => <th key={h} className="px-3 py-2 font-bold">{h}</th>)}</tr></thead>
            <tbody>
              {machines.map((x: any) => (
                <tr key={x.id} className="border-t border-slate-100">
                  <td className="px-3 py-2 font-semibold">{x.customerName}</td><td className="px-3 py-2">{x.machineName}<div className="text-[10px] text-slate-400">{x.machineModel}</div></td>
                  <td className="px-3 py-2 font-mono">{x.serialNumber}</td><td className="px-3 py-2">{x.jobNumber || '—'}</td>
                  <td className="px-3 py-2">{x.installationDate}</td><td className="px-3 py-2">{x.warrantyEnd}</td><td className="px-3 py-2">{x.status}</td>
                </tr>
              ))}
              {!machines.length && <tr><td colSpan={7} className="p-10 text-center text-slate-400">No customer machines yet. Add the machine after dispatch / installation.</td></tr>}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-xs">
            <thead><tr className="bg-slate-50 text-left text-slate-500">{['AMC no.', 'Customer', 'Machine', 'Period', 'Value', 'Visits', 'Status', ''].map((h) => <th key={h} className="px-3 py-2 font-bold">{h}</th>)}</tr></thead>
            <tbody>
              {amcs.map((x: any) => {
                const done = visits[x.id] ?? x.visitsCompleted ?? 0;
                return (
                  <tr key={x.id} className="border-t border-slate-100">
                    <td className="px-3 py-2 font-mono font-semibold">{x.amcNumber}</td><td className="px-3 py-2">{x.customerName}</td><td className="px-3 py-2">{x.machineName}<div className="text-[10px] text-slate-400">{x.serialNumber}</div></td>
                    <td className="px-3 py-2">{x.contractStart} → {x.contractEnd}</td><td className="px-3 py-2 font-mono">₹ {Number(x.contractValue || 0).toLocaleString('en-IN')}</td>
                    <td className="px-3 py-2">{done} / {x.totalVisitsIncluded}</td><td className="px-3 py-2">{x.status}</td>
                    <td className="px-3 py-2 text-right"><button className={btn} onClick={() => recordVisit(x)} disabled={done >= x.totalVisitsIncluded}><CalendarCheck className="w-3.5 h-3.5" /> Record visit</button></td>
                  </tr>
                );
              })}
              {!amcs.length && <tr><td colSpan={8} className="p-10 text-center text-slate-400">No AMC contracts yet.</td></tr>}
            </tbody>
          </table>
        )}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-5 space-y-3">
            <div className="flex items-center justify-between"><h2 className="font-extrabold">{open === 'machine' ? 'Add customer machine' : 'New AMC contract'}</h2>
              <button className={btn} onClick={() => setOpen('')} aria-label="Close"><X className="w-3.5 h-3.5" /></button></div>
            {open === 'machine' ? (
              <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                <label className="col-span-2">Customer<select className={`${inputCls} w-full mt-1`} value={m.customerId} onChange={(e) => setM({ ...m, customerId: e.target.value })}><option value="">Select…</option>{customers.map((c: any) => <option key={c.id} value={c.id}>{c.companyName || c.name}</option>)}</select></label>
                <label className="col-span-2">Project / job (optional)<select className={`${inputCls} w-full mt-1`} value={m.projectId} onChange={(e) => { const p = projectJobs.find((x: any) => x.id === e.target.value); setM({ ...m, projectId: e.target.value, machineName: m.machineName || p?.productName || '' }); }}><option value="">—</option>{projectJobs.filter((p: any) => !m.customerId || p.customerId === m.customerId).map((p: any) => <option key={p.id} value={p.id}>{p.jobNumber} - {p.productName}</option>)}</select></label>
                <label className="col-span-2">Machine name<input className={`${inputCls} w-full mt-1`} value={m.machineName} onChange={(e) => setM({ ...m, machineName: e.target.value })} /></label>
                <label>Model<input className={`${inputCls} w-full mt-1`} value={m.machineModel} onChange={(e) => setM({ ...m, machineModel: e.target.value })} /></label>
                <label>Serial no.<input className={`${inputCls} w-full mt-1`} value={m.serialNumber} onChange={(e) => setM({ ...m, serialNumber: e.target.value })} /></label>
                <label>Installation date<DateInput className={`${inputCls} w-full mt-1`} value={m.installationDate} onChange={(e) => setM({ ...m, installationDate: e.target.value })} /></label>
                <label>Location<input className={`${inputCls} w-full mt-1`} value={m.machineLocation} onChange={(e) => setM({ ...m, machineLocation: e.target.value })} /></label>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                <label className="col-span-2">Machine<select className={`${inputCls} w-full mt-1`} value={a.customerMachineId} onChange={(e) => setA({ ...a, customerMachineId: e.target.value })}><option value="">Select…</option>{customerMachines.map((x: any) => <option key={x.id} value={x.id}>{x.customerName} - {x.machineName} ({x.serialNumber})</option>)}</select></label>
                <label>From<DateInput className={`${inputCls} w-full mt-1`} value={a.contractStart} onChange={(e) => setA({ ...a, contractStart: e.target.value, contractEnd: addYear(e.target.value) })} /></label>
                <label>To<DateInput className={`${inputCls} w-full mt-1`} value={a.contractEnd} onChange={(e) => setA({ ...a, contractEnd: e.target.value })} /></label>
                <label>Contract value (₹)<NumInput type="number" className={`${inputCls} w-full mt-1`} value={a.contractValue} onChange={(e) => setA({ ...a, contractValue: e.target.value })} /></label>
                <label>Visits included<NumInput type="number" className={`${inputCls} w-full mt-1`} value={a.totalVisitsIncluded} onChange={(e) => setA({ ...a, totalVisitsIncluded: e.target.value })} /></label>
                <label>Billing<select className={`${inputCls} w-full mt-1`} value={a.billingFrequency} onChange={(e) => setA({ ...a, billingFrequency: e.target.value })}>{['Yearly', 'Half-Yearly', 'Quarterly', 'Monthly', 'One-Time'].map((x) => <option key={x}>{x}</option>)}</select></label>
              </div>
            )}
            <div className="flex justify-end gap-2"><button className={btn} onClick={() => setOpen('')}>Cancel</button><button className={btnPrimary} onClick={open === 'machine' ? saveMachine : saveAmc}>Save</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
