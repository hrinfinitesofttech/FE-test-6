'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useERP } from '../../../context/ERPContext';
import { ERPListPageLayout, ERPColumn } from '../../../components/ui/ERPListPageLayout';
import { StatusBadge } from '../../../components/workflow/StatusBadge';
import { Quotation } from '../../../types/crm';
import { fmtInrCompact, formatCurrency, formatDate } from '../../../lib/utils';
import { FileCheck2, ArrowUpRight, Filter, Briefcase, Eye, Pencil } from 'lucide-react';

export default function QuotationsListPage() {
  const router = useRouter();
  const { quotations, customerPOs } = useERP();
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const getSummary = (q: Quotation) => {
    if (q.latestSummary) return q.latestSummary;
    const revs = q.revisions || [];
    const lastRev = revs[revs.length - 1];
    return {
      machineProduct: lastRev?.items?.[0]?.productName || 'Process Equipment',
      grandTotal: lastRev?.grandTotal || 0,
      status: lastRev?.status || 'draft',
    };
  };

  const filteredQuotations = useMemo(() => {
    const list = quotations.filter((q) => {
      const summary = getSummary(q);
      if (statusFilter !== 'all' && summary.status !== statusFilter) return false;
      return true;
    });

    const seenNumbers = new Set<string>();
    const seenSemantic = new Set<string>();
    return list.filter((q) => {
      const qNo = String(q.quotationNumber || q.id || '').trim();
      if (!qNo || seenNumbers.has(qNo)) return false;
      seenNumbers.add(qNo);

      const summary = getSummary(q);
      const cust = (q.customerName || '').toLowerCase().trim();
      const prod = (summary.machineProduct || '').toLowerCase().trim();
      const amt = Math.round(Number(summary.grandTotal) || 0);

      if (cust && cust !== 'customer' && prod && prod !== 'process equipment' && amt > 0) {
        const semKey = `${cust}__${prod}__${amt}`;
        if (seenSemantic.has(semKey)) return false;
        seenSemantic.add(semKey);
      }
      return true;
    });
  }, [quotations, statusFilter]);

  const columns: ERPColumn<Quotation>[] = [
    {
      key: 'quotationNumber',
      header: 'Quotation',
      cell: (q) => {
        const revCount = (q.revisions || []).length;
        return (
          <div className="leading-tight">
            <div className="font-semibold text-crm-brand-700 erp-num">{q.quotationNumber}</div>
            <div className="text-xs text-slate-500 erp-num mt-0.5">
              {q.currentRevision || 'Rev-00'} · {revCount} {revCount === 1 ? 'rev' : 'revs'}
            </div>
          </div>
        );
      },
    },
    {
      key: 'customerName',
      header: 'Customer',
      cell: (q) => (
        <div className="leading-tight max-w-[210px] min-w-[150px]">
          <div className="font-semibold text-slate-900 truncate">{q.customerName || '—'}</div>
          <div className="text-xs text-slate-500 truncate mt-0.5">{q.contactPerson || '—'}</div>
        </div>
      ),
    },
    {
      key: 'machineProduct',
      header: 'Equipment',
      cell: (q) => {
        const summary = getSummary(q);
        return (
          <span className="text-slate-700 block max-w-[240px] truncate" title={summary.machineProduct}>
            {summary.machineProduct}
          </span>
        );
      },
    },
    {
      key: 'grandTotal',
      header: 'Amount',
      className: 'text-right',
      cell: (q) => (
        <span className="font-semibold text-slate-900 erp-num whitespace-nowrap">{formatCurrency(getSummary(q).grandTotal)}</span>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      cell: (q) => <span className="text-slate-600 erp-num whitespace-nowrap">{formatDate(q.date)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      cell: (q) => <StatusBadge status={getSummary(q).status as any} />,
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      cell: (q) => {
        const existingPO = (customerPOs || []).find(
          (po) =>
            (po.quotationId && (po.quotationId === q.id || po.quotationId === q.quotationNumber)) ||
            (po.quotationNumber && (po.quotationNumber === q.quotationNumber || po.quotationNumber === q.id))
        );
        const base = 'w-8 h-8 flex items-center justify-center rounded-md transition cursor-pointer';
        const idle = 'text-slate-500 hover:text-crm-brand-700 hover:bg-crm-brand-50';
        return (
          <div className="flex items-center justify-end gap-0.5 whitespace-nowrap" onClick={(ev) => ev.stopPropagation()}>
            <Link href={`/crm/quotations/${q.id}`} className={`${base} ${idle}`} title="View quotation & revisions">
              <Eye className="w-4 h-4" />
            </Link>
            <Link href={`/crm/quotations/${q.id}/edit`} className={`${base} ${idle}`} title="Edit quotation">
              <Pencil className="w-4 h-4" />
            </Link>
            <button
              onClick={() =>
                existingPO
                  ? router.push(`/crm/customer-po?search=${encodeURIComponent(existingPO.poNumber || q.quotationNumber)}`)
                  : router.push(`/crm/customer-po/new?quotationId=${encodeURIComponent(q.id)}`)
              }
              className={`${base} ${existingPO ? 'text-crm-brand-700 bg-crm-brand-50 hover:bg-crm-brand-100' : idle}`}
              title={existingPO ? `View customer PO (${existingPO.poNumber})` : 'Register customer PO'}
            >
              <Briefcase className="w-4 h-4" />
            </button>
          </div>
        );
      },
    },
  ];

  const handleExportCSV = () => {
    const csv = [
      'Quotation No,Revision,Customer,Contact,Equipment Scope,Grand Total,Date,Status',
      ...filteredQuotations.map((q) => {
        const summary = getSummary(q);
        return `"${q.quotationNumber}","${q.currentRevision || 'Rev-00'}","${q.customerName || ''}","${q.contactPerson || ''}","${summary.machineProduct}","${summary.grandTotal}","${q.date}","${summary.status}"`;
      }),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Quotations_Register_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  const totalQuotedAmount = useMemo(
    () => filteredQuotations.reduce((sum, q) => sum + (Number(getSummary(q).grandTotal) || 0), 0),
    [filteredQuotations]
  );

  return (
    <div className="space-y-2">
      <ERPListPageLayout<Quotation>
        breadcrumbs={['DASHBOARD', 'CRM & SALES', 'QUOTATIONS']}
        title="Quotations"
        columns={columns}
        data={filteredQuotations}
        searchPlaceholder="Search quotation, customer…"
        addNewLabel="New quotation"
        addNewHref="/crm/quotations/new"
        onExport={handleExportCSV}
        onRowClick={(q) => router.push(`/crm/quotations/${q.id}`)}
        footerSummary={
          <span
            className="text-xs text-slate-600 pl-2 border-l border-[color:var(--line)]"
            title={`Exact total across ${filteredQuotations.length} quotations: ${formatCurrency(totalQuotedAmount)}`}
          >
            Total: <strong className="text-slate-900">{fmtInrCompact(totalQuotedAmount)}</strong> ({formatCurrency(totalQuotedAmount)})
          </span>
        }
        filterDrawerContent={
          <select
            value={statusFilter}
            onChange={(ev) => setStatusFilter(ev.target.value)}
            className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-[13px] font-medium text-slate-700 cursor-pointer"
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="internal_review">Internal review</option>
            <option value="approved">Approved</option>
            <option value="sent">Sent to customer</option>
            <option value="accepted">Accepted</option>
            <option value="rejected">Rejected</option>
          </select>
        }
      />
    </div>
  );
}
