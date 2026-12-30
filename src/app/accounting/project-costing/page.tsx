'use client';

import React, { useState } from 'react';
import { useERP } from '../../../context/ERPContext';
import { Briefcase, Search, DollarSign, TrendingUp, Layers } from 'lucide-react';

export default function ProjectCostingPage() {
  const { projectJobs, jobCostings } = useERP();
  const [searchTerm, setSearchTerm] = useState('');
  // 1,300+ project cards at once made the page slow to open: show them in steps
  const STEP = 60;
  const [shown, setShown] = useState(STEP);

  const filtered = projectJobs.filter(
    (p) =>
      (p.projectCode || p.projectNumber || '')?.toLowerCase().includes(searchTerm?.toLowerCase()) ||
      (p.projectName || p.productName || '')?.toLowerCase().includes(searchTerm?.toLowerCase()) ||
      (p.customerName || '')?.toLowerCase().includes(searchTerm?.toLowerCase())
  );

  return (
    <div className="p-6 space-y-6 bg-[color:var(--crm-bg-app)]  text-[color:var(--crm-text-primary)]">
      <div className="flex items-center justify-between bg-white p-6 rounded-2xl border border-[color:var(--crm-border-default)]">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-sky-500/20 rounded-xl text-sky-700">
            <Briefcase className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[color:var(--crm-text-primary)]">Project Financial Costing & Budget Control</h1>
            <p className="text-xs text-[color:var(--crm-text-secondary)] mt-0.5">Project-level Revenue vs Incurred Expenses & Variance Analysis</p>
          </div>
        </div>
      </div>

      <div className="bg-white p-4 rounded-xl border border-[color:var(--crm-border-default)]">
        <div className="relative w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[color:var(--crm-text-secondary)]" />
          <input
            type="text"
            placeholder="Search project code or name..."
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setShown(STEP); }}
            className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl pl-9 pr-4 py-2 text-xs text-[color:var(--crm-text-primary)]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filtered.slice(0, shown).map((proj) => {
          const matchedJob = (jobCostings || []).find(
            (j: any) =>
              (j.jobNumber && (j.jobNumber === proj.projectCode || j.jobNumber === proj.projectNumber || j.jobNumber === (proj as any).jobNumber)) ||
              (j.projectId && j.projectId === proj.id)
          );
          const contractVal = Number(matchedJob?.salesValue ?? (matchedJob as any)?.salesOrderValue ?? proj.totalOrderValue ?? 0);
          const actualCost = Number(matchedJob?.actualCost ?? (matchedJob as any)?.totalActualCost ?? 0);
          const projectMargin = matchedJob ? Number(matchedJob?.profit ?? (matchedJob as any)?.netProfit ?? (contractVal - actualCost)) : (contractVal > 0 ? contractVal - actualCost : 0);

          return (
            <div key={proj.id} className="bg-white p-6 rounded-2xl border border-[color:var(--crm-border-default)] space-y-4 hover:border-sky-500/40 transition">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-sky-700">{proj.projectCode || proj.projectNumber}</span>
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-700 text-[10px] font-semibold uppercase">{proj.status}</span>
              </div>

              <div>
                <h3 className="text-base font-bold text-[color:var(--crm-text-primary)]">{proj.projectName || proj.productName}</h3>
                <p className="text-xs text-[color:var(--crm-text-secondary)] mt-0.5">Customer: {proj.customerName}</p>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs font-mono bg-[#F4F6FA]/60 p-3 rounded-xl border border-[color:var(--crm-border-default)]">
                <div>
                  <div className="text-[10px] text-[color:var(--crm-text-secondary)] font-sans">Contract Value</div>
                  <div className="font-bold text-[color:var(--crm-text-primary)] mt-0.5">{contractVal > 0 ? `₹${contractVal.toLocaleString('en-IN')}` : '—'}</div>
                </div>
                <div>
                  <div className="text-[10px] text-[color:var(--crm-text-secondary)] font-sans">Actual Cost Incurred</div>
                  <div className="font-bold text-amber-700 mt-0.5">{actualCost > 0 ? `₹${actualCost.toLocaleString('en-IN')}` : '—'}</div>
                </div>
                <div>
                  <div className="text-[10px] text-[color:var(--crm-text-secondary)] font-sans">Project Profit</div>
                  <div className="font-bold text-emerald-700 mt-0.5">{matchedJob ? `₹${projectMargin.toLocaleString('en-IN')}` : '—'}</div>
                </div>
              </div>
              {!matchedJob && (
                <p className="text-[10px] text-[color:var(--crm-text-secondary)]">No job costing entries recorded yet for this project.</p>
              )}
            </div>
          );
        })}
      </div>

      {filtered.length > shown && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setShown((n) => n + STEP)}
            className="px-4 py-2 rounded-xl border border-[color:var(--crm-border-default)] bg-white text-xs font-semibold text-[color:var(--crm-text-primary)] hover:border-sky-500/40"
          >
            Show more ({filtered.length - shown} more)
          </button>
        </div>
      )}
    </div>
  );
}
