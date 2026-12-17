'use client';

import { DateInput } from '@/components/ui/DateInput';
import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useERP } from '../../../context/ERPContext';
import { ERPListPageLayout, ERPColumn } from '../../../components/ui/ERPListPageLayout';
import { KCard } from '../../../components/ui/KCard';
import { StatusBadge } from '../../../components/workflow/StatusBadge';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { ProjectJobMaster } from '../../../types/crm';
import { formatDate } from '../../../lib/utils';
import {
  Briefcase,
  Plus,
  Search,
  Filter,
  Eye,
  Edit3,
  Trash2,
  CheckSquare,
  Users,
  Clock,
  X,
  Building,
  Calendar,
  AlertCircle,
  CheckCircle2,
  TrendingUp,
  Activity,
  Layers,
  ArrowUpRight,
  ShieldCheck,
  Check,
  RefreshCw,
} from 'lucide-react';

export default function ProjectListPage() {
  const router = useRouter();
  const {
    projectJobs,
    isProjectsLoading,
    syncProjects,
    customerPOs,
    quotations,
    createProjectFromCustomerPO,
    createProjectFromLead,
    leads,
    updateProject,
    deleteProject,
    projectPlanningRecords,
    can,
    loadedModules = [],
  } = useERP();

  // Customer POs that do not yet have a project created
  const availableCustomerPOs = useMemo(() => {
    // looked up once instead of walking every project for every PO
    const poNumbers = new Set<string>();
    const poIds = new Set<unknown>();
    projectJobs.forEach((prj) => {
      if (prj.customerPoNumber) poNumbers.add(prj.customerPoNumber.trim().toLowerCase());
      if ((prj as any).customerPoId) poIds.add((prj as any).customerPoId);
    });
    return customerPOs.filter((po) => {
      const alreadyHasProject =
        poNumbers.has(po.poNumber.trim().toLowerCase()) || poIds.has(po.id) || po.status === 'project_created';
      return !alreadyHasProject;
    });
  }, [customerPOs, projectJobs]);

  // Leads that do not yet have a project (not lost, and not already covered by an unassigned Customer PO)
  const availableLeads = useMemo(() => {
    const norm = (v?: string) => (v || '').trim().toLowerCase();
    const leadIds = new Set<unknown>();
    const projectNames = new Set<string>();
    projectJobs.forEach((prj) => {
      leadIds.add((prj as any).leadId);
      projectNames.add(norm(prj.customerName));
    });
    const openPONames = new Set(availableCustomerPOs.map((po) => norm(po.customerName)));
    return (leads || []).filter((l) => {
      if (['lost', 'rejected', 'disqualified'].includes(norm(l.status))) return false;
      const name = norm(l.companyName);
      const hasProject = leadIds.has(l.id) || projectNames.has(name);
      if (hasProject) return false;
      return !openPONames.has(name);
    });
  }, [leads, projectJobs, availableCustomerPOs]);

  const projectSourceOptions = useMemo(
    () => [
      ...availableLeads.map((l) => ({
        value: `lead:${l.id}`,
        label: `${l.companyName} — ${l.leadNo}`,
        description: `Lead • ${l.productName || l.machineType || 'Requirement'} • ${l.contactPerson || ''}${l.mobile ? ' • ' + l.mobile : ''} • ${String(l.status || '').replace(/_/g, ' ')}`,
      })),
      ...availableCustomerPOs.map((po) => ({
        value: `po:${po.id}`,
        label: `${po.customerName || 'Customer'} — ${po.poNumber}`,
        description: `Customer PO • ${po.quotationNumber ? `Quotation ${po.quotationNumber} • ` : ''}PO Date: ${formatDate(po.poDate)}`,
      })),
    ],
    [availableLeads, availableCustomerPOs]
  );

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modal State for Create Project from Customer PO
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedPOId, setSelectedPOId] = useState('');
  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Modal State for Edit Project
  const [editingProject, setEditingProject] = useState<ProjectJobMaster | null>(null);
  const [editFormData, setEditFormData] = useState<Partial<ProjectJobMaster>>({});
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});

  // Delete Confirmation Modal
  const [deletingProject, setDeletingProject] = useState<ProjectJobMaster | null>(null);

  // Success Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Manual Live Refresh State
  const [isRefreshing, setIsRefreshing] = useState(false);
  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await syncProjects(true);
      showToast('Projects refreshed live from cloud API!');
    } catch (_) {
      showToast('Failed to refresh projects.');
    } finally {
      setIsRefreshing(false);
    }
  };

  // Filtered list
  const filteredProjects = useMemo(() => {
    return projectJobs.filter((p) => {
      if (statusFilter !== 'all' && (p.status || 'planning') !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const custName = p.customerName || '';
        const prodName = p.productName || '';
        const poNumber = p.customerPoNumber || '';
        return (
          p.projectNumber?.toLowerCase().includes(q) ||
          custName.toLowerCase().includes(q) ||
          prodName.toLowerCase().includes(q) ||
          poNumber.toLowerCase().includes(q) ||
          p.specification?.toLowerCase().includes(q) ||
          String((p as any).linkedRecords?.sheetJobNo || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [projectJobs, statusFilter, searchQuery]);

  // Statistics
  const totalCount = projectJobs.length;
  const inProgressCount = projectJobs.filter(
    (p) => p.status === 'production' || p.status === 'design' || p.status === 'material_planning'
  ).length;
  const completedCount = projectJobs.filter((p) => p.status === 'completed').length;
  const planningCount = projectJobs.filter((p) => !p.status || p.status === 'planning').length;

  // Handle Create Project from Customer PO
  const handleCreateProject = () => {
    if (!selectedPOId) {
      setErrorMsg('Please select a Lead or Customer PO to create the project from.');
      return;
    }
    try {
      setCreating(true);
      setErrorMsg('');
      const isLead = selectedPOId.startsWith('lead:');
      const rawId = selectedPOId.replace(/^(lead|po):/, '');
      const newPrj = isLead ? createProjectFromLead(rawId) : createProjectFromCustomerPO(rawId);
      setIsCreateModalOpen(false);
      setSelectedPOId('');
      showToast(`Project ${newPrj.projectNumber} created successfully from ${isLead ? 'Lead' : 'Customer PO'}! Ready for planning.`);
      router.push(`/projects/planning?projectId=${newPrj.id}&projectNumber=${newPrj.projectNumber}&mode=create`);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create project');
    } finally {
      setCreating(false);
    }
  };

  // Clean up any Detailed Specifications prefix
  const cleanSpecification = (spec?: string) => {
    if (!spec) return '';
    return spec.replace(/^Detailed Specifications:\s*/i, '').trim();
  };

  // Open Edit Modal
  const handleOpenEditModal = (e: React.MouseEvent, prj: ProjectJobMaster) => {
    e.stopPropagation();
    setEditingProject(prj);
    setEditFormData({
      productName: prj.productName,
      specification: cleanSpecification(prj.specification),
      status: prj.status || 'planning',
      progressPercent: prj.progressPercent || 0,
      deliveryDate: prj.deliveryDate,
      expectedDeliveryDate: prj.expectedDeliveryDate || prj.deliveryDate,
      currentStage: prj.currentStage || 'Planning & Scope Definition',
    });
    setEditErrors({});
  };

  // Submit Edit Project
  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;

    const errors: Record<string, string> = {};
    if (!editFormData.productName || editFormData.productName.trim() === '') {
      errors.productName = 'Product name is required.';
    }
    if (Object.keys(errors).length > 0) {
      setEditErrors(errors);
      return;
    }

    updateProject(editingProject.id, {
      ...editFormData,
      progressPercent: Number(editFormData.progressPercent || 0),
    });

    setEditingProject(null);
    showToast(`Project ${editingProject.projectNumber} updated successfully!`);
  };

  // Delete Project Action
  const handleConfirmDelete = () => {
    if (!deletingProject) return;
    deleteProject(deletingProject.id);
    setDeletingProject(null);
    showToast(`Project ${deletingProject.projectNumber} deleted successfully.`);
  };

  // Table Columns: the same headings as the office's Job Number List (Excel)
  const checkCols: { key: string; header: string; sheet: string }[] = [
    { key: 'chkInterorder', header: 'Inter Order', sheet: 'Interorder' },
    { key: 'chkJobCard', header: 'Job Card', sheet: 'Job card' },
    { key: 'chkInspReport', header: 'Insp Report', sheet: 'Inspection report' },
    { key: 'chkDwg', header: 'DWG', sheet: 'Drawing' },
    { key: 'chkMaterialInsp', header: 'Material Insp', sheet: 'Material inspection' },
    { key: 'chkTc', header: 'T.C', sheet: 'Test certificate' },
  ];
  const sheetRows = useMemo(() => {
    const extra = (p: ProjectJobMaster) => ((p as any).linkedRecords || (p as any).linked_records || {}) as Record<string, any>;
    // Projects made in the ERP carry on the sheet's serial numbers, oldest first
    let lastNo = 0;
    projectJobs.forEach((p) => { lastNo = Math.max(lastNo, Number(extra(p).sheetRow) || 0); });
    const newer = projectJobs
      .filter((p) => !Number(extra(p).sheetRow))
      .sort((a, b) => String(a.createdAt || a.startDate || '').localeCompare(String(b.createdAt || b.startDate || '')));
    const noOf = new Map(newer.map((p, i) => [p.id, lastNo + i + 1]));
    return filteredProjects.map((p) => {
      const x = extra(p);
      const spec = String(p.specification || '');
      const checks = (x.checks || {}) as Record<string, string>;
      const row: Record<string, any> = {
        ...p,
        sheetNo: Number(x.sheetRow) || noOf.get(p.id) || '',
        drg: (spec.match(/^Material:\s*(.+)$/m) || [])[1] || '',
        parts: (spec.match(/^Includes:\s*(.+)$/m) || [])[1] || '',
        qtyText: `${p.quantity || 1} ${p.unit || ''}`.trim(),
        dispatchDate: (p as any).actualDeliveryDate || (p as any).actual_delivery_date || (p.status === 'dispatched' || p.status === 'completed' ? p.deliveryDate : '') || '',
      };
      checkCols.forEach((c) => { row[c.key] = checks[c.sheet] || ''; });
      return row as ProjectJobMaster & Record<string, any>;
    });
  }, [filteredProjects, projectJobs]);

  const checkCell = (v: string) => {
    const t = String(v || '').trim();
    if (!t) return <span className="text-slate-300">—</span>;
    const u = t.toUpperCase();
    const tone = u === 'OK' ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : u === 'P' ? 'bg-amber-50 text-amber-700 border-amber-200'
      : u === 'X' ? 'bg-rose-50 text-rose-700 border-rose-200'
      : 'bg-slate-50 text-slate-600 border-slate-200';
    return (
      <span title={u === 'P' ? 'Pending' : u === 'X' ? 'Not done' : t} className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-bold ${tone}`}>
        {u === 'OK' || u === 'P' || u === 'X' ? u : t}
      </span>
    );
  };

  const columns: ERPColumn<ProjectJobMaster & Record<string, any>>[] = [
    {
      key: 'sheetNo',
      header: 'No',
      cell: (p) => <span className="font-mono text-[11px] text-slate-600">{p.sheetNo || '—'}</span>,
    },
    {
      key: 'projectNumber',
      header: 'Job No',
      isCodeLink: true,
      onCodeClick: (p) => router.push(`/projects/${p.id}`),
      cell: (p) => (
        <span className="font-mono font-bold text-[color:var(--crm-brand-600)] hover:underline cursor-pointer whitespace-nowrap">
          {p.projectNumber}
        </span>
      ),
    },
    {
      key: 'productName',
      header: 'Title',
      cell: (p) => (
        <div className="max-w-[240px]">
          <span className="font-semibold text-slate-900 block truncate" title={p.productName}>{p.productName || 'Process Equipment'}</span>
          {p.parts && <span className="text-[10px] text-slate-500 block truncate" title={p.parts}>Includes: {p.parts}</span>}
        </div>
      ),
    },
    {
      key: 'drg',
      header: 'DRG',
      cell: (p) => <span className="text-[11px] text-slate-700 whitespace-nowrap">{p.drg || '—'}</span>,
    },
    {
      key: 'qtyText',
      header: 'QTY',
      cell: (p) => <span className="text-[11px] font-mono text-slate-700 whitespace-nowrap">{p.qtyText}</span>,
    },
    {
      key: 'customerName',
      header: 'Client',
      cell: (p) => <span className="font-semibold text-slate-900 block truncate max-w-[200px]" title={p.customerName}>{p.customerName && p.customerName !== 'Customer' ? p.customerName : '—'}</span>,
    },
    {
      key: 'startDate',
      header: 'Starting',
      cell: (p) => <span className="font-mono text-[11px] text-slate-700 whitespace-nowrap">{p.startDate ? formatDate(p.startDate) : '—'}</span>,
    },
    {
      key: 'dispatchDate',
      header: 'Dispatch',
      cell: (p) => p.dispatchDate
        ? <span className="font-mono text-[11px] text-emerald-700 font-semibold whitespace-nowrap">{formatDate(p.dispatchDate)}</span>
        : <span className="text-[10px] text-slate-500 whitespace-nowrap">{p.status === 'completed' ? 'Completed' : p.deliveryDate ? `Due ${formatDate(p.deliveryDate)}` : '—'}</span>,
    },
    ...checkCols.map((c) => ({
      key: c.key,
      header: c.header,
      cell: (p: ProjectJobMaster & Record<string, any>) => checkCell(p[c.key]),
    })),
    {
      key: 'actions',
      header: 'Actions',
      cell: (p) => {
        const planRecord = projectPlanningRecords.find(
          (r) => r.projectId === p.id || r.projectNumber === p.projectNumber
        );
        const isPlanningSaved = Boolean(planRecord);

        return (
          <div
            className="flex items-center gap-1.5 whitespace-nowrap min-w-[200px]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Edit Project Button */}
            <button
              onClick={(e) => handleOpenEditModal(e, p)}
              title="Edit Project Details"
              className="p-1.5 text-blue-700 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>

            {/* View 360 Detail */}
            <Link
              href={`/projects/${p.id}`}
              title="View Project Detail"
              className="p-1.5 text-crm-brand-700 hover:text-crm-brand-900 bg-crm-brand-50 hover:bg-crm-brand-100 border border-crm-brand-200 rounded-lg transition"
            >
              <Eye className="w-3.5 h-3.5" />
            </Link>

            {/* Delete Button */}
            <button
              onClick={() => setDeletingProject(p)}
              title="Delete Project"
              className="p-1.5 text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>

            {/* Project Planning Button */}
            {isPlanningSaved ? (
              <Link
                href={`/projects/planning?id=${planRecord?.id}&mode=edit`}
                title="Edit Project Plan"
                className="px-2 py-1 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg inline-flex items-center gap-1 transition shadow-xs"
              >
                <Calendar className="w-3 h-3 text-emerald-600" />
                <span>Plan: {planRecord?.totalTasks} Tasks</span>
              </Link>
            ) : p.status === 'completed' ? null : (
              <Link
                href={`/projects/planning?projectId=${p.id}&projectNumber=${p.projectNumber}&mode=create`}
                title="Create Project Planning"
                className="px-2 py-1 text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-lg inline-flex items-center gap-1 transition shadow-xs"
              >
                <Plus className="w-3 h-3 text-crm-brand-600" />
                <span>Plan Project</span>
              </Link>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 bg-emerald-600 text-white rounded-xl shadow-2xl border border-emerald-400 animate-bounce">
          <CheckCircle2 className="w-5 h-5 text-white flex-shrink-0" />
          <span className="text-sm font-semibold">{toastMessage}</span>
        </div>
      )}

      {/* Small Reusable KPI Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        <KCard
          title="Total Projects"
          value={totalCount}
          subtext="All registered MTO jobs"
          icon={<Briefcase className="w-3.5 h-3.5" />}
          color="teal"
          active={statusFilter === 'all'}
          onClick={() => setStatusFilter('all')}
        />

        <KCard
          title="In Planning"
          value={planningCount}
          subtext="Pre-production & scope"
          icon={<Clock className="w-3.5 h-3.5" />}
          color="amber"
          active={statusFilter === 'planning'}
          onClick={() => setStatusFilter(statusFilter === 'planning' ? 'all' : 'planning')}
        />

        <KCard
          title="In Execution"
          value={inProgressCount}
          subtext="Design, purchase & shopfloor"
          icon={<Activity className="w-3.5 h-3.5" />}
          color="blue"
          active={['design', 'material_planning', 'purchase', 'production'].includes(statusFilter)}
          onClick={() => setStatusFilter(statusFilter === 'production' ? 'all' : 'production')}
        />

        <KCard
          title="Completed"
          value={completedCount}
          subtext="Delivered / QC passed"
          icon={<ShieldCheck className="w-3.5 h-3.5" />}
          color="emerald"
          active={statusFilter === 'completed'}
          onClick={() => setStatusFilter(statusFilter === 'completed' ? 'all' : 'completed')}
        />
      </div>

      {/* Main Shasvatm ERP Standard List View with integrated header filter */}
      <ERPListPageLayout<ProjectJobMaster & Record<string, any>>
        breadcrumbs={['Dashboard', 'Projects', 'Project Directory']}
        columns={columns}
        data={sheetRows}
        addNewLabel={can('projects', 'projects', 'create') ? 'Create Project' : undefined}
        onAddNew={can('projects', 'projects', 'create') ? () => setIsCreateModalOpen(true) : undefined}
        extraHeaderActions={
          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-crm-brand-700 shadow-2xs cursor-pointer"
              title="Filter by Status"
            >
              <option value="all">All Statuses ({totalCount})</option>
              <option value="planning">Planning</option>
              <option value="design">Design</option>
              <option value="material_planning">Material Planning</option>
              <option value="purchase">Purchase</option>
              <option value="production">Production</option>
              <option value="qc">QC Inspection</option>
              <option value="completed">Completed</option>
            </select>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              title="Refresh projects from live API"
              className="p-1.5 sm:px-3 sm:py-1.5 bg-white hover:bg-slate-50 text-slate-700 font-semibold rounded-xl flex items-center gap-1.5 border border-slate-300 transition cursor-pointer text-xs shadow-2xs disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-slate-600 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{isRefreshing ? 'Syncing...' : 'Sync Live'}</span>
            </button>
          </div>
        }
        onExport={() => {
          const csv = [
            ['Project Number', 'Customer', 'Product', 'Target Delivery', 'Progress %', 'Status'].join(','),
            ...filteredProjects.map(p => [
              `"${p.projectNumber}"`,
              `"${(p.customerName || '').replace(/"/g, '""')}"`,
              `"${(p.productName || '').replace(/"/g, '""')}"`,
              p.deliveryDate || '',
              p.progressPercent || 0,
              p.status || ''
            ].join(','))
          ].join('\n');
          const blob = new Blob([csv], { type: 'text/csv' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `projects_directory_${new Date().toISOString().slice(0, 10)}.csv`;
          a.click();
        }}
        searchPlaceholder="Search by Project #, Customer, Machine..."
      />

      {/* MODAL: EDIT PROJECT */}
      {editingProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="p-4 border-b border-[color:var(--crm-border-default)] bg-[color:var(--crm-bg-app)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-[color:var(--crm-text-primary)] text-sm">
                  Edit Project Details ({editingProject.projectNumber})
                </h3>
              </div>
              <button
                onClick={() => setEditingProject(null)}
                className="p-1 rounded-lg text-[color:var(--crm-text-secondary)] hover:bg-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="p-5 space-y-4 text-xs">
              {/* Reference Info (Readonly) */}
              <div className="p-3 bg-[color:var(--crm-bg-app)] rounded-xl border border-[color:var(--crm-border-default)] grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-[color:var(--crm-text-secondary)] block">Customer:</span>
                  <span className="font-bold text-[color:var(--crm-text-primary)]">{editingProject.customerName}</span>
                </div>
                <div>
                  <span className="text-[color:var(--crm-text-secondary)] block">Customer PO:</span>
                  <span className="font-mono text-[color:var(--crm-text-secondary)] font-semibold">{editingProject.customerPoNumber || 'N/A'}</span>
                </div>
              </div>

              {/* Equipment Name & Specification */}
              <div>
                <label className="block font-semibold text-[color:var(--crm-text-secondary)] mb-1">
                  Machine / Scope Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={editFormData.productName || ''}
                  onChange={(e) => setEditFormData({ ...editFormData, productName: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-[color:var(--crm-border-default)] rounded-lg text-[color:var(--crm-text-primary)] font-semibold"
                />
                {editErrors.productName && (
                  <p className="text-rose-500 text-[11px] mt-1">{editErrors.productName}</p>
                )}
              </div>

              <div>
                <label className="block font-semibold text-[color:var(--crm-text-secondary)] mb-1">Scope & Technical Specifications</label>
                <textarea
                  rows={2}
                  value={editFormData.specification || ''}
                  onChange={(e) => setEditFormData({ ...editFormData, specification: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-[color:var(--crm-border-default)] rounded-lg text-[color:var(--crm-text-primary)]"
                />
              </div>

              {/* Status & Progress % */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[color:var(--crm-text-secondary)] mb-1">Status</label>
                  <select
                    value={editFormData.status || 'planning'}
                    onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value as any })}
                    className="w-full px-3 py-2 bg-white border border-[color:var(--crm-border-default)] rounded-lg text-[color:var(--crm-text-primary)] font-medium"
                  >
                    <option value="planning">Planning</option>
                    <option value="design">Design Release</option>
                    <option value="material_planning">Material Planning</option>
                    <option value="purchase">Purchase & Store</option>
                    <option value="production">In Production</option>
                    <option value="qc">Quality Inspection</option>
                    <option value="completed">Completed / Dispatched</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[color:var(--crm-text-secondary)] mb-1">
                    Progress Percentage ({editFormData.progressPercent || 0}%)
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={editFormData.progressPercent || 0}
                    onChange={(e) => setEditFormData({ ...editFormData, progressPercent: Number(e.target.value) })}
                    className="w-full accent-crm-brand-700 mt-2"
                  />
                </div>
              </div>

              {/* Delivery Date */}
              <div>
                <label className="block font-semibold text-[color:var(--crm-text-secondary)] mb-1">Committed Delivery Target</label>
                <DateInput
                  value={editFormData.deliveryDate ? editFormData.deliveryDate.split('T')[0] : ''}
                  onChange={(e) => setEditFormData({ ...editFormData, deliveryDate: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-[color:var(--crm-border-default)] rounded-lg text-[color:var(--crm-text-primary)]"
                />
              </div>

              <div className="p-4 border-t border-[color:var(--crm-border-default)] bg-[color:var(--crm-bg-app)] -mx-5 -mb-5 rounded-b-2xl flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingProject(null)}
                  className="px-4 py-2 bg-white border border-[color:var(--crm-border-default)] text-[color:var(--crm-text-secondary)] font-semibold rounded-lg hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-md transition"
                >
                  Update Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DELETE CONFIRMATION */}
      {deletingProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl shadow-2xl w-full max-w-sm p-6 text-center space-y-4">
            <Trash2 className="w-12 h-12 text-rose-500 mx-auto" />
            <h3 className="text-base font-bold text-[color:var(--crm-text-primary)]">Delete Project Record?</h3>
            <p className="text-xs text-[color:var(--crm-text-secondary)]">
              Are you sure you want to delete project{' '}
              <strong className="text-[color:var(--crm-text-primary)]">{deletingProject.projectNumber}</strong> ({deletingProject.productName})?
            </p>
            <div className="pt-3 border-t border-[color:var(--crm-border-default)] flex justify-center gap-3">
              <button
                onClick={() => setDeletingProject(null)}
                className="px-4 py-2 bg-white border border-[color:var(--crm-border-default)] text-[color:var(--crm-text-secondary)] font-semibold text-xs rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs rounded-lg shadow-md transition"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE PROJECT FROM CUSTOMER PO MODAL */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl shadow-2xl w-full max-w-xl overflow-visible">
            <div className="p-4 border-b border-[color:var(--crm-border-default)] bg-[color:var(--crm-bg-app)] rounded-t-2xl flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-crm-brand-700" />
                <h3 className="font-bold text-[color:var(--crm-text-primary)] text-sm">Create New Project (From Lead / Customer PO)</h3>
              </div>
              <button
                onClick={() => {
                  setIsCreateModalOpen(false);
                  setSelectedPOId('');
                  setErrorMsg('');
                }}
                className="p-1 rounded-lg text-[color:var(--crm-text-secondary)] hover:bg-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 leading-relaxed">
                Select a <strong>Lead</strong> or a <strong>Customer Purchase Order</strong> that does not have a project yet. Type a customer name to search. Customer details, requirement and delivery date are filled in automatically.
              </div>

              {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-600 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[color:var(--crm-text-secondary)] mb-1.5 flex items-center justify-between">
                  <span>Select Lead / Customer PO *</span>
                  <span className="text-[11px] font-mono text-[color:var(--crm-brand-600)]">
                    {availableLeads.length} Leads • {availableCustomerPOs.length} POs without project
                  </span>
                </label>
                {projectSourceOptions.length === 0 ? (
                  <div className="p-4 border border-dashed border-amber-300 rounded-xl bg-amber-50 text-amber-800 text-xs">
                    {loadedModules.includes('crm')
                      ? 'All leads and Customer POs already have projects. Add a new Lead or Customer PO in CRM first.'
                      : 'Loading leads and customer POs…'}
                  </div>
                ) : (
                  <CustomSelect
                    searchable
                    clearable
                    size="lg"
                    value={selectedPOId}
                    placeholder="Search customer / lead no. / PO no..."
                    options={projectSourceOptions}
                    onChange={(v: any) => {
                      setSelectedPOId(typeof v === 'string' ? v : v?.target?.value ?? '');
                      setErrorMsg('');
                    }}
                  />
                )}
              </div>

              {selectedPOId && (
                <div className="p-4 bg-[color:var(--crm-bg-app)] rounded-xl border border-[color:var(--crm-border-default)] space-y-3 text-xs">
                  {(() => {
                    if (selectedPOId.startsWith('lead:')) {
                      const lead = leads.find((l) => l.id === selectedPOId.slice(5));
                      if (!lead) return null;
                      return (
                        <>
                          <div className="flex justify-between font-semibold">
                            <span className="text-[color:var(--crm-text-secondary)]">Customer / Client:</span>
                            <span className="text-[color:var(--crm-text-primary)] font-bold">{lead.companyName}</span>
                          </div>
                          <div className="flex justify-between font-semibold">
                            <span className="text-[color:var(--crm-text-secondary)]">Lead Number:</span>
                            <span className="font-mono text-crm-brand-700 font-bold">{lead.leadNo}</span>
                          </div>
                          <div className="flex justify-between font-semibold">
                            <span className="text-[color:var(--crm-text-secondary)]">Contact:</span>
                            <span className="text-[color:var(--crm-text-primary)] font-bold">{lead.contactPerson || '-'}{lead.mobile ? ` • ${lead.mobile}` : ''}</span>
                          </div>
                          <div className="flex justify-between font-semibold">
                            <span className="text-[color:var(--crm-text-secondary)]">Equipment / Machine:</span>
                            <span className="text-[color:var(--crm-text-primary)] font-bold truncate max-w-xs">{lead.productName || lead.machineType || '-'}</span>
                          </div>
                          <div className="flex justify-between font-semibold">
                            <span className="text-[color:var(--crm-text-secondary)]">Expected Delivery:</span>
                            <span className="font-mono text-[color:var(--crm-text-secondary)] font-bold">{lead.expectedDelivery ? formatDate(lead.expectedDelivery) : 'Not set (default 60 days)'}</span>
                          </div>
                        </>
                      );
                    }
                    const po = customerPOs.find((p) => p.id === selectedPOId.slice(3));
                    if (!po) return null;
                    const qtn = quotations.find((q) =>
                      (po.quotationId && (q.id === po.quotationId || q.quotationNumber === po.quotationId)) ||
                      (po.quotationNumber && (q.quotationNumber === po.quotationNumber || q.id === po.quotationNumber))
                    );
                    const lastRev = qtn?.revisions?.[qtn.revisions.length - 1];
                    const machineName =
                      lastRev?.items?.[0]?.productName ||
                      qtn?.latestSummary?.machineProduct ||
                      (po as any).scopeOfWork ||
                      'Industrial Process Equipment';

                    return (
                      <>
                        <div className="flex justify-between font-semibold">
                          <span className="text-[color:var(--crm-text-secondary)]">Customer / Client:</span>
                          <span className="text-[color:var(--crm-text-primary)] font-bold">{po.customerName}</span>
                        </div>
                        <div className="flex justify-between font-semibold">
                          <span className="text-[color:var(--crm-text-secondary)]">Customer PO Number:</span>
                          <span className="font-mono text-crm-brand-700 font-bold">{po.poNumber}</span>
                        </div>
                        <div className="flex justify-between font-semibold">
                          <span className="text-[color:var(--crm-text-secondary)]">Linked Quotation:</span>
                          <span className="font-mono text-purple-700 font-bold">{po.quotationNumber || qtn?.quotationNumber || 'Direct PO'}</span>
                        </div>
                        <div className="flex justify-between font-semibold">
                          <span className="text-[color:var(--crm-text-secondary)]">Equipment / Machine:</span>
                          <span className="text-[color:var(--crm-text-primary)] font-bold truncate max-w-xs">{machineName}</span>
                        </div>
                        <div className="flex justify-between font-semibold">
                          <span className="text-[color:var(--crm-text-secondary)]">Committed Delivery Date:</span>
                          <span className="font-mono text-[color:var(--crm-text-secondary)] font-bold">{formatDate(po.deliveryDate)}</span>
                        </div>

                        <div className="pt-2 border-t border-[color:var(--crm-border-default)] flex justify-between text-[11px] font-mono font-bold text-crm-brand-700">
                          <span>Auto Project ID: UTF-{String(new Date().getFullYear() % 100).padStart(2, '0')}-xxx</span>
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-[color:var(--crm-border-default)] bg-[color:var(--crm-bg-app)] rounded-b-2xl flex justify-end gap-2">
              <button
                onClick={() => {
                  setIsCreateModalOpen(false);
                  setSelectedPOId('');
                  setErrorMsg('');
                }}
                className="px-4 py-2 bg-white border border-[color:var(--crm-border-default)] hover:bg-slate-50 text-[color:var(--crm-text-secondary)] font-bold rounded-xl transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateProject}
                disabled={!selectedPOId || creating}
                className="px-4 py-2 bg-crm-brand-700 hover:bg-crm-brand-800 disabled:opacity-50 text-white font-bold rounded-xl transition flex items-center gap-2 shadow-md cursor-pointer active:scale-95"
              >
                {creating ? 'Generating Project...' : 'Initialize Project'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
