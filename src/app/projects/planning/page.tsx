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

// Compact plan grid: # | task & department | team | start · days · end | status · progress | remove
const PLAN_GRID = 'grid-cols-[24px_minmax(260px,1.25fr)_minmax(210px,1.2fr)_262px_158px_28px]';

/** "Mr. Pankajbhai Manvar" -> "Pankajbhai Manvar": the chip stays short, the full name is its tooltip. */
const shortName = (name: string) => name.replace(/^(mr|mrs|ms|miss|dr|shri|smt)\.?\s+/i, '').trim() || name;

/** A colour per department, used on the left edge of each task line and on its department field.
 *  Field colours are inline styles: the ERP-wide form theme paints every field white otherwise. */
type Tone = { bar: string; field: React.CSSProperties };
const tone = (bar: string, bg: string, ink: string, line: string): Tone => ({ bar, field: { backgroundColor: bg, color: ink, borderColor: line } });
function deptTone(department?: string): Tone {
  const d = (department || '').toLowerCase();
  if (/design|bom|engineer|drawing/.test(d)) return tone('bg-violet-500', '#f5f3ff', '#5b21b6', '#ddd6fe');
  if (/nest|cut|program/.test(d)) return tone('bg-amber-500', '#fffbeb', '#92400e', '#fde68a');
  if (/quality|qc|inspect/.test(d)) return tone('bg-emerald-500', '#ecfdf5', '#065f46', '#a7f3d0');
  if (/dispatch|pack|logistic/.test(d)) return tone('bg-slate-500', '#f1f5f9', '#334155', '#cbd5e1');
  if (/purchase|store/.test(d)) return tone('bg-teal-500', '#f0fdfa', '#115e59', '#99f6e4');
  return tone('bg-sky-500', '#f0f9ff', '#075985', '#bae6fd');
}

