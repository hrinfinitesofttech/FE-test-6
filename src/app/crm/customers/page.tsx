'use client';

import React, { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useERP } from '../../../context/ERPContext';
import { ERPListPageLayout, ERPColumn } from '../../../components/ui/ERPListPageLayout';
import { CustomersExcelImport } from '../../../components/common/EntityImports';
import { Customer } from '../../../types/crm';
import { formatCurrency } from '../../../lib/utils';
import { CheckCircle2, Building2 } from 'lucide-react';
import { toast } from '../../../context/ToastContext';
import { UmaLoader } from '@/components/common/UmaLoader';

function CustomerMasterListContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { customers, deleteCustomer, isInitialLoading } = useERP();

  const createdParam = searchParams?.get('created');
  const updatedParam = searchParams?.get('updated');

  const handleEdit = (c: Customer) => {
    const targetId = c.id || c.customerCode || '';
    if (targetId) {
      router.push(`/crm/customers/${encodeURIComponent(targetId)}/edit`);
    }
  };

  const handleDelete = (c: Customer) => {
    toast.confirm({
      title: 'Delete Customer',
      message: `Are you sure you want to delete customer "${c.companyName}"? This action cannot be undone.`,
      confirmText: 'Yes, Delete',
      cancelText: 'Cancel',
      variant: 'danger',
      onConfirm: () => {
        if (deleteCustomer) {
          deleteCustomer(c.id);
        }
        toast.success(`Customer "${c.companyName}" deleted successfully.`);
      },
    });
  };

  const columns: ERPColumn<Customer>[] = [
    {
      key: 'customerCode',
      header: 'Code',
      isCodeLink: true,
      onCodeClick: handleEdit,
      cell: (c) => (
        <button
          onClick={() => handleEdit(c)}
          className="text-[color:var(--crm-brand-700)] hover:text-crm-brand-800 hover:underline font-bold font-mono text-xs cursor-pointer text-left"
        >
          {c.customerCode || c.id}
        </button>
      ),
    },
    {
      key: 'companyName',
      header: 'Company',
      cell: (c) => (
        <div>
          <span className="font-bold text-[#1E293B] block">{c.companyName}</span>
          <span className="text-[11px] text-[#64748B]">{c.industry || 'Heavy Engineering'}</span>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Contact',
      cell: (c) => (
        <div className="leading-tight min-w-[160px] max-w-[230px]">
          <span className="text-[#334155] font-semibold block truncate" title={c.contactPerson || ''}>{c.contactPerson || '—'}</span>
          {c.mobile && (
            <span className="text-[11px] text-[#475467] font-mono block">{c.mobile}</span>
          )}
          {c.email && (
            <span className="text-[11px] text-[#64748B] block truncate" title={c.email}>{c.email}</span>
          )}
        </div>
      ),
    },
    {
      key: 'city',
      header: 'City',
      cell: (c) => (
        <span className="text-[#334155] text-xs">
          {c.city || 'Vadodara'}{c.state ? `, ${c.state}` : ''}
        </span>
      ),
    },
    {
      key: 'gstin',
      header: 'GSTIN / PAN',
      cell: (c) => (
        <div className="space-y-0.5">
          <span className={c.gstin ? 'font-mono text-[#334155] font-semibold text-xs block' : 'text-[11px] text-slate-400 italic block'} title={c.gstin || 'GSTIN not provided'}>
            {c.gstin || 'Not provided'}
          </span>
          {c.pan && (
            <span className="font-mono text-[#64748B] text-[10px] block">
              PAN: {c.pan}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Tier',
      className: 'hidden xl:table-cell',
      cell: (c) => {
        const cat = (c.category || 'standard').toLowerCase();
        const colors: Record<string, string> = {
          platinum: 'bg-purple-100 text-purple-800 border-purple-200',
          gold: 'bg-amber-100 text-amber-800 border-amber-200',
          silver: 'bg-slate-100 text-slate-800 border-slate-200',
          standard: 'bg-blue-100 text-blue-800 border-blue-200',
        };
        return (
          <span
            className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border capitalize ${
              colors[cat] || colors.standard
            }`}
          >
            {c.category || 'Standard'}
          </span>
        );
      },
    },
    {
      key: 'creditLimit',
      header: 'Credit terms',
      className: 'hidden 2xl:table-cell',
      cell: (c) => {
        const limit = Number(c.creditLimit) || 0;
        return (
          <div className="space-y-0.5 text-xs">
            <span className="font-semibold text-[#1E293B] block">
              {limit > 0 ? formatCurrency(limit) : 'Advance / Prepaid'}
            </span>
            <span className="text-[10px] text-[#64748B] block">
              {c.paymentTerms || (limit > 0 ? 'Credit terms' : '30% advance, balance against PI')}
            </span>
          </div>
        );
      },
    },
  ];

  return (
    <div className="flex flex-col space-y-2">
      {createdParam && (
        <div className="mx-4 sm:mx-6 mt-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>Customer &quot;{decodeURIComponent(createdParam)}&quot; registered successfully!</span>
        </div>
      )}

      {updatedParam && (
        <div className="mx-4 sm:mx-6 mt-4 p-3 bg-blue-50 border border-blue-200 text-blue-800 rounded-xl text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-blue-600 flex-shrink-0" />
          <span>Customer &quot;{decodeURIComponent(updatedParam)}&quot; updated successfully!</span>
        </div>
      )}

      <ERPListPageLayout<Customer>
        breadcrumbs={['DASHBOARD', 'CRM', 'CUSTOMER MASTER']}
        data={customers}
        columns={columns}
        searchPlaceholder="Search customer, city, GSTIN…"
        addNewHref="/crm/customers/add"
        addNewLabel="Add Customer"
        extraHeaderActions={<CustomersExcelImport />}
        onEdit={handleEdit}
        onDelete={handleDelete}
        isLoading={isInitialLoading}
        defaultPageSize={50}
        pageSizeOptions={[10, 25, 50, 100]}
        getRowKey={(c, i) => c.id || c.customerCode || i}
      />
    </div>
  );
}

export default function CustomerMasterListPage() {
  return (
    <Suspense fallback={<UmaLoader />}>
      <CustomerMasterListContent />
    </Suspense>
  );
}
