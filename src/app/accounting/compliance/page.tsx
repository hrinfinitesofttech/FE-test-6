'use client';

import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { CrudTable, ErrorBox, Loading, PageHeader, Stat, api, btn, act, fmtDate, today, useLoad } from '../../../components/accounting/FinKit';

export default function CompliancePage() {
  const { data, loading, error, reload } = useLoad(() => api.get('/finance-reports/compliance-due/'), []);
  return (
    <div className="p-4 md:p-6 space-y-4 text-[color:var(--crm-text-primary)]">
      <PageHeader title="Statutory Compliance" subtitle="Registrations, licences, returns and notices with their due dates. Not every item applies to every company: mark what does not apply, and have your CA / consultant confirm the rest." />
      {loading ? <Loading /> : error ? <ErrorBox msg={error} retry={reload} /> : (
        <div className="grid grid-cols-3 gap-3"><Stat label="Overdue" value={data.overdue} tone={data.overdue ? 'bad' : 'good'} /><Stat label="Due soon (within reminder days)" value={data.dueSoon} tone={data.dueSoon ? 'warn' : 'good'} /><Stat label="Open items with a due date" value={data.rows.length} /></div>
      )}
      <CrudTable path="/compliance-items" title="Compliance item" addLabel="Add" defaults={{ category: 'Statutory', frequency: 'Yearly', status: 'Pending', applicable: true, reminderDays: 15 }}
        fields={[{ key: 'name', label: 'Compliance', required: true, span: 2 }, { key: 'category', label: 'Category', type: 'select', options: ['GST', 'TDS', 'Tax', 'MSME', 'Labour', 'Licence', 'Environment', 'Insurance', 'Registration', 'Statutory'] },
          { key: 'applicable', label: 'Applicable to us', type: 'checkbox', hint: 'Untick if it does not apply' }, { key: 'authority', label: 'Authority / department' }, { key: 'registrationNo', label: 'Registration / licence no.' },
          { key: 'frequency', label: 'Frequency', type: 'select', options: ['Monthly', 'Quarterly', 'Half-yearly', 'Yearly', 'One-time', 'As needed'] }, { key: 'dueDate', label: 'Next due date', type: 'date' },
          { key: 'lastFiledDate', label: 'Last filed / renewed', type: 'date' }, { key: 'status', label: 'Status', type: 'select', options: ['Pending', 'Filed', 'Overdue', 'Not applicable'] },
          { key: 'reminderDays', label: 'Remind before (days)', type: 'number' }, { key: 'responsible', label: 'Responsible person' }, { key: 'documentUrl', label: 'Document link' }, { key: 'notes', label: 'Notes', type: 'textarea' }]}
        beforeSave={(v) => ({ ...v, dueDate: v.dueDate || null, lastFiledDate: v.lastFiledDate || null, reminderDays: Number(v.reminderDays) || 15 })}
        cols={[{ key: 'name', label: 'Compliance' }, { key: 'category', label: 'Category' }, { key: 'frequency', label: 'Frequency' }, { key: 'registrationNo', label: 'Reg. no.' },
          { key: 'dueDate', label: 'Due', render: (r) => { const late = r.dueDate && r.dueDate < today() && r.status !== 'Filed' && r.applicable; return <span className={late ? 'text-rose-700 font-bold inline-flex items-center gap-1' : ''}>{late && <AlertTriangle className="w-3 h-3" />}{fmtDate(r.dueDate)}</span>; } },
          { key: 'applicable', label: 'Applies', render: (r) => (r.applicable ? 'Yes' : 'No') }, { key: 'status', label: 'Status' }]}
        extra={(r, rl) => r.status !== 'Filed' && r.applicable ? <button className={btn} onClick={async () => { if (await act(() => api.patch(`/compliance-items/${r.id}/`, { status: 'Filed', lastFiledDate: today() }), 'Marked as filed')) { rl(); reload(); } }}>Mark filed</button> : null} />
    </div>
  );
}
