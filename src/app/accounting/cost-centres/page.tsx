'use client';

import React from 'react';
import { CrudTable, PageHeader } from '../../../components/accounting/FinKit';

/** Cost centres: tag expenses and costs by department / project for the reports. */
export default function CostCentresPage() {
  return (
    <div className="p-4 md:p-6 space-y-4 text-[color:var(--crm-text-primary)]">
      <PageHeader title="Cost Centres" subtitle="Departments and activities that costs are tagged to. Choose one when booking an expense or a job cost." />
      <CrudTable path="/cost-centers" title="Cost centre" addLabel="Add" defaults={{ status: 'Active' }}
        beforeSave={(v) => ({ ...v, id: v.id || v.costCenterCode })}
        fields={[{ key: 'costCenterCode', label: 'Code', required: true }, { key: 'costCenterName', label: 'Name', required: true }, { key: 'department', label: 'Department' }, { key: 'managerName', label: 'Manager' },
          { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive'] }]}
        cols={[{ key: 'costCenterCode', label: 'Code' }, { key: 'costCenterName', label: 'Name' }, { key: 'department', label: 'Department' }, { key: 'managerName', label: 'Manager' }, { key: 'status', label: 'Status' }]} />
    </div>
  );
}
