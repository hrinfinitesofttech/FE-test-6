'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import SearchableSelect from '@/components/common/SearchableSelect';
import { Header, Table } from '@/components/shared/listKit';
import { btnGhost, btnPrimary, cardCls, errText, inputCls } from '@/components/shared/ui';
import { useERP } from '@/context/ERPContext';
import { toast } from '@/context/ToastContext';
import { api, request } from '@/lib/apiClient';
import { isAdminUser } from '@/lib/isAdmin';

interface Person { id: string; name: string; username: string; department: string; designation: string; approverId: string }

/** Who approves whose requests. Super admin and admins only (the server checks this too). */
export default function ApprovalSetupPage() {
  const { currentUser } = useERP();
  const allowed = isAdminUser(currentUser);
  const [people, setPeople] = useState<Person[] | null>(null);
  const [problem, setProblem] = useState('');
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [onlySet, setOnlySet] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulk, setBulk] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data: any = await request<any>('/approval-routes/', { method: 'GET' }, true);
      setPeople(data?.users || []);
      setProblem('');
    } catch (e: any) {
      setPeople([]);
      setProblem(errText(e));
    }
  }, []);

  useEffect(() => { if (allowed) load(); }, [allowed, load]);

  const options = useMemo(() => [
    { value: '', label: 'Department rules (no fixed approver)' },
    ...(people || []).map((p) => ({ value: p.id, label: `${p.name} — ${p.department || p.username}`, keywords: p.username })),
  ], [people]);
  const departments = useMemo(() => Array.from(new Set((people || []).map((p) => p.department).filter(Boolean))).sort(), [people]);

  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = people && people.filter((p) =>
    (!department || p.department === department) && (!onlySet || p.approverId)
    && words.every((w) => `${p.name} ${p.username} ${p.designation} ${p.department}`.toLowerCase().includes(w)));
  const allPicked = !!shown?.length && shown.every((p) => picked.has(p.id));

  const save = async (userIds: string[], approverId: string) => {
    setBusy(true);
    try {
      const res: any = await api.post('/approval-routes/', { userIds, approverId });
      toast.success(res?.updated ? `Saved for ${res.updated} employee(s)` : 'Nothing to change: nobody approves their own requests.');
      setPicked(new Set());
      await load();
    } catch (e: any) {
      toast.error(errText(e));
    }
    setBusy(false);
  };

  const toggle = (id: string) => setPicked((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  if (!allowed) return <p className="p-6 text-sm font-semibold text-slate-600">Only the super admin and admins can open Approval Setup.</p>;

  return (
    <div className="p-4 space-y-3">
      <Header title="Approval Setup" problem={problem}
        hint="Choose who approves each employee's requests: quotations, purchase requisitions and orders, design, nesting, leave and attendance. Without a choice the department head or admin approves, as before." />

      <div className={`${cardCls} p-3 flex flex-wrap items-center gap-2`}>
        <input className={`${inputCls} !w-60`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, username..." aria-label="Search employees" />
        <select className={`${inputCls} !w-56`} value={department} onChange={(e) => setDepartment(e.target.value)} aria-label="Department">
          <option value="">All departments</option>
          {departments.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 cursor-pointer">
          <input type="checkbox" checked={onlySet} onChange={(e) => setOnlySet(e.target.checked)} /> Only with an approver
        </label>
        <span className="ml-auto text-xs text-slate-500">{shown?.length ?? 0} employee(s)</span>
      </div>

      {picked.size > 0 && (
        <div className={`${cardCls} p-3 flex flex-wrap items-center gap-2`} data-testid="bulk-bar">
          <b className="text-xs">{picked.size} selected: send their requests to</b>
          <div className="w-72"><SearchableSelect options={options} value={bulk} onChange={setBulk} placeholder="Choose approver" /></div>
          <button type="button" className={btnPrimary} disabled={busy} onClick={() => save(Array.from(picked), bulk)}>Save for selected</button>
          <button type="button" className={btnGhost} onClick={() => setPicked(new Set())}>Clear</button>
        </div>
      )}

      <Table head={['', 'Employee', 'Department', 'Designation', 'Requests go to']} rows={shown} empty="No employee matches.">
        {shown?.map((p) => (
          <tr key={p.id}>
            <td className="w-8">
              <input type="checkbox" checked={picked.has(p.id)} onChange={() => toggle(p.id)} aria-label={`Select ${p.name}`} />
            </td>
            <td><b>{p.name}</b><span className="block text-slate-500">{p.username}</span></td>
            <td>{p.department || '-'}</td>
            <td>{p.designation || '-'}</td>
            <td className="min-w-[280px]">
              <SearchableSelect options={options.filter((o) => o.value !== p.id)} value={p.approverId} onChange={(v) => v !== p.approverId && save([p.id], v)} placeholder="Department rules" />
            </td>
          </tr>
        ))}
      </Table>

      {!!shown?.length && (
        <button type="button" className={btnGhost} onClick={() => setPicked(allPicked ? new Set() : new Set(shown.map((p) => p.id)))}>
          {allPicked ? 'Unselect all' : `Select all ${shown.length} shown`}
        </button>
      )}
    </div>
  );
}
