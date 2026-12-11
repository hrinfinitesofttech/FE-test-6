'use client';

import { isAdminUser } from '@/lib/isAdmin';
import React from 'react';
import Link from 'next/link';
import { useERP } from '../../context/ERPContext';
import { formatCurrency } from '../../lib/utils';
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
  const activeLeads = leads.filter((l) => l.status !== 'won' && l.status !== 'lost').length;
  const wonLeads = leads.filter((l) => l.status === 'won').length;
  const lostLeads = leads.filter((l) => l.status === 'lost').length;

  const todayStr = new Date().toISOString().split('T')[0];
  const todayFollowUps = followUps.filter((f) => f.date === todayStr && f.status === 'pending');
  const overdueFollowUps = followUps.filter((f) => f.date < todayStr && f.status === 'pending');

  const totalPipelineValue = opportunities.reduce((sum, opp) => sum + (Number(opp.estimatedValue) || 0), 0);
  const totalWonValue = salesOrders.reduce((sum, so) => sum + (Number(so.orderValue) || 0), 0);

  const getStageValue = (stage: string) => {
    const opps = opportunities.filter((o) => o.stage === stage);
    const sum = opps.reduce((acc, o) => acc + (Number(o.estimatedValue) || 0), 0);
    return Math.round(sum / 100000);
  };

  // Pipeline Data for Recharts (100% dynamic calculations)
  const pipelineData = [
    { stage: 'Qualification', count: opportunities.filter((o) => o.stage === 'qualification').length, value: getStageValue('qualification') },
    { stage: 'Requirement', count: opportunities.filter((o) => o.stage === 'requirement').length, value: getStageValue('requirement') },
    { stage: 'Technical', count: opportunities.filter((o) => o.stage === 'technical_discussion').length, value: getStageValue('technical_discussion') },
    { stage: 'Quotation', count: opportunities.filter((o) => o.stage === 'quotation').length, value: getStageValue('quotation') },
    { stage: 'Negotiation', count: opportunities.filter((o) => o.stage === 'negotiation').length, value: getStageValue('negotiation') },
    { stage: 'Won Orders', count: salesOrders.length, value: showAmounts ? Math.round(totalWonValue / 100000) : 0 },
  ];

  // Lead Source Distribution
  const sourceCounts: Record<string, number> = {};
  leads.forEach((l) => {
    sourceCounts[l.source] = (sourceCounts[l.source] || 0) + 1;
  });
  const sourcePieData = Object.entries(sourceCounts).map(([key, value]) => ({
    name: key?.replace('_', ' ')?.toUpperCase(),
    value,
  }));
  const PIE_COLORS = ['#14B8A6', '#0E91B2', '#169B62', '#0F766E', '#A43D8F', '#D68A22'];

  return (
    <div className="space-y-4 md:space-y-5 text-xs pb-10">
      <h1 className="sr-only">CRM &amp; Sales Dashboard</h1>

      {/* KPI Summary Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-semibold text-[color:var(--crm-text-secondary)] uppercase tracking-wider block">Total Leads</span>
            <span className="text-xl sm:text-2xl font-bold text-[color:var(--crm-text-primary)] font-mono block mt-1">{totalLeads}</span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-[color:var(--crm-surface-subtle)] text-[10px] text-[#0E91B2] font-semibold flex items-center gap-1">
            <UserPlus className="w-3 h-3" /> {newLeads} New Uncontacted
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-semibold text-[color:var(--crm-text-secondary)] uppercase tracking-wider block">Follow-ups Today</span>
            <span className="text-xl sm:text-2xl font-bold text-[#D68A22] font-mono block mt-1">{todayFollowUps.length}</span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-[color:var(--crm-surface-subtle)] text-[10px] text-[#D94C64] font-semibold flex items-center gap-1">
            <Clock className="w-3 h-3" /> {overdueFollowUps.length} Overdue
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-semibold text-[color:var(--crm-text-secondary)] uppercase tracking-wider block">Quotations Sent</span>
            <span className="text-xl sm:text-2xl font-bold text-[#A43D8F] font-mono block mt-1">{quotations.length}</span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-[color:var(--crm-surface-subtle)] text-[10px] text-[color:var(--crm-text-secondary)] font-medium block">
            Multi-Revision Supported
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-semibold text-[color:var(--crm-text-secondary)] uppercase tracking-wider block">Active Pipeline</span>
            <span className="text-xl sm:text-2xl font-bold text-[color:var(--crm-text-primary)] font-mono block mt-1">
              {formatCurrency(totalPipelineValue)}
            </span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-[color:var(--crm-surface-subtle)] text-[10px] text-[#169B62] font-semibold block">
            {opportunities.length} Open Deals
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-semibold text-[color:var(--crm-text-secondary)] uppercase tracking-wider block">Confirmed Orders Won</span>
            <span className="text-xl sm:text-2xl font-bold text-[#169B62] font-mono block mt-1">
              {showAmounts ? formatCurrency(totalWonValue) : '—'}
            </span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-[color:var(--crm-surface-subtle)] text-[10px] text-[#169B62] font-bold block">
            {salesOrders.length} Sales Orders (In Mfg)
          </div>
        </div>
      </div>

      {/* Analytics Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-5">
        {/* Chart 1: Pipeline Breakdown */}
        <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[color:var(--crm-text-primary)] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[color:var(--crm-brand-700)]" />
              Sales Opportunity Pipeline by Value (₹ in Lakhs)
            </h3>
            <span className="text-[11px] text-[color:var(--crm-text-tertiary)] font-medium">Weighted Probability</span>
          </div>

          <div className="h-60 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pipelineData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E7EF" opacity={0.5} />
                <XAxis dataKey="stage" tick={{ fontSize: 10, fill: '#475467' }} />
                <YAxis tick={{ fontSize: 10, fill: '#475467' }} />
                <Tooltip
                  formatter={(val: any) => [`₹ ${val} Lakhs`, 'Pipeline Value']}
                  contentStyle={{ backgroundColor: '#0F172A', borderColor: '#0F172A', color: '#fff', borderRadius: '12px', fontSize: '11px' }}
                  itemStyle={{ color: '#EDF1FA' }}
                  cursor={{ fill: '#EAEDF3' }}
                />
                <Bar dataKey="value" fill="#0F766E" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Lead Sources */}
        <div className="bg-white p-5 rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs space-y-3">
          <h3 className="text-sm font-bold text-[color:var(--crm-text-primary)] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#169B62]" />
            Lead Acquisition Channels
          </h3>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={sourcePieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} labelLine={false}>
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
          <div className="grid grid-cols-2 gap-1.5 pt-1 text-[10px]">
            {sourcePieData.map((item: any, idx: number) => (
              <div key={idx} className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                <span className="text-[color:var(--crm-text-secondary)] truncate">{item.name} ({item.value})</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Quick Links / Operations Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Card 1: Today's Action Items */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b pb-2 border-[#DFE4EE]">
            <span className="font-bold text-[color:var(--crm-text-primary)] flex items-center gap-1.5">
              <PhoneCall className="w-4 h-4 text-[#D68A22]" /> Follow-ups Due Today
            </span>
            <Link href="/crm/follow-ups" className="text-[color:var(--crm-brand-700)] hover:underline text-[11px] font-bold">
              View All
            </Link>
          </div>
          <div className="space-y-2">
            {todayFollowUps.slice(0, 3).map((f) => (
              <div key={f.id} className="p-2.5 bg-[color:var(--crm-bg-app)] rounded-xl flex items-center justify-between border border-[color:var(--crm-border-default)]">
                <div>
                  <span className="font-bold text-[color:var(--crm-text-primary)] block truncate">{f.leadOrCustomerName}</span>
                  <span className="text-[10px] text-[color:var(--crm-text-secondary)] block truncate">{f.purpose}</span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309] font-mono text-[9px] font-bold border border-[#FDE68A]">
                  {f.time}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Card 2: Recent Quotations */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b pb-2 border-[#DFE4EE]">
            <span className="font-bold text-[color:var(--crm-text-primary)] flex items-center gap-1.5">
              <FileCheck2 className="w-4 h-4 text-[#A43D8F]" /> Recent Quotations
            </span>
            <Link href="/crm/quotations" className="text-[color:var(--crm-brand-700)] hover:underline text-[11px] font-bold">
              View All
            </Link>
          </div>
          <div className="space-y-2">
            {quotations.slice(0, 3).map((q) => (
              <div key={q.id} className="p-2.5 bg-[color:var(--crm-bg-app)] rounded-xl flex items-center justify-between border border-[color:var(--crm-border-default)]">
                <div>
                  <span className="font-mono font-bold text-[color:var(--crm-brand-700)] block">{q.quotationNumber} ({q.currentRevision})</span>
                  <span className="text-[10px] text-[color:var(--crm-text-secondary)] block truncate">{q.customerName}</span>
                </div>
                <span className="font-bold text-[#169B62] text-[11px] font-mono">
                  {formatCurrency(q.latestSummary?.grandTotal || (q.revisions && q.revisions[q.revisions.length - 1]?.grandTotal) || 0)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Card 3: Ready for Shop Floor Transition */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b pb-2 border-[#DFE4EE]">
            <span className="font-bold text-[color:var(--crm-text-primary)] flex items-center gap-1.5">
              <Briefcase className="w-4 h-4 text-[color:var(--crm-brand-700)]" /> CRM → Project Handover
            </span>
            <Link href="/crm/customer-po" className="text-[color:var(--crm-brand-700)] hover:underline text-[11px] font-bold">
              Customer POs
            </Link>
          </div>
          <p className="text-[color:var(--crm-text-secondary)] text-[11px] leading-relaxed">
            Received customer purchase orders can be managed and converted into active projects seamlessly.
          </p>
          <Link
            href="/crm/customer-po"
            className="w-full py-2 bg-[color:var(--crm-bg-app)] text-[color:var(--crm-brand-700)] hover:bg-[color:var(--crm-surface-subtle)] border border-[color:var(--crm-border-default)] rounded-xl font-bold flex items-center justify-center gap-1.5 transition"
          >
            <span>Open Customer POs</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
