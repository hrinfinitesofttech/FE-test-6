'use client';

import { isAdminUser } from '@/lib/isAdmin';
import React from 'react';
import Link from 'next/link';
import { useERP } from '../../context/ERPContext';
import { fmtInrCompact, formatCurrency } from '../../lib/utils';
import { isActiveLeadStatus, isWonLeadStatus } from '../../lib/leadStatus';
import {
  Users,
  UserPlus,
  FileCheck2,
  Briefcase,
  TrendingUp,
  PhoneCall,
  Clock,
  ArrowRight,
  PlusCircle,
  DollarSign,
  Building,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from 'recharts';

export default function CRMDashboardPage() {
  const { leads, quotations, customerPOs, salesOrders, followUps, opportunities } = useERP();
  const showAmounts = isAdminUser(useERP().currentUser); // project amounts: admins only

  const totalLeads = leads.length;
  const newLeads = leads.filter((l) => l.status === 'new').length;
  const activeLeads = leads.filter((l) => isActiveLeadStatus(l.status)).length;
  const wonLeads = leads.filter((l) => isWonLeadStatus(l.status)).length;

  const todayStr = new Date().toISOString().split('T')[0];
  const todayFollowUps = followUps.filter((f) => f.date === todayStr && f.status === 'pending');
  const overdueFollowUps = followUps.filter((f) => f.date < todayStr && f.status === 'pending');

  const oppVal = (o: any) => Number(o?.estimatedValue ?? o?.estimated_value ?? 0) || 0;
  const soVal = (so: any) => {
    const direct = Number(so?.orderValue ?? so?.order_value ?? so?.grandTotal ?? so?.grand_total ?? so?.totalAmount ?? so?.total_amount ?? 0);
    if (direct > 0) return direct;
    const po = customerPOs.find((p: any) => p.id === so?.customerPoId || p.poNumber === so?.customerPoNumber);
    return Number((po as any)?.poAmount ?? (po as any)?.poValue ?? 0) || 0;
  };
  const pendingHandoverPOs = customerPOs.filter((p: any) => {
    const s = String(p?.status || '').toLowerCase();
    return s !== 'project_created' && s !== 'cancelled' && s !== 'rejected';
  });

  const totalPipelineValue = opportunities.reduce((sum, opp) => sum + oppVal(opp), 0);
  const totalWonValue = salesOrders.reduce((sum, so) => sum + soVal(so), 0);

  const getStageValue = (stage: string) => {
    const opps = opportunities.filter((o) => o.stage === stage);
    const sum = opps.reduce((acc, o) => acc + oppVal(o), 0);
    return Number((sum / 100000).toFixed(2));
  };

  // Pipeline Data for Recharts (100% dynamic calculations)
  const pipelineData = [
    { stage: 'Qualification', count: opportunities.filter((o) => o.stage === 'qualification').length, value: getStageValue('qualification') },
    { stage: 'Requirement', count: opportunities.filter((o) => o.stage === 'requirement').length, value: getStageValue('requirement') },
    { stage: 'Technical', count: opportunities.filter((o) => o.stage === 'technical_discussion').length, value: getStageValue('technical_discussion') },
    { stage: 'Quotation', count: opportunities.filter((o) => o.stage === 'quotation').length, value: getStageValue('quotation') },
    { stage: 'Negotiation', count: opportunities.filter((o) => o.stage === 'negotiation').length, value: getStageValue('negotiation') },
    { stage: 'Won Orders', count: salesOrders.length, value: showAmounts ? Number((totalWonValue / 100000).toFixed(2)) : 0 },
  ];

  // Lead Source Distribution
  const sourceCounts: Record<string, number> = {};
  leads.forEach((l) => {
    const key = l.source || 'other';
    sourceCounts[key] = (sourceCounts[key] || 0) + 1;
  });
  const totalSourceCount = Object.values(sourceCounts).reduce((a, b) => a + b, 0) || 1;
  const sourcePieData = Object.entries(sourceCounts)
    .map(([key, value]) => ({
      name: key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      value,
      pct: Math.round((value / totalSourceCount) * 100),
    }))
    .sort((a, b) => b.value - a.value);
  const PIE_COLORS = ['#14B8A6', '#0E91B2', '#169B62', '#0F766E', '#A43D8F', '#D68A22'];

  return (
    <div className="space-y-4 text-xs pb-6">
      <h1 className="sr-only">CRM &amp; Sales Dashboard</h1>

      {/* KPI Summary Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-semibold text-[color:var(--crm-text-secondary)] uppercase tracking-wider block">Total Leads</span>
            <span className="text-xl sm:text-2xl font-bold text-[color:var(--crm-text-primary)] font-mono block mt-1">{totalLeads}</span>
          </div>
          <div className="mt-2 pt-2 border-t border-[color:var(--crm-surface-subtle)] text-[10px] text-[#0E91B2] font-semibold flex items-center gap-1">
            <UserPlus className="w-3 h-3" /> {newLeads} New · {activeLeads} Active · {wonLeads} Won
          </div>
        </div>

        <Link href="/crm/follow-ups" className="bg-white p-4 rounded-2xl border border-[color:var(--crm-border-default)] hover:border-amber-300 shadow-xs flex flex-col justify-between transition">
          <div>
            <span className="text-[11px] font-semibold text-[color:var(--crm-text-secondary)] uppercase tracking-wider block">Follow-ups Today</span>
            <span className="text-xl sm:text-2xl font-bold text-[#D68A22] font-mono block mt-1">{todayFollowUps.length}</span>
          </div>
          <div className="mt-2 pt-2 border-t border-[color:var(--crm-surface-subtle)] text-[10px] text-[#D94C64] font-semibold flex items-center gap-1">
            <Clock className="w-3 h-3" /> {overdueFollowUps.length} Overdue
          </div>
        </Link>

        <Link href="/crm/quotations" className="bg-white p-4 rounded-2xl border border-[color:var(--crm-border-default)] hover:border-purple-300 shadow-xs flex flex-col justify-between transition">
          <div>
            <span className="text-[11px] font-semibold text-[color:var(--crm-text-secondary)] uppercase tracking-wider block">Quotations</span>
            <span className="text-xl sm:text-2xl font-bold text-[#A43D8F] font-mono block mt-1">{quotations.length}</span>
          </div>
          <div className="mt-2 pt-2 border-t border-[color:var(--crm-surface-subtle)] text-[10px] text-[color:var(--crm-text-secondary)] font-medium block">
            Multi-Revision Supported
          </div>
        </Link>

        <div className="bg-white p-4 rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-semibold text-[color:var(--crm-text-secondary)] uppercase tracking-wider block">Active Pipeline</span>
            <span
              className="text-xl sm:text-2xl font-bold text-[color:var(--crm-text-primary)] font-mono block mt-1"
              title={showAmounts ? formatCurrency(totalPipelineValue) : undefined}
            >
              {showAmounts ? fmtInrCompact(totalPipelineValue) : '—'}
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-[color:var(--crm-surface-subtle)] text-[10px] text-[#169B62] font-semibold block">
            {opportunities.length} Open Deals
          </div>
        </div>

        <Link href="/crm/customer-po" className="bg-white p-4 rounded-2xl border border-[color:var(--crm-border-default)] hover:border-emerald-300 shadow-xs flex flex-col justify-between transition">
          <div>
            <span className="text-[11px] font-semibold text-[color:var(--crm-text-secondary)] uppercase tracking-wider block">Confirmed Orders Won</span>
            <span
              className="text-xl sm:text-2xl font-bold text-[#169B62] font-mono block mt-1"
              title={showAmounts ? formatCurrency(totalWonValue) : undefined}
            >
              {showAmounts ? fmtInrCompact(totalWonValue) : '—'}
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-[color:var(--crm-surface-subtle)] text-[10px] text-[#169B62] font-bold block">
            {salesOrders.length} Sales Orders (In Mfg)
          </div>
        </Link>
      </div>

      {/* Analytics Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Chart 1: Pipeline Breakdown */}
        <div className="lg:col-span-2 bg-white p-4 rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[color:var(--crm-text-primary)] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[color:var(--crm-brand-700)]" />
              Sales Opportunity Pipeline (₹ Lakhs)
            </h3>
            <span className="text-[11px] text-[color:var(--crm-text-tertiary)] font-medium">Deals &amp; Won Orders</span>
          </div>

          <div className="h-56 w-full pt-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pipelineData} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E7EF" opacity={0.5} />
                <XAxis dataKey="stage" tick={{ fontSize: 10, fill: '#475467' }} />
                <YAxis tick={{ fontSize: 10, fill: '#475467' }} />
                <Tooltip
                  formatter={(val: any) => [`₹ ${val} Lakhs`, 'Pipeline Value']}
                  contentStyle={{ backgroundColor: '#0F172A', borderColor: '#0F172A', color: '#fff', borderRadius: '12px', fontSize: '11px' }}
                  itemStyle={{ color: '#EDF1FA' }}
                  cursor={{ fill: '#EAEDF3' }}
                />
                <Bar dataKey="value" fill="#0F766E" maxBarSize={48} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Lead Sources */}
        <div className="bg-white p-4 rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs flex flex-col">
          <h3 className="text-sm font-bold text-[color:var(--crm-text-primary)] flex items-center gap-2 mb-2">
            <Users className="w-4 h-4 text-[#169B62]" />
            Lead Acquisition Channels
          </h3>
          {sourcePieData.length === 0 ? (
            <div className="flex-1 min-h-[140px] flex items-center justify-center text-[11px] text-[color:var(--crm-text-tertiary)]">
              No lead source data yet.
            </div>
          ) : (
            <div className="flex items-center gap-3 flex-1 min-h-[180px]">
              <div className="w-36 h-36 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={sourcePieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={34} outerRadius={60} labelLine={false}>
                      {sourcePieData.map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0F172A', borderColor: '#0F172A', borderRadius: '12px', fontSize: '11px', color: '#fff' }}
                      itemStyle={{ color: '#EDF1FA' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-col gap-1.5 flex-1 min-w-0 text-[11px]">
                {sourcePieData.map((item: any, idx: number) => (
                  <div key={idx} className="flex items-center justify-between gap-2 min-w-0" title={`${item.name}: ${item.value} (${item.pct}%)`}>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                      <span className="text-[color:var(--crm-text-secondary)] truncate">{item.name}</span>
                    </div>
                    <span className="font-mono text-[color:var(--crm-text-primary)] font-semibold flex-shrink-0">{item.value} ({item.pct}%)</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quick Links / Operations Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Card 1: Today's Action Items */}
        <div className="bg-white p-4 rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs flex flex-col gap-3">
          <div className="flex items-center justify-between border-b pb-2 border-[#DFE4EE]">
            <span className="font-bold text-[color:var(--crm-text-primary)] flex items-center gap-1.5">
              <PhoneCall className="w-4 h-4 text-[#D68A22]" /> Follow-ups Due Today
            </span>
            <Link href="/crm/follow-ups" className="text-[color:var(--crm-brand-700)] hover:underline text-[11px] font-bold">
              View All
            </Link>
          </div>
          {todayFollowUps.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-4 gap-1.5 text-[11px] text-[color:var(--crm-text-secondary)]">
              <span className="font-semibold text-[color:var(--crm-text-primary)]">No follow-ups due today</span>
              {overdueFollowUps.length > 0 ? (
                <Link href="/crm/follow-ups" className="text-rose-700 font-semibold hover:underline">
                  {overdueFollowUps.length} overdue follow-ups need attention →
                </Link>
              ) : (
                <span className="text-[color:var(--crm-text-tertiary)]">You are all caught up.</span>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {todayFollowUps.slice(0, 3).map((f) => (
                <div key={f.id} className="p-2.5 bg-[color:var(--crm-bg-app)] rounded-xl flex items-center justify-between gap-2 border border-[color:var(--crm-border-default)]">
                  <div className="min-w-0">
                    <span className="font-bold text-[color:var(--crm-text-primary)] block truncate">{f.leadOrCustomerName}</span>
                    <span className="text-[10px] text-[color:var(--crm-text-secondary)] block truncate">{f.purpose}</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309] font-mono text-[9px] font-bold border border-[#FDE68A] flex-shrink-0">
                    {f.time}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Card 2: Recent Quotations */}
        <div className="bg-white p-4 rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs flex flex-col gap-3">
          <div className="flex items-center justify-between border-b pb-2 border-[#DFE4EE]">
            <span className="font-bold text-[color:var(--crm-text-primary)] flex items-center gap-1.5">
              <FileCheck2 className="w-4 h-4 text-[#A43D8F]" /> Recent Quotations
            </span>
            <Link href="/crm/quotations" className="text-[color:var(--crm-brand-700)] hover:underline text-[11px] font-bold">
              View All
            </Link>
          </div>
          {quotations.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-4 text-[11px] text-[color:var(--crm-text-tertiary)]">
              No quotations created yet.
            </div>
          ) : (
            <div className="space-y-2">
              {quotations.slice(0, 3).map((q) => (
                <Link
                  key={q.id}
                  href={`/crm/quotations/${encodeURIComponent(q.id || q.quotationNumber)}`}
                  className="p-2.5 bg-[color:var(--crm-bg-app)] hover:bg-slate-50 rounded-xl flex items-center justify-between gap-2 border border-[color:var(--crm-border-default)] transition"
                >
                  <div className="min-w-0">
                    <span className="font-mono font-bold text-[color:var(--crm-brand-700)] block truncate">{q.quotationNumber} ({q.currentRevision})</span>
                    <span className="text-[10px] text-[color:var(--crm-text-secondary)] block truncate">{q.customerName}</span>
                  </div>
                  <span className="font-bold text-[#169B62] text-[11px] font-mono flex-shrink-0">
                    {showAmounts ? formatCurrency(q.latestSummary?.grandTotal || (q.revisions && q.revisions[q.revisions.length - 1]?.grandTotal) || 0) : '—'}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Card 3: Ready for Shop Floor Transition */}
        <div className="bg-white p-4 rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between border-b pb-2 border-[#DFE4EE]">
              <span className="font-bold text-[color:var(--crm-text-primary)] flex items-center gap-1.5">
                <Briefcase className="w-4 h-4 text-[color:var(--crm-brand-700)]" /> CRM → Project Handover
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                {pendingHandoverPOs.length} pending
              </span>
            </div>
            <p className="text-[color:var(--crm-text-secondary)] text-[11px] leading-relaxed">
              {pendingHandoverPOs.length > 0
                ? `${pendingHandoverPOs.length} customer PO${pendingHandoverPOs.length === 1 ? ' is' : 's are'} ready to accept or convert into active projects.`
                : 'All received customer POs have been handed over to Projects.'}
            </p>
          </div>
          <Link
            href="/crm/customer-po"
            className="mt-auto w-full py-2 bg-[color:var(--crm-bg-app)] text-[color:var(--crm-brand-700)] hover:bg-[color:var(--crm-surface-subtle)] border border-[color:var(--crm-border-default)] rounded-xl font-bold flex items-center justify-center gap-1.5 transition"
          >
            <span>Open Customer POs</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