const STATUS_TONE: Record<string, React.CSSProperties> = {
  pending: { backgroundColor: '#ffffff', color: '#334155', borderColor: '#cbd5e1' },
  in_progress: { backgroundColor: '#eff6ff', color: '#1e40af', borderColor: '#bfdbfe' },
  completed: { backgroundColor: '#ecfdf5', color: '#065f46', borderColor: '#a7f3d0' },
  on_hold: { backgroundColor: '#fffbeb', color: '#92400e', borderColor: '#fde68a' },
};
const NEEDS_PERSON: React.CSSProperties = { backgroundColor: '#fffbeb', color: '#92400e', borderColor: '#fcd34d' };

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

    const addDays = (date: string, days: number) => new Date(new Date(`${date}T00:00:00Z`).getTime() + days * 86400000).toISOString().split('T')[0];
    const lastDated = [...taskList].reverse().find((t) => t.endDate || t.startDate);
    const autoStart = lastDated ? (lastDated.endDate || lastDated.startDate) : '';
    const newRow: PlannedTaskItem = {
      id: `ROW-${Date.now()}-${taskList.length + 1}`,
      masterTaskId: templateTask?.id,
      taskName: templateTask?.taskName || (masterTasks[taskList.length % masterTasks.length]?.taskName || 'Production Stage'),
      department: templateTask?.department || masterTasks[taskList.length % masterTasks.length]?.department || 'Production',
      assignedPersons: [],
      startDate: autoStart,
      endDate: autoStart ? addDays(autoStart, days) : '',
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
    setTaskList((prev) => {
      const addDays = (date: string, days: number) => new Date(new Date(`${date}T00:00:00Z`).getTime() + days * 86400000).toISOString().split('T')[0];
      const next = prev.map((t) => {
        if (t.id !== rowId) return t;

        const updated = { ...t, [field]: value };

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
      });
      // When setting a start date / duration, automatically chain any following tasks that don't have a start date yet
      if (field === 'startDate' || field === 'durationDays') {
        const idx = next.findIndex((t) => t.id === rowId);
        if (idx >= 0 && next[idx].startDate) {
          let cursor = next[idx].endDate || next[idx].startDate;
          for (let i = idx + 1; i < next.length; i += 1) {
            if (!next[i].startDate) {
              const dur = Math.max(1, Number(next[i].durationDays) || 1);
              next[i] = { ...next[i], startDate: cursor, endDate: addDays(cursor, dur) };
              cursor = next[i].endDate;
            } else {
              cursor = next[i].endDate || next[i].startDate;
            }
          }
        }
      }
      return next;
    });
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

    const addDays = (date: string, days: number) => new Date(new Date(`${date}T00:00:00Z`).getTime() + days * 86400000).toISOString().split('T')[0];
    // Cascade dates automatically from the first dated task so users don't have to pick every task's calendar manually
    const firstDatedIdx = taskList.findIndex((t) => Boolean(t.startDate));
    let resolvedTasks = taskList.map((t) => ({ ...t }));
    if (firstDatedIdx >= 0) {
      let cursor = resolvedTasks[firstDatedIdx].startDate;
      for (let i = firstDatedIdx; i < resolvedTasks.length; i += 1) {
        const dur = Math.max(1, Number(resolvedTasks[i].durationDays) || 1);
        if (!resolvedTasks[i].startDate) {
          resolvedTasks[i].startDate = cursor;
        }
        if (!resolvedTasks[i].endDate && resolvedTasks[i].startDate) {
          resolvedTasks[i].endDate = addDays(resolvedTasks[i].startDate, dur);
        }
        cursor = resolvedTasks[i].endDate || resolvedTasks[i].startDate;
      }
      setTaskList(resolvedTasks);
    }

    if (!taskList || taskList.length === 0) {
      errors.tasks = 'Please add at least one task to the project plan.';
    } else {
      const hasEmptyTask = resolvedTasks.some((t) => !t.taskName || t.taskName.trim() === '');
      if (hasEmptyTask) {
        errors.tasks = 'All task rows must have a valid task name.';
      } else if (resolvedTasks.some((t) => !t.startDate || !t.endDate)) {
        errors.tasks = 'Select a start date on the first task (remaining tasks auto-schedule sequentially).';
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
      tasks: resolvedTasks,
      totalTasks: resolvedTasks.length,
      completedTasks: resolvedTasks.filter((t) => t.status === 'completed' || t.progressPercent === 100).length,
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
      header: 'UTF no.',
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
        const starts = (r.tasks || []).map((t) => t.startDate).filter(Boolean).sort();
        const ends = (r.tasks || []).map((t) => t.endDate).filter(Boolean).sort();
        const firstStart = starts[0] || '';
        const lastEnd = ends[ends.length - 1] || r.deliveryDate || '';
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
        <form onSubmit={handleSavePlanning} className="space-y-3">
          {/* Top bar: title, project and the actions in one strip */}
          <section className="bg-white px-4 py-3 rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs space-y-2.5">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-sm font-bold text-[color:var(--crm-text-primary)] flex items-center gap-2 shrink-0">
                <Workflow className="w-4 h-4 text-crm-brand-700" />
                <span>{editingRecordId ? 'Edit Project Planning' : 'New Project Planning'}</span>
              </h2>

              <div className="flex-1 min-w-[260px] max-w-[520px]">
                {availableProjectsForPlanning.length === 0 && !editingRecordId ? (
                  <div className="px-3 py-2 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs">
                    Every project already has a plan. Create a new project first, or edit an existing plan.
                  </div>
                ) : (
                  <CustomSelect
                    searchable
                    value={selectedProjectId}
                    placeholder="Select project: customer / project no. / product..."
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

              <div className="ml-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCancelOrBackToList}
                  className="px-3.5 py-2 bg-white border border-[color:var(--crm-border-default)] hover:bg-slate-50 text-[color:var(--crm-text-secondary)] font-bold rounded-xl text-xs transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-crm-brand-700 hover:bg-crm-brand-800 text-white font-bold rounded-xl text-xs shadow-md transition cursor-pointer flex items-center gap-1.5 active:scale-95"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Save Plan</span>
                </button>
              </div>
            </div>

            {/* the chosen project at a glance */}
            {currentSelectedProject ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[color:var(--crm-text-secondary)]">
                <span className="flex items-center gap-1"><Briefcase className="w-3.5 h-3.5" /> <strong className="text-[color:var(--crm-text-primary)]">{currentSelectedProject.customerName}</strong></span>
                <span>PO: <strong className="font-mono text-crm-brand-700">{currentSelectedProject.customerPoNumber || 'N/A'}</strong></span>
                <span>Scope: <strong className="text-[color:var(--crm-text-primary)]">{currentSelectedProject.productName || '—'}</strong></span>
                <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> Delivery: <strong className="text-[color:var(--crm-text-primary)]">{formatDate(currentSelectedProject.deliveryDate)}</strong></span>
              </div>
            ) : (
              <div className="text-xs text-slate-400">
                Select a project to plan. {availableProjectsForPlanning.length} projects have no plan yet.
              </div>
            )}
          </section>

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

          {/* Tasks: one compact line per task */}
          <section className="bg-white rounded-2xl border border-[color:var(--crm-border-default)] shadow-xs overflow-hidden">
            <div className="px-4 py-2.5 flex flex-wrap items-center gap-2 border-b border-[color:var(--crm-border-default)]">
              <h3 className="text-xs font-bold text-[color:var(--crm-text-primary)] uppercase tracking-wider flex items-center gap-2 mr-2">
                <CheckSquare className="w-4 h-4 text-crm-brand-700" />
                <span>Tasks</span>
                <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono normal-case tracking-normal">{taskList.length}</span>
              </h3>

              {/* master tasks that are not in the plan yet, one click to add */}
              {(() => {
                const inPlan = new Set(taskList.map((t) => t.taskName));
                const missing = masterTasks.filter((m) => !inPlan.has(m.taskName));
                if (!missing.length) return null;
                return (
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <Sparkles className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                    {missing.slice(0, 8).map((mt) => (
                      <button
                        key={mt.id}
                        type="button"
                        onClick={() => handleAddTaskRow(mt)}
                        title={`Add ${mt.taskName}`}
                        className="px-2 py-0.5 rounded-full bg-slate-50 hover:bg-crm-brand-50 border border-slate-200 hover:border-crm-brand-300 text-[11px] font-semibold text-slate-700 transition cursor-pointer flex items-center gap-1"
                      >
                        <Plus className="w-2.5 h-2.5" />
                        <span>{mt.taskName}</span>
                      </button>
                    ))}
                    {missing.length > 8 && <span className="text-[11px] text-slate-400">+{missing.length - 8} more in the task list</span>}
                  </div>
                );
              })()}

              <div className="ml-auto flex items-center gap-2">
                <Link
                  href="/projects/tasks"
                  title="Manage Department Tasks Master"
                  className="p-1.5 rounded-lg text-slate-500 hover:text-crm-brand-700 hover:bg-slate-50 transition"
                >
                  <Layers className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => handleAddTaskRow()}
                  className="px-3 py-1.5 bg-crm-brand-700 hover:bg-crm-brand-800 text-white font-bold rounded-xl text-xs shadow-xs transition cursor-pointer flex items-center gap-1.5 active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Task</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <div className="min-w-[980px]">
                {/* column names */}
                <div className={`grid ${PLAN_GRID} gap-2 items-center pl-3 pr-2 py-1.5 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 border-b border-[color:var(--crm-border-default)]`}>
                  <span className="text-center">#</span>
                  <span>Task &amp; Department</span>
                  <span>Team</span>
                  <span>Start · Days · End</span>
                  <span>Status · Progress</span>
                  <span />
                </div>

                {taskList.map((task, idx) => {
                  const tone = deptTone(task.department);
                  const staff = staffOfDepartment(task.department);
                  return (
                    <div
                      key={task.id}
                      className={`relative grid ${PLAN_GRID} gap-2 items-center pl-3 pr-2 py-1.5 border-b border-slate-100 last:border-b-0 hover:bg-slate-50/70 transition`}
                    >
                      {/* department colour on the left edge */}
                      <span className={`absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r ${tone.bar}`} aria-hidden="true" />

                      <span className="text-center font-mono text-xs font-bold text-slate-400">{idx + 1}</span>

                      {/* task + department */}
                      <div className="flex items-center gap-1.5 min-w-0">
                        <select
                          value={task.taskName}
                          onChange={(e) => handleUpdateTaskField(task.id, 'taskName', e.target.value)}
                          aria-label="Task"
                          title={task.taskName}
                          className="flex-1 min-w-0 px-2 py-1 bg-white border border-[color:var(--crm-border-default)] rounded-lg text-xs font-semibold text-[color:var(--crm-text-primary)]"
                        >
                          <option value="">-- Choose task --</option>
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
                        <select
                          value={task.department || 'Production'}
                          onChange={(e) => handleUpdateTaskField(task.id, 'department', e.target.value)}
                          aria-label="Department"
                          title={task.department || 'Production'}
                          style={tone.field}
                          className="w-[96px] shrink-0 px-2 py-1 border rounded-lg text-[11px] font-semibold"
                        >
                          {/* the departments of the work stages, plus whatever an older plan already holds */}
                          {Array.from(new Set([...masterTasks.map((m) => m.department), task.department || 'Production'].filter(Boolean))).map((d) => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                        </select>
                      </div>

                      {/* team: chips + add */}
                      <div className="flex flex-wrap items-center gap-1 min-w-0">
                        {(task.assignedPersons || []).map((person) => (
                          <span
                            key={person}
                            title={person}
                            className="inline-flex items-center gap-1 max-w-[140px] pl-2 pr-1 py-0.5 rounded-full text-[11px] font-semibold bg-purple-50 text-purple-800 border border-purple-200"
                          >
                            <span className="truncate">{shortName(person)}</span>
                            <button
                              type="button"
                              onClick={() => handleToggleAssignee(task.id, person)}
                              aria-label={`Remove ${person}`}
                              className="shrink-0 rounded-full p-0.5 hover:bg-purple-100 hover:text-rose-600 transition"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </span>
                        ))}
                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value) handleToggleAssignee(task.id, e.target.value);
                          }}
                          aria-label="Assign employee"
                          style={task.assignedPersons?.length ? undefined : NEEDS_PERSON}
                          title={task.assignedPersons?.length ? 'Add a person' : 'No person yet: assign one'}
                          className="w-[52px] px-1.5 py-0.5 border rounded-lg text-xs font-bold"
                        >
                          <option value="">+</option>
                          {!staff.length && (
                            <option value="" disabled>No employee in {task.department || 'this'} department</option>
                          )}
                          {staff.map((emp) => {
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

                      {/* start date, days, end date (start + days) */}
                      <div className="flex items-center gap-1.5">
                        <DateInput
                          aria-label="Start date"
                          value={task.startDate}
                          onChange={(e) => handleUpdateTaskField(task.id, 'startDate', e.target.value)}
                          placeholder="Start date"
                          className="w-[136px] px-2 py-1 bg-white border border-[color:var(--crm-border-default)] rounded-lg text-xs font-semibold"
                        />
                        <NumInput
                          type="number"
                          min="1"
                          aria-label="Days"
                          title="Days"
                          value={task.durationDays || ''}
                          onChange={(e) => handleUpdateTaskField(task.id, 'durationDays', Math.max(0, Math.round(Number(e.target.value) || 0)))}
                          className="w-[48px] px-1 py-1 bg-white border border-[color:var(--crm-border-default)] rounded-lg font-mono font-bold text-xs text-center"
                        />
                        <span className="w-[66px] text-[11px] whitespace-nowrap text-slate-500" title="End date = start date + days">
                          {task.endDate ? <>→ <strong className="text-[color:var(--crm-text-primary)]">{formatDate(task.endDate)}</strong></> : '→ auto'}
                        </span>
                      </div>

                      {/* status + progress */}
                      <div className="flex items-center gap-1.5">
                        <select
                          value={task.status}
                          onChange={(e) => handleUpdateTaskField(task.id, 'status', e.target.value)}
                          aria-label="Status"
                          style={STATUS_TONE[task.status] || STATUS_TONE.pending}
                          className="w-[100px] px-2 py-1 border rounded-lg text-[11px] font-semibold"
                        >
                          <option value="pending">Pending</option>
                          <option value="in_progress">In Progress</option>
                          <option value="completed">Completed</option>
                          <option value="on_hold">On Hold</option>
                        </select>
                        <div className="relative">
                          <NumInput
                            type="number"
                            min="0"
                            max="100"
                            step="5"
                            aria-label="Progress %"
                            title="Progress %"
                            value={task.progressPercent}
                            onChange={(e) => handleUpdateTaskField(task.id, 'progressPercent', Number(e.target.value))}
                            className="w-[52px] pl-1 pr-4 py-1 bg-white border border-[color:var(--crm-border-default)] rounded-lg font-mono font-bold text-xs text-center text-[color:var(--crm-brand-600)]"
                          />
                          <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">%</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveTaskRow(task.id)}
                        title="Remove task"
                        aria-label="Remove task"
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer justify-self-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Footer: always in view while scrolling the tasks */}
          {(() => {
            const people = Array.from(new Set(taskList.flatMap((t) => t.assignedPersons || []).filter(Boolean))).length;
            const unassigned = taskList.filter((t) => !(t.assignedPersons || []).length).length;
            const starts = taskList.map((t) => t.startDate).filter(Boolean).sort();
            const ends = taskList.map((t) => t.endDate).filter(Boolean).sort();
            return (
              <div className="sticky bottom-0 z-10 px-4 py-2.5 bg-white/95 backdrop-blur rounded-2xl border border-[color:var(--crm-border-default)] shadow-[0_-6px_16px_-10px_rgba(15,23,42,0.25)] flex flex-wrap items-center gap-x-4 gap-y-2">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[color:var(--crm-text-secondary)]">
                  <span><strong className="text-[color:var(--crm-text-primary)]">{taskList.length}</strong> tasks</span>
                  <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> <strong className="text-[color:var(--crm-text-primary)]">{people}</strong> people</span>
                  {unassigned > 0 && <span className="text-amber-700 font-semibold">{unassigned} without a person</span>}
                  {starts.length > 0 && (
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      <strong className="text-[color:var(--crm-text-primary)]">{formatDate(starts[0])}</strong>
                      <ArrowRight className="w-3 h-3" />
                      <strong className="text-[color:var(--crm-text-primary)]">{ends.length ? formatDate(ends[ends.length - 1]) : '—'}</strong>
                    </span>
                  )}
                </div>
                <div className="ml-auto flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCancelOrBackToList}
                    className="px-3.5 py-2 bg-white border border-[color:var(--crm-border-default)] hover:bg-slate-50 text-[color:var(--crm-text-secondary)] font-bold rounded-xl text-xs transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-crm-brand-700 hover:bg-crm-brand-800 text-white font-bold rounded-xl text-xs shadow-md transition cursor-pointer flex items-center gap-1.5 active:scale-95"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Save Project Planning</span>
                  </button>
                </div>
              </div>
            );
          })()}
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
