'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import SearchableSelect from '@/components/common/SearchableSelect';
import { Header, Table } from '@/components/shared/listKit';
import { btnGhost, btnPrimary, cardCls, errText, inputCls } from '@/components/shared/ui';
import { useERP } from '@/context/ERPContext';
import { toast } from '@/context/ToastContext';
import { api, request } from '@/lib/apiClient';
import { isAdminUser } from '@/lib/isAdmin';

interface Person {
  id: string;
  name: string;
  username: string;
  department: string;
  designation: string;
  roleType?: string;
  role_type?: string;
  isSuperuser?: boolean;
  is_superuser?: boolean;
  isFamilyMember?: boolean;
  is_family_member?: boolean;
  approverId: string;
}

const roleOf = (p: Person) => String(p.roleType || p.role_type || 'employee').toLowerCase();
const isSuperPerson = (p: Person) => Boolean(p.isSuperuser || p.is_superuser) || roleOf(p) === 'super_admin' || p.username === 'admin';
const isManagerOrHead = (p: Person) =>
  !isSuperPerson(p) &&
  (roleOf(p) === 'department_manager' ||
    roleOf(p) === 'admin' ||
    Boolean(p.isFamilyMember || p.is_family_member) ||
    /\b(head|manager|director)\b/i.test(p.designation || ''));

