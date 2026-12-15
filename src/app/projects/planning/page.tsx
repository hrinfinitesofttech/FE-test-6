'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from '../../../context/ToastContext';
import { useERP } from '../../../context/ERPContext';
import { ERPListPageLayout, ERPColumn } from '../../../components/ui/ERPListPageLayout';
import { KCard } from '../../../components/ui/KCard';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { StatusBadge } from '../../../components/workflow/StatusBadge';
import { ProjectPlanningRecord, PlannedTaskItem, ProjectJobMaster, MasterTask } from '../../../types/crm';
import { formatDate } from '../../../lib/utils';
import { DateInput } from '../../../components/ui/DateInput';
import {
  Workflow,
  Plus,
  Search,
  Filter,
  Eye,
  Edit3,
  Trash2,
  X,
  CheckSquare,
  Users,
  Clock,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Briefcase,
  Layers,
  ArrowRight,
  ArrowLeft,
  ChevronDown,
  Sparkles,
  RefreshCw,
  Send,
  Check,
  Factory,
} from 'lucide-react';
import { NumInput } from '@/components/ui/NumInput';

export default function ProjectPlanningPage() {
  const router = useRouter();
  const {
    projectPlanningRecords,
    saveProjectPlanningRecord,
    deleteProjectPlanningRecord,
    dispatchProjectPlanningToDepartments,
    projectJobs,
    masterTasks,
    assignableStaff: availableEmployees,
    can,
  } = useERP();
  const employees = availableEmployees;

  // Unified active staff list for assignees
  const staffList = useMemo(() => {
    const list = employees && employees.length > 0 ? employees : availableEmployees || [];
    return list.filter((e) => (e as any).status !== 'inactive' && (e as any).status !== 'suspended');
  }, [employees, availableEmployees]);

  // people of one department who have ERP access (shop-floor records without access are left out): by department id, else by the first word of its name ("Production & Operations" ~ "Production & Manufacturing")
  const staffOfDepartment = (department?: string) => {
    const deptId = (masterTasks.find((m) => m.department === department) as any)?.departmentId;
    const word = (v?: string) => String(v || '').toLowerCase().replace(/department/g, '').trim().split(/[^a-z]+/)[0].slice(0, 6);
    return staffList.filter((e: any) => {
      if (!(e.hasAccess ?? Object.keys(e.customPermissions?.pages || {}).length > 0)) return false;
      if (deptId && e.departmentId) return e.departmentId === deptId;
      const own = word(e.departmentName || e.department);
      return !!own && own === word(department);
    });
  };

  // Mode: 'list' | 'form'
  const [mode, setMode] = useState<'list' | 'form'>('list');

  // Form State
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [taskList, setTaskList] = useState<PlannedTaskItem[]>([]);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // View Modal State
  const [viewingRecord, setViewingRecord] = useState<ProjectPlanningRecord | null>(null);

  // Delete Confirmation Modal
  const [deletingRecord, setDeletingRecord] = useState<ProjectPlanningRecord | null>(null);

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Dispatch Project Planning to Departments
  const handleDispatchPlan = (planId: string, projNo: string) => {
    const res = dispatchProjectPlanningToDepartments(planId);
    if (res.success) {
      showToast(`Plan ${projNo} dispatched to ${res.dispatchedDepartments.join(', ')}! Department pages & notifications updated.`);
    }
  };

  // Search & Filter for List
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Check URL query parameters for mode=create or mode=edit (on mount only)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlMode = params.get('mode');
      const qProjectId = params.get('projectId') || params.get('projectNumber');
      const qPlanId = params.get('id') || params.get('planId');

      if (urlMode === 'create') {
        setMode('form');
        setEditingRecordId(null);
        if (qProjectId) {
          setSelectedProjectId(qProjectId);
        }
      } else if (urlMode === 'edit' && qPlanId) {
        const found = projectPlanningRecords.find((r) => r.id === qPlanId);
        if (found) {
          handleOpenEdit(found);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Projects that have NOT been planned yet (for the Create Planning dropdown)
  const availableProjectsForPlanning = useMemo(() => {
    return projectJobs.filter((p) => {
      // If currently editing, allow the project of the record being edited
      if (editingRecordId) {
        const currentRec = projectPlanningRecords.find((r) => r.id === editingRecordId);
        if (currentRec && (currentRec.projectId === p.id || currentRec.projectNumber === p.projectNumber)) {
          return true;
        }
      }
      const alreadyPlanned = projectPlanningRecords.some(
        (r) => r.projectId === p.id || r.projectNumber === p.projectNumber
      );
      return !alreadyPlanned;
    });
  }, [projectJobs, projectPlanningRecords, editingRecordId]);

  // Currently selected project in form
  const currentSelectedProject = useMemo(() => {
    if (!selectedProjectId) return null;
    return projectJobs.find((p) => p.id === selectedProjectId || p.projectNumber === selectedProjectId) || null;
  }, [selectedProjectId, projectJobs]);

  // Open Create Form
  const handleOpenCreateForm = () => {
    setMode('form');
    setEditingRecordId(null);
    setFormErrors({});
    if (availableProjectsForPlanning.length > 0) {
      setSelectedProjectId(availableProjectsForPlanning[0].id);
    } else {
      setSelectedProjectId('');
    }

    // Default first task: dates stay empty until the user picks them
    const firstMaster = masterTasks[0];
    setTaskList([
      {
        id: `ROW-${Date.now()}-1`,
        masterTaskId: firstMaster?.id,
        taskName: firstMaster?.taskName || 'Design & 3D Modeling',
        department: firstMaster?.department || 'Production',
        assignedPersons: [],
        startDate: '',
        endDate: '',
        durationDays: firstMaster?.estimatedDays || 1,
        status: 'pending',
        progressPercent: 0,
        remarks: '',
      },
    ]);
  };

  // Open Edit Form
  const handleOpenEdit = (rec: ProjectPlanningRecord) => {
    setMode('form');
    setEditingRecordId(rec.id);
    setSelectedProjectId(rec.projectId);
    setTaskList(
      rec.tasks && rec.tasks.length > 0
        ? rec.tasks.map((t) => ({ ...t }))
        : [
            {
              id: `ROW-${Date.now()}-1`,
              taskName: masterTasks[0]?.taskName || 'Initial Stage',
              assignedPersons: [],
              startDate: '',
              endDate: '',
              durationDays: 1,
              status: 'pending',
              progressPercent: 0,
              remarks: '',
            },
          ]
    );
    setFormErrors({});
  };

  // Add Task Row
  const handleAddTaskRow = (templateTask?: MasterTask) => {
    const master = templateTask || masterTasks[taskList.length % masterTasks.length];
    const days = master?.estimatedDays || 1;

    const newRow: PlannedTaskItem = {
      id: `ROW-${Date.now()}-${taskList.length + 1}`,
      masterTaskId: templateTask?.id,
      taskName: templateTask?.taskName || (masterTasks[taskList.length % masterTasks.length]?.taskName || 'Production Stage'),
      department: templateTask?.department || masterTasks[taskList.length % masterTasks.length]?.department || 'Production',
      assignedPersons: [],
      startDate: '',
      endDate: '',
      durationDays: days,
      status: 'pending',
      progressPercent: 0,
      remarks: '',
    };
    setTaskList((prev) => [...prev, newRow]);
  };

  // Remove Task Row
  const handleRemoveTaskRow = (rowId: string) => {
    if (taskList.length <= 1) {
      showToast('A project plan requires at least 1 task.');
      return;
    }
    setTaskList((prev) => prev.filter((t) => t.id !== rowId));
  };

  // Update Task Row Field
  const handleUpdateTaskField = (rowId: string, field: keyof PlannedTaskItem, value: any) => {
    setTaskList((prev) =>
      prev.map((t) => {
        if (t.id !== rowId) return t;

        const updated = { ...t, [field]: value };
        const addDays = (date: string, days: number) => new Date(new Date(`${date}T00:00:00Z`).getTime() + days * 86400000).toISOString().split('T')[0];

        // A task brings its department and standard days; people of another department are taken off
        if (field === 'taskName') {
          const matched = masterTasks.find((m) => m.taskName === value);
          if (matched) {
            updated.masterTaskId = matched.id;
            updated.department = matched.department || 'Production';
            updated.durationDays = matched.estimatedDays || 1;
            if (updated.startDate) updated.endDate = addDays(updated.startDate, updated.durationDays);
          }
        }
        if ((field === 'taskName' || field === 'department') && updated.department !== t.department) {
          updated.assignedPersons = [];
        }

        // The end date always follows from the start date and the days
        if (field === 'startDate' || field === 'durationDays') {
          if (!updated.startDate) updated.endDate = '';
          else if (updated.durationDays) updated.endDate = addDays(updated.startDate, updated.durationDays);
        }

        // Auto-update status if progress is changed
        if (field === 'progressPercent') {
          const pct = Number(value);
          if (pct >= 100) updated.status = 'completed';
          else if (pct > 0 && updated.status === 'pending') updated.status = 'in_progress';
        }

        return updated;
      })
    );
  };

  // Toggle Assigned Person on Task Row
  const handleToggleAssignee = (rowId: string, personName: string) => {
    setTaskList((prev) =>
      prev.map((t) => {
        if (t.id !== rowId) return t;
        const current = t.assignedPersons || [];
        const exists = current.includes(personName);
        const updatedAssignees = exists
          ? current.filter((p) => p !== personName)
          : [...current, personName];
        return { ...t, assignedPersons: updatedAssignees };
      })
    );
  };

  // Save Project Planning
  const handleSavePlanning = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};

    if (!selectedProjectId) {
      errors.project = 'Please select a project to plan.';
    }

    if (!taskList || taskList.length === 0) {
      errors.tasks = 'Please add at least one task to the project plan.';
    } else {
      const hasEmptyTask = taskList.some((t) => !t.taskName || t.taskName.trim() === '');
      if (hasEmptyTask) {
        errors.tasks = 'All task rows must have a valid task name.';
      } else if (taskList.some((t) => !t.startDate || !t.endDate)) {
        errors.tasks = 'Select the start date and end date of every task.';
        toast.warning(errors.tasks);
      }
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    const prj = currentSelectedProject;
    if (!prj) {
      setFormErrors({ project: 'Selected project not found.' });
      return;
    }

    const saved = saveProjectPlanningRecord({
      id: editingRecordId || undefined,
      projectId: prj.id,
      projectNumber: prj.projectNumber,
      customerName: prj.customerName || 'Customer',
      productName: prj.productName || 'Process Equipment Scope',
      customerPoNumber: prj.customerPoNumber,
      deliveryDate: prj.deliveryDate,
      tasks: taskList,
      totalTasks: taskList.length,
      completedTasks: taskList.filter((t) => t.status === 'completed' || t.progressPercent === 100).length,
      overallProgress: 0,
      status: 'planned',
    });

    showToast(`Project Planning for ${saved.projectNumber} saved successfully!`);
    setMode('list');
    setEditingRecordId(null);
    setSelectedProjectId('');
    setFormErrors({});
    router.replace('/projects/planning');
  };

  // Cancel or Back to List
  const handleCancelOrBackToList = () => {
    setMode('list');
    setEditingRecordId(null);
    setSelectedProjectId('');
    setFormErrors({});
    router.replace('/projects/planning');
  };

  // Delete Record
  const handleConfirmDelete = () => {
    if (!deletingRecord) return;
    deleteProjectPlanningRecord(deletingRecord.id);
    showToast(`Project Planning ${deletingRecord.planningNumber} deleted successfully.`);
    setDeletingRecord(null);
  };

  // Filtered Planning List
  const filteredRecords = useMemo(() => {
    return projectPlanningRecords.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          r.projectNumber.toLowerCase().includes(q) ||
          r.planningNumber.toLowerCase().includes(q) ||
          r.customerName.toLowerCase().includes(q) ||
          r.productName.toLowerCase().includes(q) ||
          (r.customerPoNumber && r.customerPoNumber.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [projectPlanningRecords, statusFilter, searchQuery]);

  // Overall KPIs
  const totalPlannedProjects = projectPlanningRecords.length;
  const inProgressPlanning = projectPlanningRecords.filter((r) => r.status === 'in_progress').length;
  const completedPlanning = projectPlanningRecords.filter((r) => r.status === 'completed').length;
  const totalScheduledTasks = projectPlanningRecords.reduce((sum, r) => sum + (r.tasks?.length || 0), 0);

  // Table Columns for Planning List
  const columns: ERPColumn<ProjectPlanningRecord>[] = [
    {
      key: 'projectNumber',
      header: 'Project No',
      isCodeLink: true,
      onCodeClick: (r) => router.push(`/projects/${r.projectId}`),
      cell: (r) => (
        <div className="space-y-0.5">
          <span className="font-mono font-bold text-[color:var(--crm-brand-600)] hover:underline cursor-pointer block text-xs">
            {r.projectNumber}
          </span>
          <span className="text-[10px] text-slate-500 font-mono block">Plan: {r.planningNumber}</span>
        </div>
      ),
    },
    {
      key: 'customerName',
      header: 'Customer & Scope',
      cell: (r) => (
        <div className="max-w-[240px] space-y-0.5">
          <span className="font-bold text-slate-900 block truncate text-xs">{r.customerName}</span>
          <span className="text-[11px] text-slate-600 block truncate">{r.productName}</span>
          {r.customerPoNumber && (
            <span className="text-[10px] text-slate-500 font-mono block">PO: {r.customerPoNumber}</span>
          )}
        </div>
      ),
    },
    {
      key: 'totalTasks',
      header: 'Planned Tasks',
      cell: (r) => {
        const total = r.tasks?.length || 0;
        const done = r.tasks?.filter((t) => t.status === 'completed' || t.progressPercent === 100).length || 0;
        return (
          <div className="space-y-1">
            <span className="font-semibold text-xs text-slate-800">
              {total} {total === 1 ? 'Task' : 'Tasks'}
            </span>
            <span className="text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 font-semibold block w-fit">
              {done} of {total} Done
            </span>
          </div>
        );
      },
    },
    {
      key: 'tasks',
      header: 'Assigned Team',
      cell: (r) => {
        const allAssigned = Array.from(
          new Set(r.tasks?.flatMap((t) => t.assignedPersons || []).filter(Boolean))
        );
        if (allAssigned.length === 0) {
          return <span className="text-slate-400 text-xs italic">Unassigned</span>;
        }
        return (
          <div className="flex flex-wrap items-center gap-1 max-w-[180px]">
            {allAssigned.slice(0, 3).map((person, idx) => (
              <span
                key={idx}
                className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-purple-50 text-purple-800 border border-purple-200 truncate max-w-[80px]"
                title={person}
              >
                {person}
              </span>
            ))}
            {allAssigned.length > 3 && (
              <span className="text-[10px] text-slate-500 font-bold">+{allAssigned.length - 3}</span>
            )}
          </div>
        );
      },
    },
    {
      key: 'deliveryDate',
      header: 'Timeline',
      cell: (r) => {
        const firstStart = r.tasks?.[0]?.startDate || '';
        const lastEnd = r.tasks?.[r.tasks.length - 1]?.endDate || r.deliveryDate || '';
        return (
          <div className="space-y-0.5 font-mono text-[11px]">
            <span className="text-slate-700 block font-semibold">{formatDate(firstStart)}</span>
            <span className="text-slate-500 text-[10px] block">to {formatDate(lastEnd)}</span>
          </div>
        );
      },
    },
    {
      key: 'overallProgress',
      header: 'Progress %',
      cell: (r) => {
        const pct = r.overallProgress || 0;
        return (
          <div className="w-24 space-y-1">
            <div className="flex justify-between text-[10px] font-mono">
              <span className="text-slate-500 font-medium">Progress</span>
              <span className="font-bold text-[color:var(--crm-brand-600)]">{pct}%</span>
            </div>
            <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  pct >= 100
                    ? 'bg-emerald-500'
                    : pct >= 50
                    ? 'bg-gradient-to-r from-[color:var(--crm-brand-600)] to-emerald-500'
                    : 'bg-[color:var(--crm-brand-600)]'
                }`}
                style={{ width: `${Math.min(pct, 100)}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      cell: (r) => <StatusBadge status={(r.status || 'planned') as any} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      cell: (r) => (
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          {r.isDispatched ? (
            <button
              onClick={() => handleDispatchPlan(r.id, r.projectNumber)}
              title={`Dispatched to ${r.dispatchedDepartments?.join(', ') || 'departments'}. Click to re-send.`}
              className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg transition cursor-pointer flex items-center gap-1 font-bold text-[11px]"
            >
              <Check className="w-3 h-3 text-emerald-600" />
              <span>Sent</span>
            </button>
          ) : (
            <button
              onClick={() => handleDispatchPlan(r.id, r.projectNumber)}
              title="Send plan and notify departments (Production, Design, Store...)"
              className="px-2.5 py-1 text-white bg-amber-600 hover:bg-amber-700 border border-amber-600 rounded-lg transition cursor-pointer flex items-center gap-1 font-bold text-[11px] shadow-xs active:scale-95"
            >
              <Send className="w-3 h-3" />
              <span>Send</span>
            </button>
          )}

          <button
            onClick={() => handleOpenEdit(r)}
            title="Edit Project Plan"
            className="p-1.5 text-blue-700 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setViewingRecord(r)}
            title="View Planning Tasks"
            className="p-1.5 text-crm-brand-700 hover:text-crm-brand-900 bg-crm-brand-50 hover:bg-crm-brand-100 border border-crm-brand-200 rounded-lg transition cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setDeletingRecord(r)}
            title="Delete Project Plan"
            className="p-1.5 text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-[color:var(--crm-text-primary)] text-white px-4 py-3 rounded-xl shadow-2xl flex items-center gap-3 border border-[#E2E7EF]/20 text-xs animate-in slide-in-from-top-2 duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span className="font-semibold">{toastMessage}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODE 1: LIST VIEW                                                        */}
      {/* ========================================================================= */}
      {mode === 'list' && (
        <div className="space-y-3">
          {/* Small Reusable KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <KCard
              title="Planned Projects"
              value={totalPlannedProjects}
              subtext="Active project schedules"
              icon={<Workflow className="w-3.5 h-3.5" />}
              color="teal"
              active={statusFilter === 'all'}
              onClick={() => setStatusFilter('all')}
            />

            <KCard
              title="In Progress"
              value={inProgressPlanning}
              subtext="Shopfloor operations active"
              icon={<Clock className="w-3.5 h-3.5" />}
              color="amber"
              active={statusFilter === 'in_progress'}
              onClick={() => setStatusFilter(statusFilter === 'in_progress' ? 'all' : 'in_progress')}
            />

            <KCard
              title="Completed"
              value={completedPlanning}
              subtext="Delivered / fully executed"
              icon={<CheckCircle2 className="w-3.5 h-3.5" />}
              color="emerald"
              active={statusFilter === 'completed'}
              onClick={() => setStatusFilter(statusFilter === 'completed' ? 'all' : 'completed')}
            />

            <KCard
              title="Scheduled Tasks"
              value={totalScheduledTasks}
              subtext="Across all planned projects"
              icon={<CheckSquare className="w-3.5 h-3.5" />}
              color="purple"
            />
          </div>

          {/* Standard ERP List View with integrated compact status dropdown */}
          <ERPListPageLayout<ProjectPlanningRecord>
            breadcrumbs={['Dashboard', 'Projects', 'Project Planning']}
            columns={columns}
            data={filteredRecords}
            addNewLabel={can('projects', 'projects', 'create') ? 'New Planning' : undefined}
            onAddNew={can('projects', 'projects', 'create') ? handleOpenCreateForm : undefined}
            searchPlaceholder="Search by Project #, Plan #, Customer, Scope..."
            extraHeaderActions={
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-crm-brand-700 shadow-2xs cursor-pointer"
                title="Filter by Status"
              >
                <option value="all">All Statuses ({totalPlannedProjects})</option>
                <option value="planned">Planned</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
              </select>
            }
          />
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODE 2: FORM VIEW (CREATE / EDIT PROJECT PLANNING)                       */}
      {/* ========================================================================= */}
      {mode === 'form' && (
        <form onSubmit={handleSavePlanning} className="space-y-4">
          {/* Header Card */}
          <div className="bg-white p-4 rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs flex flex-wrap items-center justify-end gap-3">
            <div className="flex items-center gap-3">
              <div>
                <h2 className="text-base font-bold text-[color:var(--crm-text-primary)] flex items-center gap-2">
                  <Workflow className="w-5 h-5 text-crm-brand-700" />
                  <span>{editingRecordId ? `Edit Project Planning` : 'Create New Project Planning'}</span>
                </h2>
                <p className="text-xs text-[color:var(--crm-text-secondary)]">
                  Assign planned tasks, timelines, team members, and milestones for project execution.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCancelOrBackToList}
                className="px-4 py-2 bg-white border border-[color:var(--crm-border-default)] hover:bg-slate-50 text-[color:var(--crm-text-secondary)] font-bold rounded-xl text-xs transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-crm-brand-700 hover:bg-crm-brand-800 text-white font-bold rounded-xl text-xs shadow-md transition cursor-pointer flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Save Project Planning</span>
              </button>
            </div>
          </div>

          {/* Form Error Banner */}
          {Object.keys(formErrors).length > 0 && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-rose-600" />
                <span>Please correct the errors before saving:</span>
              </div>
              <ul className="list-disc pl-6 space-y-0.5">
                {Object.values(formErrors).map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* STEP 1: SELECT PROJECT */}
          <div className="bg-white p-5 rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-[color:var(--crm-border-default)] pb-3">
              <h3 className="text-xs font-bold text-[color:var(--crm-text-primary)] uppercase tracking-wider flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-crm-brand-700" />
                <span>1. Select Project For Planning</span>
              </h3>
              <span className="text-[11px] font-mono text-[color:var(--crm-brand-600)]">
                {availableProjectsForPlanning.length} Unplanned Projects Available
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[color:var(--crm-text-secondary)] mb-1.5">
                  Select Project <span className="text-rose-500">*</span>
                </label>
                {availableProjectsForPlanning.length === 0 && !editingRecordId ? (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs">
                    All existing projects already have project planning records created. You can create a new project first or edit an existing plan.
                  </div>
                ) : (
                  <CustomSelect
                    searchable
                    size="lg"
                    value={selectedProjectId}
                    placeholder="Search customer / project no. / product..."
                    disabled={Boolean(editingRecordId)}
                    options={availableProjectsForPlanning.map((p) => ({
                      value: p.id,
                      label: `${p.customerName || 'Customer'} — ${p.projectNumber}`,
                      description: `${p.productName || ''}${p.customerPoNumber ? ` • PO ${p.customerPoNumber}` : ''}`,
                    }))}
                    onChange={(v: any) => {
                      setSelectedProjectId(typeof v === 'string' ? v : v?.target?.value ?? '');
                      setFormErrors({});
                    }}
                  />
                )}
              </div>

              {/* Selected Project Info Preview */}
              {currentSelectedProject ? (
                <div className="p-3.5 bg-[color:var(--crm-bg-app)] rounded-xl border border-[color:var(--crm-border-default)] grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-[color:var(--crm-text-secondary)] block text-[11px]">Customer / Client:</span>
                    <span className="font-bold text-[color:var(--crm-text-primary)] block truncate">{currentSelectedProject.customerName}</span>
                  </div>
                  <div>
                    <span className="text-[color:var(--crm-text-secondary)] block text-[11px]">Customer PO:</span>
                    <span className="font-mono text-crm-brand-700 font-bold block">{currentSelectedProject.customerPoNumber || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-[color:var(--crm-text-secondary)] block text-[11px]">Scope / Machine:</span>
                    <span className="font-semibold text-[color:var(--crm-text-primary)] block truncate">{currentSelectedProject.productName}</span>
                  </div>
                  <div>
                    <span className="text-[color:var(--crm-text-secondary)] block text-[11px]">Committed Delivery:</span>
                    <span className="font-mono text-[color:var(--crm-text-secondary)] font-semibold block">{formatDate(currentSelectedProject.deliveryDate)}</span>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 border border-dashed border-slate-200 rounded-xl text-slate-400 text-xs flex items-center justify-center">
                  Select a project from the dropdown to view its customer & machine scope details.
                </div>
              )}
            </div>
          </div>

          {/* STEP 2: PLANNED TASKS TABLE */}
          <div className="bg-white p-5 rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--crm-border-default)] pb-3">
              <div>
                <h3 className="text-xs font-bold text-[color:var(--crm-text-primary)] uppercase tracking-wider flex items-center gap-2">
                  <CheckSquare className="w-4 h-4 text-crm-brand-700" />
                  <span>2. Planned Tasks, Team Assignees & Timeline</span>
                </h3>
                <p className="text-[11px] text-[color:var(--crm-text-secondary)]">
                  Select tasks from Master Tasks library, assign responsible team member(s), and set target timelines.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleAddTaskRow()}
                  className="px-3.5 py-1.5 bg-crm-brand-700 hover:bg-crm-brand-800 text-white font-bold rounded-xl text-xs shadow-xs transition cursor-pointer flex items-center gap-1.5 active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Task</span>
                </button>
              </div>
            </div>

            {/* Tasks Dynamic Table */}
            <div className="overflow-x-auto border border-[color:var(--crm-border-default)] rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[color:var(--crm-bg-app)] text-[color:var(--crm-text-secondary)] font-bold border-b border-[color:var(--crm-border-default)]">
                  <tr>
                    <th className="py-2.5 px-3 w-10 text-center">#</th>
                    <th className="py-2.5 px-3 min-w-[200px]">Task / Operation (from Task Master)</th>
                    <th className="py-2.5 px-3 min-w-[130px]">Department</th>
                    <th className="py-2.5 px-3 min-w-[180px]">Assigned Person(s)</th>
                    <th className="py-2.5 px-3 min-w-[170px]">Start Date</th>
                    <th className="py-2.5 px-3 w-20 text-center">Days</th>
                    <th className="py-2.5 px-3 min-w-[110px]">End Date</th>
                    <th className="py-2.5 px-3 min-w-[110px]">Status</th>
                    <th className="py-2.5 px-3 min-w-[100px]">Progress %</th>
                    <th className="py-2.5 px-3 w-12 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[color:var(--crm-border-default)]">
                  {taskList.map((task, idx) => (
                    <tr key={task.id} className="hover:bg-slate-50/70 transition">
                      {/* Sr No */}
                      <td className="py-2 px-3 text-center font-mono font-bold text-slate-500">
                        {idx + 1}
                      </td>

                      {/* Task Dropdown */}
                      <td className="py-2 px-3">
                        <select
                          value={task.taskName}
                          onChange={(e) => handleUpdateTaskField(task.id, 'taskName', e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded-lg text-xs font-semibold text-[color:var(--crm-text-primary)] focus:outline-none focus:ring-1 focus:ring-crm-brand-700"
                        >
                          <option value="">-- Choose Master Task --</option>
                          {Array.from(new Set(masterTasks.map((m) => m.department || 'General'))).map((dept) => (
                            <optgroup key={dept} label={`${dept} Department`}>
                              {masterTasks
                                .filter((m) => (m.department || 'General') === dept)
                                .map((mt) => (
                                  <option key={mt.id} value={mt.taskName}>
                                    {mt.taskName} {mt.taskCode ? `[${mt.taskCode}]` : ''} ({mt.estimatedDays || 1}d)
                                  </option>
                                ))}
                            </optgroup>
                          ))}
                        </select>
                      </td>

                      {/* Department Selector */}
                      <td className="py-2 px-3">
                        <select
                          value={task.department || 'Production'}
                          onChange={(e) => handleUpdateTaskField(task.id, 'department', e.target.value)}
                          className="w-full px-2 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded-lg text-xs font-semibold text-[color:var(--crm-text-primary)] focus:outline-none focus:ring-1 focus:ring-crm-brand-700"
                        >
                          {/* the departments of the work stages, plus whatever an older plan already holds */}
                          {Array.from(new Set([...masterTasks.map((m) => m.department), task.department || 'Production'].filter(Boolean))).map((d) => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                        </select>
                      </td>

                      {/* Multiple Assignees Selector */}
                      <td className="py-2 px-3">
                        <div className="space-y-1">
                          {/* Selected Badges */}
                          <div className="flex flex-wrap gap-1 min-h-[22px]">
                            {task.assignedPersons && task.assignedPersons.length > 0 ? (
                              task.assignedPersons.map((person, pIdx) => (
                                <span
                                  key={pIdx}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-purple-50 text-purple-800 border border-purple-200"
                                >
                                  <span>{person}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleAssignee(task.id, person)}
                                    className="hover:text-rose-600 transition"
                                  >
                                    <X className="w-2.5 h-2.5" />
                                  </button>
                                </span>
                              ))
                            ) : (
                              <span className="text-[11px] text-slate-400 italic">No person assigned</span>
                            )}
                          </div>

                          {/* Quick Employee Selector Dropdown */}
                          <select
                            value=""
                            onChange={(e) => {
                              if (e.target.value) handleToggleAssignee(task.id, e.target.value);
                            }}
                            className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded text-[11px] text-slate-700"
                          >
                            <option value="">+ Assign Employee...</option>
                            {!staffOfDepartment(task.department).length && (
                              <option value="" disabled>No employee in {task.department || 'this'} department</option>
                            )}
                            {staffOfDepartment(task.department).map((emp) => {
                              const name =
                                (emp as any).name ||
                                (emp as any).employeeName ||
                                `${(emp as any).firstName || ''} ${(emp as any).lastName || ''}`.trim() ||
                                emp.id;
                              const isAssigned = task.assignedPersons?.includes(name);
                              return (
                                <option key={emp.id} value={name} disabled={isAssigned}>
                                  {isAssigned ? `[Assigned] ${name}` : name} ({(emp as any).department || 'Staff'})
                                </option>
                              );
                            })}
                          </select>
                        </div>
                      </td>

                      {/* Start Date */}
                      <td className="py-2 px-3">
                        <DateInput
                          aria-label="Start date"
                          value={task.startDate}
                          onChange={(e) => handleUpdateTaskField(task.id, 'startDate', e.target.value)}
                          className="w-full min-w-[150px] px-2 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded-lg text-xs font-semibold"
                        />
                      </td>

                      {/* Days count */}
                      <td className="py-2 px-3 text-center">
                        <NumInput
                          type="number"
                          min="1"
                          aria-label="Days"
                          value={task.durationDays || ''}
                          onChange={(e) => handleUpdateTaskField(task.id, 'durationDays', Math.max(0, Math.round(Number(e.target.value) || 0)))}
                          className="w-16 px-2 py-1 bg-white border border-[color:var(--crm-border-default)] rounded-lg font-mono font-bold text-xs text-center"
                        />
                      </td>

                      {/* End Date: start date + days */}
                      <td className="py-2 px-3 whitespace-nowrap">
                        {task.endDate ? (
                          <span className="inline-block px-2.5 py-1.5 rounded-lg bg-[color:var(--crm-bg-app)] text-xs font-bold" title="Start date + days">
                            {formatDate(task.endDate)}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-xs">Auto</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-2 px-3">
                        <select
                          value={task.status}
                          onChange={(e) => handleUpdateTaskField(task.id, 'status', e.target.value)}
                          className="w-full px-2 py-1 bg-white border border-[color:var(--crm-border-default)] rounded-lg text-xs font-semibold text-[color:var(--crm-text-primary)]"
                        >
                          <option value="pending">Pending</option>
                          <option value="in_progress">In Progress</option>
                          <option value="completed">Completed</option>
                          <option value="on_hold">On Hold</option>
                        </select>
                      </td>

                      {/* Progress % */}
                      <td className="py-2 px-3">
                        <div className="flex items-center gap-1.5">
                          <NumInput
                            type="number"
                            min="0"
                            max="100"
                            step="5"
                            value={task.progressPercent}
                            onChange={(e) => handleUpdateTaskField(task.id, 'progressPercent', Number(e.target.value))}
                            className="w-16 px-2 py-1 bg-white border border-[color:var(--crm-border-default)] rounded-lg font-mono font-bold text-xs text-center text-[color:var(--crm-brand-600)]"
                          />
                          <span className="font-mono text-xs font-bold text-slate-500">%</span>
                        </div>
                      </td>

                      {/* Delete Row Button */}
                      <td className="py-2 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveTaskRow(task.id)}
                          title="Remove Task"
                          className="p-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Quick Template Suggestions */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-500 font-semibold flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-purple-600" /> Quick Add From Master:
                </span>
                {masterTasks.slice(0, 6).map((mt) => (
                  <button
                    key={mt.id}
                    type="button"
                    onClick={() => handleAddTaskRow(mt)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-[11px] font-semibold text-slate-700 transition cursor-pointer flex items-center gap-1"
                  >
                    <Plus className="w-2.5 h-2.5" />
                    <span>{mt.taskName}</span>
                  </button>
                ))}
              </div>
              <Link
                href="/projects/tasks"
                className="text-xs font-semibold text-crm-brand-700 hover:text-crm-brand-800 underline decoration-crm-brand-300 flex items-center gap-1"
              >
                <span>Manage Department Tasks Master →</span>
              </Link>
            </div>

            {/* Form Footer Save Button Bar */}
            <div className="p-4 border-t border-[color:var(--crm-border-default)] bg-[color:var(--crm-bg-app)] -mx-5 -mb-5 rounded-b-2xl flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[color:var(--crm-text-secondary)]">
                Total Tasks: <strong>{taskList.length}</strong> • Assigned Persons:{' '}
                <strong>
                  {Array.from(new Set(taskList.flatMap((t) => t.assignedPersons || []).filter(Boolean))).length}
                </strong>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCancelOrBackToList}
                  className="px-4 py-2 bg-white border border-[color:var(--crm-border-default)] hover:bg-slate-50 text-[color:var(--crm-text-secondary)] font-bold rounded-xl text-xs transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-crm-brand-700 hover:bg-crm-brand-800 text-white font-bold rounded-xl text-xs shadow-md transition cursor-pointer flex items-center gap-1.5 active:scale-95"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Save Project Planning</span>
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* ========================================================================= */}
      {/* MODAL: VIEW PROJECT PLANNING DETAIL                                      */}
      {/* ========================================================================= */}
      {viewingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="p-4 border-b border-[color:var(--crm-border-default)] bg-[color:var(--crm-bg-app)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Workflow className="w-5 h-5 text-crm-brand-700" />
                <h3 className="font-bold text-[color:var(--crm-text-primary)] text-sm">
                  Project Planning Details — {viewingRecord.projectNumber} ({viewingRecord.planningNumber})
                </h3>
              </div>
              <button
                onClick={() => setViewingRecord(null)}
                className="p-1 rounded-lg text-[color:var(--crm-text-secondary)] hover:bg-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {/* Project Meta Card */}
              <div className="p-4 bg-[color:var(--crm-bg-app)] rounded-xl border border-[color:var(--crm-border-default)] grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-[color:var(--crm-text-secondary)] block text-[11px]">Customer:</span>
                  <span className="font-bold text-[color:var(--crm-text-primary)] block">{viewingRecord.customerName}</span>
                </div>
                <div>
                  <span className="text-[color:var(--crm-text-secondary)] block text-[11px]">Machine Scope:</span>
                  <span className="font-semibold text-[color:var(--crm-text-primary)] block truncate">{viewingRecord.productName}</span>
                </div>
                <div>
                  <span className="text-[color:var(--crm-text-secondary)] block text-[11px]">Customer PO:</span>
                  <span className="font-mono text-crm-brand-700 font-bold block">{viewingRecord.customerPoNumber || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-[color:var(--crm-text-secondary)] block text-[11px]">Overall Progress:</span>
                  <span className="font-mono text-[color:var(--crm-brand-600)] font-bold block">{viewingRecord.overallProgress || 0}%</span>
                </div>
              </div>

              {/* Tasks List Table */}
              <div className="border border-[color:var(--crm-border-default)] rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[color:var(--crm-bg-app)] text-[color:var(--crm-text-secondary)] font-bold border-b border-[color:var(--crm-border-default)]">
                    <tr>
                      <th className="py-2 px-3 w-8 text-center">#</th>
                      <th className="py-2 px-3">Task Name</th>
                      <th className="py-2 px-3">Assigned Team</th>
                      <th className="py-2 px-3">Timeline</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3 text-right">Progress</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[color:var(--crm-border-default)]">
                    {viewingRecord.tasks?.map((t, idx) => (
                      <tr key={t.id} className="hover:bg-slate-50">
                        <td className="py-2 px-3 text-center font-mono text-slate-500 font-bold">{idx + 1}</td>
                        <td className="py-2 px-3 font-semibold text-slate-900">{t.taskName}</td>
                        <td className="py-2 px-3">
                          {t.assignedPersons && t.assignedPersons.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {t.assignedPersons.map((p, pIdx) => (
                                <span
                                  key={pIdx}
                                  className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-purple-50 text-purple-800 border border-purple-200"
                                >
                                  {p}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">Unassigned</span>
                          )}
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px] text-slate-600">
                          {formatDate(t.startDate)} → {formatDate(t.endDate)} ({t.durationDays || 1}d)
                        </td>
                        <td className="py-2 px-3">
                          <StatusBadge status={(t.status || 'pending') as any} />
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-[color:var(--crm-brand-600)]">
                          {t.progressPercent || 0}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="p-4 border-t border-[color:var(--crm-border-default)] bg-[color:var(--crm-bg-app)] -mx-5 -mb-5 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    handleDispatchPlan(viewingRecord.id, viewingRecord.projectNumber);
                  }}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs transition cursor-pointer flex items-center gap-1.5 shadow-xs active:scale-95"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {viewingRecord.isDispatched ? 'Resend to Departments' : 'Send to Departments'}
                  </span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const rec = viewingRecord;
                      setViewingRecord(null);
                      handleOpenEdit(rec);
                    }}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs transition cursor-pointer"
                  >
                    Edit This Plan
                  </button>
                  <button
                    onClick={() => setViewingRecord(null)}
                    className="px-4 py-2 bg-white border border-[color:var(--crm-border-default)] hover:bg-slate-50 text-[color:var(--crm-text-secondary)] font-bold rounded-xl text-xs transition cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: DELETE CONFIRMATION                                               */}
      {/* ========================================================================= */}
      {deletingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl shadow-2xl w-full max-w-sm p-6 text-center space-y-4">
            <Trash2 className="w-12 h-12 text-rose-500 mx-auto" />
            <h3 className="text-base font-bold text-[color:var(--crm-text-primary)]">Delete Project Planning?</h3>
            <p className="text-xs text-[color:var(--crm-text-secondary)]">
              Are you sure you want to delete the planning schedule for{' '}
              <strong className="text-[color:var(--crm-text-primary)]">{deletingRecord.projectNumber}</strong>? The project will become available for new planning.
            </p>
            <div className="pt-3 border-t border-[color:var(--crm-border-default)] flex justify-center gap-3">
              <button
                onClick={() => setDeletingRecord(null)}
                className="px-4 py-2 bg-white border border-[color:var(--crm-border-default)] text-[color:var(--crm-text-secondary)] font-semibold text-xs rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs rounded-lg shadow-md transition cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
