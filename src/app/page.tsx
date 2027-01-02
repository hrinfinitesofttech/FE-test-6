'use client';

import { isAdminUser } from '@/lib/isAdmin';
import { EmployeeHome } from '../components/dashboard/EmployeeHome';
import { QuickActions } from '../components/dashboard/QuickActions';
import { userModuleIds } from '../lib/departmentModules';
import { ExecutiveCharts } from '../components/dashboard/ExecutiveCharts';
import { isCompanyAdmin } from '../lib/companyAdmin';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useERP } from '../context/ERPContext';
import { api } from '../lib/apiClient';
import {
  FileText,
  FileCheck,
  Users,
  AlertTriangle,
  ShieldCheck,
  Search,
  Filter,
  User,
  Share2,
  Layers,
  Clock,
  CheckCircle2,
  Calendar,
  Briefcase,
  Building,
  ArrowRight,
  ChevronRight,
  Play,
  Square,
  CheckSquare,
  Zap,
  TrendingUp,
  Box,
  Factory,
  ShoppingCart,
  Palette,
  Landmark,
  AlertCircle,
  Award,
  Sparkles,
  MapPin,
  Check,
  Percent,
  ArrowUpRight,
  RefreshCw,
  BarChart3,
  PieChart as PieChartIcon,
  Activity,
  Flame,
  Eye,
  HardHat,
  Gauge,
  CheckCheck,
  CircleDot,
  Wrench,
  PackageCheck,
  ChevronDown,
  ExternalLink,
  X,
  IndianRupee,
  Boxes,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { cn, fmtInrCompact, formatDate } from '../lib/utils';
import { CustomSelect } from '../components/ui/CustomSelect';
import { KpiCard, Panel, StatusPill, EmptyState } from '../components/ui/Kpi';

/** The ticking clock lives in its own small component: it used to re-render the whole dashboard every second. */
function LiveClock() {
  const [time, setTime] = useState('');
  useEffect(() => {
    const update = () => setTime(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);
  return <>{time || '09:00:00 AM'}</>;
}

export default function DashboardPage() {
  const [mounted, setMounted] = useState(false);
  const {
    currentUser,
    projectJobs = [],
    salesOrders = [],
    manufacturingJobs = [],
    attendanceRecords = [],
    leaveBalances = [],
    leaveRequests = [],
    projectTasks = [],
    updateProjectTask,
    jobs = [],
    openJobModal,
    customerPOs = [],
    quotations = [],
    workOrders = [],
    qcInspections = [],
    workCenters = [],
    purchaseOrders = [],
    itemMasters = [],
    stockBalances = [],
    loadedModules = [],
  } = useERP();
  const showAmounts = isAdminUser(useERP().currentUser); // project amounts: admins only

  const isSuperAdmin =
    currentUser?.roleType === 'super_admin' ||
    currentUser?.roleName === 'Super Admin' ||
    currentUser?.username === 'admin' ||
    currentUser?.username === 'rajesh.admin';

  const hasOperationsAccess =
    isSuperAdmin ||
    (Array.isArray(currentUser?.assignedModules) &&
      currentUser.assignedModules.some((m) =>
        ['production', 'projects', 'crm', 'purchase', 'store'].includes((m || '').toLowerCase())
      ));

  const companyAdmin = isSuperAdmin || isCompanyAdmin(currentUser);
  const isSuperAdminOrAdmin = companyAdmin;

  const [viewMode, setViewMode] = useState<'executive' | 'employee'>('executive');
  const [stageFilter, setStageFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [jobsPage, setJobsPage] = useState(1);
  const [timeRange, setTimeRange] = useState<'today' | 'week' | 'month' | 'fy'>('month');

  useEffect(() => {
    setMounted(true);
    if (!companyAdmin && (!hasOperationsAccess || currentUser?.roleType === 'employee')) {
      setViewMode('employee');
    }
  }, [currentUser, hasOperationsAccess, companyAdmin]);


  // Today's Date String
  const todayDateStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const todayFormatted = useMemo(() => {
    return new Date().toLocaleDateString('en-IN', {
      weekday: 'long',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }, []);

  // Live Backend Employee Dashboard State
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);

  const fetchDashboard = useCallback(async () => {
    try {
      setDashboardLoading(true);
      const data = await api.hr.employeeDashboard(currentUser?.id);
      if (data && (data.profile || data.todayAttendance)) {
        setDashboardData(data);
      }
    } catch (err) {
      console.warn('Failed to load employee dashboard from backend API:', err);
    } finally {
      setDashboardLoading(false);
    }
  }, [currentUser?.id]);

  useEffect(() => {
    if (currentUser?.id) {
      fetchDashboard();
    }
  }, [currentUser?.id, fetchDashboard]);

  // Keep every employee's dashboard live: each minute (while the tab is open) pull fresh punches from the
  // machine and reload the dashboard, so IN / OUT times and attendance cards update without a manual refresh.
  useEffect(() => {
    if (!currentUser?.id) return;
    let stopped = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const tick = async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      try { await api.hr.punchMachine.autoSync(); } catch { /* machine offline: show what is saved */ }
      timers.push(setTimeout(() => { if (!stopped) fetchDashboard(); }, 8000));
    };
    const id = setInterval(tick, 60000);
    return () => { stopped = true; clearInterval(id); timers.forEach(clearTimeout); };
  }, [currentUser?.id, fetchDashboard]);

  // Today's Attendance Record for Current User (Prefer Live API Data)
  const todayAttendance = useMemo(() => {
    if (dashboardData?.todayAttendance) {
      return {
        checkIn: dashboardData.todayAttendance.checkIn,
        checkOut: dashboardData.todayAttendance.checkOut,
        status: dashboardData.todayAttendance.status,
        totalHours: dashboardData.todayAttendance.totalHours,
        lateMinutes: dashboardData.todayAttendance.lateMinutes,
        shiftName: dashboardData.todayAttendance.shiftName,
        canCheckIn: dashboardData.todayAttendance.canCheckIn,
        canCheckOut: dashboardData.todayAttendance.canCheckOut,
      };
    }
    return attendanceRecords.find(
      (a) =>
        (a.employeeId === currentUser?.id ||
          a.employeeName === currentUser?.name ||
          (currentUser?.firstName && a.employeeName?.includes(currentUser.firstName))) &&
        a.date === todayDateStr
    );
  }, [dashboardData, attendanceRecords, currentUser, todayDateStr]);

  // Filter My Tasks (Prefer Live API Data)
  const myAssignedTasks = useMemo(() => {
    if (dashboardData?.tasksSummary?.recentTasks && dashboardData.tasksSummary.recentTasks.length > 0) {
      return dashboardData.tasksSummary.recentTasks.map((t: any) => ({
        id: t.id,
        projectNumber: t.taskNumber,
        taskName: t.title,
        title: t.title,
        priority: t.priority,
        status: t.status,
        progressPercent: t.progressPercent,
        dueDate: t.dueDate,
        isOverdue: t.isOverdue,
      }));
    }
    if (!projectTasks || projectTasks.length === 0) return [];
    return projectTasks.filter((t) => {
      const matchId = t.assignedTo && (t.assignedTo === currentUser?.id || t.assignedTo === currentUser?.username);
      const matchName =
        t.assignedToName &&
        currentUser?.name &&
        t.assignedToName.toLowerCase().includes(currentUser.name.toLowerCase());
      return matchId || matchName;
    });
  }, [dashboardData, projectTasks, currentUser]);

  // Task Progress Updating State
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);
  const handleUpdateTaskProgress = async (taskId: string, newPercent: number) => {
    setUpdatingTaskId(taskId);
    try {
      if (newPercent >= 100) {
        await api.projects.submitTaskForReview(taskId, { remarks: 'Submitted stage progress to 100%' });
      } else {
        await api.projects.updateTaskProgress(taskId, { progress_percent: newPercent, status: 'In Progress' });
      }
      await fetchDashboard();
      const nextStatus = newPercent >= 100 ? 'Submitted for Review' : newPercent > 0 ? 'In Progress' : 'Assigned';
      if (updateProjectTask) {
        updateProjectTask(taskId, { progressPercent: newPercent, status: nextStatus });
      }
    } catch (err: any) {
      console.warn('Failed to update task progress on backend:', err);
    } finally {
      setUpdatingTaskId(null);
    }
  };

  // Dynamic KPIs derived 100% from live backend API state
  const openCustomerPOs = useMemo(() => {
    return (customerPOs || []).filter((po) => {
      const st = String(po.status || '').toLowerCase();
      return st !== 'cancelled' && st !== 'completed';
    });
  }, [customerPOs]);

  const openCustomerPOValue = useMemo(() => {
    return openCustomerPOs.reduce((sum, po) => sum + (Number(po.poAmount) || 0), 0);
  }, [openCustomerPOs]);

  const openQuotations = useMemo(() => {
    return (quotations || []).filter((q) => {
      const st = String(q.latestSummary?.status || (q as any).status || '').toLowerCase();
      return st !== 'rejected' && st !== 'lost';
    });
  }, [quotations]);

  const openQuotationValue = useMemo(() => {
    return openQuotations.reduce((sum, q) => {
      const val = Number(
        q.latestSummary?.grandTotal ||
        (q.revisions && q.revisions[q.revisions.length - 1]?.grandTotal) ||
        (q as any).grand_total ||
        (q as any).totalAmount ||
        0
      );
      return sum + val;
    }, 0);
  }, [openQuotations]);

  const openOrdersCount = openCustomerPOs.length + openQuotations.length;

  const activeBacklog = useMemo(() => {
    const sum = openCustomerPOValue + openQuotationValue;
    if (sum > 0) return sum;
    const soSum = salesOrders.reduce((acc, so) => acc + (Number(so.orderValue) || 0), 0);
    if (soSum > 0) return soSum;
    return projectJobs.reduce((acc, pj) => acc + (Number(pj.orderValue) || 0), 0);
  }, [openCustomerPOValue, openQuotationValue, salesOrders, projectJobs]);

  const activeFloorCount =
    manufacturingJobs.length > 0
      ? manufacturingJobs.length
      : (workOrders.length > 0 ? workOrders.length : projectJobs.length);

  const inFabCount = projectJobs.filter((p) => {
    const stg = ((p.currentStage || (p as any).stage || p.status || '') as string)?.toLowerCase();
    return stg.includes('fab') || stg.includes('prod') || stg.includes('weld');
  }).length;

  const inPlanningCount = projectJobs.filter((p) => {
    const stg = ((p.currentStage || (p as any).stage || p.status || '') as string)?.toLowerCase();
    return stg.includes('plan') || stg.includes('design') || stg.includes('bom');
  }).length;

  const inQcCount = projectJobs.filter((p) => {
    const stg = ((p.currentStage || (p as any).stage || p.status || '') as string)?.toLowerCase();
    return stg.includes('qual') || stg.includes('qc') || stg.includes('test') || stg.includes('inspect');
  }).length;

  const readyDispatchCount = projectJobs.filter((p) => {
    const stg = ((p.currentStage || (p as any).stage || p.status || '') as string)?.toLowerCase();
    return stg.includes('store') || stg.includes('dispatch') || stg.includes('ready') || stg.includes('deliv');
  }).length;

  const highPriorityJobs = projectJobs.filter(
    (p) => p.priority === 'urgent' || p.priority === 'high'
  );
  const delayedJobs = projectJobs.filter((p) => (p.status as string) === 'delayed');

  // Real QC metrics computed from live database records
  const qualityMetrics = useMemo(() => {
    if (!qcInspections || qcInspections.length === 0) return null;
    const passed = qcInspections.filter((qc) => {
      const st = String(qc.qcResult || '').toLowerCase();
      return st === 'pass' || st === 'passed' || st === 'approved' || st === 'accepted';
    }).length;
    const rate = Math.round((passed / qcInspections.length) * 100);
    return { rate, passed, total: qcInspections.length };
  }, [qcInspections]);

  // Production Health based on live delayed jobs and floor state
  const productionHealth = useMemo(() => {
    if (activeFloorCount === 0 && projectJobs.length === 0) return '—';
    if (delayedJobs.length > 0) return `${delayedJobs.length} Delayed`;
    return 'Optimal';
  }, [activeFloorCount, projectJobs.length, delayedJobs.length]);

  // SLA On-time Compliance
  const slaComplianceRate = useMemo(() => {
    if (projectJobs.length === 0) return null;
    const onTime = projectJobs.length - delayedJobs.length;
    return Math.round((onTime / projectJobs.length) * 100);
  }, [projectJobs.length, delayedJobs.length]);

  // Bay Capacity utilization
  const bayCapacityPercent = useMemo(() => {
    if (workCenters.length > 0 && activeFloorCount > 0) {
      return Math.min(100, Math.round((activeFloorCount / workCenters.length) * 100));
    }
    if (activeFloorCount > 0) return Math.min(100, activeFloorCount * 25);
    return null;
  }, [workCenters.length, activeFloorCount]);

  // Dynamic Jobs mapped directly from API
  const jobsData = useMemo(() => {
    return projectJobs.map((job) => {
      const rawStage = (
        (job.currentStage || (job as any).stage || job.status || 'PLANNING') as string
      )?.toUpperCase();

      let stageBadge = 'bg-amber-50 text-amber-700 border-amber-200/80';
      let stageDot = 'bg-amber-500';
      if (rawStage.includes('PROD') || rawStage.includes('FAB') || rawStage.includes('WELD')) {
        stageBadge = 'bg-sky-50 text-sky-700 border-sky-200/80';
        stageDot = 'bg-sky-500';
      } else if (
        rawStage.includes('QUAL') ||
        rawStage.includes('QC') ||
        rawStage.includes('INSPECT')
      ) {
        stageBadge = 'bg-purple-50 text-purple-700 border-purple-200/80';
        stageDot = 'bg-purple-500';
      } else if (
        rawStage.includes('STORE') ||
        rawStage.includes('PURCHASE') ||
        rawStage.includes('DISPATCH') ||
        rawStage.includes('COMPLET') ||
        rawStage.includes('READY') ||
        rawStage.includes('DELIV') ||
        rawStage.includes('DONE')
      ) {
        stageBadge = 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
        stageDot = 'bg-emerald-500';
      }

      const rawDate = job.deliveryDate || (job as any).targetDeliveryDate || (job as any).expectedDeliveryDate || '';
      return {
        id: job.jobNumber || job.projectNumber || job.id,
        customer: job.customerName || 'Direct Customer',
        poRef: job.customerPoNumber
          ? `PO: ${job.customerPoNumber}`
          : job.salesOrderNumber
          ? `SO: ${job.salesOrderNumber}`
          : 'Direct Order',
        equipment: job.productName || job.projectName || 'MTO Equipment',
        numericValue: Number(job.orderValue) || 0,
        value: Number(job.orderValue) > 0 ? `₹ ${(Number(job.orderValue) || 0).toLocaleString('en-IN')}` : '—',
        dispatch: rawDate ? formatDate(rawDate) : '—',
        progress: Number(job.progressPercent) || 0,
        stage: rawStage,
        stageBadge,
        stageDot,
        originalJob: job,
      };
    });
  }, [projectJobs]);

  const filteredJobs = useMemo(() => {
    const matched = jobsData.filter((job) => {
      const matchesStage =
        stageFilter === 'All' ||
        job.stage.includes(stageFilter.toUpperCase()) ||
        (stageFilter === 'FAB' && (job.stage.includes('FAB') || job.stage.includes('PROD') || job.stage.includes('WELD'))) ||
        (stageFilter === 'QUAL' && (job.stage.includes('QUAL') || job.stage.includes('QC') || job.stage.includes('INSPECT')));
      const matchesSearch =
        !searchQuery?.trim() ||
        job.id?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        job.customer?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        job.equipment?.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesStage && matchesSearch;
    });
    // Show active and valued jobs first so legacy ₹0 completed imports don't hide current work
    return [...matched].sort((a, b) => {
      const aActive = a.stage.includes('COMPLET') || a.stage.includes('DELIV') ? 0 : 1;
      const bActive = b.stage.includes('COMPLET') || b.stage.includes('DELIV') ? 0 : 1;
      if (aActive !== bActive) return bActive - aActive;
      if ((a.numericValue > 0) !== (b.numericValue > 0)) return b.numericValue > 0 ? 1 : -1;
      return b.numericValue - a.numericValue;
    });
  }, [jobsData, stageFilter, searchQuery]);

  const JOBS_PAGE_SIZE = 50;
  const totalJobPages = Math.max(1, Math.ceil(filteredJobs.length / JOBS_PAGE_SIZE));
  const safeJobsPage = Math.min(jobsPage, totalJobPages);
  const pagedJobs = filteredJobs.slice((safeJobsPage - 1) * JOBS_PAGE_SIZE, safeJobsPage * JOBS_PAGE_SIZE);

  // Stage Filter Counts
  const stageCounts = useMemo(() => {
    return {
      all: jobsData.length,
      planning: jobsData.filter((j) => j.stage.includes('PLAN')).length,
      fab: jobsData.filter((j) => j.stage.includes('FAB') || j.stage.includes('PROD') || j.stage.includes('WELD')).length,
      qual: jobsData.filter((j) => j.stage.includes('QUAL') || j.stage.includes('QC') || j.stage.includes('INSPECT')).length,
      ready: jobsData.filter((j) => j.stage.includes('STORE') || j.stage.includes('DISPATCH') || j.stage.includes('READY')).length,
    };
  }, [jobsData]);

  // Monthly order inflow vs completed orders — computed from real Sales Orders (last 6 months)
  const monthlyPipelineData = useMemo(() => {
    const now = new Date();
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, month: d.toLocaleString('en-IN', { month: 'short', year: '2-digit' }), orders: 0, delivered: 0 };
    });
    const bucket = (dateStr?: string) => months.find((m) => (dateStr || '').slice(0, 7) === m.key);
    (salesOrders || []).forEach((so: any) => {
      if (so.status === 'cancelled' || so.status === 'draft') return;
      const linkedPo: any = (customerPOs || []).find((p: any) => p.id === so.customerPoId || p.poNumber === so.customerPoNumber);
      const value = Number(so.orderValue ?? so.order_value ?? so.grandTotal ?? so.grand_total ?? linkedPo?.poAmount ?? linkedPo?.poValue ?? 0) || 0;
      const inflow = bucket(so.orderDate || so.order_date || so.createdDate);
      if (inflow) inflow.orders += value;
      if (so.status === 'completed' || so.status === 'delivered') {
        const done = bucket(so.deliveryDate || so.delivery_date || so.orderDate || so.order_date);
        if (done) done.delivered += value;
      }
    });
    return months;
  }, [salesOrders, customerPOs]);

  // Stage Distribution Donut Data (real counts only)
  const stageDistributionData = useMemo(() => {
    const rows = [
      { name: 'Planning & BOM', value: inPlanningCount || 0, color: '#0D9488' },
      { name: 'Fabrication & Welding', value: inFabCount || 0, color: '#0E9AC0' },
      { name: 'QC & Testing', value: inQcCount || 0, color: '#D68A22' },
      { name: 'Ready for Dispatch', value: readyDispatchCount || 0, color: '#169B62' },
    ];
    const total = rows.reduce((sum, r) => sum + r.value, 0);
    return rows.map((r) => ({ ...r, pct: total > 0 ? Math.round((r.value / total) * 100) : 0 }));
  }, [inPlanningCount, inFabCount, inQcCount, readyDispatchCount]);
  const stageTotal = stageDistributionData.reduce((sum, r) => sum + r.value, 0);
  const flowTotals = monthlyPipelineData.reduce((t, m) => ({ orders: t.orders + m.orders, delivered: t.delivered + m.delivered }), { orders: 0, delivered: 0 });
  const hasFlowData = flowTotals.orders > 0 || flowTotals.delivered > 0;

  // --- Purchase / store signals (live data; skeleton until those modules have synced) ---
  const crmReady = loadedModules.includes('crm');
  const projReady = loadedModules.includes('projects');
  const prodReady = loadedModules.includes('production');
  const purchaseReady = loadedModules.includes('purchase');
  const storeReady = loadedModules.includes('store');

  const normStatus = (v: any) => String(v || '').toLowerCase().replace(/\s+/g, '_');
  const pendingPOs = useMemo(() => {
    const done = ['fully_received', 'closed', 'cancelled', 'received', 'completed', 'rejected'];
    return (purchaseOrders || []).filter((po: any) => !done.includes(normStatus(po.status)));
  }, [purchaseOrders]);
  const pendingApprovalPOs = useMemo(
    () => (purchaseOrders || []).filter((po: any) => normStatus(po.status) === 'pending_approval').length,
    [purchaseOrders]
  );
  // Same rule as Store → Reorder: usable stock at or below the item's reorder level (only items that have one set)
  const stockQtyById = useMemo(() => {
    const usable = new Map<string, number>();
    (stockBalances || []).forEach((b: any) => {
      usable.set(b.itemId, (usable.get(b.itemId) || 0) + (Number(b.usableQty) || 0));
    });
    return usable;
  }, [stockBalances]);
  const lowStockItems = useMemo(
    () =>
      (itemMasters || [])
        .filter((it: any) => String(it.status || 'Active') !== 'Inactive' && Number(it.reorderLevel) > 0 && (stockQtyById.get(it.id) ?? 0) <= Number(it.reorderLevel))
        // emptiest first so the alert list leads with the most urgent items
        .sort((a: any, b: any) => (stockQtyById.get(a.id) ?? 0) - (stockQtyById.get(b.id) ?? 0)),
    [itemMasters, stockQtyById]
  );
  const attentionJobs = useMemo(
    () =>
      jobsData
        .map((j) => ({ ...j, delayed: String((j.originalJob as any)?.status || '') === 'delayed' }))
        .filter((j) => j.delayed || (j.originalJob as any)?.priority === 'urgent' || (j.originalJob as any)?.priority === 'high')
        .sort((a, b) => Number(b.delayed) - Number(a.delayed))
        .slice(0, 6),
    [jobsData]
  );

  if (!mounted) {
    return null;
  }

  // Company admins see the factory graphs; everyone else sees their own department's graphs and HRMS
  if (!companyAdmin) {
    return <EmployeeHome />;
  }

  // Greeting based on hour
  const currentHour = new Date().getHours();
  const greeting = currentHour < 12 ? 'Good morning' : currentHour < 17 ? 'Good afternoon' : 'Good evening';

  // Handle opening 360 Job Traceability
  const handleOpenTraceability = (job: any) => {
    if (openJobModal) {
      const match =
        jobs.find((j) => j.jobNumber === job.id || (j as any).id === job.id) ||
        job.originalJob || {
          jobNumber: job.id,
          productName: job.equipment,
          customerName: job.customer,
          currentStatus: job.stage,
        };
      openJobModal(match);
    }
  };

  return (
    <div className="space-y-2.5 pb-4 max-w-[1600px] mx-auto">
      {/* ===== TOOLBAR: view switch + main action (no greeting banner) ===== */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <h1 className="sr-only">Dashboard</h1>

        <div className="flex items-center gap-2.5 flex-wrap">
          {isSuperAdminOrAdmin && !isCompanyAdmin(currentUser) && (
            <div className="inline-flex items-center bg-slate-200/60 p-1 rounded-lg" role="tablist" aria-label="Dashboard view">
              {([
                ['executive', 'Factory overview', Factory],
                ['employee', 'My workspace', User],
              ] as const).map(([mode, label, Icon]) => (
                <button
                  key={mode}
                  role="tab"
                  aria-selected={viewMode === mode}
                  onClick={() => setViewMode(mode)}
                  className={cn(
                    'px-3 py-1.5 rounded-md text-[13px] font-semibold transition-colors flex items-center gap-1.5 cursor-pointer',
                    viewMode === mode ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* shortcuts: the admin's own department first, then the daily work of the others */}
      {companyAdmin && (
        <QuickActions limit={8} modules={Array.from(new Set([...userModuleIds(currentUser).slice(0, 2), 'crm', 'projects', 'purchase', 'store', 'accounting', 'hr']))} />
      )}

      {viewMode === 'executive' ? (
        <div className="space-y-2.5">
          {/* ===== KPI STRIP ===== */}
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5">
            <KpiCard
              label="Open order value"
              icon={IndianRupee}
              tone="info"
              href="/crm/customer-po"
              loading={!crmReady}
              value={showAmounts && activeBacklog > 0 ? fmtInrCompact(activeBacklog) : '—'}
              hint={`${openCustomerPOs.length} customer POs open`}
            />
            <KpiCard
              label="Open quotations"
              icon={FileText}
              href="/crm/quotations"
              loading={!crmReady}
              value={openQuotations.length}
              hint={openQuotationValue > 0 ? `Worth ${fmtInrCompact(openQuotationValue)}` : 'No value recorded'}
            />
            <KpiCard
              label="Jobs on shop floor"
              icon={Factory}
              href="/production/work-orders"
              loading={!prodReady}
              value={activeFloorCount > 0 ? activeFloorCount : '—'}
              hint={`${inFabCount} in fabrication · ${inQcCount} in QC`}
            />
            <KpiCard
              label="Delayed jobs"
              icon={AlertTriangle}
              tone={delayedJobs.length > 0 ? 'danger' : 'good'}
              href="/projects/list"
              loading={!projReady}
              value={delayedJobs.length}
              hint={slaComplianceRate !== null ? `${slaComplianceRate}% on time` : 'No jobs yet'}
            />
          </div>

          {/* ===== CHARTS ===== */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-2.5">
            <Panel
              className="xl:col-span-3"
              title="Order inflow vs delivered"
              subtitle="Sales order value, last 6 months"
              action={
                <span className="text-xs text-slate-500 erp-num">
                  {fmtInrCompact(flowTotals.orders)} booked · {fmtInrCompact(flowTotals.delivered)} delivered
                </span>
              }
              bodyClassName="p-2.5"
            >
              {!crmReady ? (
                <div className="erp-skeleton h-[180px] w-full" />
              ) : !hasFlowData ? (
                <div className="py-5 flex items-center justify-center gap-3 text-xs text-slate-500">
                  <BarChart3 className="w-5 h-5 text-slate-400 shrink-0" />
                  <span>No sales orders in the last 6 months. Order value appears here once sales orders are created.</span>
                </div>
              ) : (
                <div className="h-[190px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={monthlyPipelineData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="gOrders" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#0F766E" stopOpacity={0.22} />
                          <stop offset="100%" stopColor="#0F766E" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} width={56} tickFormatter={(v) => fmtInrCompact(Number(v))} />
                      <Tooltip
                        formatter={(v: any, n: any) => [`₹ ${Number(v).toLocaleString('en-IN')}`, n === 'orders' ? 'Booked' : 'Delivered']}
                        contentStyle={{ borderRadius: 10, border: '1px solid #E2E8F0', fontSize: 12 }}
                      />
                      <Legend iconSize={8} wrapperStyle={{ fontSize: 11 }} formatter={(v) => (v === 'orders' ? 'Booked' : 'Delivered')} />
                      <Area type="monotone" dataKey="orders" name="orders" stroke="#0F766E" strokeWidth={2} fill="url(#gOrders)" />
                      <Area type="monotone" dataKey="delivered" name="delivered" stroke="#D97706" strokeWidth={2} fill="none" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Panel>

          </div>

          <ExecutiveCharts />

          {/* ===== ATTENTION ===== */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5">
            <Panel
              title="Needs attention"
              subtitle="Delayed and high-priority jobs"
              action={<Link href="/projects/list" className="text-[13px] font-semibold text-teal-700 hover:underline">All projects</Link>}
            >
              {!projReady ? (
                <div className="p-5 space-y-3">{[0, 1, 2].map((i) => <div key={i} className="erp-skeleton h-10 w-full" />)}</div>
              ) : attentionJobs.length === 0 ? (
                <EmptyState icon={CheckCircle2} title="Nothing needs attention" hint="No delayed or urgent jobs right now." />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {attentionJobs.map((j) => (
                    <li key={j.id} className="px-3.5 py-1.5 flex items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <button
                          onClick={() => handleOpenTraceability(j)}
                          title={`${j.id} · ${j.customer}`}
                          className="block w-full text-[13.5px] font-semibold text-slate-900 hover:text-teal-700 cursor-pointer truncate text-left"
                        >
                          {j.id} <span className="font-normal text-slate-500">· {j.customer}</span>
                        </button>
                        <div className="text-xs text-slate-500 flex items-center gap-1 min-w-0">
                          <span className="truncate" title={j.equipment}>{j.equipment}</span>
                          <span className="flex-shrink-0">· due {j.dispatch}</span>
                        </div>
                      </div>
                      <StatusPill label={j.delayed ? 'Delayed' : 'High priority'} tone={j.delayed ? 'danger' : 'warn'} />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel
              title="Stock alerts"
              subtitle={`${lowStockItems.length} items at or below reorder level · ${pendingPOs.length} open purchase orders`}
              action={<Link href="/store/reorder" className="text-[13px] font-semibold text-teal-700 hover:underline">View all</Link>}
            >
              {!storeReady ? (
                <div className="p-5 space-y-3">{[0, 1, 2].map((i) => <div key={i} className="erp-skeleton h-10 w-full" />)}</div>
              ) : lowStockItems.length === 0 ? (
                <EmptyState icon={CheckCircle2} title="Stock levels are healthy" hint="No item is at or below its reorder level." />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {lowStockItems.slice(0, 6).map((it: any) => {
                    const qty = stockQtyById.get(it.id) ?? 0;
                    return (
                      <li key={it.id} className="px-3.5 py-1.5 flex items-center gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="text-[13.5px] font-medium text-slate-900 truncate" title={it.itemName}>{it.itemName}</div>
                          <div className="text-xs text-slate-500 erp-num">{it.itemCode} · {qty}{/^[A-Za-z]/.test(String(it.uom || '')) ? ` ${it.uom}` : ''} left · reorder at {it.reorderLevel}</div>
                        </div>
                        <StatusPill label={qty <= 0 ? 'Out of stock' : 'Low stock'} tone={qty <= 0 ? 'danger' : 'warn'} />
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          </div>

          {/* ===== PRODUCTION JOBS TABLE ===== */}
          <Panel
            title="Production jobs"
            subtitle="Live pipeline across fabrication milestones"
            action={
              <div className="relative">
                <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={searchQuery}
                  onChange={(e) => { setSearchQuery(e.target.value); setJobsPage(1); }}
                  placeholder="Search job, customer, equipment"
                  className="h-9 w-56 sm:w-72 pl-8 pr-3 rounded-lg border border-slate-300 bg-white text-[13px] outline-none"
                />
              </div>
            }
          >
            <div className="px-3.5 py-2 border-b border-slate-100 flex flex-wrap gap-1.5">
              {[
                ['All', 'All', stageCounts.all],
                ['PLAN', 'Planning', stageCounts.planning],
                ['FAB', 'Fabrication', stageCounts.fab],
                ['QUAL', 'QC', stageCounts.qual],
                ['READY', 'Ready', stageCounts.ready],
              ].map(([key, label, n]) => (
                <button
                  key={key as string}
                  onClick={() => { setStageFilter(key as string); setJobsPage(1); }}
                  className={cn(
                    'px-3 py-1 rounded-full text-[12.5px] font-semibold border transition-colors cursor-pointer',
                    stageFilter === key ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                  )}
                >
                  {label} <span className="opacity-70 erp-num">{n}</span>
                </button>
              ))}
            </div>

            <div className="overflow-x-auto w-full">
              <table className="min-w-full w-full text-left text-[13px]">
                <thead>
                  <tr>
                    <th className="py-2.5 px-5">Job</th>
                    <th className="py-2.5 px-4">Customer</th>
                    <th className="py-2.5 px-4">Equipment</th>
                    <th className="py-2.5 px-4 text-right">Value</th>
                    <th className="py-2.5 px-4">Dispatch</th>
                    <th className="py-2.5 px-4 min-w-[160px]">Progress</th>
                    <th className="py-2.5 px-4">Stage</th>
                    <th className="py-2.5 px-5 text-right">Trace</th>
                  </tr>
                </thead>
                <tbody>
                  {!projReady ? (
                    [0, 1, 2, 3].map((i) => (
                      <tr key={i}><td colSpan={8} className="px-5 py-3"><div className="erp-skeleton h-8 w-full" /></td></tr>
                    ))
                  ) : filteredJobs.length === 0 ? (
                    <tr>
                      <td colSpan={8}>
                        <EmptyState icon={Box} title="No jobs match" hint={stageFilter !== 'All' || searchQuery ? 'Try clearing the stage filter or search.' : 'Jobs appear here once a project is planned.'} />
                      </td>
                    </tr>
                  ) : (
                    pagedJobs.map((job) => (
                      <tr key={job.id}>
                        <td className="py-3 px-5">
                          <button onClick={() => handleOpenTraceability(job)} className="font-semibold text-teal-700 hover:underline cursor-pointer text-left">
                            {job.id}
                          </button>
                        </td>
                        <td className="py-3 px-4 max-w-[220px]">
                          <div className="font-medium text-slate-900 truncate" title={job.customer}>{job.customer}</div>
                          <div className="text-xs text-slate-500 truncate" title={job.poRef}>{job.poRef}</div>
                        </td>
                        <td className="py-3 px-4 max-w-[240px] text-slate-700 truncate" title={job.equipment}>{job.equipment}</td>
                        <td className="py-3 px-4 text-right font-semibold text-slate-900 erp-num">{showAmounts ? job.value : '—'}</td>
                        <td className="py-3 px-4 text-slate-600 erp-num">{job.dispatch}</td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                              <div className="h-full rounded-full bg-teal-600" style={{ width: `${Math.min(100, job.progress)}%` }} />
                            </div>
                            <span className="text-xs font-semibold text-slate-700 erp-num w-9 text-right">{job.progress}%</span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className={cn('px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1.5 border', job.stageBadge)}>
                            <span className={cn('w-1.5 h-1.5 rounded-full', job.stageDot)} />
                            {job.stage}
                          </span>
                        </td>
                        <td className="py-3 px-5 text-right">
                          <button
                            onClick={() => handleOpenTraceability(job)}
                            className="px-2.5 py-1 rounded-md border border-slate-200 hover:border-teal-300 hover:bg-teal-50 text-teal-800 text-xs font-semibold transition inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" /> 360°
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
              <div className="flex items-center gap-3 flex-wrap">
                <span>
                  Showing <strong className="text-slate-700">{filteredJobs.length === 0 ? 0 : (safeJobsPage - 1) * JOBS_PAGE_SIZE + 1}–{Math.min(safeJobsPage * JOBS_PAGE_SIZE, filteredJobs.length)}</strong> of <strong className="text-slate-700">{filteredJobs.length}</strong> jobs
                </span>
                {totalJobPages > 1 && (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safeJobsPage <= 1}
                      onClick={() => setJobsPage((p) => Math.max(1, p - 1))}
                      className="px-2.5 py-1 rounded-md border border-slate-300 bg-white text-slate-700 font-semibold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed hover:bg-slate-100"
                    >
                      Prev
                    </button>
                    <span className="erp-num text-slate-600">Page {safeJobsPage} / {totalJobPages}</span>
                    <button
                      type="button"
                      disabled={safeJobsPage >= totalJobPages}
                      onClick={() => setJobsPage((p) => Math.min(totalJobPages, p + 1))}
                      className="px-2.5 py-1 rounded-md border border-slate-300 bg-white text-slate-700 font-semibold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed hover:bg-slate-100"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-4">
                {(() => {
                  const totalFilteredVal = filteredJobs.reduce((sum, j) => sum + j.numericValue, 0);
                  return (
                    <span className="erp-num" title={`Exact total across all ${filteredJobs.length} filtered jobs: ₹ ${totalFilteredVal.toLocaleString('en-IN')}`}>
                      Total ({filteredJobs.length} jobs): <strong className="text-slate-800">{showAmounts ? fmtInrCompact(totalFilteredVal) : '—'}</strong>
                    </span>
                  );
                })()}
                <Link href="/projects/planning" className="text-teal-700 hover:underline font-semibold inline-flex items-center gap-1">
                  Project planning <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </Panel>
        </div>
      ) : (
        /* ========================================================================= */
        /* 3. REDESIGNED PERSONAL WORKSPACE VIEW (Employee Self-Service)              */
        /* ========================================================================= */
        <div className="space-y-4 md:space-y-6">
          {/* Welcome Banner & Identity Card */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[color:var(--crm-brand-50)] via-[#EDF1FA] to-[#E3EAF8] border border-[#D4DAE8] p-6 sm:p-7 shadow-xs">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5 relative z-10">
              <div className="space-y-2 max-w-2xl">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-extrabold text-[color:var(--crm-brand-600)] tracking-widest uppercase font-mono">
                    {currentUser?.departmentName || currentUser?.department || 'Department Staff'}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-crm-brand-100 text-crm-brand-800 text-[10px] font-bold border border-crm-brand-200">
                    {currentUser?.roleType === 'department_manager'
                      ? 'MANAGER ACCESS'
                      : currentUser?.roleType === 'super_admin'
                      ? 'SUPER ADMIN'
                      : 'EMPLOYEE'}
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[color:var(--crm-text-primary)] tracking-tight leading-snug">
                  {greeting}, {currentUser?.firstName || currentUser?.name || 'Team Member'}!
                </h1>
                <p className="text-xs text-[#4D5A78] leading-relaxed">
                  Designation: <span className="font-semibold text-[color:var(--crm-text-primary)]">{currentUser?.designation || currentUser?.roleName || 'Staff Member'}</span> • Location: <span className="font-semibold text-[color:var(--crm-text-primary)]">{currentUser?.workLocation || 'Main Plant & Works'}</span> • ID: <span className="font-mono font-bold text-crm-brand-700">{currentUser?.id || 'EMP-101'}</span>
                </p>
              </div>

              {/* Live Digital Clock Widget */}
              <div className="bg-white/90 backdrop-blur-md border border-[color:var(--crm-border-default)] rounded-2xl px-5 py-3.5 shadow-xs text-right min-w-[210px]">
                <div className="text-[11px] font-bold text-[color:var(--crm-text-tertiary)] uppercase tracking-wider">
                  {todayFormatted}
                </div>
                <div className="text-2xl sm:text-3xl font-black text-[color:var(--crm-text-primary)] font-mono tracking-tight mt-0.5">
                  <LiveClock />
                </div>
                <div className="text-[10px] font-semibold text-emerald-700 flex items-center justify-end gap-1.5 mt-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                  IST (UTC +5:30) • LIVE SYNC
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Attendance & Leave Center */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Widget 1: Today's attendance (recorded by the biometric machine, read-only) */}
            <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-5 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-[color:var(--crm-surface-subtle)]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-crm-brand-50 text-crm-brand-700 border border-crm-brand-200/60 flex items-center justify-center font-bold">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-[color:var(--crm-text-primary)]">Today&apos;s Attendance</h3>
                      <p className="text-[10px] text-[color:var(--crm-text-tertiary)]">Shift: 09:00 AM - 06:00 PM · from biometric machine</p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      'px-2.5 py-1 rounded-full text-[10px] font-bold border',
                      todayAttendance?.checkOut
                        ? 'bg-slate-100 text-slate-700 border-slate-200'
                        : todayAttendance?.checkIn
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                        : 'bg-amber-100 text-amber-800 border-amber-200'
                    )}
                  >
                    {todayAttendance?.checkOut
                      ? 'Shift Completed'
                      : todayAttendance?.checkIn
                      ? 'Checked In'
                      : 'No punch yet'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 my-4">
                  <div className="bg-[color:var(--crm-bg-app)] p-3 rounded-xl border border-[color:var(--crm-border-default)]">
                    <span className="text-[10px] text-[color:var(--crm-text-tertiary)] block font-medium">In Time</span>
                    <span className="text-sm font-bold font-mono text-[color:var(--crm-text-primary)]">
                      {todayAttendance?.checkIn || '--:--'}
                    </span>
                  </div>
                  <div className="bg-[color:var(--crm-bg-app)] p-3 rounded-xl border border-[color:var(--crm-border-default)]">
                    <span className="text-[10px] text-[color:var(--crm-text-tertiary)] block font-medium">Out Time</span>
                    <span className="text-sm font-bold font-mono text-[color:var(--crm-text-primary)]">
                      {todayAttendance?.checkOut || '--:--'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <div className="text-right">
                  <Link
                    href="/hr/attendance"
                    className="text-[11px] text-crm-brand-700 hover:underline font-bold inline-flex items-center gap-1"
                  >
                    View Attendance History <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            </div>

            {/* Widget 2: Monthly Attendance & Hours */}
            <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-5 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-[color:var(--crm-surface-subtle)]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-crm-brand-50 text-crm-brand-700 border border-crm-brand-100 flex items-center justify-center font-bold">
                      <Calendar className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-[color:var(--crm-text-primary)]">Monthly Attendance</h3>
                      <p className="text-[10px] text-[color:var(--crm-text-tertiary)]">{dashboardData?.monthlySummary?.month || 'Current Month'}</p>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-bold text-[color:var(--crm-text-primary)] bg-[color:var(--crm-bg-app)] px-2 py-0.5 rounded border border-[color:var(--crm-border-default)]">
                    {dashboardData?.monthlySummary?.attendanceRate !== undefined && dashboardData?.monthlySummary?.attendanceRate !== null ? `${dashboardData.monthlySummary.attendanceRate}%` : '—'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5 my-4">
                  <div className="bg-[color:var(--crm-bg-app)] p-2.5 rounded-xl border border-[color:var(--crm-border-default)] text-center">
                    <span className="text-[10px] text-[color:var(--crm-text-tertiary)] block">Present</span>
                    <span className="text-sm font-black text-emerald-700 font-mono">
                      {dashboardData?.monthlySummary?.presentDays !== undefined ? `${dashboardData.monthlySummary.presentDays}d` : '0 Days'}
                    </span>
                  </div>
                  <div className="bg-[color:var(--crm-bg-app)] p-2.5 rounded-xl border border-[color:var(--crm-border-default)] text-center">
                    <span className="text-[10px] text-[color:var(--crm-text-tertiary)] block">Late</span>
                    <span className="text-sm font-black text-amber-700 font-mono">
                      {dashboardData?.monthlySummary?.lateDays !== undefined ? `${dashboardData.monthlySummary.lateDays}d` : '0 Days'}
                    </span>
                  </div>
                  <div className="bg-[color:var(--crm-bg-app)] p-2.5 rounded-xl border border-[color:var(--crm-border-default)] text-center">
                    <span className="text-[10px] text-[color:var(--crm-text-tertiary)] block">Total Hours</span>
                    <span className="text-sm font-black text-crm-brand-700 font-mono">
                      {dashboardData?.monthlySummary?.totalHours !== undefined ? `${dashboardData.monthlySummary.totalHours}h` : '0.0h'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-[color:var(--crm-surface-subtle)] flex items-center justify-between text-xs">
                <span className="text-[color:var(--crm-text-tertiary)]">Absent: {dashboardData?.monthlySummary?.absentDays ?? 0}d</span>
                <Link href="/hr/regularization" className="text-crm-brand-700 font-bold hover:underline">
                  Regularize Punch
                </Link>
              </div>
            </div>

            {/* Widget 3: Leave Balances & Fast Apply */}
            <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-5 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-[color:var(--crm-surface-subtle)]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-crm-brand-50 text-crm-brand-700 border border-crm-brand-100 flex items-center justify-center font-bold">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-[color:var(--crm-text-primary)]">Leave Balances</h3>
                      <p className="text-[10px] text-[color:var(--crm-text-tertiary)]">Annual Entitlement FY 26-27</p>
                    </div>
                  </div>
                  <Link
                    href="/hr/leaves"
                    className="px-2.5 py-1 bg-crm-brand-700 hover:bg-crm-brand-800 text-white text-[11px] font-bold rounded-lg transition"
                  >
                    Apply Leave
                  </Link>
                </div>

                <div className="grid grid-cols-3 gap-2.5 my-4">
                  {(dashboardData?.leaveBalances && dashboardData.leaveBalances.length > 0
                    ? dashboardData.leaveBalances.slice(0, 3)
                    : []
                  ).map((b: any, idx: number) => (
                    <div key={b.id || idx} className="bg-[color:var(--crm-bg-app)] p-2.5 rounded-xl border border-[color:var(--crm-border-default)] text-center">
                      <span className="text-[10px] text-[color:var(--crm-text-tertiary)] block truncate">{b.leaveCode || b.leave_code}</span>
                      <span className="text-sm font-black text-[color:var(--crm-text-primary)] font-mono">
                        {b.availableBalance !== undefined ? b.availableBalance : b.available_balance} Left
                      </span>
                    </div>
                  ))}
                  {!(dashboardData?.leaveBalances && dashboardData.leaveBalances.length > 0) && (
                    <div className="col-span-3 text-center text-[11px] text-[color:var(--crm-text-tertiary)] py-3">No leave balance set up yet</div>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-[color:var(--crm-surface-subtle)] flex items-center justify-between text-xs">
                <span className="text-[color:var(--crm-text-tertiary)]">
                  Pending Approval: {dashboardData?.pendingLeaves ? dashboardData.pendingLeaves.length : 0}
                </span>
                <Link href="/hr/leaves" className="text-crm-brand-700 font-bold hover:underline">
                  My Applications
                </Link>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 items-start">
          {/* Assigned Department Tasks & Workflow Items */}
          <div className="xl:col-span-2 bg-white border border-[color:var(--crm-border-default)] rounded-3xl p-5 sm:p-6 shadow-xs">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[color:var(--crm-surface-subtle)]">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-[color:var(--crm-text-primary)] flex items-center gap-2">
                  <CheckSquare className="w-4 h-4 text-crm-brand-700" />
                  My Assigned Tasks & Action Items
                </h2>
                <p className="text-xs text-[color:var(--crm-text-tertiary)]">
                  Department responsibilities assigned to you from live ERP projects
                </p>
              </div>
              <Link
                href="/projects/planning"
                className="text-xs font-bold text-crm-brand-700 hover:underline flex items-center gap-1"
              >
                Project Planning <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {myAssignedTasks.length === 0 ? (
              <div className="py-10 text-center text-xs text-[color:var(--crm-text-tertiary)] bg-[color:var(--crm-bg-app)] rounded-2xl border border-[color:var(--crm-border-default)]">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                <div className="font-bold text-[color:var(--crm-text-primary)]">All caught up! No pending tasks assigned.</div>
                <p className="text-[11px] mt-0.5">
                  Tasks assigned to your profile by your manager will show up here automatically.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {myAssignedTasks.map((t: any) => (
                  <div
                    key={t.id}
                    className="p-4 rounded-2xl border border-[color:var(--crm-border-default)] bg-[#F4F6FA]/60 hover:bg-white transition-all flex flex-col justify-between gap-3 shadow-2xs"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-[10px] font-mono font-bold text-[color:var(--crm-brand-600)] uppercase">
                          {t.projectNumber || 'JOB-TASK'}
                        </span>
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded text-[9px] font-bold uppercase',
                            t.priority === 'urgent'
                              ? 'bg-rose-100 text-rose-800'
                              : t.priority === 'high'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-700'
                          )}
                        >
                          {t.priority || 'NORMAL'}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-[color:var(--crm-text-primary)] line-clamp-1">
                        {t.taskName || t.title}
                      </h4>
                      <p className="text-[10px] text-[color:var(--crm-text-secondary)] mt-0.5 line-clamp-2">
                        {t.description || 'Execution in progress per department milestone requirements.'}
                      </p>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-[color:var(--crm-border-default)]">
                      <div className="flex items-center justify-between text-[10px] text-[color:var(--crm-text-secondary)]">
                        <span>Due: <strong className="text-[color:var(--crm-text-primary)]">{t.dueDate || 'TBD'}</strong></span>
                        <span className="font-mono font-bold text-[color:var(--crm-text-primary)]">{t.progressPercent || 0}%</span>
                      </div>
                      <div className="w-full bg-[#D0D6E5] h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-crm-brand-700 h-1.5 rounded-full transition-all"
                          style={{ width: `${t.progressPercent || 0}%` }}
                        />
                      </div>

                      {/* Quick progress update pills */}
                      <div className="flex items-center justify-between gap-1 pt-1">
                        <div className="flex gap-1">
                          {[25, 50, 75].map((pct) => (
                            <button
                              key={pct}
                              disabled={updatingTaskId === t.id}
                              onClick={() => handleUpdateTaskProgress(t.id, pct)}
                              className="px-2 py-0.5 text-[9px] font-bold rounded bg-white hover:bg-slate-100 border border-[#CDD2DF] text-[color:var(--crm-text-secondary)] cursor-pointer"
                            >
                              {pct}%
                            </button>
                          ))}
                        </div>
                        <button
                          disabled={updatingTaskId === t.id}
                          onClick={() => handleUpdateTaskProgress(t.id, 100)}
                          className="px-2.5 py-0.5 text-[9px] font-bold rounded bg-emerald-600 hover:bg-emerald-700 text-white transition flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-2.5 h-2.5" /> Done
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Department Quick Launch Center */}
          <div className="xl:col-span-1 bg-white border border-[color:var(--crm-border-default)] rounded-3xl p-5 sm:p-6 shadow-xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[color:var(--crm-text-secondary)] mb-3 flex items-center gap-2">
              <Zap className="w-4 h-4 text-crm-brand-700" />
              Authorized Module Shortcuts & Quick Actions
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-2 gap-3">
              {(dashboardData?.moduleShortcuts && dashboardData.moduleShortcuts.length > 0
                ? dashboardData.moduleShortcuts
                : [
                    { module: 'production', label: 'Production Planning', href: '/production/planning', icon: 'Factory' },
                    { module: 'projects', label: 'Project Planning', href: '/projects/planning', icon: 'Workflow' },
                    { module: 'store', label: 'Stock Matrix', href: '/store/stock', icon: 'Box' },
                    { module: 'designer', label: 'Designer BOM', href: '/designer/bom', icon: 'Palette' },
                    { module: 'purchase', label: 'Indent / PR', href: '/purchase/requisition', icon: 'ShoppingCart' },
                    { module: 'my', label: 'My Attendance', href: '/my/attendance', icon: 'Clock' },
                  ]
              ).filter((sc: any) => {
                // show only what this person can really open
                if (isSuperAdmin || sc.module === 'my') return true;
                const granted: string[] = (currentUser?.effectivePermissions?.allowedModules || currentUser?.assignedModules || []).map((m: string) => String(m).toLowerCase().trim());
                const need = String(sc.module || '').toLowerCase();
                return granted.some((m) => m === 'all' || m === need || m.includes(need) || need.includes(m));
              }).map((sc: any, idx: number) => (
                <Link
                  key={sc.module || idx}
                  href={sc.href}
                  className="p-3.5 rounded-2xl bg-[color:var(--crm-bg-app)] hover:bg-[color:var(--crm-surface-subtle)] border border-[color:var(--crm-border-default)] text-center transition group shadow-2xs"
                >
                  <div className="w-10 h-10 mx-auto rounded-xl bg-crm-brand-50 text-crm-brand-700 flex items-center justify-center font-bold mb-2 group-hover:scale-105 transition-transform">
                    {sc.icon === 'Play' ? <Play className="w-4 h-4" /> :
                     sc.icon === 'ShoppingCart' ? <ShoppingCart className="w-4 h-4" /> :
                     sc.icon === 'Box' ? <Box className="w-4 h-4" /> :
                     sc.icon === 'Palette' ? <Palette className="w-4 h-4" /> :
                     sc.icon === 'Users' ? <Users className="w-4 h-4" /> :
                     sc.icon === 'CheckSquare' ? <CheckSquare className="w-4 h-4" /> :
                     sc.icon === 'Landmark' ? <Landmark className="w-4 h-4" /> :
                     <Factory className="w-4 h-4" />}
                  </div>
                  <div className="text-xs font-bold text-[color:var(--crm-text-primary)] truncate">{sc.label}</div>
                  <div className="text-[10px] text-[color:var(--crm-text-tertiary)] capitalize">{sc.module}</div>
                </Link>
              ))}
            </div>
          </div>
          </div>
        </div>
      )}
    </div>
  );
}