const roleBadge = (p: Person) => {
  if (isSuperPerson(p)) return { label: 'Super Admin', cls: 'bg-purple-50 text-purple-800 border-purple-200' };
  if (roleOf(p) === 'admin' || p.isFamilyMember || p.is_family_member) return { label: 'Admin', cls: 'bg-indigo-50 text-indigo-800 border-indigo-200' };
  if (isManagerOrHead(p)) return { label: 'Manager / Head', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
  return { label: 'Staff', cls: 'bg-slate-50 text-slate-600 border-slate-200' };
};

/** Who approves whose requests. Super admin and admins only (the server checks this too). */
export default function ApprovalSetupPage() {
  const { currentUser } = useERP();
  const allowed = isAdminUser(currentUser);
  const [people, setPeople] = useState<Person[] | null>(null);
  const [problem, setProblem] = useState('');
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'heads' | 'staff'>('all');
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
    ...(people || []).map((p) => ({
      value: p.id,
      label: `${p.name} (${roleBadge(p).label}) — ${p.department || p.username}`,
      keywords: `${p.username} ${roleBadge(p).label} ${p.designation || ''}`,
    })),
  ], [people]);
  const departments = useMemo(() => Array.from(new Set((people || []).map((p) => p.department).filter(Boolean))).sort(), [people]);
  const assignedCount = (people || []).filter((p) => p.approverId).length;
  const unassignedCount = (people || []).length - assignedCount;
  const superAdmin = useMemo(() => (people || []).find(isSuperPerson) || null, [people]);

  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = people && people.filter((p) =>
    (!department || p.department === department) &&
    (!onlySet || p.approverId) &&
    (roleFilter === 'all' || (roleFilter === 'heads' ? isManagerOrHead(p) : !isManagerOrHead(p) && !isSuperPerson(p))) &&
    words.every((w) => `${p.name} ${p.username} ${p.designation} ${p.department}`.toLowerCase().includes(w)));
  const allPicked = !!shown?.length && shown.every((p) => picked.has(p.id));

  const routeHeadsToSuperAdmin = () => {
    if (!people || !superAdmin) {
      toast.warning('No active Super Admin found to route managers/heads to.');
      return;
    }
    const targets = people.filter((p) => isManagerOrHead(p) && !p.approverId && p.id !== superAdmin.id);
    if (!targets.length) {
      toast.info('All managers / department heads already have an approver assigned.');
      return;
    }
    toast.confirm({
      title: 'Route Managers & Heads to Super Admin',
      message: `Assign ${targets.length} unassigned manager(s) / department head(s) to send approvals to ${superAdmin.name}?`,
      confirmText: 'Assign All',
      cancelText: 'Cancel',
      onConfirm: () => save(targets.map((p) => p.id), superAdmin.id),
    });
  };

  const routeStaffToDeptHeads = () => {
    if (!people) return;
    const byDept = new Map<string, string[]>();
    const headByDept = new Map<string, Person>();
    for (const p of people) {
      const dept = p.department.trim().toLowerCase();
      if (!dept || !isManagerOrHead(p)) continue;
      if (!headByDept.has(dept)) headByDept.set(dept, p);
    }
    for (const p of people) {
      if (p.approverId || isSuperPerson(p) || isManagerOrHead(p)) continue;
      const head = headByDept.get(p.department.trim().toLowerCase());
      if (!head || head.id === p.id) continue;
      const list = byDept.get(head.id) || [];
      list.push(p.id);
      byDept.set(head.id, list);
    }
    const total = Array.from(byDept.values()).reduce((s, ids) => s + ids.length, 0);
    if (!total) {
      toast.info('No unassigned staff found with a matching department head.');
      return;
    }
    toast.confirm({
      title: 'Route Staff to Their Department Heads',
      message: `Assign ${total} unassigned employee(s) across ${byDept.size} department(s) to their respective department head / manager?`,
      confirmText: 'Assign All',
      cancelText: 'Cancel',
      onConfirm: async () => {
        setBusy(true);
        try {
          let updated = 0;
          for (const [approverId, userIds] of Array.from(byDept.entries())) {
            const res: any = await api.post('/approval-routes/', { userIds, approverId });
            updated += Number(res?.updated || 0);
          }
          toast.success(`Assigned ${updated} employee(s) to their department head.`);
          await load();
        } catch (e: any) {
          toast.error(errText(e));
        }
        setBusy(false);
      },
    });
  };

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
        hint="Choose who approves each employee's requests: quotations, purchase requisitions and orders, design, nesting, leave, attendance, payroll and full & final settlements. Without a choice the department head or admin approves, as before." />

      {people && (() => {
        const deptsWithoutFixed = Array.from(new Set(
          people.filter((p) => !p.approverId && !isSuperPerson(p) && p.department).map((p) => p.department)
        )).sort();
        if (!deptsWithoutFixed.length) return null;
        const crmMissing = people.filter((p) => !p.approverId && !isSuperPerson(p) && /crm|sales/i.test(p.department || ''));
        return (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 space-y-1">
            <div className="font-bold">
              {deptsWithoutFixed.length} department(s) still have employees on &ldquo;Department rules (no fixed approver)&rdquo;
              {crmMissing.length ? ` — including ${crmMissing.length} in CRM & Sales` : ''}.
            </div>
            <div className="text-[11px] text-amber-800">
              Fallback rules: Staff → their own department head (never another department&apos;s head) · Department Head / Super Admin → another authorized approver or Super Admin. Set fixed approvers below or use the quick routing buttons.
            </div>
          </div>
        );
      })()}

      <div className={`${cardCls} p-3 flex flex-wrap items-center gap-2`}>
        <input className={`${inputCls} !w-60`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, username..." aria-label="Search employees" />
        <select className={`${inputCls} !w-52`} value={department} onChange={(e) => setDepartment(e.target.value)} aria-label="Department">
          <option value="">All departments</option>
          {departments.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <select className={`${inputCls} !w-44`} value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as any)} aria-label="Role">
          <option value="all">All roles</option>
          <option value="heads">Managers / Heads</option>
          <option value="staff">Staff</option>
        </select>
        <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 cursor-pointer">
          <input type="checkbox" checked={onlySet} onChange={(e) => setOnlySet(e.target.checked)} /> Only with an approver
        </label>
        <div className="ml-auto flex flex-wrap items-center gap-2 text-xs">
          <span className="px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">{assignedCount} assigned</span>
          <span className="px-2 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-semibold">{unassignedCount} on dept rules</span>
        </div>
      </div>

      <div className={`${cardCls} p-3 flex flex-wrap items-center justify-between gap-2`}>
        <span className="text-xs font-semibold text-slate-600">
          Quick routing (fills only unassigned employees):
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={btnGhost} disabled={busy || !people?.length} onClick={routeStaffToDeptHeads}>
            Route Staff → Dept Head
          </button>
          <button type="button" className={btnPrimary} disabled={busy || !superAdmin} onClick={routeHeadsToSuperAdmin}>
            Route Managers / Heads → {superAdmin ? superAdmin.name : 'Super Admin'}
          </button>
        </div>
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
            <td>
              <div className="flex flex-wrap items-center gap-1.5">
                <b>{p.name}</b>
                <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${roleBadge(p).cls}`}>{roleBadge(p).label}</span>
              </div>
              <span className="block text-slate-500">{p.username}</span>
            </td>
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
