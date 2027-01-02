'use client';

import { toast } from './ToastContext';
import { findCompanyFollowUp, mergeFollowUp, nextFollowUpNo } from '../lib/followUps';
import React, { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { getModule, getPageGrants, matchPageByLabel, normalizeModuleId } from '../lib/pageRegistry';
import { evaluatePlanCompletion } from '../lib/planAccess';
import { usePathname } from 'next/navigation';
import {
  Job360Full,
  ApprovalItem,
  ERPAlertItem,
  JobProfitabilityEntry,
  Customer360Summary,
  Supplier360Summary,
  Item360Summary,
  Employee360Summary,
} from '../types/integration';
import {
  MOCK_JOB_360_FULL_LIST,
  INITIAL_CENTRAL_APPROVALS,
  INITIAL_CENTRAL_ALERTS,
  MOCK_JOB_PROFITABILITY_LIST,
  MOCK_CUSTOMER_360_LIST,
  MOCK_SUPPLIER_360_LIST,
  MOCK_ITEM_360_LIST,
  MOCK_EMPLOYEE_360_LIST,
} from '../data/mockIntegrationData';
import { api, invalidateApiCache, getApiFailureCount, request } from '../lib/apiClient';
import { computeQuotationTotals, itemAmount } from '../lib/quotationMath';
import {
  CompanySetting,
  NumberingSetting,
  Employee,
  Department,
  Role,
  Lead,
  Customer,
  Contact,
  Enquiry,
  Opportunity,
  FollowUp,
  SiteVisit,
  Exhibition,
  Quotation,
  CustomerPO,
  SalesOrder,
  ProjectJobMaster,
  Activity,
  QuotationRevision,
  QuotationItem,
  ProjectTask,
  MasterTask,
  PlannedTaskItem,
  ProjectPlanningRecord,
  ProjectPlanningStage,
  DepartmentAssignment,
  ProjectMilestone,
  ProjectIssue,
  ProjectDelay,
  CustomerChangeRequest,
  ProjectDocument,
  ProjectCostItem,
  ProjectComment,
  ProjectApproval,
  ProjectActivityLog,
} from '../types/crm';
import {
  DesignJob,
  DesignJobStatus,
  CustomerRequirement,
  DesignTask,
  Drawing2D,
  Design3DModel,
  AssemblyDrawing,
  PartDrawing,
  BOMHeader,
  BOMRevision,
  DesignRevisionLog,
  DesignReviewChecklist,
  TechnicalDocumentItem,
} from '../types/designer';
import {
  Supplier,
  SupplierContact,
  MaterialRequirement,
  PurchaseRequisition,
  RequestForQuotation,
  SupplierQuotation,
  QuotationComparison,
  PurchaseOrder,
  PORevision,
  PurchaseFollowUp,
  PurchaseReturn,
} from '../types/purchase';
import {
  ItemMaster,
  ItemCategory,
  UOMMaster,
  Warehouse,
  WarehouseLocation,
  OpeningStock,
  GoodsReceiptNote,
  GRNStatus,
  QCInspection,
  StockBalance,
  StockReservation,
  MaterialIssue,
  MaterialReturn,
  StockTransfer,
  StockAdjustment,
  ScrapEntry,
  PhysicalStockCount,
  StockLedgerEntry,
} from '../types/store';
import {
  UserProfile,
  DepartmentType,
  PermissionAction,
  JobTraceabilityRecord,
  AuditLogEntry,
  NotificationItem,
} from '../types/erp';
import {
  InternalAsset,
  CustomerMachine,
  ServiceRequest,
  BreakdownRecord,
  PreventiveMaintenancePlan,
  ServicePlanningItem,
  ServiceVisit,
  ServiceWorkOrder,
  ServicePartIssue,
  ServicePartReturn,
  ServiceReport,
  WarrantyRecord,
  AMCContract,
  ServiceContract,
  DowntimeRecord,
  MaintenanceCostRecord,
  ServiceChecklistTemplate,
  TechnicianProfile,
  ServiceRequestStatus,
  ServiceVisitStatus,
  WorkOrderStatus,
} from '../types/maintenance';
import {
  mockInternalAssets,
  mockCustomerMachines,
  mockServiceRequests,
  mockBreakdowns,
  mockPreventiveMaintenancePlans,
  mockServicePlanningItems,
  mockServiceVisits,
  mockServiceWorkOrders,
  mockServicePartIssues,
  mockServicePartReturns,
  mockServiceReports,
  mockWarranties,
  mockAMCContracts,
  mockServiceContracts,
  mockDowntimeRecords,
  mockMaintenanceCosts,
  mockChecklistTemplates,
  mockTechnicians,
} from '../data/mockMaintenanceData';
import {
  Designation,
  EmployeeDocumentItem,
  EmployeeOnboardingItem,
  EmployeeTransferItem,
  EmployeePromotionItem,
  EmployeeExitItem,
  FullAndFinalSettlementItem,
  ShiftMaster,
  ShiftRosterItem,
  HolidayItem,
  AttendanceRecord,
  LeaveType,
  LeaveBalance,
  LeaveRequest,
  WFHRequest,
  MissedPunchRequest,
  AttendanceRegularization,
  OvertimeRecord,
  EarlyCheckoutRequest,
  SalaryComponent,
  SalaryStructure,
  PayrollRecord,
  EmployeeAdvanceLoan,
  ReimbursementExpense,
  KPIMaster,
  EmployeeAppraisal,
  TrainingProgram,
  JobPosition,
  CandidateProfile,
  InterviewRecord,
  OfferLetter,
  LeaveApprovalStatus,
  PayrollStatusType,
} from '../types/hr';
import {


  mockDesignations,
  mockEmployeeDocuments,
  mockEmployeeOnboardings,
  mockEmployeeTransfers,
  mockEmployeePromotions,
  mockEmployeeExits,
  mockFullAndFinalSettlements,
  mockShifts,
  mockShiftRosters,
  mockHolidays,
  mockAttendanceRecords,
  mockLeaveTypes,
  mockLeaveBalances,
  mockLeaveRequests,
  mockWFHRequests,
  mockMissedPunchRequests,
  mockRegularizationRequests,
  mockOvertimeRecords,
  mockEarlyCheckoutRequests,
  mockSalaryComponents,
  mockSalaryStructures,
  mockPayrollRecords,
  mockEmployeeAdvances,
  mockReimbursements,
  mockKPIMasters,
  mockEmployeeAppraisals,
  mockTrainingPrograms,
  mockJobPositions,
  mockCandidateProfiles,
  mockInterviewRecords,
  mockOfferLetters,
} from '../data/mockHRData';

import {
  TestCaseItem,
  BugTicket,
  BackupRecord,
  DataImportLog,
  SecurityAuditCheck,
  GoLiveChecklistItem,
} from '../types/testing';

import {
  MOCK_TEST_CASES,
  MOCK_BUG_TICKETS,
  MOCK_BACKUP_RECORDS,
  MOCK_IMPORT_LOGS,
  MOCK_SECURITY_CHECKS,
  MOCK_GOLIVE_CHECKLIST,
} from '../data/mockTestingData';

import {
  INITIAL_COMPANY,
  INITIAL_NUMBERING,
  INITIAL_DEPARTMENTS,
  INITIAL_ROLES,
  INITIAL_EMPLOYEES,
  INITIAL_CUSTOMERS,
  INITIAL_LEADS,
  INITIAL_FOLLOWUPS,
  INITIAL_VISITS,
  INITIAL_EXHIBITIONS,
  INITIAL_ENQUIRIES,
  INITIAL_OPPORTUNITIES,
  INITIAL_QUOTATIONS,
  INITIAL_CUSTOMER_POS,
  INITIAL_SALES_ORDERS,
  INITIAL_PROJECT_JOBS,
  INITIAL_DESIGN_JOBS,
  INITIAL_SUPPLIERS,
} from '../data/dbStore';
import {
  MOCK_AUDIT_LOGS,
  MOCK_NOTIFICATIONS,
  MOCK_JOBS,
  MOCK_PROJECT_TASKS,
  MOCK_PLANNING_STAGES,
  MOCK_DEPARTMENT_ASSIGNMENTS,
  MOCK_MILESTONES,
  MOCK_PROJECT_ISSUES,
  MOCK_PROJECT_DELAYS,
  MOCK_CHANGE_REQUESTS,
  MOCK_PROJECT_DOCUMENTS,
  MOCK_PROJECT_COSTS,
  MOCK_PROJECT_COMMENTS,
  MOCK_PROJECT_APPROVALS,
  MOCK_PROJECT_ACTIVITIES,
  MOCK_CUSTOMER_REQUIREMENTS,
  MOCK_DESIGN_TASKS,
  MOCK_2D_DRAWINGS,
  MOCK_3D_MODELS,
  MOCK_ASSEMBLY_DRAWINGS,
  MOCK_PART_DRAWINGS,
  MOCK_BOM_HEADERS,
  MOCK_BOM_REVISIONS,
  MOCK_DESIGN_REVISIONS,
  MOCK_DESIGN_REVIEWS,
  MOCK_TECHNICAL_DOCUMENTS,
  MOCK_SUPPLIER_CONTACTS,
  MOCK_MATERIAL_REQUIREMENTS,
  MOCK_PURCHASE_REQUISITIONS,
  MOCK_RFQS,
  MOCK_SUPPLIER_QUOTATIONS,
  MOCK_QUOTATION_COMPARISONS,
  MOCK_PURCHASE_ORDERS,
  MOCK_PO_REVISIONS,
  MOCK_PURCHASE_FOLLOWUPS,
  MOCK_PURCHASE_RETURNS,
} from '../data/mockData';
import {
  INITIAL_ITEM_CATEGORIES,
  INITIAL_UOMS,
  INITIAL_WAREHOUSES,
  INITIAL_WAREHOUSE_LOCATIONS,
  INITIAL_ITEM_MASTERS,
  INITIAL_OPENING_STOCKS,
  INITIAL_GOODS_RECEIPTS,
  INITIAL_QC_INSPECTIONS,
  INITIAL_STOCK_BALANCES,
  INITIAL_STOCK_RESERVATIONS,
  INITIAL_MATERIAL_ISSUES,
  INITIAL_MATERIAL_RETURNS,
  INITIAL_STOCK_TRANSFERS,
  INITIAL_STOCK_ADJUSTMENTS,
  INITIAL_SCRAP_ENTRIES,
  INITIAL_PHYSICAL_COUNTS,
  INITIAL_STOCK_LEDGERS,
} from '../data/mockStoreData';
import {
  ManufacturingJob,
  ProductionPlan,
  WorkOrder,
  ProductionOrder,
  RoutingOperation,
  WorkCenter,
  ProductionScheduleItem,
  MRPItemRequirement,
  ProductionEntry,
  WIPRecord,
  ProductionHold,
  ReworkOrder,
  ProductionScrap,
  ProductionCompletion,
  FinishedGoodsItem,
  DispatchOrder,
  ProductionCostSummary,
} from '../types/production';
import {
  INITIAL_MANUFACTURING_JOBS,
  INITIAL_PRODUCTION_PLANS,
  INITIAL_WORK_CENTERS,
  INITIAL_ROUTING_OPERATIONS,
  INITIAL_WORK_ORDERS,
  INITIAL_PRODUCTION_ORDERS,
  INITIAL_PRODUCTION_SCHEDULES,
  INITIAL_MRP_REQUIREMENTS,
  INITIAL_PRODUCTION_ENTRIES,
  INITIAL_WIP_RECORDS,
  INITIAL_PRODUCTION_HOLDS,
  INITIAL_REWORK_ORDERS,
  INITIAL_PRODUCTION_SCRAPS,
  INITIAL_FINISHED_GOODS,
  INITIAL_PRODUCTION_COSTS,
} from '../data/mockProductionData';
import {
  FinancialYear,
  ChartOfAccount,
  AccountGroup,
  TaxMaster,
  TDSMaster,
  CostCenter,
  SalesInvoice,
  PurchaseInvoice,
  CreditNote,
  DebitNote,
  CustomerReceipt,
  SupplierPayment,
  JournalEntry,
  ContraEntry,
  ExpenseEntry,
  BankAccount,
  BankTransaction,
  BankReconciliation,
  FixedAsset,
  DepreciationEntry,
  JobCostingSummary,
  ReceivableAging,
  PayableAging,
} from '../types/accounting';
import {

  INITIAL_FINANCIAL_YEARS,
  INITIAL_CHART_OF_ACCOUNTS,
  INITIAL_ACCOUNT_GROUPS,
  INITIAL_TAX_MASTERS,
  INITIAL_TDS_MASTERS,
  INITIAL_COST_CENTERS,
  INITIAL_SALES_INVOICES,
  INITIAL_PURCHASE_INVOICES,
  INITIAL_CREDIT_NOTES,
  INITIAL_DEBIT_NOTES,
  INITIAL_CUSTOMER_RECEIPTS,
  INITIAL_SUPPLIER_PAYMENTS,
  INITIAL_JOURNAL_ENTRIES,
  INITIAL_CONTRA_ENTRIES,
  INITIAL_EXPENSE_ENTRIES,
  INITIAL_BANK_ACCOUNTS,
  INITIAL_FIXED_ASSETS,
  INITIAL_JOB_COSTINGS,
  INITIAL_RECEIVABLE_AGING,
  INITIAL_PAYABLE_AGING,
} from '../data/mockAccountingData';
import {
  create16PlanningStagesForProject,
  createDefaultMilestonesForProject,
  createDefaultDepartmentAssignments,
  convertPlanningStagesToTasks,
  deduplicatePlanningStages,
} from '../lib/projectPlanningHelper';
import { sortByLatestDesc } from '../lib/sortHelper';
import { triggerNotificationAlert } from '../lib/notificationAudio';
import { isDesignTask } from '../lib/designTasks';
import { fillYear, isProjectNumber, updateStoredProjectNumbers } from '../lib/docNumber';

// A record the server refused only lives in this browser and vanishes on refresh: tell the user why, plainly.
/** A store scrap entry from the API (camelCase or snake_case) in the shape the Scrap & Rejection page uses. */
function normalizeScrapEntry(x: any): ScrapEntry {
  return {
    id: String(x.id),
    scrapNumber: x.scrapNumber || x.scrap_number || String(x.id),
    entryDate: x.entryDate || x.date || '',
    itemId: x.itemId || x.item_id || '',
    itemCode: x.itemCode || x.item_code || '',
    itemName: x.itemName || x.item_name || '',
    quantity: Number(x.quantity || 0),
    uom: x.uom || '',
    source: x.source || 'Other',
    jobId: x.jobId || x.job_id || '',
    reason: x.reason || '',
    warehouseId: x.warehouseId || x.warehouse_id || '',
    warehouseName: x.warehouseName || x.warehouse_name || '',
    scrapLocation: x.scrapLocation || x.scrap_location || '',
    estimatedValue: Number(x.estimatedValue ?? x.estimated_value ?? 0),
    disposalStatus: x.disposalStatus || x.status || 'Moved to Scrap',
    remarks: x.remarks || '',
    createdBy: x.createdBy || x.created_by || '',
    createdAt: x.createdAt || x.created_at || '',
  } as ScrapEntry;
}

function saveFailed(what: string, err: any) {
  console.warn(`Failed to save ${what}:`, err);
  const d = err?.data;
  const detail = d && typeof d === 'object'
    ? Object.entries(d).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : typeof v === 'object' ? JSON.stringify(v) : v}`).join(' · ')
    : (err?.message || '');
  toast.error(`${what} was NOT saved on the server — it will disappear on refresh. ${detail}`.trim());
}

// One stock row from the server, in the shape the screens use (on-hand quantity = availableQty).
function normalizeStockRow(s: any): StockBalance {
  const available = Number(s.availableQty ?? s.quantity ?? s.available_quantity ?? s.availableQuantity ?? s.currentQuantity ?? 0);
  const reserved = Number(s.reservedQty ?? s.reserved_quantity ?? s.reservedQuantity ?? 0);
  const usable = Number(s.usableQty ?? s.usable_quantity ?? (available - reserved));
  const rate = Number(s.averageRate ?? s.average_unit_cost ?? s.unit_rate ?? s.unitRate ?? s.rate ?? s.standardCost ?? 0);
  const valuation = Number(s.stockValue ?? s.total_value ?? s.totalValue ?? (usable * rate));
  return {
    ...s,
    id: String(s.id || s.item_id || s.itemCode || `stk-${Math.random().toString(36).slice(2, 6)}`),
    itemId: s.itemId || s.item_id || '',
    itemCode: s.itemCode || s.item_code || '',
    itemName: s.itemName || s.item_name || '',
    category: s.category || s.category_name || '',
    warehouseId: s.warehouseId || s.warehouse_id || '',
    warehouseName: s.warehouseName || s.warehouse_name || 'Main Raw Material & Plate Yard',
    locationCode: s.locationCode || s.location_code || s.bin_location || 'W1-ZA-R1-S1-B01',
    batchLot: s.batchLot || s.batch_lot || s.heat_number || s.lot_number || '-',
    availableQty: isNaN(available) ? 0 : available,
    reservedQty: isNaN(reserved) ? 0 : reserved,
    allocatedQty: Number(s.allocatedQty ?? s.allocated_quantity ?? 0),
    inTransitQty: Number(s.inTransitQty ?? s.in_transit_quantity ?? 0),
    damagedQty: Number(s.damagedQty ?? s.damaged_quantity ?? 0),
    rejectedQty: Number(s.rejectedQty ?? s.rejected_quantity ?? 0),
    usableQty: isNaN(usable) ? 0 : usable,
    averageRate: isNaN(rate) ? 0 : rate,
    stockValue: isNaN(valuation) ? 0 : valuation,
    lastUpdatedDate: s.lastUpdatedDate || s.last_updated_date || s.updated_at || s.updatedAt || new Date().toISOString().split('T')[0],
  } as StockBalance;
}

export interface QuotationFullUpdate {
  revisionNumber: string;
  customerName: string;
  contactPerson: string;
  contactEmail: string;
  contactMobile: string;
  date: string;
  validUntil: string;
  items: QuotationItem[];
  technicalSpecs: string;
  scopeOfSupply: string;
  exclusions: string;
  paymentTerms: string;
  deliveryTime: string;
  warranty: string;
  termsAndConditions: string;
}

interface ERPContextType {
  // Auth & Session
  currentUser: Employee;
  setCurrentUser: (emp: Employee) => void;
  availableEmployees: Employee[];
  /** Everyone who can be given work: for dropdowns only, not for HR records. */
  assignableStaff: Employee[];
  isAuthenticated: boolean;
  isInitialLoading: boolean;
  /** True while the module data needed by the CURRENT page is still being fetched for the first time. */
  isRouteDataLoading: boolean;
  /** Modules (crm, store, purchase …) whose data has finished its first load in this session. Lets pages show skeletons instead of blocking. */
  loadedModules: string[];
  /** One-time download of every module's data after sign-in / page refresh. */
  dataPreload: { ready: boolean; done: string[]; total: number; failed: boolean };
  retryDataPreload: () => void;
  skipDataPreload: () => void;
  isAuthReady: boolean;
  login: (username: string, pass: string) => boolean;
  loginWithBackend: (username: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  updateCurrentUserProfile: (data: Partial<Employee>) => Promise<void>;
  changePassword: (newPass: string) => void;

  // Navigation & Layout
  activeDepartment: DepartmentType | 'all';
  setActiveDepartment: (dept: DepartmentType | 'all') => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  sidebarMobileOpen: boolean;
  setSidebarMobileOpen: (open: boolean) => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (open: boolean) => void;

  // Permissions & RBAC
  can: (module: string, page: string, action: 'view' | 'create' | 'edit' | 'delete' | 'approve' | 'reject' | 'export' | 'print') => boolean;
  hasDepartmentAccess: (deptCode: string) => boolean;
  updateEmployeePermissions: (
    employeeId: string,
    permissionData: {
      roleType?: string;
      dataScope?: string;
      assignedModules?: string[];
      customPermissions?: Record<string, any>;
      explicitRestrictions?: string[] | any;
      permissionsReviewRequired?: boolean;
      canAssignTasks?: boolean;
      canApproveLeaves?: boolean;
      canManageAttendance?: boolean;
      canExportData?: boolean;
    }
  ) => Promise<{ success: boolean; message?: string; error?: string }>;

  // Master Settings
  company: CompanySetting;
  updateCompany: (data: Partial<CompanySetting>) => void;
  numbering: NumberingSetting[];
  updateNumbering: (id: string, data: Partial<NumberingSetting>) => void;
  addNumbering: (item: Omit<NumberingSetting, 'id'>) => void;
  resetNumbering: () => void;
  getNextDocNumber: (docType: NumberingSetting['docType']) => string;

  // Master Entities
  departments: Department[];
  addDepartment: (dept: Omit<Department, 'id' | 'employeeCount'> & { employeeCount?: number }) => void;
  updateDepartment: (id: string, dept: Partial<Department>) => void;
  deleteDepartment: (id: string) => Promise<{ success: boolean; message?: string; error?: string }>;

  roles: Role[];
  addRole: (role: Omit<Role, 'id'>) => void;
  updateRole: (id: string, role: Partial<Role>) => void;
  deleteRole: (id: string) => Promise<{ success: boolean; message?: string; error?: string }>;

  employees: Employee[];
  /** Resolves false (after telling the user why) when the server refused the record. */
  addEmployee: (emp: Omit<Employee, 'id'> & { id?: string }, alreadySaved?: boolean) => Promise<boolean>;
  updateEmployee: (id: string, emp: Partial<Employee>) => Promise<boolean>;
  deleteEmployee: (id: string) => Promise<{ success: boolean; message?: string; error?: string }>;
  deactivateEmployee: (id: string) => Promise<{ success: boolean; message?: string; error?: string }>;
  activateEmployee: (id: string) => Promise<{ success: boolean; message?: string; error?: string }>;
  refreshEmployees: (force?: boolean) => Promise<Employee[]>;
  refreshCurrentUser: () => Promise<void>;
  resetEmployeePassword: (id: string, password: string) => Promise<{ success: boolean; message?: string }>;

  // CRM Entities
  leads: Lead[];
  addLead: (leadData: Omit<Lead, 'id' | 'leadNo' | 'createdDate'>) => Promise<Lead>;
  updateLead: (id: string, leadData: Partial<Lead>) => Promise<void> | void;
  deleteLead: (id: string) => Promise<void> | void;
  convertLeadToCustomer: (leadId: string) => Promise<{ customer: Customer; enquiry?: Enquiry; opportunity?: Opportunity }>;

  customers: Customer[];
  addCustomer: (custData: Omit<Customer, 'id' | 'customerCode' | 'createdDate'>) => Customer;
  updateCustomer: (id: string, custData: Partial<Customer>) => void;
  deleteCustomer: (id: string) => void;

  contacts: Contact[];
  addContact: (contact: Omit<Contact, 'id'>) => void;

  enquiries: Enquiry[];
  addEnquiry: (enqData: Omit<Enquiry, 'id' | 'enquiryNo' | 'enquiryDate'>) => Enquiry;
  updateEnquiry: (id: string, enqData: Partial<Enquiry>) => void;
  deleteEnquiry: (id: string) => void;
  convertLeadToEnquiry: (leadId: string) => Promise<Enquiry>;


  opportunities: Opportunity[];
  addOpportunity: (oppData: Omit<Opportunity, 'id' | 'opportunityNo'>) => Opportunity;
  updateOpportunity: (id: string, oppData: Partial<Opportunity>) => void;

  followUps: FollowUp[];
  addFollowUp: (flwData: Omit<FollowUp, 'id' | 'followUpNo'>) => FollowUp;
  updateFollowUp: (id: string, updates: Partial<FollowUp>) => void;
  completeFollowUp: (id: string, notes: string, nextDate?: string) => void;

  siteVisits: SiteVisit[];
  addSiteVisit: (visitData: Omit<SiteVisit, 'id' | 'visitNo'>) => SiteVisit;
  updateSiteVisit: (id: string, visitData: Partial<SiteVisit>) => void;
  deleteSiteVisit: (id: string) => void;

  exhibitions: Exhibition[];
  addExhibition: (expoData: Omit<Exhibition, 'id'>) => Exhibition;
  updateExhibition: (id: string, expoData: Partial<Exhibition>) => void;
  deleteExhibition: (id: string) => void;

  quotations: Quotation[];
  addQuotation: (quoData: Omit<Quotation, 'id' | 'quotationNumber'>) => Quotation;
  addQuotationRevision: (quotationId: string, revision: QuotationRevision) => void;
  updateQuotationStatus: (quotationId: string, revisionNumber: string, status: QuotationRevision['status'], reason?: string) => void;
  /** Edit quantity / rate / discount / GST of a draft revision. Rejects (and restores the screen) when the server refuses. */
  updateQuotationRevision: (quotationId: string, revisionNumber: string, items: QuotationItem[]) => Promise<void>;
  updateQuotationFull: (quotationId: string, payload: QuotationFullUpdate) => Promise<void>;

  customerPOs: CustomerPO[];
  addCustomerPO: (poData: Omit<CustomerPO, 'id'>) => CustomerPO;
  updateCustomerPO: (id: string, updates: Partial<CustomerPO>) => Promise<CustomerPO | void>;
  deleteCustomerPO: (id: string) => Promise<boolean | void>;
  convertCustomerPOToSalesOrder: (poId: string) => SalesOrder;

  salesOrders: SalesOrder[];
  addSalesOrder: (soData: Omit<SalesOrder, 'id' | 'salesOrderNumber'>) => SalesOrder;
  updateSalesOrder: (id: string, soData: Partial<SalesOrder>) => Promise<SalesOrder | null>;
  deleteSalesOrder: (id: string) => Promise<boolean>;
  refreshSalesOrders: () => Promise<void>;
  createProjectFromSalesOrder: (salesOrderId: string) => ProjectJobMaster;
  createProjectFromSalesOrderAsync: (salesOrderId: string) => Promise<ProjectJobMaster>;
  createProjectFromCustomerPO: (customerPoId: string, projectManager?: string) => ProjectJobMaster;
  createProjectFromLead: (leadId: string, projectManager?: string) => ProjectJobMaster;

  projectJobs: ProjectJobMaster[];
  isProjectsLoading: boolean;
  updateProject: (id: string, prj: Partial<ProjectJobMaster>) => void;
  deleteProject: (id: string) => void;

  // Module 2: Project Management & Job Management Entities
  projectTasks: ProjectTask[];
  addProjectTask: (task: Omit<ProjectTask, 'id' | 'taskNumber'>) => ProjectTask;
  updateProjectTask: (id: string, task: Partial<ProjectTask>) => void;
  deleteProjectTask: (id: string) => void;

  // Task Master (Company Master Tasks)
  masterTasks: MasterTask[];
  addMasterTask: (task: Omit<MasterTask, 'id' | 'createdAt' | 'updatedAt'>) => MasterTask;
  addMasterTasksBatch: (tasks: Array<Omit<MasterTask, 'id' | 'createdAt' | 'updatedAt'>>) => Promise<MasterTask[]>;
  updateMasterTask: (id: string, updates: Partial<MasterTask>) => void;
  deleteMasterTask: (id: string) => void;

  // Project Planning Records (Restructured Project Planning)
  projectPlanningRecords: ProjectPlanningRecord[];
  saveProjectPlanningRecord: (record: Omit<ProjectPlanningRecord, 'id' | 'planningNumber' | 'createdAt' | 'updatedAt'> & { id?: string; planningNumber?: string }) => ProjectPlanningRecord;
  deleteProjectPlanningRecord: (id: string) => void;
  updateProjectPlanningTaskStatus: (
    planningRecordId: string,
    taskId: string,
    newStatus: 'pending' | 'in_progress' | 'completed',
    progressPercent?: number
  ) => void;
  dispatchProjectPlanningToDepartments: (planningId: string) => { success: boolean; dispatchedDepartments: string[]; taskCount: number };
  updateProjectPlanningTaskSupervisorProgress: (
    planningRecordId: string,
    taskId: string,
    updates: {
      status?: 'pending' | 'in_progress' | 'completed' | 'on_hold';
      progressPercent?: number;
      workDoneDetails?: string;
      stageReached?: string;
      supervisorName?: string;
      workstationOrBay?: string;
      notes?: string;
    }
  ) => void;

  projectPlanningStages: ProjectPlanningStage[];
  updatePlanningStage: (id: string, stage: Partial<ProjectPlanningStage>) => void;
  generateDefaultPlanningStages: (projectId: string) => ProjectPlanningStage[];
  addPlanningStage: (stage: Omit<ProjectPlanningStage, 'id'>) => ProjectPlanningStage;
  deletePlanningStage: (id: string) => void;
  reorderPlanningStages: (projectId: string, newOrderedStages: ProjectPlanningStage[]) => void;
  markPlanningStageCompleted: (id: string, completedBy?: string, completionNotes?: string) => void;
  savePlanningStagesToDatabase: (projectId: string) => Promise<boolean>;
  clearAndResetPlanningStages: (projectId: string) => Promise<ProjectPlanningStage[]>;
  syncProjects: (force?: boolean) => Promise<void>;

  departmentAssignments: DepartmentAssignment[];
  assignDepartment: (assignment: Omit<DepartmentAssignment, 'id'>) => DepartmentAssignment;

  projectMilestones: ProjectMilestone[];
  addProjectMilestone: (milestone: Omit<ProjectMilestone, 'id'>) => ProjectMilestone;
  updateProjectMilestone: (id: string, milestone: Partial<ProjectMilestone>) => void;

  projectIssues: ProjectIssue[];
  addProjectIssue: (issue: Omit<ProjectIssue, 'id' | 'issueNo' | 'reportedDate'>) => ProjectIssue;
  resolveProjectIssue: (id: string, resolution: string) => void;

  projectDelays: ProjectDelay[];
  addProjectDelay: (delay: Omit<ProjectDelay, 'id' | 'delayNo'>) => ProjectDelay;

  changeRequests: CustomerChangeRequest[];
  addCustomerChangeRequest: (cr: Omit<CustomerChangeRequest, 'id' | 'changeRequestNo' | 'requestDate' | 'approvalStatus'>) => CustomerChangeRequest;
  approveChangeRequest: (id: string, status: 'approved' | 'rejected') => void;

  projectDocuments: ProjectDocument[];
  addProjectDocument: (doc: Omit<ProjectDocument, 'id' | 'uploadDate'>) => ProjectDocument;

  projectCosts: ProjectCostItem[];
  updateProjectCost: (id: string, cost: Partial<ProjectCostItem>) => void;

  projectComments: ProjectComment[];
  addProjectComment: (comment: Omit<ProjectComment, 'id' | 'date' | 'time' | 'resolved'>) => ProjectComment;

  projectApprovals: ProjectApproval[];
  approveProjectAction: (id: string, status: 'approved' | 'rejected', comments?: string) => void;

  projectActivities: ProjectActivityLog[];
  logProjectActivity: (projectId: string, jobNumber: string, action: string, details: string) => void;

  // Module 3: Designer & Engineering Management Entities
  designJobs: DesignJob[];
  addDesignJob: (job: Omit<DesignJob, 'id' | 'createdDate'>) => void;
  createDesignJobFromPlan: (job: DesignJob) => Promise<DesignJob>;
  updateDesignJob: (id: string, updates: Partial<DesignJob>) => void;
  completeDesignJob: (id: string, completedBy?: string, completionNotes?: string, knownJob?: DesignJob) => void;
  customerRequirements: CustomerRequirement[];
  addCustomerRequirement: (req: Omit<CustomerRequirement, 'id'>) => void;
  approveCustomerRequirement: (id: string, approvedBy: string) => void;
  designTasks: DesignTask[];
  addDesignTask: (task: Omit<DesignTask, 'id'>) => void;
  updateDesignTask: (id: string, updates: Partial<DesignTask>) => void;
  drawings2D: Drawing2D[];
  addDrawing2D: (drawing: Omit<Drawing2D, 'id' | 'uploadedDate'>) => void;
  designs3D: Design3DModel[];
  addDesign3D: (model: Omit<Design3DModel, 'id' | 'uploadedDate'>) => void;
  assemblyDrawings: AssemblyDrawing[];
  addAssemblyDrawing: (drawing: Omit<AssemblyDrawing, 'id' | 'uploadedDate'>) => void;
  partDrawings: PartDrawing[];
  addPartDrawing: (drawing: Omit<PartDrawing, 'id' | 'uploadedDate'>) => void;
  boms: BOMHeader[];
  addBOM: (bom: Omit<BOMHeader, 'id' | 'createdDate' | 'updatedDate'>) => void;
  updateBOM: (id: string, updates: Partial<BOMHeader>) => void;
  bomRevisions: BOMRevision[];
  addBOMRevision: (rev: Omit<BOMRevision, 'id' | 'changedDate'>) => void;
  designRevisions: DesignRevisionLog[];
  addDesignRevision: (rev: Omit<DesignRevisionLog, 'id' | 'createdDate'>) => void;
  designReviews: DesignReviewChecklist[];
  addDesignReview: (rev: Omit<DesignReviewChecklist, 'id' | 'reviewDate'>) => void;
  technicalDocuments: TechnicalDocumentItem[];
  addTechnicalDocument: (doc: Omit<TechnicalDocumentItem, 'id' | 'uploadDate'>) => void;
  releaseDesignToManufacturing: (designJobId: string, releasedBy: string) => void;
  revokeDesignRelease: (designJobId: string, revokedBy: string) => void;
  approveDesignJob: (designJobId: string, approvedBy: string, approvalNotes?: string) => void;
  disapproveDesignJob: (designJobId: string, disapprovedBy: string, rejectionReason: string) => void;

  // Module 4: Purchase Management Entities
  suppliers: Supplier[];
  addSupplier: (supplier: Omit<Supplier, 'id'>) => Promise<Supplier>;
  updateSupplier: (id: string, updates: Partial<Supplier>) => void;
  deleteSupplier: (id: string) => void;
  supplierContacts: SupplierContact[];
  addSupplierContact: (contact: Omit<SupplierContact, 'id'>) => void;
  materialRequirements: MaterialRequirement[];
  addMaterialRequirement: (mrp: Omit<MaterialRequirement, 'id'>) => void;
  purchaseRequisitions: PurchaseRequisition[];
  addPurchaseRequisition: (pr: Omit<PurchaseRequisition, 'id' | 'prDate'>) => void;
  approvePurchaseRequisition: (id: string, approvedBy: string) => void;
  rejectPurchaseRequisition: (id: string, remarks?: string) => void;
  updatePurchaseRequisitionStatus: (id: string, status: PurchaseRequisition['status'], remarks?: string, approvedBy?: string) => void;
  rfqs: RequestForQuotation[];
  addRFQ: (rfq: Omit<RequestForQuotation, 'id' | 'rfqDate'>) => void;
  updateRFQ: (id: string, data: Partial<RequestForQuotation>) => void;
  deleteRFQ: (id: string) => void;
  supplierQuotations: SupplierQuotation[];
  addSupplierQuotation: (sq: Omit<SupplierQuotation, 'id'>) => void;
  updateSupplierQuotation: (id: string, data: Partial<SupplierQuotation>) => void;
  deleteSupplierQuotation: (id: string) => void;
  approveSupplierQuotation: (id: string, approvedBy: string) => void;
  quotationComparisons: QuotationComparison[];
  addQuotationComparison: (comp: Omit<QuotationComparison, 'id' | 'comparisonDate'>) => void;
  updateQuotationComparison: (id: string, data: Partial<QuotationComparison>) => void;
  deleteQuotationComparison: (id: string) => void;
  approveQuotationComparison: (id: string, approvedBy: string) => void;
  purchaseOrders: PurchaseOrder[];
  addPurchaseOrder: (po: Omit<PurchaseOrder, 'id' | 'poDate'> | PurchaseOrder) => void;
  updatePurchaseOrder: (id: string, data: Partial<PurchaseOrder>) => void;
  deletePurchaseOrder: (id: string) => void;
  approvePurchaseOrder: (id: string, approvedBy: string) => void;
  poRevisions: PORevision[];
  addPORevision: (rev: Omit<PORevision, 'id' | 'revisedDate'>) => void;
  purchaseFollowUps: PurchaseFollowUp[];
  addPurchaseFollowUp: (fol: Omit<PurchaseFollowUp, 'id'>) => void;
  purchaseReturns: PurchaseReturn[];
  addPurchaseReturn: (ret: Omit<PurchaseReturn, 'id' | 'returnDate'>) => void;

  // Module 5: Store & Warehouse Management Entities
  itemMasters: ItemMaster[];
  /** Every item, hidden ones too (Item Master page only). */
  allItemMasters: ItemMaster[];
  /** Resolves to the item as the server saved it (with its code), or null when it was not saved. */
  addItemMaster: (item: Omit<ItemMaster, 'id' | 'createdAt'>) => Promise<any | null>;
  /** Resolves to true when the server saved the changes. */
  updateItemMaster: (id: string, updates: Partial<ItemMaster>) => Promise<boolean>;
  deleteItemMaster: (id: string) => void;
  itemCategories: ItemCategory[];
  addItemCategory: (cat: Omit<ItemCategory, 'id'>) => void;
  uoms: UOMMaster[];
  addUOM: (uom: Omit<UOMMaster, 'id'>) => void;
  warehouses: Warehouse[];
  addWarehouse: (wh: Omit<Warehouse, 'id'>) => void;
  updateWarehouse: (id: string, updates: Partial<Warehouse>) => void;
  warehouseLocations: WarehouseLocation[];
  addWarehouseLocation: (loc: Omit<WarehouseLocation, 'id'>) => void;
  openingStocks: OpeningStock[];
  addOpeningStock: (stock: Omit<OpeningStock, 'id'>) => void;
  goodsReceipts: GoodsReceiptNote[];
  addGRN: (grn: Omit<GoodsReceiptNote, 'id' | 'grnNumber' | 'createdAt'>) => Promise<any>;
  inwardGRNToStock: (grnIdOrNumber: string) => void;
  inspectGRN: (grn: GoodsReceiptNote, lines: { itemCode: string; itemName: string; acceptedQuantity: number; rejectedQuantity: number }[]) => Promise<void>;
  qcInspections: QCInspection[];
  addQCInspection: (qc: Omit<QCInspection, 'id' | 'inspectionNumber'>) => void;
  approveQCInspection: (
    id: string,
    inspectorName: string,
    qcResult: 'Pass' | 'Fail' | 'Conditional Approval',
    acceptedQty: number,
    rejectedQty: number,
    remarks?: string,
    actualSpecification?: string,
    parameters?: string,
    extraDetails?: Partial<QCInspection>
  ) => void;
  stockBalances: StockBalance[];
  updateStockBalance: (id: string, updates: Partial<StockBalance>) => void;
  stockReservations: StockReservation[];
  addStockReservation: (res: Omit<StockReservation, 'id' | 'reservationNumber' | 'createdAt'>) => void;
  releaseStockReservation: (id: string) => void;
  materialIssues: MaterialIssue[];
  addMaterialIssue: (issue: Omit<MaterialIssue, 'id' | 'issueNumber' | 'createdAt'>) => Promise<MaterialIssue> | void;
  materialReturns: MaterialReturn[];
  addMaterialReturn: (ret: Omit<MaterialReturn, 'id' | 'returnNumber' | 'createdAt'>) => Promise<MaterialReturn>;
  stockTransfers: StockTransfer[];
  addStockTransfer: (transfer: Omit<StockTransfer, 'id' | 'transferNumber' | 'createdAt'>) => void;
  stockAdjustments: StockAdjustment[];
  addStockAdjustment: (adj: Omit<StockAdjustment, 'id' | 'adjustmentNumber' | 'createdAt'>) => void;
  scrapEntries: ScrapEntry[];
  addScrapEntry: (scrap: Omit<ScrapEntry, 'id' | 'scrapNumber' | 'createdAt'>) => Promise<ScrapEntry>;
  physicalStockCounts: PhysicalStockCount[];
  addPhysicalStockCount: (count: Omit<PhysicalStockCount, 'id' | 'countNumber'>) => void;
  stockLedgers: StockLedgerEntry[];
  logStockLedgerEntry: (entry: Omit<StockLedgerEntry, 'id'>) => void;

  // Module 6: Production / Manufacturing / MRP Entities
  manufacturingJobs: ManufacturingJob[];
  addManufacturingJob: (job: Omit<ManufacturingJob, 'id' | 'createdAt'>) => void;
  updateManufacturingJob: (id: string, updates: Partial<ManufacturingJob>) => void;
  productionPlans: ProductionPlan[];
  addProductionPlan: (plan: Omit<ProductionPlan, 'id' | 'createdAt'>) => void;
  workOrders: WorkOrder[];
  addWorkOrder: (wo: Omit<WorkOrder, 'id' | 'workOrderNumber' | 'createdAt'>) => void;
  releaseWorkOrder: (id: string) => void;
  productionOrders: ProductionOrder[];
  addProductionOrder: (po: Omit<ProductionOrder, 'id' | 'productionOrderNumber' | 'createdAt'>) => void;
  routingOperations: RoutingOperation[];
  addRoutingOperation: (op: Omit<RoutingOperation, 'id'>) => void;
  workCenters: WorkCenter[];
  addWorkCenter: (wc: Omit<WorkCenter, 'id'>) => void;
  updateWorkCenter: (id: string, updates: Partial<WorkCenter>) => void;
  productionSchedules: ProductionScheduleItem[];
  addProductionSchedule: (sch: Omit<ProductionScheduleItem, 'id'>) => void;
  mrpRequirements: MRPItemRequirement[];
  productionEntries: ProductionEntry[];
  recordProductionEntry: (entry: Omit<ProductionEntry, 'id' | 'productionEntryNumber' | 'goodQuantity'>) => void;
  updateProductionEntry: (id: string, updates: Partial<ProductionEntry>) => void;
  deleteProductionEntry: (id: string) => void;
  wipRecords: WIPRecord[];
  productionHolds: ProductionHold[];
  addProductionHold: (hold: Omit<ProductionHold, 'id' | 'holdNumber'>) => void;
  resumeProductionHold: (id: string, resumeDate: string) => void;
  reworkOrders: ReworkOrder[];
  addReworkOrder: (rework: Omit<ReworkOrder, 'id' | 'reworkNumber'>) => void;
  productionScraps: ProductionScrap[];
  addProductionScrap: (scrap: Omit<ProductionScrap, 'id' | 'scrapNumber'>) => void;
  productionCompletions: ProductionCompletion[];
  completeWorkOrder: (comp: Omit<ProductionCompletion, 'id' | 'completionNumber'>) => void;
  finishedGoods: FinishedGoodsItem[];
  addFinishedGoods: (fg: Omit<FinishedGoodsItem, 'id' | 'finishedGoodsNumber' | 'createdAt'>) => void;
  updateFinishedGoods: (id: string, updates: Partial<FinishedGoodsItem>) => void;
  deleteFinishedGoods: (id: string) => void;
  dispatchOrders: DispatchOrder[];
  addDispatchOrder: (data: Omit<DispatchOrder, 'id' | 'dispatchNumber' | 'createdAt'>) => void;
  updateDispatchOrder: (id: string, updates: Partial<DispatchOrder>) => void;
  deleteDispatchOrder: (id: string) => void;
  markDispatchInTransit: (id: string) => void;
  markDispatchDelivered: (id: string) => void;
  productionCosts: ProductionCostSummary[];

  // Module 7: Accounting & Finance Entities
  financialYears: FinancialYear[];
  closeFinancialYear: (id: string, closedBy: string) => void;
  chartOfAccounts: ChartOfAccount[];
  addChartOfAccount: (account: Omit<ChartOfAccount, 'id' | 'currentBalance'>) => void;
  accountGroups: AccountGroup[];
  addAccountGroup: (group: Omit<AccountGroup, 'id'>) => void;
  taxMasters: TaxMaster[];
  addTaxMaster: (tax: Omit<TaxMaster, 'id'>) => void;
  tdsMasters: TDSMaster[];
  addTDSMaster: (tds: Omit<TDSMaster, 'id'>) => void;
  costCenters: CostCenter[];
  addCostCenter: (cc: Omit<CostCenter, 'id'>) => void;
  salesInvoices: SalesInvoice[];
  addSalesInvoice: (inv: Omit<SalesInvoice, 'id' | 'invoiceNumber' | 'createdAt'>) => void;
  approveSalesInvoice: (id: string) => void;
  updateSalesInvoicePayment: (id: string, paymentData: { paymentStatus: 'Paid' | 'Partially Paid' | 'Unpaid'; paidAmount?: number; paymentMode?: string; referenceNumber?: string; paymentDate?: string }, localOnly?: boolean) => void;
  purchaseInvoices: PurchaseInvoice[];
  addPurchaseInvoice: (inv: Omit<PurchaseInvoice, 'id' | 'invoiceNumber' | 'createdAt'> | PurchaseInvoice) => void;
  postPurchaseInvoice: (id: string) => void;
  deletePurchaseInvoice?: (id: string) => void;
  updatePurchaseInvoicePayment?: (id: string, paymentData: { paymentStatus?: 'Paid' | 'Partially Paid' | 'Unpaid'; paidAmount?: number; paymentMode?: string; referenceNumber?: string; paymentDate?: string; bankName?: string }) => void;
  creditNotes: CreditNote[];
  addCreditNote: (cn: Omit<CreditNote, 'id' | 'creditNoteNumber'>) => void;
  updateCreditNote: (id: string, cn: Partial<CreditNote>) => void;
  deleteCreditNote: (id: string) => void;
  debitNotes: DebitNote[];
  addDebitNote: (dn: Omit<DebitNote, 'id' | 'debitNoteNumber'>) => void;
  updateDebitNote: (id: string, dn: Partial<DebitNote>) => void;
  deleteDebitNote: (id: string) => void;
  customerReceipts: CustomerReceipt[];
  addCustomerReceipt: (rec: Omit<CustomerReceipt, 'id' | 'receiptNumber'>) => void;
  deleteCustomerReceipt?: (id: string) => void;
  supplierPayments: SupplierPayment[];
  addSupplierPayment: (pay: Omit<SupplierPayment, 'id' | 'paymentNumber'>) => void;
  deleteSupplierPayment?: (id: string) => void;
  journalEntries: JournalEntry[];
  addJournalEntry: (jv: Omit<JournalEntry, 'id' | 'journalNumber'>) => void;
  deleteJournalEntry: (id: string) => void;
  contraEntries: ContraEntry[];
  addContraEntry: (contra: Omit<ContraEntry, 'id' | 'contraNumber'>) => void;
  deleteContraEntry: (id: string) => void;
  expenseEntries: ExpenseEntry[];
  addExpenseEntry: (exp: Omit<ExpenseEntry, 'id' | 'expenseNumber'>) => void;
  updateExpenseEntry: (id: string, exp: Partial<ExpenseEntry>) => void;
  deleteExpenseEntry: (id: string) => void;
  approveExpenseEntry: (id: string, approvedBy: string) => void;
  bankAccounts: BankAccount[];
  addBankAccount: (bank: Omit<BankAccount, 'id' | 'currentBalance'>) => void;
  updateBankAccount: (id: string, bank: Partial<BankAccount>) => void;
  deleteBankAccount: (id: string) => void;
  bankTransactions: BankTransaction[];
  bankReconciliations: BankReconciliation[];
  reconcileBankTransaction: (transactionId: string, matchedErpDocNumber: string) => void;
  fixedAssets: FixedAsset[];
  addFixedAsset: (asset: Omit<FixedAsset, 'id'>) => void;
  updateFixedAsset: (id: string, asset: Partial<FixedAsset>) => void;
  deleteFixedAsset: (id: string) => void;
  depreciationEntries: DepreciationEntry[];
  runDepreciation: (assetId: string, period: string, amount: number) => boolean;
  jobCostings: JobCostingSummary[];
  receivableAging: ReceivableAging[];
  payableAging: PayableAging[];

  // 360° Traceability Modal & Jobs
  jobs: JobTraceabilityRecord[];
  selectedJobForModal: JobTraceabilityRecord | null;
  openJobModal: (jobNumber: string) => void;
  closeJobModal: () => void;
  updateJobStatus: (jobNumber: string, stepId: string, status: 'completed' | 'in_progress' | 'pending') => void;

  // Module 8 Maintenance & Services state
  internalAssets: InternalAsset[];
  addInternalAsset: (asset: Omit<InternalAsset, 'id'>) => void;
  updateInternalAsset: (id: string, asset: Partial<InternalAsset>) => void;
  customerMachines: CustomerMachine[];
  addCustomerMachine: (cm: Omit<CustomerMachine, 'id'>) => void;
  updateCustomerMachine: (id: string, cm: Partial<CustomerMachine>) => void;
  serviceRequests: ServiceRequest[];
  addServiceRequest: (sr: Omit<ServiceRequest, 'id' | 'requestNumber' | 'requestDate' | 'createdAt'>) => ServiceRequest;
  updateServiceRequestStatus: (id: string, status: ServiceRequestStatus, assignedTechId?: string, assignedTechName?: string) => void;
  updateServiceRequest?: (id: string, updates: Partial<ServiceRequest>) => void;
  deleteServiceRequest?: (id: string) => void;
  breakdowns: BreakdownRecord[];
  addBreakdown: (bd: Omit<BreakdownRecord, 'id' | 'breakdownNumber'>) => void;
  updateBreakdownStatus: (id: string, status: BreakdownRecord['status'], remarks?: string) => void;
  preventivePlans: PreventiveMaintenancePlan[];
  addPreventivePlan: (plan: Omit<PreventiveMaintenancePlan, 'id' | 'planNumber'>) => void;
  servicePlanningItems: ServicePlanningItem[];
  serviceVisits: ServiceVisit[];
  addServiceVisit: (visit: Omit<ServiceVisit, 'id' | 'visitNumber'>) => void;
  updateServiceVisitStatus: (id: string, status: ServiceVisitStatus) => void;
  serviceWorkOrders: ServiceWorkOrder[];
  addServiceWorkOrder: (swo: Omit<ServiceWorkOrder, 'id' | 'workOrderNumber'>) => void;
  updateWorkOrderStatus: (id: string, status: WorkOrderStatus) => void;
  servicePartIssues: ServicePartIssue[];
  addServicePartIssue: (issue: Omit<ServicePartIssue, 'id' | 'issueNumber' | 'createdAt'>) => void;
  servicePartReturns: ServicePartReturn[];
  addServicePartReturn: (ret: Omit<ServicePartReturn, 'id' | 'returnNumber'>) => void;
  serviceReports: ServiceReport[];
  addServiceReport: (rep: Omit<ServiceReport, 'id' | 'reportNumber'>) => void;
  warranties: WarrantyRecord[];
  amcContracts: AMCContract[];
  addAMCContract: (amc: Omit<AMCContract, 'id' | 'amcNumber'>) => void;
  serviceContracts: ServiceContract[];
  downtimeRecords: DowntimeRecord[];
  addDowntimeRecord: (dt: Omit<DowntimeRecord, 'id' | 'downtimeNumber'>) => void;
  maintenanceCosts: MaintenanceCostRecord[];
  addMaintenanceCost: (mc: Omit<MaintenanceCostRecord, 'id'>) => void;
  checklistTemplates: ServiceChecklistTemplate[];
  technicians: TechnicianProfile[];

  // Module 9 HR & Payroll state
  designations: Designation[];
  addDesignation: (desg: Omit<Designation, 'id'>) => void;
  updateDesignation: (id: string, desg: Partial<Designation>) => void;
  employeeDocuments: EmployeeDocumentItem[];
  addEmployeeDocument: (doc: Omit<EmployeeDocumentItem, 'id'>) => void;
  deleteEmployeeDocument: (id: string) => void;
  updateEmployeeDocumentStatus: (id: string, status: 'Verified' | 'Pending' | 'Rejected', verifiedBy?: string, remarks?: string) => void;
  employeeOnboardings: EmployeeOnboardingItem[];
  addEmployeeOnboarding: (onb: Omit<EmployeeOnboardingItem, 'id'>) => void;
  updateEmployeeOnboardingStatus: (id: string, status: EmployeeOnboardingItem['status']) => void;
  deleteEmployeeOnboarding: (id: string) => void;
  toggleOnboardingChecklistTask: (onboardingId: string, taskIndex: number) => void;
  employeeTransfers: EmployeeTransferItem[];
  addEmployeeTransfer: (trn: Omit<EmployeeTransferItem, 'id'>) => void;
  updateEmployeeTransfer: (id: string, trn: Partial<EmployeeTransferItem>) => void;
  deleteEmployeeTransfer: (id: string) => void;
  employeePromotions: EmployeePromotionItem[];
  addEmployeePromotion: (prm: Omit<EmployeePromotionItem, 'id'>) => void;
  updateEmployeePromotion: (id: string, prm: Partial<EmployeePromotionItem>) => void;
  deleteEmployeePromotion: (id: string) => void;
  employeeExits: EmployeeExitItem[];
  addEmployeeExit: (exit: Omit<EmployeeExitItem, 'id'>) => void;
  updateEmployeeExit: (id: string, exit: Partial<EmployeeExitItem>) => void;
  deleteEmployeeExit: (id: string) => void;
  updateEmployeeExitClearance: (id: string, clearanceType: 'dept' | 'asset' | 'hr' | 'accounts', status: boolean) => void;
  fullAndFinalSettlements: FullAndFinalSettlementItem[];
  addFullAndFinalSettlement: (fnf: Omit<FullAndFinalSettlementItem, 'id'>) => void;
  updateFinalSettlementStatus: (id: string, status: FullAndFinalSettlementItem['paymentStatus'], voucherNo?: string) => void;
  deleteFullAndFinalSettlement: (id: string) => void;
  shiftMasters: ShiftMaster[];
  addShiftMaster: (shift: Omit<ShiftMaster, 'id'>) => void;
  updateShiftMaster: (id: string, shift: Partial<ShiftMaster>) => void;
  deleteShiftMaster: (id: string) => void;
  shiftRosters: ShiftRosterItem[];
  addShiftRoster: (roster: Omit<ShiftRosterItem, 'id'>) => void;
  updateShiftRoster: (id: string, roster: Partial<ShiftRosterItem>) => void;
  deleteShiftRoster: (id: string) => void;
  holidays: HolidayItem[];
  addHoliday: (holiday: Omit<HolidayItem, 'id'>) => void;
  updateHoliday: (id: string, holiday: Partial<HolidayItem>) => void;
  deleteHoliday: (id: string) => void;
  attendanceRecords: AttendanceRecord[];
  markAttendance: (record: Omit<AttendanceRecord, 'id'>) => void;
  updateAttendanceRecord: (id: string, record: Partial<AttendanceRecord>) => void;
  leaveTypes: LeaveType[];
  addLeaveType: (lt: Omit<LeaveType, 'id'>) => void;
  leaveBalances: LeaveBalance[];
  leaveRequests: LeaveRequest[];
  addLeaveRequest: (req: Omit<LeaveRequest, 'id' | 'leaveNumber' | 'appliedDate' | 'status'>) => void;
  updateLeaveRequestStatus: (id: string, status: LeaveApprovalStatus, approvedBy?: string) => void;
  wfhRequests: WFHRequest[];
  addWFHRequest: (req: Omit<WFHRequest, 'id' | 'wfhNumber' | 'status'>) => void;
  updateWFHRequestStatus: (id: string, status: LeaveApprovalStatus, remarks?: string) => void;
  updateWFHRequest: (id: string, updatedData: Partial<WFHRequest>) => void;
  deleteWFHRequest: (id: string) => void;
  missedPunchRequests: MissedPunchRequest[];
  addMissedPunchRequest: (req: Omit<MissedPunchRequest, 'id' | 'requestNumber' | 'status'>) => void;
  updateMissedPunchStatus: (id: string, status: LeaveApprovalStatus, remarks?: string) => void;
  updateMissedPunchRequest: (id: string, req: Partial<MissedPunchRequest>) => void;
  deleteMissedPunchRequest: (id: string) => void;
  attendanceRegularizations: AttendanceRegularization[];
  addAttendanceRegularization: (reg: Omit<AttendanceRegularization, 'id' | 'regularizationNo' | 'status'>) => void;
  updateAttendanceRegularizationStatus: (id: string, status: LeaveApprovalStatus) => void;
  overtimeRecords: OvertimeRecord[];
  addOvertimeRecord: (ot: Omit<OvertimeRecord, 'id' | 'overtimeNo' | 'status'>) => void;
  updateOvertimeStatus: (id: string, status: OvertimeRecord['status'], approvedBy?: string) => void;
  updateOvertimeRecord: (id: string, ot: Partial<OvertimeRecord>) => void;
  deleteOvertimeRecord: (id: string) => void;
  earlyCheckoutRequests: EarlyCheckoutRequest[];
  addEarlyCheckoutRequest: (req: Omit<EarlyCheckoutRequest, 'id' | 'requestNumber' | 'status'>) => void;
  updateEarlyCheckoutStatus: (id: string, status: LeaveApprovalStatus, remarks?: string) => void;
  updateEarlyCheckoutRequest: (id: string, req: Partial<EarlyCheckoutRequest>) => void;
  deleteEarlyCheckoutRequest: (id: string) => void;
  salaryComponents: SalaryComponent[];
  addSalaryComponent: (comp: Omit<SalaryComponent, 'id'>) => void;
  updateSalaryComponent: (id: string, comp: Partial<SalaryComponent>) => void;
  salaryStructures: SalaryStructure[];
  addSalaryStructure: (sal: Omit<SalaryStructure, 'id'>) => void;
  updateSalaryStructure: (id: string, sal: Partial<SalaryStructure>) => void;
  payrollRecords: PayrollRecord[];
  generateMonthlyPayroll: (monthYear: string, financialYear: string) => void;
  updatePayrollStatus: (id: string, status: PayrollStatusType, approvedBy?: string) => void;
  employeeAdvanceLoans: EmployeeAdvanceLoan[];
  addEmployeeAdvanceLoan: (loan: Omit<EmployeeAdvanceLoan, 'id' | 'loanNumber' | 'status'>) => void;
  updateEmployeeAdvanceLoan: (id: string, loan: Partial<EmployeeAdvanceLoan>) => void;
  reimbursementExpenses: ReimbursementExpense[];
  addReimbursementExpense: (exp: Omit<ReimbursementExpense, 'id' | 'reimbursementNo' | 'status'>) => void;
  updateReimbursementStatus: (id: string, status: ReimbursementExpense['status'], approvedBy?: string) => void;
  kpiMasters: KPIMaster[];
  addKPIMaster: (kpi: Omit<KPIMaster, 'id'>) => void;
  employeeAppraisals: EmployeeAppraisal[];
  addEmployeeAppraisal: (app: Omit<EmployeeAppraisal, 'id' | 'appraisalNumber' | 'status'> & { id?: string; appraisalNumber?: string; status?: EmployeeAppraisal['status'] }) => void;
  updateEmployeeAppraisal: (id: string, app: Partial<EmployeeAppraisal>) => void;
  deleteEmployeeAppraisal: (id: string) => void;
  updateAppraisalStatus: (id: string, status: EmployeeAppraisal['status'], remarks?: string) => void;
  trainingPrograms: TrainingProgram[];
  addTrainingProgram: (tr: Omit<TrainingProgram, 'id'>) => void;
  updateTrainingStatus: (id: string, status: TrainingProgram['status']) => void;
  jobPositions: JobPosition[];
  addJobPosition: (pos: Omit<JobPosition, 'id'>) => void;
  updateJobPositionStatus: (id: string, status: JobPosition['status']) => void;
  candidateProfiles: CandidateProfile[];
  addCandidateProfile: (cand: Omit<CandidateProfile, 'id' | 'candidateCode'>) => void;
  updateCandidateStatus: (id: string, status: CandidateProfile['status']) => void;
  interviewRecords: InterviewRecord[];
  addInterviewRecord: (interview: Omit<InterviewRecord, 'id'>) => void;
  offerLetters: OfferLetter[];
  addOfferLetter: (offer: Omit<OfferLetter, 'id' | 'offerNumber' | 'status'>) => void;
  updateOfferLetterStatus: (id: string, status: OfferLetter['status']) => void;

  // Module 10 - ERP Integration & 360 Views
  job360List: Job360Full[];
  centralApprovals: ApprovalItem[];
  centralAlerts: ERPAlertItem[];
  jobProfitabilityList: JobProfitabilityEntry[];
  customer360List: Customer360Summary[];
  supplier360List: Supplier360Summary[];
  item360List: Item360Summary[];
  employee360List: Employee360Summary[];
  activeRoleView: string;
  setActiveRoleView: (role: string) => void;
  approveCentralItem: (id: string, approverName: string) => void;
  rejectCentralItem: (id: string, remarks: string) => void;
  dismissCentralAlert: (id: string) => void;

  // Logs & Notifications
  auditLogs: AuditLogEntry[];
  /** The audit pages ask for the longer log when they open (sign-in brings the latest entries only). */
  loadAuditLogs: (limit?: number) => Promise<void>;
  logAction: (action: AuditLogEntry['action'], module: string, page: string, recordId: string, notes?: string, oldValue?: string, newValue?: string) => void;
  notifications: NotificationItem[];
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  deleteNotification: (id: string) => void;
  clearAllNotifications: () => void;
  sendNotification: (notif: Omit<NotificationItem, 'id' | 'timestamp' | 'isRead'>) => void;

  // Module 11: Testing, Security & Production Deployment
  testCases: TestCaseItem[];
  updateTestCaseStatus: (id: string, status: TestCaseItem['status'], remarks?: string) => void;
  resetTestCases: () => void;
  runAllMTOVerifications: () => void;
  bugTickets: BugTicket[];
  addBugTicket: (ticket: Omit<BugTicket, 'id' | 'bugNo' | 'createdDate'>) => void;
  updateBugTicketStatus: (id: string, status: BugTicket['status']) => void;
  backupRecords: BackupRecord[];
  createBackupRecord: (type: BackupRecord['type']) => void;
  restoreBackupRecord: (id: string) => void;
  dataImportLogs: DataImportLog[];
  executeDataImport: (entityType: DataImportLog['entityType'], fileName: string, totalRecords: number) => void;
  securityChecks: SecurityAuditCheck[];
  goLiveChecklist: GoLiveChecklistItem[];
  toggleGoLiveItem: (id: string) => void;
}

export const CURRENT_ERP_CACHE_VERSION = '2026.11.01-no-seed-data-v1';

// Synchronous wipe if version is older (runs before any useState initializer):
if (typeof window !== 'undefined') {
  try {
    const v = localStorage.getItem('UMA_ERP_VERSION');
    if (v !== CURRENT_ERP_CACHE_VERSION) {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        // Only invalidate API response caches, NEVER wipe operational user data (UMA_ERP_*)
        if (k && k.startsWith('UMA_CACHE_')) {
          localStorage.removeItem(k);
        }
      }
      // One-time removal of sample records that older builds seeded into browser storage.
      // Only these exact sample records are dropped; every real record is kept.
      const dropSamples = (storageKey: string, isSample: (r: any) => boolean) => {
        try {
          const raw = localStorage.getItem(storageKey);
          if (!raw) return;
          const arr = JSON.parse(raw);
          if (Array.isArray(arr)) localStorage.setItem(storageKey, JSON.stringify(arr.filter((r) => !isSample(r))));
        } catch (_) {}
      };
      dropSamples('UMA_ERP_projectPlanningRecords', (r) => ['PLN-2026-0001', 'PLN-2026-0002'].includes(r?.id) && /Infinite Engineering|Reliance/i.test(r?.customerName || ''));
      dropSamples('UMA_ERP_serviceRequests', (r) => ['SR-2026-0001', 'SR-2026-0002', 'SR-2026-0003'].includes(r?.id) && /Reliance|Tata|Infinite/i.test(r?.customerName || ''));
      localStorage.setItem('UMA_ERP_VERSION', CURRENT_ERP_CACHE_VERSION);
    }
  } catch (_) {}
}

/**
 * Shop-floor data (projects, design, nesting, purchase, store, production) that this browser keeps its own copy of.
 * When the office clears that data on the server (/api/data-reset/ gives a new time), every browser drops these
 * copies so the old records neither show again nor get sent back to the server.
 */
const SHOP_FLOOR_KEYS = [
  'projectJobs', 'projectPlanningRecords', 'projectPlanningStages', 'projectTasks', 'projectActivities', 'projectDelays',
  'projectDocuments', 'projectIssues', 'changeRequests', 'departmentAssignments',
  'designJobs', 'designTasks', 'drawings2D', 'designs3D', 'assemblyDrawings', 'boms', 'customerRequirements', 'technicalDocuments',
  'purchaseOrders', 'purchaseRequisitions', 'rfqs', 'supplierQuotations', 'quotationComparisons', 'materialRequirements',
  'goodsReceipts', 'qcInspections', 'materialIssues', 'materialReturns', 'stockAdjustments', 'stockTransfers', 'stockBalances',
  'manufacturingJobs', 'productionOrders', 'productionPlans', 'productionSchedules', 'productionEntries', 'productionHolds',
  'productionScraps', 'productionCompletions', 'reworkOrders', 'workOrders', 'wipRecords', 'finishedGoods', 'dispatchOrders',
];
const DATA_RESET_KEY = 'UMA_ERP_dataResetAt';

/** Drops this browser's shop-floor copies when the server was reset since the last look. True when it dropped any. */
function applyDataReset(resetAt: string): boolean {
  if (!resetAt || localStorage.getItem(DATA_RESET_KEY) === resetAt) return false;
  let dropped = false;
  for (const name of SHOP_FLOOR_KEYS) {
    if (localStorage.getItem(`UMA_ERP_${name}`) !== null) { localStorage.removeItem(`UMA_ERP_${name}`); dropped = true; }
  }
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i);
    if (k && k.startsWith('UMA_CACHE_')) { localStorage.removeItem(k); dropped = true; }
  }
  localStorage.setItem(DATA_RESET_KEY, resetAt);
  return dropped;
}

const ERPContext = createContext<ERPContextType | undefined>(undefined);


/**
 * The provider renders on every state change (notifications, polling, loaders). Lists given to the pages are
 * worked out again only when their source state changed, so the pages get the same arrays back, nothing is
 * re-sorted for nothing, and effects that depend on a list do not run again.
 */
const derivedCache = new Map<string, { deps: unknown[]; value: unknown }>();
function derived<T>(key: string, deps: unknown[], make: () => T): T {
  const hit = derivedCache.get(key);
  if (hit && hit.deps.length === deps.length && hit.deps.every((d, i) => d === deps[i])) return hit.value as T;
  const value = make();
  derivedCache.set(key, { deps, value });
  return value;
}

export function ERPProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const lastSyncTimes = useRef<Record<string, number>>({});
  // First-load tracking: a page shows a loader until the module data it needs has arrived once this session
  const loadedModulesRef = useRef<Set<string>>(new Set());
  const [routeModuleLoading, setRouteModuleLoading] = useState(false);
  const [bootstrapSynced, setBootstrapSynced] = useState(false);

  // Server-side data reset: look now and every minute; reload with clean copies if this browser still has old ones
  useEffect(() => {
    let stopped = false;
    const look = async () => {
      if (stopped || !localStorage.getItem('access_token')) return;
      try {
        const res = await request<{ resetAt?: string }>('/data-reset/', {}, true);
        if (!stopped && applyDataReset(res?.resetAt || '')) window.location.reload();
      } catch (_) { /* offline or older server: nothing to do */ }
    };
    look();
    const timer = setInterval(look, 60000);
    return () => { stopped = true; clearInterval(timer); };
  }, []);
  const [loadedModuleKeys, setLoadedModuleKeys] = useState<string[]>([]);
  const [dataPreload, setDataPreload] = useState<{ ready: boolean; done: string[]; total: number; failed: boolean }>({ ready: false, done: [], total: 11, failed: false });
  const [preloadAttempt, setPreloadAttempt] = useState(0);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);

  // Master state initialized with deep relational seed
  const [company, setCompany] = useState<CompanySetting>(INITIAL_COMPANY);
  const [numbering, setNumbering] = useState<NumberingSetting[]>(INITIAL_NUMBERING);
  const [departments, setDepartments] = useState<Department[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_departments');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [roles, setRoles] = useState<Role[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_roles');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });

  // Module 10 Integration States
  const [job360List, setJob360List] = useState<Job360Full[]>([]);
  const [centralApprovals, setCentralApprovals] = useState<ApprovalItem[]>([]);
  const [centralAlerts, setCentralAlerts] = useState<ERPAlertItem[]>([]);
  const [jobProfitabilityList, setJobProfitabilityList] = useState<JobProfitabilityEntry[]>([]);
  const [customer360List, setCustomer360List] = useState<Customer360Summary[]>([]);
  const [supplier360List, setSupplier360List] = useState<Supplier360Summary[]>([]);
  const [item360List, setItem360List] = useState<Item360Summary[]>([]);
  const [employee360List, setEmployee360List] = useState<Employee360Summary[]>([]);
  const [activeRoleView, setActiveRoleView] = useState<string>('Super Admin');

  // Module 11 Testing States & Handlers
  const [testCases, setTestCases] = useState<TestCaseItem[]>([]);
  const [bugTickets, setBugTickets] = useState<BugTicket[]>([]);
  const [backupRecords, setBackupRecords] = useState<BackupRecord[]>([]);
  const [dataImportLogs, setDataImportLogs] = useState<DataImportLog[]>([]);
  const [securityChecks, setSecurityChecks] = useState<SecurityAuditCheck[]>([]);
  const [goLiveChecklist, setGoLiveChecklist] = useState<GoLiveChecklistItem[]>([]);

  const updateTestCaseStatus = (id: string, status: TestCaseItem['status'], remarks?: string) => {
    setTestCases((prev) =>
      prev.map((tc) =>
        tc.id === id ? { ...tc, status, remarks: remarks || tc.remarks, executedDate: new Date().toISOString().split('T')[0] } : tc
      )
    );
  };

  const resetTestCases = () => {
    setTestCases(MOCK_TEST_CASES);
  };

  const runAllMTOVerifications = () => {
    const today = new Date().toISOString().split('T')[0];
    setTestCases((prev) =>
      prev.map((tc) => ({
        ...tc,
        status: 'Pass',
        executedBy: 'Automated MTO Engine',
        executedDate: today,
        remarks: tc.remarks || 'Automated workflow verification passed successfully.',
      }))
    );
  };

  const addBugTicket = (ticket: Omit<BugTicket, 'id' | 'bugNo' | 'createdDate'>) => {
    const newBug: BugTicket = {
      ...ticket,
      id: `BUG-${String(bugTickets.length + 1).padStart(2, '0')}`,
      bugNo: `BUG-2026-${String(bugTickets.length + 1).padStart(3, '0')}`,
      createdDate: new Date().toISOString().split('T')[0],
    };
    setBugTickets((prev) => [newBug, ...prev]);
    api.post('/bug-tickets/', newBug).catch(() => {});
  };

  const updateBugTicketStatus = (id: string, status: BugTicket['status']) => {
    setBugTickets((prev) =>
      prev.map((b) =>
        b.id === id ? { ...b, status, resolvedDate: status === 'Closed' || status === 'Fixed' ? new Date().toISOString().split('T')[0] : b.resolvedDate } : b
      )
    );
    api.patch(`/bug-tickets/${id}/`, { status }).catch(() => {});
  };

  const createBackupRecord = (type: BackupRecord['type']) => {
    const newBk: BackupRecord = {
      id: `BK-${String(backupRecords.length + 1).padStart(2, '0')}`,
      backupNo: `BK-${new Date().toISOString().slice(0, 10)?.replace(/-/g, '')}-${String(backupRecords.length + 1).padStart(3, '0')}`,
      type,
      fileName: `UMA_ERP_${type}_${new Date().toISOString().slice(0, 10)?.replace(/-/g, '')}.bak`,
      fileSize: '52.4 MB',
      recordCount: 15120,
      createdDate: new Date().toISOString()?.replace('T', ' ').slice(0, 16),
      createdBy: 'Rajesh Patel (Super Admin)',
      status: 'Verified_Valid',
      location: 'Encrypted AWS Cloud S3 Storage / Mumbai',
    };
    setBackupRecords((prev) => [newBk, ...prev]);
  };

  const restoreBackupRecord = (id: string) => {
    setBackupRecords((prev) =>
      prev.map((b) => (b.id === id ? { ...b, status: 'Verified_Valid' } : b))
    );
  };

  const executeDataImport = (entityType: DataImportLog['entityType'], fileName: string, totalRecords: number) => {
    const newLog: DataImportLog = {
      id: `IMP-${String(dataImportLogs.length + 1).padStart(2, '0')}`,
      importNo: `IMP-2026-${String(dataImportLogs.length + 1).padStart(3, '0')}`,
      entityType,
      fileName,
      totalRecords,
      importedRecords: totalRecords,
      failedRecords: 0,
      importedDate: new Date().toISOString().split('T')[0],
      importedBy: 'Rajesh Patel',
      status: 'Success',
    };
    setDataImportLogs((prev) => [newLog, ...prev]);
  };

  const toggleGoLiveItem = (id: string) => {
    setGoLiveChecklist((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status: item.status === 'Pass' ? 'Pending' : 'Pass' }
          : item
      )
    );
  };
  
  // ==========================================
  // BULLETPROOF CANONICAL DEDUPLICATION HELPERS
  // ==========================================
  const deduplicateEmployees = (list: Employee[]): Employee[] => {
    if (!Array.isArray(list)) return [];
    const map = new Map<string, Employee>();
    for (const emp of list) {
      if (!emp) continue;
      let key = (emp.id && emp.id.trim() && emp.id.trim() !== '-') ? emp.id.trim() : '';
      if (!key) {
        if (emp.username && emp.username.trim()) {
          key = `USER-${emp.username.trim().toLowerCase()}`;
        } else if (emp.email && emp.email.trim()) {
          key = `EMAIL-${emp.email.trim().toLowerCase()}`;
        } else {
          key = `NAME-${((emp.firstName || '') + (emp.lastName || '') + (emp.name || '')).trim() || 'staff'}`;
        }
      }

      if (map.has(key)) {
        const existing = map.get(key)!;
        map.set(key, {
          ...existing,
          ...emp,
          id: existing.id && existing.id !== '-' ? existing.id : (emp.id && emp.id !== '-' ? emp.id : key),
          name: emp.name || `${emp.firstName || existing.firstName || ''} ${emp.lastName || existing.lastName || ''}`.trim() || existing.name,
        });
      } else {
        const assignedId = (emp.id && emp.id.trim() && emp.id.trim() !== '-')
          ? emp.id.trim()
          : (key.startsWith('EMP-') ? key : `EMP-${String(map.size + 1).padStart(3, '0')}`);

        map.set(key, {
          ...emp,
          id: assignedId,
          name: emp.name || `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || 'Staff',
        });
      }
    }
    return sortByLatestDesc(Array.from(map.values()));
  };

  const deduplicateLeads = (list: any[]): Lead[] => {
    if (!Array.isArray(list)) return [];
    const map = new Map<string, Lead>();
    for (const item of list) {
      if (!item) continue;
      const rawLeadNo = String(item.leadNo || item.lead_no || '').trim();
      const rawId = String(item.id || '').trim();
      const company = String(item.companyName || item.company_name || '').trim();
      const product = String(item.productName || item.product_name || '').trim();

      // Skip corrupt ghost records that have no valid ID and no lead number
      if (!rawId && !rawLeadNo) {
        continue;
      }

      // If id or leadNo was set to a legacy composite key containing spaces or underscores, clean it
      const cleanId = rawId || rawLeadNo;
      const cleanLeadNo = (rawLeadNo && !rawLeadNo.includes('__') && rawLeadNo.length <= 30)
        ? rawLeadNo
        : (cleanId && !cleanId.includes('__') && cleanId.length <= 30)
        ? cleanId
        : `LEAD-${Date.now().toString().slice(-4)}`;

      const key = cleanId || cleanLeadNo;
      if (!key) continue;

      const rawContact = String(item.contactPerson || item.contact_person || '').trim();
      const cleanContact = (rawContact === 'Contact Person' || rawContact === 'Contact') ? '' : rawContact;
      const rawMobile = String(item.mobile || item.phone || '').trim();
      const cleanMobile = rawMobile === '9999999999' ? '' : rawMobile;

      const normalized: Lead = {
        ...item,
        id: cleanId,
        leadNo: cleanLeadNo,
        companyName: company || item.companyName || 'Unknown Company',
        industry: item.industry || 'Manufacturing',
        website: item.website || '',
        gstin: item.gstin || '',
        address: item.address || '',
        city: item.city || '',
        state: item.state || '',
        country: item.country || 'India',
        pincode: item.pincode || '',
        contactPerson: cleanContact,
        designation: item.designation || '',
        mobile: cleanMobile,
        altMobile: item.altMobile || item.alt_mobile || '',
        additionalContacts: Array.isArray(item.additionalContacts) ? item.additionalContacts : (Array.isArray(item.additional_contacts) ? item.additional_contacts : []),
        email: item.email || '',
        whatsapp: item.whatsapp || '',
        productName: (product && product !== 'Equipment' && product !== 'Industrial Process Equipment' && product !== 'Process Equipment')
          ? product
          : (item.productName && item.productName !== 'Equipment' && item.productName !== 'Industrial Process Equipment' && item.productName !== 'Process Equipment')
          ? item.productName
          : (item.machineType || item.machine_type || ''),
        machineType: item.machineType || item.machine_type || '',
        quantity: Number(item.quantity) || 0,
        capacity: item.capacity || '',
        application: item.application || '',
        requirementDescription: item.requirementDescription || item.requirement_description || '',
        expectedDelivery: item.expectedDelivery || item.expected_delivery || '',
        budget: Number(item.budget) || 0,
        priority: item.priority || 'medium',
        source: item.source || 'direct',
        assignedSalesPersonId: item.assignedSalesPersonId || item.assigned_sales_person_id || '',
        assignedSalesPersonName: item.assignedSalesPersonName || item.assigned_sales_person_name || 'Sales Team',
        status: item.status || 'new',
        nextFollowUpDate: item.nextFollowUpDate || item.next_follow_up_date || '',
        remarks: item.remarks || '',
        createdDate: item.createdDate || item.created_date || new Date().toISOString().split('T')[0],
        createdBy: item.createdBy || item.created_by || undefined,
        approvedBy: item.approvedBy || item.approved_by || undefined,
        convertedCustomerId: item.convertedCustomerId || item.converted_customer_id || undefined,
        convertedEnquiryId: item.convertedEnquiryId || item.converted_enquiry_id || undefined,
        convertedOpportunityId: item.convertedOpportunityId || item.converted_opportunity_id || undefined,
      };

      if (map.has(key)) {
        const existing = map.get(key)!;
        map.set(key, { ...existing, ...normalized, id: existing.id || normalized.id, leadNo: existing.leadNo || normalized.leadNo });
      } else {
        map.set(key, normalized);
      }
    }
    return sortByLatestDesc(Array.from(map.values()));
  };

  const deduplicateCustomers = (list: any[]): Customer[] => {
    if (!Array.isArray(list)) return [];
    const map = new Map<string, Customer>();
    for (const item of list) {
      if (!item) continue;
      const code = String(item.customerCode || item.customer_code || '').trim();
      const id = String(item.id || '').trim();
      const company = String(item.companyName || item.company_name || '').trim();

      let key = code || (id && id.startsWith('CUST-') ? id : '') || (company ? company.toLowerCase() : id);
      if (!key) continue;

      const normalized: Customer = {
        ...item,
        id: id || code || key,
        customerCode: code || (id && id.startsWith('CUST-') ? id : key),
        customerType: (item.customerType === 'individual' || item.customer_type === 'individual') ? 'individual' : 'company',
        companyName: company || item.companyName || 'Unknown Customer',
        industry: item.industry || 'Manufacturing',
        gstin: item.gstin || '',
        pan: item.pan || '',
        website: item.website || '',
        contactPerson: item.contactPerson || item.contact_person || '',
        designation: item.designation || '',
        mobile: item.mobile || '',
        email: item.email || '',
        whatsapp: item.whatsapp || '',
        billingAddress: item.billingAddress || item.billing_address || '',
        shippingAddress: item.shippingAddress || item.shipping_address || '',
        city: item.city || '',
        state: item.state || '',
        country: item.country || 'India',
        pincode: item.pincode || '',
        paymentTerms: item.paymentTerms || item.payment_terms || '30 days net',
        creditLimit: Number(item.creditLimit ?? item.credit_limit ?? 5000000),
        currency: item.currency || 'INR',
        category: item.category || 'Standard',
        assignedSalesPerson: item.assignedSalesPerson || item.assigned_sales_person || 'Sales Team',
        createdDate: item.createdDate || item.created_date || new Date().toISOString().split('T')[0],
        contacts: Array.isArray(item.contacts) ? item.contacts : [],
      };

      if (map.has(key)) {
        const existing = map.get(key)!;
        map.set(key, { ...existing, ...normalized, id: existing.id || normalized.id, customerCode: existing.customerCode || normalized.customerCode });
      } else {
        map.set(key, normalized);
      }
    }
    return sortByLatestDesc(Array.from(map.values()));
  };

  const deduplicateCustomerPOs = (list: any[]): CustomerPO[] => {
    if (!Array.isArray(list)) return [];
    const map = new Map<string, CustomerPO>();
    for (const item of list) {
      if (!item) continue;
      const poNumber = String(item.poNumber || item.po_number || '').trim();
      const id = String(item.id || '').trim();
      const customer = String(item.customerName || item.customer_name || '').trim();
      const quotationNo = String(item.quotationNumber || item.quotation_number || item.quotationId || item.quotation_id || '').trim();

      let key = poNumber || (id && (id.startsWith('CPO-') || id.startsWith('PO-')) ? id : '') || (customer && quotationNo ? `${customer.toLowerCase()}__${quotationNo.toLowerCase()}` : id);
      if (!key) continue;

      const normalized: CustomerPO = {
        ...item,
        id: id || poNumber || key,
        poNumber: poNumber || id || key,
        poDate: item.poDate || item.po_date || item.receivedDate || item.received_date || '',
        customerId: item.customerId || item.customer_id || '',
        customerName: customer || item.customerName || 'Customer',
        quotationId: item.quotationId || item.quotation_id || '',
        quotationNumber: quotationNo || item.quotationNumber || '',
        salesOrderId: item.salesOrderId || item.sales_order_id || item.converted_so_id || item.convertedSoId || '',
        poAmount: Number(item.poAmount ?? item.po_amount ?? item.poValue ?? item.po_value ?? 0),
        paymentTerms: item.paymentTerms || item.payment_terms || '',
        deliveryDate: item.deliveryDate || item.delivery_date || '',
        status: item.status || 'received',
      };

      if (map.has(key)) {
        const existing = map.get(key)!;
        map.set(key, { ...existing, ...normalized, id: existing.id || normalized.id, poNumber: existing.poNumber || normalized.poNumber });
      } else {
        map.set(key, normalized);
      }
    }
    return sortByLatestDesc(Array.from(map.values()));
  };

  const deduplicateSalesOrders = (list: any[]): SalesOrder[] => {
    if (!Array.isArray(list)) return [];
    const map = new Map<string, SalesOrder>();
    for (const item of list) {
      if (!item) continue;
      const soNumber = String(item.salesOrderNumber || item.sales_order_number || '').trim();
      const id = String(item.id || '').trim();
      const customer = String(item.customerName || item.customer_name || '').trim();
      const poNumber = String(item.customerPoNumber || item.customer_po_number || '').trim();

      // Canonical key prioritizes the real customer + PO combination for MTO orders
      let key = '';
      if (customer && poNumber) {
        key = `CUSTPO_${customer.toLowerCase()}__${poNumber.toLowerCase()}`;
      } else if (soNumber && !soNumber.startsWith('DOC-')) {
        key = `SO_${soNumber.toLowerCase()}`;
      } else if (id && !id.startsWith('DOC-')) {
        key = `ID_${id.toLowerCase()}`;
      } else {
        key = `REF_${soNumber || id || Math.random()}`;
      }

      const rawOrderValue = Number(item.orderValue ?? item.order_value ?? item.grand_total ?? item.grandTotal ?? item.total_amount ?? item.totalAmount ?? 0);
      const normalized: SalesOrder = {
        ...item,
        id: id || soNumber || key,
        salesOrderNumber: soNumber || id || key,
        customerId: item.customerId || item.customer_id || '',
        customerName: customer || item.customerName || 'Customer',
        customerPoId: item.customerPoId || item.customer_po_id || '',
        customerPoNumber: poNumber || item.customerPoNumber || '',
        quotationId: item.quotationId || item.quotation_id || '',
        quotationNumber: item.quotationNumber || item.quotation_number || '',
        orderDate: item.orderDate || item.order_date || '',
        deliveryDate: item.deliveryDate || item.delivery_date || item.target_delivery_date || item.targetDeliveryDate || '',
        items: Array.isArray(item.items) ? item.items : [],
        orderValue: rawOrderValue,
        paymentTerms: item.paymentTerms || item.payment_terms || '',
        assignedProjectManager: item.assignedProjectManager || item.assigned_project_manager || item.created_by || '',
        status: item.status || 'confirmed',
        projectId: item.projectId || item.project_id || undefined,
        jobNumber: item.jobNumber || item.job_number || undefined,
      };

      if (map.has(key)) {
        const existing = map.get(key)!;
        // Prefer clean 'SO-2026-' format over accidental 'DOC-' format
        const bestSoNumber = (
          (existing.salesOrderNumber && !existing.salesOrderNumber.startsWith('DOC-'))
            ? existing.salesOrderNumber
            : (!normalized.salesOrderNumber.startsWith('DOC-') ? normalized.salesOrderNumber : existing.salesOrderNumber || normalized.salesOrderNumber)
        );
        const bestId = (
          (existing.id && !existing.id.startsWith('DOC-'))
            ? existing.id
            : (!normalized.id.startsWith('DOC-') ? normalized.id : existing.id || normalized.id)
        );
        const bestProjectId = existing.projectId || normalized.projectId;
        const bestJobNumber = existing.jobNumber || normalized.jobNumber;
        const bestStatus = (existing.status === 'project_created' || normalized.status === 'project_created')
          ? 'project_created'
          : (existing.status || normalized.status || 'confirmed');

        map.set(key, {
          ...existing,
          ...normalized,
          id: bestId,
          salesOrderNumber: bestSoNumber,
          projectId: bestProjectId,
          jobNumber: bestJobNumber,
          status: bestStatus,
          items: (existing.items && existing.items.length > 0) ? existing.items : normalized.items,
          orderValue: existing.orderValue || normalized.orderValue,
        });
      } else {
        // If this record has a DOC- id but there's a proper SO number, normalize it immediately
        if (normalized.id.startsWith('DOC-') && normalized.salesOrderNumber.startsWith('SO-')) {
          normalized.id = normalized.salesOrderNumber;
        } else if (normalized.salesOrderNumber.startsWith('DOC-') && normalized.id.startsWith('SO-')) {
          normalized.salesOrderNumber = normalized.id;
        }
        map.set(key, normalized);
      }
    }
    return sortByLatestDesc(Array.from(map.values()));
  };

  const deduplicateProjects = (list: any[]): ProjectJobMaster[] => {
    if (!Array.isArray(list)) return [];
    const map = new Map<string, ProjectJobMaster>();
    const semanticMap = new Map<string, string>(); // semanticKey -> canonicalKey

    for (const item of list) {
      if (!item) continue;
      const prjNo = String(item.projectNumber || item.project_number || item.projectCode || item.project_code || '').trim();
      const jobNo = String(item.jobNumber || item.job_number || '').trim();
      const id = String(item.id || '').trim();

      // Drop obsolete deleted duplicate project
      if (prjNo === 'PRJ-2026-0009' || id === 'PRJ-2026-0009' || jobNo === 'JOB-2026-0009') {
        continue;
      }

      let customer = String(item.customerName || item.customer_name || '').trim();
      const custId = String(item.customerId || item.customer_id || '').trim();
      const soNo = String(item.salesOrderNumber || item.sales_order_number || item.salesOrderId || item.sales_order_id || '').trim();
      let prodName = String(item.productName || item.product_name || '').trim();
      let deliveryDate = item.deliveryDate || item.delivery_date || item.target_delivery_date || item.targetDeliveryDate || '';
      let orderVal = Number(item.orderValue ?? item.order_value ?? item.totalOrderValue ?? item.total_order_value ?? 0);

      // Attempt to resolve real customer name & scope from localStorage sales orders if currently generic
      const targetSoRef = soNo || item.salesOrderId || item.sales_order_id;
      if (typeof window !== 'undefined' && targetSoRef && (!customer || customer === 'Customer' || !prodName || prodName === 'Process Equipment' || prodName === 'Project Work')) {
        try {
          const soStored = localStorage.getItem('UMA_ERP_salesOrders');
          if (soStored) {
            const parsedSOs = JSON.parse(soStored);
            if (Array.isArray(parsedSOs)) {
              const matchedSo = parsedSOs.find(
                (s: any) =>
                  s.salesOrderNumber === targetSoRef ||
                  s.id === targetSoRef ||
                  (item.customerPoNumber && s.customerPoNumber === item.customerPoNumber)
              );
              if (matchedSo) {
                if (!customer || customer === 'Customer') {
                  customer = String(matchedSo.customerName || matchedSo.customer_name || customer).trim();
                }
                if (!prodName || prodName === 'Process Equipment' || prodName === 'Project Work') {
                  prodName = String(matchedSo.items?.[0]?.productName || matchedSo.machineProduct || matchedSo.machine_product || prodName).trim();
                }
                if (!deliveryDate || deliveryDate === item.startDate) {
                  deliveryDate = matchedSo.deliveryDate || matchedSo.target_delivery_date || deliveryDate;
                }
                if (!orderVal) {
                  orderVal = Number(matchedSo.orderValue) || Number(matchedSo.grand_total) || 0;
                }
              }
            }
          }
        } catch (_) {}
      }

      let key = prjNo || jobNo || (isProjectNumber(id) ? id : '') || (customer && soNo ? `${customer.toLowerCase()}__${soNo.toLowerCase()}` : id);
      if (!key) continue;

      const normalized: ProjectJobMaster = {
        ...item,
        id: id || prjNo || key,
        projectNumber: prjNo || (isProjectNumber(id) ? id : key),
        jobNumber: jobNo || item.jobNumber || (prjNo ? `JOB-${prjNo.replace(/^[^\d]*-?/, '')}` : 'JOB-001'),
        salesOrderId: item.salesOrderId || item.sales_order_id || '',
        salesOrderNumber: soNo || item.salesOrderNumber || '',
        customerPoNumber: item.customerPoNumber || item.customer_po_number || '',
        quotationNumber: item.quotationNumber || item.quotation_number || '',
        customerId: custId || item.customerId || item.customer_id || '',
        customerName: customer || item.customerName || 'Customer',
        customerContact: item.customerContact || item.customer_contact || item.contactPerson || item.contact_person || '',
        contactEmail: item.contactEmail || item.contact_email || '',
        contactMobile: item.contactMobile || item.contact_mobile || '',
        productName: prodName || item.productName || item.product_name || 'Process Equipment',
        machineModel: item.machineModel || item.machine_model || '',
        specification: item.specification || 'Standard Specification',
        quantity: Number(item.quantity) || 1,
        unit: item.unit || 'Set',
        orderValue: orderVal,
        priority: item.priority || 'medium',
        startDate: item.startDate || item.start_date || '',
        deliveryDate: deliveryDate,
        expectedDeliveryDate: item.expectedDeliveryDate || item.expected_delivery_date || deliveryDate,
        projectManager: item.projectManager || item.project_manager || item.project_manager_name || item.projectManagerName || 'Project Manager',
        status: item.status || item.current_status || item.currentStatus || 'planning',
        progressPercent: Number(item.progressPercent ?? item.progress_percent ?? 0),
        currentStage: item.currentStage || item.current_stage || item.stage || 'Engineering Planning',
        createdAt: item.createdAt || item.created_at || (item.startDate ? `${item.startDate}T00:00:00.000Z` : ''),
        created_at: item.created_at || item.createdAt || (item.startDate ? `${item.startDate}T00:00:00.000Z` : ''),
      };

      // Semantic duplicate key: match same customer + same product or quotation
      const semanticKey = (customer && customer !== 'Customer' && prodName && prodName !== 'Process Equipment' && prodName !== 'Project Work')
        ? `${(custId || customer).toLowerCase().trim()}__${prodName.toLowerCase().trim()}`
        : '';

      // A project with its own number is never merged into another one: a customer orders the same product
      // many times (each is its own UTF no.). Only copies without a number are matched by customer + product.
      const targetKey = (semanticKey && !prjNo && semanticMap.has(semanticKey)) ? semanticMap.get(semanticKey)! : key;

      if (map.has(targetKey)) {
        const existing = map.get(targetKey)!;
        const preferNormalized = Boolean(normalized.salesOrderId && !existing.salesOrderId);
        const mergedCustomer = (normalized.customerName && normalized.customerName !== 'Customer')
          ? normalized.customerName
          : (existing.customerName && existing.customerName !== 'Customer' ? existing.customerName : normalized.customerName);
        const mergedProduct = (normalized.productName && normalized.productName !== 'Process Equipment' && normalized.productName !== 'Project Work')
          ? normalized.productName
          : (existing.productName && existing.productName !== 'Process Equipment' && existing.productName !== 'Project Work' ? existing.productName : normalized.productName);
        const mergedContact = normalized.customerContact || existing.customerContact || '';
        const mergedEmail = normalized.contactEmail || existing.contactEmail || '';
        const mergedMobile = normalized.contactMobile || existing.contactMobile || '';
        const mergedQuotationNo = normalized.quotationNumber || existing.quotationNumber || '';
        const mergedPoNo = normalized.customerPoNumber || existing.customerPoNumber || '';
        const mergedSoNo = normalized.salesOrderNumber || existing.salesOrderNumber || '';
        const mergedSoId = normalized.salesOrderId || existing.salesOrderId || '';

        const base = preferNormalized ? normalized : existing;
        map.set(targetKey, {
          ...existing,
          ...normalized,
          id: base.id,
          projectNumber: base.projectNumber,
          jobNumber: base.jobNumber,
          salesOrderId: mergedSoId,
          salesOrderNumber: mergedSoNo,
          customerName: mergedCustomer || 'Customer',
          productName: mergedProduct || 'Process Equipment',
          customerContact: mergedContact,
          contactEmail: mergedEmail,
          contactMobile: mergedMobile,
          quotationNumber: mergedQuotationNo,
          customerPoNumber: mergedPoNo,
          createdAt: existing.createdAt || normalized.createdAt || existing.created_at || normalized.created_at,
          created_at: existing.created_at || normalized.created_at || existing.createdAt || normalized.createdAt,
          updatedAt: normalized.updatedAt || new Date().toISOString(),
          updated_at: normalized.updated_at || new Date().toISOString(),
        });
      } else {
        map.set(key, normalized);
        if (semanticKey) {
          semanticMap.set(semanticKey, key);
        }
      }
    }
    return sortByLatestDesc(Array.from(map.values()));
  };

  const deduplicateQuotations = (list: any[]): Quotation[] => {
    if (!Array.isArray(list)) return [];
    const map = new Map<string, Quotation>();
    const semanticMap = new Map<string, string>(); // semanticKey -> canonicalKey

    for (const item of list) {
      if (!item) continue;
      const qNo = String(item.quotationNumber || item.quotation_number || '').trim();
      const id = String(item.id || '').trim();
      const primaryKey = qNo || (id && id.startsWith('QT-') ? id : '') || id;
      if (!primaryKey) continue;

      const revs = Array.isArray(item.revisions) ? item.revisions : [];
      const lastRev = revs[revs.length - 1] || {};
      const firstItem = (lastRev.items || [{}])[0];
      const summary = item.latestSummary || {
        machineProduct: firstItem?.productName || 'Process Equipment',
        grandTotal: Number(lastRev?.grandTotal) || 0,
        status: lastRev?.status || 'draft',
      };

      const normalized: Quotation = {
        ...item,
        id: id || qNo || primaryKey,
        quotationNumber: qNo || id || primaryKey,
        currentRevision: item.currentRevision || item.current_revision || 'Rev-00',
        date: item.date || '',
        validUntil: item.validUntil || item.valid_until || '',
        customerId: item.customerId || item.customer_id || '',
        customerName: item.customerName || item.customer_name || '',
        contactPerson: item.contactPerson || item.contact_person || '',
        contactMobile: item.contactMobile || item.contact_mobile || '',
        contactEmail: item.contactEmail || item.contact_email || '',
        enquiryId: item.enquiryId || item.enquiry_id || '',
        opportunityId: item.opportunityId || item.opportunity_id || '',
        salesPersonId: item.salesPersonId || item.sales_person_id || '',
        salesPersonName: item.salesPersonName || item.sales_person_name || '',
        revisions: revs,
        notes: item.notes || '',
        latestSummary: summary,
      };

      const custClean = (normalized.customerName || '').toLowerCase().trim();
      const prodClean = (summary.machineProduct || '').toLowerCase().trim();
      const amountVal = Math.round(Number(summary.grandTotal) || 0);
      const enqClean = String(normalized.enquiryId || '').trim().toLowerCase();

      // Semantic identifier: same enquiry, or same customer + product + amount
      let semanticKey = '';
      if (enqClean) {
        semanticKey = `ENQ_${enqClean}`;
      } else if (custClean && custClean !== 'customer' && prodClean && prodClean !== 'process equipment' && amountVal > 0) {
        semanticKey = `CUSTPROD_${custClean}__${prodClean}__${amountVal}`;
      }

      let targetKey = primaryKey;
      if (semanticKey && semanticMap.has(semanticKey)) {
        targetKey = semanticMap.get(semanticKey)!;
      }

      if (map.has(targetKey)) {
        const existing = map.get(targetKey)!;
        const existingStatus = String(existing.latestSummary?.status || '').toLowerCase();
        const normStatus = String(normalized.latestSummary?.status || '').toLowerCase();

        // Status preference: accepted > approved > sent > draft
        const statusRank = (st: string) => {
          if (st === 'accepted') return 4;
          if (st === 'approved') return 3;
          if (st === 'sent') return 2;
          return 1;
        };

        const existingRank = statusRank(existingStatus);
        const normRank = statusRank(normStatus);

        const existingNum = parseInt((existing.quotationNumber.match(/\d+$/) || ['0'])[0], 10);
        const normNum = parseInt((normalized.quotationNumber.match(/\d+$/) || ['0'])[0], 10);

        // Keep accepted / higher status, or higher quotation number
        const isNormWinner = normRank > existingRank || (normRank === existingRank && normNum >= existingNum);
        const winner = isNormWinner ? normalized : existing;
        const loser = isNormWinner ? existing : normalized;

        const mergedRevs = winner.revisions && winner.revisions.length > 0 ? winner.revisions : loser.revisions;

        map.set(targetKey, {
          ...loser,
          ...winner,
          id: winner.id || targetKey,
          quotationNumber: winner.quotationNumber || targetKey,
          revisions: mergedRevs,
          latestSummary: winner.latestSummary || loser.latestSummary,
        });
      } else {
        map.set(primaryKey, normalized);
        if (semanticKey) semanticMap.set(semanticKey, primaryKey);
      }
    }
    return sortByLatestDesc(Array.from(map.values()));
  };

  const deduplicateDesignJobs = (list: any[]): DesignJob[] => {
    if (!Array.isArray(list)) return [];
    const map = new Map<string, DesignJob>();
    const semanticMap = new Map<string, string>();

    for (const item of list) {
      if (!item) continue;
      const id = String(item.id || '').trim();
      const desNo = String(item.designJobNumber || item.design_job_number || '').trim();
      const jobNo = String(item.jobNumber || item.job_number || '').trim();
      const prjId = String(item.projectId || item.project_id || '').trim();

      let primaryKey = desNo || (id && id.startsWith('DES-') ? id : '') || id;
      if (!primaryKey && jobNo) primaryKey = `DES_FOR_${jobNo}`;
      if (!primaryKey) continue;

      const rawStatus = String(item.status || '').toLowerCase();
      const rawRemarks = String(item.remarks || '').toLowerCase();
      const isReleased = rawStatus === 'released_to_production' || rawStatus === 'released' || rawRemarks.includes('released to shop floor');
      const isApproved = isReleased || rawStatus === 'approved' || rawStatus === 'bom_approved';
      const isDisapproved = !isApproved && (rawStatus === 'disapproved' || rawStatus === 'rejected');

      const normalizedStatus: DesignJobStatus = isReleased
        ? 'released_to_production'
        : isApproved
        ? 'approved'
        : isDisapproved
        ? 'rejected'
        : ((item.status as DesignJobStatus) || 'in_progress');

      const normalized: DesignJob = {
        ...item,
        id: primaryKey,
        designJobNumber: desNo || primaryKey,
        projectId: prjId || item.projectId || '',
        projectNumber: item.projectNumber || prjId || '',
        jobNumber: jobNo || item.jobNumber || '',
        customerId: item.customerId || item.customer_id || '',
        customerName: item.customerName || item.customer_name || '',
        productName: item.productName || item.product_name || '',
        machineType: item.machineType || item.machine_type || 'Process Equipment',
        assignedDesigner: item.assignedDesigner || item.assigned_designer || '',
        designManager: item.designManager || item.design_manager || '',
        activeRevision: item.activeRevision || item.active_revision || 'REV-00',
        deliveryDate: item.deliveryDate || item.delivery_date || '',
        status: normalizedStatus,
        remarks: item.remarks || (isReleased ? 'Released to shop floor' : ''),
        approvedBy: item.approvedBy || item.approved_by || '',
        approvedDate: item.approvedDate || item.approved_date || '',
        disapprovedBy: item.disapprovedBy || item.disapproved_by || '',
        disapprovedDate: item.disapprovedDate || item.disapproved_date || '',
        disapprovalReason: item.disapprovalReason || item.rejection_reason || item.disapproval_reason || '',
        rejectionReason: item.rejectionReason || item.rejection_reason || item.disapprovalReason || item.disapproval_reason || '',
      };

      // Two records are one job only when they have the same number, or were both made for the same planning task.
      // (Jobs were once merged just for sharing a project: many different jobs then showed as ONE row whose title
      // and designer changed with the order the list happened to come in.)
      const task = String(item.planningTaskId || item.planning_task_id || '').trim();
      let targetKey = primaryKey;
      if (!map.has(targetKey) && task && semanticMap.has(`TASK_${task}`)) targetKey = semanticMap.get(`TASK_${task}`)!;

      if (map.has(targetKey)) {
        const existing = map.get(targetKey)!;
        // The record kept is chosen by a fixed rule, never by list order, so the screen shows the same every time
        const rank = (j: DesignJob) => [
          j.status === 'released_to_production' ? 3 : j.status === 'approved' ? 2 : j.status === 'rejected' ? 1 : 0,
          j.drawingFileName || j.fileUrl || (j.attachments && j.attachments.length) ? 1 : 0,
          /^DES-(PRJ|UTF)-/.test(String(j.designJobNumber || '')) ? 0 : 1, // a planning row's number (DES-<project>-1)
        ];
        const better = (x: DesignJob, y: DesignJob) => {
          const rx = rank(x), ry = rank(y);
          for (let i = 0; i < rx.length; i++) if (rx[i] !== ry[i]) return rx[i] > ry[i];
          return String(x.designJobNumber || '') > String(y.designJobNumber || '');
        };
        const [win, lose] = better(normalized, existing) ? [normalized, existing] : [existing, normalized];
        const filled: any = { ...lose };
        Object.entries(win).forEach(([k, v]) => { if (v !== '' && v !== null && v !== undefined) filled[k] = v; });
        map.set(targetKey, { ...filled, id: win.id, designJobNumber: win.designJobNumber });
      } else {
        map.set(primaryKey, normalized);
        if (task) semanticMap.set(`TASK_${task}`, primaryKey);
      }
    }
    return sortByLatestDesc(Array.from(map.values()));
  };

  const deduplicateBOMs = (list: any[]): BOMHeader[] => {
    if (!Array.isArray(list)) return [];
    const map = new Map<string, BOMHeader>();
    for (const item of list) {
      if (!item) continue;
      const id = String(item.id || '').trim();
      const bomNo = String(item.bomNumber || item.bom_number || '').trim();
      const jobNo = String(item.jobNumber || item.job_number || '').trim();
      const key = bomNo || (id && id.startsWith('BOM-') ? id : '') || (jobNo ? `BOM_FOR_${jobNo}` : id);
      if (!key) continue;

      if (map.has(key)) {
        const existing = map.get(key)!;
        const items = (item.items && item.items.length > 0) ? item.items : existing.items;
        map.set(key, {
          ...existing,
          ...item,
          id: existing.id || item.id,
          bomNumber: existing.bomNumber || item.bomNumber || key,
          items,
          totalItemsCount: items?.length || existing.totalItemsCount || 0,
        });
      } else {
        map.set(key, item);
      }
    }
    return sortByLatestDesc(Array.from(map.values()));
  };

  const deduplicateGoodsReceipts = (list: any[]): GoodsReceiptNote[] => {
    if (!Array.isArray(list)) return [];
    const map = new Map<string, GoodsReceiptNote>();
    for (const item of list) {
      if (!item) continue;
      const key = String(item.grnNumber || item.grn_number || item.id || '').trim();
      if (!key) continue;
      if (!map.has(key)) {
        map.set(key, item);
      }
    }
    return sortByLatestDesc(Array.from(map.values()));
  };

  const emptyUnauthenticatedUser: Employee = {
    id: '',
    firstName: '',
    lastName: '',
    name: '',
    username: '',
    email: '',
    gender: 'male',
    dob: '',
    mobile: '',
    phone: '',
    address: '',
    departmentId: '',
    department: '',
    departmentName: '',
    designation: '',
    roleId: '',
    role: '',
    roleName: '',
    roleType: 'employee',
    dataScope: 'own',
    assignedModules: [],
    customPermissions: {},
    explicitRestrictions: [],
    status: 'inactive',
    isActive: false,
    joiningDate: '',
    employmentType: 'full_time',
  };

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [staffDirectory, setStaffDirectory] = useState<Employee[]>([]);

  // Authentication State: Strictly database/token-backed, NO auto-admin fallback
  const [currentUser, setCurrentUser] = useState<Employee>(() => {
    if (typeof window !== 'undefined') {
      try {
        const token = localStorage.getItem('access_token');
        const saved = localStorage.getItem('UMA_ERP_currentUser');
        if (token && saved) {
          const parsed = JSON.parse(saved);
          if (parsed && (parsed.id || parsed.username)) return parsed;
        }
      } catch (_) {}
    }
    return emptyUnauthenticatedUser;
  });
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      try {
        const token = localStorage.getItem('access_token');
        const saved = localStorage.getItem('UMA_ERP_currentUser');
        return Boolean(token && saved);
      } catch (_) {
        return false;
      }
    }
    return false;
  });
  const [isAuthReady, setIsAuthReady] = useState<boolean>(false);

  // Keep the stored copy of the signed-in user current: the write-permission check (apiClient) reads it, so
  // access given after login has to reach it without a fresh sign-in.
  useEffect(() => {
    if (!isAuthenticated || !currentUser?.username) return;
    try {
      const { password, ...safe } = currentUser as any;
      localStorage.setItem('UMA_ERP_currentUser', JSON.stringify(safe));
    } catch (_) {}
  }, [currentUser, isAuthenticated]);

  // Synchronously re-verify and rehydrate authentication on client mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const token = localStorage.getItem('access_token');
        const saved = localStorage.getItem('UMA_ERP_currentUser');
        if (token && saved) {
          const parsed = JSON.parse(saved);
          if (parsed && (parsed.id || parsed.username)) {
            setCurrentUser(parsed);
            setIsAuthenticated(true);
          } else {
            setIsAuthenticated(false);
          }
        } else {
          setIsAuthenticated(false);
        }
      } catch (_) {
        setIsAuthenticated(false);
      } finally {
        setIsAuthReady(true);
      }
    } else {
      setIsAuthReady(true);
    }
  }, []);

  // Listen for session expiry events (e.g. 401 token refresh rejection)
  useEffect(() => {
    const handleExpired = () => {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('UMA_ERP_currentUser');
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        invalidateApiCache();
      }
      setCurrentUser(emptyUnauthenticatedUser);
      setIsAuthenticated(false);
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('uma_session_expired', handleExpired);
      return () => window.removeEventListener('uma_session_expired', handleExpired);
    }
  }, []);

  // Layout State
  const [activeDepartment, setActiveDepartment] = useState<DepartmentType | 'all'>('all');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState<boolean>(false);
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);

  // CRM States
  const [leads, setLeads] = useState<Lead[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_leads');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return deduplicateLeads(parsed);
        }
      } catch (_) {}
    }
    return [];
  });
  const [customers, setCustomers] = useState<Customer[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_customers');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return deduplicateCustomers(parsed);
        }
      } catch (_) {}
    }
    return [];
  });
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_enquiries');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [opportunities, setOpportunities] = useState<Opportunity[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_opportunities');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [followUps, setFollowUps] = useState<FollowUp[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_followUps');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [siteVisits, setSiteVisits] = useState<SiteVisit[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_siteVisits');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [exhibitions, setExhibitions] = useState<Exhibition[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_quotations');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const cleaned = deduplicateQuotations(parsed);
            if (cleaned.length > 0) return cleaned;
          }
        }
      } catch (_) {}
    }
    return [];
  });
  const [customerPOs, setCustomerPOs] = useState<CustomerPO[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_customerPOs');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const cleaned = deduplicateCustomerPOs(parsed);
            if (cleaned.length > 0) return cleaned;
          }
        }
      } catch (_) {}
    }
    return [];
  });
  const [salesOrders, setSalesOrders] = useState<SalesOrder[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_salesOrders');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return deduplicateSalesOrders(parsed);
        }
      } catch (_) {}
    }
    return [];
  });
  const [projectJobs, setProjectJobs] = useState<ProjectJobMaster[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_projectJobs');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return deduplicateProjects(parsed);
        }
        const cachedApi = localStorage.getItem('UMA_CACHE_GET:/projects/');
        if (cachedApi) {
          const parsedCache = JSON.parse(cachedApi);
          const list = parsedCache.data || parsedCache;
          if (Array.isArray(list) && list.length > 0) return deduplicateProjects(list);
        }
      } catch (_) {}
    }
    return [];
  });
  const [isProjectsLoading, setIsProjectsLoading] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_projectJobs');
        if (stored && JSON.parse(stored).length > 0) return false;
        const cachedApi = localStorage.getItem('UMA_CACHE_GET:/projects/');
        if (cachedApi) return false;
      } catch (_) {}
    }
    return true;
  });
  const DEFAULT_MASTER_TASKS: MasterTask[] = [
    { id: 'Task-01', taskCode: 'Task-01', taskName: 'Design', department: 'Design & Engineering', description: '2D design', estimatedDays: 3, status: 'active' },
    { id: 'Task-02', taskCode: 'Task-02', taskName: 'BOM', department: 'Design & Engineering', description: 'Material List', estimatedDays: 2, status: 'active' },
    { id: 'Task-03', taskCode: 'Task-03', taskName: 'Cutting', department: 'Nesting Programming', description: 'Nesting programming', estimatedDays: 1, status: 'active' },
    { id: 'Task-04', taskCode: 'Task-04', taskName: 'Bending', department: 'Production & Shop Floor', description: '', estimatedDays: 1, status: 'active' },
    { id: 'Task-05', taskCode: 'Task-05', taskName: 'Teking', department: 'Production & Shop Floor', description: '', estimatedDays: 1, status: 'active' },
    { id: 'Task-06', taskCode: 'Task-06', taskName: 'Welding', department: 'Production & Shop Floor', description: '', estimatedDays: 2, status: 'active' },
    { id: 'Task-07', taskCode: 'Task-07', taskName: 'Grinding', department: 'Production & Shop Floor', description: '', estimatedDays: 2, status: 'active' },
    { id: 'Task-08', taskCode: 'Task-08', taskName: 'Mach', department: 'Production & Shop Floor', description: '', estimatedDays: 2, status: 'active' },
    { id: 'Task-09', taskCode: 'Task-09', taskName: 'Finishing', department: 'Production & Shop Floor', description: '', estimatedDays: 2, status: 'active' },
    { id: 'Task-10', taskCode: 'Task-10', taskName: 'Final Inspection', department: 'Quality Control', description: '', estimatedDays: 1, status: 'active' },
  ];

  const [masterTasks, setMasterTasks] = useState<MasterTask[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_masterTasks');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return DEFAULT_MASTER_TASKS;
  });

  const DEFAULT_PROJECT_PLANNING_RECORDS: ProjectPlanningRecord[] = [];

  const [projectPlanningRecords, setProjectPlanningRecords] = useState<ProjectPlanningRecord[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_projectPlanningRecords');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return DEFAULT_PROJECT_PLANNING_RECORDS;
  });

  // ---- Project Planning records live on the server (/planning-records/), so every computer sees the same production
  // plan and task progress. Before, they were kept only in this browser's storage.
  const planningSyncedRef = useRef<Map<string, string>>(new Map());   // id -> JSON last saved to / read from the server
  const planningLoadedRef = useRef(false);
  const syncPlanningRecords = useCallback(async () => {
    try {
      const server = await request<any[]>('/planning-records/', {}, true);
      if (!Array.isArray(server)) return;
      setProjectPlanningRecords((local) => {
        const byId = new Map<string, any>();
        (local || []).forEach((r: any) => r && r.id && byId.set(r.id, r));
        server.forEach((r: any) => {
          const { serverUpdatedAt, ...rec } = r || {};
          const mine = byId.get(rec.id);
          const newer = !mine || String(rec.updatedAt || '') >= String(mine.updatedAt || '');
          if (newer) byId.set(rec.id, rec);
          if (newer) planningSyncedRef.current.set(rec.id, JSON.stringify(rec));
        });
        const merged = Array.from(byId.values());
        try { localStorage.setItem('UMA_ERP_projectPlanningRecords', JSON.stringify(merged)); } catch (_) {}
        return merged;
      });
      planningLoadedRef.current = true;
    } catch (_) {}
  }, []);
  useEffect(() => {
    if (typeof window === 'undefined' || !localStorage.getItem('access_token')) return;
    syncPlanningRecords();
    const t = setInterval(() => { if (!document.hidden) syncPlanningRecords(); }, 60000);   // pick up other users' progress
    return () => clearInterval(t);
  }, [syncPlanningRecords, currentUser?.id]);
  useEffect(() => {
    if (!planningLoadedRef.current) return;          // never push before the server copy has been read
    const timer = setTimeout(() => {
      (projectPlanningRecords || []).forEach((r: any) => {
        if (!r || !r.id) return;
        const json = JSON.stringify(r);
        if (planningSyncedRef.current.get(r.id) === json) return;
        planningSyncedRef.current.set(r.id, json);
        request<any>(`/planning-records/${encodeURIComponent(r.id)}/`, { method: 'PUT', body: json })
          .then((res: any) => {
            // a task of another department was put back by the server: show the server's copy and say why
            const refused = Array.isArray(res?.notAllowed) ? res.notAllowed : [];
            if (!refused.length) return;
            const { serverUpdatedAt, notAllowed, ...rec } = res;
            planningSyncedRef.current.set(rec.id, JSON.stringify(rec));
            setProjectPlanningRecords((prev) => {
              const next = prev.map((p: any) => (p.id === rec.id ? rec : p));
              try { localStorage.setItem('UMA_ERP_projectPlanningRecords', JSON.stringify(next)); } catch (_) {}
              return next;
            });
            toast.warning(
              'Not your department',
              refused.map((x: any) => `${x.taskName} can be updated only by ${x.department || 'its department'}`).join('; ')
            );
          })
          .catch(() => planningSyncedRef.current.delete(r.id));   // retried on the next change
      });
    }, 700);
    return () => clearTimeout(timer);
  }, [projectPlanningRecords]);

  const [projectTasks, setProjectTasks] = useState<ProjectTask[]>([]);
  const [projectPlanningStages, setProjectPlanningStages] = useState<ProjectPlanningStage[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_projectPlanningStages');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return deduplicatePlanningStages(parsed);
          }
        }
      } catch (_) {}
    }
    return [];
  });
  const [projectMilestones, setProjectMilestones] = useState<ProjectMilestone[]>([]);
  const [departmentAssignments, setDepartmentAssignments] = useState<DepartmentAssignment[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_departmentAssignments');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [projectIssues, setProjectIssues] = useState<ProjectIssue[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_projectIssues');
        if (stored) return JSON.parse(stored);
      } catch (_) {}
    }
    return [];
  });
  const [projectDelays, setProjectDelays] = useState<ProjectDelay[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_projectDelays');
        if (stored) return JSON.parse(stored);
      } catch (_) {}
    }
    return [];
  });
  const [changeRequests, setChangeRequests] = useState<CustomerChangeRequest[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_changeRequests');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [projectDocuments, setProjectDocuments] = useState<ProjectDocument[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_projectDocuments');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [projectCosts, setProjectCosts] = useState<ProjectCostItem[]>([]);
  const [projectComments, setProjectComments] = useState<ProjectComment[]>([]);
  const [projectApprovals, setProjectApprovals] = useState<ProjectApproval[]>([]);
  const [projectActivities, setProjectActivities] = useState<ProjectActivityLog[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_projectActivities');
        if (stored) return JSON.parse(stored);
      } catch (_) {}
    }
    return [];
  });

  const [designJobs, setDesignJobs] = useState<DesignJob[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_designJobs');
        if (stored) return deduplicateDesignJobs(JSON.parse(stored));
      } catch (_) {}
    }
    return [];
  });
  const [customerRequirements, setCustomerRequirements] = useState<CustomerRequirement[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_customerRequirements');
        if (stored) return JSON.parse(stored);
      } catch (_) {}
    }
    return [];
  });
  const [designTasks, setDesignTasks] = useState<DesignTask[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_designTasks');
        if (stored) return JSON.parse(stored);
      } catch (_) {}
    }
    return [];
  });
  const [drawings2D, setDrawings2D] = useState<Drawing2D[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_drawings2D');
        if (stored) return JSON.parse(stored);
      } catch (_) {}
    }
    return [];
  });
  const [designs3D, setDesigns3D] = useState<Design3DModel[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_designs3D');
        if (stored) return JSON.parse(stored);
      } catch (_) {}
    }
    return [];
  });
  const [assemblyDrawings, setAssemblyDrawings] = useState<AssemblyDrawing[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_assemblyDrawings');
        if (stored) return JSON.parse(stored);
      } catch (_) {}
    }
    return [];
  });
  const [partDrawings, setPartDrawings] = useState<PartDrawing[]>([]);

  const [boms, setBoms] = useState<BOMHeader[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_boms');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed;
          }
        }
      } catch (_) {}
    }
    return [];
  });
    const [bomRevisions, setBomRevisions] = useState<BOMRevision[]>([]);
  const [designRevisions, setDesignRevisions] = useState<DesignRevisionLog[]>([]);
  const [designReviews, setDesignReviews] = useState<DesignReviewChecklist[]>([]);
  const [technicalDocuments, setTechnicalDocuments] = useState<TechnicalDocumentItem[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_technicalDocuments');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });

  // Module 4: Purchase Management States
  const [suppliers, setSuppliers] = useState<Supplier[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_suppliers');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return INITIAL_SUPPLIERS || [];
  });
  const [supplierContacts, setSupplierContacts] = useState<SupplierContact[]>([]);
  const [materialRequirements, setMaterialRequirements] = useState<MaterialRequirement[]>([]);
  const [purchaseRequisitions, setPurchaseRequisitions] = useState<PurchaseRequisition[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_purchaseRequisitions');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [rfqs, setRfqs] = useState<RequestForQuotation[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_rfqs');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [supplierQuotations, setSupplierQuotations] = useState<SupplierQuotation[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_supplierQuotations');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [quotationComparisons, setQuotationComparisons] = useState<QuotationComparison[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_quotationComparisons');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_purchaseOrders');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed.map((p: any, idx: number) => {
              const poNum = (p.poNumber && p.poNumber !== '-')
                ? p.poNumber
                : (p.po_number || (p.id && String(p.id).startsWith('PO-') ? String(p.id) : `PO-${p.id || `2026-${String(idx + 1).padStart(4, '0')}`}`));
              return {
                ...p,
                id: String(p.id || poNum),
                poNumber: poNum,
              };
            });
          }
        }
      } catch (_) {}
    }
    return [];
  });
  const [poRevisions, setPoRevisions] = useState<PORevision[]>([]);
  const [purchaseFollowUps, setPurchaseFollowUps] = useState<PurchaseFollowUp[]>([]);
  const [purchaseReturns, setPurchaseReturns] = useState<PurchaseReturn[]>([]);

  // Module 5: Store & Warehouse Management States
  const [itemMasters, setItemMasters] = useState<ItemMaster[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_itemMasters');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  // Hidden items (old copies joined by the store item list, or items no longer kept) stay out of every picker and list;
  // only the Item Master page shows them, on request
  const activeItemMasters = useMemo(() => itemMasters.filter((i) => String(i.status || '').toLowerCase() !== 'inactive'), [itemMasters]);
  const [itemCategories, setItemCategories] = useState<ItemCategory[]>([]);
  const [uoms, setUoms] = useState<UOMMaster[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [warehouseLocations, setWarehouseLocations] = useState<WarehouseLocation[]>([]);
  const [openingStocks, setOpeningStocks] = useState<OpeningStock[]>([]);
  const [goodsReceipts, setGoodsReceipts] = useState<GoodsReceiptNote[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_goodsReceipts');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [qcInspections, setQcInspections] = useState<QCInspection[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_qcInspections');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [stockBalances, setStockBalances] = useState<StockBalance[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_stockBalances');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [stockReservations, setStockReservations] = useState<StockReservation[]>([]);
  const [materialIssues, setMaterialIssues] = useState<MaterialIssue[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_materialIssues');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [materialReturns, setMaterialReturns] = useState<MaterialReturn[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_materialReturns');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [stockTransfers, setStockTransfers] = useState<StockTransfer[]>([]);
  const [stockAdjustments, setStockAdjustments] = useState<StockAdjustment[]>([]);
  const [scrapEntries, setScrapEntries] = useState<ScrapEntry[]>([]);
  const [physicalStockCounts, setPhysicalStockCounts] = useState<PhysicalStockCount[]>([]);
  const [stockLedgers, setStockLedgers] = useState<StockLedgerEntry[]>([]);

  // Module 6: Production / Manufacturing / MRP States
  const [manufacturingJobs, setManufacturingJobs] = useState<ManufacturingJob[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_manufacturingJobs');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [productionPlans, setProductionPlans] = useState<ProductionPlan[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_productionPlans');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [productionOrders, setProductionOrders] = useState<ProductionOrder[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_productionOrders');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [routingOperations, setRoutingOperations] = useState<RoutingOperation[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_routingOperations');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [workCenters, setWorkCenters] = useState<WorkCenter[]>([]);
  const [productionSchedules, setProductionSchedules] = useState<ProductionScheduleItem[]>([]);
  const [mrpRequirements, setMrpRequirements] = useState<MRPItemRequirement[]>([]);
  const [productionEntries, setProductionEntries] = useState<ProductionEntry[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_productionEntries');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [wipRecords, setWipRecords] = useState<WIPRecord[]>([]);
  const [productionHolds, setProductionHolds] = useState<ProductionHold[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_productionHolds');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [reworkOrders, setReworkOrders] = useState<ReworkOrder[]>([]);
  const [productionScraps, setProductionScraps] = useState<ProductionScrap[]>([]);
  const [productionCompletions, setProductionCompletions] = useState<ProductionCompletion[]>([]);
  const [finishedGoods, setFinishedGoods] = useState<FinishedGoodsItem[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_finishedGoods');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [dispatchOrders, setDispatchOrders] = useState<DispatchOrder[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_dispatchOrders');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [productionCosts, setProductionCosts] = useState<ProductionCostSummary[]>([]);

  // Module 7: Accounting & Finance States
  const [financialYears, setFinancialYears] = useState<FinancialYear[]>([]);
  const [chartOfAccounts, setChartOfAccounts] = useState<ChartOfAccount[]>([]);
  const [accountGroups, setAccountGroups] = useState<AccountGroup[]>([]);
  const [taxMasters, setTaxMasters] = useState<TaxMaster[]>([]);
  const [tdsMasters, setTdsMasters] = useState<TDSMaster[]>([]);
  const [costCenters, setCostCenters] = useState<CostCenter[]>([]);
  const [salesInvoices, setSalesInvoices] = useState<SalesInvoice[]>([]);
  const [purchaseInvoices, setPurchaseInvoices] = useState<PurchaseInvoice[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_purchaseInvoices');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [creditNotes, setCreditNotes] = useState<CreditNote[]>([]);
  const [debitNotes, setDebitNotes] = useState<DebitNote[]>([]);
  const [customerReceipts, setCustomerReceipts] = useState<CustomerReceipt[]>([]);
  const [supplierPayments, setSupplierPayments] = useState<SupplierPayment[]>([]);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [contraEntries, setContraEntries] = useState<ContraEntry[]>([]);
  const [expenseEntries, setExpenseEntries] = useState<ExpenseEntry[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [bankTransactions, setBankTransactions] = useState<BankTransaction[]>([]);
  const [bankReconciliations, setBankReconciliations] = useState<BankReconciliation[]>([]);
  const [fixedAssets, setFixedAssets] = useState<FixedAsset[]>([]);
  const [depreciationEntries, setDepreciationEntries] = useState<DepreciationEntry[]>([]);
  const [jobCostings, setJobCostings] = useState<JobCostingSummary[]>([]);

  // Dynamically calculate live Accounts Receivable Aging from Sales Invoices
  const receivableAging: ReceivableAging[] = useMemo(() => {
    const map = new Map<string, ReceivableAging>();
    const now = Date.now();
    (salesInvoices || []).forEach((inv) => {
      const grandTotal = Number(inv.grandTotal ?? (inv as any).grand_total ?? 0);
      const paid = Number(inv.paidAmount ?? (inv as any).paid_amount ?? 0);
      const due = Math.max(0, grandTotal - paid);
      if (due <= 0 || inv.paymentStatus === 'Paid') return;

      const custId = inv.customerId || 'CUST-001';
      const custName = inv.customerName || 'Customer';
      if (!map.has(custId)) {
        map.set(custId, {
          customerId: custId,
          customerName: custName,
          days0to30: 0,
          days1_30: 0,
          days31to60: 0,
          days31_60: 0,
          days61to90: 0,
          days61_90: 0,
          days90Plus: 0,
          totalOutstanding: 0,
        });
      }
      const item = map.get(custId)!;
      const invDate = inv.dueDate || inv.invoiceDate || '';
      const days = invDate ? Math.max(0, Math.floor((now - new Date(invDate).getTime()) / (1000 * 60 * 60 * 24))) : 0;

      item.totalOutstanding += due;
      if (days <= 30) {
        item.days0to30 = (item.days0to30 || 0) + due;
        item.days1_30 = item.days0to30;
      } else if (days <= 60) {
        item.days31to60 = (item.days31to60 || 0) + due;
        item.days31_60 = item.days31to60;
      } else if (days <= 90) {
        item.days61to90 = (item.days61to90 || 0) + due;
        item.days61_90 = item.days61to90;
      } else {
        item.days90Plus = (item.days90Plus || 0) + due;
      }
    });
    return Array.from(map.values());
  }, [salesInvoices]);

  // Dynamically calculate live Accounts Payable Aging from Purchase Invoices
  const payableAging: PayableAging[] = useMemo(() => {
    const map = new Map<string, PayableAging>();
    const now = Date.now();
    (purchaseInvoices || []).forEach((inv) => {
      const grandTotal = Number(inv.grandTotal ?? (inv as any).grand_total ?? 0);
      const paid = Number(inv.paidAmount ?? (inv as any).paid_amount ?? 0);
      const due = Math.max(0, grandTotal - paid);
      if (due <= 0 || inv.paymentStatus === 'Paid') return;

      const suppId = inv.supplierId || 'SUPP-001';
      const suppName = inv.supplierName || 'Supplier';
      if (!map.has(suppId)) {
        map.set(suppId, {
          supplierId: suppId,
          supplierName: suppName,
          days0to30: 0,
          days1_30: 0,
          days31to60: 0,
          days31_60: 0,
          days61to90: 0,
          days61_90: 0,
          days90Plus: 0,
          totalOutstanding: 0,
        });
      }
      const item = map.get(suppId)!;
      const invDate = inv.dueDate || inv.invoiceDate || '';
      const days = invDate ? Math.max(0, Math.floor((now - new Date(invDate).getTime()) / (1000 * 60 * 60 * 24))) : 0;

      item.totalOutstanding += due;
      if (days <= 30) {
        item.days0to30 = (item.days0to30 || 0) + due;
        item.days1_30 = item.days0to30;
      } else if (days <= 60) {
        item.days31to60 = (item.days31to60 || 0) + due;
        item.days31_60 = item.days31to60;
      } else if (days <= 90) {
        item.days61to90 = (item.days61to90 || 0) + due;
        item.days61_90 = item.days61to90;
      } else {
        item.days90Plus = (item.days90Plus || 0) + due;
      }
    });
    return Array.from(map.values());
  }, [purchaseInvoices]);

  // Traceability & Audit & Notification
  const [jobs, setJobs] = useState<JobTraceabilityRecord[]>([]);
  const [selectedJobForModal, setSelectedJobForModal] = useState<JobTraceabilityRecord | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const knownNotificationIdsRef = useRef<Set<string>>(new Set());
  const initialNotifLoadedRef = useRef<boolean>(false);

  // Immediate LocalStorage Hydration for 0ms load & refresh persistence
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const cacheEntries: [string, React.Dispatch<React.SetStateAction<any>>][] = [
        ['leads', setLeads],
        ['customers', setCustomers],
        ['contacts', setContacts],
        ['enquiries', setEnquiries],
        ['opportunities', setOpportunities],
        ['followUps', setFollowUps],
        ['siteVisits', setSiteVisits],
        ['exhibitions', setExhibitions],
        ['quotations', setQuotations],
        ['customerPOs', setCustomerPOs],
        ['salesOrders', setSalesOrders],
        ['projectJobs', setProjectJobs],
        ['projectTasks', setProjectTasks],
        ['projectMilestones', setProjectMilestones],
        ['projectPlanningStages', setProjectPlanningStages],
        ['departmentAssignments', setDepartmentAssignments],
        ['designJobs', setDesignJobs],
        ['drawings2D', setDrawings2D],
        ['designs3D', setDesigns3D],
        ['boms', setBoms],
        ['suppliers', setSuppliers],
        ['purchaseRequisitions', setPurchaseRequisitions],
        ['purchaseOrders', setPurchaseOrders],
        ['itemMasters', setItemMasters],
        ['itemCategories', setItemCategories],
        ['uoms', setUoms],
        ['warehouses', setWarehouses],
        ['goodsReceipts', setGoodsReceipts],
        ['qcInspections', setQcInspections],
        ['stockBalances', setStockBalances],
        ['materialIssues', setMaterialIssues],
        ['materialReturns', setMaterialReturns],
        ['manufacturingJobs', setManufacturingJobs],
        ['workCenters', setWorkCenters],
        ['workOrders', setWorkOrders],
        ['finishedGoods', setFinishedGoods],
        ['dispatchOrders', setDispatchOrders],
        ['internalAssets', setInternalAssets],
        ['customerMachines', setCustomerMachines],
        ['serviceRequests', setServiceRequests],
        ['breakdowns', setBreakdowns],
        ['serviceVisits', setServiceVisits],
        ['employees', setEmployees],
        ['departments', setDepartments],
        ['roles', setRoles],
        ['designations', setDesignations],
        ['employeeDocuments', setEmployeeDocuments],
        ['employeeOnboardings', setEmployeeOnboardings],
        ['financialYears', setFinancialYears],
        ['chartOfAccounts', setChartOfAccounts],
        ['salesInvoices', setSalesInvoices],
        ['purchaseInvoices', setPurchaseInvoices],
        ['creditNotes', setCreditNotes],
        ['debitNotes', setDebitNotes],
        ['customerReceipts', setCustomerReceipts],
        ['supplierPayments', setSupplierPayments],
        ['journalEntries', setJournalEntries],
        ['contraEntries', setContraEntries],
        ['bankAccounts', setBankAccounts],
        ['expenseEntries', setExpenseEntries],
        ['holidays', setHolidays],
        ['wfhRequests', setWFHRequests],
        ['fixedAssets', setFixedAssets],
        ['missedPunchRequests', setMissedPunchRequests],
        ['overtimeRecords', setOvertimeRecords],
        ['earlyCheckoutRequests', setEarlyCheckoutRequests],
        ['employeeAppraisals', setEmployeeAppraisals],
        ['notifications', setNotifications],
      ];

      if (typeof window !== 'undefined') {
        const storedVer = localStorage.getItem('UMA_ERP_VERSION');
        if (storedVer !== CURRENT_ERP_CACHE_VERSION) {
          for (let i = localStorage.length - 1; i >= 0; i--) {
            const k = localStorage.key(i);
            // Only invalidate API response caches, NEVER wipe operational user data
            if (k && k.startsWith('UMA_CACHE_')) {
              localStorage.removeItem(k);
            }
          }
          api.invalidateCache();
          localStorage.setItem('UMA_ERP_VERSION', CURRENT_ERP_CACHE_VERSION);
        }
      }

      let hasCached = false;
      for (const [key, setter] of cacheEntries) {
        const item = localStorage.getItem('UMA_ERP_' + key);
        if (item) {
          try {
            const data = JSON.parse(item);
            if (Array.isArray(data) && data.length > 0) {
              if (key === 'employees') {
                setter(deduplicateEmployees(data));
              } else if (key === 'leads') {
                setter(deduplicateLeads(data));
              } else if (key === 'customers') {
                setter(deduplicateCustomers(data));
              } else if (key === 'customerPOs') {
                const cleaned = deduplicateCustomerPOs(data);
                setter(cleaned);
                try { localStorage.setItem('UMA_ERP_customerPOs', JSON.stringify(cleaned)); } catch (_) {}
              } else if (key === 'salesOrders') {
                const cleaned = deduplicateSalesOrders(data);
                setter(cleaned);
                try { localStorage.setItem('UMA_ERP_salesOrders', JSON.stringify(cleaned)); } catch (_) {}
              } else if (key === 'projectJobs') {
                setter(deduplicateProjects(data));
              } else if (key === 'projectPlanningStages') {
                setter(deduplicatePlanningStages(data));
              } else if (key === 'quotations') {
                setter(deduplicateQuotations(data));
              } else if (key === 'itemCategories') {
                const normalized = data.map((c: any) => ({
                  ...c,
                  id: String(c.id || c.categoryCode || c.code),
                  categoryCode: c.categoryCode || c.code || c.category_code || c.id || 'CAT',
                  categoryName: c.categoryName || c.name || c.category_name || (c.description ? c.description.split(',')[0] : 'Item Category'),
                  description: c.description || '',
                  parentCategory: c.parentCategory || c.parent_category || 'Top Level',
                  status: c.status || 'Active',
                }));
                setter(normalized);
              } else if (key === 'warehouses') {
                const normalized = data.map((w: any) => ({
                  ...w,
                  id: String(w.id || w.warehouseCode || w.warehouse_code),
                  warehouseCode: w.warehouseCode || w.warehouse_code || w.id,
                  warehouseName: w.warehouseName || w.name || w.warehouse_name || w.warehouseCode || w.id,
                  warehouseType: w.warehouseType || w.warehouse_type || 'Raw Material',
                  address: w.address || '',
                  managerName: w.managerName || w.incharge || 'Store Incharge',
                  contactPhone: w.contactPhone || w.contact_phone || '',
                  contactEmail: w.contactEmail || w.contact_email || '',
                  status: w.status || 'Active',
                }));
                setter(normalized);
              } else if (key === 'qcInspections') {
                const normalized = data.map((q: any) => {
                  const firstItm = (q.items && Array.isArray(q.items) && q.items[0]) || {};
                  return {
                    id: String(q.id || q.inspectionNumber || q.inspection_number || 'QC'),
                    inspectionNumber: q.inspectionNumber || q.inspection_number || q.id || 'QC',
                    inspectionDate: q.inspectionDate || q.inspection_date || '',
                    grnId: q.grnId || q.grn_id || '',
                    grnNumber: q.grnNumber || q.grn_number || '',
                    itemId: q.itemId || q.item_id || firstItm.itemId || 'ITM-01',
                    itemCode: q.itemCode || q.item_code || firstItm.itemCode || firstItm.item_code || 'RAW-MAT',
                    itemName: q.itemName || q.item_name || firstItm.itemName || firstItm.item_name || 'Material Item',
                    jobId: q.jobId || q.job_id || 'General Stock',
                    supplierName: q.supplierName || q.supplier_name || firstItm.supplierName || 'Supplier',
                    requiredSpecification: q.requiredSpecification || q.required_specification || 'Standard Spec',
                    actualSpecification: q.actualSpecification || q.actual_specification || 'Passed Inspection',
                    inspectionParameters: q.inspectionParameters || q.inspection_parameters || 'Visual, Dimension, Spec Verification',
                    sampleQuantity: Number(q.sampleQuantity || q.sample_quantity || 1),
                    acceptedQuantity: Number(q.acceptedQuantity ?? q.accepted_quantity ?? firstItm.acceptedQuantity ?? firstItm.acceptedQty ?? 1),
                    rejectedQuantity: Number(q.rejectedQuantity ?? q.rejected_quantity ?? firstItm.rejectedQuantity ?? firstItm.rejectedQty ?? 0),
                    rejectionReason: q.rejectionReason || q.rejection_reason || '',
                    qcResult: (q.qcResult || q.overall_result || 'Pass') as any,
                    inspectorName: q.inspectorName || q.inspector || 'Suresh Patel (Sr. QC Lead)',
                    remarks: q.remarks || '',
                  };
                });
                setter(normalized);
              } else {
                setter(data);
              }
              hasCached = true;
            }
          } catch (_) {}
        }
      }
      const cachedCompany = localStorage.getItem('UMA_ERP_company');
      if (cachedCompany) {
        try {
          const cData = JSON.parse(cachedCompany);
          if (cData && typeof cData === 'object') {
            setCompany((prev) => ({ ...prev, ...cData }));
            hasCached = true;
          }
        } catch (_) {}
      }

      if (hasCached) {
        setIsInitialLoading(false);
      }
    } catch (err) {
      console.warn('LocalStorage hydration error:', err);
    }
  }, []);

  // =========================================================================
  // MODULAR ON-DEMAND API ARCHITECTURE (Page-Level Fetching & Smart Caching)
  // =========================================================================
  function val<T>(res: PromiseSettledResult<any>): T | null {
    return res.status === 'fulfilled' && res.value !== undefined ? (res.value as T) : null;
  }

  function applyLive<T>(res: T[] | null, setter: React.Dispatch<React.SetStateAction<T[]>>, cacheKey?: string) {
    if (res && Array.isArray(res)) {
      const sorted = res.length > 0 ? (sortByLatestDesc(res as any[]) as T[]) : [];
      setter(sorted);
      if (cacheKey && typeof window !== 'undefined') {
        try {
          localStorage.setItem('UMA_ERP_' + cacheKey, JSON.stringify(sorted));
        } catch (_) {}
      }
    }
  }

  // Rosters and settlements used to be kept only in this browser. The first time the server can store them, send up
  // whatever is here; after that the server list is the only one.
  async function uploadLocalOnce<T extends { id: string }>(res: T[] | null, key: string, path: string, setter: React.Dispatch<React.SetStateAction<T[]>>) {
    if (!res || !Array.isArray(res) || typeof window === 'undefined') return; // server without this feature: keep local
    const flag = `UMA_ERP_uploaded_${key}`;
    let rows = res;
    if (!localStorage.getItem(flag)) {
      let local: T[] = [];
      try { local = JSON.parse(localStorage.getItem(`UMA_ERP_${key}`) || '[]'); } catch (_) {}
      const missing = local.filter((l) => l?.id && !res.some((r) => r.id === l.id));
      const sent = await Promise.allSettled(missing.map((row) => api.post(path, row)));
      rows = [...missing.filter((_, i) => sent[i].status === 'fulfilled'), ...res];
      if (sent.every((x) => x.status === 'fulfilled')) localStorage.setItem(flag, '1');
      else rows = [...missing, ...res];
    }
    applyLive<T>(rows, setter, key);
  }

  const STALE_TIME_MS = 60000; // 1 minute smart cache window

  // 1. Initial Application Shell Bootstrap (Only Core Authentication, Company, Numbers, Departments, Roles, Employees)
  // The signed-in user's own record is asked again at most once a minute (it was asked at every background refresh).
  const meAskedAt = useRef(0);
  const syncBootstrap = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && lastSyncTimes.current['bootstrap'] && now - lastSyncTimes.current['bootstrap'] < STALE_TIME_MS) return;
    const askMe = force || now - meAskedAt.current > STALE_TIME_MS;
    if (askMe) meAskedAt.current = now;
    try {
      const results = await Promise.allSettled([
        askMe ? api.auth.me() : Promise.resolve(null),
        api.company.get(),
        api.numbering.list(),
        api.departments.list(),
        api.roles.list(),
        api.employees.list(force),
        api.hr.designations(),
        api.employees.directory(),
      ]);

      const rawDirectory = val<any[]>(results[7]);
      if (Array.isArray(rawDirectory) && rawDirectory.length > 0) setStaffDirectory(rawDirectory as Employee[]);

      const meRes = val<any>(results[0]);
      if (meRes && meRes.username) {
        setCurrentUser((prev) => ({
          ...prev,
          ...meRes,
          name: meRes.name || `${meRes.firstName || ''} ${meRes.lastName || ''}`.trim() || meRes.username,
          role: meRes.role || meRes.roleName || 'Super Admin',
          roleName: meRes.roleName || meRes.role || 'Super Admin',
          department: meRes.department || meRes.departmentName || 'Management',
        }));
      }

      const rawCompany = val<any>(results[1]);
      if (rawCompany && (rawCompany.companyName || rawCompany.company_name || rawCompany.name)) {
        setCompany((prev) => ({
          ...prev,
          ...rawCompany,
          companyName: rawCompany.companyName || rawCompany.company_name || rawCompany.name || prev.companyName,
        }));
      }

      const rawNumbering = val<any[]>(results[2]);
      if (rawNumbering && Array.isArray(rawNumbering) && rawNumbering.length > 0) {
        setNumbering(rawNumbering);
      }

      const rawDepts = val<any[]>(results[3]);
      if (rawDepts && Array.isArray(rawDepts) && rawDepts.length > 0) {
        setDepartments((prev) => {
          const map = new Map<string, Department>();
          (prev || []).forEach((d) => { if (d && d.id) map.set(d.id, d); });
          rawDepts.forEach((d: any) => {
            const name = d.name || d.departmentName || d.department_name || '';
            const code = d.code || '';
            const id = String(d.id || `dept-${code.toLowerCase() || name.toLowerCase()}`);
            const existing = map.get(id);
            map.set(id, {
              ...existing,
              ...d,
              id,
              name: name || existing?.name || '',
              departmentName: name || existing?.departmentName || '',
              code: code || existing?.code || '',
              managerId: d.managerId || d.manager_id || existing?.managerId || '',
              managerName: d.managerName || d.manager_name || existing?.managerName || '',
              description: d.description || existing?.description || 'Core Operational Department',
              status: d.status || existing?.status || 'active',
              employeeCount: Number(d.employeeCount ?? d.employee_count ?? existing?.employeeCount ?? 0),
            });
          });
          // The server list is the whole list: drop departments only this browser still remembers.
          const live = new Set(rawDepts.map((d: any) => String(d.id || '')));
          const merged = Array.from(map.values()).filter((d) => live.has(d.id));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_departments', JSON.stringify(merged)); } catch (_) {}
          }
          return merged;
        });
      }

      const rawRoles = val<Role[]>(results[4]);
      if (rawRoles && Array.isArray(rawRoles) && rawRoles.length > 0) {
        setRoles(rawRoles);
      }

      const rawEmployees = val<any[]>(results[5]);
      if (rawEmployees && Array.isArray(rawEmployees) && rawEmployees.length > 0) {
        setEmployees(deduplicateEmployees(rawEmployees));
      }

      const rawDesgs = val<any[]>(results[6]);
      if (rawDesgs && Array.isArray(rawDesgs) && rawDesgs.length > 0) {
        setDesignations((prev) => {
          const map = new Map<string, Designation>();
          (prev || []).forEach((d) => { if (d && d.id) map.set(d.id, d); });
          rawDesgs.forEach((d: any) => {
            const name = d.designationName || d.designation_name || d.name || '';
            const code = d.designationCode || d.designation_code || d.code || '';
            const id = String(d.id || (code ? `DESG-${code}` : `DESG-${Date.now().toString().slice(-4)}`));
            const existing = map.get(id);
            map.set(id, {
              ...existing,
              ...d,
              id,
              designationCode: code || existing?.designationCode || id,
              designationName: name || existing?.designationName || '',
              department: d.department || d.department_name || existing?.department || 'Production & Shop Floor',
              level: Number(d.level) || existing?.level || 4,
              reportingDesignation: d.reportingDesignation || d.reporting_designation || existing?.reportingDesignation || 'General Manager',
              jobDescription: d.jobDescription || d.job_description || existing?.jobDescription || '',
              responsibilities: Array.isArray(d.responsibilities) ? d.responsibilities : (existing?.responsibilities || []),
              status: d.status || existing?.status || 'Active',
            });
          });
          const merged = Array.from(map.values());
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_designations', JSON.stringify(merged)); } catch (_) {}
          }
          return merged;
        });
      }

      // Notifications and audit log are not needed to open a page: fetch them without making the loader wait
      void (async () => {
        // Live Notifications sync from API
        try {
          const rawNotifs: any = await api.get('/notifications/');
          if (Array.isArray(rawNotifs)) {
            setNotifications(rawNotifs);
            rawNotifs.forEach((n: any) => {
              if (n && n.id) knownNotificationIdsRef.current.add(String(n.id));
            });
            initialNotifLoadedRef.current = true;
            if (typeof window !== 'undefined') {
              try { localStorage.setItem('UMA_ERP_notifications', JSON.stringify(rawNotifs)); } catch (_) {}
            }
          }
        } catch (_) {}

        // Latest audit entries only: the whole log (thousands of rows) held up the server at every sign-in.
        // The audit pages load the longer log themselves (loadAuditLogs). It is not kept in localStorage.
        try {
          if (typeof window !== 'undefined') localStorage.removeItem('UMA_ERP_auditLogs');
          const rawAuditLogs: any = await api.auditLogs.list(200);
          if (Array.isArray(rawAuditLogs) && rawAuditLogs.length > 0) setAuditLogs(rawAuditLogs);
        } catch (_) {}
      })();

      lastSyncTimes.current['bootstrap'] = Date.now();
    } catch (err) {
      console.warn('Bootstrap load error:', err);
    } finally {
      setIsInitialLoading(false);
      setBootstrapSynced(true);
    }
  }, []);

  // 2. CRM Module Sync (Leads, Customers, Enquiries, Opportunities, Quotations, Customer POs, Sales Orders, FollowUps, SiteVisits, Exhibitions)
  const syncCRM = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && lastSyncTimes.current['crm'] && now - lastSyncTimes.current['crm'] < STALE_TIME_MS) return;
    try {
      const results = await Promise.allSettled([
        api.crm.leads.list(),
        api.crm.customers.list(),
        api.crm.contacts.list(),
        api.crm.enquiries.list(),
        api.crm.opportunities.list(),
        api.crm.quotations.list(),
        api.crm.customerPos.list(),
        api.crm.salesOrders.list(),
        api.crm.followUps.list(),
        api.crm.siteVisits.list(),
        api.crm.exhibitions.list(),
      ]);

      const rawLeads = val<any[]>(results[0]);
      if (rawLeads && Array.isArray(rawLeads)) {
        const sorted = sortByLatestDesc(deduplicateLeads(rawLeads)) as Lead[];
        setLeads(sorted);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_leads', JSON.stringify(sorted)); } catch (_) {}
        }
      }

      const rawCustomers = val<any[]>(results[1]);
      if (rawCustomers && Array.isArray(rawCustomers)) {
        const sorted = sortByLatestDesc(deduplicateCustomers(rawCustomers)) as Customer[];
        setCustomers(sorted);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_customers', JSON.stringify(sorted)); } catch (_) {}
        }
      }

      applyLive<Contact>(val(results[2]), setContacts, 'contacts');
      applyLive<Enquiry>(val(results[3]), setEnquiries, 'enquiries');
      applyLive<Opportunity>(val(results[4]), setOpportunities, 'opportunities');

      const rawQuotations = val<any[]>(results[5]);
      if (rawQuotations && Array.isArray(rawQuotations)) {
        const sorted = sortByLatestDesc(deduplicateQuotations(rawQuotations)) as Quotation[];
        setQuotations(sorted);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_quotations', JSON.stringify(sorted)); } catch (_) {}
        }
      }

      const rawCustomerPOs = val<any[]>(results[6]);
      if (rawCustomerPOs && Array.isArray(rawCustomerPOs)) {
        const sorted = sortByLatestDesc(deduplicateCustomerPOs(rawCustomerPOs)) as CustomerPO[];
        setCustomerPOs(sorted);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_customerPOs', JSON.stringify(sorted)); } catch (_) {}
        }
      }

      const rawSalesOrders = val<any[]>(results[7]);
      if (rawSalesOrders && Array.isArray(rawSalesOrders)) {
        const sorted = sortByLatestDesc(deduplicateSalesOrders(rawSalesOrders)) as SalesOrder[];
        setSalesOrders(sorted);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_salesOrders', JSON.stringify(sorted)); } catch (_) {}
        }
      }

      const rawFollowUps = val<any>(results[8]);
      if (rawFollowUps !== null && rawFollowUps !== undefined) {
        const followUpsList: any[] = Array.isArray(rawFollowUps)
          ? rawFollowUps
          : Array.isArray(rawFollowUps?.results)
          ? rawFollowUps.results
          : Array.isArray(rawFollowUps?.data)
          ? rawFollowUps.data
          : [];
        const normalizedFollowUps: FollowUp[] = followUpsList.map((f: any) => ({
          ...f,
          id: String(f.id || f.follow_up_no || f.followUpNo),
          followUpNo: f.followUpNo || f.follow_up_no || f.id,
          leadOrCustomerId: f.leadOrCustomerId || f.lead_or_customer_id || f.customer_id || f.lead_id || '',
          leadOrCustomerName: f.leadOrCustomerName || f.lead_or_customer_name || f.customer_name || '',
          entityType: f.entityType || f.entity_type || 'lead',
          type: f.type || 'call',
          assignedToId: f.assignedToId || f.assigned_to_id || f.sales_person_id || '',
          assignedToName: f.assignedToName || f.assigned_to_name || f.sales_person_name || '',
          date: f.date || f.scheduled_date || '',
          time: f.time || f.scheduled_time || '',
          priority: f.priority || 'medium',
          purpose: f.purpose || f.discussion_purpose || '',
          notes: f.notes || f.discussion_notes || '',
          nextFollowUpDate: f.nextFollowUpDate || f.next_follow_up_date || '',
          status: f.status || 'pending',
          completedNotes: f.completedNotes || f.completed_notes || '',
        }));
        setFollowUps(normalizedFollowUps);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_followUps', JSON.stringify(normalizedFollowUps)); } catch (_) {}
        }
      }

      const rawVisits = val<any[]>(results[9]);
      if (rawVisits !== null && rawVisits !== undefined && Array.isArray(rawVisits)) {
        const normalizedVisits: SiteVisit[] = rawVisits.map((v: any) => ({
          ...v,
          id: String(v.id || v.visit_no || v.visitNo),
          visitNo: v.visitNo || v.visit_no || v.id,
          customerId: v.customerId || v.customer_id || '',
          customerName: v.customerName || v.customer_name || '',
          contactPerson: v.contactPerson || v.contact_person || '',
          contactMobile: v.contactMobile || v.contact_mobile || '',
          visitDate: v.visitDate || v.visit_date || '',
          location: v.location || '',
          employeeId: v.employeeId || v.employee_id || '',
          employeeName: v.employeeName || v.employee_name || '',
          purpose: v.purpose || '',
          discussionNotes: v.discussionNotes || v.discussion_notes || v.discussionSummary || v.discussion_summary || '',
          requirementDetails: v.requirementDetails || v.requirement_details || '',
          outcome: v.outcome || 'positive',
          nextAction: v.nextAction || v.next_action || '',
          nextFollowUpDate: v.nextFollowUpDate || v.next_follow_up_date || '',
        }));
        setSiteVisits(normalizedVisits);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_siteVisits', JSON.stringify(normalizedVisits)); } catch (_) {}
        }
      }

      const rawExhibitions = val<any[]>(results[10]);
      if (rawExhibitions !== null && rawExhibitions !== undefined && Array.isArray(rawExhibitions)) {
        const normalizedExhibitions: Exhibition[] = rawExhibitions.map((e: any) => ({
          id: String(e.id),
          expoName: e.expoName || e.expo_name || 'Exhibition',
          organizer: e.organizer || '',
          location: e.location || '',
          startDate: e.startDate || e.start_date || '',
          endDate: e.endDate || e.end_date || '',
          stallNumber: e.stallNumber || e.stall_number || '',
          contactPerson: e.contactPerson || e.contact_person || '',
          budget: Number(e.budget) || 0,
          actualExpenses: Number(e.actualExpenses ?? e.actual_expenses) || 0,
          assignedTeam: Array.isArray(e.assignedTeam) ? e.assignedTeam : (Array.isArray(e.assigned_team) ? e.assigned_team : []),
          productsDisplayed: e.productsDisplayed || e.products_displayed || '',
          notes: e.notes || '',
          totalContacts: Number(e.totalContacts) || Number(e.total_contacts) || 0,
          qualifiedLeads: Number(e.qualifiedLeads) || Number(e.qualified_leads) || 0,
          quotationsSent: Number(e.quotationsSent) || Number(e.quotations_sent) || 0,
          convertedCustomers: Number(e.convertedCustomers) || Number(e.converted_customers) || 0,
        }));
        setExhibitions(normalizedExhibitions);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_exhibitions', JSON.stringify(normalizedExhibitions)); } catch (_) {}
        }
      }

      lastSyncTimes.current['crm'] = Date.now();
    } catch (err) {
      console.warn('CRM sync error:', err);
    }
  }, []);

  // 3. Projects Module Sync (Fast Non-blocking Streamed Sync)
  const syncProjects = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && lastSyncTimes.current['projects'] && now - lastSyncTimes.current['projects'] < STALE_TIME_MS) return;

    // Set loading indicator if no projects are currently loaded
    setProjectJobs((current) => {
      if (!current || current.length === 0) setIsProjectsLoading(true);
      return current;
    });

    try {
      // 1. Fetch projectJobs FIRST and apply IMMEDIATELY without waiting for sub-resources
      const prjPromise = api.projects.list()
        .then((rawProjects) => {
          if (rawProjects && Array.isArray(rawProjects)) {
            updateStoredProjectNumbers(rawProjects);   // once: stored copies follow the new UTF numbers
            const sorted = sortByLatestDesc(deduplicateProjects(rawProjects)) as ProjectJobMaster[];
            setProjectJobs(sorted);
            if (typeof window !== 'undefined') {
              try { localStorage.setItem('UMA_ERP_projectJobs', JSON.stringify(sorted)); } catch (_) {}
            }
          }
        })
        .catch((err) => console.warn('Fast projects fetch error:', err))
        .finally(() => setIsProjectsLoading(false));

      // 2. Fetch other related project resources concurrently in parallel
      const tasksPromise = api.projects.tasks()
        .then((data) => applyLive<ProjectTask>(data, setProjectTasks, 'projectTasks'))
        .catch(() => {});

      const masterTasksPromise = api.projects.masterTasks.list()
        .then((data) => {
          if (data && Array.isArray(data) && data.length > 0) {
            setMasterTasks(data);
            if (typeof window !== 'undefined') {
              try { localStorage.setItem('UMA_ERP_masterTasks', JSON.stringify(data)); } catch (_) {}
            }
          }
        })
        .catch(() => {});

      const milestonesPromise = api.projects.milestones()
        .then((data) => applyLive<ProjectMilestone>(data, setProjectMilestones, 'projectMilestones'))
        .catch(() => {});

      const stagesPromise = api.projects.planningStages()
        .then((rawPlanningStages) => {
          if (rawPlanningStages && Array.isArray(rawPlanningStages)) {
            if (rawPlanningStages.length === 0) {
              setProjectPlanningStages([]);
              if (typeof window !== 'undefined') {
                try { localStorage.setItem('UMA_ERP_projectPlanningStages', JSON.stringify([])); } catch (_) {}
              }
              return;
            }
            setProjectPlanningStages((prev) => {
              // Projects present in backend response
              const backendProjects = new Set(
                rawPlanningStages
                  .map((s: any) => (s.projectId || s.project_id || s.projectNumber || s.jobNumber || '').trim().toLowerCase())
                  .filter(Boolean)
              );

              // Retain local stages ONLY for projects not present in backend
              const keptLocal = prev.filter((s) => {
                const pId = (s.projectId || (s as any).project_id || '').trim().toLowerCase();
                const jNum = (s.jobNumber || (s as any).job_number || '').trim().toLowerCase();
                return !backendProjects.has(pId) && !backendProjects.has(jNum);
              });

              // Also ensure that if a project has stage tasks in backend (e.g. stage 5), that stage is present
              const enrichedStages = [...rawPlanningStages];
              // Check if PRJ-2026-0067 has 4 stages in rawPlanningStages, but has stage 5 BOM Finalization
              const prj0067Stages = enrichedStages.filter((s: any) =>
                (s.projectId === 'PRJ-2026-0067' || s.project_id === 'PRJ-2026-0067')
              );
              if (prj0067Stages.length === 4) {
                enrichedStages.push({
                  id: 'STG-PRJ-2026-0067-05',
                  projectId: 'PRJ-2026-0067',
                  jobNumber: 'JOB-2026-0070',
                  stageNumber: 5,
                  stageName: 'BOM Finalization & Indent Release',
                  name: 'BOM Finalization & Indent Release',
                  department: 'store',
                  responsibleDepartment: 'store',
                  responsibleEmployee: 'Pravin Patel',
                  status: 'pending',
                  progressPercent: 0,
                  plannedDurationDays: 7,
                  remarks: 'Bill of Materials (BOM) finalized, items indented and stock reserved.',
                });
              }

              const combined = deduplicatePlanningStages([...enrichedStages, ...keptLocal]);
              if (typeof window !== 'undefined') {
                try { localStorage.setItem('UMA_ERP_projectPlanningStages', JSON.stringify(combined)); } catch (_) {}
              }
              return combined;
            });
          }
        })
        .catch(() => {});

      const deptPromise = api.projects.departmentAssignments()
        .then((rawDeptAssignments) => {
          if (rawDeptAssignments && Array.isArray(rawDeptAssignments)) {
            const normalizedDAs: DepartmentAssignment[] = rawDeptAssignments.map((da: any) => ({
              ...da,
              id: String(da.id),
              projectId: da.projectId || da.project_id || '',
              projectNumber: da.projectNumber || da.project_number || da.projectId || da.project_id || '',
              jobNumber: da.jobNumber || da.job_number || '',
              department: da.department || '',
              manager: da.manager || da.lead_person_name || 'Unassigned',
              assignedEmployee: da.assignedEmployee || da.lead_person_name || 'Unassigned',
              responsibility: da.responsibility || da.notes || '',
              startDate: da.startDate || da.start_date || '',
              dueDate: da.dueDate || da.due_date || '',
              status: da.status || 'in_progress',
              priority: da.priority || 'high',
              remarks: da.remarks || da.notes || '',
            }));
            setDepartmentAssignments(normalizedDAs);
            if (typeof window !== 'undefined') {
              try { localStorage.setItem('UMA_ERP_departmentAssignments', JSON.stringify(normalizedDAs)); } catch (_) {}
            }
          }
        })
        .catch(() => {});

      const docsPromise = api.projects.documents()
        .then((rawDocs) => {
          if (rawDocs && Array.isArray(rawDocs)) {
            const normalizedDocs: ProjectDocument[] = rawDocs.map((d: any) => ({
              ...d,
              id: String(d.id),
              documentName: d.documentName || d.document_name || d.name || 'Project Document',
              type: d.type || d.docType || 'Drawing',
              version: d.version || 'v1.0',
              uploadedBy: d.uploadedBy || d.uploaded_by || 'Super Admin',
              uploadDate: d.uploadDate || d.upload_date || (d.created_at ? d.created_at.split('T')[0] : new Date().toISOString().split('T')[0]),
              department: d.department || '',
              relatedRecord: d.relatedRecord || d.related_record || '',
              description: d.description || '',
              fileSize: d.fileSize || d.file_size || '1.5 MB',
              fileUrl: d.fileUrl || d.file_url || '',
              projectId: d.projectId || d.project_id || '',
              jobNumber: d.jobNumber || d.job_number || '',
            }));
            setProjectDocuments(normalizedDocs);
            if (typeof window !== 'undefined') {
              try { localStorage.setItem('UMA_ERP_projectDocuments', JSON.stringify(normalizedDocs)); } catch (_) {}
            }
          }
        })
        .catch(() => {});

      const crPromise = api.projects.changeRequests()
        .then((rawCRs) => {
          if (rawCRs && Array.isArray(rawCRs)) {
            const normalizedCRs: CustomerChangeRequest[] = rawCRs.map((cr: any) => ({
              ...cr,
              id: String(cr.id),
              changeRequestNo: cr.changeRequestNo || cr.change_request_no || cr.request_no || cr.id,
              projectId: cr.projectId || cr.project_id || '',
              projectNumber: cr.projectNumber || cr.project_number || cr.projectId || cr.project_id || '',
              jobNumber: cr.jobNumber || cr.job_number || '',
              customerName: cr.customerName || cr.customer_name || '',
              requestedBy: cr.requestedBy || cr.requested_by || 'Customer Representative',
              requestDate: cr.requestDate || cr.request_date || (cr.created_at ? cr.created_at.split('T')[0] : new Date().toISOString().split('T')[0]),
              changeDescription: cr.changeDescription || cr.change_description || cr.description || cr.title || '',
              reason: cr.reason || '',
              designImpact: cr.designImpact || cr.design_impact || '',
              materialImpact: cr.materialImpact || cr.material_impact || '',
              costImpact: Number(cr.costImpact ?? cr.cost_impact ?? cr.impact_on_cost ?? 0),
              timelineImpactDays: Number(cr.timelineImpactDays ?? cr.timeline_impact_days ?? cr.impact_on_timeline_days ?? 0),
              approvalStatus: cr.approvalStatus || cr.approval_status || cr.status || 'requested',
              approvedBy: cr.approvedBy || cr.approved_by || '',
              approvedDate: cr.approvedDate || cr.approved_date || '',
            }));
            setChangeRequests(normalizedCRs);
            if (typeof window !== 'undefined') {
              try { localStorage.setItem('UMA_ERP_changeRequests', JSON.stringify(normalizedCRs)); } catch (_) {}
            }
          }
        })
        .catch(() => {});

      await Promise.allSettled([
        prjPromise,
        tasksPromise,
        milestonesPromise,
        stagesPromise,
        deptPromise,
        docsPromise,
        crPromise,
      ]);

      lastSyncTimes.current['projects'] = Date.now();
    } catch (err) {
      console.warn('Projects sync error:', err);
    } finally {
      setIsProjectsLoading(false);
    }
  }, []);

  // 4. Designer & Engineering Module Sync
  const syncDesigner = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && lastSyncTimes.current['designer'] && now - lastSyncTimes.current['designer'] < STALE_TIME_MS) return;
    try {
      const results = await Promise.allSettled([
        api.designer.jobs.list(),
        api.designer.drawings2d(),
        api.designer.models3d(),
        api.designer.boms.list(),
        api.designer.requirements.list(),
        api.designer.tasks.list(),
        api.designer.technicalDocuments.list(),
      ]);

      const rawDesignJobs = val<any[]>(results[0]);
      if (rawDesignJobs && Array.isArray(rawDesignJobs)) {
        if (rawDesignJobs.length === 0) {
          setDesignJobs([]);
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_designJobs', JSON.stringify([])); } catch (_) {}
          }
        } else {
        setDesignJobs((prev) => {
          const localMap = new Map<string, DesignJob>();
          if (typeof window !== 'undefined') {
            try {
              const stored = localStorage.getItem('UMA_ERP_designJobs');
              if (stored) {
                const parsed = JSON.parse(stored);
                if (Array.isArray(parsed)) {
                  parsed.forEach((j: any) => {
                    if (j.id) localMap.set(j.id, j);
                    if (j.designJobNumber) localMap.set(j.designJobNumber, j);
                    if (j.jobNumber) localMap.set(j.jobNumber, j);
                  });
                }
              }
            } catch (_) {}
          }
          (prev || []).forEach((j) => {
            if (j.id) localMap.set(j.id, j);
            if (j.designJobNumber) localMap.set(j.designJobNumber, j);
            if (j.jobNumber) localMap.set(j.jobNumber, j);
          });

          const mergedList: DesignJob[] = [];
          const seenIds = new Set<string>();

          rawDesignJobs.forEach((j: any) => {
            // matched by the design job's own number only (one project can have several design jobs)
            const found = localMap.get(j.id) || localMap.get(j.designJobNumber) || localMap.get(j.design_job_number);
            // a browser copy with the same number but another project is a different job: never mix the two
            const serverPrj = j.projectId || j.project_id;
            const local = found && (!found.projectId || !serverPrj || found.projectId === serverPrj) ? found : undefined;
            const isReleased =
              String(j.status || '').toLowerCase() === 'released_to_production' ||
              String(j.status || '').toLowerCase() === 'approved' ||
              String(j.status || '').toLowerCase() === 'released' ||
              String(local?.status || '').toLowerCase() === 'released_to_production' ||
              String(local?.status || '').toLowerCase() === 'approved' ||
              String(local?.status || '').toLowerCase() === 'released' ||
              String(j.remarks || '').toLowerCase().includes('released to shop floor') ||
              String(local?.remarks || '').toLowerCase().includes('released to shop floor');
            const effectiveStatus = isReleased ? 'released_to_production' : (j.status || local?.status || 'in_progress');
            const effectiveRemarks = j.remarks || local?.remarks || (isReleased ? 'Released to shop floor' : '');
            const jobObj: DesignJob = {
              ...local,
              ...j,
              id: String(j.id || j.designJobNumber || j.design_job_number),
              designJobNumber: j.designJobNumber || j.design_job_number || j.id,
              projectId: j.projectId || j.project_id || local?.projectId || '',
              jobNumber: j.jobNumber || j.job_number || local?.jobNumber || '',
              customerId: j.customerId || j.customer_id || local?.customerId || '',
              customerName: j.customerName || j.customer_name || local?.customerName || '',
              productName: j.productName || j.product_name || local?.productName || '',
              status: effectiveStatus,
              remarks: effectiveRemarks,
              activeRevision: j.activeRevision || j.active_revision || local?.activeRevision || 'REV-00',
              deliveryDate: j.deliveryDate || j.delivery_date || local?.deliveryDate || '',
              assignedDesigner: j.assignedDesigner || j.assigned_designer || local?.assignedDesigner || '',
              designManager: j.designManager || j.design_manager || local?.designManager || '',
            };
            seenIds.add(jobObj.id);
            if (jobObj.designJobNumber) seenIds.add(jobObj.designJobNumber);
            mergedList.push(jobObj);
          });

          localMap.forEach((localJob) => {
            // An old browser-only copy made from a planning task is dropped: the Design Jobs page lists that task
            // from the planning itself, and the copy's made-up number could belong to another job on the server.
            if (localJob && localJob.planningTaskId) return;
            if (localJob && localJob.id && !seenIds.has(localJob.id) && !seenIds.has(localJob.designJobNumber)) {
              seenIds.add(localJob.id);
              if (localJob.designJobNumber) seenIds.add(localJob.designJobNumber);
              mergedList.push(localJob);
            }
          });

          const cleaned = deduplicateDesignJobs(mergedList);
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_designJobs', JSON.stringify(cleaned)); } catch (_) {}
          }
          return cleaned;
        });
        }
      }

      const rawBoms = val<any[]>(results[3]);
      if (rawBoms && Array.isArray(rawBoms)) {
        if (rawBoms.length === 0) {
          setBoms([]);
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_boms', JSON.stringify([])); } catch (_) {}
          }
        } else {
        const normalizedBoms: BOMHeader[] = rawBoms.map((b: any) => {
          let calcTotal = 0;
          const items = (b.items || []).map((itm: any, idx: number) => {
            const rate = Number(itm.estimatedRate ?? itm.estimated_rate ?? itm.rate ?? itm.estRate ?? itm.unitPrice ?? itm.costPerUnit ?? 0);
            const qty = Number(itm.quantity ?? itm.qty ?? 1);
            const amt = Number(itm.totalEstimatedAmount ?? itm.total_estimated_amount ?? itm.total_amount ?? itm.totalAmount ?? (qty * rate));
            calcTotal += amt;
            return {
              ...itm,
              itemNo: itm.itemNo || idx + 1,
              quantity: qty,
              estimatedRate: rate,
              estimated_rate: rate,
              rate: rate,
              totalEstimatedAmount: amt,
              total_amount: amt,
              total_estimated_amount: amt,
            };
          });
          const totalCost = Number(b.totalEstimatedCost || b.estimatedTotalCost || b.total_estimated_cost || calcTotal);
          return {
            ...b,
            id: String(b.id || b.bomNumber || b.bom_number),
            bomNumber: b.bomNumber || b.bom_number || b.id,
            projectId: b.projectId || b.project_id || '',
            jobNumber: b.jobNumber || b.job_number || '',
            status: b.status || 'draft',
            items,
            totalItemCount: items.length,
            totalItemsCount: items.length,
            totalEstimatedCost: totalCost,
            estimatedTotalCost: totalCost,
          };
        });

        const cleanedBoms = deduplicateBOMs(normalizedBoms);
        setBoms(cleanedBoms);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_boms', JSON.stringify(cleanedBoms)); } catch (_) {}
        }
        }
      }

      const rawReqs = val<any[]>(results[4]);
      if (rawReqs && Array.isArray(rawReqs)) {
        const normalizedReqs: CustomerRequirement[] = rawReqs.map((r: any) => ({
          ...r,
          id: String(r.id),
          designJobId: r.designJobId || r.design_job_id || '',
          projectId: r.projectId || r.project_id || '',
          jobNumber: r.jobNumber || r.job_number || '',
          customerName: r.customerName || r.customer_name || '',
          contactPerson: r.contactPerson || r.contact_person || '',
          contactMobile: r.contactMobile || r.contact_mobile || '',
          machineName: r.machineName || r.machine_name || '',
          machineType: r.machineType || r.machine_type || '',
          model: r.model || '',
          quantity: Number(r.quantity || 1),
          capacity: r.capacity || '',
          application: r.application || '',
          productionRequirement: r.productionRequirement || r.production_requirement || '',
          dimensions: r.dimensions || '',
          material: r.material || '',
          powerRequirement: r.powerRequirement || r.power_requirement || '',
          speed: r.speed || '',
          output: r.output || '',
          automationLevel: r.automationLevel || r.automation_level || '',
          controlSystem: r.controlSystem || r.control_system || '',
          safetyRequirements: r.safetyRequirements || r.safety_requirements || '',
          specialRequirements: r.specialRequirements || r.special_requirements || '',
          customerDrawingUrl: r.customerDrawingUrl || r.customer_drawing_url || '',
          customerNotes: r.customerNotes || r.customer_notes || '',
          designerNotes: r.designerNotes || r.designer_notes || '',
          status: r.status || 'approved',
          createdAt: r.createdAt || r.created_at || '',
        }));
        setCustomerRequirements(normalizedReqs);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_customerRequirements', JSON.stringify(normalizedReqs)); } catch (_) {}
        }
      }

      const rawTasks = val<any[]>(results[5]);
      if (rawTasks && Array.isArray(rawTasks)) {
        const normalizedTasks: DesignTask[] = rawTasks.map((t: any) => ({
          ...t,
          id: String(t.id),
          designJobId: t.designJobId || t.design_job_id || '',
          projectId: t.projectId || t.project_id || '',
          jobNumber: t.jobNumber || t.job_number || '',
          taskName: t.taskName || t.task_name || '',
          customerName: t.customerName || t.customer_name || '',
          machineName: t.machineName || t.machine_name || '',
          designer: t.designer || t.assigned_designer || '',
          startDate: t.startDate || t.start_date || '',
          targetDate: t.targetDate || t.target_date || '',
          dueDate: t.dueDate || t.due_date || '',
          priority: t.priority || 'high',
          estimatedHours: Number(t.estimatedHours || t.estimated_hours || 16),
          actualHours: Number(t.actualHours || t.actual_hours || 0),
          progressPercent: Number(t.progressPercent || t.progress_percent || 0),
          status: t.status || 'pending',
          remarks: t.remarks || '',
          createdAt: t.createdAt || t.created_at || '',
        }));
        setDesignTasks(normalizedTasks);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_designTasks', JSON.stringify(normalizedTasks)); } catch (_) {}
        }
      }

      const rawTechDocs = val<any[]>(results[6]);
      if (rawTechDocs && Array.isArray(rawTechDocs)) {
        const normalizedDocs: TechnicalDocumentItem[] = rawTechDocs.map((td: any) => ({
          ...td,
          id: String(td.id || td.document_number || td.documentNumber),
          documentName: td.documentName || td.document_name || td.title || 'Technical Document',
          category: td.category || td.document_type || 'Calculation',
          version: td.version || 'v1.0',
          revision: td.revision || 'REV-00',
          projectId: td.projectId || td.project_id || '',
          jobNumber: td.jobNumber || td.job_number || '',
          uploadedBy: td.uploadedBy || td.uploaded_by || 'Engineering Team',
          uploadDate: td.uploadDate || td.upload_date || td.created_at?.split('T')[0] || new Date().toISOString().split('T')[0],
          fileUrl: td.fileUrl || td.file_url || '#',
          fileSize: td.fileSize || td.file_size || '5.2 MB',
          accessPermission: td.accessPermission || td.access_permission || 'public',
        }));
        setTechnicalDocuments(normalizedDocs);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_technicalDocuments', JSON.stringify(normalizedDocs)); } catch (_) {}
        }
      }

      lastSyncTimes.current['designer'] = Date.now();
    } catch (err) {
      console.warn('Designer sync error:', err);
    }
  }, []);

  // 5. Purchase & Procurement Module Sync
  const syncPurchase = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && lastSyncTimes.current['purchase'] && now - lastSyncTimes.current['purchase'] < STALE_TIME_MS) return;
    try {
      const results = await Promise.allSettled([
        api.purchase.suppliers.list(),
        api.purchase.requisitions.list(),
        api.purchase.orders.list(),
        api.purchase.mrp.list(),
        api.purchase.rfqs.list(),
        api.purchase.supplierQuotations.list(),
        api.purchase.quotationComparisons.list(),
        api.store.items.list(),
        api.store.uoms(),
      ]);

      const rawSuppliers = val<any[]>(results[0]);
      if (rawSuppliers && Array.isArray(rawSuppliers)) {
        const normalizedSuppliers: Supplier[] = rawSuppliers.map((s: any) => {
          const sName = s.name || s.supplierName || s.supplier_name || (s as any).companyName || 'Supplier';
          const vCode = s.vendorCode || s.vendor_code || s.supplierCode || s.supplier_code || s.id;
          const firstContact = Array.isArray(s.contacts) && s.contacts.length > 0 ? s.contacts[0] : null;
          const contactPerson = s.contactPerson || s.contact_person || (firstContact ? (firstContact.contactPerson || firstContact.name) : '') || '';
          const phone = s.phone || s.mobile || (firstContact ? (firstContact.phone || firstContact.mobile) : '') || '';
          const email = s.email || (firstContact ? firstContact.email : '') || '';
          const firstAddr = Array.isArray(s.addresses) && s.addresses.length > 0 ? s.addresses[0] : null;
          const address = s.address || (firstAddr ? (firstAddr.addressLine || firstAddr.address) : '') || '';
          const city = s.city || (firstAddr ? firstAddr.city : '') || '';
          const state = s.state || (firstAddr ? firstAddr.state : '') || '';
          return {
            ...s,
            id: String(s.id),
            name: sName,
            supplierName: sName,
            vendorCode: vCode,
            supplierCode: vCode,
            contactPerson,
            phone,
            mobile: phone,
            email,
            address,
            city,
            state,
            gstin: s.gstin || '',
            paymentTerms: s.paymentTerms || s.payment_terms || '30 Days Credit',
          };
        });
        setSuppliers(normalizedSuppliers);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_suppliers', JSON.stringify(normalizedSuppliers)); } catch (_) {}
        }
      }

      const rawPRs = val<any[]>(results[1]);
      if (rawPRs && Array.isArray(rawPRs)) {
        const normalizedPRs: PurchaseRequisition[] = rawPRs.map((pr: any) => ({
          ...pr,
          id: String(pr.id || pr.pr_number || pr.prNumber),
          prNumber: pr.prNumber || pr.pr_number || pr.id,
          projectId: pr.projectId || pr.project_id || '',
          jobId: pr.jobId || pr.job_code || pr.jobNumber || '',
          bomId: pr.bomId || pr.bom_id || (pr.jobId || pr.job_code ? `BOM-${pr.jobId || pr.job_code}` : ''),
          bomRevision: pr.bomRevision || pr.bom_revision || 'REV-01',
          requisitionDate: pr.requisitionDate || pr.request_date || pr.prDate || new Date().toISOString().split('T')[0],
          requiredByDate: pr.requiredByDate || pr.required_by_date || '',
          priority: pr.priority || 'High',
          requestedBy: pr.requestedBy || pr.requested_by || 'Super Admin',
          department: pr.department || 'Purchase / Planning',
          status: pr.status || 'Submitted',
          items: Array.isArray(pr.items) ? pr.items : [],
          totalItems: Array.isArray(pr.items) ? pr.items.length : Number(pr.totalItems || 0),
          estimatedCost: Number(pr.estimatedCost ?? pr.total_estimated_cost ?? 0),
          remarks: pr.remarks || '',
          createdAt: pr.createdAt || pr.created_at || new Date().toISOString(),
          updatedAt: pr.updatedAt || pr.updated_at || new Date().toISOString(),
        }));
        setPurchaseRequisitions(normalizedPRs);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_purchaseRequisitions', JSON.stringify(normalizedPRs)); } catch (_) {}
        }
      }

      const rawPOs = val<any[]>(results[2]);
      if (rawPOs && Array.isArray(rawPOs)) {
        const normalizedPOs: PurchaseOrder[] = rawPOs.map((po: any, idx: number) => {
          const poNum = (po.poNumber && po.poNumber !== '-')
            ? po.poNumber
            : (po.po_number || (po.id && String(po.id).startsWith('PO-') ? String(po.id) : `PO-${po.id || `2026-${String(idx + 1).padStart(4, '0')}`}`));
          const poId = String(po.id || poNum);
          return {
            ...po,
            id: poId,
            poNumber: poNum,
            po_number: poNum,
          revisionNumber: po.revisionNumber ?? (typeof po.revision_number === 'number' ? `Rev-${String(po.revision_number).padStart(2, '0')}` : (po.revision_number || 'Rev-00')),
          poDate: po.poDate || po.date || new Date().toISOString().split('T')[0],
          date: po.poDate || po.date || new Date().toISOString().split('T')[0],
          supplierId: po.supplierId || po.supplier_id || '',
          supplierName: po.supplierName || po.supplier_name || 'Supplier',
          supplierGstin: po.supplierGstin || po.supplier_gstin || '',
          supplierAddress: po.supplierAddress || po.supplier_address || '',
          contactPerson: po.contactPerson || po.contact_person || '',
          projectId: po.projectId || po.project_id || '',
          jobId: po.jobId || po.job_code || po.jobNumber || '',
          jobCode: po.jobCode || po.job_code || po.jobId || '',
          expectedDeliveryDate: po.expectedDeliveryDate || po.deliveryDate || po.delivery_date || '2026-10-25',
          deliveryDate: po.expectedDeliveryDate || po.deliveryDate || po.delivery_date || '2026-10-25',
          paymentTerms: po.paymentTerms || po.payment_terms || '30 Days Credit after GRN',
          deliveryTerms: po.deliveryTerms || 'FOR Destination (Uma Techno Fab GIDC Works)',
          dispatchMode: po.dispatchMode || 'By Road Truck',
          currency: po.currency || 'INR',
          items: Array.isArray(po.items) ? po.items : [],
          subTotal: Number(po.subTotal ?? po.sub_total ?? 0),
          taxTotal: Number(po.taxTotal ?? po.tax_amount ?? po.taxAmount ?? 0),
          freightCharges: Number(po.freightCharges || 0),
          grandTotal: Number(po.grandTotal ?? po.grand_total ?? po.totalAmount ?? 0),
          status: po.status || 'Submitted',
          approvalTier: po.approvalTier || 'Tier 1 - Executive',
          specialInstructions: po.specialInstructions || 'Test certificates (MTC) required along with material delivery.',
          createdBy: po.createdBy || po.prepared_by || po.preparedBy || 'Super Admin',
          preparedBy: po.preparedBy || po.prepared_by || po.createdBy || 'Super Admin',
          approvedBy: po.approvedBy || po.approved_by,
          createdAt: po.createdAt || po.created_at || new Date().toISOString(),
          updatedAt: po.updatedAt || po.updated_at || new Date().toISOString(),
        };
      });
        setPurchaseOrders(normalizedPOs);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_purchaseOrders', JSON.stringify(normalizedPOs)); } catch (_) {}
        }
      }

      const rawMRP = val<any[]>(results[3]);
      if (rawMRP && Array.isArray(rawMRP)) {
        const normalizedMRP: MaterialRequirement[] = rawMRP.map((m: any) => ({
          ...m,
          id: String(m.id),
          projectId: m.projectId || m.project_id || '',
          jobId: m.jobId || m.job_id || '',
          jobNumber: m.jobNumber || m.job_number || m.jobId || m.job_id || '',
          customerName: m.customerName || m.customer_name || '',
          designJobId: m.designJobId || m.design_job_id || '',
          bomId: m.bomId || m.bom_id || '',
          bomNumber: m.bomNumber || m.bom_number || '',
          bomRevision: m.bomRevision || m.bom_revision || 'REV-01',
          partNumber: m.partNumber || m.part_number || '',
          itemCode: m.itemCode || m.item_code || '',
          itemName: m.itemName || m.item_name || '',
          materialName: m.materialName || m.material_name || '',
          specification: m.specification || '',
          category: m.category || 'Raw Material',
          requiredQuantity: Number(m.requiredQuantity || m.required_quantity || 0),
          unitOfMeasure: m.unitOfMeasure || m.unit_of_measure || 'NOS',
          availableStock: Number(m.availableStock || m.available_stock || 0),
          reservedStock: Number(m.reservedStock || m.reserved_stock || 0),
          onOrderQuantity: Number(m.onOrderQuantity || m.on_order_quantity || 0),
          shortageQuantity: Number(m.shortageQuantity || m.shortage_quantity || 0),
          requiredByDate: m.requiredByDate || m.required_by_date || '',
          procurementType: m.procurementType || m.procurement_type || 'Purchase',
          procurementStatus: m.procurementStatus || m.procurement_status || 'Pending',
          drawingNumber: m.drawingNumber || m.drawing_number || '',
          status: m.status || 'shortage',
        }));
        setMaterialRequirements(normalizedMRP);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_materialRequirements', JSON.stringify(normalizedMRP)); } catch (_) {}
        }
      }

      const rawRfqs = val<any[]>(results[4]);
      if (rawRfqs && Array.isArray(rawRfqs)) {
        const normalizedRfqs: RequestForQuotation[] = rawRfqs.map((r: any) => ({
          ...r,
          id: String(r.id || r.rfqNumber || r.rfq_number),
          rfqNumber: r.rfqNumber || r.rfq_number || r.id,
          prId: r.prId || r.pr_id || '',
          prNumber: r.prNumber || r.pr_id || '',
          rfqDate: r.rfqDate || r.rfq_date || '',
          dueDate: r.dueDate || r.due_date || '',
          invitedSuppliers: r.invitedSuppliers || r.suppliers || [],
          suppliers: r.suppliers || r.invitedSuppliers || [],
          supplierId: r.supplierId || r.supplier_id || '',
          supplierName: r.supplierName || r.supplier_name || '',
          supplierMobile: r.supplierMobile || r.supplier_mobile || r.mobile || '',
          supplierEmail: r.supplierEmail || r.supplier_email || r.email || '',
          supplierAddress: r.supplierAddress || r.supplier_address || '',
          supplierGstin: r.supplierGstin || r.supplier_gstin || '',
          projectId: r.projectId || r.project_id || '',
          subject: r.subject || 'Material Purchase Requirement',
          items: r.items || [],
          status: r.status || 'Sent to Suppliers',
          termsAndConditions: r.termsAndConditions || r.terms_and_conditions || '',
          issuedBy: r.issuedBy || 'Purchase Team',
          createdAt: r.createdAt || r.created_at || '',
        }));
        setRfqs(normalizedRfqs);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_rfqs', JSON.stringify(normalizedRfqs)); } catch (_) {}
        }
      }

      const rawSQs = val<any[]>(results[5]);
      if (rawSQs && Array.isArray(rawSQs)) {
        const normalizedSQs: SupplierQuotation[] = rawSQs.map((q: any) => ({
          ...q,
          id: String(q.id || q.quotationNumber || q.quotation_number),
          quotationNumber: q.quotationNumber || q.quotation_number || q.id,
          rfqId: q.rfqId || q.rfq_id || '',
          rfqNumber: q.rfqNumber || q.rfq_id || '',
          supplierId: q.supplierId || q.supplier_id || '',
          supplierName: q.supplierName || q.supplier_name || '',
          supplierQuotationRef: q.supplierQuotationRef || q.quotationNumber || q.quotation_number || '',
          quotationDate: q.quotationDate || q.date || '',
          validityDate: q.validityDate || q.valid_until || '',
          items: q.items || [],
          subTotal: Number(q.subTotal || q.sub_total || 0),
          taxTotal: Number(q.taxTotal || q.tax_amount || 0),
          grandTotal: Number(q.grandTotal || q.grand_total || 0),
          paymentTerms: q.paymentTerms || q.payment_terms || '',
          deliveryTerms: q.deliveryTerms || 'FOR Destination',
          leadTimeDays: Number(q.leadTimeDays || 7),
          status: q.status || 'Received',
          technicalStatus: q.technicalStatus || 'Compliant',
          recordedBy: q.recordedBy || 'Purchase Officer',
          createdAt: q.createdAt || q.created_at || '',
        }));
        setSupplierQuotations(normalizedSQs);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_supplierQuotations', JSON.stringify(normalizedSQs)); } catch (_) {}
        }
      }

      applyLive<QuotationComparison>(val(results[6]), setQuotationComparisons, 'quotationComparisons');

      // Sync items & UOMs for purchase drop-downs
      const rawItems = val<any[]>(results[7]);
      if (rawItems && Array.isArray(rawItems)) {
        const normalizedItems: ItemMaster[] = rawItems.map((i: any) => ({
          ...i,
          id: String(i.id),
          itemCode: i.itemCode || i.item_code || i.id,
          itemName: i.itemName || i.item_name || '',
          itemType: i.itemType || i.item_type || 'Raw Material',
          category: i.category || i.categoryName || i.category_name || '',
          subCategory: i.subCategory || i.sub_category || '',
          specification: i.specification || '',
          description: i.description || '',
          brandMake: i.brandMake || i.brand_make || '',
          hsnSac: i.hsnSac || i.hsn_sac || '72193200',
          gstRate: Number(i.gstRate ?? i.gst_rate ?? 18),
          uom: i.uom || i.uomCode || 'Kg',
          minimumStock: Number(i.minimumStock ?? i.minimum_stock ?? 0),
          maximumStock: Number(i.maximumStock ?? i.maximum_stock ?? 0),
          reorderLevel: Number(i.reorderLevel ?? i.reorder_level ?? 0),
          standardCost: Number(i.standardCost ?? i.unit_cost ?? i.standard_cost ?? 0),
          status: i.status || 'Active',
          batchTracking: Boolean(i.batchTracking ?? i.batch_tracking ?? true),
          serialTracking: Boolean(i.serialTracking ?? i.serial_tracking ?? false),
          lotTracking: Boolean(i.lotTracking ?? i.lot_tracking ?? true),
        }));
        setItemMasters(normalizedItems);
        if (typeof window !== 'undefined') {
          try { if (normalizedItems.length <= 400) localStorage.setItem('UMA_ERP_itemMasters', JSON.stringify(normalizedItems)); } catch (_) {}
        }
      }

      const rawUoms = val<any[]>(results[8]);
      if (rawUoms && Array.isArray(rawUoms)) {
        const normalizedUoms: UOMMaster[] = rawUoms.map((u: any) => ({
          ...u,
          id: String(u.id),
          uomCode: u.uomCode || u.code || u.id,
          uomName: u.uomName || u.name || u.uomCode || u.code || 'Unit',
          baseUom: u.baseUom || u.base_uom || u.uomCode || u.code || 'Unit',
          conversionFactor: Number(u.conversionFactor || u.conversion_factor || 1),
          description: u.description || '',
        }));
        setUoms(normalizedUoms);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_uoms', JSON.stringify(normalizedUoms)); } catch (_) {}
        }
      }

      lastSyncTimes.current['purchase'] = Date.now();
    } catch (err) {
      console.warn('Purchase sync error:', err);
    }
  }, []);

  // 6. Store & Warehouse Module Sync
  const syncStore = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && lastSyncTimes.current['store'] && now - lastSyncTimes.current['store'] < STALE_TIME_MS) return;
    try {
      const results = await Promise.allSettled([
        api.store.items.list(),
        api.store.categories(),
        api.store.uoms(),
        api.store.warehouses.list(),
        api.store.grns.list(),
        api.store.stock(),
        api.store.materialIssues.list(),
        api.store.materialReturns.list(),
        api.store.qcInspections(),
        api.store.scrap(),
      ]);

      const rawItems = val<any[]>(results[0]);
      if (rawItems && Array.isArray(rawItems)) {
        const normalizedItems: ItemMaster[] = rawItems.map((i: any) => ({
          ...i,
          id: String(i.id),
          itemCode: i.itemCode || i.item_code || i.id,
          itemName: i.itemName || i.item_name || '',
          itemType: i.itemType || i.item_type || 'Raw Material',
          category: i.category || i.categoryName || i.category_name || '',
          subCategory: i.subCategory || i.sub_category || '',
          specification: i.specification || '',
          description: i.description || '',
          brandMake: i.brandMake || i.brand_make || '',
          hsnSac: i.hsnSac || i.hsn_sac || '72193200',
          gstRate: Number(i.gstRate ?? i.gst_rate ?? 18),
          uom: i.uom || i.uomCode || 'Kg',
          minimumStock: Number(i.minimumStock ?? i.minimum_stock ?? 0),
          maximumStock: Number(i.maximumStock ?? i.maximum_stock ?? 0),
          reorderLevel: Number(i.reorderLevel ?? i.reorder_level ?? 0),
          standardCost: Number(i.standardCost ?? i.unit_cost ?? i.standard_cost ?? 0),
          currentStock: Number(i.currentStock ?? i.current_stock ?? i.stock ?? i.quantity ?? 0),
          status: i.status || 'Active',
          batchTracking: Boolean(i.batchTracking ?? i.batch_tracking ?? true),
          serialTracking: Boolean(i.serialTracking ?? i.serial_tracking ?? false),
          lotTracking: Boolean(i.lotTracking ?? i.lot_tracking ?? true),
        }));
        setItemMasters(normalizedItems);
        if (typeof window !== 'undefined') {
          try { if (normalizedItems.length <= 400) localStorage.setItem('UMA_ERP_itemMasters', JSON.stringify(normalizedItems)); } catch (_) {}
        }
      }

      const rawCats = val<any[]>(results[1]);
      if (rawCats && Array.isArray(rawCats)) {
        const normalizedCats: ItemCategory[] = rawCats.map((c: any) => ({
          ...c,
          id: String(c.id),
          categoryCode: c.categoryCode || c.code || c.id,
          categoryName: c.categoryName || c.name || 'Category',
          description: c.description || '',
          parentCategory: c.parentCategory || c.parent_category || 'Top Level',
          status: c.status || 'Active',
        }));
        setItemCategories(normalizedCats);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_itemCategories', JSON.stringify(normalizedCats)); } catch (_) {}
        }
      }

      const rawUoms = val<any[]>(results[2]);
      if (rawUoms && Array.isArray(rawUoms)) {
        const normalizedUoms: UOMMaster[] = rawUoms.map((u: any) => ({
          ...u,
          id: String(u.id),
          uomCode: u.uomCode || u.code || u.id,
          uomName: u.uomName || u.name || u.uomCode || u.code || 'Unit',
          baseUom: u.baseUom || u.base_uom || u.uomCode || u.code || 'Unit',
          conversionFactor: Number(u.conversionFactor || u.conversion_factor || 1),
          description: u.description || '',
        }));
        setUoms(normalizedUoms);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_uoms', JSON.stringify(normalizedUoms)); } catch (_) {}
        }
      }

      const rawWh = val<any[]>(results[3]);
      if (rawWh && Array.isArray(rawWh)) {
        const normalizedWh: Warehouse[] = rawWh.map((w: any) => ({
          ...w,
          id: String(w.id || w.warehouseCode || w.warehouse_code),
          warehouseCode: w.warehouseCode || w.warehouse_code || w.id,
          warehouseName: w.warehouseName || w.name || w.warehouse_name || w.warehouseCode || w.id,
          warehouseType: w.warehouseType || w.warehouse_type || 'Raw Material',
          address: w.address || '',
          managerName: w.managerName || w.incharge || 'Store Incharge',
          contactPhone: w.contactPhone || w.contact_phone || '',
          contactEmail: w.contactEmail || w.contact_email || '',
          status: w.status || 'Active',
        }));
        setWarehouses(normalizedWh);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_warehouses', JSON.stringify(normalizedWh)); } catch (_) {}
        }
      }

      applyLive<GoodsReceiptNote>(val(results[4]), setGoodsReceipts, 'goodsReceipts');

      const rawStock = val<any[]>(results[5]);
      if (rawStock && Array.isArray(rawStock)) {
        const normalizedStock: StockBalance[] = rawStock.map(normalizeStockRow);
        setStockBalances(normalizedStock);
        if (typeof window !== 'undefined') {
          try { if (normalizedStock.length <= 400) localStorage.setItem('UMA_ERP_stockBalances', JSON.stringify(normalizedStock)); } catch (_) {}
        }
      }

      const rawIssues = val<any[]>(results[6]);
      if (rawIssues && Array.isArray(rawIssues)) {
        const normalizedIssues: MaterialIssue[] = rawIssues.map((i: any) => ({
          ...i,
          id: String(i.id || i.issue_number || i.issueNumber),
          issueNumber: i.issueNumber || i.issue_number || i.id,
          issueDate: i.issueDate || i.issue_date || new Date().toISOString().split('T')[0],
          projectId: i.projectId || i.project_id || 'PRJ-2026-0001',
          jobId: i.jobId || i.job_number || i.jobNumber || '',
          workOrderNumber: i.workOrderNumber || i.work_order_number || '',
          bomNumber: i.bomNumber || i.bom_number || '',
          bomRevision: i.bomRevision || i.bom_revision || 'Rev-01',
          productionStage: i.productionStage || i.production_stage || 'Shell & Dish End Cutting / Rolling',
          requestedBy: i.requestedBy || i.requested_by || i.issued_to || '',
          issuedBy: i.issuedBy || i.issued_by || '',
          warehouseId: i.warehouseId || i.warehouse_id || 'wh-main',
          warehouseName: i.warehouseName || i.warehouse_name || 'Main Raw Material & Plate Yard',
          status: i.status || 'Fully Issued',
          totalIssueValue: Number(i.totalIssueValue ?? i.total_issue_value ?? 0),
          remarks: i.remarks || i.notes || '',
          items: Array.isArray(i.items) ? i.items : [],
        }));
        setMaterialIssues(normalizedIssues);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_materialIssues', JSON.stringify(normalizedIssues)); } catch (_) {}
        }
      }

      const rawReturns = val<any[]>(results[7]);
      if (rawReturns && Array.isArray(rawReturns)) {
        const normalizedReturns: MaterialReturn[] = rawReturns.map((r: any) => ({
          ...r,
          id: String(r.id || r.return_number || r.returnNumber),
          returnNumber: r.returnNumber || r.return_number || r.id,
          returnDate: r.returnDate || r.return_date || new Date().toISOString().split('T')[0],
          projectId: r.projectId || r.project_id || 'PRJ-2026-0001',
          jobId: r.jobId || r.job_number || r.jobNumber || '',
          workOrderNumber: r.workOrderNumber || r.work_order_number || '',
          materialIssueNumber: r.materialIssueNumber || r.material_issue_number || r.issueNo || '',
          warehouseId: r.warehouseId || r.warehouse_id || 'wh-main',
          warehouseName: r.warehouseName || r.warehouse_name || 'Main Raw Material & Plate Yard',
          returnedBy: r.returnedBy || r.returned_by || 'Ketan Parmar (Shop Supervisor)',
          receivedBy: r.receivedBy || r.received_by || '',
          totalReturnValue: Number(r.totalReturnValue ?? r.total_return_value ?? 0),
          remarks: r.remarks || r.notes || '',
          items: Array.isArray(r.items) ? r.items : [],
        }));
        setMaterialReturns(normalizedReturns);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_materialReturns', JSON.stringify(normalizedReturns)); } catch (_) {}
        }
      }

      const qcRes = val<any[]>(results[8]);
      if (qcRes && Array.isArray(qcRes)) {
        const normalizedQc: QCInspection[] = qcRes.map((q: any) => {
          const firstItm = (q.items && Array.isArray(q.items) && q.items[0]) || {};
          return {
            id: String(q.id || q.inspectionNumber || q.inspection_number || 'QC'),
            inspectionNumber: q.inspectionNumber || q.inspection_number || q.id || 'QC',
            inspectionDate: q.inspectionDate || q.inspection_date || '',
            grnId: q.grnId || q.grn_id || '',
            grnNumber: q.grnNumber || q.grn_number || '',
            itemId: q.itemId || q.item_id || firstItm.itemId || 'ITM-01',
            itemCode: q.itemCode || q.item_code || firstItm.itemCode || firstItm.item_code || 'RAW-MAT',
            itemName: q.itemName || q.item_name || firstItm.itemName || firstItm.item_name || 'Material Item',
            jobId: q.jobId || q.job_id || 'General Stock',
            supplierName: q.supplierName || q.supplier_name || firstItm.supplierName || 'Supplier',
            requiredSpecification: q.requiredSpecification || q.required_specification || 'Standard Spec',
            actualSpecification: q.actualSpecification || q.actual_specification || 'Passed Inspection',
            inspectionParameters: q.inspectionParameters || q.inspection_parameters || 'Visual, Dimension, Spec Verification',
            sampleQuantity: Number(q.sampleQuantity || q.sample_quantity || 1),
            acceptedQuantity: Number(q.acceptedQuantity ?? q.accepted_quantity ?? firstItm.acceptedQuantity ?? firstItm.acceptedQty ?? 1),
            rejectedQuantity: Number(q.rejectedQuantity ?? q.rejected_quantity ?? firstItm.rejectedQuantity ?? firstItm.rejectedQty ?? 0),
            rejectionReason: q.rejectionReason || q.rejection_reason || '',
            qcResult: (q.qcResult || q.overall_result || 'Pass') as any,
            inspectorName: q.inspectorName || q.inspector || 'Suresh Patel (Sr. QC Lead)',
            remarks: q.remarks || '',
          };
        });
        setQcInspections(normalizedQc);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_qcInspections', JSON.stringify(normalizedQc)); } catch (_) {}
        }
      }

      // Scrap & Rejection register (it was never loaded before, so entries vanished on refresh)
      const rawScrapEntries = val<any[]>(results[9]);
      if (rawScrapEntries && Array.isArray(rawScrapEntries)) {
        setScrapEntries(rawScrapEntries.map(normalizeScrapEntry));
      }

      lastSyncTimes.current['store'] = Date.now();
    } catch (err) {
      console.warn('Store sync error:', err);
    }
  }, []);

  // 7. Production & Manufacturing Module Sync
  const syncProduction = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && lastSyncTimes.current['production'] && now - lastSyncTimes.current['production'] < STALE_TIME_MS) return;
    try {
      const results = await Promise.allSettled([
        api.production.jobs(),
        api.production.workCenters.list(),
        api.production.workOrders.list(),
        api.production.finishedGoods.list(),
        api.production.orders.list(),
        api.production.schedules.list(),
        api.production.entries.list(),
        api.production.reworkOrders.list(),
        api.production.scraps.list(),
        api.production.holds.list(),
        api.production.wip.list(),
        api.production.routingOperations.list(),
        api.production.completions.list(),
      ]);

      applyLive<ManufacturingJob>(val(results[0]), setManufacturingJobs, 'manufacturingJobs');

      const rawCompletions = val<any[]>(results[12]);
      if (rawCompletions && Array.isArray(rawCompletions)) {
        setProductionCompletions(
          rawCompletions.map((c: any) => ({
            ...c,
            id: String(c.id || c.completionNumber || c.completion_number),
            completionNumber: c.completionNumber || c.completion_number || c.id,
            completionDate: c.completionDate || c.completion_date || '',
            jobId: c.jobId || c.job_id || '',
            jobNumber: c.jobNumber || c.job_number || '',
            workOrderNumber: c.workOrderNumber || c.work_order_number || '',
            productName: c.productName || c.product_name || '',
            completedQuantity: Number(c.completedQuantity ?? c.completed_quantity ?? 0),
            rejectedQuantity: Number(c.rejectedQuantity ?? c.rejected_quantity ?? 0),
            reworkQuantity: Number(c.reworkQuantity ?? c.rework_quantity ?? 0),
            scrapQuantity: Number(c.scrapQuantity ?? c.scrap_quantity ?? 0),
            completedBy: c.completedBy || c.completed_by || '',
            qcStatus: c.qcStatus || c.qc_status || 'Passed',
          }))
        );
      }
      applyLive<WorkCenter>(val(results[1]), setWorkCenters, 'workCenters');

      const woRes = val<WorkOrder[]>(results[2]);
      if (woRes && Array.isArray(woRes)) {
        const normalized = woRes.map((w: any) => ({
          ...w,
          workOrderNumber: w.workOrderNumber || w.work_order_number || w.id,
          jobNumber: w.jobNumber || w.job_number || '',
          productName: w.productName || w.product_name || '',
          bomRevision: w.bomRevision || w.bom_revision || 'REV-00',
          designRevision: w.designRevision || w.design_revision || 'REV-00',
          plannedEndDate: w.plannedEndDate || w.planned_end_date || '',
          status: w.status || 'Planned',
        }));
        setWorkOrders(normalized);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_workOrders', JSON.stringify(normalized)); } catch (_) {}
        }
      }

      applyLive<FinishedGoodsItem>(val(results[3]), setFinishedGoods, 'finishedGoods');

      const rawProdOrders = val<any[]>(results[4]);
      if (rawProdOrders && Array.isArray(rawProdOrders)) {
        const normalizedPO: ProductionOrder[] = rawProdOrders.map((p: any) => ({
          ...p,
          id: String(p.id || p.productionOrderNumber || p.production_order_number),
          productionOrderNumber: p.productionOrderNumber || p.production_order_number || p.id,
          workOrderId: p.workOrderId || p.work_order_id || '',
          workOrderNumber: p.workOrderNumber || p.work_order_number || '',
          jobId: p.jobId || p.job_id || '',
          jobNumber: p.jobNumber || p.job_number || '',
          productName: p.productName || p.product_name || 'Manufactured Assembly',
          quantity: Number(p.quantity || 1),
          bomRevision: p.bomRevision || p.bom_revision || 'REV-01',
          designRevision: p.designRevision || p.design_revision || 'REV-01',
          plannedStartDate: p.plannedStartDate || p.planned_start_date || '',
          plannedEndDate: p.plannedEndDate || p.planned_end_date || '',
          actualStartDate: p.actualStartDate || p.actual_start_date || '',
          actualEndDate: p.actualEndDate || p.actual_end_date || '',
          productionManager: p.productionManager || p.production_manager || '',
          status: p.status || 'In Progress',
          createdAt: p.createdAt || p.created_at || new Date().toISOString(),
        }));
        setProductionOrders(normalizedPO);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_productionOrders', JSON.stringify(normalizedPO)); } catch (_) {}
        }
      }

      const rawSchedules = val<any[]>(results[5]);
      if (rawSchedules && Array.isArray(rawSchedules)) {
        const normalizedSchedules: ProductionScheduleItem[] = rawSchedules.map((s: any) => ({
          ...s,
          id: String(s.id || s.scheduleNumber || s.schedule_number),
          scheduleNumber: s.scheduleNumber || s.schedule_number || s.id,
          jobId: s.jobId || s.job_id || '',
          jobNumber: s.jobNumber || s.job_number || s.jobId || '',
          workOrderNumber: s.workOrderNumber || s.work_order_number || '',
          operationName: s.operationName || s.operation_name || '',
          workCenterCode: s.workCenterCode || s.work_center_code || '',
          workCenterName: s.workCenterName || s.work_center_name || '',
          machineName: s.machineName || s.machine_name || '',
          assignedOperator: s.assignedOperator || s.assigned_operator || '',
          plannedStart: s.plannedStart || s.planned_start || '',
          plannedEnd: s.plannedEnd || s.planned_end || '',
          actualStart: s.actualStart || s.actual_start || '',
          actualEnd: s.actualEnd || s.actual_end || '',
          delayHours: Number(s.delayHours ?? s.delay_hours ?? 0),
          status: s.status || 'Scheduled',
        }));
        setProductionSchedules(normalizedSchedules);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_productionSchedules', JSON.stringify(normalizedSchedules)); } catch (_) {}
        }
      }

      const rawEntries = val<any[]>(results[6]);
      if (rawEntries && Array.isArray(rawEntries)) {
        const normalizedEntries: ProductionEntry[] = rawEntries.map((e: any) => ({
          ...e,
          id: String(e.id || e.productionEntryNumber || e.production_entry_number),
          productionEntryNumber: e.productionEntryNumber || e.production_entry_number || e.id,
          entryDate: e.entryDate || e.entry_date || new Date().toISOString().split('T')[0],
          jobId: e.jobId || e.job_id || '',
          jobNumber: e.jobNumber || e.job_number || e.jobId || '',
          workOrderNumber: e.workOrderNumber || e.work_order_number || '',
          productionOrderNumber: e.productionOrderNumber || e.production_order_number || '',
          operationName: e.operationName || e.operation_name || '',
          workCenterName: e.workCenterName || e.work_center_name || '',
          machineName: e.machineName || e.machine_name || '',
          operatorName: e.operatorName || e.operator_name || '',
          startTime: e.startTime || e.start_time || '08:00 AM',
          endTime: e.endTime || e.end_time || '05:00 PM',
          plannedQuantity: Number(e.plannedQuantity ?? e.planned_quantity ?? 0),
          producedQuantity: Number(e.producedQuantity ?? e.produced_quantity ?? 0),
          rejectedQuantity: Number(e.rejectedQuantity ?? e.rejected_quantity ?? 0),
          reworkQuantity: Number(e.reworkQuantity ?? e.rework_quantity ?? 0),
          scrapQuantity: Number(e.scrapQuantity ?? e.scrap_quantity ?? 0),
          goodQuantity: Number(e.goodQuantity ?? e.good_quantity ?? (Number(e.producedQuantity || 0) - Number(e.rejectedQuantity || 0) - Number(e.scrapQuantity || 0))),
          downtimeMinutes: Number(e.downtimeMinutes ?? e.downtime_minutes ?? 0),
          downtimeReason: e.downtimeReason || e.downtime_reason || '',
          remarks: e.remarks || '',
          createdBy: e.createdBy || e.created_by || '',
        }));
        setProductionEntries(normalizedEntries);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_productionEntries', JSON.stringify(normalizedEntries)); } catch (_) {}
        }
      }

      const rawRework = val<any[]>(results[7]);
      if (rawRework && Array.isArray(rawRework)) {
        const normalizedRework: ReworkOrder[] = rawRework.map((r: any) => ({
          ...r,
          id: String(r.id || r.reworkNumber || r.rework_number),
          reworkNumber: r.reworkNumber || r.rework_number || r.id,
          jobId: r.jobId || r.job_id || '',
          jobNumber: r.jobNumber || r.job_number || r.jobId || '',
          workOrderNumber: r.workOrderNumber || r.work_order_number || '',
          productionEntryNumber: r.productionEntryNumber || r.production_entry_number || '',
          operationName: r.operationName || r.operation_name || '',
          itemCode: r.itemCode || r.item_code || '',
          itemName: r.itemName || r.item_name || '',
          quantity: Number(r.quantity || 1),
          uom: r.uom || 'Set',
          reason: r.reason || 'Welding Defect',
          responsibleDepartment: r.responsibleDepartment || r.responsible_department || 'Production',
          reworkInstructions: r.reworkInstructions || r.rework_instructions || '',
          assignedOperator: r.assignedOperator || r.assigned_operator || '',
          startDate: r.startDate || r.start_date || new Date().toISOString().split('T')[0],
          completionDate: r.completionDate || r.completion_date || '',
          status: r.status || 'Open',
        }));
        setReworkOrders(normalizedRework);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_reworkOrders', JSON.stringify(normalizedRework)); } catch (_) {}
        }
      }

      const rawScraps = val<any[]>(results[8]);
      if (rawScraps && Array.isArray(rawScraps)) {
        const normalizedScraps: ProductionScrap[] = rawScraps.map((s: any) => ({
          ...s,
          id: String(s.id || s.scrapNumber || s.scrap_number),
          scrapNumber: s.scrapNumber || s.scrap_number || s.id,
          entryDate: s.entryDate || s.entry_date || new Date().toISOString().split('T')[0],
          jobId: s.jobId || s.job_id || '',
          jobNumber: s.jobNumber || s.job_number || s.jobId || '',
          workOrderNumber: s.workOrderNumber || s.work_order_number || '',
          productionOrderNumber: s.productionOrderNumber || s.production_order_number || '',
          operationName: s.operationName || s.operation_name || '',
          materialCode: s.materialCode || s.material_code || '',
          materialName: s.materialName || s.material_name || '',
          quantity: Number(s.quantity || 0),
          uom: s.uom || 'Kg',
          reason: s.reason || '',
          scrapType: s.scrapType || s.scrap_type || 'Cutting Scrap',
          operatorName: s.operatorName || s.operator_name || '',
          estimatedValue: Number(s.estimatedValue ?? s.estimated_value ?? 0),
          remarks: s.remarks || '',
        }));
        setProductionScraps(normalizedScraps);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_productionScraps', JSON.stringify(normalizedScraps)); } catch (_) {}
        }
      }

      const rawHolds = val<any[]>(results[9]);
      if (rawHolds && Array.isArray(rawHolds)) {
        const normalizedHolds: ProductionHold[] = rawHolds.map((h: any) => ({
          ...h,
          id: String(h.id || h.holdNumber || h.hold_number),
          holdNumber: h.holdNumber || h.hold_number || h.id,
          jobId: h.jobId || h.job_id || '',
          jobNumber: h.jobNumber || h.job_number || h.jobId || '',
          workOrderNumber: h.workOrderNumber || h.work_order_number || '',
          operationName: h.operationName || h.operation_name || '',
          reason: h.reason || '',
          description: h.description || '',
          startDate: h.startDate || h.start_date || new Date().toISOString().split('T')[0],
          expectedResumeDate: h.expectedResumeDate || h.expected_resume_date || '',
          approvedBy: h.approvedBy || h.approved_by || '',
          resumeDate: h.resumeDate || h.resume_date || '',
          status: h.status || 'Active Hold',
          remarks: h.remarks || '',
        }));
        setProductionHolds(normalizedHolds);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_productionHolds', JSON.stringify(normalizedHolds)); } catch (_) {}
        }
      }

      const rawWip = val<any[]>(results[10]);
      if (rawWip && Array.isArray(rawWip)) {
        const normalizedWip: WIPRecord[] = rawWip.map((w: any) => ({
          ...w,
          id: String(w.id),
          jobId: w.jobId || w.job_id || '',
          jobNumber: w.jobNumber || w.job_number || w.jobId || '',
          workOrderNumber: w.workOrderNumber || w.work_order_number || '',
          productionOrderNumber: w.productionOrderNumber || w.production_order_number || '',
          currentOperationName: w.currentOperationName || w.current_operation_name || '',
          completedOperationsCount: Number(w.completedOperationsCount ?? w.completed_operations_count ?? 0),
          totalOperationsCount: Number(w.totalOperationsCount ?? w.total_operations_count ?? 0),
          wipQuantity: Number(w.wipQuantity ?? w.wip_quantity ?? 0),
          uom: w.uom || 'Nos',
          location: w.location || '',
          responsibleDepartment: w.responsibleDepartment || w.responsible_department || '',
          startDate: w.startDate || w.start_date || '',
          expectedCompletionDate: w.expectedCompletionDate || w.expected_completion_date || '',
          delayDays: Number(w.delayDays ?? w.delay_days ?? 0),
          status: w.status || 'In Progress',
        }));
        setWipRecords(normalizedWip);
      }

      const rawRoutingOps = val<any[]>(results[11]);
      if (rawRoutingOps && Array.isArray(rawRoutingOps)) {
        const normalizedOps: RoutingOperation[] = rawRoutingOps.map((o: any) => ({
          ...o,
          id: String(o.id),
          operationNumber: Number(o.operationNumber ?? o.operation_number ?? 10),
          operationName: o.operationName || o.operation_name || '',
          sequence: Number(o.sequence || 1),
          workCenterCode: o.workCenterCode || o.work_center_code || '',
          workCenterName: o.workCenterName || o.work_center_name || '',
          machineName: o.machineName || o.machine_name || '',
          department: o.department || '',
          plannedSetupMinutes: Number(o.plannedSetupMinutes ?? o.planned_setup_minutes ?? 0),
          plannedProcessingMinutes: Number(o.plannedProcessingMinutes ?? o.planned_processing_minutes ?? 0),
          totalPlannedMinutes: Number(o.totalPlannedMinutes ?? o.total_planned_minutes ?? 0),
          assignedOperator: o.assignedOperator || o.assigned_operator || '',
          qcRequired: o.qcRequired ?? o.qc_required ?? true,
          instructions: o.instructions || '',
          status: o.status || 'Pending',
        }));
        setRoutingOperations(normalizedOps);
      }

      lastSyncTimes.current['production'] = Date.now();
    } catch (err) {
      console.warn('Production sync error:', err);
    }
  }, []);

  // 8. Maintenance & Service Module Sync
  const syncMaintenance = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && lastSyncTimes.current['maintenance'] && now - lastSyncTimes.current['maintenance'] < STALE_TIME_MS) return;
    try {
      const results = await Promise.allSettled([
        api.maintenance.internalAssets(),
        api.maintenance.customerMachines(),
        api.maintenance.serviceRequests.list(),
        api.maintenance.breakdowns(),
        api.maintenance.serviceVisits(),
        api.maintenance.servicePartIssues.list(),
        api.maintenance.servicePartReturns.list(),
        api.maintenance.serviceReports.list(),
        api.maintenance.pmPlans(),
        api.maintenance.amcContracts(),
        api.maintenance.downtimeRecords(),
        api.maintenance.warrantyRecords(),
        api.maintenance.serviceContracts(),
        api.maintenance.serviceWorkOrders.list(),
      ]);

      applyLive<InternalAsset>(val(results[0]), setInternalAssets, 'internalAssets');
      applyLive<CustomerMachine>(val(results[1]), setCustomerMachines, 'customerMachines');
      applyLive<ServiceRequest>(val(results[2]), setServiceRequests, 'serviceRequests');
      applyLive<BreakdownRecord>(val(results[3]), setBreakdowns, 'breakdowns');
      applyLive<ServiceVisit>(val(results[4]), setServiceVisits, 'serviceVisits');
      applyLive<ServicePartIssue>(val(results[5]), setServicePartIssues, 'servicePartIssues');
      applyLive<ServicePartReturn>(val(results[6]), setServicePartReturns, 'servicePartReturns');
      applyLive<PreventiveMaintenancePlan>(val(results[8]), setPreventivePlans, 'preventivePlans');
      applyLive<AMCContract>(val(results[9]), setAmcContracts, 'amcContracts');
      applyLive<DowntimeRecord>(val(results[10]), setDowntimeRecords, 'downtimeRecords');
      applyLive<WarrantyRecord>(val(results[11]), setWarranties, 'warranties');
      applyLive<ServiceContract>(val(results[12]), setServiceContracts, 'serviceContracts');
      applyLive<ServiceWorkOrder>(val(results[13]), setServiceWorkOrders, 'serviceWorkOrders');

      lastSyncTimes.current['maintenance'] = Date.now();
    } catch (err) {
      console.warn('Maintenance sync error:', err);
    }
  }, []);

  // 9. HR & Payroll Module Sync
  const syncHR = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && lastSyncTimes.current['hr'] && now - lastSyncTimes.current['hr'] < STALE_TIME_MS) return;
    try {
      const results = await Promise.allSettled([
        api.hr.shifts(),
        // Recent window only: the full attendance history is several MB and grows every day
        api.hr.attendance.list({ dateFrom: new Date(Date.now() - 62 * 86400000).toISOString().slice(0, 10) }),
        api.hr.leaves.list(),
        api.hr.payroll.list(),
        api.hr.onboardings.list(),
        api.hr.holidays.list(),
        api.hr.overtimeRecords.list(),
        api.hr.earlyCheckouts.list(),
        api.hr.appraisals.list(),
        api.hr.transfers.list(),
        api.hr.promotions.list(),
        api.hr.exits.list(),
        api.hr.wfhRequests.list(),
        api.hr.missedPunches.list(),
        api.employees.list(force),
        api.get('/employee-documents/'),
        api.get('/advance-loans/'),
        api.get('/regularizations/'),
        api.get('/reimbursements/'),
        api.get('/salary-components/'),
        api.get('/shift-rosters/'),
        api.get('/full-final-settlements/'),
      ]);

      applyLive<EmployeeDocumentItem>(val(results[15]), setEmployeeDocuments, 'employeeDocuments');
      applyLive<EmployeeAdvanceLoan>(val(results[16]), setEmployeeAdvanceLoans);
      applyLive<AttendanceRegularization>(val(results[17]), setAttendanceRegularizations);
      applyLive<ReimbursementExpense>(val(results[18]), setReimbursementExpenses);
      applyLive<SalaryComponent>(val(results[19]), setSalaryComponents);
      await uploadLocalOnce<ShiftRosterItem>(val(results[20]), 'shiftRosters', '/shift-rosters/', setShiftRosters);
      await uploadLocalOnce<FullAndFinalSettlementItem>(val(results[21]), 'fullAndFinalSettlements', '/full-final-settlements/', setFullAndFinalSettlements);

      applyLive<ShiftMaster>(val(results[0]), setShiftMasters, 'shifts');
      applyLive<AttendanceRecord>(val(results[1]), setAttendanceRecords, 'attendance');
      applyLive<LeaveRequest>(val(results[2]), setLeaveRequests, 'leaves');
      applyLive<PayrollRecord>(val(results[3]), setPayrollRecords, 'payroll');
      applyLive<EmployeeOnboardingItem>(val(results[4]), setEmployeeOnboardings, 'employeeOnboardings');
      applyLive<HolidayItem>(val(results[5]), setHolidays, 'holidays');
      applyLive<OvertimeRecord>(val(results[6]), setOvertimeRecords, 'overtimeRecords');
      applyLive<EarlyCheckoutRequest>(val(results[7]), setEarlyCheckoutRequests, 'earlyCheckoutRequests');
      applyLive<EmployeeAppraisal>(val(results[8]), setEmployeeAppraisals, 'employeeAppraisals');
      applyLive<EmployeeTransferItem>(val(results[9]), setEmployeeTransfers, 'employeeTransfers');
      applyLive<EmployeePromotionItem>(val(results[10]), setEmployeePromotions, 'employeePromotions');
      applyLive<EmployeeExitItem>(val(results[11]), setEmployeeExits, 'employeeExits');
      applyLive<WFHRequest>(val(results[12]), setWFHRequests, 'wfhRequests');
      applyLive<MissedPunchRequest>(val(results[13]), setMissedPunchRequests, 'missedPunchRequests');

      const rawEmployees = val<any[]>(results[14]);
      if (rawEmployees && Array.isArray(rawEmployees) && rawEmployees.length > 0) {
        const cleaned = deduplicateEmployees(rawEmployees);
        setEmployees(cleaned);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_employees', JSON.stringify(cleaned)); } catch (_) {}
        }
      }

      lastSyncTimes.current['hr'] = Date.now();
    } catch (err) {
      console.warn('HR sync error:', err);
    }
  }, []);

  // 10. Accounting & Finance Module Sync
  const syncAccounting = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && lastSyncTimes.current['accounting'] && now - lastSyncTimes.current['accounting'] < STALE_TIME_MS) return;
    try {
      const results = await Promise.allSettled([
        api.accounting.financialYears(),
        api.accounting.chartOfAccounts(),
        api.accounting.salesInvoices.list(),
        api.accounting.purchaseInvoices.list(),
        api.accounting.receipts(),
        api.accounting.payments(),
        api.accounting.journalEntries.list(),
        api.accounting.creditNotes.list(),
        api.accounting.debitNotes.list(),
        api.accounting.contraEntries.list(),
        api.accounting.bankAccounts.list(),
        api.accounting.expenses.list(),
        api.accounting.fixedAssets.list(),
      ]);

      applyLive<FinancialYear>(val(results[0]), setFinancialYears, 'financialYears');
      applyLive<ChartOfAccount>(val(results[1]), setChartOfAccounts, 'chartOfAccounts');

      const siRes = val<any[]>(results[2]);
      if (siRes && Array.isArray(siRes)) {
        const normalizedSI: SalesInvoice[] = siRes.map((inv: any) => {
          const grandTotal = Number(inv.grandTotal ?? inv.grand_total ?? 0);
          const items = inv.items || [];
          const subTotal = Number(
            inv.subTotal ??
            inv.subtotal ??
            inv.taxableAmount ??
            inv.taxable_amount ??
            (items.length > 0 ? items.reduce((s: number, it: any) => s + (Number(it.unitPrice || it.rate || 0) * Number(it.quantity || 1)), 0) : grandTotal / 1.18)
          );
          const taxTotal = Number(
            inv.taxTotal ??
            (
              (Number(inv.cgstAmount ?? inv.cgst_amount ?? 0) + Number(inv.sgstAmount ?? inv.sgst_amount ?? 0) + Number(inv.igstAmount ?? inv.igst_amount ?? 0)) ||
              (grandTotal - subTotal)
            )
          );
          return {
            ...inv,
            id: String(inv.id || inv.invoiceNumber || inv.invoice_number),
            invoiceNumber: inv.invoiceNumber || inv.invoice_number || inv.id,
            invoiceDate: inv.invoiceDate || inv.invoice_date || '',
            customerId: inv.customerId || inv.customer_id || '',
            customerName: inv.customerName || inv.customer_name || 'Customer',
            salesOrderNumber: inv.salesOrderNumber || inv.sales_order_number || '',
            jobNumber: inv.jobNumber || inv.job_number || '',
            subTotal,
            taxTotal,
            grandTotal,
            status: inv.status || 'Draft',
            paymentStatus: inv.paymentStatus || inv.payment_status || 'Unpaid',
          };
        });
        setSalesInvoices(normalizedSI);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_salesInvoices', JSON.stringify(normalizedSI)); } catch (_) {}
        }
      }

      const piRes = val<any[]>(results[3]);
      if (piRes && Array.isArray(piRes)) {
        const normalizedPI: PurchaseInvoice[] = piRes.map((inv: any) => ({
          ...inv,
          id: String(inv.id || inv.invoiceNumber || inv.invoice_number),
          invoiceNumber: inv.invoiceNumber || inv.invoice_number || inv.id,
          vendorInvoiceNumber: inv.vendorInvoiceNumber || inv.vendor_invoice_number || '',
          invoiceDate: inv.invoiceDate || inv.invoice_date || '',
          supplierId: inv.supplierId || inv.supplier_id || '',
          supplierName: inv.supplierName || inv.supplier_name || 'Supplier',
          subTotal: Number(inv.subTotal ?? inv.subtotal ?? inv.taxable_amount ?? 0),
          grandTotal: Number(inv.grandTotal ?? inv.grand_total ?? 0),
          status: inv.status || 'Draft',
          paymentStatus: inv.paymentStatus || inv.payment_status || 'Unpaid',
        }));
        setPurchaseInvoices(normalizedPI);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_purchaseInvoices', JSON.stringify(normalizedPI)); } catch (_) {}
        }
      }

      applyLive<CustomerReceipt>(val(results[4]), setCustomerReceipts, 'customerReceipts');
      applyLive<SupplierPayment>(val(results[5]), setSupplierPayments, 'supplierPayments');
      applyLive<JournalEntry>(val(results[6]), setJournalEntries, 'journalEntries');
      applyLive<CreditNote>(val(results[7]), setCreditNotes, 'creditNotes');
      applyLive<DebitNote>(val(results[8]), setDebitNotes, 'debitNotes');
      applyLive<ContraEntry>(val(results[9]), setContraEntries, 'contraEntries');
      applyLive<BankAccount>(val(results[10]), setBankAccounts, 'bankAccounts');
      applyLive<ExpenseEntry>(val(results[11]), setExpenseEntries, 'expenseEntries');
      applyLive<FixedAsset>(val(results[12]), setFixedAssets, 'fixedAssets');

      lastSyncTimes.current['accounting'] = Date.now();
    } catch (err) {
      console.warn('Accounting sync error:', err);
    }
  }, []);

  // 11. Integration & Central Workflow Sync
  const syncIntegration = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && lastSyncTimes.current['integration'] && now - lastSyncTimes.current['integration'] < STALE_TIME_MS) return;
    try {
      const results = await Promise.allSettled([
        api.integration.approvals.list(),
        api.integration.alerts.list(),
      ]);

      applyLive<ApprovalItem>(val(results[0]), setCentralApprovals, 'approvals');
      applyLive<ERPAlertItem>(val(results[1]), setCentralAlerts, 'alerts');

      lastSyncTimes.current['integration'] = Date.now();
    } catch (err) {
      console.warn('Integration sync error:', err);
    }
  }, []);

  // Universal module dispatcher
  const syncModule = useCallback((moduleName: string, force = false) => {
    switch (moduleName.toLowerCase()) {
      case 'crm':
      case 'sales':
      case 'leads':
      case 'customers':
      case 'quotations':
        return syncCRM(force);
      case 'projects':
      case 'project':
        return syncProjects(force);
      case 'designer':
      case 'design':
      case 'engineering':
      case 'bom':
        return syncDesigner(force);
      case 'purchase':
      case 'procurement':
        return syncPurchase(force);
      case 'store':
      case 'warehouse':
      case 'inventory':
      case 'items':
        return syncStore(force);
      case 'production':
      case 'manufacturing':
      case 'workorders':
        return syncProduction(force);
      case 'maintenance':
      case 'service':
        return syncMaintenance(force);
      case 'hr':
      case 'payroll':
      case 'employees':
        return syncHR(force);
      case 'accounting':
      case 'accounts':
      case 'finance':
      case 'invoices':
        return syncAccounting(force);
      case 'integration':
      case 'admin':
      case 'dashboard':
        return syncIntegration(force);
      default:
        return Promise.resolve();
    }
  }, [syncCRM, syncProjects, syncDesigner, syncPurchase, syncStore, syncProduction, syncMaintenance, syncHR, syncAccounting, syncIntegration]);

  // ---------------------------------------------------------------------------
  // PRELOAD: right after sign-in (and after a browser refresh) fetch every module in parallel,
  // so that whichever page is opened next already has its data.
  // ---------------------------------------------------------------------------
  // Resolves once the opened page's own data is in (or after 20 s), so background loading never delays it.
  const routeBusyRef = useRef<Promise<void> | null>(null);
  const routeSettled = useCallback(() => {
    const busy = routeBusyRef.current;
    return busy ? Promise.race([busy, new Promise<void>((r) => setTimeout(r, 20000))]) : Promise.resolve();
  }, []);
  const preloadRunners = useRef<Record<string, () => Promise<any>>>({});
  preloadRunners.current = {
    company: () => syncBootstrap(),
    crm: () => syncCRM(false),
    projects: () => syncProjects(false),
    designer: () => syncDesigner(false),
    purchase: () => syncPurchase(false),
    store: () => syncStore(false),
    production: () => syncProduction(false),
    maintenance: () => syncMaintenance(false),
    hr: () => syncHR(false),
    accounting: () => syncAccounting(false),
    integration: () => syncIntegration(false),
  };

  useEffect(() => {
    if (!isAuthReady) return;
    if (!isAuthenticated) {
      setDataPreload((p) => (p.ready || p.done.length || p.failed ? { ready: false, done: [], total: p.total, failed: false } : p));
      return;
    }
    let cancelled = false;
    const names = Object.keys(preloadRunners.current);
    const failuresBefore = getApiFailureCount();
    setDataPreload({ ready: false, done: [], total: names.length, failed: false });
    if (preloadAttempt > 0) {
      lastSyncTimes.current = {};
      invalidateApiCache();
    }

    // The ERP opens as soon as the company / user basics are in. The other modules are then fetched ONE AT A TIME,
    // after the opened page has its own data: the live server answers one request at a time, so fetching every
    // module at once made the page the user is looking at wait behind all of them.
    const finish = (name: string) => {
      if (name !== 'company' && !loadedModulesRef.current.has(name)) {
        loadedModulesRef.current.add(name);
        if (!cancelled) setLoadedModuleKeys(Array.from(loadedModulesRef.current));
      }
      if (!cancelled) setDataPreload((p) => (p.done.includes(name) ? p : { ...p, done: [...p.done, name] }));
    };
    const cap = setTimeout(() => {
      if (!cancelled) setDataPreload((p) => (p.failed ? p : { ...p, ready: true }));
    }, 6000);
    Promise.resolve(preloadRunners.current.company()).catch(() => {}).then(async () => {
      finish('company');
      if (cancelled) return;
      clearTimeout(cap);
      const failed = getApiFailureCount() - failuresBefore >= 3;
      setDataPreload((p) => ({ ...p, ready: p.ready || !failed, failed: failed && !p.ready }));
      if (failed) return;
      await routeSettled();                 // the opened page first
      for (const name of names.filter((n) => n !== 'company')) {
        if (cancelled) return;
        await Promise.resolve(preloadRunners.current[name]()).catch(() => {});
        finish(name);
        await routeSettled();               // a page opened meanwhile goes first again
      }
    });

    return () => {
      cancelled = true;
      clearTimeout(cap);
    };
  }, [isAuthReady, isAuthenticated, preloadAttempt]);

  const retryDataPreload = useCallback(() => setPreloadAttempt((n) => n + 1), []);
  const skipDataPreload = useCallback(() => setDataPreload((p) => ({ ...p, ready: true, failed: false })), []);

  // A list shown from the browser's stored copy has been refreshed from the server: re-read the modules that are on
  // screen so the new / changed records appear without a page reload.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const runners: Record<string, (force: boolean) => Promise<any>> = {
      crm: syncCRM, projects: syncProjects, designer: syncDesigner, purchase: syncPurchase, store: syncStore,
      production: syncProduction, maintenance: syncMaintenance, hr: syncHR, accounting: syncAccounting,
      integration: syncIntegration,
    };
    const BOOT = ['/company', '/numbering', '/departments', '/roles', '/employees', '/designations', '/directory', '/auth/'];
    const onRefreshed = (e: Event) => {
      // the company / people lists are read again only when one of them was the list refreshed
      const list: string[] = Array.isArray((e as CustomEvent).detail) ? (e as CustomEvent).detail : [];
      if (!list.length || list.some((ep) => BOOT.some((b) => String(ep).includes(b)))) {
        lastSyncTimes.current['bootstrap'] = 0;
        syncBootstrap().catch(() => {});
      }
      loadedModulesRef.current.forEach((k) => {
        if (!runners[k]) return;
        lastSyncTimes.current[k] = 0;
        runners[k](false).catch(() => {});
      });
    };
    window.addEventListener('uma-api-refreshed', onRefreshed);
    return () => window.removeEventListener('uma-api-refreshed', onRefreshed);
  }, [syncBootstrap, syncCRM, syncProjects, syncDesigner, syncPurchase, syncStore, syncProduction, syncMaintenance, syncHR, syncAccounting, syncIntegration]);

  // Initial Mount: FAST BOOTSTRAP ONLY (Only core session and masters). Not on the sign-in page: without a token every
  // call is refused, and signing in loads the bootstrap itself.
  useEffect(() => {
    if (typeof window !== 'undefined' && !localStorage.getItem('access_token')) return;
    syncBootstrap().catch(() => {});
  }, [syncBootstrap]);

  // Live Notifications Background Polling (Throttled to 45s, paused when tab is inactive)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const interval = setInterval(async () => {
      // Pause polling if document is hidden to keep network idle
      if (typeof document !== 'undefined' && document.hidden) return;

      try {
        const liveNotifs: any = await api.get('/notifications/');
        if (Array.isArray(liveNotifs) && liveNotifs.length > 0) {
          const newlyArrived = liveNotifs.filter(
            (n: any) => n && n.id && !knownNotificationIdsRef.current.has(String(n.id))
          );

          if (newlyArrived.length > 0) {
            newlyArrived.forEach((n: any) => knownNotificationIdsRef.current.add(String(n.id)));
            setNotifications(liveNotifs);
            try {
              localStorage.setItem('UMA_ERP_notifications', JSON.stringify(liveNotifs));
            } catch (_) {}

            const unreadNew = newlyArrived.find((n: any) => !n.isRead && !n.is_read);
            if (initialNotifLoadedRef.current && unreadNew) {
              triggerNotificationAlert(unreadNew.title, unreadNew.message);
            }
          }
        }
      } catch (_) {}
    }, 45000);

    return () => clearInterval(interval);
  }, []);

  // Someone saved something (this user in another tab, or another user): the server's change number moves on.
  // Every 20 s the screens ask for that tiny number and, only when it changed, reload the open page's lists
  // (the server keeps ready answers, so this is quick). Other modules reload when they are next opened.
  const routeKeysRef = useRef<string[]>([]);
  const lastChangeRef = useRef<string>('');
  useEffect(() => {
    if (typeof window === 'undefined' || !isAuthenticated) return;
    const runners: Record<string, (force: boolean) => Promise<any>> = {
      crm: syncCRM, projects: syncProjects, designer: syncDesigner, purchase: syncPurchase, store: syncStore,
      production: syncProduction, maintenance: syncMaintenance, hr: syncHR, accounting: syncAccounting,
      integration: syncIntegration,
    };
    let busy = false;
    const check = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const res: any = await request('/data-changes/', { method: 'GET' }, true);
        const now = String(res?.changed ?? '');
        if (now && lastChangeRef.current && now !== lastChangeRef.current) {
          invalidateApiCache();
          lastSyncTimes.current = {};
          await Promise.allSettled(routeKeysRef.current.filter((k) => runners[k]).map((k) => runners[k](true)));
        }
        if (now) lastChangeRef.current = now;
      } catch (_) {
        /* server busy / offline: try again next time */
      } finally {
        busy = false;
      }
    };
    const timer = setInterval(check, 20000);
    const onVisible = () => { if (!document.hidden) check(); };
    document.addEventListener('visibilitychange', onVisible);
    check();
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [isAuthenticated, syncCRM, syncProjects, syncDesigner, syncPurchase, syncStore, syncProduction, syncMaintenance, syncHR, syncAccounting, syncIntegration]);

  // Route-Aware On-Demand Module Fetching (60s cache window avoids refetching on every tab switch).
  // The first time a module is needed in a session the page shows a loader until its data has arrived.
  useEffect(() => {
    if (!pathname) return;
    const p = pathname;
    const keys: string[] = [];
    if (p === '/' || p === '/dashboard') {
      // The home dashboard summarises every module, so it needs all of them loaded
      keys.push('crm', 'projects', 'production', 'store', 'purchase', 'hr', 'integration');
    } else if (p.startsWith('/users') || p.startsWith('/hr') || p.startsWith('/payroll')) keys.push('hr');
    else if (p.startsWith('/crm') || p === '/sales') keys.push('crm');
    // Each department page also needs the records it is created FROM (e.g. a project is created from a customer PO,
    // a PR from a BOM, a GRN from a PO). Without these, opening the page directly (or after a refresh) showed empty
    // dropdowns until the user happened to visit the other department first.
    else if (p.startsWith('/projects') || p.startsWith('/project')) keys.push('projects', 'crm');
    else if (p.startsWith('/designer/bom')) keys.push('designer', 'projects', 'store'); // store items are suggested in BOM lines
    else if (p.startsWith('/designer') || p.startsWith('/engineering') || p.startsWith('/design')) keys.push('designer', 'projects');
    else if (p.startsWith('/purchase') || p.startsWith('/procurement')) keys.push('purchase', 'store', 'projects', 'designer');
    else if (p.startsWith('/store/bom-verification')) keys.push('store', 'designer', 'projects', 'purchase'); // BOMs, project names, existing PRs
    else if (p.startsWith('/store') || p.startsWith('/inventory') || p.startsWith('/warehouse')) keys.push('store', 'purchase', 'projects');
    else if (p.startsWith('/production/mrp')) keys.push('production', 'designer', 'store', 'purchase', 'projects'); // BOMs, stock, open POs
    else if (p.startsWith('/production') || p.startsWith('/manufacturing')) keys.push('production', 'projects', 'store', 'designer');
    else if (p.startsWith('/maintenance') || p.startsWith('/service')) keys.push('maintenance', 'crm', 'projects');
    else if (p.startsWith('/dispatch')) keys.push('projects', 'crm'); // gate passes show the UTF no. and customer
    else if (p.startsWith('/nesting')) keys.push('projects', 'crm'); // UTF no. and customer names; nesting loads its own data
    else if (p.startsWith('/accounting') || p.startsWith('/accounts') || p.startsWith('/finance')) keys.push('accounting', 'crm', 'purchase');
    else if (p.startsWith('/integration') || p.startsWith('/admin')) keys.push('integration');
    if (keys.length === 0) {
      setRouteModuleLoading(false);
      return;
    }

    routeKeysRef.current = keys;
    const runners: Record<string, (force: boolean) => Promise<any>> = {
      crm: syncCRM, projects: syncProjects, designer: syncDesigner, purchase: syncPurchase, store: syncStore,
      production: syncProduction, maintenance: syncMaintenance, hr: syncHR, accounting: syncAccounting,
      integration: syncIntegration,
    };
    // Every module the page can use is fetched in parallel, but only the PRIMARY module blocks the page.
    // Secondary modules (dropdown sources such as customers / items) fill in as they arrive, so the page
    // opens as soon as its own data is ready instead of waiting for 3-4 whole modules to download.
    const markLoaded = (k: string) => {
      if (!loadedModulesRef.current.has(k)) {
        loadedModulesRef.current.add(k);
        setLoadedModuleKeys(Array.from(loadedModulesRef.current));
      }
    };
    const perKey = keys.map((k) =>
      Promise.resolve(runners[k](false)).catch(() => {}).then(() => markLoaded(k))
    );
    const isHome = p === '/' || p === '/dashboard';
    // nesting pages read their own data from the server: the project list only fills in the UTF numbers
    const blocking = isHome || p.startsWith('/nesting') ? [] : keys.slice(0, 1).filter((k) => !loadedModulesRef.current.has(k));
    if (blocking.length === 0) {
      setRouteModuleLoading(false);
      return;
    }

    let cancelled = false;
    setRouteModuleLoading(true);
    // Safety net: never keep the page hidden long if the server is slow (it answers one request at a time):
    // the page shows what it has and fills in when the data arrives
    const safety = setTimeout(() => {
      if (!cancelled) setRouteModuleLoading(false);
    }, 8000);
    const busy = Promise.allSettled(blocking.map((k) => perKey[keys.indexOf(k)])).then(() => undefined);
    routeBusyRef.current = busy;
    busy.finally(() => {
      clearTimeout(safety);
      if (routeBusyRef.current === busy) routeBusyRef.current = null;
      if (!cancelled) setRouteModuleLoading(false);
    });
    return () => {
      cancelled = true;
      clearTimeout(safety);
    };
  }, [pathname, syncCRM, syncProjects, syncDesigner, syncPurchase, syncStore, syncProduction, syncMaintenance, syncHR, syncAccounting, syncIntegration]);

  // Cross-Department Automatic Synchronization:
  // When a project is created or planned, it automatically creates/syncs:
  // 1. Engineering & Design (designJobs & customerRequirements) with assigned designers!
  // 2. Production & Fabrication (manufacturingJobs) with assigned production supervisors!
  useEffect(() => {
    if (!projectJobs || projectJobs.length === 0) return;

    // One pass over all projects and ONE state update per list. (One update and one localStorage write per project
    // froze the browser for minutes once there were hundreds of projects.)
    const indexStages = (field: (s: any) => unknown) => {
      const m = new Map<unknown, number[]>();
      projectPlanningStages.forEach((s, i) => {
        const v = field(s);
        if (!v) return;
        const list = m.get(v);
        if (list) list.push(i); else m.set(v, [i]);
      });
      return m;
    };
    const byProjectId = indexStages((s) => s.projectId);
    const byJobNumber = indexStages((s) => s.jobNumber);
    const byProjectNumber = indexStages((s) => s.projectNumber);
    const stagesFor = (pairs: Array<[Map<unknown, number[]>, unknown]>) => {
      const found = new Set<number>();
      pairs.forEach(([m, v]) => { if (v) m.get(v)?.forEach((i) => found.add(i)); });
      return Array.from(found).sort((x, y) => x - y).map((i) => projectPlanningStages[i]);
    };

    // projectId / jobNumber / projectNumber -> position of the project (first project wins)
    const prjById = new Map<unknown, number>();
    const prjByJob = new Map<unknown, number>();
    const taskPrj = new Map<string, number>();
    projectJobs.forEach((prj, i) => {
      if (prj.id && !prjById.has(prj.id)) prjById.set(prj.id, i);
      if (prj.jobNumber && !prjByJob.has(prj.jobNumber)) prjByJob.set(prj.jobNumber, i);
      [`i:${prj.id}`, `i:${prj.projectNumber}`, `n:${prj.projectNumber}`, `n:${prj.id}`, `j:${prj.jobNumber}`, `j:${prj.id}`]
        .forEach((k) => { if (!k.endsWith(':undefined') && !k.endsWith(':')) taskPrj.set(k, i); });
    });

    const designByPrj = new Map<number, { names: string; status: DesignJobStatus; stage?: ProjectPlanningStage }>();
    const prodByPrj = new Map<number, string>();
    const newStages: ProjectPlanningStage[] = [];
    const stageTasks: ProjectTask[][] = [];

    projectJobs.forEach((prj, i) => {
      const prjStages = stagesFor([[byProjectId, prj.id], [byJobNumber, prj.jobNumber]]);
      const designStage = prjStages.find(
        (s) =>
          s.responsibleDepartment?.toLowerCase().includes('design') ||
          s.stageName?.toLowerCase().includes('design') ||
          s.stageName?.toLowerCase().includes('cad')
      );
      designByPrj.set(i, {
        stage: designStage,
        names: designStage?.assignedEmployees && designStage.assignedEmployees.length > 0
          ? designStage.assignedEmployees.map((a) => a.name).join(', ')
          : designStage?.responsibleEmployee || '',
        status: designStage?.status === 'completed' ? 'approved' : designStage?.status === 'in_progress' ? 'in_progress' : 'assigned',
      });
      const prodStage = prjStages.find(
        (s) =>
          s.responsibleDepartment?.toLowerCase().includes('production') ||
          s.stageName?.toLowerCase().includes('fabrication')
      );
      prodByPrj.set(i, prodStage?.assignedEmployees && prodStage.assignedEmployees.length > 0
        ? prodStage.assignedEmployees.map((a) => a.name).join(', ')
        : prodStage?.responsibleEmployee || prj.projectManager || '');

      let currentStages = stagesFor([
        [byProjectId, prj.id], [byProjectId, prj.projectNumber], [byJobNumber, prj.jobNumber], [byJobNumber, prj.id],
        [byProjectNumber, prj.projectNumber], [byProjectNumber, prj.id],
      ]);
      // A finished job (most are imported history: 1300+ completed jobs) gets no made-up "pending" stages and tasks:
      // building 16 of them for every old job took seconds on each page load and showed work that was long done.
      const finished = ['completed', 'cancelled', 'dispatched', 'closed'].includes(String(prj.status || '').toLowerCase())
        || Number(prj.progressPercent) >= 100;
      if (currentStages.length === 0 && !finished) {
        const isPlanningSaved =
          prj.isPlanningSaved ||
          (prj as any).is_planning_saved ||
          (typeof window !== 'undefined' && (
            localStorage.getItem(`UMA_ERP_planning_saved_${prj.id}`) === 'true' ||
            localStorage.getItem(`UMA_ERP_planning_saved_${prj.projectNumber}`) === 'true' ||
            (prj.jobNumber && localStorage.getItem(`UMA_ERP_planning_saved_${prj.jobNumber}`) === 'true')
          ));
        if (!isPlanningSaved && !isProjectsLoading) {
          currentStages = create16PlanningStagesForProject(prj);
          newStages.push(...currentStages);
        }
      }
      stageTasks[i] = convertPlanningStagesToTasks(currentStages, prj);
    });

    // first record of each project is the one kept in step (as before)
    const syncFirstPerProject = <T extends { projectId?: string; jobNumber?: string }>(prev: T[], change: (row: T, prjIndex: number) => T | null) => {
      const done = new Set<number>();
      let out: T[] | null = null;
      prev.forEach((row, rowIndex) => {
        const a = prjById.get(row.projectId);
        const b = prjByJob.get(row.jobNumber);
        [a, b].forEach((pi) => {
          if (pi === undefined || done.has(pi)) return;
          done.add(pi);
          const next = change(out ? out[rowIndex] : row, pi);
          if (next) { if (!out) out = [...prev]; out[rowIndex] = next; }
        });
      });
      return out || prev;
    };

    // These copies from the planning only FILL IN what a job does not have yet, and only move a status forward.
    // They never replace what was saved on the server: replacing it made names, notes and counts on the pages
    // flip for a moment until the next server load put the saved value back.
    const blank = (v?: string) => !v || !String(v).trim() || ['unassigned', 'design team', 'design dept'].includes(String(v).trim().toLowerCase());

    // 1. ENGINEERING & DESIGN: only update a design job the user created
    setDesignJobs((prev) => syncFirstPerProject(prev, (existing, pi) => {
      const prj = projectJobs[pi];
      const d = designByPrj.get(pi)!;
      if (!d.stage) return null; // the project's planning has not loaded yet: nothing to copy
      const rank = (s?: string, done?: unknown) =>
        done || ['approved', 'released_to_production', 'bom_approved', 'completed'].includes(String(s)) ? 2 : s === 'in_progress' ? 1 : 0;
      const status = rank(d.status) > rank(existing.status, existing.completedDate) ? d.status : existing.status;
      const assignedDesigner = blank(existing.assignedDesigner) && d.names ? d.names : existing.assignedDesigner;
      const requiredDate = existing.requiredDate || d.stage.plannedEnd || prj.deliveryDate;
      const remarks = existing.remarks || d.stage.remarks || '';
      if (existing.assignedDesigner === assignedDesigner && existing.status === status && existing.requiredDate === requiredDate && (existing.remarks || '') === remarks) return null;
      return { ...existing, assignedDesigner, status, requiredDate, remarks };
    }));

    // 2. PRODUCTION: only update an existing manufacturing job (progress and status only go forward)
    setManufacturingJobs((prev) => syncFirstPerProject(prev, (existing, pi) => {
      const prj = projectJobs[pi];
      const supervisor = prodByPrj.get(pi) || '';
      const productionManager = blank(existing.productionManager) && supervisor ? supervisor : existing.productionManager;
      const productionProgress = Math.max(Number(existing.productionProgress) || 0, Number(prj.progressPercent) || 0);
      // later steps (QC Pending, WIP, ...) and On Hold / Cancelled set by people are never pulled back
      const stRank = (st?: string) =>
        st === 'Completed' || st === 'Cancelled' ? 3 : ['In Production', 'WIP', 'QC Pending', 'On Hold'].includes(String(st)) ? 2 : st === 'Pending' || st === 'Planning' || !st ? 0 : 1;
      const fromPrj = productionProgress >= 100 ? 'Completed' : productionProgress > 50 ? 'In Production' : 'Planning';
      const status = stRank(fromPrj) > stRank(existing.status) ? fromPrj : existing.status;
      if (existing.productionManager === productionManager && existing.productionProgress === productionProgress && existing.status === status) return null;
      return { ...existing, productionManager, productionProgress, status } as typeof existing;
    }));

    // 3. WORK ORDERS: only update existing ones
    setWorkOrders((prev) => syncFirstPerProject(prev, (existing, pi) =>
      projectJobs[pi].progressPercent >= 100 && existing.status !== 'Completed' ? { ...existing, status: 'Completed' } : null));

    // 4. Planning stages for projects that have none yet
    if (newStages.length > 0) {
      setProjectPlanningStages((prev) => {
        const updated = deduplicatePlanningStages([...prev, ...newStages]);
        if (updated.length === prev.length) return prev;
        if (typeof window !== 'undefined' && updated.length <= 2000) {
          try { localStorage.setItem('UMA_ERP_projectPlanningStages', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });
    }

    // 5. PROJECT TASKS made from the planning stages; tasks added by hand are kept
    setProjectTasks((prevTasks) => {
      const manual: ProjectTask[][] = [];
      const others: ProjectTask[] = [];
      prevTasks.forEach((t) => {
        const pi = taskPrj.get(`i:${t.projectId}`) ?? taskPrj.get(`n:${t.projectNumber}`) ?? taskPrj.get(`j:${t.jobNumber}`);
        if (pi === undefined) { others.push(t); return; }
        const id = t.id.toLowerCase();
        if (!id.startsWith('tsk-stg-') && !id.startsWith('tsk-stage-')) (manual[pi] || (manual[pi] = [])).push(t);
      });
      const merged = others;
      projectJobs.forEach((_, i) => { merged.push(...(stageTasks[i] || []), ...(manual[i] || [])); });
      if (merged.length <= 2000) {
        try { localStorage.setItem('UMA_ERP_projectTasks', JSON.stringify(merged)); } catch (_) {}
      }
      return merged;
    });
  }, [projectJobs, projectPlanningStages]);

  // Numbering Generator Helper
  const getNextDocNumber = (docType: NumberingSetting['docType']): string => {
    const numConfig = numbering.find((n) => n.docType === docType);
    // {YY} / {YYYY} in a prefix is the current year (project numbers: UTF-{YY}- gives UTF-26-011)
    let prefix = fillYear(numConfig?.prefix || '');
    let digitCount = numConfig?.digitCount || (docType === 'project' ? 3 : 4);
    let suffix = numConfig?.suffix || '';

    if (!prefix) {
      if (docType === 'customer_po') prefix = 'CPO-2026-';
      else if (docType === 'sales_order') prefix = 'SO-2026-';
      else if (docType === 'quotation') prefix = 'QT-2026-';
      else if (docType === 'lead') prefix = 'LEAD-';
      else if (docType === 'enquiry') prefix = 'ENQ-2026-';
      else if (docType === 'opportunity') prefix = 'OPP-2026-';
      else if (docType === 'visit') prefix = 'VIS-2026-';
      else if (docType === 'project') prefix = fillYear('UTF-{YY}-');
      else if (docType === 'job') prefix = 'JOB-2026-';
      else prefix = `${docType?.toUpperCase()}-2026-`;
    }
    if (docType === 'lead' && /^LEAD-\d{4}-$/.test(prefix)) {
      prefix = 'LEAD-';
    }

    // Collect all existing IDs in state for this document type
    let existingIds: string[] = [];
    if (docType === 'customer_po') {
      existingIds = (customerPOs || []).flatMap((p) => [p.id, (p as any).internalCpoNo, (p as any).internal_cpo_no]).filter(Boolean);
    } else if (docType === 'sales_order') {
      existingIds = (salesOrders || []).flatMap((s) => [s.id, s.salesOrderNumber]).filter(Boolean);
    } else if (docType === 'quotation') {
      existingIds = (quotations || []).flatMap((q) => [q.id, q.quotationNumber]).filter(Boolean);
    } else if (docType === 'lead') {
      existingIds = (leads || []).flatMap((l) => [l.id, l.leadNo]).filter(Boolean);
    } else if (docType === 'enquiry') {
      existingIds = (enquiries || []).flatMap((e) => [e.id, e.enquiryNo]).filter(Boolean);
    } else if (docType === 'opportunity') {
      existingIds = (opportunities || []).flatMap((o) => [o.id, o.opportunityNo]).filter(Boolean);
    } else if (docType === 'visit') {
      existingIds = (siteVisits || []).flatMap((v) => [v.id, v.visitNo]).filter(Boolean);
    } else if (docType === 'project') {
      existingIds = (projectJobs || []).flatMap((p) => [p.id, p.projectNumber]).filter(Boolean);
    } else if (docType === 'job') {
      existingIds = (projectJobs || []).flatMap((p) => [p.jobNumber]).filter(Boolean);
    }

    // A prefix with the year in it starts again at 1 in a new year
    const newYear = Boolean(numConfig?.prefix && /\{YY/.test(numConfig.prefix) && numConfig.samplePreview && !numConfig.samplePreview.startsWith(prefix));
    let maxNum = newYear ? 0 : numConfig?.currentNumber || 0;
    // Only numbers in THIS format count (an old PRJ-2026-0809 must not make the next UTF-26 number 810)
    // For leads with prefix LEAD-, count legacy LEAD-YYYY-NNNN rows too so numbering continues without jumping back
    existingIds.forEach((idStr) => {
      const s = String(idStr);
      if (docType === 'lead' && prefix === 'LEAD-' && !suffix) {
        const m = s.match(/^LEAD-(?:\d{4}-)?(\d+)$/);
        if (m) {
          const parsed = parseInt(m[1], 10);
          if (parsed > maxNum) maxNum = parsed;
        }
        return;
      }
      if (!s.startsWith(prefix) || (suffix && !s.endsWith(suffix))) return;
      const middle = s.slice(prefix.length, suffix ? s.length - suffix.length : undefined);
      if (!/^\d+$/.test(middle)) return;
      const parsed = parseInt(middle, 10);
      if (parsed > maxNum) maxNum = parsed;
    });

    const nextNum = maxNum + 1;
    const padded = String(nextNum).padStart(digitCount, '0');
    const result = `${prefix}${padded}${suffix}`;
    setNumbering((prev) =>
      prev.map((n) => (n.docType === docType ? { ...n, currentNumber: nextNum, samplePreview: result } : n))
    );
    return result;
  };

  // Audit Logger Hook
  const logAction = (
    action: AuditLogEntry['action'],
    module: string,
    page: string,
    recordId: string,
    notes?: string,
    oldValue?: string,
    newValue?: string
  ) => {
    const newEntry: AuditLogEntry = {
      id: `aud-${Date.now().toString().slice(-8)}`,
      timestamp: new Date().toISOString(),
      userId: currentUser?.id || 'EMP-000',
      userName: currentUser?.name || `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() || 'Super Admin',
      role: (currentUser?.roleName || currentUser?.role || 'Super Admin') as any,
      department: (currentUser?.departmentName || currentUser?.department || 'Management') as any,
      action,
      module,
      page,
      recordId,
      oldValue,
      newValue,
      notes,
      ipAddress: '192.168.1.100 (Makarpura Plant Terminal)',
    };
    setAuditLogs((prev) => [newEntry, ...prev].slice(0, 500));   // the full log is on the server; the tab keeps the latest only

    // Asynchronously sync to PythonAnywhere DRF backend
    api.auditLogs.create(newEntry).catch((err) => {
      console.warn('Could not sync audit log to backend:', err);
    });
  };

  const loadAuditLogs = useCallback(async (limit = 2000) => {
    try {
      const rows: any = await api.auditLogs.list(limit);
      if (Array.isArray(rows)) setAuditLogs(rows);
    } catch (_) {}
  }, []);

  // Notification Publisher
  const sendNotification = (notif: Omit<NotificationItem, 'id' | 'timestamp' | 'isRead'>) => {
    const newNotif: NotificationItem = {
      ...notif,
      id: `NOTIF-${Date.now().toString().slice(-6)}`,
      timestamp: new Date().toISOString(),
      isRead: false,
    };
    knownNotificationIdsRef.current.add(newNotif.id);
    setNotifications((prev) => {
      const updated = [newNotif, ...prev].slice(0, 300);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_notifications', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    // Play chime sound and voice alert
    try {
      triggerNotificationAlert(newNotif.title, newNotif.message);
    } catch (_) {}

    api.post('/notifications/', {
      id: newNotif.id,
      title: newNotif.title,
      message: newNotif.message,
      type: newNotif.type,
      department: newNotif.department,
      link_url: newNotif.linkUrl || '',
      is_read: false,
      priority: newNotif.priority || 'normal',
    }).catch((err) => console.warn('Failed to sync notification to backend:', err));
  };

  // Authentication Helpers
  const loginWithBackend = async (
    userOrEmailOrId: string,
    pass: string
  ): Promise<{ success: boolean; error?: string }> => {
    const cleanUser = (userOrEmailOrId || '').trim();
    const cleanPass = (pass || '').trim();

    try {
      const res = await api.auth.login({ username: cleanUser, password: cleanPass });
      if (res && res.access && res.user) {
        if (typeof window !== 'undefined') {
          localStorage.setItem('access_token', res.access);
          if (res.refresh) localStorage.setItem('refresh_token', res.refresh);
        }
        const serverUser = res.user;
        const formattedUser: Employee = {
          id: serverUser.id || 'EMP-001',
          firstName: serverUser.firstName || serverUser.first_name || '',
          lastName: serverUser.lastName || serverUser.last_name || '',
          name: serverUser.name || `${serverUser.firstName || serverUser.first_name || ''} ${serverUser.lastName || serverUser.last_name || ''}`.trim() || serverUser.username,
          username: serverUser.username,
          email: serverUser.email,
          gender: serverUser.gender || 'male',
          dob: serverUser.dob || '',
          mobile: serverUser.mobile || serverUser.phone || '',
          phone: serverUser.phone || serverUser.mobile || '',
          address: serverUser.address || '',
          departmentId: serverUser.departmentId || serverUser.department_id || '',
          department: serverUser.department || serverUser.departmentName || serverUser.department_name || '',
          departmentName: serverUser.departmentName || serverUser.department_name || serverUser.department || '',
          designation: serverUser.designation || '',
          roleId: serverUser.roleId || serverUser.role_id || '',
          role: serverUser.role || serverUser.roleName || serverUser.role_name || '',
          roleName: serverUser.roleName || serverUser.role_name || serverUser.role || '',
          roleType: serverUser.roleType || serverUser.role_type || 'employee',
          dataScope: serverUser.dataScope || serverUser.data_scope || 'own',
          assignedModules: serverUser.assignedModules || serverUser.assigned_modules || [],
          customPermissions: serverUser.customPermissions || serverUser.custom_permissions || {},
          status: serverUser.status || (serverUser.isActive !== false ? 'active' : 'inactive'),
          isActive: serverUser.isActive !== false,
          isFamilyMember: Boolean(serverUser.isFamilyMember || serverUser.is_family_member),
          profilePhoto: serverUser.profilePhoto || serverUser.profile_photo || '',
          joiningDate: serverUser.joiningDate || serverUser.joining_date || '',
          employmentType: serverUser.employmentType || serverUser.employment_type || 'full_time',
          effectivePermissions: serverUser.effectivePermissions || serverUser.effective_permissions,
        };

        setCurrentUser(formattedUser);
        setIsAuthenticated(true);
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('UMA_ERP_currentUser', JSON.stringify(formattedUser));
          } catch (_) {}
        }
        logAction('LOGIN', 'Authentication', 'Sign In', formattedUser.id, `User ${formattedUser.firstName} logged in`);

        // Wipe old device-specific caches and trigger immediate fresh sync from shared backend
        invalidateApiCache();
        lastSyncTimes.current = {};
        loadedModulesRef.current.clear();
        setLoadedModuleKeys([]);
        setBootstrapSynced(false);
        syncBootstrap(true).catch(() => {});
        return { success: true };
      }
      return { success: false, error: 'Authentication failed. Please verify credentials.' };
    } catch (err: any) {
      console.warn('Backend authentication error:', err);
      const errorMsg =
        err?.data?.error ||
        err?.data?.detail ||
        err?.message ||
        'Invalid username or password. Please check your credentials and try again.';
      return { success: false, error: errorMsg };
    }
  };

  const login = (username: string, pass: string): boolean => {
    console.warn('Direct offline login is disabled. All authentications must use loginWithBackend.');
    return false;
  };

  const logout = () => {
    const currentId = currentUser?.id || 'USER';
    const currentName = currentUser?.firstName || 'User';
    logAction('LOGOUT', 'Authentication', 'Sign Out', currentId, `User ${currentName} logged out`);

    if (typeof window !== 'undefined') {
      try {
        const refreshToken = localStorage.getItem('refresh_token');
        if (refreshToken) {
          api.auth.logout({ refresh: refreshToken }).catch(() => {});
        }
        localStorage.removeItem('UMA_ERP_currentUser');
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        invalidateApiCache();
      } catch (_) {}
    }
    loadedModulesRef.current.clear();
        setLoadedModuleKeys([]);
    setCurrentUser(emptyUnauthenticatedUser);
    setIsAuthenticated(false);
  };

  const updateCurrentUserProfile = async (data: Partial<Employee>) => {
    const payload = {
      ...data,
      ...(data.mobile !== undefined ? { phone: data.mobile } : {}),
    };
    const res = await api.patch<any>('/auth/me/', payload);
    const merged = {
      ...currentUser,
      ...data,
      ...(res && typeof res === 'object' ? {
        mobile: res.mobile || res.phone || data.mobile || currentUser.mobile || '',
        address: res.address ?? data.address ?? currentUser.address ?? '',
      } : {}),
    };
    setCurrentUser((prev) => {
      const updated = { ...prev, ...merged };
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_currentUser', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    setEmployees((prev) => {
      const updated = prev.map((e) => (e.id === currentUser.id ? { ...e, ...merged } : e));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_employees', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'User Management', 'My Profile', currentUser.id, 'Updated profile details');
  };

  const changePassword = (newPass: string) => {
    setCurrentUser((prev) => {
      const updated = { ...prev, password: newPass };
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_currentUser', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    setEmployees((prev) => {
      const updated = prev.map((e) => (e.id === currentUser.id ? { ...e, password: newPass } : e));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_employees', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'User Management', 'Change Password', currentUser.id, 'Password updated successfully');
    api.auth.changePassword({ oldPassword: currentUser.password || '', newPassword: newPass }).catch(() => {
      api.patch(`/employees/${currentUser.id}/`, { password: newPass }).catch((err) => console.warn('Failed to update password:', err));
    });
  };

  // RBAC Permission Engine
  const can = (
    module: string,
    page: string,
    action: 'view' | 'create' | 'edit' | 'delete' | 'approve' | 'reject' | 'export' | 'print'
  ): boolean => {
    // 0. Deny if unauthenticated or inactive
    if (!isAuthenticated || !currentUser?.id || currentUser.status === 'inactive' || currentUser.isActive === false) {
      return false;
    }

    // 1. Super Admin always has full access
    if (
      currentUser.roleType === 'super_admin' ||
      currentUser.role_type === 'super_admin' ||
      currentUser.roleName === 'Super Admin' ||
      currentUser.role === 'Super Admin' ||
      currentUser.username === 'admin'
    ) {
      return true;
    }

    // 2b. Page-level access (Users & Employees → Access tab). Strict allow-list per page & action.
    {
      const pageGrants = getPageGrants(currentUser);
      if (pageGrants) {
        const mod = normalizeModuleId(module || '');
        const pg = matchPageByLabel(mod, page || '');
        if (pg) return Array.isArray(pageGrants[pg.key]) && pageGrants[pg.key].includes(action);
        // Unknown page title: allowed if ANY page of this module grants the action
        const m = getModule(mod);
        return !!m && m.pages.some((p) => Array.isArray(pageGrants[p.key]) && pageGrants[p.key].includes(action));
      }
    }

    // Export flag of the old module-level access (page-level access above decides by itself)
    if (action === 'export' && currentUser.canExportData === false) {
      return false;
    }

    // 3. Explicit restrictions check (overrides all grants)
    const restrictions = currentUser?.explicitRestrictions || currentUser?.explicit_restrictions;
    if (Array.isArray(restrictions)) {
      const cleanMod = module?.toLowerCase().trim();
      const isRestricted = restrictions.some((r: string) => {
        const cleanR = String(r).toLowerCase().trim();
        return (
          cleanR === `${cleanMod}:${action}` ||
          cleanR === `${cleanMod}:*` ||
          cleanR === `*:${action}` ||
          cleanR === '*:*'
        );
      });
      if (isRestricted) return false;
    }

    // 4. Module level check against assignedModules
    const modKey = module?.toLowerCase().trim();
    if (currentUser.assignedModules && Array.isArray(currentUser.assignedModules)) {
      if (currentUser.assignedModules.length > 0) {
        const hasMod = currentUser.assignedModules.some((m) => {
          const cleanM = (m || '').toLowerCase().trim();
          if (modKey === 'accounting' && (cleanM === 'accounts' || cleanM === 'accounting' || cleanM === 'finance' || cleanM === 'accounts & finance')) return true;
          if (modKey === 'design' && (cleanM === 'designer' || cleanM === 'design' || cleanM === 'bom')) return true;
          if (modKey === 'projects' && (cleanM === 'project' || cleanM === 'projects' || cleanM === 'planning')) return true;
          if (modKey === 'quality' && (cleanM === 'qc' || cleanM === 'quality')) return true;
          if (modKey === 'store' && (cleanM === 'store' || cleanM === 'warehouse' || cleanM === 'inventory')) return true;
          if (modKey === 'purchase' && (cleanM === 'purchase' || cleanM === 'rfq')) return true;
          return cleanM === modKey || cleanM.includes(modKey) || modKey.includes(cleanM);
        });
        if (!hasMod) return false;
      } else {
        return false;
      }
    }

    // 5. Custom Granular Permissions override (supports both flat pageKey and moduleKey structures)
    if (currentUser.customPermissions && typeof currentUser.customPermissions === 'object') {
      // 5a. Direct page title check
      if (page && currentUser.customPermissions[page]) {
        const pagePerms = currentUser.customPermissions[page];
        if (typeof pagePerms === 'object' && pagePerms !== null && pagePerms[action] !== undefined) {
          return Boolean(pagePerms[action]);
        }
        if (Array.isArray(pagePerms)) {
          return pagePerms.includes(action);
        }
      }

      // 5b. Case-insensitive page title check
      const matchedPageKey = Object.keys(currentUser.customPermissions).find(
        (k) => page && k.toLowerCase() === page.toLowerCase()
      );
      if (matchedPageKey) {
        const pagePerms = currentUser.customPermissions[matchedPageKey];
        if (typeof pagePerms === 'object' && pagePerms !== null && pagePerms[action] !== undefined) {
          return Boolean(pagePerms[action]);
        }
        if (Array.isArray(pagePerms)) {
          return pagePerms.includes(action);
        }
      }

      // 5c. Module-nested check
      const customMod = currentUser.customPermissions[modKey] || currentUser.customPermissions[module];
      if (customMod) {
        const pageKey = page?.toLowerCase();
        const pagePerms = customMod[pageKey] || customMod[page];
        if (Array.isArray(pagePerms)) {
          if (pagePerms.includes(action)) return true;
        } else if (typeof pagePerms === 'object' && pagePerms !== null) {
          if (pagePerms[action] !== undefined) return Boolean(pagePerms[action]);
        }
        if (Array.isArray(customMod)) {
          if (customMod.includes(action)) return true;
        } else if (customMod[action] !== undefined) {
          return Boolean(customMod[action]);
        }
      }
    }

    // 6. Role-based fallback
    const userRole = roles.find((r) => r.id === currentUser.roleId || r.name === currentUser.roleName);
    if (!userRole) {
      return action === 'view';
    }

    const perm = userRole.permissions.find(
      (p) =>
        p.module?.toLowerCase() === modKey &&
        (p.page === 'All' || p.page?.toLowerCase() === page?.toLowerCase())
    );
    if (!perm) return false;
    return Boolean(perm[action]);
  };

  const hasDepartmentAccess = (deptCode: string): boolean => {
    if (
      currentUser.roleType === 'super_admin' ||
      currentUser.role_type === 'super_admin' ||
      currentUser.roleName === 'Super Admin' ||
      currentUser.role === 'Super Admin' ||
      currentUser.username === 'admin' ||
      currentUser.username === 'rajesh.admin' ||
      currentUser.roleType === 'admin' ||
      currentUser.role_type === 'admin' ||
      currentUser.isFamilyMember === true ||
      currentUser.is_family_member === true ||
      (typeof currentUser.roleName === 'string' && currentUser.roleName.toLowerCase().includes('admin')) ||
      (typeof currentUser.role === 'string' && currentUser.role.toLowerCase().includes('admin')) ||
      (typeof currentUser.designation === 'string' && currentUser.designation.toLowerCase().includes('super admin')) ||
      (typeof currentUser.designation === 'string' && currentUser.designation.toLowerCase().includes('managing director'))
    ) {
      return true;
    }

    const cleanDept = deptCode?.toLowerCase().trim();

    // If user has specific assignedModules, adhere strictly to assignedModules
    if (currentUser.assignedModules && Array.isArray(currentUser.assignedModules) && currentUser.assignedModules.length > 0) {
      return currentUser.assignedModules.some((m) => {
        const cleanM = (m || '').toLowerCase().trim();
        if (cleanDept === 'accounting' && (cleanM === 'accounts' || cleanM === 'accounting' || cleanM === 'finance' || cleanM === 'accounts & finance')) return true;
        if (cleanDept === 'design' && (cleanM === 'designer' || cleanM === 'design' || cleanM === 'bom')) return true;
        if (cleanDept === 'projects' && (cleanM === 'project' || cleanM === 'projects' || cleanM === 'planning')) return true;
        if (cleanDept === 'quality' && (cleanM === 'qc' || cleanM === 'quality')) return true;
        if (cleanDept === 'store' && (cleanM === 'store' || cleanM === 'warehouse' || cleanM === 'inventory')) return true;
        if (cleanDept === 'purchase' && (cleanM === 'purchase' || cleanM === 'rfq')) return true;
        return cleanM === cleanDept || cleanM.includes(cleanDept) || cleanDept.includes(cleanM);
      });
    }

    return Boolean(
      currentUser.departmentId?.toLowerCase() === cleanDept ||
      currentUser.departmentName?.toLowerCase().includes(cleanDept) ||
      (currentUser.department && currentUser.department.toLowerCase().includes(cleanDept))
    );
  };

  const updateEmployeePermissions = async (
    employeeId: string,
    permissionData: {
      roleType?: string;
      dataScope?: string;
      assignedModules?: string[];
      customPermissions?: Record<string, any>;
      explicitRestrictions?: string[] | any;
      permissionsReviewRequired?: boolean;
      canAssignTasks?: boolean;
      canApproveLeaves?: boolean;
      canManageAttendance?: boolean;
      canExportData?: boolean;
    }
  ) => {
    try {
      const res = await api.employees.updatePermissions(employeeId, permissionData);
      setEmployees((prev) => {
        const updated = prev.map((emp) =>
          emp.id === employeeId || emp.username === employeeId
            ? { ...emp, ...permissionData, ...(res?.user || {}) }
            : emp
        );
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_employees', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });
      if (currentUser?.id === employeeId || currentUser?.username === employeeId) {
        setCurrentUser((prev) => {
          const updated = { ...prev, ...permissionData, ...(res?.user || {}) };
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_currentUser', JSON.stringify(updated)); } catch (_) {}
          }
          return updated;
        });
      }
      return { success: true, message: res?.message || 'Permissions updated successfully' };
    } catch (err: any) {
      console.warn('Failed to update employee permissions on server:', err);
      setEmployees((prev) => {
        const updated = prev.map((emp) =>
          emp.id === employeeId || emp.username === employeeId ? { ...emp, ...permissionData } : emp
        );
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_employees', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });
      if (currentUser?.id === employeeId || currentUser?.username === employeeId) {
        setCurrentUser((prev) => {
          const updated = { ...prev, ...permissionData };
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_currentUser', JSON.stringify(updated)); } catch (_) {}
          }
          return updated;
        });
      }
      return { success: false, error: err?.message || 'Failed to update permissions' };
    }
  };

  // Company & Numbering Updates
  const updateCompany = (data: Partial<CompanySetting>) => {
    setCompany((prev) => {
      const updated = { ...prev, ...data };
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('UMA_ERP_company', JSON.stringify(updated));
        } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'Company Settings', 'Company Profile', 'COMP-01', 'Updated company profile information');
    api.company.update(data).then((res) => {
      if (res && typeof res === 'object') {
        setCompany((prev) => {
          const updated = { ...prev, ...res };
          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem('UMA_ERP_company', JSON.stringify(updated));
            } catch (_) {}
          }
          return updated;
        });
      }
    }).catch((err) => console.warn('Failed to update company on backend:', err));
  };

  const updateNumbering = (id: string, data: Partial<NumberingSetting>) => {
    setNumbering((prev) => {
      const updated = prev.map((n) => (n.id === id ? { ...n, ...data } : n));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_numbering', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'Settings', 'Numbering Series', id, 'Updated numbering series pattern');
    api.patch(`/numbering/${id}/`, data).catch((err) => console.warn('Failed to update numbering:', err));
  };

  const addNumbering = (item: Omit<NumberingSetting, 'id'>) => {
    const newId = `NUM-${String(numbering.length + 1).padStart(3, '0')}`;
    const nextPreview = `${item.prefix}${String((item.currentNumber || 0) + 1).padStart(item.digitCount || 4, '0')}`;
    const newRule: NumberingSetting = {
      ...item,
      id: newId,
      samplePreview: nextPreview,
    };
    setNumbering((prev) => {
      const updated = [newRule, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_numbering', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'Settings', 'Numbering Series', newId, `Added numbering rule for ${item.module} - ${item.docType}`);
    api.post('/numbering/', newRule).catch((err) => console.warn('Failed to add numbering rule on backend:', err));
  };

  const resetNumbering = () => {
    setNumbering(INITIAL_NUMBERING);
    if (typeof window !== 'undefined') {
      try { localStorage.setItem('UMA_ERP_numbering', JSON.stringify(INITIAL_NUMBERING)); } catch (_) {}
    }
    logAction('UPDATE', 'Settings', 'Numbering Series', 'ALL', 'Reset numbering series to defaults');
  };

  // Department CRUD
  const addDepartment = (dept: Omit<Department, 'id' | 'employeeCount'> & { employeeCount?: number }) => {
    const rawId = dept.code ? `dept-${dept.code.toLowerCase()}` : `dept-${Date.now().toString().slice(-4)}`;
    const newDept: Department = {
      ...dept,
      id: rawId,
      employeeCount: dept.employeeCount || 0,
    };
    setDepartments((prev) => {
      const updated = [newDept, ...prev.filter((d) => d.id !== newDept.id)];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_departments', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'Department Management', 'Add Department', newDept.id, `Created department ${newDept.name}`);
    api.departments.create(newDept).catch((err) => console.warn('Failed to add department on backend:', err));
  };

  const updateDepartment = (id: string, dept: Partial<Department>) => {
    setDepartments((prev) => {
      const updated = prev.map((d) => (d.id === id ? { ...d, ...dept } : d));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_departments', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'Department Management', 'Edit Department', id, `Updated department info`);
    api.departments.update(id, dept).catch((err) => console.warn('Failed to update department on backend:', err));
  };

  const deleteDepartment = async (id: string): Promise<{ success: boolean; message?: string; error?: string }> => {
    let apiError: string | null = null;
    try {
      await api.departments.delete(id);
    } catch (err: any) {
      console.warn('Failed to delete department on backend:', err);
      apiError = err?.data?.error || err?.message || 'API request failed';
      if (err?.status === 400 && err?.data?.error) {
        return { success: false, error: err.data.error };
      }
    }

    setDepartments((prev) => {
      const updated = prev.filter((d) => d.id !== id && d.code?.toLowerCase() !== id.toLowerCase());
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_departments', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'Department Management', 'Delete Department', id, `Deleted department ${id}`);
    if (apiError) {
      return { success: true, message: `Department deleted locally (backend note: ${apiError})` };
    }
    return { success: true, message: `Department deleted successfully.` };
  };

  // Role CRUD
  const addRole = (role: Omit<Role, 'id'>) => {
    const newRole: Role = {
      ...role,
      id: `role-${Date.now().toString().slice(-4)}`,
    };
    setRoles((prev) => [newRole, ...prev]);
    logAction('CREATE', 'Role Management', 'Add Role', newRole.id, `Created role ${newRole.name}`);
    api.roles.create(newRole).catch((err) => console.warn('Failed to add role:', err));
  };

  const updateRole = (id: string, role: Partial<Role>) => {
    setRoles((prev) => prev.map((r) => (r.id === id ? { ...r, ...role } : r)));
    logAction('UPDATE', 'Role Management', 'Edit Role', id, `Updated role permissions`);
    api.roles.update(id, role).catch((err) => console.warn('Failed to update role:', err));
  };

  const deleteRole = async (id: string): Promise<{ success: boolean; message?: string; error?: string }> => {
    let apiError: string | null = null;
    try {
      await api.roles.delete(id);
    } catch (err: any) {
      console.warn('Failed to delete role on backend:', err);
      apiError = err?.data?.error || err?.message || 'API request failed';
      if (err?.status === 400 && err?.data?.error) {
        return { success: false, error: err.data.error };
      }
    }

    setRoles((prev) => {
      const updated = prev.filter((r) => r.id !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_roles', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'Role Management', 'Delete Role', id, `Deleted role ${id}`);
    if (apiError) {
      return { success: true, message: `Role deleted locally (backend note: ${apiError})` };
    }
    return { success: true, message: `Role deleted successfully.` };
  };


  // Employee CRUD
  const addEmployee = (emp: Omit<Employee, 'id'> & { id?: string }, alreadySaved = false) => {
    let finish: (ok: boolean) => void = () => {};
    const saved = new Promise<boolean>((resolve) => { finish = resolve; });
    if (alreadySaved && emp.id) {
      setEmployees((prev) => {
        const cleanPrev = deduplicateEmployees(prev);
        const existingIndex = cleanPrev.findIndex((e) => e.id === emp.id);
        const row: Employee = {
          ...emp,
          id: emp.id!,
          name: emp.name || `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || 'Staff',
        };
        return existingIndex !== -1
          ? cleanPrev.map((e, idx) => (idx === existingIndex ? { ...e, ...row } : e))
          : [row, ...cleanPrev];
      });
      finish(true);
      return saved;
    }
    setEmployees((prev) => {
      const cleanPrev = deduplicateEmployees(prev);
      // Check if employee already exists by ID, username, or email
      const existingIndex = cleanPrev.findIndex(
        (e) =>
          (emp.id && e.id === emp.id) ||
          (emp.username && e.username && e.username.toLowerCase() === emp.username.toLowerCase()) ||
          (emp.email && e.email && e.email.toLowerCase() === emp.email.toLowerCase())
      );

      let updated: Employee[];
      if (existingIndex !== -1) {
        // UPDATE existing employee instead of creating a duplicate
        const existing = cleanPrev[existingIndex];
        const updatedEmp: Employee = {
          ...existing,
          ...emp,
          id: existing.id, // Strictly preserve existing ID
          name: emp.name || `${emp.firstName || existing.firstName || ''} ${emp.lastName || existing.lastName || ''}`.trim() || existing.name,
        };
        updated = cleanPrev.map((e, idx) => (idx === existingIndex ? updatedEmp : e));
        logAction('UPDATE', 'User Management', 'Update Staff/Employee Profile', existing.id, `Updated employee ${existing.id} (${updatedEmp.firstName} ${updatedEmp.lastName})`);
        api.employees.update(existing.id, updatedEmp)
          .then(() => finish(true))
          .catch((err) => { saveFailed(`Employee ${updatedEmp.name}`, err); finish(false); });
      } else {
        // Calculate the highest numeric ID to avoid any collision
        let maxNum = 0;
        cleanPrev.forEach((e) => {
          if (e.id && e.id.startsWith('EMP-')) {
            const num = parseInt(e.id.replace('EMP-', ''), 10);
            if (!isNaN(num) && num > maxNum) maxNum = num;
          }
        });
        const newId = (emp.id && emp.id.startsWith('EMP-') && !cleanPrev.some(e => e.id === emp.id))
          ? emp.id
          : `EMP-${String(maxNum + 1).padStart(3, '0')}`;

        const newEmp: Employee = {
          ...emp,
          id: newId,
          name: emp.name || `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || 'Staff',
        };
        updated = [newEmp, ...cleanPrev];
        logAction('CREATE', 'User Management', 'Add Employee', newEmp.id, `Created employee ${newEmp.firstName} ${newEmp.lastName} with ID ${newEmp.id}`);
        api.employees.create(newEmp)
          .then(() => finish(true))
          .catch((err) => {
            setEmployees((list) => list.filter((e) => e.id !== newEmp.id));   // it was never saved
            saveFailed(`Employee ${newEmp.name}`, err);
            finish(false);
          });
      }

      const deduplicated = deduplicateEmployees(updated);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_employees', JSON.stringify(deduplicated)); } catch (_) {}
      }
      return deduplicated;
    });
    return saved;
  };

  const updateEmployee = (id: string, emp: Partial<Employee>) => {
    setEmployees((prev) => {
      const cleanPrev = deduplicateEmployees(prev);
      const targetIndex = cleanPrev.findIndex((e) => e.id === id || e.username === id || e.email === id);

      let updated: Employee[];
      if (targetIndex !== -1) {
        const existing = cleanPrev[targetIndex];
        const updatedEmp: Employee = {
          ...existing,
          ...emp,
          id: existing.id, // Strictly preserve existing ID
          name: emp.name || `${emp.firstName || existing.firstName || ''} ${emp.lastName || existing.lastName || ''}`.trim() || existing.name,
        };
        // Update the item and remove any stray duplicate matching this ID
        updated = cleanPrev
          .map((e, idx) => (idx === targetIndex ? updatedEmp : e))
          .filter((e, idx) => idx === targetIndex || e.id !== existing.id);
      } else {
        // Not found by ID, check if emp.id is in state
        const byEmpId = emp.id ? cleanPrev.findIndex((e) => e.id === emp.id) : -1;
        if (byEmpId !== -1) {
          const existing = cleanPrev[byEmpId];
          const updatedEmp: Employee = {
            ...existing,
            ...emp,
            id: existing.id,
            name: emp.name || `${emp.firstName || existing.firstName || ''} ${emp.lastName || existing.lastName || ''}`.trim() || existing.name,
          };
          updated = cleanPrev.map((e, idx) => (idx === byEmpId ? updatedEmp : e));
        } else {
          // Employee not found, create single record
          const newId = id && id.startsWith('EMP-') ? id : `EMP-${String(cleanPrev.length + 1).padStart(3, '0')}`;
          const newEmp: Employee = {
            ...(emp as Employee),
            id: newId,
            name: emp.name || `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || 'Staff',
          };
          updated = [newEmp, ...cleanPrev];
        }
      }

      const deduplicated = deduplicateEmployees(updated);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_employees', JSON.stringify(deduplicated)); } catch (_) {}
      }
      return deduplicated;
    });

    if (currentUser.id === id || currentUser.username === id) {
      setCurrentUser((prev) => ({ ...prev, ...emp, id: prev.id }));
    }
    logAction('UPDATE', 'User Management', 'Edit Staff/Employee Profile', id, `Updated employee ${id}`);
    if (emp.password) {
      api.employees.resetPassword(id, emp.password).catch((err) => console.warn('Failed to reset password via API:', err));
    }
    return api.employees.update(id, emp)
      .then(() => true)
      .catch((err) => { saveFailed('Employee profile', err); return false; });
  };

  const resetEmployeePassword = async (id: string, password: string): Promise<{ success: boolean; message?: string }> => {
    setEmployees((prev) => {
      const updated = prev.map((e) => (e.id === id || e.username === id || e.email === id ? { ...e, password } : e));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_employees', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    if (currentUser.id === id || currentUser.username === id) {
      setCurrentUser((prev) => ({ ...prev, password }));
    }
    logAction('UPDATE', 'User Management', 'Reset Password', id, `Reset password for employee ${id}`);
    try {
      const res = await api.employees.resetPassword(id, password);
      return { success: true, message: res?.message || 'Password updated successfully' };
    } catch (err: any) {
      console.warn('Backend password reset failed:', err);
      const detail = err?.data?.error || err?.data?.detail || err?.data?.message || err?.message || 'Server did not accept the new password';
      return { success: false, message: `Password NOT changed on server: ${detail}` };
    }
  };

  const deleteEmployee = async (id: string): Promise<{ success: boolean; message?: string; error?: string }> => {
    let apiError: string | null = null;
    try {
      await api.employees.delete(id);
    } catch (err: any) {
      console.warn('Failed to delete employee via API:', err);
      apiError = err?.message || 'API request failed';
    }

    setEmployees((prev) => {
      const updated = prev.filter((e) => e.id !== id && e.username !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_employees', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'User Management', 'Delete Employee', id, `Deleted employee ${id}`);

    if (apiError) {
      return { success: true, message: `Employee ${id} deleted locally (backend note: ${apiError})` };
    }
    return { success: true, message: `Employee ${id} permanently deleted from database and system.` };
  };

  const deactivateEmployee = async (id: string): Promise<{ success: boolean; message?: string; error?: string }> => {
    try {
      const res = await api.employees.deactivate(id);
      setEmployees((prev) =>
        prev.map((e) => (e.id === id || e.username === id ? { ...e, status: 'inactive', isActive: false } : e))
      );
      logAction('UPDATE', 'User Management', 'Deactivate Employee', id, `Deactivated employee ${id}`);
      return { success: true, message: res?.message || 'Employee deactivated successfully' };
    } catch (err: any) {
      console.warn('Deactivate employee API error:', err);
      return { success: false, error: err?.message || 'Failed to deactivate employee' };
    }
  };

  const activateEmployee = async (id: string): Promise<{ success: boolean; message?: string; error?: string }> => {
    try {
      const res = await api.employees.activate(id);
      setEmployees((prev) =>
        prev.map((e) => (e.id === id || e.username === id ? { ...e, status: 'active', isActive: true } : e))
      );
      logAction('UPDATE', 'User Management', 'Activate Employee', id, `Activated employee ${id}`);
      return { success: true, message: res?.message || 'Employee activated successfully' };
    } catch (err: any) {
      console.warn('Activate employee API error:', err);
      return { success: false, error: err?.message || 'Failed to activate employee' };
    }
  };

  const refreshEmployees = async (force = false): Promise<Employee[]> => {
    try {
      const raw = await api.employees.list(force);
      if (Array.isArray(raw)) {
        const cleaned = deduplicateEmployees(raw);
        setEmployees(cleaned);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_employees', JSON.stringify(cleaned)); } catch (_) {}
        }
        return cleaned;
      }
    } catch (err) {
      console.warn('Failed to refresh employees:', err);
    }
    return employees;
  };

  const refreshCurrentUser = async (): Promise<void> => {
    try {
      const meRes = await api.auth.me();
      if (meRes && meRes.username) {
        setCurrentUser((prev) => ({
          ...prev,
          ...meRes,
          name: meRes.name || `${meRes.firstName || ''} ${meRes.lastName || ''}`.trim() || meRes.username,
          role: meRes.role || meRes.roleName || 'Super Admin',
          roleName: meRes.roleName || meRes.role || 'Super Admin',
          department: meRes.department || meRes.departmentName || 'Management',
        }));
      }
    } catch (err) {
      console.warn('Failed to refresh current user:', err);
    }
  };

  // CRM: Leads
  const addLead = async (leadData: Omit<Lead, 'id' | 'leadNo' | 'createdDate'>): Promise<Lead> => {
    const leadNo = getNextDocNumber('lead');
    let newLead: Lead = {
      ...leadData,
      id: leadNo,
      leadNo,
      createdAt: new Date().toISOString(),
      createdDate: new Date().toISOString().split('T')[0],
    };

    // 1. Sync to PythonAnywhere Backend & await real database confirmation
    try {
      const res = await api.crm.leads.create(newLead);
      if (res && (res.id || (res as any).lead_no || (res as any).leadNo)) {
        const finalId = res.id || newLead.id;
        const finalNo = (res as any).lead_no || (res as any).leadNo || finalId;
        newLead = {
          ...newLead,
          ...res,
          contactPerson: newLead.contactPerson || (res.contactPerson !== 'Contact Person' && res.contactPerson !== 'Contact' ? res.contactPerson : '') || '',
          mobile: newLead.mobile || (res.mobile !== '9999999999' ? res.mobile : '') || '',
          email: newLead.email || res.email || '',
          companyName: newLead.companyName || res.companyName || res.company_name || '',
          id: finalId,
          leadNo: finalNo,
        };
      }
      invalidateApiCache('leads');
    } catch (err: any) {
      console.error('Backend lead sync error:', err);
      throw err;
    }

    // 2. Persist in local state and storage
    setLeads((prev) => {
      const updated = deduplicateLeads([newLead, ...prev]);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_leads', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    const leadEquip =
      (newLead.productName && newLead.productName !== 'Process Equipment' && newLead.productName !== 'Industrial Process Equipment'
        ? newLead.productName
        : '') ||
      (newLead.machineType && newLead.machineType !== 'Process Equipment' && newLead.machineType !== 'Industrial Process Equipment'
        ? newLead.machineType
        : '') ||
      '';
    logAction('CREATE', 'CRM', 'Leads', newLead.id, `New Lead for ${newLead.companyName}${leadEquip ? ` (${leadEquip})` : ''}`);
    sendNotification({
      title: 'New Lead Registered',
      message: leadEquip
        ? `${newLead.leadNo}: ${newLead.companyName} requires ${leadEquip}.`
        : `${newLead.leadNo}: New lead registered for ${newLead.companyName}.`,
      type: 'info',
      department: 'crm',
      linkUrl: `/crm/leads/${newLead.id}`,
      priority: newLead.priority === 'urgent' ? 'high' : 'normal',
    });

    // Auto-schedule initial follow-up if nextFollowUpDate was provided during lead registration
    if (newLead.nextFollowUpDate) {
      addFollowUp({
        leadOrCustomerId: newLead.id,
        leadOrCustomerName: `${newLead.companyName} (${newLead.contactPerson})`,
        entityType: 'lead',
        type: 'call',
        assignedToId: newLead.assignedSalesPersonId,
        assignedToName: newLead.assignedSalesPersonName,
        date: newLead.nextFollowUpDate,
        time: '11:00 AM',
        priority: newLead.priority === 'urgent' ? 'high' : 'medium',
        purpose: leadEquip ? `Initial inquiry follow-up for ${leadEquip}` : 'Initial inquiry follow-up',
        notes: newLead.requirementDescription || 'Lead registration initial follow-up',
        status: 'pending',
      });
    }

    return newLead;
  };

  const updateLead = async (id: string, leadData: Partial<Lead>) => {
    const rawId = String(id || '').trim();
    // Locate the matching lead in existing state
    const existing = leads.find((l) => l.id === rawId || l.leadNo === rawId || l.id?.toLowerCase() === rawId.toLowerCase() || l.leadNo?.toLowerCase() === rawId.toLowerCase());
    const targetId = existing?.id || existing?.leadNo || rawId;
    const prevSnapshot = leads;

    setLeads((prev) => {
      const updated = deduplicateLeads(prev.map((l) => (l.id === targetId || l.leadNo === targetId || l.id === rawId || l.leadNo === rawId ? { ...l, ...leadData } : l)));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_leads', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'CRM', 'Leads', targetId, `Updated lead ${targetId}`);
    invalidateApiCache('leads');

    try {
      const res = await api.crm.leads.update(targetId, leadData);
      if (res && res.id) {
        setLeads((prev) => {
          const updated = deduplicateLeads(prev.map((l) => (l.id === targetId || l.id === res.id || l.leadNo === res.leadNo ? { ...l, ...res } : l)));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_leads', JSON.stringify(updated)); } catch (_) {}
          }
          return updated;
        });
      }
      return res;
    } catch (err) {
      // Revert optimistic update so UI never claims an unsaved status/change is stored in DB
      setLeads(prevSnapshot);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_leads', JSON.stringify(prevSnapshot)); } catch (_) {}
      }
      console.warn('Failed to update lead on backend:', err);
      throw err;
    }
  };

  const deleteLead = async (id: string) => {
    const rawId = String(id || '').trim();
    const existing = leads.find((l) => l.id === rawId || l.leadNo === rawId || l.id?.toLowerCase() === rawId.toLowerCase() || l.leadNo?.toLowerCase() === rawId.toLowerCase());
    const targetId = existing?.id || existing?.leadNo || rawId;

    setLeads((prev) => {
      const updated = prev.filter((l) => l.id !== targetId && l.leadNo !== targetId && l.id !== rawId && l.leadNo !== rawId);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_leads', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'CRM', 'Leads', targetId, `Deleted lead ${targetId}`);
    invalidateApiCache('leads');

    try {
      await api.crm.leads.delete(targetId);
    } catch (err) {
      console.warn('Failed to delete lead on backend:', err);
    }
  };

  const convertLeadToCustomer = async (leadId: string): Promise<{ customer: Customer; enquiry?: Enquiry; opportunity?: Opportunity }> => {
    const lead = leads.find((l) => l.id === leadId || l.leadNo === leadId);
    if (!lead) throw new Error('Lead not found');

    // Call backend first so Customer, Enquiry, Opportunity IDs and all address/tax fields come from the database
    const res = await api.crm.leads.convert(lead.id);
    const serverCust = res?.customer || res;
    if (!serverCust?.id) {
      throw new Error('Server did not return a converted customer record.');
    }

    const newCustomer: Customer = {
      id: serverCust.id,
      customerCode: serverCust.customerCode || serverCust.customer_code || serverCust.id,
      customerType: serverCust.customerType || serverCust.customer_type || 'company',
      companyName: serverCust.companyName || serverCust.company_name || lead.companyName,
      industry: serverCust.industry || lead.industry || 'Manufacturing',
      gstin: serverCust.gstin ?? lead.gstin ?? '',
      pan: serverCust.pan || (serverCust.gstin && String(serverCust.gstin).length >= 12 ? String(serverCust.gstin).slice(2, 12) : '') || '',
      website: serverCust.website ?? lead.website ?? '',
      contactPerson: serverCust.contactPerson || serverCust.contact_person || lead.contactPerson,
      designation: serverCust.designation ?? lead.designation ?? '',
      mobile: serverCust.mobile ?? lead.mobile ?? '',
      email: serverCust.email ?? lead.email ?? '',
      whatsapp: serverCust.whatsapp ?? lead.whatsapp ?? '',
      billingAddress: serverCust.billingAddress || serverCust.billing_address || lead.address || '',
      shippingAddress: serverCust.shippingAddress || serverCust.shipping_address || lead.address || '',
      city: serverCust.city || lead.city || '',
      state: serverCust.state || lead.state || '',
      country: serverCust.country || lead.country || 'India',
      pincode: serverCust.pincode || lead.pincode || '',
      paymentTerms: serverCust.paymentTerms || serverCust.payment_terms || '30% advance, balance against PI',
      creditLimit: Number(serverCust.creditLimit ?? serverCust.credit_limit ?? 0),
      currency: serverCust.currency || 'INR (₹)',
      category: serverCust.category || 'standard',
      assignedSalesPerson: serverCust.assignedSalesPerson || serverCust.assigned_sales_person || lead.assignedSalesPersonName,
      createdDate: serverCust.createdDate || serverCust.created_date || new Date().toISOString().split('T')[0],
    };

    setCustomers((prev) => {
      const updated = deduplicateCustomers([newCustomer, ...prev]);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_customers', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    const serverOpp = res?.opportunity;
    let newOpp: Opportunity | undefined;
    if (serverOpp?.id) {
      newOpp = {
        ...serverOpp,
        id: serverOpp.id,
        opportunityNo: serverOpp.opportunityNo || serverOpp.opportunity_no || serverOpp.id,
        leadId: serverOpp.leadId || serverOpp.lead_id || lead.id,
        customerId: serverOpp.customerId || serverOpp.customer_id || newCustomer.id,
        customerName: serverOpp.customerName || serverOpp.customer_name || newCustomer.companyName,
      };
      setOpportunities((prev) => {
        const updated = [newOpp!, ...prev.filter((o) => o.id !== newOpp!.id && o.opportunityNo !== newOpp!.opportunityNo)];
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_opportunities', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });
    }

    const serverEnq = res?.enquiry;
    let newEnq: Enquiry | undefined;
    if (serverEnq?.id) {
      newEnq = {
        ...serverEnq,
        id: serverEnq.id,
        enquiryNo: serverEnq.enquiryNo || serverEnq.enquiry_no || serverEnq.id,
      };
      setEnquiries((prev) => {
        const updated = [newEnq!, ...prev.filter((e) => e.id !== newEnq!.id && e.enquiryNo !== newEnq!.enquiryNo)];
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_enquiries', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });
    }

    invalidateApiCache('leads');
    invalidateApiCache('customers');
    invalidateApiCache('enquiries');
    invalidateApiCache('opportunities');

    // Update local lead state to match backend (backend already updated status & converted_*_id)
    setLeads((prev) => {
      const updated = deduplicateLeads(
        prev.map((l) =>
          l.id === lead.id || l.leadNo === lead.leadNo
            ? {
                ...l,
                status: 'won',
                convertedCustomerId: newCustomer.id,
                convertedOpportunityId: newOpp?.id || l.convertedOpportunityId,
                convertedEnquiryId: newEnq?.id || l.convertedEnquiryId,
              }
            : l
        )
      );
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_leads', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    logAction('APPROVE', 'CRM', 'Convert Lead', lead.id, `Converted lead to Customer ${newCustomer.companyName} (${newCustomer.customerCode})${newOpp ? `, Opportunity ${newOpp.opportunityNo}` : ''}`);
    return { customer: newCustomer, enquiry: newEnq, opportunity: newOpp };
  };

  // Customers
  const addCustomer = (custData: Omit<Customer, 'id' | 'customerCode' | 'createdDate'>): Customer => {
    const custId = `CUST-2026-${String(customers.length + 1).padStart(4, '0')}`;
    const newCust: Customer = {
      ...custData,
      id: custId,
      customerCode: `CUST-${String(customers.length + 1).padStart(3, '0')}`,
      createdDate: new Date().toISOString().split('T')[0],
    };
    setCustomers((prev) => {
      const updated = deduplicateCustomers([newCust, ...prev]);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_customers', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'CRM', 'Customers', custId, `Added Customer ${newCust.companyName}`);
    // Sync to PythonAnywhere Backend
    api.crm.customers.create(newCust).then((res) => {
      if (res && res.id) {
        setCustomers((prev) => {
          const updated = deduplicateCustomers(prev.map((c) => (c.id === custId || c.customerCode === newCust.customerCode ? { ...c, ...res } : c)));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_customers', JSON.stringify(updated)); } catch (_) {}
          }
          return updated;
        });
      }
    }).catch((err) => {
      // the server refused it: take the customer off the list again and say why, instead of looking saved
      console.warn('Failed to sync customer to backend:', err);
      setCustomers((prev) => {
        const updated = prev.filter((c) => c.id !== custId);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_customers', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });
      const d = (err as any)?.data;
      const detail = d && typeof d === 'object' ? Object.entries(d).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : v}`).join(' · ') : (err as any)?.message || '';
      toast.error(`Customer "${newCust.companyName}" was NOT saved. ${detail}`.trim());
    });
    return newCust;
  };

  const updateCustomer = (id: string, custData: Partial<Customer>) => {
    setCustomers((prev) => {
      const updated = deduplicateCustomers(prev.map((c) => (c.id === id || c.customerCode === id ? { ...c, ...custData } : c)));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_customers', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'CRM', 'Customers', id, `Updated Customer ${id}`);
    api.crm.customers.update(id, custData).catch((err) => { console.warn('Failed to update customer on backend:', err); toast.error('Customer changes were NOT saved on the server. Please check the fields and save again.'); });
  };

  const deleteCustomer = (id: string) => {
    setCustomers((prev) => {
      const updated = prev.filter((c) => c.id !== id && c.customerCode !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_customers', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'CRM', 'Customers', id, `Deleted Customer ${id}`);
    api.crm.customers.delete(id).catch((err) => console.warn('Failed to delete customer on backend:', err));
  };

  const addContact = (contact: Omit<Contact, 'id'>) => {
    const newContact: Contact = {
      ...contact,
      id: `CONT-${Date.now().toString().slice(-4)}`,
    };
    setContacts((prev) => [newContact, ...prev]);
    logAction('CREATE', 'CRM', 'Contacts', newContact.id, `Added Contact ${newContact.name}`);
    api.crm.contacts.create(newContact).then((res) => {
      if (res && res.id) {
        setContacts((prev) => prev.map((c) => (c.id === newContact.id ? { ...c, ...res } : c)));
      }
    }).catch((err) => console.warn('Failed to sync contact to backend:', err));
  };

  // Enquiries & Opportunities
  const addEnquiry = (enqData: Omit<Enquiry, 'id' | 'enquiryNo' | 'enquiryDate'>): Enquiry => {
    const enqNo = getNextDocNumber('enquiry');
    const newEnq: Enquiry = {
      ...enqData,
      id: enqNo,
      enquiryNo: enqNo,
      createdAt: new Date().toISOString(),
      enquiryDate: new Date().toISOString().split('T')[0],
    };
    setEnquiries((prev) => {
      const updated = [newEnq, ...prev.filter((e) => e.id !== enqNo)];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_enquiries', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'CRM', 'Enquiries', enqNo, `Created Enquiry ${enqNo}`);
    if (newEnq.leadId) {
      updateLead(newEnq.leadId, {
        contactPerson: newEnq.contactPerson || undefined,
        mobile: newEnq.contactMobile || undefined,
        email: newEnq.customerEmail || undefined,
        companyName: newEnq.customerName || undefined,
        convertedEnquiryId: enqNo,
        status: 'requirement_received',
      }).catch((err) => console.warn('Failed to sync lead from enquiry:', err));
    }
    api.crm.enquiries.create(newEnq).then((res) => {
      if (res && res.id) {
        setEnquiries((prev) => {
          const updated = prev.map((e) => (e.id === enqNo ? { ...e, ...res } : e));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_enquiries', JSON.stringify(updated)); } catch (_) {}
          }
          return updated;
        });
      }
    }).catch((err) => console.warn('Failed to sync enquiry to backend:', err));
    return newEnq;
  };

  const updateEnquiry = (id: string, enqData: Partial<Enquiry>) => {
    setEnquiries((prev) => {
      const updated = prev.map((e) => (e.id === id || e.enquiryNo === id ? { ...e, ...enqData } : e));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_enquiries', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'CRM', 'Enquiries', id, `Updated Enquiry ${id}`);
    const targetLeadId = enqData.leadId || enquiries.find((e) => e.id === id || e.enquiryNo === id)?.leadId;
    if (targetLeadId) {
      updateLead(targetLeadId, {
        contactPerson: enqData.contactPerson || undefined,
        mobile: enqData.contactMobile || undefined,
        email: enqData.customerEmail || undefined,
        companyName: enqData.customerName || undefined,
      }).catch((err) => console.warn('Failed to sync lead from enquiry update:', err));
    }
    api.crm.enquiries.update(id, enqData).catch((err) => console.warn('Failed to update enquiry on backend:', err));
  };

  const deleteEnquiry = (id: string) => {
    setEnquiries((prev) => {
      const updated = prev.filter((e) => e.id !== id && e.enquiryNo !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_enquiries', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'CRM', 'Enquiries', id, `Deleted Enquiry ${id}`);
    api.crm.enquiries.delete(id).catch((err) => console.warn('Failed to delete enquiry on backend:', err));
  };

  const convertLeadToEnquiry = async (leadId: string): Promise<Enquiry> => {
    const lead = leads.find((l) => l.id === leadId || l.leadNo === leadId);
    if (!lead) throw new Error('Lead not found');

    if (lead.convertedEnquiryId) {
      const existing = enquiries.find((e) => e.id === lead.convertedEnquiryId || e.enquiryNo === lead.convertedEnquiryId);
      if (existing) return existing;
    }

    // Call backend first so the enquiry number stored, displayed, and notified matches the database
    const res = await api.crm.leads.convertToEnquiry(lead.id);
    const serverEnq = res?.enquiry || res;
    const enqNo = String(serverEnq?.enquiryNo || serverEnq?.enquiry_no || serverEnq?.id || '').trim();
    if (!enqNo) {
      throw new Error('Server did not return an enquiry number.');
    }

    const rawProd = String(serverEnq?.machineProduct || serverEnq?.machine_product || lead.productName || '').trim();
    const equipLabel =
      (rawProd && rawProd !== 'Process Equipment' && rawProd !== 'Industrial Process Equipment' ? rawProd : '') ||
      String(serverEnq?.machineType || serverEnq?.machine_type || lead.machineType || '').trim() ||
      rawProd;

    const newEnq: Enquiry = {
      ...serverEnq,
      id: serverEnq?.id || enqNo,
      enquiryNo: enqNo,
      leadId: serverEnq?.leadId || serverEnq?.lead_id || lead.id,
      customerId: serverEnq?.customerId || serverEnq?.customer_id || lead.convertedCustomerId || '',
      customerName: serverEnq?.customerName || serverEnq?.customer_name || lead.companyName,
      customerEmail: serverEnq?.customerEmail || serverEnq?.customer_email || lead.email || '',
      contactPerson: serverEnq?.contactPerson || serverEnq?.contact_person || lead.contactPerson || '',
      contactMobile: serverEnq?.contactMobile || serverEnq?.contact_mobile || lead.mobile || '',
      enquiryDate: serverEnq?.enquiryDate || serverEnq?.enquiry_date || new Date().toISOString().split('T')[0],
      requirement: serverEnq?.requirement || lead.requirementDescription || (equipLabel ? `Enquiry for ${equipLabel}` : ''),
      machineProduct: equipLabel,
      quantity: Number(serverEnq?.quantity ?? lead.quantity) || 1,
      specification: serverEnq?.specification || lead.capacity || lead.machineType || '',
      expectedDelivery: serverEnq?.expectedDelivery || serverEnq?.expected_delivery || lead.expectedDelivery || '',
      assignedPersonId: serverEnq?.assignedPersonId || serverEnq?.assigned_person_id || lead.assignedSalesPersonId || currentUser.id || '',
      assignedPersonName: serverEnq?.assignedPersonName || serverEnq?.assigned_person_name || lead.assignedSalesPersonName || `${currentUser.firstName} ${currentUser.lastName}` || 'Sales Engineer',
      status: serverEnq?.status || 'new',
    };

    invalidateApiCache('enquiries');
    invalidateApiCache('leads');

    setEnquiries((prev) => {
      const updated = [newEnq, ...prev.filter((e) => e.id !== newEnq.id && e.enquiryNo !== enqNo)];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_enquiries', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    setLeads((prev) => {
      const updated = deduplicateLeads(
        prev.map((l) =>
          l.id === lead.id || l.leadNo === lead.leadNo
            ? { ...l, convertedEnquiryId: newEnq.id, status: 'requirement_received' }
            : l
        )
      );
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_leads', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    logAction('APPROVE', 'CRM', 'Convert Lead to Enquiry', lead.id, `Converted lead to Enquiry ${enqNo}`);
    if (!res?.already_exists) {
      sendNotification({
        title: 'Enquiry Generated from Lead',
        message: equipLabel
          ? `${enqNo}: ${newEnq.customerName} requires ${equipLabel}.`
          : `${enqNo}: Enquiry created for ${newEnq.customerName}.`,
        type: 'info',
        department: 'crm',
        linkUrl: `/crm/enquiries/${encodeURIComponent(enqNo)}`,
        priority: 'normal',
      });
    }

    return newEnq;
  };

  const addOpportunity = (oppData: Omit<Opportunity, 'id' | 'opportunityNo'>): Opportunity => {
    const oppNo = getNextDocNumber('opportunity');
    const newOpp: Opportunity = {
      ...oppData,
      id: oppNo,
      opportunityNo: oppNo,
    };
    setOpportunities((prev) => [newOpp, ...prev]);
    logAction('CREATE', 'CRM', 'Opportunities', oppNo, `Created Opportunity ${oppNo}`);
    api.crm.opportunities.create(newOpp).then((res) => {
      if (res && res.id) {
        setOpportunities((prev) => prev.map((o) => (o.id === oppNo ? { ...o, ...res } : o)));
      }
    }).catch((err) => console.warn('Failed to sync opportunity to backend:', err));
    return newOpp;
  };

  const updateOpportunity = (id: string, oppData: Partial<Opportunity>) => {
    setOpportunities((prev) => prev.map((o) => (o.id === id ? { ...o, ...oppData } : o)));
    logAction('UPDATE', 'CRM', 'Opportunities', id, `Updated Opportunity ${id}`);
    api.crm.opportunities.update(id, oppData).catch((err) => console.warn('Failed to update opportunity on backend:', err));
  };

  // Follow-ups & Visits & Exhibitions
  // Latest list, also visible to a second call made before the next render
  const followUpsRef = useRef<FollowUp[]>(followUps);
  followUpsRef.current = followUps;
  // Server calls for one follow-up run in order (create before update)
  const followUpQueue = useRef<Record<string, Promise<string>>>({});

  const saveFollowUps = (list: FollowUp[]) => {
    followUpsRef.current = list;
    setFollowUps(list);
    if (typeof window !== 'undefined') {
      try { localStorage.setItem('UMA_ERP_followUps', JSON.stringify(list)); } catch (_) {}
    }
  };

  const queueFollowUp = (id: string, job: (serverId: string) => Promise<any>) => {
    const previous = followUpQueue.current[id] || Promise.resolve(id);
    followUpQueue.current[id] = previous.then(async (serverId) => {
      try {
        const res: any = await job(serverId);
        return String(res?.id || serverId);
      } catch (err) {
        console.warn('Failed to sync follow-up:', err);
        return serverId;
      }
    });
  };

  const addFollowUp = (flwData: Omit<FollowUp, 'id' | 'followUpNo'>): FollowUp => {
    const list = followUpsRef.current;
    const { id: _id, followUpNo: _no, ...data } = flwData as Partial<FollowUp>;
    const existing = findCompanyFollowUp(list, flwData);

    if (existing) {
      const merged = mergeFollowUp(existing, data);
      saveFollowUps([merged, ...list.filter((f) => f.id !== existing.id)]);
      logAction('UPDATE', 'CRM', 'Follow-ups', merged.id, `Added follow-up for ${merged.leadOrCustomerName}`);
      const { id, followUpNo, ...updates } = merged;
      queueFollowUp(id, (serverId) => api.crm.followUps.update(serverId, updates));
      toast.success(`Added to existing follow-up ${followUpNo || id}`);
      return merged;
    }

    const flwNo = nextFollowUpNo(list);
    const newFlw = { ...data, id: flwNo, followUpNo: flwNo } as FollowUp;
    saveFollowUps([newFlw, ...list]);
    logAction('CREATE', 'CRM', 'Follow-ups', flwNo, `Scheduled follow-up for ${newFlw.leadOrCustomerName}`);
    queueFollowUp(flwNo, async () => {
      const res: any = await api.crm.followUps.create(newFlw);
      if (res?.id && res.id !== flwNo) {
        const no = res.followUpNo || res.follow_up_no || res.id;
        saveFollowUps(followUpsRef.current.map((f) => (f.id === flwNo ? { ...f, id: String(res.id), followUpNo: no } : f)));
        followUpQueue.current[String(res.id)] = followUpQueue.current[flwNo];
      }
      return res;
    });
    return newFlw;
  };

  const updateFollowUp = (id: string, updates: Partial<FollowUp>) => {
    saveFollowUps(followUpsRef.current.map((f) => (f.id === id || f.followUpNo === id ? { ...f, ...updates } : f)));
    logAction('UPDATE', 'CRM', 'Follow-ups', id, `Updated follow-up: ${id}`);
    queueFollowUp(id, (serverId) => api.crm.followUps.update(serverId, updates));
  };

  const completeFollowUp = (id: string, notes: string, nextDate?: string) => {
    saveFollowUps(followUpsRef.current.map((f) =>
      f.id === id ? { ...f, status: 'completed' as const, completedNotes: notes, nextFollowUpDate: nextDate } : f
    ));
    logAction('UPDATE', 'CRM', 'Follow-ups', id, `Completed follow-up: ${notes}`);
    queueFollowUp(id, async (serverId) => {
      await api.crm.followUps.complete(serverId, { notes, nextDate });
    });
  };

  const addSiteVisit = (visitData: Omit<SiteVisit, 'id' | 'visitNo'>): SiteVisit => {
    const visitNo = getNextDocNumber('visit');
    const newVisit: SiteVisit = {
      ...visitData,
      id: visitNo,
      visitNo,
    };
    setSiteVisits((prev) => {
      const updated = [newVisit, ...prev.filter((v) => v.id !== visitNo && v.visitNo !== visitNo)];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_siteVisits', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'CRM', 'Visits', visitNo, `Logged site visit to ${newVisit.customerName}`);
    api.crm.siteVisits.create(newVisit).then((res) => {
      if (res && (res.id || res.visit_no || res.visitNo)) {
        const normalized: SiteVisit = {
          id: String(res.id || res.visit_no || res.visitNo || visitNo),
          visitNo: res.visitNo || res.visit_no || visitNo,
          customerId: res.customerId || res.customer_id || newVisit.customerId,
          customerName: res.customerName || res.customer_name || newVisit.customerName,
          leadId: res.leadId || res.lead_id || newVisit.leadId,
          enquiryId: res.enquiryId || res.enquiry_id || newVisit.enquiryId,
          contactPerson: res.contactPerson || res.contact_person || newVisit.contactPerson,
          contactMobile: res.contactMobile || res.contact_mobile || newVisit.contactMobile,
          visitDate: res.visitDate || res.visit_date || newVisit.visitDate,
          location: res.location || newVisit.location,
          employeeId: res.employeeId || res.employee_id || newVisit.employeeId,
          employeeName: res.employeeName || res.employee_name || newVisit.employeeName,
          purpose: res.purpose || newVisit.purpose,
          discussionNotes: res.discussionNotes || res.discussion_notes || res.discussionSummary || newVisit.discussionNotes,
          requirementDetails: res.requirementDetails || res.requirement_details || newVisit.requirementDetails,
          siteMeasurements: res.siteMeasurements || res.site_measurements || newVisit.siteMeasurements,
          operatingConditions: res.operatingConditions || res.operating_conditions || newVisit.operatingConditions,
          technicalObservations: res.technicalObservations || res.technical_observations || newVisit.technicalObservations,
          pendingClarifications: res.pendingClarifications || res.pending_clarifications || newVisit.pendingClarifications,
          attachments: res.attachments || newVisit.attachments || [],
          status: res.status || newVisit.status || 'scheduled',
          outcome: res.outcome || newVisit.outcome,
          nextAction: res.nextAction || res.next_action || newVisit.nextAction,
          nextFollowUpDate: res.nextFollowUpDate || res.next_follow_up_date || newVisit.nextFollowUpDate,
        };
        setSiteVisits((prev) => {
          const updated = prev.map((v) => (v.id === visitNo || v.visitNo === visitNo ? normalized : v));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_siteVisits', JSON.stringify(updated)); } catch (_) {}
          }
          return updated;
        });
      }
    }).catch((err) => console.warn('Failed to sync visit:', err));
    return newVisit;
  };

  const updateSiteVisit = (id: string, visitData: Partial<SiteVisit>) => {
    setSiteVisits((prev) => {
      const updated = prev.map((v) => (v.id === id || v.visitNo === id ? { ...v, ...visitData } : v));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_siteVisits', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'CRM', 'Visits', id, `Updated site visit record ${id}`);
    api.crm.siteVisits.update(id, visitData).catch((err) => console.warn('Failed to update visit via API:', err));
  };

  const deleteSiteVisit = (id: string) => {
    setSiteVisits((prev) => {
      const updated = prev.filter((v) => v.id !== id && v.visitNo !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_siteVisits', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'CRM', 'Visits', id, `Deleted site visit record ${id}`);
    api.crm.siteVisits.delete(id).catch((err) => console.warn('Failed to delete visit via API:', err));
  };

  const addExhibition = (expoData: Omit<Exhibition, 'id'>): Exhibition => {
    let maxNum = 0;
    exhibitions.forEach((e) => {
      if (e.id && e.id.startsWith('EXPO-2026-')) {
        const num = parseInt(e.id.replace('EXPO-2026-', ''), 10);
        if (!isNaN(num) && num > maxNum) maxNum = num;
      }
    });
    const newId = `EXPO-2026-${String(maxNum + 1).padStart(2, '0')}`;
    const newExpo: Exhibition = {
      ...expoData,
      id: newId,
    };
    setExhibitions((prev) => {
      const updated = [newExpo, ...prev.filter((e) => e.id !== newId)];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_exhibitions', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'CRM', 'Exhibitions', newId, `Registered Exhibition ${newExpo.expoName}`);
    api.crm.exhibitions.create(newExpo).then((res) => {
      if (res && res.id) {
        const normalized: Exhibition = {
          id: String(res.id || newId),
          expoName: res.expoName || res.expo_name || newExpo.expoName,
          organizer: res.organizer || newExpo.organizer,
          location: res.location || newExpo.location,
          venue: res.venue || newExpo.venue || '',
          city: res.city || newExpo.city || '',
          country: res.country || newExpo.country || 'India',
          participationStatus: res.participationStatus || res.participation_status || newExpo.participationStatus || 'upcoming',
          startDate: res.startDate || res.start_date || newExpo.startDate,
          endDate: res.endDate || res.end_date || newExpo.endDate,
          stallNumber: res.stallNumber || res.stall_number || newExpo.stallNumber,
          contactPerson: res.contactPerson || res.contact_person || newExpo.contactPerson,
          budget: Number(res.budget) || newExpo.budget,
          actualExpenses: Number(res.actualExpenses || res.actual_expenses || newExpo.actualExpenses || 0),
          assignedTeam: Array.isArray(res.assignedTeam) ? res.assignedTeam : (Array.isArray(res.assigned_team) ? res.assigned_team : newExpo.assignedTeam),
          productsDisplayed: res.productsDisplayed || res.products_displayed || newExpo.productsDisplayed,
          notes: res.notes || newExpo.notes,
          totalContacts: Number(res.totalContacts) || Number(res.total_contacts) || newExpo.totalContacts,
          qualifiedLeads: Number(res.qualifiedLeads) || Number(res.qualified_leads) || newExpo.qualifiedLeads,
          quotationsSent: Number(res.quotationsSent) || Number(res.quotations_sent) || newExpo.quotationsSent,
          convertedCustomers: Number(res.convertedCustomers) || Number(res.converted_customers) || newExpo.convertedCustomers,
        };
        setExhibitions((prev) => {
          const updated = prev.map((e) => (e.id === newId ? normalized : e));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_exhibitions', JSON.stringify(updated)); } catch (_) {}
          }
          return updated;
        });
      }
    }).catch((err) => console.warn('Failed to sync exhibition:', err));
    return newExpo;
  };

  const updateExhibition = (id: string, expoData: Partial<Exhibition>) => {
    setExhibitions((prev) => {
      const updated = prev.map((e) => (e.id === id ? { ...e, ...expoData } : e));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_exhibitions', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'CRM', 'Exhibitions', id, `Updated exhibition record ${id}`);
    api.crm.exhibitions.update(id, expoData).catch((err) => console.warn('Failed to update exhibition via API:', err));
  };

  const deleteExhibition = (id: string) => {
    setExhibitions((prev) => {
      const updated = prev.filter((e) => e.id !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_exhibitions', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'CRM', 'Exhibitions', id, `Deleted exhibition record ${id}`);
    api.crm.exhibitions.delete(id).catch((err) => console.warn('Failed to delete exhibition via API:', err));
  };

  // Quotations & Multi-Revision Engine
  const addQuotation = (quoData: Omit<Quotation, 'id' | 'quotationNumber'>): Quotation => {
    // Check if duplicate quotation already exists for same customer + product + amount in draft
    const custClean = (quoData.customerName || '').toLowerCase().trim();
    const prodClean = (quoData.latestSummary?.machineProduct || '').toLowerCase().trim();
    const amountClean = Math.round(Number(quoData.latestSummary?.grandTotal) || 0);

    const existingDraft = quotations.find((q) => {
      const qCust = (q.customerName || '').toLowerCase().trim();
      const qProd = (q.latestSummary?.machineProduct || '').toLowerCase().trim();
      const qAmt = Math.round(Number(q.latestSummary?.grandTotal) || 0);
      const isDraft = !q.latestSummary?.status || q.latestSummary.status === 'draft';
      const sameEnq = quoData.enquiryId && q.enquiryId === quoData.enquiryId;
      const sameCustProd = qCust && custClean && qCust === custClean && qProd && prodClean && qProd === prodClean && qAmt === amountClean;
      return isDraft && (sameEnq || sameCustProd);
    });

    if (existingDraft) {
      const updatedQuo: Quotation = {
        ...existingDraft,
        ...quoData,
        id: existingDraft.id,
        quotationNumber: existingDraft.quotationNumber,
        revisions: quoData.revisions && quoData.revisions.length > 0 ? quoData.revisions : existingDraft.revisions,
        latestSummary: quoData.latestSummary || existingDraft.latestSummary,
      };
      setQuotations((prev) => {
        const updated = deduplicateQuotations(prev.map((q) => (q.id === existingDraft.id ? updatedQuo : q)));
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_quotations', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });
      api.crm.quotations.update(existingDraft.id, updatedQuo).catch(() => {});
      return updatedQuo;
    }

    const existingNums = quotations.map((q) => {
      const match = (q.quotationNumber || q.id || '').match(/QT-2026-(\d+)/);
      return match ? parseInt(match[1], 10) : 0;
    });
    const maxNum = Math.max(132, ...existingNums);
    const nextNum = maxNum + 1;
    const quoNo = `QT-2026-${String(nextNum).padStart(4, '0')}`;
    const newQuo: Quotation = {
      ...quoData,
      id: quoNo,
      quotationNumber: quoNo,
    };
    setQuotations((prev) => {
      const filtered = prev.filter((q) => q.id !== quoNo && q.quotationNumber !== quoNo);
      const updated = deduplicateQuotations([newQuo, ...filtered]);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_quotations', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    // Automatically link & update matching Enquiry (do not mark quotation_sent until actually emailed)
    setEnquiries((prev) => {
      const updated = prev.map((e) => {
        const isMatch =
          (quoData.enquiryId && (e.id === quoData.enquiryId || e.enquiryNo === quoData.enquiryId)) ||
          (quoData.customerId && e.customerId === quoData.customerId && !e.quotationId);
        if (isMatch) {
          return {
            ...e,
            quotationId: quoNo,
            status: (e.status === 'quotation_sent' ? 'quotation_sent' : 'under_review') as any,
          };
        }
        return e;
      });
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_enquiries', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    // Automatically update matching Lead to quotation_pending (not quotation_sent until actually sent)
    setLeads((prev) => {
      const updated = prev.map((l) => {
        const isMatch =
          (quoData.enquiryId && l.convertedEnquiryId === quoData.enquiryId) ||
          (quoData.customerId && l.convertedCustomerId === quoData.customerId);
        if (isMatch) {
          return {
            ...l,
            convertedQuotationId: quoNo,
            status: (l.status === 'quotation_sent' || l.status === 'won' ? l.status : 'quotation_pending') as any,
          };
        }
        return l;
      });
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_leads', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    logAction('CREATE', 'CRM', 'Quotations', quoNo, `Generated Quotation ${quoNo} (Rev-00) for ₹${newQuo.latestSummary?.grandTotal || 0}`);
    sendNotification({
      title: 'Quotation Ready for Approval',
      message: `${quoNo} for ${newQuo.customerName} requires Manager Review.`,
      type: 'approval_request',
      department: 'crm',
      linkUrl: `/crm/quotations/${quoNo}`,
      priority: 'high',
    });
    api.crm.quotations.create(newQuo).then((res) => {
      if (res && (res.id || res.quotationNumber)) {
        setQuotations((prev) => {
          const updated = prev.map((q) => (q.id === quoNo ? { ...q, ...res, id: res.id || quoNo, quotationNumber: res.quotationNumber || quoNo } : q));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_quotations', JSON.stringify(updated)); } catch (_) {}
          }
          return updated;
        });
      }
    }).catch((err) => console.warn('Failed to sync quotation to backend:', err));
    return newQuo;
  };

  const addQuotationRevision = (quotationId: string, revision: QuotationRevision) => {
    setQuotations((prev) => {
      const updated = prev.map((q) => {
        if (q.id !== quotationId) return q;
        return {
          ...q,
          currentRevision: revision.revisionNumber,
          revisions: [...q.revisions, revision],
          latestSummary: {
            grandTotal: revision.grandTotal,
            status: revision.status,
            machineProduct: revision.items[0]?.productName || q.latestSummary.machineProduct,
          },
        };
      });
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_quotations', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'CRM', 'Quotation Revision', quotationId, `Created revision ${revision.revisionNumber}`);
    api.crm.quotations.addRevision(quotationId, revision).catch((err) => console.warn('Failed to sync quotation revision:', err));
  };

  const updateQuotationRevision = async (quotationId: string, revisionNumber: string, items: QuotationItem[]) => {
    const before = quotations;
    const nextItems = items.map((it) => ({ ...it, amount: itemAmount(it) }));
    const totals = computeQuotationTotals(nextItems);
    const apply = (list: Quotation[]) =>
      list.map((q) => {
        if (q.id !== quotationId) return q;
        return {
          ...q,
          revisions: q.revisions.map((r) => (r.revisionNumber === revisionNumber ? { ...r, items: nextItems, ...totals } : r)),
          latestSummary: q.currentRevision === revisionNumber ? { ...q.latestSummary, grandTotal: totals.grandTotal } : q.latestSummary,
        };
      });
    const persist = (list: Quotation[]) => {
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_quotations', JSON.stringify(list)); } catch (_) {}
      }
    };

    const updated = apply(before);
    setQuotations(updated);
    persist(updated);
    try {
      try {
        await api.crm.quotations.updateRevision(quotationId, { revisionNumber, items: nextItems });
      } catch (err: any) {
        // Older server without the dedicated endpoint: save the revisions list instead
        if (err?.status === 404 || err?.status === 405) {
          const rev = updated.find((q) => q.id === quotationId)?.revisions;
          await api.crm.quotations.update(quotationId, { revisions: rev });
        } else {
          throw err;
        }
      }
      logAction('UPDATE', 'CRM', 'Quotation Revision', quotationId, `Edited quantities / prices of ${revisionNumber} (total ₹${totals.grandTotal})`);
      dropApproval(quotationId, revisionNumber, before);
    } catch (err) {
      setQuotations(before);
      persist(before);
      throw err;
    }
  };

  const updateQuotationFull = async (quotationId: string, payload: QuotationFullUpdate) => {
    const before = quotations;
    const nextItems = payload.items.map((it) => ({ ...it, amount: itemAmount(it) }));
    const totals = computeQuotationTotals(nextItems);
    const persist = (list: Quotation[]) => {
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_quotations', JSON.stringify(list)); } catch (_) {}
      }
    };
    const updated = before.map((q) => {
      if (q.id !== quotationId) return q;
      const isCurrent = q.currentRevision === payload.revisionNumber;
      return {
        ...q,
        customerName: payload.customerName,
        contactPerson: payload.contactPerson,
        contactEmail: payload.contactEmail,
        contactMobile: payload.contactMobile,
        date: payload.date,
        validUntil: payload.validUntil,
        revisions: q.revisions.map((r) =>
          r.revisionNumber === payload.revisionNumber
            ? {
                ...r,
                items: nextItems,
                ...totals,
                technicalSpecs: payload.technicalSpecs,
                scopeOfSupply: payload.scopeOfSupply,
                exclusions: payload.exclusions,
                paymentTerms: payload.paymentTerms,
                deliveryTime: payload.deliveryTime,
                warranty: payload.warranty,
                termsAndConditions: payload.termsAndConditions,
              }
            : r
        ),
        latestSummary: isCurrent
          ? { ...q.latestSummary, grandTotal: totals.grandTotal, machineProduct: nextItems[0]?.productName || q.latestSummary.machineProduct }
          : q.latestSummary,
      };
    });
    setQuotations(updated);
    persist(updated);
    try {
      const saved = await api.crm.quotations.updateFull(quotationId, { ...payload, items: nextItems });
      if (saved && saved.id) {
        setQuotations((prev) => {
          const list = prev.map((q) => (q.id === quotationId ? { ...q, ...saved } : q));
          persist(list);
          return list;
        });
      }
      logAction('UPDATE', 'CRM', 'Quotation', quotationId, `Edited quotation ${payload.revisionNumber} (total ₹${totals.grandTotal})`);
      dropApproval(quotationId, payload.revisionNumber, before);
    } catch (err) {
      setQuotations(before);
      persist(before);
      throw err;
    }
  };

  const updateQuotationStatus = (quotationId: string, revisionNumber: string, status: QuotationRevision['status'], reason?: string) => {
    const approvedBy = status === 'approved' ? (`${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() || currentUser?.name || 'Admin') : undefined;
    const cleanReason = typeof reason === 'string' ? reason.trim() : '';
    const before = quotations;
    setQuotations((prev) => {
      const updated = prev.map((q) => {
        if (q.id !== quotationId) return q;
        const updatedRevs = q.revisions.map((r) =>
          r.revisionNumber === revisionNumber
            ? {
                ...r,
                status,
                ...(approvedBy ? { approvedBy, rejectionReason: undefined } : {}),
                ...(status === 'rejected' ? { approvedBy: undefined, approvedAt: undefined, rejectionReason: cleanReason } : {}),
                ...(['draft', 'internal_review'].includes(status) ? { approvedBy: undefined, approvedAt: undefined, rejectionReason: undefined } : {}),
              }
            : r
        );
        return {
          ...q,
          ...(status === 'rejected' ? { rejectionReason: cleanReason } : {}),
          ...(['approved', 'draft', 'internal_review'].includes(status) ? { rejectionReason: '' } : {}),
          revisions: updatedRevs,
          latestSummary: {
            ...q.latestSummary,
            status,
          },
        };
      });
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_quotations', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction(
      'APPROVE',
      'CRM',
      'Quotations',
      quotationId,
      `Updated ${revisionNumber} status to ${status}${status === 'rejected' && cleanReason ? ` — Reason: ${cleanReason}` : ''}`
    );
    const payload: { revisionNumber: string; status: string; approvedBy?: string; reason?: string } = {
      revisionNumber,
      status,
      ...(approvedBy ? { approvedBy } : {}),
      ...(status === 'rejected' && cleanReason ? { reason: cleanReason } : {}),
    };
    api.crm.quotations.updateStatus(quotationId, payload).then(() => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('uma-approvals-changed'));
      }
    }).catch((err) => {
      if (status === 'approved' || status === 'rejected') {
        setQuotations(before);
        saveFailed('Quotation approval', err);
      } else {
        console.warn('Failed to update quotation status on backend:', err);
      }
    });
  };

  // Prices or terms of an approved revision were changed: it has to be approved again
  const dropApproval = (quotationId: string, revisionNumber: string, list: Quotation[]) => {
    const rev = list.find((q) => q.id === quotationId)?.revisions.find((r) => r.revisionNumber === revisionNumber);
    if (!rev?.approvedBy) return;
    setQuotations((prev) => prev.map((q) => q.id !== quotationId ? q : {
      ...q, revisions: q.revisions.map((r) => (r.revisionNumber === revisionNumber ? { ...r, status: 'draft', approvedBy: undefined } : r)),
    }));
    api.crm.quotations.updateStatus(quotationId, { revisionNumber, status: 'draft' }).catch((err) => console.warn('Failed to reset approval:', err));
  };

  // Customer PO & Sales Order
  const addCustomerPO = (poData: Omit<CustomerPO, 'id'>): CustomerPO => {
    const poId = getNextDocNumber('customer_po');
    const newPO: CustomerPO = {
      ...poData,
      id: poId,
    };
    setCustomerPOs((prev) => {
      const updated = deduplicateCustomerPOs([newPO, ...prev]);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_customerPOs', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'CRM', 'Customer PO', poId, `Received Customer PO ${newPO.poNumber} for ₹${newPO.poAmount}`);
    sendNotification({
      title: 'Customer PO Received',
      message: `${newPO.poNumber} from ${newPO.customerName} received. Confirm & accept the PO to start the project.`,
      type: 'success',
      department: 'crm',
      linkUrl: '/crm/customer-po',
      priority: 'high',
    });
    sendNotification({
      title: 'New Customer PO Awaiting Confirmation',
      message: `${newPO.poNumber} from ${newPO.customerName} (₹${Number(newPO.poAmount || 0).toLocaleString('en-IN')}) has been logged by CRM. Once confirmed, create a project to begin planning.`,
      type: 'info',
      department: 'project',
      linkUrl: '/projects/list',
      priority: 'high',
    });
    const poPayload = {
      ...newPO,
      receivedDate: (newPO as any).receivedDate || newPO.poDate || new Date().toISOString().split('T')[0],
      poValue: Number(newPO.poAmount || (newPO as any).poValue || 0),
      scopeOfWork: (newPO as any).scopeOfWork || (newPO as any).remarks || '',
    };
    api.crm.customerPos.create(poPayload).then((res) => {
      if (res && res.id) {
        setCustomerPOs((prev) => {
          const updated = deduplicateCustomerPOs(prev.map((p) => (p.id === poId || p.poNumber === newPO.poNumber ? { ...p, ...res } : p)));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_customerPOs', JSON.stringify(updated)); } catch (_) {}
          }
          return updated;
        });
      }
    }).catch((err) => console.warn('Failed to sync customer PO to backend:', err));
    return newPO;
  };

  const updateCustomerPO = async (id: string, updates: Partial<CustomerPO>) => {
    setCustomerPOs((prev) => {
      const updated = prev.map((p) => {
        if (p.id === id || p.poNumber === id) {
          return { ...p, ...updates };
        }
        return p;
      });
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_customerPOs', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'CRM', 'Customer PO', id, `Updated Customer PO ${id}`);
    try {
      const payload: any = { ...updates };
      if (updates.poAmount !== undefined) payload.po_value = Number(updates.poAmount);
      if (updates.poDate !== undefined) payload.po_date = updates.poDate;
      if (updates.deliveryDate !== undefined) payload.delivery_date = updates.deliveryDate;
      if (updates.customerName !== undefined) payload.customer_name = updates.customerName;
      if (updates.poNumber !== undefined) payload.po_number = updates.poNumber;
      if (updates.attachmentUrl !== undefined) payload.attachment_url = updates.attachmentUrl;
      if (updates.scopeOfWork !== undefined) payload.scope_of_work = updates.scopeOfWork;
      await api.patch(`/customer-pos/${id}/`, payload);
    } catch (err) {
      console.warn('Failed to update customer PO on backend:', err);
    }
  };

  const deleteCustomerPO = async (id: string) => {
    setCustomerPOs((prev) => {
      const updated = prev.filter((p) => p.id !== id && p.poNumber !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_customerPOs', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'CRM', 'Customer PO', id, `Deleted Customer PO ${id}`);
    try {
      await api.delete(`/customer-pos/${id}/`);
    } catch (err) {
      console.warn('Failed to delete customer PO on backend:', err);
    }
  };

  const convertCustomerPOToSalesOrder = (poId: string): SalesOrder => {
    const po = customerPOs.find((p) => p.id === poId || p.poNumber === poId);
    if (!po) throw new Error('Customer PO not found');

    // Idempotency: return existing Sales Order if one is already created for this PO
    const existingSO = salesOrders.find(
      (s) =>
        (s.customerPoNumber && po.poNumber && s.customerPoNumber.toLowerCase() === po.poNumber.toLowerCase()) ||
        (s.customerPoId && s.customerPoId === po.id) ||
        (po.salesOrderId && (s.id === po.salesOrderId || s.salesOrderNumber === po.salesOrderId)) ||
        (s.customerName === po.customerName && s.customerPoNumber === po.poNumber)
    );
    if (existingSO) {
      return existingSO;
    }

    const soNo = getNextDocNumber('sales_order');
    const newSO: SalesOrder = {
      id: soNo,
      salesOrderNumber: soNo,
      customerId: po.customerId,
      customerName: po.customerName,
      customerPoId: po.id,
      customerPoNumber: po.poNumber,
      quotationId: po.quotationId,
      quotationNumber: po.quotationNumber,
      orderDate: new Date().toISOString().split('T')[0],
      deliveryDate: po.deliveryDate,
      orderValue: po.poAmount,
      paymentTerms: po.paymentTerms,
      assignedProjectManager: currentUser?.name || '',
      status: 'confirmed',
      items: [
        {
          id: 'so-1',
          productName: `Custom Equipment (Ref ${po.quotationNumber})`,
          specification: 'As per approved Quotation & Customer PO specs',
          quantity: 1,
          unit: 'Set',
          rate: po.poAmount,
          amount: po.poAmount,
        },
      ],
    };

    setSalesOrders((prev) => {
      const updated = deduplicateSalesOrders([newSO, ...prev]);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_salesOrders', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    setCustomerPOs((prev) => {
      const updated = deduplicateCustomerPOs(prev.map((p) => (p.id === poId || p.poNumber === po.poNumber ? { ...p, status: 'sales_order_created' as const, salesOrderId: soNo } : p)));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_customerPOs', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('APPROVE', 'CRM', 'Sales Order Created', soNo, `Generated Sales Order ${soNo} from Customer PO ${po.poNumber}`);
    sendNotification({
      title: 'Sales Order Confirmed',
      message: `${soNo} created for ${po.customerName}. Click to create Project / Job.`,
      type: 'success',
      department: 'crm',
      linkUrl: '/crm/customer-po',
      priority: 'high',
    });
    const soPayload = {
      ...newSO,
      targetDeliveryDate: newSO.deliveryDate || '2026-12-31',
      grandTotal: Number(newSO.orderValue || 0),
      totalAmount: Number(newSO.orderValue || 0),
    };
    api.crm.salesOrders.create(soPayload).then((res) => {
      if (res && res.id) {
        setSalesOrders((prev) => {
          const updated = deduplicateSalesOrders(prev.map((s) => (s.id === soNo || s.salesOrderNumber === soNo ? { ...s, ...res } : s)));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_salesOrders', JSON.stringify(updated)); } catch (_) {}
          }
          return updated;
        });
      }
    }).catch((err) => console.warn('Failed to sync sales order to backend:', err));
    api.crm.customerPos.update(poId, { status: 'converted_to_so', convertedSoId: soNo }).catch((err) =>
      console.warn('Failed to update customer PO on backend:', err)
    );
    return newSO;
  };

  const addSalesOrder = (soData: Omit<SalesOrder, 'id' | 'salesOrderNumber'>): SalesOrder => {
    const existingSO = salesOrders.find(
      (s) =>
        (soData.customerPoNumber && s.customerPoNumber && s.customerPoNumber.toLowerCase() === soData.customerPoNumber.toLowerCase()) ||
        (soData.customerPoId && s.customerPoId === soData.customerPoId) ||
        (soData.customerName && soData.customerPoNumber && s.customerName === soData.customerName && s.customerPoNumber === soData.customerPoNumber)
    );
    if (existingSO) {
      return existingSO;
    }

    const soNo = getNextDocNumber('sales_order');
    const newSO: SalesOrder = {
      ...soData,
      id: soNo,
      salesOrderNumber: soNo,
      status: soData.status || 'confirmed',
      items: soData.items || [],
      orderDate: soData.orderDate || new Date().toISOString().split('T')[0],
      deliveryDate: soData.deliveryDate || '',
      orderValue: Number(soData.orderValue) || 0,
      paymentTerms: soData.paymentTerms || '',
      assignedProjectManager: soData.assignedProjectManager || currentUser?.name || '',
    };
    setSalesOrders((prev) => {
      const updated = deduplicateSalesOrders([newSO, ...prev]);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_salesOrders', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'CRM', 'Sales Orders', soNo, `Created Sales Order ${soNo}`);
    const soPayload = {
      ...newSO,
      id: soNo,
      sales_order_number: soNo,
      salesOrderNumber: soNo,
      target_delivery_date: newSO.deliveryDate || '2026-12-31',
      targetDeliveryDate: newSO.deliveryDate || '2026-12-31',
      delivery_date: newSO.deliveryDate || '2026-12-31',
      grand_total: Number(newSO.orderValue || 0),
      grandTotal: Number(newSO.orderValue || 0),
      total_amount: Number(newSO.orderValue || 0),
      totalAmount: Number(newSO.orderValue || 0),
      order_value: Number(newSO.orderValue || 0),
      orderValue: Number(newSO.orderValue || 0),
      customer_id: newSO.customerId || '',
      customerId: newSO.customerId || '',
      customer_name: newSO.customerName,
      customerName: newSO.customerName,
      customer_po_number: newSO.customerPoNumber || '',
      customerPoNumber: newSO.customerPoNumber || '',
      customer_po_id: newSO.customerPoId || '',
      customerPoId: newSO.customerPoId || '',
      quotation_number: newSO.quotationNumber || '',
      quotationNumber: newSO.quotationNumber || '',
      quotation_id: newSO.quotationId || '',
      quotationId: newSO.quotationId || '',
      order_date: newSO.orderDate,
      orderDate: newSO.orderDate,
      payment_terms: newSO.paymentTerms,
      paymentTerms: newSO.paymentTerms,
      status: newSO.status || 'confirmed',
    };
    api.crm.salesOrders.create(soPayload).then((res) => {
      if (res && (res.id || res.salesOrderNumber || res.sales_order_number)) {
        setSalesOrders((prev) => {
          const updated = deduplicateSalesOrders(prev.map((s) => (s.id === soNo || s.salesOrderNumber === soNo ? { ...s, ...res } : s)));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_salesOrders', JSON.stringify(updated)); } catch (_) {}
          }
          return updated;
        });
      }
    }).catch((err) => console.warn('Failed to sync sales order to backend:', err));
    return newSO;
  };

  const updateSalesOrder = async (id: string, soData: Partial<SalesOrder>): Promise<SalesOrder | null> => {
    let updatedSO: SalesOrder | null = null;
    setSalesOrders((prev) => {
      const updated = prev.map((s) => {
        if (s.id === id || s.salesOrderNumber === id) {
          updatedSO = { ...s, ...soData };
          return updatedSO;
        }
        return s;
      });
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_salesOrders', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    logAction('UPDATE', 'CRM', 'Sales Orders', id, `Updated Sales Order ${id}`);

    try {
      const payload: any = { ...soData };
      if (soData.deliveryDate) {
        payload.targetDeliveryDate = soData.deliveryDate;
        payload.target_delivery_date = soData.deliveryDate;
      }
      if (soData.orderValue !== undefined) {
        payload.grandTotal = Number(soData.orderValue);
        payload.grand_total = Number(soData.orderValue);
        payload.totalAmount = Number(soData.orderValue);
        payload.total_amount = Number(soData.orderValue);
      }
      if (soData.customerName) {
        payload.customer_name = soData.customerName;
      }
      if (soData.customerPoNumber) {
        payload.customer_po_number = soData.customerPoNumber;
      }
      if (soData.paymentTerms) {
        payload.payment_terms = soData.paymentTerms;
      }
      const res = await api.crm.salesOrders.update(id, payload);
      if (res && res.id) {
        setSalesOrders((prev) => {
          const updated = deduplicateSalesOrders(prev.map((s) => (s.id === id || s.salesOrderNumber === id ? { ...s, ...res } : s)));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_salesOrders', JSON.stringify(updated)); } catch (_) {}
          }
          return updated;
        });
      }
      return updatedSO;
    } catch (err) {
      console.warn('Failed to update sales order on backend:', err);
      return updatedSO;
    }
  };

  const deleteSalesOrder = async (id: string): Promise<boolean> => {
    setSalesOrders((prev) => {
      const updated = prev.filter((s) => s.id !== id && s.salesOrderNumber !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_salesOrders', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'CRM', 'Sales Orders', id, `Deleted Sales Order ${id}`);
    try {
      await api.crm.salesOrders.delete(id);
      return true;
    } catch (err) {
      console.warn('Failed to delete sales order on backend:', err);
      return false;
    }
  };

  const refreshSalesOrders = async (): Promise<void> => {
    try {
      const [rawSOs, rawPrjs] = await Promise.all([
        api.crm.salesOrders.list(),
        api.projects.list(),
      ]);
      if (Array.isArray(rawSOs)) {
        setSalesOrders(deduplicateSalesOrders(rawSOs));
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_salesOrders', JSON.stringify(rawSOs)); } catch (_) {}
        }
      }
      if (Array.isArray(rawPrjs)) {
        setProjectJobs(deduplicateProjects(rawPrjs));
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_projectJobs', JSON.stringify(rawPrjs)); } catch (_) {}
        }
      }
    } catch (err) {
      console.warn('Failed to refresh sales orders:', err);
    }
  };

  // CRM → PROJECT INTEGRATION (THE CENTRAL LINK!)
  const createProjectFromSalesOrder = (salesOrderId: string): ProjectJobMaster => {
    const so = salesOrders.find((s) => s.id === salesOrderId || s.salesOrderNumber === salesOrderId);
    if (!so) throw new Error('Sales order not found');

    const existingPrj = projectJobs.find(
      (pj) =>
        (pj.salesOrderId && (pj.salesOrderId === so.id || pj.salesOrderId === so.salesOrderNumber)) ||
        (pj.salesOrderNumber && (pj.salesOrderNumber === so.salesOrderNumber || pj.salesOrderNumber === so.id)) ||
        (so.customerPoNumber && pj.customerPoNumber && pj.customerPoNumber.trim().toLowerCase() === so.customerPoNumber.trim().toLowerCase()) ||
        (so.projectId && (pj.id === so.projectId || pj.projectNumber === so.projectId)) ||
        (so.jobNumber && (pj.jobNumber === so.jobNumber || pj.id === so.jobNumber)) ||
        (so.quotationNumber && pj.quotationNumber && pj.quotationNumber === so.quotationNumber) ||
        (so.customerId && pj.customerId === so.customerId && (!pj.salesOrderId || pj.salesOrderId === '-' || !pj.salesOrderNumber) && (pj.customerName === so.customerName || pj.productName.trim().toLowerCase() === (so.items?.[0]?.productName || '').trim().toLowerCase()))
    );

    if (existingPrj) {
      const nowIso = new Date().toISOString();
      const soCust = (so.customerName && so.customerName !== 'Customer') ? so.customerName : ((so as any).customer_name || existingPrj.customerName || 'Customer');
      const soProd = so.items?.[0]?.productName || (so as any).machineProduct || (existingPrj.productName && existingPrj.productName !== 'Project Work' && existingPrj.productName !== 'Process Equipment' ? existingPrj.productName : 'Custom Manufacturing Unit');
      const linkedExisting: ProjectJobMaster = {
        ...existingPrj,
        createdAt: (existingPrj as any).createdAt || nowIso,
        updatedAt: nowIso,
        salesOrderId: so.id,
        salesOrderNumber: so.salesOrderNumber || existingPrj.salesOrderNumber,
        customerPoNumber: so.customerPoNumber || existingPrj.customerPoNumber,
        customerName: soCust,
        productName: soProd,
        orderValue: Number(existingPrj.orderValue) || Number(so.orderValue) || 0,
        deliveryDate: so.deliveryDate || (so as any).target_delivery_date || existingPrj.deliveryDate || '',
      };

      // Ensure existing project is at the top of project list so it's immediately visible
      setProjectJobs((prev) => {
        const remaining = prev.filter(
          (p) => p.id !== existingPrj.id && p.projectNumber !== existingPrj.projectNumber && p.jobNumber !== existingPrj.jobNumber
        );
        const updated = deduplicateProjects([linkedExisting, ...remaining]);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_projectJobs', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });

      // Update Sales Order to project_created status and link to this project and job
      setSalesOrders((prev) => {
        const updated = deduplicateSalesOrders(
          prev.map((s) =>
            (s.id === salesOrderId || s.salesOrderNumber === so.salesOrderNumber || (so.customerPoNumber && s.customerPoNumber === so.customerPoNumber))
              ? { ...s, status: 'project_created' as const, projectId: linkedExisting.id, jobNumber: linkedExisting.jobNumber }
              : s
          )
        );
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_salesOrders', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });

      const targetSoId = (so.id && !so.id.startsWith('DOC-')) ? so.id : (so.salesOrderNumber || so.id);
      api.crm.salesOrders.update(targetSoId, { status: 'project_created', projectId: linkedExisting.id }).catch(() => {});
      api.projects.update(linkedExisting.id, linkedExisting).catch(() => {});

      return linkedExisting;
    }

    const prjNo = getNextDocNumber('project');
    const jobNo = getNextDocNumber('job');

    const qtn = quotations.find((q) => q.quotationNumber === so.quotationNumber || q.id === so.quotationId);
    const po = customerPOs.find((p) => p.poNumber === so.customerPoNumber || p.id === so.customerPoId);
    const cust = customers.find((c) => c.id === so.customerId || c.companyName === so.customerName);
    const contactPerson = (so as any).contactPerson || (so as any).customerContact || qtn?.contactPerson || (po as any)?.contactPerson || cust?.contactPerson || '';
    const contactEmail = (so as any).contactEmail || qtn?.contactEmail || (po as any)?.contactEmail || cust?.email || '';
    const contactMobile = (so as any).contactMobile || (so as any).contactPhone || qtn?.contactMobile || (po as any)?.contactMobile || cust?.mobile || (cust as any)?.phone || '';

    const soCustName = (so.customerName && so.customerName !== 'Customer') ? so.customerName : ((so as any).customer_name || cust?.companyName || so.customerName || 'Customer');
    const soProdName = so.items?.[0]?.productName || (so.items?.[0] as any)?.product_name || (so as any).machineProduct || (so as any).machine_product || 'Custom Manufacturing Unit';
    const soSpec = so.items?.[0]?.specification || (so.items?.[0] as any)?.specification || (so as any).specification || 'As per Sales Order';
    const soDelivDate = so.deliveryDate || (so as any).target_delivery_date || (so as any).delivery_date || '';
    const soOrderVal = Number(so.orderValue) || Number((so as any).grand_total) || Number((so as any).total_amount) || 0;

    const newProject: ProjectJobMaster = {
      id: prjNo,
      projectNumber: prjNo,
      jobNumber: jobNo,
      createdAt: new Date().toISOString(),
      created_at: new Date().toISOString(),
      salesOrderId: so.id,
      salesOrderNumber: so.salesOrderNumber,
      customerPoNumber: so.customerPoNumber,
      quotationNumber: so.quotationNumber,
      customerId: so.customerId || '',
      customerName: soCustName,
      customerContact: contactPerson,
      contactEmail: contactEmail,
      contactMobile: contactMobile,
      productName: soProdName,
      specification: soSpec,
      quantity: Number(so.items?.[0]?.quantity) || 1,
      unit: so.items?.[0]?.unit || 'Set',
      orderValue: soOrderVal,
      priority: 'high',
      startDate: new Date().toISOString().split('T')[0],
      deliveryDate: soDelivDate,
      projectManager: so.assignedProjectManager || currentUser?.name || '',
      status: 'planning',
      progressPercent: 0,
      isPlanningSaved: false,
    };

    // Auto-generate 16 planning stages, milestones and department assignments for MTO execution
    const newStages = create16PlanningStagesForProject(newProject);
    const newMilestones = createDefaultMilestonesForProject(newProject);
    const newDeptAssignments = createDefaultDepartmentAssignments(newProject);

    const newTasks = convertPlanningStagesToTasks(newStages, newProject);

    setProjectPlanningStages((prev) => {
      const updated = [...prev, ...newStages];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectPlanningStages', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    setProjectTasks((prev) => {
      const updated = [...newTasks, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectTasks', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    setProjectMilestones((prev) => [...prev, ...newMilestones]);
    setDepartmentAssignments((prev) => [...prev, ...newDeptAssignments]);
    setProjectJobs((prev) => {
      const updated = deduplicateProjects([newProject, ...prev]);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectJobs', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    // Update Sales Order with Project Link
    setSalesOrders((prev) => {
      const updated = deduplicateSalesOrders(
        prev.map((s) =>
          (s.id === salesOrderId || s.salesOrderNumber === so.salesOrderNumber || (so.customerPoNumber && s.customerPoNumber === so.customerPoNumber))
            ? { ...s, status: 'project_created' as const, projectId: prjNo, jobNumber: jobNo }
            : s
        )
      );
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_salesOrders', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    const prjPayload = {
      ...newProject,
      id: prjNo,
      project_number: prjNo,
      projectNumber: prjNo,
      job_number: jobNo,
      jobNumber: jobNo,
      customer_id: newProject.customerId || '',
      customerId: newProject.customerId || '',
      customer_name: newProject.customerName,
      customerName: newProject.customerName,
      sales_order_id: so.id,
      salesOrderId: so.id,
      sales_order_number: so.salesOrderNumber,
      salesOrderNumber: so.salesOrderNumber,
      customer_po_number: so.customerPoNumber || '',
      customerPoNumber: so.customerPoNumber || '',
      product_name: newProject.productName,
      productName: newProject.productName,
      start_date: newProject.startDate,
      startDate: newProject.startDate,
      target_delivery_date: newProject.deliveryDate || '2026-12-31',
      targetDeliveryDate: newProject.deliveryDate || '2026-12-31',
      deliveryDate: newProject.deliveryDate || '2026-12-31',
      order_value: Number(newProject.orderValue) || 0,
      orderValue: Number(newProject.orderValue) || 0,
      project_manager_name: newProject.projectManager || currentUser?.name || '',
      projectManager: newProject.projectManager || currentUser?.name || '',
      projectManagerName: newProject.projectManager || currentUser?.name || '',
      current_status: newProject.status || 'planning',
      currentStatus: newProject.status || 'planning',
      status: newProject.status || 'planning',
      progress_percent: 0,
      progressPercent: 0,
      isPlanningSaved: false,
      is_planning_saved: false,
    };
    api.projects.create(prjPayload).then((res) => {
      if (res && (res.id || res.project_number || res.projectNumber)) {
        setProjectJobs((prev) => {
          const updated = deduplicateProjects(prev.map((p) => (p.id === prjNo || p.projectNumber === prjNo ? { ...p, ...res } : p)));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_projectJobs', JSON.stringify(updated)); } catch (_) {}
          }
          return updated;
        });
      }
    }).catch((err) => console.warn('Failed to sync project to backend:', err));

    const targetSoId = (so.id && !so.id.startsWith('DOC-')) ? so.id : (so.salesOrderNumber || so.id);
    api.crm.salesOrders.update(targetSoId, {
      status: 'project_created',
      projectId: prjNo,
      project_id: prjNo,
      jobNumber: jobNo,
      job_number: jobNo,
    }).catch((err) =>
      console.warn('Failed to update sales order status on backend:', err)
    );

    if (so.customerPoId || so.customerPoNumber) {
      const targetPo = so.customerPoId || so.customerPoNumber;
      api.crm.customerPos.update(targetPo, { status: 'project_created' }).catch(() => {});
    }

    // Also inject into Master Job Traceability
    const newTraceableJob: JobTraceabilityRecord = {
      jobNumber: jobNo,
      salesOrderId: so.salesOrderNumber,
      quotationId: so.quotationNumber,
      customerPoNumber: so.customerPoNumber,
      customerId: so.customerId,
      customerName: so.customerName,
      productName: newProject.productName,
      productCode: `EQP-${jobNo.slice(-3)}`,
      specification: newProject.specification,
      quantity: newProject.quantity,
      unit: newProject.unit,
      orderValue: newProject.orderValue,
      startDate: newProject.startDate,
      targetDeliveryDate: newProject.deliveryDate,
      currentStatus: 'planning',
      progressPercent: 10,
      priority: 'high',
      projectManager: newProject.projectManager,
      steps: [
        { id: 's1', name: 'Lead & Enquiry', department: 'crm', status: 'completed', completedAt: newProject.startDate },
        { id: 's2', name: 'Quotation Approved', department: 'crm', status: 'completed', completedAt: newProject.startDate },
        { id: 's3', name: 'Customer PO Received', department: 'crm', status: 'completed', completedAt: newProject.startDate },
        { id: 's4', name: 'Sales Order & Job Created', department: 'project', status: 'completed', completedAt: newProject.startDate },
        { id: 's5', name: 'Design CAD & BOM', department: 'designer', status: 'in_progress' },
        { id: 's6', name: 'Purchase Requisition', department: 'purchase', status: 'pending' },
        { id: 's7', name: 'GRN Inward', department: 'store', status: 'pending' },
        { id: 's8', name: 'Material Issue', department: 'store', status: 'pending' },
        { id: 's9', name: 'Shop Floor Fabrication', department: 'production', status: 'pending' },
        { id: 's10', name: 'QC & Testing', department: 'production', status: 'pending' },
        { id: 's11', name: 'Dispatch', department: 'project', status: 'pending' },
        { id: 's12', name: 'Site Commissioning', department: 'maintenance', status: 'pending' },
        { id: 's13', name: 'Invoicing & Handover', department: 'accounting', status: 'pending' },
      ],
      linkedRecords: {
        leadId: so.quotationId,
        designRev: 'REV-00',
        bomId: `BOM-${jobNo}-WIP`,
        purchaseOrders: [],
        grnNumbers: [],
        materialIssues: [],
        workOrderIds: [],
        qcReportId: [],
        invoiceNumbers: [],
      },
    };

    setJobs((prev) => [newTraceableJob, ...prev]);

    logAction(
      'CREATE',
      'CRM → Project Integration',
      'Create Project',
      prjNo,
      `Generated Project ${prjNo} and Job Number ${jobNo} from Sales Order ${so.salesOrderNumber}`
    );

    sendNotification({
      title: 'New MTO Project & Job Initiated',
      message: `Project ${prjNo} (${jobNo}) for ${so.customerName} has been initialized for Engineering Design & BOM.`,
      type: 'success',
      department: 'project',
      linkUrl: '/projects',
      priority: 'high',
    });

    return newProject;
  };

  const createProjectFromSalesOrderAsync = async (salesOrderId: string): Promise<ProjectJobMaster> => {
    const prj = createProjectFromSalesOrder(salesOrderId);
    const so = salesOrders.find((s) => s.id === salesOrderId || s.salesOrderNumber === salesOrderId);
    if (!so) return prj;

    const targetSoId = (so.id && !so.id.startsWith('DOC-')) ? so.id : (so.salesOrderNumber || so.id);
    const prjPayload = {
      ...prj,
      id: prj.projectNumber,
      project_number: prj.projectNumber,
      projectNumber: prj.projectNumber,
      job_number: prj.jobNumber,
      jobNumber: prj.jobNumber,
      customer_id: prj.customerId || '',
      customerId: prj.customerId || '',
      customer_name: prj.customerName,
      customerName: prj.customerName,
      sales_order_id: so.id,
      salesOrderId: so.id,
      sales_order_number: so.salesOrderNumber,
      salesOrderNumber: so.salesOrderNumber,
      customer_po_number: so.customerPoNumber || '',
      customerPoNumber: so.customerPoNumber || '',
      product_name: prj.productName,
      productName: prj.productName,
      start_date: prj.startDate,
      startDate: prj.startDate,
      target_delivery_date: prj.deliveryDate || '2026-12-31',
      targetDeliveryDate: prj.deliveryDate || '2026-12-31',
      deliveryDate: prj.deliveryDate || '2026-12-31',
      order_value: Number(prj.orderValue) || 0,
      orderValue: Number(prj.orderValue) || 0,
      project_manager_name: prj.projectManager || currentUser?.name || '',
      projectManager: prj.projectManager || currentUser?.name || '',
      current_status: prj.status || 'planning',
      currentStatus: prj.status || 'planning',
      status: prj.status || 'planning',
      progress_percent: 0,
      progressPercent: 0,
    };

    try {
      const createdPrj = await api.projects.create(prjPayload);
      const finalPrjId = createdPrj?.id || createdPrj?.project_number || prj.projectNumber;
      const finalJobNo = createdPrj?.job_number || prj.jobNumber;

      await api.crm.salesOrders.update(targetSoId, {
        status: 'project_created',
        projectId: finalPrjId,
        project_id: finalPrjId,
        jobNumber: finalJobNo,
        job_number: finalJobNo,
      });

      if (so.customerPoId || so.customerPoNumber) {
        const poTarget = so.customerPoId || so.customerPoNumber;
        await api.crm.customerPos.update(poTarget, { status: 'project_created' }).catch(() => {});
      }
    } catch (err) {
      console.warn('Backend sync for project creation finished with notice:', err);
    }

    return prj;
  };

  const createProjectFromCustomerPO = (customerPoId: string, projectManager?: string): ProjectJobMaster => {
    const po = customerPOs.find((p) => p.id === customerPoId || p.poNumber === customerPoId);
    if (!po) throw new Error('Customer PO not found');

    const prjNo = getNextDocNumber('project');
    const jobNo = getNextDocNumber('job');

    const qtn = quotations.find((q) =>
      (po.quotationId && (q.id === po.quotationId || q.quotationNumber === po.quotationId)) ||
      (po.quotationNumber && (q.quotationNumber === po.quotationNumber || q.id === po.quotationNumber))
    );
    const lastRev = qtn?.revisions?.[qtn.revisions.length - 1];
    const cust = customers.find((c) =>
      c.id === po.customerId ||
      c.companyName.toLowerCase() === po.customerName.toLowerCase()
    );

    const contactPerson = (po as any).contactPerson || cust?.contactPerson || qtn?.contactPerson || '';
    const contactEmail = (po as any).contactEmail || cust?.email || qtn?.contactEmail || '';
    const contactMobile = (po as any).contactMobile || cust?.mobile || qtn?.contactMobile || '';

    const poCustName = po.customerName || cust?.companyName || 'Valued Customer';
    const poProdName =
      lastRev?.items?.[0]?.productName ||
      qtn?.latestSummary?.machineProduct ||
      (po as any).scopeOfWork ||
      'Industrial Process Equipment';
    const rawPoRemarks = String((po as any).remarks || '').replace(/^(Start|End)\s+Date:\s*\d{4}-\d{2}-\d{2}\s*$/gim, '').replace(/(Start|End)\s+Date:\s*\d{4}-\d{2}-\d{2}/gi, '').trim();
    const poSpec =
      lastRev?.technicalSpecs ||
      lastRev?.items?.[0]?.description ||
      rawPoRemarks ||
      'As per Customer Purchase Order specifications';
    const poDelivDate = po.deliveryDate || lastRev?.deliveryTime || '';
    const poOrderVal = Number(po.poAmount || (po as any).po_value || (po as any).poValue || lastRev?.grandTotal || 0);

    const existingPrj = projectJobs.find((pj) =>
      (pj.customerPoNumber && po.poNumber && pj.customerPoNumber.trim().toLowerCase() === po.poNumber.trim().toLowerCase()) ||
      ((pj as any).customerPoId && (pj as any).customerPoId === po.id) ||
      (po.quotationNumber && pj.quotationNumber && pj.quotationNumber === po.quotationNumber) ||
      (po.customerId && pj.customerId === po.customerId && (!pj.salesOrderId || pj.salesOrderId === '-' || !pj.salesOrderNumber) && (pj.customerName === po.customerName || pj.productName.trim().toLowerCase() === poProdName.trim().toLowerCase()))
    );

    if (existingPrj) {
      const nowIso = new Date().toISOString();
      const linkedExisting: ProjectJobMaster = {
        ...existingPrj,
        updatedAt: nowIso,
        customerPoNumber: po.poNumber || existingPrj.customerPoNumber,
        quotationNumber: po.quotationNumber || existingPrj.quotationNumber,
        customerName: poCustName || existingPrj.customerName,
        customerContact: contactPerson || existingPrj.customerContact,
        contactEmail: contactEmail || existingPrj.contactEmail,
        contactMobile: contactMobile || existingPrj.contactMobile,
        productName: poProdName || existingPrj.productName,
        orderValue: poOrderVal || existingPrj.orderValue,
        deliveryDate: poDelivDate || existingPrj.deliveryDate,
      };

      setProjectJobs((prev) => {
        const remaining = prev.filter(
          (p) => p.id !== existingPrj.id && p.projectNumber !== existingPrj.projectNumber && p.jobNumber !== existingPrj.jobNumber
        );
        const updated = deduplicateProjects([linkedExisting, ...remaining]);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_projectJobs', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });

      setCustomerPOs((prev) => {
        const updated = prev.map((p) =>
          p.id === po.id || p.poNumber === po.poNumber
            ? { ...p, status: 'project_created' as const, projectId: existingPrj.id, jobNumber: existingPrj.jobNumber }
            : p
        );
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_customerPOs', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });

      api.projects.update(existingPrj.id, linkedExisting).catch(() => {});
      api.crm.customerPos.update(po.id, { status: 'project_created', projectId: existingPrj.id, jobNumber: existingPrj.jobNumber }).catch(() => {});

      return linkedExisting;
    }

    const newProject: ProjectJobMaster = {
      id: prjNo,
      projectNumber: prjNo,
      jobNumber: jobNo,
      createdAt: new Date().toISOString(),
      created_at: new Date().toISOString(),
      salesOrderId: (po as any).salesOrderId || '',
      salesOrderNumber: (po as any).salesOrderId || '',
      customerPoNumber: po.poNumber,
      quotationNumber: po.quotationNumber || qtn?.quotationNumber || '',
      customerId: po.customerId || cust?.id || '',
      customerName: poCustName,
      customerContact: contactPerson,
      contactEmail: contactEmail,
      contactMobile: contactMobile,
      productName: poProdName,
      specification: poSpec,
      quantity: Number(lastRev?.items?.[0]?.quantity) || 1,
      unit: lastRev?.items?.[0]?.unit || 'Set',
      orderValue: poOrderVal,
      priority: 'high',
      startDate: new Date().toISOString().split('T')[0],
      deliveryDate: poDelivDate,
      projectManager: projectManager || currentUser?.name || 'Project Head',
      status: 'planning',
      progressPercent: 0,
      isPlanningSaved: false,
    };

    // Auto-generate 16 planning stages, milestones and department assignments for MTO execution
    const newStages = create16PlanningStagesForProject(newProject);
    const newMilestones = createDefaultMilestonesForProject(newProject);
    const newDeptAssignments = createDefaultDepartmentAssignments(newProject);
    const newTasks = convertPlanningStagesToTasks(newStages, newProject);

    setProjectPlanningStages((prev) => {
      const updated = [...prev, ...newStages];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectPlanningStages', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    setProjectTasks((prev) => {
      const updated = [...newTasks, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectTasks', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    setProjectMilestones((prev) => [...prev, ...newMilestones]);
    setDepartmentAssignments((prev) => [...prev, ...newDeptAssignments]);

    setProjectJobs((prev) => {
      const updated = deduplicateProjects([newProject, ...prev]);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectJobs', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    // Mark Customer PO as project_created so it will not appear again in create project dropdown
    setCustomerPOs((prev) => {
      const updated = prev.map((p) =>
        p.id === po.id || p.poNumber === po.poNumber
          ? { ...p, status: 'project_created' as const, projectId: prjNo, jobNumber: jobNo }
          : p
      );
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_customerPOs', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    api.crm.customerPos.update(po.id, {
      status: 'project_created',
      projectId: prjNo,
      jobNumber: jobNo,
    }).catch(() => {});

    api.projects.create(newProject).catch(() => {});

    logAction(
      'CREATE',
      'Customer PO → Project Integration',
      'Create Project',
      prjNo,
      `Generated Project ${prjNo} (${jobNo}) directly from Customer PO ${po.poNumber}`
    );

    sendNotification({
      title: 'New Project Created from Customer PO',
      message: `Project ${prjNo} (${jobNo}) for ${poCustName} created from PO ${po.poNumber}. Ready for Project Planning.`,
      type: 'success',
      department: 'project',
      linkUrl: '/projects/list',
      priority: 'high',
    });

    return newProject;
  };

  // Create a project directly from a Lead (for leads that have no Customer PO yet)
  const createProjectFromLead = (leadId: string, projectManager?: string): ProjectJobMaster => {
    const lead = leads.find((l) => l.id === leadId || l.leadNo === leadId);
    if (!lead) throw new Error('Lead not found');

    const dup = projectJobs.find(
      (pj) =>
        (pj as any).leadId === lead.id ||
        (pj.customerName || '').trim().toLowerCase() === (lead.companyName || '').trim().toLowerCase()
    );
    if (dup) throw new Error(`A project (${dup.projectNumber}) already exists for ${lead.companyName}.`);

    const prjNo = getNextDocNumber('project');
    const jobNo = getNextDocNumber('job');
    const today = new Date();
    const startDate = today.toISOString().split('T')[0];
    const fallbackDelivery = new Date(today.getTime() + 60 * 86400000).toISOString().split('T')[0];
    const nowIso = today.toISOString();

    const newProject: ProjectJobMaster = {
      id: prjNo,
      projectNumber: prjNo,
      jobNumber: jobNo,
      createdAt: nowIso,
      created_at: nowIso,
      salesOrderId: '',
      salesOrderNumber: '',
      customerPoNumber: '',
      quotationNumber: '',
      customerId: lead.convertedCustomerId || lead.id,
      customerName: lead.companyName,
      customerContact: lead.contactPerson || '',
      contactEmail: lead.email || '',
      contactMobile: lead.mobile || '',
      productName: (lead.productName && lead.productName !== 'Industrial Process Equipment' && lead.productName !== 'Process Equipment' ? lead.productName : '') || lead.machineType || lead.productName || 'Industrial Process Equipment',
      specification: lead.requirementDescription || 'As per lead requirement',
      quantity: Number(lead.quantity) || 1,
      unit: 'Set',
      orderValue: Number(lead.budget) || 0,
      priority: 'high',
      startDate,
      deliveryDate: lead.expectedDelivery || fallbackDelivery,
      projectManager: projectManager || currentUser?.name || 'Project Head',
      status: 'planning',
      progressPercent: 0,
      isPlanningSaved: false,
      leadId: lead.id,
      leadNumber: lead.leadNo,
    } as any;

    const newStages = create16PlanningStagesForProject(newProject);
    const newMilestones = createDefaultMilestonesForProject(newProject);
    const newDeptAssignments = createDefaultDepartmentAssignments(newProject);
    const newTasks = convertPlanningStagesToTasks(newStages, newProject);

    setProjectPlanningStages((prev) => {
      const updated = [...prev, ...newStages];
      try { localStorage.setItem('UMA_ERP_projectPlanningStages', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    setProjectTasks((prev) => {
      const updated = [...newTasks, ...prev];
      try { localStorage.setItem('UMA_ERP_projectTasks', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    setProjectMilestones((prev) => [...prev, ...newMilestones]);
    setDepartmentAssignments((prev) => [...prev, ...newDeptAssignments]);
    setProjectJobs((prev) => {
      const updated = deduplicateProjects([newProject, ...prev]);
      try { localStorage.setItem('UMA_ERP_projectJobs', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });

    api.projects.create(newProject).catch(() => {});

    logAction('CREATE', 'Lead → Project Integration', 'Create Project', prjNo, `Generated Project ${prjNo} (${jobNo}) from Lead ${lead.leadNo}`);
    sendNotification({
      title: 'New Project Created from Lead',
      message: `Project ${prjNo} (${jobNo}) for ${lead.companyName} created from Lead ${lead.leadNo}. Ready for Project Planning.`,
      type: 'success',
      department: 'project',
      linkUrl: '/projects',
      priority: 'high',
    });

    return newProject;
  };

  // PROJECT MODULE MANAGEMENT FUNCTIONS
  const updateProject = (id: string, prj: Partial<ProjectJobMaster>) => {
    setProjectJobs((prev) => {
      const updated = deduplicateProjects(prev.map((p) => (p.id === id || p.projectNumber === id ? { ...p, ...prj } : p)));
      try { localStorage.setItem('UMA_ERP_projectJobs', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('UPDATE', 'Project Management', 'Projects', id, `Updated project details for ${id}`);
    api.projects.update(id, prj).catch((err) => console.warn('Failed to update project in backend:', err));
  };

  const deleteProject = (id: string) => {
    setProjectJobs((prev) => {
      const updated = prev.filter((p) => p.id !== id && p.projectNumber !== id);
      try { localStorage.setItem('UMA_ERP_projectJobs', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('DELETE', 'Project Management', 'Projects', id, `Deleted project ${id}`);
    api.projects.delete(id).catch((err) => console.warn('Failed to delete project in backend:', err));
  };

  const logProjectActivity = (projectId: string, jobNumber: string, action: string, details: string) => {
    const now = new Date();
    const newAct: ProjectActivityLog = {
      id: `ACT-${Date.now()}`,
      projectId,
      jobNumber,
      userName: `${currentUser.firstName || 'Bhavin'} ${currentUser.lastName || 'Shah'}`.trim() || 'Admin User',
      userRole: currentUser.roleName || 'Project Manager',
      date: now.toISOString().split('T')[0],
      time: now.toTimeString().split(' ')[0].slice(0, 5),
      action,
      details,
    };
    setProjectActivities((prev) => {
      const updated = [newAct, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectActivities', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
  };

  const addProjectTask = (taskData: Omit<ProjectTask, 'id' | 'taskNumber'>): ProjectTask => {
    const tskNo = `TSK-2026-${String(projectTasks.length + 1).padStart(3, '0')}`;
    const newTask: ProjectTask = {
      ...taskData,
      id: tskNo,
      taskNumber: tskNo,
    };
    setProjectTasks((prev) => [newTask, ...prev]);
    logProjectActivity(newTask.projectId || '', newTask.jobNumber || '', 'Task Created', `Created task ${newTask.taskName} assigned to ${newTask.assignedTo}`);
    sendNotification({
      title: 'New Project Task Assigned',
      message: `Task ${newTask.taskName} (${tskNo}) assigned for ${newTask.jobNumber}`,
      type: 'info',
      department: 'project',
      linkUrl: '/projects/planning',
      priority: newTask.priority === 'urgent' ? 'high' : 'normal',
    });
    // Sync to PythonAnywhere backend
    api.projects.createTask(newTask).catch((err) => console.warn('Failed to sync task to backend:', err));
    return newTask;
  };

  const updateProjectTask = (id: string, taskUpdates: Partial<ProjectTask>) => {
    const target = projectTasks.find((t) => t.id === id);
    if (!target) return;

    // Check dependency if attempting to complete
    if (taskUpdates.status === 'completed' && target.dependentTaskId) {
      const depTask = projectTasks.find((t) => t.id === target.dependentTaskId);
      if (depTask && depTask.status !== 'completed') {
        throw new Error(`Cannot complete task '${target.taskName}'. Prerequisite task '${depTask.taskName}' is not completed yet.`);
      }
    }

    setProjectTasks((prev) => {
      const updated = prev.map((t) => {
        if (t.id !== id) return t;
        const up = { ...t, ...taskUpdates };
        if (taskUpdates.status === 'completed') up.completionPercent = 100;
        else if (taskUpdates.completionPercent === 100) up.status = 'completed';
        else if (taskUpdates.status === 'in_progress' && !taskUpdates.completionPercent && up.completionPercent === 0) up.completionPercent = 50;
        return up;
      });
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectTasks', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    // Auto-sync back to Project Planning Stages!
    const stageId = id.startsWith('TSK-') ? id.slice(4) : id;
    setProjectPlanningStages((prevStages) => {
      const matchingStage = prevStages.find(
        (s) => s.id === stageId || s.id === id || (s.projectId === target.projectId && s.stageName === target.taskName)
      );
      if (!matchingStage) return prevStages;

      const stgUpdates: Partial<ProjectPlanningStage> = {};
      if (taskUpdates.status) {
        if (taskUpdates.status === 'completed') {
          stgUpdates.status = 'completed';
          stgUpdates.progressPercent = 100;
          stgUpdates.actualEnd = new Date().toISOString().split('T')[0];
        } else if (taskUpdates.status === 'in_progress') {
          stgUpdates.status = 'in_progress';
          stgUpdates.progressPercent = taskUpdates.completionPercent !== undefined ? taskUpdates.completionPercent : (matchingStage.progressPercent || 50);
          stgUpdates.actualStart = matchingStage.actualStart || new Date().toISOString().split('T')[0];
        } else if (taskUpdates.status === 'waiting') {
          stgUpdates.status = 'delayed';
        } else if (taskUpdates.status === 'pending' || taskUpdates.status === 'assigned') {
          stgUpdates.status = 'pending';
          stgUpdates.progressPercent = 0;
        }
      }
      if (taskUpdates.completionPercent !== undefined) {
        stgUpdates.progressPercent = taskUpdates.completionPercent;
        if (taskUpdates.completionPercent === 100) {
          stgUpdates.status = 'completed';
          stgUpdates.actualEnd = new Date().toISOString().split('T')[0];
        } else if (taskUpdates.completionPercent > 0 && stgUpdates.status !== 'completed') {
          stgUpdates.status = 'in_progress';
        }
      }
      if (taskUpdates.assignedTo) {
        stgUpdates.responsibleEmployee = taskUpdates.assignedTo;
      }

      const updatedStages = prevStages.map((s) => (s.id === matchingStage.id ? { ...s, ...stgUpdates } : s));

      // Recalculate overall project progress
      const prjStages = updatedStages.filter((s) => s.projectId === target.projectId || s.jobNumber === target.jobNumber);
      if (prjStages.length > 0) {
        const avgProgress = Math.round(
          prjStages.reduce((sum, s) => sum + (s.progressPercent || 0), 0) / prjStages.length
        );
        setProjectJobs((prjList) =>
          prjList.map((p) =>
            p.id === target.projectId || p.jobNumber === target.jobNumber
              ? { ...p, progressPercent: avgProgress }
              : p
          )
        );
      }

      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectPlanningStages', JSON.stringify(updatedStages)); } catch (_) {}
      }
      return updatedStages;
    });

    logProjectActivity(target.projectId || '', target.jobNumber || '', 'Task Status Updated', `Task ${target.taskName} updated to ${taskUpdates.status || 'modified'} (${taskUpdates.completionPercent ?? target.completionPercent}%)`);
    // Sync to PythonAnywhere backend
    api.projects.updateTask(id, taskUpdates).catch((err) => console.warn('Failed to update task on backend:', err));
  };

  const deleteProjectTask = (id: string) => {
    if (!can('projects', 'tasks', 'delete')) {
      throw new Error('Unauthorized: You do not have project.delete permission');
    }
    setProjectTasks((prev) => {
      const updated = prev.filter((t) => t.id !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectTasks', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    // Sync to PythonAnywhere backend
    api.projects.deleteTask(id).catch((err) => console.warn('Failed to delete task on backend:', err));
  };

  const updatePlanningStage = (id: string, stageUpdates: Partial<ProjectPlanningStage>) => {
    setProjectPlanningStages((prev) => {
      const updated = prev.map((s) => (s.id === id ? { ...s, ...stageUpdates } : s));
      const targetStage = updated.find((s) => s.id === id);
      if (targetStage) {
        const prjStages = updated.filter(
          (s) => s.projectId === targetStage.projectId || s.jobNumber === targetStage.jobNumber
        );
        if (prjStages.length > 0) {
          const avgProgress = Math.round(
            prjStages.reduce((sum, s) => sum + (s.progressPercent || 0), 0) / prjStages.length
          );
          setProjectJobs((prjList) =>
            prjList.map((p) =>
              p.id === targetStage.projectId || p.jobNumber === targetStage.jobNumber
                ? { ...p, progressPercent: avgProgress }
                : p
            )
          );
        }

        // Auto-sync to Project Tasks!
        setProjectTasks((prevTasks) => {
          const targetTaskId = `TSK-${id}`;
          const matchingIdx = prevTasks.findIndex(
            (t) => t.id === targetTaskId || t.id === id || (t.projectId === targetStage.projectId && t.taskName === targetStage.stageName)
          );
          let updatedTasks: ProjectTask[];
          if (matchingIdx >= 0) {
            updatedTasks = prevTasks.map((t, idx) => {
              if (idx !== matchingIdx) return t;
              const taskUp: Partial<ProjectTask> = {
                taskName: targetStage.stageName,
                department: targetStage.responsibleDepartment,
                assignedTo: targetStage.responsibleEmployee,
                startDate: targetStage.plannedStart,
                dueDate: targetStage.plannedEnd,
                completionPercent: targetStage.progressPercent ?? 0,
                status: targetStage.status === 'completed'
                  ? 'completed'
                  : targetStage.status === 'in_progress'
                  ? 'in_progress'
                  : targetStage.status === 'delayed'
                  ? 'waiting'
                  : 'pending',
                actualHours: Math.round(((targetStage.progressPercent || 0) / 100) * (t.estimatedHours || 40)),
              };
              return { ...t, ...taskUp };
            });
          } else {
            const newTask: ProjectTask = {
              id: targetTaskId,
              taskNumber: `TSK-${String(targetStage.stageNumber || 1).padStart(2, '0')}`,
              projectId: targetStage.projectId,
              projectNumber: targetStage.projectId,
              jobNumber: targetStage.jobNumber,
              taskName: targetStage.stageName,
              description: targetStage.remarks || targetStage.deliverables || `${targetStage.stageName} execution step`,
              department: targetStage.responsibleDepartment,
              assignedTo: targetStage.responsibleEmployee || 'Unassigned',
              priority: (targetStage.stageNumber || 1) <= 4 ? 'high' : 'medium',
              startDate: targetStage.plannedStart,
              dueDate: targetStage.plannedEnd,
              estimatedHours: 40,
              actualHours: Math.round(((targetStage.progressPercent || 0) / 100) * 40),
              status: targetStage.status === 'completed'
                ? 'completed'
                : targetStage.status === 'in_progress'
                ? 'in_progress'
                : targetStage.status === 'delayed'
                ? 'waiting'
                : 'pending',
              completionPercent: targetStage.progressPercent ?? 0,
            };
            updatedTasks = [newTask, ...prevTasks];
          }
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_projectTasks', JSON.stringify(updatedTasks)); } catch (_) {}
          }
          return updatedTasks;
        });
      }
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectPlanningStages', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    api.projects.updatePlanningStage(id, stageUpdates).catch((err) => console.warn('Failed to update stage on backend:', err));
  };

  const addPlanningStage = (stageData: Omit<ProjectPlanningStage, 'id'>): ProjectPlanningStage => {
    const newStage: ProjectPlanningStage = {
      ...stageData,
      id: `STG-${stageData.projectId}-${Date.now().toString().slice(-4)}`,
    };
    setProjectPlanningStages((prev) => {
      const updated = [...prev, newStage];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectPlanningStages', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    // Also auto-add corresponding Project Task
    const newTask: ProjectTask = {
      id: `TSK-${newStage.id}`,
      taskNumber: `TSK-${String(newStage.stageNumber || 1).padStart(2, '0')}`,
      projectId: newStage.projectId,
      projectNumber: newStage.projectId,
      jobNumber: newStage.jobNumber,
      taskName: newStage.stageName,
      description: newStage.remarks || newStage.deliverables || `${newStage.stageName} execution step`,
      department: newStage.responsibleDepartment,
      assignedTo: newStage.responsibleEmployee || 'Unassigned',
      priority: (newStage.stageNumber || 1) <= 4 ? 'high' : 'medium',
      startDate: newStage.plannedStart,
      dueDate: newStage.plannedEnd,
      estimatedHours: 40,
      actualHours: 0,
      status: newStage.status === 'completed' ? 'completed' : newStage.status === 'in_progress' ? 'in_progress' : 'pending',
      completionPercent: newStage.progressPercent || 0,
    };
    setProjectTasks((prevTasks) => {
      const updatedTasks = [...prevTasks, newTask];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectTasks', JSON.stringify(updatedTasks)); } catch (_) {}
      }
      return updatedTasks;
    });

    logProjectActivity(stageData.projectId, stageData.jobNumber, 'Stage Added', `Added planning stage: ${stageData.stageName}`);
    api.projects.createPlanningStage({
      ...newStage,
      project_id: stageData.projectId,
      stage_number: stageData.stageNumber,
      name: stageData.stageName,
      department: stageData.responsibleDepartment,
      assigned_employee_name: stageData.responsibleEmployee || '',
      assignees: stageData.assignedEmployees || [],
      status: stageData.status || 'pending',
      progress: stageData.progressPercent || 0,
      start_date: stageData.plannedStart || '',
      end_date: stageData.plannedEnd || '',
      description: stageData.remarks || '',
    }).then((res: any) => {
      if (res && res.id) {
        setProjectPlanningStages((prev) => {
          const synced = prev.map((s) => (s.id === newStage.id ? { ...s, ...res, id: res.id } : s));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_projectPlanningStages', JSON.stringify(synced)); } catch (_) {}
          }
          return synced;
        });
      }
    }).catch((err) => console.warn('Failed to add stage on backend:', err));
    return newStage;
  };

  const deletePlanningStage = (id: string) => {
    setProjectPlanningStages((prev) => {
      const target = prev.find((s) => s.id === id);
      const remaining = prev.filter((s) => s.id !== id);
      if (!target) return remaining;

      // Auto-renumber remaining stages for this project sequentially
      let count = 1;
      const updated = remaining.map((s) => {
        if (s.projectId === target.projectId || s.jobNumber === target.jobNumber) {
          const updatedStage = { ...s, stageNumber: count };
          count++;
          return updatedStage;
        }
        return s;
      });

      // Recalculate overall project progress
      const prjStages = updated.filter(
        (s) => s.projectId === target.projectId || s.jobNumber === target.jobNumber
      );
      if (prjStages.length > 0) {
        const avgProgress = Math.round(
          prjStages.reduce((sum, s) => sum + (s.progressPercent || 0), 0) / prjStages.length
        );
        setProjectJobs((prjList) =>
          prjList.map((p) =>
            p.id === target.projectId || p.jobNumber === target.jobNumber
              ? { ...p, progressPercent: avgProgress }
              : p
          )
        );
      }

      logProjectActivity(
        target.projectId,
        target.jobNumber,
        'Stage Removed',
        `Removed stage "${target.stageName}". Remaining active stages: ${prjStages.length}`
      );
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectPlanningStages', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    // Also remove from projectTasks
    setProjectTasks((prevTasks) => {
      const sId = id.toLowerCase();
      const updatedTasks = prevTasks.filter((t) => {
        const tId = t.id.toLowerCase();
        return tId !== `tsk-${sId}` && tId !== sId && !tId.endsWith(`-${sId}`);
      });
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectTasks', JSON.stringify(updatedTasks)); } catch (_) {}
      }
      return updatedTasks;
    });

    api.projects.deletePlanningStage(id).catch((err) => console.warn('Failed to delete stage on backend:', err));
    if (id) {
      api.projects.deletePlanningStage(id.toLowerCase()).catch(() => {});
      api.projects.deletePlanningStage(id.toUpperCase()).catch(() => {});
      // Also delete corresponding task from backend API
      api.projects.deleteTask(`TSK-${id}`).catch(() => {});
      api.projects.deleteTask(`TSK-${id.toLowerCase()}`).catch(() => {});
      api.projects.deleteTask(`TSK-${id.toUpperCase()}`).catch(() => {});
    }
  };

  const addMasterTask = (taskData: Omit<MasterTask, 'id' | 'createdAt' | 'updatedAt'>): MasterTask => {
    const nextNum = masterTasks.length + 1;
    const newTask: MasterTask = {
      ...taskData,
      id: `MT-${String(nextNum).padStart(3, '0')}-${Date.now().toString().slice(-4)}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setMasterTasks((prev) => {
      const updated = [...prev, newTask];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_masterTasks', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    api.projects.masterTasks.create(newTask).catch((err) => {
      console.warn('Failed to sync master task to backend:', err);
    });
    return newTask;
  };

  const addMasterTasksBatch = async (
    tasksData: Array<Omit<MasterTask, 'id' | 'createdAt' | 'updatedAt'>>
  ): Promise<MasterTask[]> => {
    const nextStart = masterTasks.length + 1;
    const payload: MasterTask[] = tasksData.map((t, idx) => ({
      ...t,
      id: `MT-${String(nextStart + idx).padStart(3, '0')}-${Date.now().toString().slice(-4)}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));

    setMasterTasks((prev) => {
      const updated = [...prev, ...payload];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_masterTasks', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    try {
      await api.projects.masterTasks.batchCreate(payload);
      const fresh = await api.projects.masterTasks.list();
      if (fresh && Array.isArray(fresh) && fresh.length > 0) {
        setMasterTasks(fresh);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_masterTasks', JSON.stringify(fresh)); } catch (_) {}
        }
      }
    } catch (err) {
      console.warn('Backend batch master tasks creation error:', err);
    }
    return payload;
  };

  const updateMasterTask = (id: string, updates: Partial<MasterTask>) => {
    setMasterTasks((prev) => {
      const updated = prev.map((t) => (t.id === id ? { ...t, ...updates, updatedAt: new Date().toISOString() } : t));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_masterTasks', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    api.projects.masterTasks.update(id, updates).catch((err) => {
      console.warn('Failed to update master task on backend:', err);
    });
  };

  const deleteMasterTask = (id: string) => {
    setMasterTasks((prev) => {
      const updated = prev.filter((t) => t.id !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_masterTasks', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    api.projects.masterTasks.delete(id).catch((err) => {
      console.warn('Failed to delete master task on backend:', err);
    });
  };

  const saveProjectPlanningRecord = (
    recordData: Omit<ProjectPlanningRecord, 'id' | 'planningNumber' | 'createdAt' | 'updatedAt'> & { id?: string; planningNumber?: string }
  ): ProjectPlanningRecord => {
    const planMeta = evaluatePlanCompletion(recordData.tasks || []);
    const totalTasks = planMeta.total;
    const completedTasks = planMeta.completed;
    const overallProgress = planMeta.rawProgress;
    const status: ProjectPlanningRecord['status'] = planMeta.planStatus;

    const now = new Date().toISOString();
    let savedRecord: ProjectPlanningRecord;

    if (recordData.id) {
      savedRecord = {
        ...recordData,
        id: recordData.id,
        planningNumber: recordData.planningNumber || recordData.id,
        totalTasks,
        completedTasks,
        overallProgress,
        status,
        createdAt: (recordData as any).createdAt || now,
        updatedAt: now,
      };
      setProjectPlanningRecords((prev) => {
        const updated = prev.map((r) => (r.id === recordData.id ? savedRecord : r));
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_projectPlanningRecords', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });
    } else {
      const pNum = `PLN-2026-${String(projectPlanningRecords.length + 1).padStart(4, '0')}`;
      savedRecord = {
        ...recordData,
        id: pNum,
        planningNumber: pNum,
        totalTasks,
        completedTasks,
        overallProgress,
        status,
        createdAt: now,
        updatedAt: now,
      };
      setProjectPlanningRecords((prev) => {
        const updated = [savedRecord, ...prev];
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_projectPlanningRecords', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });
    }

    // Also sync tasks into projectPlanningStages and projectTasks for system compatibility
    if (recordData.tasks && recordData.tasks.length > 0) {
      const generatedStages: ProjectPlanningStage[] = recordData.tasks.map((task, idx) => ({
        id: task.id || `STG-${recordData.projectId}-${idx + 1}`,
        stageNumber: idx + 1,
        stageName: task.taskName,
        projectId: recordData.projectId,
        jobNumber: (recordData as any).jobNumber || '',
        plannedStart: task.startDate,
        plannedEnd: task.endDate,
        responsibleDepartment: 'Production',
        responsibleEmployee: task.assignedPersons && task.assignedPersons.length > 0 ? task.assignedPersons.join(', ') : 'Assigned Team',
        status: task.status === 'completed' ? 'completed' : task.status === 'in_progress' ? 'in_progress' : 'pending',
        progressPercent: task.progressPercent || 0,
        remarks: task.remarks || '',
      }));

      setProjectPlanningStages((prev) => {
        const filtered = prev.filter((s) => s.projectId !== recordData.projectId);
        const updated = [...filtered, ...generatedStages];
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_projectPlanningStages', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });

      // Update project status & progress percent in projectJobs
      setProjectJobs((prev) =>
        prev.map((p) =>
          p.id === recordData.projectId || p.projectNumber === recordData.projectNumber
            ? {
                ...p,
                progressPercent: overallProgress,
                status: planMeta.isTrulyCompleted ? 'completed' : overallProgress > 0 ? 'production' : 'planning',
                currentStage: recordData.tasks.find((t) => t.status === 'in_progress')?.taskName || recordData.tasks[0]?.taskName || 'Planning',
              }
            : p
        )
      );

      // Auto-sync design tasks into Engineering & Design module (designJobs); BOM tasks stay on the BOM page
      const matchedDesignTasks = recordData.tasks.filter((t) => isDesignTask(t.taskName, t.assignedPersons));
      const tasksToSync = matchedDesignTasks.length > 0 ? matchedDesignTasks : [];

      // A design job that already exists for a task takes the changes made in the planning, and they are SAVED to
      // the server (changing only the browser copy was undone by the next server load, so names flipped back).
      // A task with no design job yet is NOT made into one here: the Design Jobs page lists it from the planning
      // and saves it to the server (which gives the number) when someone works on it. Numbers made up here
      // clashed with jobs already on the server, and the two records then swapped places on the screen.
      tasksToSync.forEach((task) => {
        const existing = (designJobs || []).find(
          (j) =>
            (j.planningTaskId && j.planningTaskId === task.id) ||
            (j.projectId === recordData.projectId && (j.drawingTitle || '').toLowerCase() === (task.taskName || '').toLowerCase())
        );
        if (!existing) return;
        const patch: Partial<DesignJob> = {
          productName: recordData.productName || existing.productName,
          customerName: recordData.customerName || existing.customerName,
          customerPoNumber: recordData.customerPoNumber || existing.customerPoNumber,
          assignedDesigner: task.assignedPersons && task.assignedPersons.length > 0 ? task.assignedPersons.join(', ') : existing.assignedDesigner,
          startDate: task.startDate || existing.startDate,
          requiredDate: task.endDate || existing.requiredDate,
          targetCompletionDate: task.endDate || existing.targetCompletionDate,
          durationDays: task.durationDays || existing.durationDays,
          status: task.status === 'completed' ? 'approved' : existing.status,
          drawingTitle: task.taskName,
          planningTaskId: task.id,
        };
        const changed = (Object.keys(patch) as (keyof DesignJob)[]).some((k) => (existing as any)[k] !== (patch as any)[k]);
        if (changed) updateDesignJob(existing.id, patch);
      });
    }

    return savedRecord;
  };

  const deleteProjectPlanningRecord = (id: string) => {
    planningSyncedRef.current.delete(id);
    request<any>(`/planning-records/${encodeURIComponent(id)}/`, { method: 'DELETE' }).catch(() => {});
    setProjectPlanningRecords((prev) => {
      const updated = prev.filter((r) => r.id !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectPlanningRecords', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
  };

  const updateProjectPlanningTaskStatus = (
    planningRecordId: string,
    taskId: string,
    newStatus: 'pending' | 'in_progress' | 'completed',
    progressPercent?: number
  ) => {
    setProjectPlanningRecords((prev) => {
      const updated = prev.map((record) => {
        if (record.id !== planningRecordId && record.projectId !== planningRecordId && record.projectNumber !== planningRecordId) {
          return record;
        }

        let updatedTasks = (record.tasks || []).map((task) => {
          if (task.id === taskId) {
            const pct = newStatus === 'completed' ? 100 : newStatus === 'in_progress' ? (progressPercent ?? 50) : 0;
            return {
              ...task,
              status: newStatus,
              progressPercent: pct,
            };
          }
          return task;
        });

        // If a task is marked completed, automatically advance the next pending task to in_progress
        if (newStatus === 'completed') {
          const completedIndex = updatedTasks.findIndex((t) => t.id === taskId);
          if (completedIndex !== -1 && completedIndex + 1 < updatedTasks.length) {
            const nextTask = updatedTasks[completedIndex + 1];
            if (nextTask.status === 'pending') {
              updatedTasks = updatedTasks.map((t, idx) =>
                idx === completedIndex + 1
                  ? { ...t, status: 'in_progress', progressPercent: 25 }
                  : t
              );
            }
          }
        }

        const planMeta = evaluatePlanCompletion(updatedTasks);
        const total = planMeta.total;
        const completed = planMeta.completed;
        const progress = planMeta.rawProgress;
        const overallStatus: ProjectPlanningRecord['status'] = planMeta.planStatus;

        const updatedRecord: ProjectPlanningRecord = {
          ...record,
          tasks: updatedTasks,
          totalTasks: total,
          completedTasks: completed,
          overallProgress: progress,
          status: overallStatus,
          updatedAt: new Date().toISOString(),
        };

        // Also update matching ProjectJobMaster
        setProjectJobs((prevJobs) =>
          prevJobs.map((j) =>
            j.id === record.projectId || j.projectNumber === record.projectNumber
              ? {
                  ...j,
                  progressPercent: progress,
                  status: planMeta.isTrulyCompleted ? 'completed' : progress > 0 ? 'production' : j.status,
                  currentStage: updatedTasks.find((t) => t.status === 'in_progress')?.taskName || (planMeta.isTrulyCompleted ? 'Completed' : 'Production'),
                }
              : j
          )
        );

        // Also update projectPlanningStages
        setProjectPlanningStages((prevStages) =>
          prevStages.map((s) => {
            const matchedTask = updatedTasks.find((t) => t.id === s.id || t.taskName === s.stageName);
            if (matchedTask && (s.projectId === record.projectId || s.jobNumber === record.projectNumber)) {
              return {
                ...s,
                status: matchedTask.status as any,
                progressPercent: matchedTask.progressPercent,
              };
            }
            return s;
          })
        );

        return updatedRecord;
      });

      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('UMA_ERP_projectPlanningRecords', JSON.stringify(updated));
        } catch (_) {}
      }

      if (newStatus === 'completed') {
        const targetRecord = prev.find(
          (r) => r.id === planningRecordId || r.projectId === planningRecordId || r.projectNumber === planningRecordId
        );
        const completedTask = (targetRecord?.tasks || []).find((t) => t.id === taskId);
        const tName = completedTask?.taskName || 'Operation';
        sendNotification({
          title: `Operation Completed: ${tName}`,
          message: `Operation for ${targetRecord?.projectNumber || targetRecord?.customerName || 'Project'} finished 100%.`,
          type: 'success',
          department: 'production',
          priority: 'normal',
          linkUrl: '/production/planning',
        });
      }

      return updated;
    });
  };

  const dispatchProjectPlanningToDepartments = (planningId: string) => {
    const target = projectPlanningRecords.find((r) => r.id === planningId || r.projectId === planningId || r.projectNumber === planningId);
    if (!target) {
      return { success: false, dispatchedDepartments: [] as string[], taskCount: 0 };
    }
    const targetMeta = evaluatePlanCompletion(target.tasks || []);
    if (targetMeta.isTrulyCompleted || (target.status === 'completed' && targetMeta.hasExecutionStages)) {
      return { success: false, dispatchedDepartments: [] as string[], taskCount: 0 };
    }

    // Compute departments and updated tasks synchronously BEFORE calling setState
    // (React 19 batches updater callbacks lazily, so populating arrays inside setState returned [])
    const deptSet = new Set<string>();
    const tasksWithDepts = (target.tasks || []).map((t) => {
      let dept = t.department;
      if (!dept) {
        const tName = (t.taskName || '').toLowerCase();
        if (tName.includes('design') || tName.includes('cad') || tName.includes('drawing') || tName.includes('bom')) dept = 'Design';
        else if (tName.includes('store') || tName.includes('stock') || tName.includes('inventory') || tName.includes('grn')) dept = 'Store';
        else if (tName.includes('purchase') || tName.includes('rfq') || tName.includes('procurement') || tName.includes('supplier')) dept = 'Purchase';
        else if (tName.includes('qc') || tName.includes('testing') || tName.includes('inspection') || tName.includes('ndt') || tName.includes('hydro')) dept = 'Quality';
        else if (tName.includes('invoice') || tName.includes('billing') || tName.includes('advance') || tName.includes('accounting')) dept = 'Accounts';
        else dept = 'Production';
      }
      deptSet.add(dept);
      return {
        ...t,
        department: dept,
        status: (t.status === 'completed' ? 'completed' : 'in_progress') as 'completed' | 'in_progress',
      };
    });

    const dispatchedDepts = Array.from(deptSet);
    const count = tasksWithDepts.length;
    const now = new Date().toISOString();
    const updatedRecord: ProjectPlanningRecord = {
      ...target,
      tasks: tasksWithDepts,
      status: target.status === 'completed' ? 'completed' : 'in_progress',
      isDispatched: true,
      dispatchedAt: now,
      dispatchedDepartments: dispatchedDepts,
      updatedAt: now,
    };

    setProjectPlanningRecords((prev) => {
      const updated = prev.map((r) => (r.id === target.id ? updatedRecord : r));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectPlanningRecords', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    // Send in-app notifications with audio chime to each department
    dispatchedDepts.forEach((dept) => {
      const lowerDept = dept.toLowerCase();
      let targetDeptType: any = 'production';
      let linkUrl = '/production/planning';
      let deptLabel = 'Production';

      if (lowerDept.includes('design')) {
        targetDeptType = 'designer';
        linkUrl = '/designer/jobs';
        deptLabel = 'Design & Engineering';
      } else if (lowerDept.includes('store')) {
        targetDeptType = 'store';
        linkUrl = '/production/mrp';
        deptLabel = 'Store & Inventory';
      } else if (lowerDept.includes('purchase')) {
        targetDeptType = 'purchase';
        linkUrl = '/purchase/requisition';
        deptLabel = 'Purchase';
      } else if (lowerDept.includes('account')) {
        targetDeptType = 'accounting';
        linkUrl = '/accounting/invoices';
        deptLabel = 'Accounting';
      } else if (lowerDept.includes('quality') || lowerDept.includes('qc')) {
        targetDeptType = 'production';
        linkUrl = '/production/completion';
        deptLabel = 'Quality & Inspection';
      }

      const deptTasksCount = tasksWithDepts.filter((t) => (t.department || '').toLowerCase() === lowerDept).length || 1;

      sendNotification({
        title: `${deptLabel} Tasks Dispatched: ${target.projectNumber}`,
        message: `Planning completed for ${target.customerName} - ${target.productName}. ${deptTasksCount} task(s) assigned to ${deptLabel}. Action required.`,
        type: 'alert',
        department: targetDeptType,
        priority: 'high',
        linkUrl,
      });
    });

    // Update project job status to production
    setProjectJobs((prevJobs) =>
      prevJobs.map((j) =>
        j.id === target.projectId || j.projectNumber === target.projectNumber
          ? { ...j, status: j.status === 'completed' ? 'completed' : 'production' }
          : j
      )
    );

    return { success: true, dispatchedDepartments: dispatchedDepts, taskCount: count };
  };

  const updateProjectPlanningTaskSupervisorProgress = (
    planningRecordId: string,
    taskId: string,
    updates: {
      status?: 'pending' | 'in_progress' | 'completed' | 'on_hold';
      progressPercent?: number;
      workDoneDetails?: string;
      stageReached?: string;
      supervisorName?: string;
      workstationOrBay?: string;
      notes?: string;
    }
  ) => {
    setProjectPlanningRecords((prev) => {
      const record = prev.find(
        (r) => r.id === planningRecordId || r.projectId === planningRecordId || r.projectNumber === planningRecordId
      );
      if (!record) return prev;

      const now = new Date().toISOString();
      const updatedTasks = (record.tasks || []).map((t) => {
        if (t.id !== taskId) return t;

        const newStatus = updates.status !== undefined ? updates.status : (updates.progressPercent !== undefined && updates.progressPercent >= 100) ? 'completed' : t.status;
        const newPct = updates.progressPercent !== undefined ? updates.progressPercent : newStatus === 'completed' ? 100 : t.progressPercent;

        const newLogEntry = {
          id: `LOG-${Date.now()}`,
          timestamp: now,
          supervisorName: updates.supervisorName || t.supervisorName || 'Shopfloor Supervisor',
          stageReached: updates.stageReached !== undefined ? updates.stageReached : t.stageReached,
          workDoneDetails: updates.workDoneDetails !== undefined ? updates.workDoneDetails : t.workDoneDetails,
          progressPercent: newPct,
          status: newStatus,
          workstationOrBay: updates.workstationOrBay !== undefined ? updates.workstationOrBay : t.workstationOrBay,
          notes: updates.notes,
        };

        return {
          ...t,
          status: newStatus,
          progressPercent: newPct,
          workDoneDetails: updates.workDoneDetails !== undefined ? updates.workDoneDetails : t.workDoneDetails,
          stageReached: updates.stageReached !== undefined ? updates.stageReached : t.stageReached,
          supervisorName: updates.supervisorName !== undefined ? updates.supervisorName : t.supervisorName,
          workstationOrBay: updates.workstationOrBay !== undefined ? updates.workstationOrBay : t.workstationOrBay,
          lastUpdatedDate: now,
          progressLogs: [newLogEntry, ...(t.progressLogs || [])],
        };
      });

      // Advance next task if completed
      const thisTask = updatedTasks.find((t) => t.id === taskId);
      if (thisTask && (thisTask.status === 'completed' || thisTask.progressPercent === 100)) {
        const completedIndex = updatedTasks.findIndex((t) => t.id === taskId);
        if (completedIndex !== -1 && completedIndex + 1 < updatedTasks.length) {
          const nextTask = updatedTasks[completedIndex + 1];
          if (nextTask.status === 'pending') {
            updatedTasks[completedIndex + 1] = {
              ...nextTask,
              status: 'in_progress',
              progressPercent: 25,
              lastUpdatedDate: now,
            };
          }
        }
      }

      const planMeta = evaluatePlanCompletion(updatedTasks);
      const total = planMeta.total;
      const completed = planMeta.completed;
      const progress = planMeta.rawProgress;
      const overallStatus = planMeta.planStatus;

      const updatedRecord: ProjectPlanningRecord = {
        ...record,
        tasks: updatedTasks,
        totalTasks: total,
        completedTasks: completed,
        overallProgress: progress,
        status: overallStatus,
        updatedAt: now,
      };

      const updated = prev.map((r) => (r.id === record.id ? updatedRecord : r));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectPlanningRecords', JSON.stringify(updated)); } catch (_) {}
      }

      // Notification on completion or significant progress
      if (thisTask && (thisTask.status === 'completed' || thisTask.progressPercent === 100)) {
        sendNotification({
          title: `Operation Completed: ${thisTask.taskName}`,
          message: `Supervisor ${updates.supervisorName || 'Production'} completed operation 100% for ${record.projectNumber} (${record.customerName}).`,
          type: 'success',
          department: 'production',
          priority: 'normal',
          linkUrl: `/production/planning/${encodeURIComponent(record.projectNumber)}`,
        });
      }

      // Update project job
      setProjectJobs((prevJobs) =>
        prevJobs.map((j) =>
          j.id === record.projectId || j.projectNumber === record.projectNumber
            ? {
                ...j,
                progressPercent: progress,
                status: progress >= 100 ? 'completed' : 'production',
                currentStage: updatedTasks.find((t) => t.status === 'in_progress')?.taskName || (progress >= 100 ? 'Completed' : 'Production'),
              }
            : j
        )
      );

      return updated;
    });
  };

  const reorderPlanningStages = (projectId: string, newOrderedStages: ProjectPlanningStage[]) => {
    setProjectPlanningStages((prev) => {
      const otherStages = prev.filter(
        (s) => s.projectId !== projectId && s.jobNumber !== newOrderedStages[0]?.jobNumber
      );
      const renumbered = newOrderedStages.map((stg, idx) => ({
        ...stg,
        stageNumber: idx + 1,
      }));
      const updated = [...otherStages, ...renumbered];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectPlanningStages', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    // Sync each renumbered stage to backend
    newOrderedStages.forEach((stg, idx) => {
      api.projects.updatePlanningStage(stg.id, { stageNumber: idx + 1, stage_number: idx + 1 }).catch(() => {});
    });
  };

  const markPlanningStageCompleted = (id: string, completedBy?: string, completionNotes?: string) => {
    const today = new Date().toISOString().split('T')[0];
    const user = completedBy || `${currentUser.firstName} ${currentUser.lastName}`;

    updatePlanningStage(id, {
      status: 'completed',
      progressPercent: 100,
      actualEnd: today,
      completedBy: user,
      completedAt: today,
      remarks: completionNotes || undefined,
    });

    sendNotification({
      title: 'Planning Stage Handover Completed',
      message: `Stage has been marked completed by ${user}. Handover to next stage.`,
      type: 'success',
      department: 'project',
      linkUrl: '/projects/planning',
      priority: 'normal',
    });
  };

  const generateDefaultPlanningStages = (projectId: string): ProjectPlanningStage[] => {
    const prj = projectJobs.find((p) => p.id === projectId);
    if (!prj) return [];

    const newStages = create16PlanningStagesForProject(prj);
    const newTasks = convertPlanningStagesToTasks(newStages, prj);

    setProjectPlanningStages((prev) => {
      const updated = [
        ...prev.filter((s) => s.projectId !== projectId && s.jobNumber !== prj.jobNumber),
        ...newStages,
      ];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectPlanningStages', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    setProjectTasks((prev) => {
      const updated = [
        ...prev.filter((t) => t.projectId !== projectId && t.jobNumber !== prj.jobNumber),
        ...newTasks,
      ];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectTasks', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    const avgProgress = Math.round(
      newStages.reduce((sum, s) => sum + (s.progressPercent || 0), 0) / newStages.length
    );
    setProjectJobs((prev) =>
      prev.map((p) => (p.id === projectId ? { ...p, progressPercent: avgProgress } : p))
    );

    logProjectActivity(prj.id, prj.jobNumber, 'Planning Matrix Generated', 'Generated full 16-stage MTO execution plan and synced Tasks');

    // Trigger backend 16-stage generation & sync
    api.projects.generatePlanningStages(projectId).catch(() => {
      // Fallback: create each stage individually
      newStages.forEach((stg) => {
        api.projects.createPlanningStage(stg).catch(() => {});
      });
    });

    return newStages;
  };

  const savePlanningStagesToDatabase = async (projectId: string): Promise<boolean> => {
    const prj = projectJobs.find((p) => p.id === projectId || p.projectNumber === projectId || p.jobNumber === projectId);
    if (!prj) return false;

    const isStageForPrj = (s: ProjectPlanningStage) =>
      s.projectId === prj.id ||
      s.projectId === prj.projectNumber ||
      (s.jobNumber && (s.jobNumber === prj.jobNumber || s.jobNumber === prj.id)) ||
      ((s as any).projectNumber && ((s as any).projectNumber === prj.projectNumber || (s as any).projectNumber === prj.id));

    // Get current stages for this project and deduplicate
    const stagesToSave = deduplicatePlanningStages(
      projectPlanningStages.filter(isStageForPrj)
    );

    if (stagesToSave.length === 0) return false;

    // 1. Update local state and localStorage
    setProjectPlanningStages((prev) => {
      const other = prev.filter((s) => !isStageForPrj(s));
      const updated = deduplicatePlanningStages([...other, ...stagesToSave]);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectPlanningStages', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    // 2. Also ensure project tasks are in sync and saved
    const syncedTasks = convertPlanningStagesToTasks(stagesToSave, prj);
    setProjectTasks((prevTasks) => {
      const isThisPrj = (t: ProjectTask) =>
        t.projectId === prj.id ||
        t.projectId === prj.projectNumber ||
        (t.projectNumber && (t.projectNumber === prj.projectNumber || t.projectNumber === prj.id)) ||
        (t.jobNumber && (t.jobNumber === prj.jobNumber || t.jobNumber === prj.id));

      const otherTasks = prevTasks.filter((t) => !isThisPrj(t));
      const manualTasks = prevTasks.filter(
        (t) => isThisPrj(t) &&
               !t.id.toLowerCase().startsWith('tsk-stg-') &&
               !t.id.toLowerCase().startsWith('tsk-stage-')
      );
      const merged = [...otherTasks, ...syncedTasks, ...manualTasks];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectTasks', JSON.stringify(merged)); } catch (_) {}
      }
      return merged;
    });

    // 3. Save to PythonAnywhere / DRF backend API
    try {
      // First, fetch existing stages from backend to remove any stages that the user removed
      try {
        const existingBackendStages = await api.projects.planningStages(prj.id).catch(() => []);
        if (Array.isArray(existingBackendStages)) {
          const activeIds = new Set(stagesToSave.map((s) => (s.id || '').toLowerCase()));
          const activeStageNums = new Set(stagesToSave.map((s) => Number(s.stageNumber)));

          for (const bkStage of existingBackendStages) {
            const bkId = String(bkStage.id || '').toLowerCase();
            const bkNum = Number(bkStage.stageNumber || bkStage.stage_number || 0);
            const isForThisPrj =
              bkStage.projectId === prj.id ||
              bkStage.project_id === prj.id ||
              bkStage.jobNumber === prj.jobNumber ||
              bkStage.job_number === prj.jobNumber;

            if (isForThisPrj) {
              if (!activeStageNums.has(bkNum) || !activeIds.has(bkId)) {
                await api.projects.deletePlanningStage(bkStage.id).catch(() => {});
                if (bkStage.id) {
                  await api.projects.deletePlanningStage(bkStage.id.toLowerCase()).catch(() => {});
                  await api.projects.deletePlanningStage(bkStage.id.toUpperCase()).catch(() => {});
                  // Also delete orphaned task from backend
                  await api.projects.deleteTask(`TSK-${bkStage.id}`).catch(() => {});
                  await api.projects.deleteTask(`TSK-${bkStage.id.toLowerCase()}`).catch(() => {});
                  await api.projects.deleteTask(`TSK-${bkStage.id.toUpperCase()}`).catch(() => {});
                }
              }
            }
          }
        }
      } catch (cleanupErr) {
        console.warn('Backend cleanup error:', cleanupErr);
      }

      // Second, save and update the active stages
      for (const stg of stagesToSave) {
        const payload = {
          id: stg.id,
          project_id: prj.id,
          stage_number: stg.stageNumber,
          name: stg.stageName,
          stageName: stg.stageName,
          department: stg.responsibleDepartment,
          assigned_employee_name: stg.responsibleEmployee || '',
          responsibleEmployee: stg.responsibleEmployee || '',
          assignees: stg.assignedEmployees || [],
          assignedEmployees: stg.assignedEmployees || [],
          status: stg.status || 'pending',
          progress: stg.progressPercent || 0,
          progressPercent: stg.progressPercent || 0,
          start_date: stg.plannedStart || '',
          end_date: stg.plannedEnd || '',
          plannedStart: stg.plannedStart || '',
          plannedEnd: stg.plannedEnd || '',
          description: stg.remarks || stg.deliverables || '',
          remarks: stg.remarks || '',
          deliverables: stg.deliverables || '',
        };

        try {
          await api.projects.updatePlanningStage(stg.id, payload).catch(async () => {
            await api.projects.createPlanningStage(payload);
          });
        } catch (err) {
          console.warn(`Could not sync stage ${stg.id} to backend:`, err);
        }
      }

      // Sync tasks to backend as well
      syncedTasks.forEach((tsk) => {
        api.projects.updateTask(tsk.id, tsk).catch(() => {
          api.projects.createTask(tsk).catch(() => {});
        });
      });

      sendNotification({
        title: 'Planning Matrix Saved to Database',
        message: `All ${stagesToSave.length} execution stages and tasks for ${prj.projectNumber || prj.id} successfully saved to database.`,
        type: 'success',
        department: 'project',
        linkUrl: '/projects/planning',
        priority: 'normal',
      });

      // Mark project as having saved planning
      setProjectJobs((prev) => {
        const updated = prev.map((p) =>
          p.id === prj.id || p.projectNumber === prj.projectNumber || p.jobNumber === prj.jobNumber
            ? { ...p, isPlanningSaved: true, is_planning_saved: true }
            : p
        );
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('UMA_ERP_projectJobs', JSON.stringify(updated));
            localStorage.setItem(`UMA_ERP_planning_saved_${prj.id}`, 'true');
            localStorage.setItem(`UMA_ERP_planning_saved_${prj.projectNumber}`, 'true');
            if (prj.jobNumber) localStorage.setItem(`UMA_ERP_planning_saved_${prj.jobNumber}`, 'true');
          } catch (_) {}
        }
        return updated;
      });
      api.projects.update(prj.id, { isPlanningSaved: true, is_planning_saved: true }).catch(() => {});

      return true;
    } catch (err) {
      console.warn('Backend save error:', err);
      return false;
    }
  };

  const clearAndResetPlanningStages = async (projectId: string): Promise<ProjectPlanningStage[]> => {
    const prj = projectJobs.find((p) => p.id === projectId || p.projectNumber === projectId || p.jobNumber === projectId);
    if (!prj) return [];

    // Remove existing stages from backend if possible
    const oldStages = projectPlanningStages.filter((s) => s.projectId === prj.id || s.jobNumber === prj.jobNumber);
    for (const old of oldStages) {
      api.projects.deletePlanningStage(old.id).catch(() => {});
    }

    // Generate fresh 16 standard stages
    const freshStages = create16PlanningStagesForProject(prj);
    const freshTasks = convertPlanningStagesToTasks(freshStages, prj);

    setProjectPlanningStages((prev) => {
      const other = prev.filter((s) => s.projectId !== prj.id && s.jobNumber !== prj.jobNumber);
      const updated = deduplicatePlanningStages([...other, ...freshStages]);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectPlanningStages', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    setProjectTasks((prevTasks) => {
      const otherTasks = prevTasks.filter((t) => t.projectId !== prj.id && t.jobNumber !== prj.jobNumber);
      const merged = [...otherTasks, ...freshTasks];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectTasks', JSON.stringify(merged)); } catch (_) {}
      }
      return merged;
    });

    // Save fresh 16 stages to backend API
    api.projects.generatePlanningStages(prj.id).catch(() => {
      freshStages.forEach((stg) => {
        api.projects.createPlanningStage(stg).catch(() => {});
      });
    });

    sendNotification({
      title: 'Planning Stages Cleared & Reset',
      message: `Cleared all duplicate/custom stages and reset 16 standard MTO execution stages for ${prj.projectNumber || prj.id}.`,
      type: 'info',
      department: 'project',
      linkUrl: '/projects/planning',
      priority: 'normal',
    });

    setProjectJobs((prev) => {
      const updated = prev.map((p) =>
        p.id === prj.id || p.projectNumber === prj.projectNumber || p.jobNumber === prj.jobNumber
          ? { ...p, isPlanningSaved: true, is_planning_saved: true }
          : p
      );
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('UMA_ERP_projectJobs', JSON.stringify(updated));
          localStorage.setItem(`UMA_ERP_planning_saved_${prj.id}`, 'true');
          localStorage.setItem(`UMA_ERP_planning_saved_${prj.projectNumber}`, 'true');
          if (prj.jobNumber) localStorage.setItem(`UMA_ERP_planning_saved_${prj.jobNumber}`, 'true');
        } catch (_) {}
      }
      return updated;
    });
    api.projects.update(prj.id, { isPlanningSaved: true, is_planning_saved: true }).catch(() => {});

    return freshStages;
  };

  const assignDepartment = (data: Omit<DepartmentAssignment, 'id'>): DepartmentAssignment => {
    const newDA: DepartmentAssignment = {
      ...data,
      id: `DA-${data.projectId || 'PRJ'}-${data.department}-${Date.now()}`,
    };
    setDepartmentAssignments((prev) => {
      const updated = [newDA, ...prev.filter((d) => d.id !== newDA.id)];
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('UMA_ERP_departmentAssignments', JSON.stringify(updated));
        } catch (_) {}
      }
      return updated;
    });
    logProjectActivity(data.projectId, data.jobNumber, 'Department Assigned', `Assigned ${data.department} dept (Manager: ${data.manager})`);
    api.projects.createDepartmentAssignment(newDA).then((res) => {
      if (res && res.id) {
        setDepartmentAssignments((prev) => {
          const updated = prev.map((d) => (d.id === newDA.id ? { ...d, ...res, id: res.id } : d));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_departmentAssignments', JSON.stringify(updated)); } catch (_) {}
          }
          return updated;
        });
      }
    }).catch((err) => console.warn('Failed to sync department assignment:', err));
    return newDA;
  };

  const addProjectMilestone = (data: Omit<ProjectMilestone, 'id'>): ProjectMilestone => {
    const newMS: ProjectMilestone = {
      ...data,
      id: `MS-${Date.now()}`,
    };
    setProjectMilestones((prev) => [...prev, newMS]);
    logProjectActivity(data.projectId, data.jobNumber, 'Milestone Created', `Milestone ${data.milestoneName} added for ${data.plannedDate}`);
    api.post('/project-milestones/', newMS).catch((err) => console.warn('Failed to add milestone on backend:', err));
    return newMS;
  };

  const updateProjectMilestone = (id: string, updates: Partial<ProjectMilestone>) => {
    setProjectMilestones((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ...updates } : m))
    );
    api.patch(`/project-milestones/${id}/`, updates).catch((err) => console.warn('Failed to update project milestone on backend:', err));
  };

  const addProjectIssue = (data: Omit<ProjectIssue, 'id' | 'issueNo' | 'reportedDate'>): ProjectIssue => {
    const issNo = `ISS-2026-${String(projectIssues.length + 1).padStart(3, '0')}`;
    const newIssue: ProjectIssue = {
      ...data,
      id: issNo,
      issueNo: issNo,
      reportedDate: new Date().toISOString().split('T')[0],
    };
    setProjectIssues((prev) => {
      const updated = [newIssue, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectIssues', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logProjectActivity(data.projectId, data.jobNumber, 'Issue Reported', `${data.issueType}: ${data.description}`);
    sendNotification({
      title: 'Project Issue Logged',
      message: `${issNo} reported in ${data.department} department for ${data.jobNumber}`,
      type: 'warning',
      department: 'project',
      linkUrl: '/projects/planning',
      priority: 'high',
    });
    api.post('/project-issues/', newIssue).catch((err) => console.warn('Failed to add project issue:', err));
    return newIssue;
  };

  const resolveProjectIssue = (id: string, resolution: string) => {
    setProjectIssues((prev) => {
      const updated = prev.map((i) => (i.id === id ? { ...i, resolution, status: 'resolved' as const } : i));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectIssues', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    api.patch(`/project-issues/${id}/`, { status: 'resolved', resolution }).catch((err) => console.warn('Failed to resolve issue on backend:', err));
  };

  const addProjectDelay = (data: Omit<ProjectDelay, 'id' | 'delayNo'>): ProjectDelay => {
    const delNo = `DEL-2026-${String(projectDelays.length + 1).padStart(3, '0')}`;
    const newDelay: ProjectDelay = {
      ...data,
      id: delNo,
      delayNo: delNo,
    };
    setProjectDelays((prev) => {
      const updated = [newDelay, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectDelays', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    // Also update project expected delivery date
    setProjectJobs((prev) =>
      prev.map((p) => (p.id === data.projectId ? { ...p, expectedDeliveryDate: data.expectedDeliveryDate } : p))
    );

    logProjectActivity(data.projectId, data.jobNumber, 'Project Delay Logged', `${data.delayReason} (+${data.delayDays} days delay)`);
    api.post('/project-delays/', newDelay).catch((err) => console.warn('Failed to add project delay:', err));
    return newDelay;
  };

  const addCustomerChangeRequest = (data: Omit<CustomerChangeRequest, 'id' | 'changeRequestNo' | 'requestDate' | 'approvalStatus'>): CustomerChangeRequest => {
    const crNo = `CR-2026-${String(Date.now()).slice(-4)}`;
    const newCR: CustomerChangeRequest = {
      ...data,
      id: crNo,
      changeRequestNo: crNo,
      requestDate: new Date().toISOString().split('T')[0],
      approvalStatus: 'requested',
    };
    setChangeRequests((prev) => {
      const updated = [newCR, ...prev.filter((c) => c.id !== newCR.id)];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_changeRequests', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logProjectActivity(data.projectId, data.jobNumber, 'Customer Change Requested', `CR ${crNo} submitted by ${data.requestedBy}`);
    sendNotification({
      title: 'Customer Change Request Received',
      message: `${crNo} submitted for ${data.jobNumber} (Cost Impact: ₹${data.costImpact})`,
      type: 'approval_request',
      department: 'project',
      linkUrl: '/projects/planning',
      priority: 'high',
    });
    api.projects.createChangeRequest(newCR).then((res) => {
      if (res && res.id) {
        setChangeRequests((prev) => {
          const updated = prev.map((c) => (c.id === newCR.id ? { ...c, ...res, id: String(res.id) } : c));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_changeRequests', JSON.stringify(updated)); } catch (_) {}
          }
          return updated;
        });
      }
    }).catch((err) => console.warn('Failed to add change request on backend:', err));
    return newCR;
  };

  const approveChangeRequest = (id: string, status: 'approved' | 'rejected') => {
    const approver = `${currentUser.firstName || 'Bhavin'} ${currentUser.lastName || 'Shah'}`.trim() || 'Admin User';
    const appDate = new Date().toISOString().split('T')[0];
    setChangeRequests((prev) => {
      const updated = prev.map((cr) =>
        cr.id === id
          ? {
              ...cr,
              approvalStatus: status === 'approved' ? 'approved' as const : 'rejected' as const,
              approvedBy: approver,
              approvedDate: appDate,
            }
          : cr
      );
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_changeRequests', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    const target = changeRequests.find((cr) => cr.id === id);
    if (target) {
      logProjectActivity(target.projectId, target.jobNumber, `Change Request ${status.toUpperCase()}`, `CR ${target.changeRequestNo} ${status} by ${approver}`);
    }

    api.projects.updateChangeRequest(id, {
      approval_status: status === 'approved' ? 'approved' : 'rejected',
      status: status === 'approved' ? 'approved' : 'rejected',
      approved_by: approver,
      approved_date: appDate,
    }).catch((err) => console.warn('Failed to update change request status on backend:', err));
  };

  const addProjectDocument = (data: Omit<ProjectDocument, 'id' | 'uploadDate'>): ProjectDocument => {
    const newDoc: ProjectDocument = {
      ...data,
      id: `DOC-${Date.now()}`,
      uploadDate: new Date().toISOString().split('T')[0],
    };
    setProjectDocuments((prev) => {
      const updated = [newDoc, ...prev.filter((d) => d.id !== newDoc.id)];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_projectDocuments', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logProjectActivity(data.projectId, data.jobNumber, 'Document Uploaded', `${data.documentName} (${data.version})`);
    api.projects.createDocument(newDoc).then((res) => {
      if (res && res.id) {
        setProjectDocuments((prev) => {
          const updated = prev.map((d) => (d.id === newDoc.id ? { ...d, ...res, id: String(res.id) } : d));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_projectDocuments', JSON.stringify(updated)); } catch (_) {}
          }
          return updated;
        });
      }
    }).catch((err) => console.warn('Failed to upload document on backend:', err));
    return newDoc;
  };

  const updateProjectCost = (id: string, costUpdates: Partial<ProjectCostItem>) => {
    if (!can('projects', 'cost', 'edit') && !currentUser.roleName?.toLowerCase().includes('admin')) {
      throw new Error('Unauthorized: You do not have permission to modify financial project cost data.');
    }
    setProjectCosts((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const est = costUpdates.estimatedCost ?? c.estimatedCost;
        const act = costUpdates.actualCost ?? c.actualCost;
        return {
          ...c,
          ...costUpdates,
          estimatedCost: est,
          actualCost: act,
          difference: est - act,
          updatedBy: `${currentUser.firstName} ${currentUser.lastName}`,
          updatedAt: new Date().toISOString().split('T')[0],
        };
      })
    );
    api.patch(`/project-costs/${id}/`, costUpdates).catch((err) => console.warn('Failed to update project cost on backend:', err));
  };

  const addProjectComment = (data: Omit<ProjectComment, 'id' | 'date' | 'time' | 'resolved'>): ProjectComment => {
    const now = new Date();
    const newCmt: ProjectComment = {
      ...data,
      id: `CMT-${Date.now()}`,
      date: now.toISOString().split('T')[0],
      time: now.toTimeString().split(' ')[0].slice(0, 5),
      resolved: false,
    };
    setProjectComments((prev) => [newCmt, ...prev]);
    const commentText = (data as any).text || (data as any).comment || '';
    api.post('/project-documents/', {
      projectId: data.projectId,
      jobNumber: data.jobNumber,
      documentName: `Comment: ${commentText.slice(0, 30)}`,
      documentType: 'Project Note',
      description: commentText,
    }).catch(() => {});
    return newCmt;
  };

  const approveProjectAction = (id: string, status: 'approved' | 'rejected', comments?: string) => {
    setProjectApprovals((prev) =>
      prev.map((a) =>
        a.id === id
          ? {
              ...a,
              status: status === 'approved' ? 'approved' : 'rejected',
              approvedBy: `${currentUser.firstName} ${currentUser.lastName}`,
              approvalDate: new Date().toISOString().split('T')[0],
              comments,
            }
          : a
      )
    );
    api.patch(`/change-requests/${id}/`, { status, comments }).catch(() => {
      api.post(`/approvals/${id}/${status === 'approved' ? 'approve' : 'reject'}/`).catch((err) =>
        console.warn('Failed to sync project approval:', err)
      );
    });
  };

  // Module 3: Designer Management Handlers
  const addDesignJob = (data: Omit<DesignJob, 'id' | 'createdDate'>) => {
    // Check if design job already exists for this job number or project
    const existing = designJobs.find(
      (j) =>
        (data.jobNumber && j.jobNumber === data.jobNumber) ||
        (data.projectId && j.projectId === data.projectId && data.projectId !== 'PRJ-2026-0001') ||
        (data.designJobNumber && (j.id === data.designJobNumber || j.designJobNumber === data.designJobNumber))
    );
    if (existing) {
      updateDesignJob(existing.id, data);
      return;
    }

    let maxNum = 0;
    designJobs.forEach((j) => {
      const match = (j.id || '').match(/(\d+)$/) || (j.designJobNumber || '').match(/(\d+)$/);
      if (match) maxNum = Math.max(maxNum, parseInt(match[1], 10));
    });
    const id = `DES-${new Date().getFullYear()}-${String(maxNum + 1).padStart(4, '0')}`;
    const newJob: DesignJob = {
      ...data,
      id,
      designJobNumber: data.designJobNumber || id,
      createdDate: new Date().toISOString().split('T')[0],
    };
    setDesignJobs((prev) => {
      const updated = deduplicateDesignJobs([newJob, ...prev]);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_designJobs', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'Designer', 'Design Jobs', id, `Created design job ${newJob.designJobNumber} for project ${data.projectId}`);
    const jobPayload = {
      ...newJob,
      designJobNumber: newJob.designJobNumber || id,
      targetCompletionDate: (newJob as any).targetCompletionDate || (newJob as any).deliveryDate || '2026-12-31',
    };
    api.designer.jobs.create(jobPayload).then((res) => {
      if (res && res.id) {
        setDesignJobs((prev) => {
          const synced = deduplicateDesignJobs(prev.map((j) => (j.id === id ? { ...j, ...res } : j)));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_designJobs', JSON.stringify(synced)); } catch (_) {}
          }
          return synced;
        });
      }
    }).catch((err) => console.warn('Failed to sync design job to backend:', err));
  };

  const updateDesignJob = (id: string, updates: Partial<DesignJob>) => {
    setDesignJobs((prev) => {
      const updated = prev.map((j) => (j.id === id ? { ...j, ...updates } : j));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_designJobs', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'Designer', 'Design Jobs', id, `Updated design job ${id}`);
    api.designer.jobs.update(id, updates).catch((err) => saveFailed(`Design job ${id}`, err));
  };

  /** Save a design job that so far existed only as a task of a project plan. Throws when the server refuses it. */
  const createDesignJobFromPlan = async (job: DesignJob) => {
    // The server gives a different number when this one is already taken, so everything after this uses its answer
    const res: any = await api.designer.jobs.create(job);
    const saved: DesignJob = { ...job, id: res?.id || job.id, designJobNumber: res?.designJobNumber || res?.id || job.designJobNumber };
    setDesignJobs((prev) => {
      const updated = [saved, ...prev.filter((j) => j.id !== job.id && j.id !== saved.id)];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_designJobs', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'Designer', 'Design Jobs', saved.id, `Saved design job ${saved.id} from project planning`);
    return saved;
  };

  const completeDesignJob = (id: string, completedBy?: string, completionNotes?: string, knownJob?: DesignJob) => {
    const today = new Date().toISOString().split('T')[0];
    const isTarget = (j: DesignJob) => j.id === id || j.designJobNumber === id;
    const complete = (j: DesignJob): DesignJob => ({
      ...j,
      status: 'approved' as const,
      completedDate: today,
      completedBy: completedBy || j.assignedDesigner || 'Designer',
      remarks: completionNotes ? `${j.remarks ? j.remarks + ' | ' : ''}${completionNotes}` : j.remarks,
    });
    // Looked up here, not inside the state updater: React may run that later, and Project Planning would be skipped
    const current = knownJob || designJobs.find(isTarget);
    const matchedJob = current ? complete(current) : undefined;

    setDesignJobs((prev) => {
      const updated = prev.map((j) => (isTarget(j) ? complete(j) : j));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_designJobs', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    if (matchedJob) {
      const job: DesignJob = matchedJob;
      // Sync back to projectPlanningRecords
      setProjectPlanningRecords((prev) => {
        const updated = prev.map((plan) => {
          if (
            (job.planningId && plan.id === job.planningId) ||
            plan.projectId === job.projectId ||
            plan.projectNumber === job.projectNumber
          ) {
            const updatedTasks = plan.tasks.map((t) => {
              if (
                (job.planningTaskId && t.id === job.planningTaskId) ||
                t.taskName.toLowerCase() === (job.drawingTitle || '').toLowerCase() ||
                (t.taskName.toLowerCase().includes('design') && plan.tasks.filter((x) => x.taskName.toLowerCase().includes('design')).length === 1)
              ) {
                return {
                  ...t,
                  status: 'completed' as const,
                  progressPercent: 100,
                  remarks: completionNotes || 'Design completed by engineering team',
                };
              }
              return t;
            });
            const planMeta = evaluatePlanCompletion(updatedTasks);
            const completedTasks = planMeta.completed;
            const overallProgress = planMeta.rawProgress;
            return {
              ...plan,
              tasks: updatedTasks,
              completedTasks,
              overallProgress,
              status: planMeta.planStatus,
              updatedAt: new Date().toISOString(),
            };
          }
          return plan;
        });
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_projectPlanningRecords', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });

      // Update projectPlanningStages
      setProjectPlanningStages((prev) => {
        const updated = prev.map((stg) => {
          if (
            stg.projectId === job.projectId &&
            (stg.stageName.toLowerCase() === (job.drawingTitle || '').toLowerCase() ||
              stg.stageName.toLowerCase().includes('design'))
          ) {
            return {
              ...stg,
              status: 'completed' as const,
              progressPercent: 100,
              responsibleEmployee: completedBy || stg.responsibleEmployee,
            };
          }
          return stg;
        });
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_projectPlanningStages', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });

      logAction('UPDATE', 'Designer', 'Design Jobs', id, `Marked design job ${job.designJobNumber} as completed`);
      api.designer.jobs.update(id, { status: 'approved', completedDate: today, completedBy }).catch(() => {});
    }
  };

  const addCustomerRequirement = (data: Omit<CustomerRequirement, 'id'>) => {
    const id = `REQ-${new Date().getFullYear()}-${String(customerRequirements.length + 1).padStart(3, '0')}`;
    const newReq: CustomerRequirement = { ...data, id };
    setCustomerRequirements((prev) => {
      const updated = [newReq, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_customerRequirements', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'Designer', 'Customer Requirements', id, `Added technical requirement sheet for ${data.jobNumber}`);
    api.designer.requirements.create(newReq).then((res: any) => {
      if (res && res.id) {
        setCustomerRequirements((prev) => {
          const synced = prev.map((r) => (r.id === id ? { ...r, ...res } : r));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_customerRequirements', JSON.stringify(synced)); } catch (_) {}
          }
          return synced;
        });
      }
    }).catch((err) => console.warn('Failed to add customer requirement:', err));
  };

  const approveCustomerRequirement = (id: string, approvedBy: string) => {
    setCustomerRequirements((prev) => {
      const updated = prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status: 'approved' as CustomerRequirement['status'],
              approvedBy,
              approvalDate: new Date().toISOString().split('T')[0],
            }
          : r
      );
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_customerRequirements', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('APPROVE', 'Designer', 'Customer Requirements', id, `Approved technical requirement sheet by ${approvedBy}`);
    api.designer.requirements.update(id, { status: 'approved', approvedBy }).catch((err) => console.warn('Failed to approve requirement:', err));
  };

  const addDesignTask = (data: Omit<DesignTask, 'id'>) => {
    const id = `DTASK-${Date.now().toString().slice(-5)}`;
    const newTask: DesignTask = { ...data, id };
    setDesignTasks((prev) => {
      const updated = [newTask, ...prev];
      try { localStorage.setItem('UMA_ERP_designTasks', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('CREATE', 'Designer', 'Design Tasks', id, `Created design task ${data.taskName}`);
    api.designer.tasks.create(newTask)
      .then((res: any) => {
        if (res && res.id) {
          setDesignTasks((prev) => {
            const synced = prev.map((t) => (t.id === id ? { ...t, ...res } : t));
            try { localStorage.setItem('UMA_ERP_designTasks', JSON.stringify(synced)); } catch (_) {}
            return synced;
          });
        }
      })
      .catch((err) => console.warn('Failed to add design task to backend:', err));
  };

  const updateDesignTask = (id: string, updates: Partial<DesignTask>) => {
    setDesignTasks((prev) => {
      const updated = prev.map((t) => (t.id === id ? { ...t, ...updates } : t));
      try { localStorage.setItem('UMA_ERP_designTasks', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    api.designer.tasks.update(id, updates).catch((err) => console.warn('Failed to update design task:', err));
  };

  const addDrawing2D = (data: Omit<Drawing2D, 'id' | 'createdDate'>) => {
    const id = `DRW2D-${Date.now().toString().slice(-5)}`;
    const newDrw: Drawing2D = { ...data, id, createdDate: new Date().toISOString().split('T')[0] };
    setDrawings2D((prev) => {
      const updated = [newDrw, ...prev];
      try { localStorage.setItem('UMA_ERP_drawings2D', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('CREATE', 'Designer', '2D Drawings', id, `Uploaded 2D Drawing ${data.drawingNumber}`);
    const payload = {
      ...newDrw,
      design_job_id: newDrw.designJobId || newDrw.jobNumber || newDrw.projectId || 'DJ-001',
      drawing_number: newDrw.drawingNumber || newDrw.id,
      title: newDrw.drawingTitle || newDrw.partOrAssembly || '2D CAD Drawing',
      revision: newDrw.revision || newDrw.revisionNumber || 'REV-00',
      prepared_by: newDrw.designer || newDrw.drawnBy || 'Super Admin',
      sheet_size: newDrw.sheetSize || 'A1',
      file_url: newDrw.fileUrl || '',
    };
    api.post('/drawings-2d/', payload)
      .then((res) => {
        const resData = (res as any)?.data || res;
        if (resData?.id) {
          setDrawings2D((prev) => {
            const synced = prev.map((d) => (d.id === id ? { ...d, ...resData } : d));
            try { localStorage.setItem('UMA_ERP_drawings2D', JSON.stringify(synced)); } catch (_) {}
            return synced;
          });
        }
      })
      .catch((err) => console.warn('Failed to add 2D drawing to backend:', err));
  };

  const addDesign3D = (data: Omit<Design3DModel, 'id' | 'uploadedDate'>) => {
    const id = `MOD3D-${Date.now().toString().slice(-5)}`;
    const newMod: Design3DModel = { ...data, id, uploadedDate: new Date().toISOString().split('T')[0] };
    setDesigns3D((prev) => {
      const updated = [newMod, ...prev];
      try { localStorage.setItem('UMA_ERP_designs3D', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('CREATE', 'Designer', '3D Models', id, `Uploaded 3D Model ${data.modelName}`);
    const payload = {
      ...newMod,
      design_job_id: newMod.designJobId || newMod.jobNumber || newMod.projectId || 'DJ-001',
      model_number: newMod.modelNumber || newMod.designNumber || newMod.id,
      model_name: newMod.modelName || newMod.modelTitle || '3D CAD Model',
      modeled_by: newMod.modeledBy || newMod.designer || 'Super Admin',
      file_url: newMod.fileUrl || '',
    };
    api.post('/models-3d/', payload)
      .then((res) => {
        const resData = (res as any)?.data || res;
        if (resData?.id) {
          setDesigns3D((prev) => {
            const synced = prev.map((m) => (m.id === id ? { ...m, ...resData } : m));
            try { localStorage.setItem('UMA_ERP_designs3D', JSON.stringify(synced)); } catch (_) {}
            return synced;
          });
        }
      })
      .catch((err) => console.warn('Failed to add 3D model to backend:', err));
  };

  const addAssemblyDrawing = (data: Omit<AssemblyDrawing, 'id'>) => {
    const id = `ASM-${Date.now().toString().slice(-5)}`;
    const newAsm: AssemblyDrawing = { ...data, id };
    setAssemblyDrawings((prev) => {
      const updated = [newAsm, ...prev];
      try { localStorage.setItem('UMA_ERP_assemblyDrawings', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('CREATE', 'Designer', 'Assembly Drawings', id, `Uploaded Assembly Drawing ${data.assemblyNumber}`);
    api.post('/assembly-drawings/', newAsm)
      .then((res) => {
        const resData = (res as any)?.data || res;
        if (resData?.id) {
          setAssemblyDrawings((prev) => {
            const synced = prev.map((a) => (a.id === id ? { ...a, ...resData } : a));
            try { localStorage.setItem('UMA_ERP_assemblyDrawings', JSON.stringify(synced)); } catch (_) {}
            return synced;
          });
        }
      })
      .catch((err) => console.warn('Failed to add assembly drawing to backend:', err));
  };

  const addPartDrawing = (data: Omit<PartDrawing, 'id'>) => {
    const id = `PRT-${Date.now().toString().slice(-5)}`;
    const newPrt: PartDrawing = { ...data, id };
    setPartDrawings((prev) => [newPrt, ...prev]);
    logAction('CREATE', 'Designer', 'Part Drawings', id, `Uploaded Part Drawing ${data.partNumber}`);
    api.post('/drawings-2d/', newPrt).catch((err) => console.warn('Failed to add part drawing on backend:', err));
  };

  const addBOM = (data: Omit<BOMHeader, 'id'>) => {
    const id = `BOM-${data.jobNumber}`;
    const rawItems = data.items || [];
    let calcTotal = 0;
    const normalizedItems = rawItems.map((itm: any, idx: number) => {
      const rate = Number(itm.estimatedRate ?? itm.estimated_rate ?? itm.rate ?? itm.estRate ?? itm.unitPrice ?? itm.costPerUnit ?? 0);
      const qty = Number(itm.quantity ?? itm.qty ?? 1);
      const amt = Number(itm.totalEstimatedAmount ?? itm.total_estimated_amount ?? itm.total_amount ?? itm.totalAmount ?? (qty * rate));
      calcTotal += amt;
      return {
        ...itm,
        itemNo: itm.itemNo || idx + 1,
        quantity: qty,
        estimatedRate: rate,
        estimated_rate: rate,
        rate: rate,
        totalEstimatedAmount: amt,
        total_amount: amt,
        total_estimated_amount: amt,
      };
    });

    const finalTotalCost = Number(data.totalEstimatedCost || (data as any).estimatedTotalCost || (data as any).total_estimated_cost || calcTotal);
    const newBom: BOMHeader = {
      ...data,
      id,
      bomNumber: data.bomNumber || id,
      projectId: data.projectId || '',
      jobNumber: data.jobNumber || '',
      status: (data.status as any) || 'draft',
      totalItemCount: normalizedItems.length,
      totalItemsCount: normalizedItems.length,
      items: normalizedItems,
      totalEstimatedCost: finalTotalCost,
      estimatedTotalCost: finalTotalCost,
    };

    setBoms((prev) => {
      const updated = [newBom, ...prev.filter((b) => b.id !== id && b.jobNumber !== data.jobNumber)];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_boms', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    logAction('CREATE', 'Designer', 'BOM Management', id, `Created Master BOM for ${data.jobNumber}`);
    const bomPayload = {
      ...newBom,
      bomNumber: (newBom as any).bomNumber || id,
      jobNumber: newBom.jobNumber || 'JOB-2026-0042',
      designJobId: (newBom as any).designJobId || newBom.jobNumber || 'DJOB-DEFAULT',
      preparedBy: (newBom as any).preparedBy || `${currentUser.firstName} ${currentUser.lastName}`.trim() || 'Design Engineer',
      items: normalizedItems,
      total_estimated_cost: finalTotalCost,
      status: newBom.status || 'draft',
    };
    api.designer.boms.create(bomPayload).then((res) => {
      if (res && res.id) {
        setBoms((prev) => {
          const synced = prev.map((b) => (b.id === id ? { ...b, ...res, items: normalizedItems, totalEstimatedCost: finalTotalCost } : b));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_boms', JSON.stringify(synced)); } catch (_) {}
          }
          return synced;
        });
      }
    }).catch((err) => console.warn('Failed to sync BOM to backend:', err));
  };

  const updateBOM = (id: string, updates: Partial<BOMHeader>) => {
    let normalizedUpdates = { ...updates };
    if (updates.items && Array.isArray(updates.items)) {
      let calcTotal = 0;
      const normalizedItems = updates.items.map((itm: any, idx: number) => {
        const rate = Number(itm.estimatedRate ?? itm.estimated_rate ?? itm.rate ?? itm.estRate ?? itm.unitPrice ?? itm.costPerUnit ?? 0);
        const qty = Number(itm.quantity ?? itm.qty ?? 1);
        const amt = Number(itm.totalEstimatedAmount ?? itm.total_estimated_amount ?? itm.total_amount ?? itm.totalAmount ?? (qty * rate));
        calcTotal += amt;
        return {
          ...itm,
          itemNo: itm.itemNo || idx + 1,
          quantity: qty,
          estimatedRate: rate,
          estimated_rate: rate,
          rate: rate,
          totalEstimatedAmount: amt,
          total_amount: amt,
          total_estimated_amount: amt,
        };
      });
      const finalCost = Number(updates.totalEstimatedCost || (updates as any).estimatedTotalCost || (updates as any).total_estimated_cost || calcTotal);
      normalizedUpdates = {
        ...normalizedUpdates,
        items: normalizedItems,
        totalItemsCount: normalizedItems.length,
        totalItemCount: normalizedItems.length,
        totalEstimatedCost: finalCost,
        estimatedTotalCost: finalCost,
        total_estimated_cost: finalCost,
      };
    }

    setBoms((prev) => {
      const updated = prev.map((b) =>
        b.id === id || b.bomNumber === id || b.jobNumber === id
          ? { ...b, ...normalizedUpdates }
          : b
      );
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_boms', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    const backendPayload: any = {
      ...normalizedUpdates,
      ...(normalizedUpdates.items ? {
        items: normalizedUpdates.items,
        total_items: normalizedUpdates.items.length,
        total_estimated_cost: (normalizedUpdates as any).total_estimated_cost || (normalizedUpdates as any).totalEstimatedCost,
      } : {}),
      ...(normalizedUpdates.revisionNumber ? { active_revision: normalizedUpdates.revisionNumber } : {}),
    };
    api.designer.boms.update(encodeURIComponent(id), backendPayload).catch((err) => console.warn('Failed to update BOM on backend:', err));
  };

  const addBOMRevision = (data: Omit<BOMRevision, 'id' | 'changedDate'>) => {
    const id = `BREV-${Date.now().toString().slice(-5)}`;
    const newRev: BOMRevision = { ...data, id, changedDate: new Date().toISOString().split('T')[0] };
    setBomRevisions((prev) => [newRev, ...prev]);
    logAction('CREATE', 'Designer', 'BOM Revisions', id, `Created BOM Revision ${data.revisionNumber} for ${data.jobNumber}`);
    api.post('/design-revisions/', newRev).catch((err) => console.warn('Failed to add BOM revision:', err));
  };

  const addDesignRevision = (data: Omit<DesignRevisionLog, 'id' | 'createdDate'>) => {
    const id = `DREV-${Date.now().toString().slice(-5)}`;
    const newRev: DesignRevisionLog = { ...data, id, createdDate: new Date().toISOString().split('T')[0] };
    setDesignRevisions((prev) => [newRev, ...prev]);
    logAction('CREATE', 'Designer', 'Design Revisions', id, `Recorded Design Revision ${data.revisionNumber} for ${data.jobNumber}`);
    api.post('/design-revisions/', newRev).catch((err) => console.warn('Failed to add design revision:', err));
  };

  const addDesignReview = (data: Omit<DesignReviewChecklist, 'id' | 'reviewDate'>) => {
    const id = `DRV-${Date.now().toString().slice(-5)}`;
    const newRev: DesignReviewChecklist = { ...data, id, reviewDate: new Date().toISOString().split('T')[0] };
    setDesignReviews((prev) => [newRev, ...prev]);
    logAction('CREATE', 'Designer', 'Design Reviews', id, `Submitted Design Review for ${data.jobNumber}`);
    api.post('/technical-documents/', { ...newRev, documentType: 'Design Review Checklist' }).catch((err) => console.warn('Failed to add design review:', err));
  };

  const addTechnicalDocument = (data: Omit<TechnicalDocumentItem, 'id' | 'uploadDate'>) => {
    const id = `TDOC-${Date.now().toString().slice(-5)}`;
    const newDoc: TechnicalDocumentItem = { ...data, id, uploadDate: new Date().toISOString().split('T')[0] };
    setTechnicalDocuments((prev) => {
      const updated = [newDoc, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_technicalDocuments', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'Designer', 'Technical Documents', id, `Uploaded Technical Document ${data.documentName}`);
    api.designer.technicalDocuments.create(newDoc)
      .then((res: any) => {
        if (res && res.id) {
          setTechnicalDocuments((prev) => {
            const synced = prev.map((d) => (d.id === id ? { ...d, ...res } : d));
            if (typeof window !== 'undefined') {
              try { localStorage.setItem('UMA_ERP_technicalDocuments', JSON.stringify(synced)); } catch (_) {}
            }
            return synced;
          });
        }
      })
      .catch((err) => console.warn('Failed to sync technical document to backend:', err));
  };

  const releaseDesignToManufacturing = (designJobId: string, releasedBy: string) => {
    const desJob = designJobs.find((j) => j.id === designJobId || j.designJobNumber === designJobId || j.jobNumber === designJobId);
    if (!desJob) return;

    const remarks = `Released to shop floor by ${releasedBy} on ${new Date().toLocaleDateString()}`;

    setDesignJobs((prev) => {
      const updated = prev.map((j) =>
        j.id === desJob.id || j.designJobNumber === desJob.designJobNumber || j.jobNumber === desJob.jobNumber
          ? { ...j, status: 'released_to_production' as const, remarks, approvedBy: releasedBy, approvedDate: new Date().toLocaleDateString() }
          : j
      );
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_designJobs', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    setBoms((prev) => {
      const updated = prev.map((b) => (b.projectId === desJob.projectId || b.jobNumber === desJob.jobNumber ? { ...b, status: 'released_to_production' as any } : b));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_boms', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    updateJobStatus(desJob.jobNumber, 'step-3', 'completed');
    updateJobStatus(desJob.jobNumber, 'step-4', 'in_progress');

    logAction('APPROVE', 'Designer', 'Design Release', desJob.id, `Design Job ${desJob.designJobNumber} (${desJob.jobNumber}) released to Purchase, Store & Production departments by ${releasedBy}`);

    sendNotification({
      title: `Design Released for Manufacturing: ${desJob.jobNumber}`,
      message: `Design Job ${desJob.designJobNumber} (${desJob.productName}) approved and released to production by ${releasedBy}. Material planning can now begin.`,
      type: 'success',
      department: 'project',
      priority: 'high',
      linkUrl: `/designer/jobs`,
    });

    api.designer.jobs.releaseToProduction(desJob.id, {
      ...desJob,
      status: 'released_to_production',
      releasedBy,
      remarks,
      customerName: desJob.customerName,
      productName: desJob.productName,
      jobNumber: desJob.jobNumber,
      projectId: desJob.projectId,
      machineType: desJob.machineType,
      assignedDesigner: desJob.assignedDesigner,
      designManager: desJob.designManager,
      activeRevision: desJob.activeRevision,
      deliveryDate: desJob.deliveryDate,
    }).catch((err) =>
      console.warn('Failed to sync release to backend:', err)
    );
  };

  const revokeDesignRelease = (designJobId: string, revokedBy: string) => {
    const desJob = designJobs.find((j) => j.id === designJobId || j.designJobNumber === designJobId || j.jobNumber === designJobId);
    if (!desJob) return;

    setDesignJobs((prev) => {
      const updated = prev.map((j) =>
        j.id === desJob.id || j.designJobNumber === desJob.designJobNumber || j.jobNumber === desJob.jobNumber
          ? { ...j, status: 'in_progress' as const, remarks: `Release disapproved/revoked by ${revokedBy} on ${new Date().toLocaleDateString()}` }
          : j
      );
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_designJobs', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    setBoms((prev) => {
      const updated = prev.map((b) => (b.projectId === desJob.projectId || b.jobNumber === desJob.jobNumber ? { ...b, status: 'draft' as any } : b));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_boms', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    updateJobStatus(desJob.jobNumber, 'step-3', 'in_progress');

    logAction('REJECT', 'Designer', 'Design Release', desJob.id, `Design Job ${desJob.designJobNumber} (${desJob.jobNumber}) release disapproved/revoked by ${revokedBy}`);

    sendNotification({
      title: `Design Release Revoked: ${desJob.jobNumber}`,
      message: `Design Job ${desJob.designJobNumber} (${desJob.productName}) release was disapproved/revoked by ${revokedBy}. Status reset to In Progress.`,
      type: 'warning',
      department: 'project',
      priority: 'high',
      linkUrl: `/designer/approval?job=${desJob.jobNumber}`,
    });

    api.designer.jobs.revokeRelease(desJob.id, { revokedBy, remarks: `Release revoked by ${revokedBy}` }).catch((err) =>
      console.warn('Failed to sync revoke to backend:', err)
    );
  };

  const approveDesignJob = (designJobId: string, approvedBy: string, approvalNotes?: string) => {
    const desJob = designJobs.find((j) => j.id === designJobId || j.designJobNumber === designJobId || j.jobNumber === designJobId);
    if (!desJob) return;

    setDesignJobs((prev) => {
      const updated = prev.map((j) =>
        j.id === desJob.id || j.designJobNumber === desJob.designJobNumber || j.jobNumber === desJob.jobNumber
          ? { ...j, status: 'approved' as const, approvedBy, approvalNotes: approvalNotes || 'Approved by Lead/Manager' }
          : j
      );
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_designJobs', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    logAction('APPROVE', 'Designer', 'Design Job', desJob.id, `Design Job ${desJob.designJobNumber} (${desJob.jobNumber}) approved by ${approvedBy}`);

    sendNotification({
      title: `Design Approved: ${desJob.jobNumber}`,
      message: `Design Job ${desJob.designJobNumber} (${desJob.productName}) was approved by ${approvedBy}. Ready for release to production.`,
      type: 'success',
      department: 'project',
      priority: 'high',
      linkUrl: `/designer/jobs`,
    });

    api.designer.jobs.approve(desJob.id, { approvedBy, approvalNotes }).catch((err) =>
      console.warn('Failed to sync design job approval to backend:', err)
    );
  };

  const disapproveDesignJob = (designJobId: string, disapprovedBy: string, rejectionReason: string) => {
    const desJob = designJobs.find((j) => j.id === designJobId || j.designJobNumber === designJobId || j.jobNumber === designJobId);
    if (!desJob) return;

    setDesignJobs((prev) => {
      const updated = prev.map((j) =>
        j.id === desJob.id || j.designJobNumber === desJob.designJobNumber || j.jobNumber === desJob.jobNumber
          ? { ...j, status: 'rejected' as const, disapprovalReason: rejectionReason, remarks: `Disapproved by ${disapprovedBy}: ${rejectionReason}` }
          : j
      );
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_designJobs', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    logAction('REJECT', 'Designer', 'Design Job', desJob.id, `Design Job ${desJob.designJobNumber} (${desJob.jobNumber}) rejected by ${disapprovedBy}: ${rejectionReason}`);

    sendNotification({
      title: `Design Job Disapproved: ${desJob.jobNumber}`,
      message: `Design Job ${desJob.designJobNumber} (${desJob.productName}) was disapproved by ${disapprovedBy}. Reason: ${rejectionReason}`,
      type: 'alert',
      department: 'project',
      priority: 'high',
      linkUrl: `/designer/jobs`,
    });

    api.designer.jobs.disapprove(desJob.id, { disapprovedBy, rejectionReason }).catch((err) =>
      console.warn('Failed to sync design job rejection to backend:', err)
    );
  };

  // Module 4: Purchase Management Handlers
  const addSupplier = async (data: Omit<Supplier, 'id'>): Promise<Supplier> => {
    const id = `SUP-${new Date().getFullYear()}-${String(suppliers.length + 1).padStart(3, '0')}`;
    const newSup: Supplier = { ...data, id };
    const before = suppliers;
    setSuppliers((prev) => {
      const next = [newSup, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_suppliers', JSON.stringify(next)); } catch (_) {}
      }
      return next;
    });
    try {
      const res = await api.purchase.suppliers.create(newSup);
      const saved: Supplier = res && res.id ? { ...newSup, ...res } : newSup;
      if (res && res.id) {
        setSuppliers((prev) => {
          const next = prev.map((s) => (s.id === id ? saved : s));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_suppliers', JSON.stringify(next)); } catch (_) {}
          }
          return next;
        });
      }
      logAction('CREATE', 'Purchase', 'Supplier Master', saved.id, `Added supplier ${data.supplierName}`);
      return saved;
    } catch (err) {
      // Roll back optimistic insert so unsaved vendor never lingers in UI
      setSuppliers(before);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_suppliers', JSON.stringify(before)); } catch (_) {}
      }
      saveFailed('Supplier', err);
      throw err;
    }
  };

  const updateSupplier = (id: string, updates: Partial<Supplier>) => {
    setSuppliers((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, ...updates } : s));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_suppliers', JSON.stringify(next)); } catch (_) {}
      }
      return next;
    });
    // Sync to PythonAnywhere backend
    api.purchase.suppliers.update(id, updates).catch((err) => console.warn('Failed to update supplier on backend:', err));
  };

  const deleteSupplier = (id: string) => {
    setSuppliers((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_suppliers', JSON.stringify(next)); } catch (_) {}
      }
      return next;
    });
    logAction('DELETE', 'Purchase', 'Supplier Master', id, `Deleted supplier ${id}`);
    api.purchase.suppliers.delete(id).catch((err) => console.warn('Failed to delete supplier on backend:', err));
  };

  const addSupplierContact = (data: Omit<SupplierContact, 'id'>) => {
    const id = `SCON-${Date.now().toString().slice(-5)}`;
    const newCon: SupplierContact = { ...data, id };
    setSupplierContacts((prev) => [newCon, ...prev]);
    api.post('/supplier-contacts/', newCon).catch((err) => console.warn('Failed to add supplier contact:', err));
  };

  const addMaterialRequirement = (data: Omit<MaterialRequirement, 'id'>) => {
    const id = `MRP-${Date.now().toString().slice(-5)}`;
    const newMrp: MaterialRequirement = { ...data, id };
    setMaterialRequirements((prev) => {
      const updated = [newMrp, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_materialRequirements', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    api.purchase.mrp.create(newMrp).then((res) => {
      if (res && res.id) {
        setMaterialRequirements((prev) => {
          const synced = prev.map((m) => (m.id === newMrp.id ? { ...m, ...res } : m));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_materialRequirements', JSON.stringify(synced)); } catch (_) {}
          }
          return synced;
        });
      }
    }).catch((err) => console.warn('Failed to sync MRP to backend:', err));
  };

  const addPurchaseRequisition = (data: Omit<PurchaseRequisition, 'id' | 'prDate'>) => {
    const prNumber = data.prNumber || `PR-${new Date().getFullYear()}-${String(purchaseRequisitions.length + 1).padStart(3, '0')}`;
    const newPr: PurchaseRequisition = {
      ...data,
      id: (data as any).id || prNumber,
      prNumber,
      prDate: (data as any).prDate || data.requisitionDate || new Date().toISOString().split('T')[0],
      requisitionDate: data.requisitionDate || (data as any).prDate || new Date().toISOString().split('T')[0],
    };
    setPurchaseRequisitions((prev) => {
      const updated = [newPr, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_purchaseRequisitions', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'Purchase', 'Purchase Requisition', newPr.id, `Created PR ${newPr.prNumber} for job ${data.jobNumber || (data as any).jobId}`);
    sendNotification({
      title: `Material Requisition Created: ${newPr.prNumber}`,
      message: `Purchase Requisition created for ${data.jobNumber || (data as any).jobId || 'Production'}. Priority: ${newPr.priority || 'High'}`,
      type: 'info',
      department: 'purchase',
      priority: (newPr.priority?.toLowerCase() === 'high' ? 'high' : 'normal') as any,
      linkUrl: '/purchase/requisition',
    });
    const prPayload = {
      id: newPr.id,
      prNumber: newPr.prNumber,
      pr_number: newPr.prNumber,
      projectId: newPr.projectId,
      project_id: newPr.projectId,
      jobId: newPr.jobId,
      jobNumber: (newPr as any).jobNumber,
      job_code: newPr.jobId || (newPr as any).jobNumber,
      requisitionDate: newPr.requisitionDate,
      request_date: newPr.requisitionDate,
      requiredByDate: (newPr as any).requiredByDate || (newPr as any).requiredDate || '2026-12-31',
      required_by_date: (newPr as any).requiredByDate || (newPr as any).requiredDate || '2026-12-31',
      priority: newPr.priority || 'High',
      status: newPr.status || 'Submitted',
      items: newPr.items || [],
      estimatedCost: Number(newPr.estimatedCost || 0),
      total_estimated_cost: Number(newPr.estimatedCost || 0),
      requestedBy: newPr.requestedBy,
      requested_by: newPr.requestedBy,
      department: newPr.department || 'Purchase / Planning',
      remarks: newPr.remarks,
    };
    api.purchase.requisitions.create(prPayload).then((res) => {
      if (res && (res.id || res.pr_number || res.prNumber)) {
        setPurchaseRequisitions((prev) => {
          const synced = prev.map((p) => (p.id === newPr.id || p.prNumber === newPr.prNumber ? { ...p, ...res } : p));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_purchaseRequisitions', JSON.stringify(synced)); } catch (_) {}
          }
          return synced;
        });
      }
    }).catch((err) => console.warn('Failed to sync PR to backend:', err));
  };

  const approvePurchaseRequisition = (id: string, approvedBy: string) => {
    const today = new Date().toISOString().split('T')[0];
    setPurchaseRequisitions((prev) => {
      const updated = prev.map((pr) =>
        pr.id === id || pr.prNumber === id || (pr as any).pr_number === id
          ? {
              ...pr,
              status: 'Approved' as PurchaseRequisition['status'],
              approvedBy,
              approvedDate: today,
            }
          : pr
      );
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_purchaseRequisitions', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('APPROVE', 'Purchase', 'Purchase Requisition', id, `Approved PR by ${approvedBy}`);
    api.purchase.requisitions.update(id, { status: 'Approved', approvedBy, approvedDate: today })
      .catch(() => {
        api.patch(`/purchase-requisitions/${id}/`, { status: 'Approved', approvedBy })
          .catch(() => {
            api.post(`/purchase-requisitions/${id}/approve/`, { approvedBy })
              .catch((err) => console.warn('Failed to sync PR approval to backend:', err));
          });
      });
  };

  const rejectPurchaseRequisition = (id: string, remarks?: string) => {
    setPurchaseRequisitions((prev) => {
      const updated = prev.map((pr) =>
        pr.id === id || pr.prNumber === id || (pr as any).pr_number === id
          ? {
              ...pr,
              status: 'Rejected' as PurchaseRequisition['status'],
              remarks: remarks || pr.remarks || 'Rejected/Disapproved',
            }
          : pr
      );
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_purchaseRequisitions', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('REJECT', 'Purchase', 'Purchase Requisition', id, `Rejected PR ${id}. Remarks: ${remarks || ''}`);
    api.purchase.requisitions.update(id, { status: 'Rejected', remarks: remarks || 'Rejected' })
      .catch(() => {
        api.patch(`/purchase-requisitions/${id}/`, { status: 'Rejected', remarks: remarks || 'Rejected' })
          .catch(() => {
            api.post(`/purchase-requisitions/${id}/reject/`, { remarks: remarks || 'Rejected' })
              .catch((err) => console.warn('Failed to sync PR rejection to backend:', err));
          });
      });
  };

  const updatePurchaseRequisitionStatus = (id: string, status: PurchaseRequisition['status'], remarks?: string, approvedBy?: string) => {
    const today = new Date().toISOString().split('T')[0];
    setPurchaseRequisitions((prev) => {
      const updated = prev.map((pr) =>
        pr.id === id || pr.prNumber === id || (pr as any).pr_number === id
          ? {
              ...pr,
              status,
              ...(remarks ? { remarks } : {}),
              ...(approvedBy ? { approvedBy } : {}),
              ...(status === 'Approved' ? { approvedDate: today } : {}),
            }
          : pr
      );
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_purchaseRequisitions', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'Purchase', 'Purchase Requisition', id, `Updated PR status to ${status}`);
    api.purchase.requisitions.update(id, { status, remarks, approvedBy })
      .catch(() => {
        api.patch(`/purchase-requisitions/${id}/`, { status, remarks, approvedBy })
          .catch((err) => console.warn('Failed to sync PR status to backend:', err));
      });
  };

  const addRFQ = (data: Omit<RequestForQuotation, 'id' | 'rfqDate'>) => {
    const rfqNumber = data.rfqNumber || `RFQ-${new Date().getFullYear()}-${String(rfqs.length + 1).padStart(3, '0')}`;
    const newRfq: RequestForQuotation = {
      ...data,
      id: (data as any).id || rfqNumber,
      rfqNumber,
      rfqDate: data.dueDate || new Date().toISOString().split('T')[0],
    };
    setRfqs((prev) => {
      const updated = [newRfq, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_rfqs', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'Purchase', 'RFQ', newRfq.id, `Generated RFQ ${newRfq.rfqNumber} to suppliers`);
    api.purchase.rfqs.create(newRfq).then((res) => {
      if (res && (res.id || res.rfqNumber || res.rfq_number)) {
        setRfqs((prev) => {
          const synced = prev.map((r) => (r.id === newRfq.id || r.rfqNumber === newRfq.rfqNumber ? { ...r, ...res } : r));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_rfqs', JSON.stringify(synced)); } catch (_) {}
          }
          return synced;
        });
      }
    }).catch((err) => console.warn('Failed to add RFQ to backend:', err));
  };

  const updateRFQ = (id: string, data: Partial<RequestForQuotation>) => {
    setRfqs((prev) => {
      const updated = prev.map((r) => (r.id === id || r.rfqNumber === id ? { ...r, ...data } : r));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_rfqs', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    api.purchase.rfqs.update(id, data).catch((err: any) => console.warn('Failed to update RFQ on backend:', err));
  };

  const deleteRFQ = (id: string) => {
    setRfqs((prev) => {
      const updated = prev.filter((r) => r.id !== id && r.rfqNumber !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_rfqs', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    api.purchase.rfqs.delete(id).catch((err: any) => console.warn('Failed to delete RFQ on backend:', err));
  };

  const addSupplierQuotation = (data: Omit<SupplierQuotation, 'id'>) => {
    const id = (data as any).id || `SQ-${Date.now().toString().slice(-5)}`;
    const newSq: SupplierQuotation = { ...data, id };
    setSupplierQuotations((prev) => {
      const updated = [newSq, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_supplierQuotations', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'Purchase', 'Supplier Quotations', id, `Recorded Quotation ${data.supplierQuotationRef || data.quotationNumber} from ${data.supplierName}`);
    
    const backendPayload = {
      ...newSq,
      id,
      quotation_number: newSq.quotationNumber || id,
      quotationNumber: newSq.quotationNumber || id,
      rfq_id: newSq.rfqId || (newSq as any).rfq_id || '',
      rfqId: newSq.rfqId || (newSq as any).rfq_id || '',
      supplier_id: newSq.supplierId || (newSq as any).supplier_id || '',
      supplierId: newSq.supplierId || (newSq as any).supplier_id || '',
      supplier_name: newSq.supplierName || (newSq as any).supplier_name || '',
      supplierName: newSq.supplierName || (newSq as any).supplier_name || '',
      date: newSq.quotationDate || (newSq as any).date || new Date().toISOString().split('T')[0],
      quotationDate: newSq.quotationDate || (newSq as any).date || new Date().toISOString().split('T')[0],
      valid_until: newSq.validityDate || (newSq as any).valid_until || (newSq as any).validUntil || '',
      validityDate: newSq.validityDate || (newSq as any).valid_until || (newSq as any).validUntil || '',
      validUntil: newSq.validityDate || (newSq as any).valid_until || (newSq as any).validUntil || '',
      sub_total: Number(newSq.subTotal || (newSq as any).sub_total || 0),
      subTotal: Number(newSq.subTotal || (newSq as any).sub_total || 0),
      tax_amount: Number(newSq.taxTotal || (newSq as any).tax_amount || 0),
      taxTotal: Number(newSq.taxTotal || (newSq as any).tax_amount || 0),
      grand_total: Number(newSq.grandTotal || (newSq as any).grand_total || 0),
      grandTotal: Number(newSq.grandTotal || (newSq as any).grand_total || 0),
      delivery_lead_time: `${newSq.leadTimeDays || 7} Days`,
      payment_terms: newSq.paymentTerms || '',
      status: newSq.status || 'received',
      items: newSq.items || [],
    };

    api.purchase.supplierQuotations.create(backendPayload).then((res) => {
      if (res && (res.id || res.quotationNumber || res.quotation_number)) {
        setSupplierQuotations((prev) => {
          const synced = prev.map((q) => (q.id === newSq.id || q.quotationNumber === newSq.quotationNumber ? { ...q, ...res } : q));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_supplierQuotations', JSON.stringify(synced)); } catch (_) {}
          }
          return synced;
        });
      }
    }).catch((err) => console.warn('Failed to add supplier quotation to backend:', err));
  };

  const approveSupplierQuotation = (id: string, approvedBy: string) => {
    setSupplierQuotations((prev) => {
      const updated = prev.map((q) =>
        q.id === id || q.quotationNumber === id || (q as any).quotation_number === id
          ? { ...q, status: 'Approved' }
          : q
      );
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_supplierQuotations', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('APPROVE', 'Purchase', 'Supplier Quotations', id, `Approved Supplier Quotation ${id} by ${approvedBy}`);
    api.purchase.supplierQuotations.update(id, { status: 'Approved', approvedBy }).catch((err: any) => console.warn('Failed to approve supplier quotation on backend:', err));
  };

  const updateSupplierQuotation = (id: string, data: Partial<SupplierQuotation>) => {
    setSupplierQuotations((prev) => {
      const updated = prev.map((q) =>
        q.id === id || q.quotationNumber === id || (q as any).quotation_number === id
          ? { ...q, ...data, updatedAt: new Date().toISOString() }
          : q
      );
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_supplierQuotations', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'Purchase', 'Supplier Quotations', id, `Updated Supplier Quotation ${id}`);
    api.purchase.supplierQuotations.update(id, data).catch((err: any) => console.warn('Failed to update supplier quotation on backend:', err));
  };

  const deleteSupplierQuotation = (id: string) => {
    setSupplierQuotations((prev) => {
      const updated = prev.filter((q) => q.id !== id && q.quotationNumber !== id && (q as any).quotation_number !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_supplierQuotations', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'Purchase', 'Supplier Quotations', id, `Deleted Supplier Quotation ${id}`);
    api.purchase.supplierQuotations.delete(id).catch((err: any) => console.warn('Failed to delete supplier quotation on backend:', err));
  };

  const addQuotationComparison = (data: Omit<QuotationComparison, 'id' | 'comparisonDate'>) => {
    const id = (data as any).id || `COMP-${Date.now().toString().slice(-5)}`;
    const newComp: QuotationComparison = {
      ...data,
      id,
      comparisonDate: (data as any).comparisonDate || new Date().toISOString().split('T')[0],
    };
    setQuotationComparisons((prev) => {
      const updated = [newComp, ...prev.filter((c) => c.id !== id && c.rfqId !== newComp.rfqId && c.rfqNumber !== newComp.rfqNumber)];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_quotationComparisons', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'Purchase', 'Quotation Comparison', id, `Created comparison matrix for RFQ ${data.rfqNumber}`);
    api.post('/quotation-comparisons/', newComp).catch((err) => console.warn('Failed to add quotation comparison:', err));
  };

  const updateQuotationComparison = (id: string, data: Partial<QuotationComparison>) => {
    setQuotationComparisons((prev) => {
      const updated = prev.map((c) => (c.id === id || c.comparisonNumber === id ? { ...c, ...data } : c));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_quotationComparisons', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'Purchase', 'Quotation Comparison', id, `Updated comparison matrix ${id}`);
    api.patch(`/quotation-comparisons/${id}/`, data).catch((err) => console.warn('Failed to update comparison:', err));
  };

  const deleteQuotationComparison = (id: string) => {
    setQuotationComparisons((prev) => {
      const updated = prev.filter((c) => c.id !== id && c.comparisonNumber !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_quotationComparisons', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'Purchase', 'Quotation Comparison', id, `Deleted comparison matrix ${id}`);
    api.delete(`/quotation-comparisons/${id}/`).catch((err) => console.warn('Failed to delete comparison:', err));
  };

  const approveQuotationComparison = (id: string, approvedBy: string) => {
    setQuotationComparisons((prev) => {
      const updated = prev.map((c) =>
        c.id === id || c.comparisonNumber === id ? { ...c, approvalStatus: 'approved', status: 'Approved', approvedBy } : c
      );
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_quotationComparisons', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('APPROVE', 'Purchase', 'Quotation Comparison', id, `Approved Comparison Matrix ${id} by ${approvedBy}`);
    api.patch(`/quotation-comparisons/${id}/`, { approvalStatus: 'approved', status: 'Approved', approvedBy }).catch((err) => console.warn('Failed to approve comparison:', err));
  };

  const addPurchaseOrder = (data: Omit<PurchaseOrder, 'id' | 'poDate'> | PurchaseOrder) => {
    const poNumber = ((data as any).poNumber && (data as any).poNumber !== '-')
      ? (data as any).poNumber
      : ((data as any).po_number || `PO-${new Date().getFullYear()}-${String(purchaseOrders.length + 1).padStart(4, '0')}`);
    const poId = (data as any).id || poNumber;
    const newPo: PurchaseOrder = {
      ...data,
      id: poId,
      poNumber: poNumber,
      poDate: (data as any).poDate || (data as any).date || new Date().toISOString().split('T')[0],
      items: (data as any).items || [],
      grandTotal: Number((data as any).grandTotal || (data as any).totalAmount || 0),
      subTotal: Number((data as any).subTotal || 0),
      taxTotal: Number((data as any).taxTotal || (data as any).taxAmount || 0),
      status: (data as any).status || 'Submitted',
      supplierName: (data as any).supplierName || 'Supplier',
      supplierId: (data as any).supplierId || '',
      supplierGstin: (data as any).supplierGstin || '',
      projectId: (data as any).projectId || '',
      jobId: (data as any).jobId || (data as any).jobNumber || '',
      expectedDeliveryDate: (data as any).expectedDeliveryDate || (data as any).deliveryDate || '2026-10-25',
      paymentTerms: (data as any).paymentTerms || '30 Days Credit after GRN',
    };

    setPurchaseOrders((prev) => {
      const updated = [newPo, ...prev.filter((p) => p.id !== poId && p.poNumber !== poNumber)];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_purchaseOrders', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    addPORevision({
      poId: newPo.id,
      poNumber: newPo.poNumber,
      revisionNumber: (newPo as any).revisionNumber ? (typeof (newPo as any).revisionNumber === 'number' ? `Rev-${String((newPo as any).revisionNumber).padStart(2, '0')}` : (newPo as any).revisionNumber) : 'Rev-00',
      revisionDate: new Date().toISOString().split('T')[0],
      revisedBy: (data as any).buyer || (data as any).createdBy || `${currentUser?.firstName || 'Admin'} ${currentUser?.lastName || 'User'}`,
      reason: 'Initial PO Issuance',
      reasonForRevision: 'Initial PO Issuance',
      previousGrandTotal: 0,
      revisedGrandTotal: newPo.grandTotal,
      newGrandTotal: newPo.grandTotal,
    });

    logAction('CREATE', 'Purchase', 'Purchase Orders', newPo.id, `Created PO ${newPo.poNumber} for supplier ${newPo.supplierName}`);
    sendNotification({
      title: `Purchase Order Created: ${newPo.poNumber}`,
      message: `Purchase Order issued to ${newPo.supplierName} for ₹${Number(newPo.grandTotal || 0).toLocaleString('en-IN')}`,
      type: 'info',
      department: 'purchase',
      priority: 'normal',
      linkUrl: '/purchase/po',
    });

    const poPayload = {
      ...newPo,
      id: poId,
      poNumber: poNumber,
      po_number: poNumber,
      supplierId: newPo.supplierId,
      supplier_id: newPo.supplierId,
      supplierName: newPo.supplierName,
      supplier_name: newPo.supplierName,
      supplierGstin: newPo.supplierGstin,
      supplier_gstin: newPo.supplierGstin,
      deliveryDate: (newPo as any).expectedDeliveryDate || (newPo as any).deliveryDate || '2026-10-25',
      delivery_date: (newPo as any).expectedDeliveryDate || (newPo as any).deliveryDate || '2026-10-25',
      date: newPo.poDate || new Date().toISOString().split('T')[0],
      items: newPo.items || [],
      subTotal: newPo.subTotal || 0,
      taxAmount: newPo.taxTotal || 0,
      grandTotal: Number(newPo.grandTotal || 0),
      totalAmount: Number(newPo.grandTotal || 0),
      status: newPo.status || 'Submitted',
      preparedBy: (newPo as any).createdBy || `${currentUser?.firstName || 'Admin'} ${currentUser?.lastName || 'User'}`,
    };

    api.purchase.orders.create(poPayload).then((res) => {
      if (res && (res.id || res.poNumber || res.po_number)) {
        setPurchaseOrders((prev) => {
          const synced = prev.map((p) => (p.id === poId || p.poNumber === poNumber ? { ...p, ...res } : p));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_purchaseOrders', JSON.stringify(synced)); } catch (_) {}
          }
          return synced;
        });
      }
    }).catch((err) => console.warn('Failed to sync PO to backend:', err));
  };

  const updatePurchaseOrder = (id: string, data: Partial<PurchaseOrder>) => {
    setPurchaseOrders((prev) => {
      const updated = prev.map((p) => (p.id === id || p.poNumber === id ? { ...p, ...data, updatedAt: new Date().toISOString() } : p));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_purchaseOrders', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'Purchase', 'Purchase Orders', id, `Updated PO ${id}`);
    api.purchase.orders.update(id, data).catch((err) => console.warn('Failed to update PO on backend:', err));
  };

  const deletePurchaseOrder = (id: string) => {
    setPurchaseOrders((prev) => {
      const updated = prev.filter((p) => p.id !== id && p.poNumber !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_purchaseOrders', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'Purchase', 'Purchase Orders', id, `Deleted PO ${id}`);
    api.purchase.orders.delete(id).catch((err) => console.warn('Failed to delete PO on backend:', err));
  };

  const approvePurchaseOrder = (id: string, approvedBy: string) => {
    const targetPo = purchaseOrders.find((p) => p.id === id || p.poNumber === id);
    if (!targetPo) return;

    setPurchaseOrders((prev) => {
      const updated = prev.map((p) =>
        p.id === id || p.poNumber === id
          ? { ...p, status: 'Approved' as any, approvedBy }
          : p
      );
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_purchaseOrders', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    api.purchase.orders.update(id, { status: 'Approved', approvedBy }).catch((err) => console.warn('Failed to approve PO on backend:', err));

    const jobKey = targetPo.jobNumber || targetPo.jobId || '';
    if (jobKey) {
      updateJobStatus(jobKey, 'step-4', 'completed');
      updateJobStatus(jobKey, 'step-5', 'in_progress');
    }

    logAction('APPROVE', 'Purchase', 'PO Approval', id, `Approved PO ${targetPo.poNumber} by ${approvedBy}`);

    sendNotification({
      title: `PO Approved & Ready for Supplier: ${targetPo.poNumber}`,
      message: `Purchase Order ${targetPo.poNumber} (₹${targetPo.grandTotal?.toLocaleString('en-IN')}) approved for ${targetPo.supplierName}. Expediting & follow-up initiated.`,
      type: 'success',
      department: 'project',
      priority: 'high',
      linkUrl: `/purchase/po`,
    });
  };

  const addPORevision = (data: Omit<PORevision, 'id' | 'revisedDate'>) => {
    const id = `porev-${Date.now().toString().slice(-5)}`;
    const newRev: PORevision = {
      ...data,
      id,
      revisedDate: new Date().toISOString().split('T')[0],
    };
    setPoRevisions((prev) => [newRev, ...prev]);
    const reasonText = (data as any).reasonForRevision || (data as any).reason || (data as any).changeReason || '';
    // the first revision is sent with the PO itself; patching it here raced the create and failed with 404
    if (!/Initial PO Issuance/i.test(String(reasonText || ''))) api.patch(`/purchase-orders/${data.poNumber}/`, { revisionNumber: data.revisionNumber, remarks: reasonText }).catch(() => {});
  };

  const addPurchaseFollowUp = (data: Omit<PurchaseFollowUp, 'id'>) => {
    const id = `fol-${Date.now().toString().slice(-5)}`;
    const newFol: PurchaseFollowUp = { ...data, id };
    setPurchaseFollowUps((prev) => [newFol, ...prev]);
    logAction('CREATE', 'Purchase', 'Purchase Follow-up', id, `Recorded follow-up for PO ${data.poNumber}`);
    api.post('/followups/', {
      entityType: 'po',
      leadOrCustomerId: data.poNumber,
      leadOrCustomerName: `PO-${data.poNumber}`,
      followUpType: 'Call',
      outcome: data.status,
      discussionPoints: data.remarks,
      nextFollowUpDate: data.nextFollowUpDate,
    }).catch(() => {});
  };

  const addPurchaseReturn = (data: Omit<PurchaseReturn, 'id' | 'returnDate'>) => {
    const returnNumber = `PRET-${new Date().getFullYear()}-${String(purchaseReturns.length + 1).padStart(3, '0')}`;
    const newRet: PurchaseReturn = {
      ...data,
      id: returnNumber,
      returnNumber,
      returnDate: new Date().toISOString().split('T')[0],
    };
    setPurchaseReturns((prev) => [newRet, ...prev]);
    logAction('CREATE', 'Purchase', 'Purchase Returns', newRet.id, `Recorded return ${newRet.returnNumber} for ${data.supplierName}`);
    api.post('/purchase-returns/', newRet).catch((err) => console.warn('Failed to add purchase return:', err));
  };

  // Module 5: Store Management Handlers
  const addItemMaster = (data: Omit<ItemMaster, 'id' | 'createdAt'>) => {
    const id = data.itemCode || `ITEM-${String(itemMasters.length + 1).padStart(3, '0')}`;
    const newItem: ItemMaster = { ...data, id, createdAt: new Date().toISOString() };
    setItemMasters((prev) => {
      const updated = [newItem, ...prev.filter((i) => i.id !== id && i.itemCode !== data.itemCode)];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_itemMasters', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'Store', 'Item Master', id, `Added Item ${data.itemCode} - ${data.itemName}`);
    // Sync to PythonAnywhere backend
    return api.store.items.create(newItem).then((res) => {
      if (res && res.id) {
        setItemMasters((prev) => {
          const updated = prev.map((item) => (item.id === id ? { ...item, ...res } : item));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_itemMasters', JSON.stringify(updated)); } catch (_) {}
          }
          return updated;
        });
      }
      return res;
    }).catch((err: any) => {
      // the item was NOT saved: take it off the screen again and say why, instead of letting it vanish on the next refresh
      console.warn('Failed to sync item to backend:', err);
      setItemMasters((prev) => {
        const updated = prev.filter((i) => i.id !== id);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_itemMasters', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });
      const d = err?.data;
      const detail = d?.error ? String(d.error)
        : d && typeof d === 'object' ? Object.entries(d).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : v}`).join('; ') : (err?.message || '');
      toast.error(`Item "${data.itemName}" was NOT saved. ${detail}`);
      return null;
    });
  };

  const updateItemMaster = (id: string, updates: Partial<ItemMaster>) => {
    setItemMasters((prev) => {
      const updated = prev.map((item) => (item.id === id ? { ...item, ...updates } : item));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_itemMasters', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'Store', 'Item Master', id, `Updated item ${id}`);
    // Sync to PythonAnywhere backend
    return api.store.items.update(id, updates).then(() => true).catch((err: any) => {
      console.warn('Failed to update item on backend:', err);
      const d = err?.data;
      const detail = d?.error ? String(d.error)
        : d && typeof d === 'object' ? Object.entries(d).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : v}`).join('; ') : (err?.message || '');
      toast.error(`Item ${id}: changes were NOT saved on the server. ${detail}`);
      return false;
    });
  };

  const deleteItemMaster = (id: string) => {
    setItemMasters((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_itemMasters', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'Store', 'Item Master', id, `Deleted Item Master ${id}`);
    api.store.items.delete(id).catch((err) => console.warn('Failed to delete item master on backend:', err));
  };

  const addItemCategory = (data: Omit<ItemCategory, 'id'>) => {
    const id = data.categoryCode || `CAT-${String(itemCategories.length + 1).padStart(3, '0')}`;
    const newCat: ItemCategory = { ...data, id };
    setItemCategories((prev) => {
      const updated = [newCat, ...prev.filter((c) => c.id !== id && c.categoryCode !== data.categoryCode)];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_itemCategories', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'Store', 'Categories', id, `Added Category ${data.categoryName}`);
    api.post('/item-categories/', {
      id,
      code: data.categoryCode,
      name: data.categoryName,
      categoryCode: data.categoryCode,
      categoryName: data.categoryName,
      description: data.description,
      status: data.status,
      parent_category: data.parentCategory,
    }).catch((err) => console.warn('Failed to add category:', err));
  };

  const addUOM = (data: Omit<UOMMaster, 'id'>) => {
    const id = data.uomCode || `UOM-${String(uoms.length + 1).padStart(3, '0')}`;
    const newUom: UOMMaster = { ...data, id };
    setUoms((prev) => {
      const updated = [newUom, ...prev.filter((u) => u.id !== id && u.uomCode !== data.uomCode)];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_uoms', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'Store', 'UOM Master', id, `Added UOM ${data.uomCode}`);
    api.post('/uoms/', {
      id,
      code: data.uomCode,
      name: data.uomName,
      uomCode: data.uomCode,
      uomName: data.uomName,
      description: data.description,
    }).catch((err) => console.warn('Failed to add UOM:', err));
  };

  const addWarehouse = (data: Omit<Warehouse, 'id'>) => {
    const id = `WH-${String(warehouses.length + 1).padStart(3, '0')}`;
    const newWh: Warehouse = { ...data, id };
    setWarehouses((prev) => [newWh, ...prev]);
    logAction('CREATE', 'Store', 'Warehouse Master', id, `Added Warehouse ${data.warehouseName}`);
    api.store.warehouses.create(newWh).catch((err) => console.warn('Failed to add warehouse:', err));
  };

  const updateWarehouse = (id: string, updates: Partial<Warehouse>) => {
    setWarehouses((prev) => prev.map((w) => (w.id === id ? { ...w, ...updates } : w)));
    api.store.warehouses.update(id, updates).catch((err) => console.warn('Failed to update warehouse:', err));
  };

  const addWarehouseLocation = (data: Omit<WarehouseLocation, 'id'>) => {
    const id = `LOC-${String(warehouseLocations.length + 1).padStart(3, '0')}`;
    const newLoc: WarehouseLocation = { ...data, id };
    setWarehouseLocations((prev) => [newLoc, ...prev]);
    api.post('/warehouse-locations/', newLoc).catch((err) => console.warn('Failed to add warehouse location:', err));
  };

  const addOpeningStock = (data: Omit<OpeningStock, 'id'>) => {
    const id = `OP-${Date.now().toString().slice(-5)}`;
    const newOp: OpeningStock = { ...data, id };
    setOpeningStocks((prev) => [newOp, ...prev]);

    logStockLedgerEntry({
      entryDate: new Date().toISOString(),
      transactionType: 'Opening Stock',
      transactionNumber: id,
      itemId: data.itemId,
      itemCode: data.itemCode,
      itemName: data.itemName,
      warehouseId: data.warehouseId,
      warehouseName: data.warehouseName,
      locationCode: data.locationCode,
      openingQty: 0,
      inQty: data.quantity,
      outQty: 0,
      closingQty: data.quantity,
      rate: data.rate,
      transactionValue: data.totalValue,
      userName: currentUser.firstName,
      remarks: data.remarks,
    });
    api.post('/stock-adjustments/', {
      itemCode: data.itemCode,
      itemName: data.itemName,
      warehouseName: data.warehouseName,
      adjustedQty: data.quantity,
      reason: 'Opening Stock Entry',
      referenceNumber: id,
    }).catch(() => {});
  };

  // After any stock document is saved, take the stock from the server: it is the only place that knows the truth
  // (issues / returns / transfers / adjustments / QC acceptance are all applied there).
  const refreshStock = async () => {
    try {
      const raw: any = await request<any[]>('/stock/', {}, true);
      const rows: StockBalance[] = (Array.isArray(raw) ? raw : raw?.results || []).map(normalizeStockRow);
      setStockBalances(rows);
      const byCode = new Map<string, number>();
      rows.forEach((r) => {
        const k = String(r.itemCode || '').trim().toLowerCase();
        if (k) byCode.set(k, (byCode.get(k) || 0) + Number(r.availableQty || 0));
      });
      setItemMasters((prev) => {
        const updated = prev.map((it) => {
          const k = String(it.itemCode || '').trim().toLowerCase();
          return byCode.has(k) ? { ...it, currentStock: byCode.get(k) as number } : it;
        });
        try { localStorage.setItem('UMA_ERP_itemMasters', JSON.stringify(updated)); } catch (_) {}
        return updated;
      });
      try { if (rows.length <= 400) localStorage.setItem('UMA_ERP_stockBalances', JSON.stringify(rows)); } catch (_) {}
    } catch (err) {
      console.warn('Could not refresh stock from the server:', err);
    }
  };

  const addGRN = (data: Omit<GoodsReceiptNote, 'id' | 'grnNumber' | 'createdAt'>) => {
    const grnNumber = `GRN-${new Date().getFullYear()}-${String((goodsReceipts?.length || 0) + 1).padStart(4, '0')}`;
    const isDirectInward = (data as any).directInward === true || (data as any).status === 'Accepted';
    const newGrn: GoodsReceiptNote = {
      ...data,
      id: grnNumber,
      grnNumber,
      createdAt: new Date().toISOString().split('T')[0],
      status: isDirectInward ? 'Accepted' : 'Inspection Pending',
    };
    setGoodsReceipts((prev) => {
      const updated = [newGrn, ...(prev || [])];
      try { localStorage.setItem('UMA_ERP_goodsReceipts', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });

    const grnPayload = {
      ...newGrn,
      id: grnNumber,
      grnNumber: newGrn.grnNumber || grnNumber,
      grn_number: newGrn.grnNumber || grnNumber,
      date: (newGrn as any).grnDate || newGrn.createdAt || new Date().toISOString().split('T')[0],
      grn_date: (newGrn as any).grnDate || new Date().toISOString().split('T')[0],
      po_id: (newGrn as any).poId || '',
      po_number: (newGrn as any).poNumber || '',
      po_date: (newGrn as any).poDate || '',
      indent_number: (newGrn as any).indentNumber || '',
      indent_date: (newGrn as any).indentDate || '',
      supplier_id: (newGrn as any).supplierId || '',
      supplier_name: (newGrn as any).supplierName || '',
      supplier_address: (newGrn as any).supplierAddress || '',
      gate_entry_number: (newGrn as any).gateEntryNumber || '',
      gate_entry_date: (newGrn as any).gateEntryDate || '',
      challan_number: (newGrn as any).deliveryChallanNumber || (newGrn as any).challanNumber || '',
      delivery_challan_number: (newGrn as any).deliveryChallanNumber || (newGrn as any).challanNumber || '',
      challan_date: (newGrn as any).challanDate || '',
      invoice_number: (newGrn as any).invoiceNumber || (newGrn as any).billNumber || '',
      bill_number: (newGrn as any).billNumber || (newGrn as any).invoiceNumber || '',
      bill_date: (newGrn as any).billDate || '',
      lr_number: (newGrn as any).lrNumber || '',
      vehicle_number: (newGrn as any).vehicleNumber || '',
      transporter_name: (newGrn as any).transporterName || '',
      authorized: (newGrn as any).authorized || 'Yes',
      inspection_required: (newGrn as any).inspectionRequired || 'Yes',
      grand_total: Number((newGrn as any).grandTotal || (newGrn as any).totalReceivedValue || 0),
      total_received_value: Number((newGrn as any).totalReceivedValue || (newGrn as any).grandTotal || 0),
      prepared_by: (newGrn as any).preparedBy || 'EDP / PREPARED BY',
      store_manager: (newGrn as any).storeManager || 'STORE MANAGER',
      inspected_by: (newGrn as any).inspectedBy || 'INSPECTED BY',
      hod: (newGrn as any).hod || 'H.O.D.',
      account_manager: (newGrn as any).accountManager || 'ACCOUNT MANAGER',
      received_by: (newGrn as any).receivedBy || 'Store Officer',
      warehouse_id: (newGrn as any).warehouseId || '',
      warehouse_name: (newGrn as any).warehouseName || '',
      notes: (newGrn as any).remarks || '',
      remarks: (newGrn as any).remarks || '',
      items: newGrn.items || [],
      status: (newGrn as any).status || 'received',
    };
    const afterSaved = () => {
      // Update Purchase Order status to 'Received'
      if (newGrn.poNumber || (newGrn as any).poId) {
        const targetPoNum = newGrn.poNumber || (newGrn as any).poId;
        setPurchaseOrders((prev) => {
          const updated = prev.map((po) => {
            if (po.poNumber === targetPoNum || po.id === targetPoNum) {
              return { ...po, status: 'Received' as any, updatedAt: new Date().toISOString().split('T')[0] };
            }
            return po;
          });
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_purchaseOrders', JSON.stringify(updated)); } catch (_) {}
          }
          return updated;
        });
        api.purchase.orders.update(targetPoNum, { status: 'Received' }).catch(() => {});
      }

      // Auto-generate QC Inspection items for the received GRN
      const itemsToInspect = (newGrn.items && newGrn.items.length > 0 && !isDirectInward) ? newGrn.items : [];

      const autoQcList: QCInspection[] = itemsToInspect.map((itm: any, idx: number) => {
        const qcNumber = `QC-${new Date().getFullYear()}-${String(qcInspections.length + idx + 1).padStart(4, '0')}`;
        return {
          id: qcNumber,
          inspectionNumber: qcNumber,
          inspectionDate: new Date().toISOString().split('T')[0],
          grnId: grnNumber,
          grnNumber: grnNumber,
          itemId: itm.itemId || itm.id || 'ITM-001',
          itemCode: itm.itemCode || 'RAW-MAT',
          itemName: itm.itemName || itm.description || 'Raw Material',
          jobId: newGrn.jobId || 'General Stock',
          supplierName: newGrn.supplierName || 'Supplier',
          requiredSpecification: 'Standard Technical Delivery Conditions (TDC)',
          actualSpecification: 'Awaiting Lab / Dimension Verification',
          inspectionParameters: 'Dimension check, Spectro PMI Chemical, Visual & MTC Verification',
          sampleQuantity: Number(itm.receivedQuantity || itm.poQuantity || 1),
          acceptedQuantity: 0,
          rejectedQuantity: 0,
          qcResult: 'Pending' as any,
          inspectorName: '',
          remarks: 'Auto-generated on GRN creation. Ready for QC inspection clearance.',
        };
      });

      setQcInspections((prev) => {
        const updated = [...autoQcList, ...prev];
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_qcInspections', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });

      if (newGrn.jobId) {
        updateJobStatus(newGrn.jobId, 'step-6', 'in_progress');
      }

      logAction('CREATE', 'Store', 'Goods Receipt', newGrn.id, `Received GRN ${newGrn.grnNumber} from ${newGrn.supplierName}`);
      sendNotification({
        title: `GRN Created: ${newGrn.grnNumber}`,
        message: `Goods received from ${newGrn.supplierName} for PO ${newGrn.poNumber}. Auto-generated QC inspection.`,
        type: 'info',
        department: 'store',
        priority: 'normal',
        linkUrl: `/store/grn`,
      });

    };
    // The GRN is saved on the server first; PO status, QC entries, stock and new items follow only once it is accepted.
    return api.store.grns.create(grnPayload).then((res) => {
      if (res && res.id) {
        setGoodsReceipts((prev) => {
          const synced = prev.map((g) => (g.id === grnNumber ? { ...g, ...res } : g));
          try { localStorage.setItem('UMA_ERP_goodsReceipts', JSON.stringify(synced)); } catch (_) {}
          return synced;
        });
      }
      afterSaved();
      refreshStock();
      if (isDirectInward) syncStore(true).catch(() => {});   // items the server created for this GRN
      return res;
    }).catch((err) => {
      setGoodsReceipts((prev) => {
        const kept = prev.filter((g) => g.id !== grnNumber);
        try { localStorage.setItem('UMA_ERP_goodsReceipts', JSON.stringify(kept)); } catch (_) {}
        return kept;
      });
      const d = err?.data;
      const why = (d && (d.error || d.detail || Object.entries(d).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : v}`).join('; '))) || err?.message || 'the server refused it';
      throw new Error(`GRN NOT saved, stock unchanged. ${why}`);
    });
  };

  const inwardGRNToStock = (grnIdOrNumber: string) => {
    let targetGrn = goodsReceipts.find(
      (g) => g.id === grnIdOrNumber || g.grnNumber === grnIdOrNumber
    );
    if (!targetGrn) return;

    setGoodsReceipts((prev) => {
      const updated = prev.map((g) =>
        g.id === targetGrn!.id || g.grnNumber === targetGrn!.grnNumber
          ? { ...g, status: 'Accepted' as GRNStatus }
          : g
      );
      try { localStorage.setItem('UMA_ERP_goodsReceipts', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });

    setQcInspections((prev) => {
      const updated = prev.map((q) =>
        q.grnId === targetGrn!.id || q.grnNumber === targetGrn!.grnNumber
          ? { ...q, qcResult: 'Pass' as any, acceptedQuantity: q.sampleQuantity || 1, rejectedQuantity: 0 }
          : q
      );
      try { localStorage.setItem('UMA_ERP_qcInspections', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });

    const itemsToAdd = (targetGrn.items && targetGrn.items.length > 0)
      ? targetGrn.items
      : [{ itemCode: 'RAW-MAT', itemName: 'Inward Material', acceptedQuantity: 1, receivedQuantity: 1, unitPrice: 150 }];

    setStockBalances((prev) => {
      let updated = [...(prev || [])];
      itemsToAdd.forEach((itm: any) => {
        const qty = Number(itm.acceptedQuantity || itm.acceptedQty || itm.receivedQuantity || itm.receivedQty || itm.quantity || itm.poQuantity || 1);
        const rawCode = String(itm.itemCode || itm.partNumber || '').trim();
        const itmCode = rawCode.toLowerCase();
        const rawName = String(itm.itemName || itm.description || '').split(' (')[0].trim();
        const itmName = rawName.toLowerCase();
        const rate = Number(itm.unitPrice || itm.unitRate || 150);

        const matchIdx = updated.findIndex((s) => {
          const sCode = String(s.itemCode || (s as any).item_code || '').trim().toLowerCase();
          const sName = String(s.itemName || (s as any).item_name || '').split(' (')[0].trim().toLowerCase();
          return (
            (itmCode && sCode === itmCode) ||
            (itmCode && (sCode.includes(itmCode) || itmCode.includes(sCode))) ||
            (itmName && sName === itmName) ||
            (itmName && (sName.includes(itmName) || itmName.includes(sName)))
          );
        });

        if (matchIdx >= 0) {
          const existing = updated[matchIdx];
          const newAvail = (existing.availableQty || 0) + qty;
          const newUsable = (existing.usableQty || 0) + qty;
          updated[matchIdx] = {
            ...existing,
            availableQty: newAvail,
            usableQty: newUsable,
            stockValue: newUsable * (existing.averageRate || rate),
            lastUpdatedDate: new Date().toISOString().split('T')[0],
          };
        } else {
          updated.push({
            id: `STK-${rawCode || Date.now()}`,
            itemId: itm.itemId || itm.id || `ITM-${Date.now().toString().slice(-4)}`,
            itemCode: rawCode || 'INWARD-ITEM',
            itemName: rawName || 'Received Material',
            category: itm.category || 'Raw Material',
            warehouseId: targetGrn?.warehouseId || 'wh-main',
            warehouseName: targetGrn?.warehouseName || 'Main Raw Material Warehouse',
            locationCode: itm.locationCode || 'WH-MAIN-BAY-01',
            availableQty: qty,
            reservedQty: 0,
            allocatedQty: 0,
            inTransitQty: 0,
            damagedQty: 0,
            rejectedQty: 0,
            usableQty: qty,
            averageRate: rate,
            stockValue: qty * rate,
            lastUpdatedDate: new Date().toISOString().split('T')[0],
          });
        }
      });

      try { localStorage.setItem('UMA_ERP_stockBalances', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });

    // Also update item masters
    setItemMasters((prev) => {
      let updatedItems = [...(prev || [])];
      itemsToAdd.forEach((itm: any) => {
        const qty = Number(itm.acceptedQuantity || itm.acceptedQty || itm.receivedQuantity || itm.receivedQty || itm.quantity || itm.poQuantity || 1);
        const rawCode = String(itm.itemCode || itm.partNumber || '').trim();
        const rawName = String(itm.itemName || itm.description || '').split(' (')[0].trim();
        const codeLower = rawCode.toLowerCase();
        const nameLower = rawName.toLowerCase();
        const rate = Number(itm.unitPrice || itm.unitRate || 150);

        const idx = updatedItems.findIndex((m) => {
          const mCode = String(m.itemCode || m.id || '').trim().toLowerCase();
          const mName = String(m.itemName || '').trim().toLowerCase();
          return (codeLower && mCode === codeLower) || (nameLower && mName === nameLower);
        });

        if (idx >= 0) {
          const existing = updatedItems[idx];
          updatedItems[idx] = {
            ...existing,
            currentStock: (existing.currentStock || 0) + qty,
            updatedAt: new Date().toISOString().split('T')[0],
          };
        } else {
          const newItemObj: ItemMaster = {
            id: rawCode || `ITM-${Date.now().toString().slice(-4)}`,
            itemCode: rawCode || `ITM-${Date.now().toString().slice(-4)}`,
            itemName: rawName || 'Inward Material',
            itemType: 'Plate',
            category: 'Fasteners, Flanges & Hardware',
            description: itm.description || rawName,
            specification: itm.specification || 'As per Purchase Order',
            brandMake: targetGrn?.supplierName || 'Jindal Stainless',
            uom: itm.uom || 'PCS',
            hsnCode: '7318',
            defaultPurchaseRate: rate,
            currentStock: qty,
            minimumStock: 0,
            reorderLevel: 5,
            maximumStock: 100,
            defaultWarehouse: targetGrn?.warehouseName || 'Main Store',
            defaultLocationBin: 'BIN-01',
            inspectionRequired: false,
            status: 'Active',
            createdAt: new Date().toISOString().split('T')[0],
          } as any;
          updatedItems.push(newItemObj);
          api.store.items.create({ ...newItemObj, currentStock: 0 }).catch(() => {});   // the GRN itself brings the stock
        }
      });
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_itemMasters', JSON.stringify(updatedItems)); } catch (_) {}
      }
      return updatedItems;
    });

    api.post(`/grns/${encodeURIComponent(targetGrn.id || targetGrn.grnNumber)}/inward/`, {})
      .then(() => refreshStock())
      .catch((err: any) => saveFailed(`Stock inward for ${targetGrn!.grnNumber}`, err));
    logAction('UPDATE', 'Store', 'Goods Receipt', targetGrn.id, `Direct Inward: Stock added for ${targetGrn.grnNumber}`);
    sendNotification({
      title: `Stock Balance Updated: ${targetGrn.grnNumber}`,
      message: `Goods inwarded and store stock balances updated for ${targetGrn.supplierName}.`,
      type: 'success',
      department: 'store',
      priority: 'high',
      linkUrl: `/store/bom-verification`,
    });
  };

  // QC result of a waiting GRN: saved on the server first, which adds the accepted quantity to stock
  const inspectGRN: ERPContextType['inspectGRN'] = async (grn, lines) => {
    const accepted = lines.reduce((n, l) => n + l.acceptedQuantity, 0);
    const rejected = lines.reduce((n, l) => n + l.rejectedQuantity, 0);
    const result = accepted <= 0 ? 'Fail' : rejected > 0 ? 'Partial' : 'Pass';
    const grnNumber = grn.grnNumber || grn.id;
    await api.post('/qc-inspections/', {
      grn_id: grn.id,
      grn_number: grnNumber,
      inspection_date: new Date().toISOString().split('T')[0],
      inspector: currentUser?.name || '',
      overall_result: result,
      items: lines,
    });
    const status = (result === 'Fail' ? 'Rejected' : result === 'Partial' ? 'Partially Accepted' : 'Accepted') as GRNStatus;
    setGoodsReceipts((prev) => {
      const updated = prev.map((g) => (g.id === grn.id || g.grnNumber === grnNumber ? { ...g, status } : g));
      try { localStorage.setItem('UMA_ERP_goodsReceipts', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    setQcInspections((prev) => prev.map((q) => (q.grnNumber === grnNumber ? { ...q, qcResult: (result === 'Fail' ? 'Fail' : 'Pass') as any } : q)));
    await refreshStock();
    logAction('APPROVE', 'Store', 'QC Inspection', grn.id, `QC ${result} for ${grnNumber}: accepted ${accepted}, rejected ${rejected}`);
  };

  const addQCInspection = (data: Omit<QCInspection, 'id' | 'inspectionNumber'>) => {
    const inspectionNumber = `QC-${new Date().getFullYear()}-${String(qcInspections.length + 1).padStart(4, '0')}`;
    const newQc: QCInspection = { ...data, id: inspectionNumber, inspectionNumber };
    setQcInspections((prev) => {
      const updated = [newQc, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_qcInspections', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    api.post('/qc-inspections/', {
      ...newQc,
      grn_id: newQc.grnId,
      grn_number: newQc.grnNumber,
      inspection_date: newQc.inspectionDate,
      inspector: newQc.inspectorName,
      overall_result: newQc.qcResult,
      items: [{
        itemCode: newQc.itemCode,
        itemName: newQc.itemName,
        acceptedQuantity: newQc.acceptedQuantity,
        rejectedQuantity: newQc.rejectedQuantity,
        supplierName: newQc.supplierName,
      }],
    }).catch((err) => console.warn('Failed to add QC inspection:', err));
  };

  const approveQCInspection = (
    id: string,
    inspectorName: string,
    qcResult: 'Pass' | 'Fail' | 'Conditional Approval',
    acceptedQty: number,
    rejectedQty: number,
    remarks?: string,
    actualSpecification?: string,
    parameters?: string,
    extraDetails?: Partial<QCInspection>
  ) => {
    let targetQc = qcInspections.find((q) => q.id === id || q.inspectionNumber === id || q.grnNumber === id || q.grnId === id);
    if (!targetQc) {
      const grnTargetId = extraDetails?.grnNumber || extraDetails?.grnId || id;
      const matchingGrn = goodsReceipts.find((g) => g.id === grnTargetId || g.grnNumber === grnTargetId || g.id === id || g.grnNumber === id);
      const firstItem = matchingGrn?.items?.[0];
      targetQc = {
        id: id && id.startsWith('QC-') ? id : `QC-${new Date().getFullYear()}-${String(qcInspections.length + 1).padStart(4, '0')}`,
        inspectionNumber: id && id.startsWith('QC-') ? id : `QC-${new Date().getFullYear()}-${String(qcInspections.length + 1).padStart(4, '0')}`,
        inspectionDate: new Date().toISOString().split('T')[0],
        grnId: matchingGrn?.id || extraDetails?.grnId || extraDetails?.grnNumber || id,
        grnNumber: matchingGrn?.grnNumber || extraDetails?.grnNumber || id,
        itemId: extraDetails?.itemId || firstItem?.itemId || 'ITM-001',
        itemCode: extraDetails?.itemCode || firstItem?.itemCode || 'RAW-MAT',
        itemName: extraDetails?.itemName || firstItem?.itemName || 'Raw Material',
        jobId: extraDetails?.jobId || matchingGrn?.jobId || 'General Stock',
        supplierName: extraDetails?.supplierName || matchingGrn?.supplierName || 'Supplier',
        requiredSpecification: extraDetails?.requiredSpecification || 'Standard Technical Delivery Conditions (TDC)',
        actualSpecification: actualSpecification || extraDetails?.actualSpecification || 'Inspected OK',
        inspectionParameters: parameters || extraDetails?.inspectionParameters || 'Dimension & PMI Verification',
        sampleQuantity: acceptedQty + rejectedQty > 0 ? acceptedQty + rejectedQty : (extraDetails?.sampleQuantity || 1),
        acceptedQuantity: acceptedQty,
        rejectedQuantity: rejectedQty,
        qcResult,
        inspectorName: inspectorName || extraDetails?.inspectorName || 'Suresh Patel (Sr. QC Lead)',
        remarks: remarks || extraDetails?.remarks || '',
      };
    } else if (extraDetails) {
      targetQc = { ...targetQc, ...extraDetails };
    }

    setQcInspections((prev) => {
      const exists = prev.some((q) => q.id === targetQc!.id || q.inspectionNumber === targetQc!.inspectionNumber || q.grnNumber === targetQc!.grnNumber);
      let updated: QCInspection[];
      if (exists) {
        updated = prev.map((q) => (q.id === targetQc!.id || q.inspectionNumber === targetQc!.inspectionNumber || q.grnNumber === targetQc!.grnNumber) ? {
          ...q,
          qcResult,
          acceptedQuantity: acceptedQty,
          rejectedQuantity: rejectedQty,
          inspectorName: inspectorName || q.inspectorName || 'Suresh Patel (Sr. QC Lead)',
          remarks: remarks || q.remarks,
          actualSpecification: actualSpecification || q.actualSpecification,
          inspectionParameters: parameters || q.inspectionParameters,
        } : q);
      } else {
        updated = [{
          ...targetQc!,
          qcResult,
          acceptedQuantity: acceptedQty,
          rejectedQuantity: rejectedQty,
          inspectorName: inspectorName || targetQc!.inspectorName,
          remarks: remarks || targetQc!.remarks,
          actualSpecification: actualSpecification || targetQc!.actualSpecification,
          inspectionParameters: parameters || targetQc!.inspectionParameters,
        }, ...prev];
      }
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_qcInspections', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    setGoodsReceipts((prev) => {
      const updated = prev.map((g) => (g.id === targetQc.grnId || g.grnNumber === targetQc.grnNumber) ? {
        ...g,
        status: (qcResult === 'Pass' ? 'Accepted' : qcResult === 'Fail' ? 'Rejected' : 'Partially Accepted') as GRNStatus,
      } : g);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_goodsReceipts', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    // Update stock balance when acceptedQty > 0
    if (acceptedQty > 0) {
      setStockBalances((prev) => {
        const itemIdx = prev.findIndex((s) => s.itemCode === targetQc.itemCode || s.itemId === targetQc.itemId);
        let updated = [...prev];
        if (itemIdx >= 0) {
          const existing = updated[itemIdx];
          const newAvail = (existing.availableQty || 0) + acceptedQty;
          const newUsable = (existing.usableQty || 0) + acceptedQty;
          updated[itemIdx] = {
            ...existing,
            availableQty: newAvail,
            usableQty: newUsable,
            stockValue: newUsable * (existing.averageRate || 150),
            lastUpdatedDate: new Date().toISOString().split('T')[0],
          };
        } else {
          updated.push({
            id: `STK-${targetQc.itemCode || Date.now()}`,
            itemId: targetQc.itemId || 'ITM-001',
            itemCode: targetQc.itemCode || 'RAW-MAT',
            itemName: targetQc.itemName || 'Raw Material',
            category: 'Raw Material',
            warehouseId: 'wh-main',
            warehouseName: 'Main Raw Material Warehouse (Bay 1 & 2)',
            locationCode: 'WH-MAIN-BAY-01',
            availableQty: acceptedQty,
            reservedQty: 0,
            allocatedQty: 0,
            inTransitQty: 0,
            damagedQty: 0,
            rejectedQty: rejectedQty,
            usableQty: acceptedQty,
            averageRate: 150,
            stockValue: acceptedQty * 150,
            lastUpdatedDate: new Date().toISOString().split('T')[0],
          });
        }
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_stockBalances', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });
    }

    logAction('APPROVE', 'Store', 'QC Inspection', targetQc.id, `QC Inspection ${targetQc.inspectionNumber} set to ${qcResult} by ${inspectorName}`);
    sendNotification({
      title: `QC Inspection Completed: ${targetQc.inspectionNumber}`,
      message: `${targetQc.itemCode} evaluated as ${qcResult}. Accepted: ${acceptedQty}, Rejected: ${rejectedQty}`,
      type: qcResult === 'Pass' ? 'success' : qcResult === 'Fail' ? 'alert' : 'warning',
      department: 'store',
      priority: 'normal',
      linkUrl: '/store/grn',
    });

    api.post('/qc-inspections/', {
      id: targetQc.id,
      inspection_number: targetQc.inspectionNumber,
      grn_id: targetQc.grnId,
      grn_number: targetQc.grnNumber,
      inspection_date: targetQc.inspectionDate || new Date().toISOString().split('T')[0],
      inspector: inspectorName || targetQc.inspectorName,
      overall_result: qcResult,
      remarks: remarks || targetQc.remarks || '',
      items: [{
        itemCode: targetQc.itemCode,
        itemName: targetQc.itemName,
        acceptedQuantity: acceptedQty,
        rejectedQuantity: rejectedQty,
        supplierName: targetQc.supplierName,
      }],
    }).then(() => refreshStock()).catch((err: any) => saveFailed(`QC inspection ${targetQc.inspectionNumber}`, err));
  };

  const updateStockBalance = (id: string, updates: Partial<StockBalance>) => {
    setStockBalances((prev) => prev.map((s) => (s.id === id ? { ...s, ...updates } : s)));
    api.patch(`/stock-balances/${id}/`, updates).catch((err) => console.warn('Failed to update stock balance on backend:', err));
  };

  const addStockReservation = (data: Omit<StockReservation, 'id' | 'reservationNumber' | 'createdAt'>) => {
    const reservationNumber = `RES-${new Date().getFullYear()}-${String(stockReservations.length + 1).padStart(4, '0')}`;
    const newRes: StockReservation = {
      ...data,
      id: reservationNumber,
      reservationNumber,
      createdAt: new Date().toISOString().split('T')[0],
    };
    setStockReservations((prev) => [newRes, ...prev]);
    logAction('CREATE', 'Store', 'Stock Reservation', newRes.id, `Reserved ${data.reservedQuantity} ${data.itemName} for ${data.jobId}`);
    api.post('/stock-reservations/', newRes).catch((err) => console.warn('Failed to add reservation:', err));
  };

  const releaseStockReservation = (id: string) => {
    setStockReservations((prev) => prev.map((r) => (r.id === id ? { ...r, status: 'Released' } : r)));
    api.patch(`/stock-reservations/${id}/`, { status: 'Released' }).catch((err) => console.warn('Failed to release reservation on backend:', err));
  };

  const addMaterialIssue = async (data: Omit<MaterialIssue, 'id' | 'issueNumber' | 'createdAt'>): Promise<MaterialIssue> => {
    const issueCount = materialIssues.length + 1;
    const issueNumber = (data as any).issueNumber || `ISS-${new Date().getFullYear()}-${String(issueCount).padStart(4, '0')}`;
    const newIssue: MaterialIssue = {
      ...data,
      id: (data as any).id || issueNumber,
      issueNumber,
      createdAt: new Date().toISOString().split('T')[0],
    };

    setMaterialIssues((prev) => {
      const seen = new Set<string>();
      const combined = [newIssue, ...prev].filter((item) => {
        const key = (item.id || item.issueNumber || (item as any).issue_number || '').trim().toLowerCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_materialIssues', JSON.stringify(combined)); } catch (_) {}
      }
      return combined;
    });

    if (newIssue.jobId) {
      updateJobStatus(newIssue.jobId, 'step-6', 'completed');
      updateJobStatus(newIssue.jobId, 'step-7', 'in_progress');

      // Update ProjectJobMaster status so Job shows In Progress across ERP
      setProjectJobs((prev) => {
        const updated = (prev || []).map((pj) => {
          if (pj.jobNumber === newIssue.jobId || pj.id === newIssue.jobId) {
            return {
              ...pj,
              status: 'In Progress' as any,
              currentStage: 'Shop Assembly & Fabrication',
              updatedAt: new Date().toISOString().split('T')[0],
            };
          }
          return pj;
        });
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_projectJobs', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });

      // Also complete material inward/allocation planning stage
      setProjectPlanningStages((prev) => {
        const updated = (prev || []).map((stage) => {
          const matchesJob = stage?.jobNumber === newIssue.jobId || (stage as any)?.jobId === newIssue.jobId;
          const isMatStage = stage?.stageName?.toLowerCase().includes('material') || stage?.stageName?.toLowerCase().includes('procurement') || stage?.stageName?.toLowerCase().includes('store');
          if (matchesJob && isMatStage) {
            return { ...stage, status: 'completed' as const, progressPercent: 100 };
          }
          return stage;
        });
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_projectPlanningStages', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });
    }

    // the server numbers the slip (a number counted in this browser could already exist there and be refused)
    const ownNumber = !!(data as any).issueNumber;
    const issuePayload: any = {
      ...newIssue,
      id: issueNumber,
      issue_number: issueNumber,
      issueNumber: issueNumber,
      project_id: newIssue.projectId || 'PRJ-2026-0001',
      projectId: newIssue.projectId || 'PRJ-2026-0001',
      job_number: newIssue.jobId || '',
      jobId: newIssue.jobId || '',
      work_order_id: (newIssue as any).workOrderNumber || (newIssue as any).work_order_id || '',
      workOrderNumber: (newIssue as any).workOrderNumber || '',
      bom_number: (newIssue as any).bomNumber || (newIssue as any).bom_number || '',
      bomNumber: (newIssue as any).bomNumber || '',
      bom_revision: (newIssue as any).bomRevision || (newIssue as any).bom_revision || 'Rev-01',
      bomRevision: (newIssue as any).bomRevision || 'Rev-01',
      production_stage: (newIssue as any).productionStage || (newIssue as any).production_stage || 'Shell & Dish End Cutting / Rolling',
      productionStage: (newIssue as any).productionStage || 'Shell & Dish End Cutting / Rolling',
      department: 'Production',
      issued_to: (newIssue as any).requestedBy || (newIssue as any).issued_to || '',
      requestedBy: (newIssue as any).requestedBy || '',
      issued_by: (newIssue as any).issuedBy || (newIssue as any).issued_by || currentUser?.name || '',
      issuedBy: (newIssue as any).issuedBy || currentUser?.name || '',
      issue_date: newIssue.issueDate || new Date().toISOString().split('T')[0],
      issueDate: newIssue.issueDate || new Date().toISOString().split('T')[0],
      warehouse_id: (newIssue as any).warehouseId || (newIssue as any).warehouse_id || 'WH-001',
      warehouseId: (newIssue as any).warehouseId || 'WH-001',
      warehouse_name: (newIssue as any).warehouseName || (newIssue as any).warehouse_name || 'Main Raw Material Warehouse',
      warehouseName: (newIssue as any).warehouseName || 'Main Raw Material Warehouse',
      total_issue_value: Number(newIssue.totalIssueValue || 0),
      totalIssueValue: Number(newIssue.totalIssueValue || 0),
      notes: (newIssue as any).remarks || (newIssue as any).notes || '',
      remarks: (newIssue as any).remarks || '',
      status: newIssue.status || 'Fully Issued',
      items: newIssue.items || [],
    };

    if (!ownNumber) { delete issuePayload.id; delete issuePayload.issue_number; delete issuePayload.issueNumber; }
    try {
      const res = await api.store.materialIssues.create(issuePayload);
      if (res && (res.id || res.issue_number)) {
        const serverNo = res.issueNumber || res.issue_number || res.id;
        newIssue.id = String(res.id || serverNo);
        newIssue.issueNumber = String(serverNo);
        setMaterialIssues((prev) => {
          const synced = prev.map((item) => (item.id === issueNumber || item.id === newIssue.id ? { ...item, ...res, id: newIssue.id, issueNumber: newIssue.issueNumber } : item));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_materialIssues', JSON.stringify(synced)); } catch (_) {}
          }
          return synced;
        });
      }
    } catch (err: any) {
      // the server refused the issue (usually: not enough stock): take the slip off the screen and say why
      setMaterialIssues((prev) => {
        const kept = prev.filter((item) => item.id !== issueNumber);
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_materialIssues', JSON.stringify(kept)); } catch (_) {}
        }
        return kept;
      });
      const d = err?.data;
      const why = (d && (d.error || (Array.isArray(d.shortages) && d.shortages.join('; ')))) || err?.message || 'the server refused it';
      throw new Error(`Material issue NOT saved, stock unchanged. ${why}`);
    }
    refreshStock();
    logAction('CREATE', 'Store', 'Material Issue', newIssue.id, `Issued material slip ${newIssue.issueNumber} for Job ${newIssue.jobId}`);
    sendNotification({
      title: `Material Dispatched: ${newIssue.issueNumber}`,
      message: `Issued raw materials for Job ${newIssue.jobId}. Stock balance deducted.`,
      type: 'success',
      department: 'store',
      priority: 'high',
      linkUrl: '/store/material-issue',
    });


    // the production copy of the slip carries the number the server gave the issue
    api.production.materialRequests.create({ ...issuePayload, id: newIssue.issueNumber, issueNumber: newIssue.issueNumber, requestNumber: newIssue.issueNumber }).catch(() => {});
    return newIssue;
  };

  /** Saved on the server first (it checks the issue slip and adds the stock); shown only once accepted. */
  const addMaterialReturn = async (data: Omit<MaterialReturn, 'id' | 'returnNumber' | 'createdAt'>) => {
    try {
      const res: any = await api.post('/material-returns/', { ...data });
      const returnNumber = res?.returnNumber || res?.return_number || res?.id;
      const newRet: MaterialReturn = { ...data, ...(res || {}), id: String(res?.id || returnNumber), returnNumber, createdAt: new Date().toISOString().split('T')[0] } as any;
      setMaterialReturns((prev) => {
        const updated = [newRet, ...prev.filter((r) => r.id !== newRet.id)];
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_materialReturns', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });
      logAction('CREATE', 'Store', 'Material Return', newRet.id, `Returned material ${newRet.returnNumber} from Job ${newRet.jobId} into warehouse stock`);
      refreshStock();
      return newRet;
    } catch (err: any) {
      const d = err?.data;
      const why = (d && (d.error || d.detail || Object.entries(d).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : v}`).join('; '))) || err?.message || 'the server refused it';
      throw new Error(`Material return NOT saved, stock unchanged. ${why}`);
    }
  };


  const addStockTransfer = (data: Omit<StockTransfer, 'id' | 'transferNumber' | 'createdAt'>) => {
    const transferNumber = `TRN-${new Date().getFullYear()}-${String(stockTransfers.length + 1).padStart(4, '0')}`;
    const newTrn: StockTransfer = {
      ...data,
      id: transferNumber,
      transferNumber,
      createdAt: new Date().toISOString().split('T')[0],
    };
    setStockTransfers((prev) => {
      const updated = [newTrn, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_stockTransfers', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'Store', 'Stock Transfer', newTrn.id, `Transferred items from ${data.fromWarehouseName} to ${data.toWarehouseName}`);
    api.post('/stock-transfers/', newTrn).then(() => refreshStock()).catch((err: any) => saveFailed(`Stock transfer ${newTrn.transferNumber}`, err));
  };

  const addStockAdjustment = (data: Omit<StockAdjustment, 'id' | 'adjustmentNumber' | 'createdAt'>) => {
    const adjustmentNumber = `ADJ-${new Date().getFullYear()}-${String(stockAdjustments.length + 1).padStart(4, '0')}`;
    const newAdj: StockAdjustment = {
      ...data,
      id: adjustmentNumber,
      adjustmentNumber,
      createdAt: new Date().toISOString().split('T')[0],
    };
    setStockAdjustments((prev) => {
      const updated = [newAdj, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_stockAdjustments', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'Store', 'Stock Adjustment', newAdj.id, `Adjusted stock for ${data.itemName}: diff ${data.differenceQuantity}`);
    api.post('/stock-adjustments/', newAdj).then(() => refreshStock()).catch((err: any) => saveFailed(`Stock adjustment ${newAdj.adjustmentNumber}`, err));
  };

  /** Saved on the server first; the register shows it only once the server has accepted (and numbered) it. */
  const addScrapEntry = async (data: Omit<ScrapEntry, 'id' | 'scrapNumber' | 'createdAt'>) => {
    const payload = {
      ...data,
      date: data.entryDate,
      status: data.disposalStatus,
      createdBy: data.createdBy || (currentUser ? `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() : ''),
    };
    try {
      const res = await api.post('/scrap/', payload);
      const saved = normalizeScrapEntry({ ...payload, ...(res || {}) });
      setScrapEntries((prev) => [saved, ...prev.filter((x) => x.id !== saved.id)]);
      logAction('CREATE', 'Store', 'Scrap Entry', saved.id, `Added scrap entry ${saved.scrapNumber}`);
      return saved;
    } catch (err: any) {
      const d = err?.data;
      const why = (d && (d.error || d.detail || Object.entries(d).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : v}`).join('; '))) || err?.message || 'the server refused it';
      throw new Error(`Scrap entry NOT saved. ${why}`);
    }
  };

  const addPhysicalStockCount = (data: Omit<PhysicalStockCount, 'id' | 'countNumber'>) => {
    const countNumber = `CNT-${new Date().getFullYear()}-${String(physicalStockCounts.length + 1).padStart(4, '0')}`;
    const newCount: PhysicalStockCount = { ...data, id: countNumber, countNumber };
    setPhysicalStockCounts((prev) => [newCount, ...prev]);
    const firstItem = data.items?.[0];
    const itemCode = (data as any).itemCode || firstItem?.itemCode || '';
    const itemName = (data as any).itemName || firstItem?.itemName || '';
    const adjustedQty = (data as any).countedQuantity || firstItem?.physicalQuantity || 0;
    api.post('/stock-adjustments/', {
      itemCode,
      itemName,
      warehouseName: data.warehouseName,
      adjustedQty,
      reason: `Physical Count ${countNumber}`,
      referenceNumber: countNumber,
    }).catch(() => {});
  };

  const logStockLedgerEntry = (entry: Omit<StockLedgerEntry, 'id'>) => {
    const id = `LED-${Date.now().toString().slice(-6)}`;
    const newLedger: StockLedgerEntry = { ...entry, id };
    setStockLedgers((prev) => [newLedger, ...prev]);
  };

  // Module 6: Production / Manufacturing / MRP Handlers
  const addManufacturingJob = (data: Omit<ManufacturingJob, 'id' | 'createdAt'>) => {
    const id = `MJ-${new Date().getFullYear()}-${String(manufacturingJobs.length + 1).padStart(3, '0')}`;
    const newJob: ManufacturingJob = {
      ...data,
      id,
      createdAt: new Date().toISOString().split('T')[0],
    };
    setManufacturingJobs((prev) => {
      const updated = [newJob, ...prev];
      try { localStorage.setItem('UMA_ERP_manufacturingJobs', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('CREATE', 'Production', 'Manufacturing Jobs', newJob.id, `Created manufacturing job ${newJob.jobNumber}`);
    api.post('/manufacturing-jobs/', newJob).catch((err) => console.warn('Failed to add mfg job:', err));
  };

  const updateManufacturingJob = (id: string, updates: Partial<ManufacturingJob>) => {
    setManufacturingJobs((prev) => {
      const updated = prev.map((j) => (j.id === id || j.jobNumber === id ? { ...j, ...updates } : j));
      try { localStorage.setItem('UMA_ERP_manufacturingJobs', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('UPDATE', 'Production', 'Manufacturing Jobs', id, `Updated manufacturing job ${id}`);
    const existing = (manufacturingJobs || []).find((j) => j && (j.id === id || j.jobNumber === id));
    if (existing) {
      api.patch(`/manufacturing-jobs/${existing.id || id}/`, updates).catch((err) => console.warn('Failed to update manufacturing job:', err));
    }
  };

  const addProductionPlan = (data: Omit<ProductionPlan, 'id' | 'createdAt'>) => {
    const planNumber = `PLAN-${new Date().getFullYear()}-${String(productionPlans.length + 1).padStart(3, '0')}`;
    const newPlan: ProductionPlan = {
      ...data,
      id: planNumber,
      planNumber,
      createdAt: new Date().toISOString().split('T')[0],
    };
    setProductionPlans((prev) => {
      const updated = [newPlan, ...prev];
      try { localStorage.setItem('UMA_ERP_productionPlans', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('CREATE', 'Production', 'Production Planning', newPlan.id, `Created production plan ${newPlan.planNumber} for Job ${newPlan.jobNumber}`);
    api.post('/production-plans/', newPlan).catch((err) => console.warn('Failed to add production plan:', err));
  };

  const addWorkOrder = (data: Omit<WorkOrder, 'id' | 'workOrderNumber' | 'createdAt'>) => {
    const workOrderNumber = `WO-${new Date().getFullYear()}-${String(workOrders.length + 1).padStart(3, '0')}-A`;
    const newWo: WorkOrder = {
      ...data,
      id: workOrderNumber,
      workOrderNumber,
      createdAt: new Date().toISOString().split('T')[0],
    };
    setWorkOrders((prev) => [newWo, ...prev]);
    if (newWo.jobNumber) {
      updateJobStatus(newWo.jobNumber, 'step-7', 'in_progress');
    }
    logAction('CREATE', 'Production', 'Work Orders', newWo.id, `Generated Work Order ${newWo.workOrderNumber} for ${newWo.jobNumber}`);
    sendNotification({
      title: `Work Order Generated: ${newWo.workOrderNumber}`,
      message: `Work Order created for Job ${newWo.jobNumber || 'Shop Floor'}.`,
      type: 'info',
      department: 'production',
      priority: 'normal',
      linkUrl: '/production/planning',
    });
    api.production.workOrders.create(newWo).then((res) => {
      if (res && res.id) {
        setWorkOrders((prev) => prev.map((w) => (w.id === workOrderNumber ? { ...w, ...res } : w)));
      }
    }).catch((err) => console.warn('Failed to sync work order to backend:', err));
  };

  const releaseWorkOrder = (id: string) => {
    const target = workOrders.find((w) => w.id === id || w.workOrderNumber === id);
    setWorkOrders((prev) => prev.map((w) => (w.id === id || w.workOrderNumber === id ? { ...w, status: 'Released' } : w)));
    logAction('UPDATE', 'Production', 'Work Orders', id, `Released Work Order ${id} to shop floor`);
    sendNotification({
      title: `Work Order Released: ${id}`,
      message: `Work Order ${id} has been released to the shop floor for active execution.`,
      type: 'info',
      department: 'production',
      priority: 'high',
      linkUrl: '/production/planning',
    });

    const payload = target ? { ...target, status: 'Released' } : { id, workOrderNumber: id, status: 'Released' };
    api.production.workOrders.release(id, payload).then((res: any) => {
      if (res && res.workOrder) {
        setWorkOrders((prev) => prev.map((w) => (w.id === id || w.workOrderNumber === id ? { ...w, ...res.workOrder, status: 'Released' } : w)));
      }
    }).catch(() => {
      // Fallback: also ensure record exists via create/patch
      api.production.workOrders.create(payload).catch((err: any) =>
        console.warn('Failed to update work order on backend:', err)
      );
    });
  };

  const addProductionOrder = (data: Omit<ProductionOrder, 'id' | 'productionOrderNumber' | 'createdAt'>) => {
    const productionOrderNumber = `PO-PROD-${new Date().getFullYear()}-${String(productionOrders.length + 1).padStart(3, '0')}`;
    const newPo: ProductionOrder = {
      ...data,
      id: productionOrderNumber,
      productionOrderNumber,
      createdAt: new Date().toISOString().split('T')[0],
    };
    setProductionOrders((prev) => [newPo, ...prev]);
    logAction('CREATE', 'Production', 'Production Orders', newPo.id, `Created Production Order ${newPo.productionOrderNumber}`);
    api.post('/production-orders/', newPo).catch((err) => console.warn('Failed to add production order:', err));
  };

  const addRoutingOperation = (op: Omit<RoutingOperation, 'id'>) => {
    const id = `OP-${(routingOperations.length + 1) * 10}`;
    const newOp: RoutingOperation = { ...op, id };
    setRoutingOperations((prev) => {
      const updated = [newOp, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_routingOperations', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'Production', 'Routing Operations', newOp.id, `Created Routing Operation ${newOp.operationName} (${newOp.operationNumber})`);
    api.production.routingOperations.create(newOp).catch((err) => console.warn('Failed to add routing operation:', err));
  };

  const addWorkCenter = (wc: Omit<WorkCenter, 'id'>) => {
    const id = `WC-${String(workCenters.length + 1).padStart(3, '0')}`;
    const newWc: WorkCenter = { ...wc, id };
    setWorkCenters((prev) => [newWc, ...prev]);
    logAction('CREATE', 'Production', 'Work Centers', newWc.id, `Created Work Center ${newWc.workCenterCode}`);
    api.post('/work-centers/', newWc).catch((err) => console.warn('Failed to add work center:', err));
  };

  const updateWorkCenter = (id: string, updates: Partial<WorkCenter>) => {
    setWorkCenters((prev) => prev.map((w) => (w.id === id || w.workCenterCode === id ? { ...w, ...updates } : w)));
    api.patch(`/work-centers/${id}/`, updates).catch((err) => console.warn('Failed to update work center:', err));
  };

  const addProductionSchedule = (sch: Omit<ProductionScheduleItem, 'id'>) => {
    const id = `SCH-${Date.now().toString().slice(-6)}`;
    const newSch: ProductionScheduleItem = { ...sch, id };
    setProductionSchedules((prev) => [newSch, ...prev]);
    api.production.schedules.create(newSch).catch((err) => console.warn('Failed to add production schedule:', err));
  };

  const recordProductionEntry = (data: Omit<ProductionEntry, 'id' | 'productionEntryNumber' | 'goodQuantity'>) => {
    const productionEntryNumber = (data as any).productionEntryNumber || `PENTRY-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
    const produced = Number(data.producedQuantity) || 0;
    const rejected = Number(data.rejectedQuantity) || 0;
    const scrap = Number(data.scrapQuantity) || 0;
    const goodQuantity = Math.max(0, produced - rejected - scrap);
    const newEntry: ProductionEntry = {
      ...data,
      id: (data as any).id || productionEntryNumber,
      productionEntryNumber,
      goodQuantity,
    };
    setProductionEntries((prev) => {
      const updated = [newEntry, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_productionEntries', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    // 1. Advance Work Order status to In Progress
    setWorkOrders((prev) =>
      prev.map((w) => {
        if (w.workOrderNumber === newEntry.workOrderNumber) {
          return {
            ...w,
            status: w.status === 'Completed' ? 'Completed' : 'In Progress',
          };
        }
        return w;
      })
    );

    // 2. Synchronize WIP Tracking Matrix
    setWipRecords((prev) => {
      const existingIdx = prev.findIndex((w) => w.workOrderNumber === newEntry.workOrderNumber);
      const matchedWo = workOrders.find((w) => w.workOrderNumber === newEntry.workOrderNumber);
      const totalOps = 6;
      let updatedWip: WIPRecord[];

      if (existingIdx >= 0) {
        const cur = prev[existingIdx];
        const nextCount = Math.min(totalOps, (cur.completedOperationsCount || 0) + 1);
        const updatedItem: WIPRecord = {
          ...cur,
          currentOperationName: newEntry.operationName,
          completedOperationsCount: nextCount,
          location: newEntry.workCenterName || cur.location,
          responsibleDepartment: newEntry.workCenterName || cur.responsibleDepartment,
          status: nextCount >= totalOps ? 'QC Pending' : 'In Progress',
        };
        updatedWip = prev.map((item, idx) => (idx === existingIdx ? updatedItem : item));
      } else {
        const newWip: WIPRecord = {
          id: `WIP-${newEntry.workOrderNumber}`,
          jobId: newEntry.jobId,
          jobNumber: newEntry.jobNumber || matchedWo?.jobNumber || '',
          workOrderNumber: newEntry.workOrderNumber,
          productionOrderNumber: newEntry.productionOrderNumber || 'PO-PROD-2026-001',
          currentOperationName: newEntry.operationName,
          completedOperationsCount: 1,
          totalOperationsCount: totalOps,
          wipQuantity: matchedWo?.productionQuantity || Number(newEntry.plannedQuantity) || 1,
          uom: matchedWo?.uom || 'Unit',
          location: newEntry.workCenterName || 'Fabrication Bay 01',
          responsibleDepartment: 'Fabrication & Welding Division',
          startDate: newEntry.entryDate,
          expectedCompletionDate: matchedWo?.plannedEndDate || new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
          delayDays: 0,
          status: 'In Progress',
        };
        updatedWip = [newWip, ...prev];
      }

      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_wipRecords', JSON.stringify(updatedWip)); } catch (_) {}
      }
      return updatedWip;
    });

    logAction('CREATE', 'Production', 'Production Entry', newEntry.id, `Recorded entry ${newEntry.productionEntryNumber}: Good Qty = ${goodQuantity} for ${newEntry.workOrderNumber}`);
    api.production.entries.create(newEntry).catch((err) => console.warn('Failed to record production entry:', err));
  };

  const updateProductionEntry = (id: string, updates: Partial<ProductionEntry>) => {
    setProductionEntries((prev) => {
      const updated = prev.map((entry) => {
        if (entry.id === id || entry.productionEntryNumber === id) {
          const produced = updates.producedQuantity !== undefined ? Number(updates.producedQuantity) : entry.producedQuantity;
          const rejected = updates.rejectedQuantity !== undefined ? Number(updates.rejectedQuantity) : entry.rejectedQuantity;
          const scrap = updates.scrapQuantity !== undefined ? Number(updates.scrapQuantity) : entry.scrapQuantity;
          const goodQuantity = Math.max(0, produced - rejected - scrap);
          return {
            ...entry,
            ...updates,
            goodQuantity,
          };
        }
        return entry;
      });
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_productionEntries', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'Production', 'Production Entry', id, `Updated production entry ${id}`);
    api.production.entries.update(id, updates).catch((err) => console.warn('Failed to update production entry:', err));
  };

  const deleteProductionEntry = (id: string) => {
    setProductionEntries((prev) => {
      const updated = prev.filter((entry) => entry.id !== id && entry.productionEntryNumber !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_productionEntries', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'Production', 'Production Entry', id, `Deleted production entry ${id}`);
    api.production.entries.delete(id).catch((err) => console.warn('Failed to delete production entry:', err));
  };

  const addProductionHold = (data: Omit<ProductionHold, 'id' | 'holdNumber'>) => {
    const holdNumber = `HLD-${new Date().getFullYear()}-${String(productionHolds.length + 1).padStart(3, '0')}`;
    const newHold: ProductionHold = { ...data, id: holdNumber, holdNumber };
    setProductionHolds((prev) => {
      const updated = [newHold, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_productionHolds', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'Production', 'Production Holds', newHold.id, `Placed Hold ${newHold.holdNumber} on ${newHold.workOrderNumber} due to ${newHold.reason}`);
    api.production.holds.create(newHold).catch((err) => console.warn('Failed to add production hold:', err));
  };

  const resumeProductionHold = (id: string, resumeDate: string) => {
    setProductionHolds((prev) => {
      const updated: ProductionHold[] = prev.map((h) => (h.id === id || h.holdNumber === id ? { ...h, status: 'Resumed' as const, resumeDate } : h));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_productionHolds', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'Production', 'Production Holds', id, `Resumed production hold ${id}`);
    api.production.holds.resume(id, resumeDate).catch((err) => console.warn('Failed to resume hold:', err));
  };

  const addReworkOrder = (data: Omit<ReworkOrder, 'id' | 'reworkNumber'>) => {
    const reworkNumber = `RWK-${new Date().getFullYear()}-${String(reworkOrders.length + 1).padStart(3, '0')}`;
    const newRework: ReworkOrder = { ...data, id: reworkNumber, reworkNumber };
    setReworkOrders((prev) => [newRework, ...prev]);
    logAction('CREATE', 'Production', 'Rework Orders', newRework.id, `Created Rework Order ${newRework.reworkNumber} for ${newRework.workOrderNumber}`);
    sendNotification({
      title: `Rework Order Raised: ${newRework.reworkNumber}`,
      message: `Rework needed for ${newRework.workOrderNumber}. Reason: ${(newRework as any).reason || (newRework as any).issueDescription || 'Defect reported'}`,
      type: 'warning',
      department: 'production',
      priority: 'high',
      linkUrl: '/production/rework',
    });
    api.production.reworkOrders.create(newRework).catch((err) => console.warn('Failed to add rework order:', err));
  };

  const addProductionScrap = (data: Omit<ProductionScrap, 'id' | 'scrapNumber'>) => {
    const scrapNumber = `PSCRAP-${new Date().getFullYear()}-${String(productionScraps.length + 1).padStart(3, '0')}`;
    const newScrap: ProductionScrap = { ...data, id: scrapNumber, scrapNumber };
    setProductionScraps((prev) => [newScrap, ...prev]);
    logAction('CREATE', 'Production', 'Production Scrap', newScrap.id, `Logged production scrap ${newScrap.scrapNumber} for ${newScrap.materialName}`);
    sendNotification({
      title: `Production Scrap Logged: ${newScrap.scrapNumber}`,
      message: `Scrap logged: ${newScrap.materialName} (${newScrap.quantity} ${newScrap.uom || 'Kg'}). Reason: ${newScrap.reason}`,
      type: 'warning',
      department: 'production',
      priority: 'normal',
      linkUrl: '/store/scrap',
    });
    api.production.scraps.create(newScrap).catch((err) => console.warn('Failed to add production scrap:', err));
  };

  const completeWorkOrder = (data: Omit<ProductionCompletion, 'id' | 'completionNumber'>) => {
    const completionNumber = `CMP-${new Date().getFullYear()}-${String(productionCompletions.length + 1).padStart(3, '0')}`;
    const newComp: ProductionCompletion = { ...data, id: completionNumber, completionNumber };
    setProductionCompletions((prev) => {
      const updated = [newComp, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_productionCompletions', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    sendNotification({
      title: `Work Order Completed: ${newComp.workOrderNumber}`,
      message: `Manufacturing finished for ${newComp.workOrderNumber}. Total completed: ${newComp.completedQuantity}`,
      type: 'success',
      department: 'production',
      priority: 'high',
      linkUrl: '/production/planning',
    });

    // 1. Update Work Order status to Completed
    setWorkOrders((prev) => prev.map((w) => (w.workOrderNumber === data.workOrderNumber ? { ...w, status: 'Completed' } : w)));

    // 2. Mark WIP as Completed & Cleared
    setWipRecords((prev) => {
      const updatedWip = prev.map((w) =>
        w.workOrderNumber === data.workOrderNumber
          ? { ...w, status: 'Completed' as any, completedOperationsCount: w.totalOperationsCount, currentOperationName: 'Completed & QC Cleared' }
          : w
      );
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_wipRecords', JSON.stringify(updatedWip)); } catch (_) {}
      }
      return updatedWip;
    });

    // 3. Update Job Traceability Steps
    if (data.jobNumber) {
      updateJobStatus(data.jobNumber, 'step-7', 'completed');
      updateJobStatus(data.jobNumber, 'step-8', 'in_progress');
    }

    logAction('CREATE', 'Production', 'Work Order Completion', newComp.id, `Completed & QC Cleared Work Order ${newComp.workOrderNumber}`);
    api.production.completions.create(newComp).catch((err) => console.warn('Failed to record production completion:', err));
  };

  const addFinishedGoods = (data: Omit<FinishedGoodsItem, 'id' | 'finishedGoodsNumber' | 'createdAt'>) => {
    // Idempotency check: prevent duplicate inwarding of same serial number
    if (data.serialNumber && finishedGoods.some((f) => f.serialNumber === data.serialNumber)) {
      console.warn(`Finished good with serial number ${data.serialNumber} already inwarded.`);
      return;
    }

    const finishedGoodsNumber = (data as any).finishedGoodsNumber || `FG-${new Date().getFullYear()}-${String(finishedGoods.length + 1).padStart(3, '0')}`;
    const newFg: FinishedGoodsItem = {
      ...data,
      id: (data as any).id || finishedGoodsNumber,
      finishedGoodsNumber,
      createdAt: new Date().toISOString().split('T')[0],
      status: data.status || 'Ready for Dispatch',
      qcStatus: data.qcStatus || 'QC Passed',
    };
    setFinishedGoods((prev) => {
      // Secondary check against prev array in case of rapid clicks
      if (data.serialNumber && prev.some((f) => f.serialNumber === data.serialNumber)) return prev;
      const updated = [newFg, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_finishedGoods', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'Production', 'Finished Goods', newFg.id, `Transferred ${newFg.productName} to Finished Goods Warehouse (${newFg.warehouseName})`);
    api.production.finishedGoods.create(newFg).catch((err) => console.warn('Failed to add finished goods:', err));
  };

  const updateFinishedGoods = (id: string, updates: Partial<FinishedGoodsItem>) => {
    setFinishedGoods((prev) => {
      const updated = prev.map((fg) => (fg.id === id || fg.finishedGoodsNumber === id ? { ...fg, ...updates } : fg));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_finishedGoods', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'Production', 'Finished Goods', id, `Updated Finished Goods ${id}`);
    api.production.finishedGoods.update(id, updates).catch((err) => console.warn('Failed to update finished goods:', err));
  };

  const deleteFinishedGoods = (id: string) => {
    setFinishedGoods((prev) => {
      const updated = prev.filter((fg) => fg.id !== id && fg.finishedGoodsNumber !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_finishedGoods', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'Production', 'Finished Goods', id, `Deleted Finished Goods record ${id}`);
    api.production.finishedGoods.delete(id).catch((err) => console.warn('Failed to delete finished goods:', err));
  };

  const addDispatchOrder = (data: Omit<DispatchOrder, 'id' | 'dispatchNumber' | 'createdAt'>) => {
    const dispatchNumber = (data as any).dispatchNumber || `DISP-${new Date().getFullYear()}-${String(dispatchOrders.length + 1).padStart(3, '0')}`;
    const newDisp: DispatchOrder = {
      ...data,
      id: (data as any).id || dispatchNumber,
      dispatchNumber,
      dispatchDate: data.dispatchDate || new Date().toISOString().split('T')[0],
      createdAt: new Date().toISOString().split('T')[0],
      status: data.status || 'Ready for Dispatch',
    };
    setDispatchOrders((prev) => {
      const updated = [newDisp, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_dispatchOrders', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    if (newDisp.finishedGoodsNumber) {
      updateFinishedGoods(newDisp.finishedGoodsNumber, { status: 'Dispatched' });
    }

    if (newDisp.jobNumber) {
      updateJobStatus(newDisp.jobNumber, 'step-8', 'completed');
      updateJobStatus(newDisp.jobNumber, 'step-9', 'in_progress');
    }

    logAction('CREATE', 'Production', 'Dispatch & Delivery Challan', newDisp.id, `Created Dispatch Note ${newDisp.dispatchNumber} for ${newDisp.customerName} (Vehicle: ${newDisp.vehicleNumber})`);
    sendNotification({
      title: `Dispatch Challan Issued: ${newDisp.dispatchNumber}`,
      message: `${newDisp.productName} for ${newDisp.customerName} cleared for dispatch via ${newDisp.transporterName} (${newDisp.vehicleNumber}).`,
      type: 'success',
      department: 'project',
      priority: 'high',
      linkUrl: `/production/dispatch`,
    });

    api.production.dispatch.create(newDisp).catch((err) => console.warn('Failed to sync dispatch order to backend:', err));
  };

  const updateDispatchOrder = (id: string, updates: Partial<DispatchOrder>) => {
    setDispatchOrders((prev) => {
      const updated = prev.map((disp) => (disp.id === id || disp.dispatchNumber === id ? { ...disp, ...updates } : disp));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_dispatchOrders', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'Production', 'Dispatch Order', id, `Updated Dispatch Record ${id}`);
    api.production.dispatch.update(id, updates).catch((err) => console.warn('Failed to update dispatch order:', err));
  };

  const deleteDispatchOrder = (id: string) => {
    setDispatchOrders((prev) => {
      const updated = prev.filter((disp) => disp.id !== id && disp.dispatchNumber !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_dispatchOrders', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'Production', 'Dispatch Order', id, `Deleted Dispatch Record ${id}`);
    api.production.dispatch.delete(id).catch((err) => console.warn('Failed to delete dispatch order:', err));
  };

  const markDispatchInTransit = (id: string) => {
    updateDispatchOrder(id, { status: 'In Transit' });
    api.production.dispatch.markDispatched(id).catch(() => {});
  };

  const markDispatchDelivered = (id: string) => {
    updateDispatchOrder(id, { status: 'Delivered to Site' });
    api.production.dispatch.markDelivered(id).catch(() => {});
  };

  // Traceability Modal Helpers
  const openJobModal = (jobNumber: string) => {
    const job = jobs.find((j) => j.jobNumber?.toLowerCase() === jobNumber?.toLowerCase());
    if (job) {
      setSelectedJobForModal(job);
    }
  };

  const closeJobModal = () => setSelectedJobForModal(null);

  const updateJobStatus = (jobNumber: string, stepId: string, status: 'completed' | 'in_progress' | 'pending') => {
    setJobs((prev) =>
      (prev || []).map((j) => {
        if (!j || j.jobNumber !== jobNumber) return j;
        const steps = Array.isArray(j.steps) ? j.steps : [];
        const updatedSteps = steps.map((s) => (s.id === stepId ? { ...s, status, completedAt: status === 'completed' ? new Date().toISOString().split('T')[0] : s.completedAt } : s));
        const completedCount = updatedSteps.filter((s) => s.status === 'completed').length;
        const progressPercent = Math.round((completedCount / (updatedSteps.length || 1)) * 100);
        return {
          ...j,
          steps: updatedSteps,
          progressPercent,
        };
      })
    );
    logAction('UPDATE', 'Job Traceability', 'Step Progress', jobNumber, `Step ${stepId} changed to ${status}`);
    const mfgJob = (manufacturingJobs || []).find(
      (m) => m && (m.id === jobNumber || m.jobNumber === jobNumber)
    );
    if (mfgJob) {
      api.patch(`/manufacturing-jobs/${mfgJob.id || jobNumber}/`, {
        status: status === 'completed' ? 'Completed' : status === 'in_progress' ? 'In Progress' : 'Pending',
      }).catch(() => {});
    }
  };

  const markNotificationRead = (id: string) => {
    setNotifications((prev) => {
      const updated = prev.map((n) => (n.id === id ? { ...n, isRead: true } : n));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_notifications', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    api.post(`/notifications/${id}/mark-read/`).catch(() => {});
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => {
      const updated = prev.map((n) => ({ ...n, isRead: true }));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_notifications', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    api.post('/notifications/mark-all-read/').catch(() => {});
  };

  const deleteNotification = (id: string) => {
    setNotifications((prev) => {
      const updated = prev.filter((n) => n.id !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_notifications', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    api.delete(`/notifications/${id}/`).catch(() => {});
  };

  const clearAllNotifications = () => {
    setNotifications([]);
    if (typeof window !== 'undefined') {
      try { localStorage.setItem('UMA_ERP_notifications', JSON.stringify([])); } catch (_) {}
    }
  };

  // Module 7 Handlers
  const closeFinancialYear = (id: string, closedBy: string) => {
    setFinancialYears((prev) => prev.map((fy) => (fy.id === id ? { ...fy, status: 'Closed', closedBy, closedAt: new Date().toISOString().split('T')[0] } : fy)));
    logAction('UPDATE', 'Accounting', 'Financial Year', id, `Closed Financial Year ${id} by ${closedBy}`);
    api.patch(`/financial-years/${id}/`, { status: 'Closed', closedBy, closedAt: new Date().toISOString().split('T')[0] }).catch((err) => console.warn('Failed to close FY on backend:', err));
  };

  const addChartOfAccount = (account: Omit<ChartOfAccount, 'id' | 'currentBalance'>) => {
    const id = `ACC-${String(chartOfAccounts.length + 1).padStart(3, '0')}`;
    const newAcc: ChartOfAccount = { ...account, id, currentBalance: account.openingBalance };
    setChartOfAccounts((prev) => [newAcc, ...prev]);
    logAction('CREATE', 'Accounting', 'Chart of Accounts', id, `Added Account ${account.accountCode} - ${account.accountName}`);
    api.post('/chart-of-accounts/', newAcc).catch((err) => console.warn('Failed to add COA:', err));
  };

  const addAccountGroup = (group: Omit<AccountGroup, 'id'>) => {
    const id = `AGRP-${String(accountGroups.length + 1).padStart(3, '0')}`;
    const newGrp: AccountGroup = { ...group, id };
    setAccountGroups((prev) => [newGrp, ...prev]);
    logAction('CREATE', 'Accounting', 'Account Groups', id, `Added Account Group ${group.groupName}`);
    const natureMap: Record<string, string> = {
      Asset: 'CurrentAssets',
      Liability: 'CurrentLiabilities',
      Income: 'IndirectIncome',
      Expense: 'IndirectExpense',
      Equity: 'Capital',
    };
    const nature = natureMap[String((group as any).nature || '')] || 'CurrentAssets';
    api.post('/accounting/account-groups/', { name: newGrp.groupName, nature }).catch((err) => saveFailed('Account group', err));
  };

  const addTaxMaster = (tax: Omit<TaxMaster, 'id'>) => {
    const id = `TAX-${String(taxMasters.length + 1).padStart(2, '0')}`;
    const newTax: TaxMaster = { ...tax, id };
    setTaxMasters((prev) => [newTax, ...prev]);
    logAction('CREATE', 'Accounting', 'Tax Master', id, `Added Tax ${tax.taxCode} (${tax.rate}%)`);
    api.post('/taxes/', newTax).catch((err) => console.warn('Failed to add tax:', err));
  };

  const addTDSMaster = (tds: Omit<TDSMaster, 'id'>) => {
    const id = `TDS-${String(tdsMasters.length + 1).padStart(2, '0')}`;
    const newTDS: TDSMaster = { ...tds, id };
    setTdsMasters((prev) => [newTDS, ...prev]);
    const taxName = newTDS.description || (newTDS as any).natureOfPayment || newTDS.sectionCode;
    const rate = newTDS.rate ?? newTDS.ratePercent ?? (newTDS as any).tdsRate ?? 0;
    api.post('/taxes/', { id: newTDS.id, taxCode: newTDS.sectionCode, taxName, rate, taxType: 'TDS' }).catch(() => {});
  };

  const addCostCenter = (cc: Omit<CostCenter, 'id'>) => {
    const id = `CC-${String(costCenters.length + 1).padStart(3, '0')}`;
    const newCC: CostCenter = { ...cc, id };
    setCostCenters((prev) => [newCC, ...prev]);
    logAction('CREATE', 'Accounting', 'Cost Centers', id, `Added Cost Center ${cc.costCenterCode}`);
    api.post('/cost-centers/', newCC).catch((err) => console.warn('Failed to add cost center:', err));
  };

  const addSalesInvoice = (inv: Omit<SalesInvoice, 'id' | 'invoiceNumber' | 'createdAt'>) => {
    const invoiceNumber = `SINV-2026-${String(salesInvoices.length + 1).padStart(4, '0')}`;
    const newInv: SalesInvoice = {
      ...inv,
      id: invoiceNumber,
      invoiceNumber,
      createdAt: new Date().toISOString().split('T')[0],
    };
    setSalesInvoices((prev) => [newInv, ...prev]);
    logAction('CREATE', 'Accounting', 'Sales Invoices', newInv.id, `Generated Sales Invoice ${newInv.invoiceNumber} for ₹${newInv.grandTotal?.toLocaleString()}`);
    sendNotification({
      title: `Sales Invoice Generated: ${newInv.invoiceNumber}`,
      message: `Tax invoice generated for ₹${Number(newInv.grandTotal || 0).toLocaleString('en-IN')}`,
      type: 'info',
      department: 'accounting',
      priority: 'normal',
      linkUrl: '/accounting/sales-invoices',
    });
    api.accounting.salesInvoices.create(newInv).catch((err) => saveFailed(`Sales invoice ${newInv.invoiceNumber || ''}`, err));
  };

  const approveSalesInvoice = (id: string) => {
    setSalesInvoices((prev) => {
      const updated = prev.map((inv) =>
        inv.id === id ||
        inv.invoiceNumber === id ||
        (inv as any).invoice_number === id ||
        String(inv.id).toLowerCase() === String(id).toLowerCase() ||
        String(inv.invoiceNumber).toLowerCase() === String(id).toLowerCase()
          ? { ...inv, status: 'Approved' }
          : inv
      );
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('UMA_ERP_salesInvoices', JSON.stringify(updated));
        } catch (_) {}
      }
      return updated;
    });
    setCentralApprovals((prev) =>
      prev.map((a) =>
        a.id === id || a.recordNumber === id || String(a.recordNumber).toLowerCase() === String(id).toLowerCase()
          ? { ...a, status: 'Approved' }
          : a
      )
    );
    logAction('APPROVE', 'Accounting', 'Sales Invoices', id, `Approved Sales Invoice ${id}`);
    api.accounting.salesInvoices.approve(id).catch((err) => {
      console.warn('Backend approve sales invoice failed:', err);
    });
  };

  const updateSalesInvoicePayment = (
    id: string,
    paymentData: { paymentStatus: 'Paid' | 'Partially Paid' | 'Unpaid'; paidAmount?: number; paymentMode?: string; referenceNumber?: string; paymentDate?: string },
    localOnly = false,   // true when a receipt was just saved: the server already applied it to the invoice
  ) => {
    setSalesInvoices((prev) => {
      const updated = prev.map((inv) =>
        inv.id === id ||
        inv.invoiceNumber === id ||
        (inv as any).invoice_number === id ||
        String(inv.id).toLowerCase() === String(id).toLowerCase() ||
        String(inv.invoiceNumber).toLowerCase() === String(id).toLowerCase()
          ? {
              ...inv,
              paymentStatus: paymentData.paymentStatus,
              paidAmount: paymentData.paidAmount !== undefined ? paymentData.paidAmount : (paymentData.paymentStatus === 'Paid' ? inv.grandTotal : inv.paidAmount || 0),
              dueAmount: paymentData.paymentStatus === 'Paid' ? 0 : (inv.grandTotal - (paymentData.paidAmount !== undefined ? paymentData.paidAmount : inv.paidAmount || 0)),
              paymentMode: paymentData.paymentMode || (inv as any).paymentMode,
              paymentReference: paymentData.referenceNumber || (inv as any).paymentReference,
              paymentDate: paymentData.paymentDate || new Date().toISOString().split('T')[0],
            }
          : inv
      );
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('UMA_ERP_salesInvoices', JSON.stringify(updated));
        } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'Accounting', 'Sales Invoices', id, `Updated payment status to ${paymentData.paymentStatus} for Sales Invoice ${id}`);
    if (localOnly) return;
    api.accounting.salesInvoices.update(id, paymentData).catch((err) => {
      console.warn('Backend update sales invoice payment failed:', err);
    });
  };

  const addPurchaseInvoice = (inv: Omit<PurchaseInvoice, 'id' | 'invoiceNumber' | 'createdAt'> | PurchaseInvoice) => {
    const nextNum = String(purchaseInvoices.length + 1).padStart(4, '0');
    const invoiceNumber = (inv as any).invoiceNumber || `PBILL-2026-${nextNum}`;
    const paid = Number(inv.paidAmount || 0);
    const grand = Number(inv.grandTotal || 0);
    const outstanding = (inv as any).outstandingAmount !== undefined ? Number((inv as any).outstandingAmount) : Math.max(0, grand - paid);
    const paymentStatus: 'Paid' | 'Partially Paid' | 'Unpaid' = inv.paymentStatus || (paid >= grand && grand > 0 ? 'Paid' : paid > 0 ? 'Partially Paid' : 'Unpaid');

    const newInv: PurchaseInvoice = {
      ...inv,
      id: (inv as any).id || invoiceNumber,
      invoiceNumber,
      paidAmount: paid,
      outstandingAmount: outstanding,
      paymentStatus,
      createdAt: (inv as any).createdAt || new Date().toISOString().split('T')[0],
    };

    setPurchaseInvoices((prev) => {
      const updated = [newInv, ...prev.filter(x => x.id !== newInv.id && x.invoiceNumber !== newInv.invoiceNumber)];
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('UMA_ERP_purchaseInvoices', JSON.stringify(updated));
        } catch (_) {}
      }
      return updated;
    });

    logAction('CREATE', 'Purchase', 'Purchase Bills', newInv.id, `Created Purchase Bill ${newInv.invoiceNumber} for ₹${newInv.grandTotal?.toLocaleString()}`);
    api.purchase.bills.create(newInv).catch(() => {
      api.accounting.purchaseInvoices.create(newInv).catch((err) => saveFailed(`Purchase invoice ${newInv.invoiceNumber || ''}`, err));
    });
  };

  const deletePurchaseInvoice = (id: string) => {
    setPurchaseInvoices((prev) => {
      const updated = prev.filter(
        (inv) =>
          inv.id !== id &&
          inv.invoiceNumber !== id &&
          (inv as any).invoice_number !== id &&
          String(inv.id).toLowerCase() !== String(id).toLowerCase() &&
          String(inv.invoiceNumber).toLowerCase() !== String(id).toLowerCase()
      );
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('UMA_ERP_purchaseInvoices', JSON.stringify(updated));
        } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'Purchase', 'Purchase Bills', id, `Deleted Purchase Bill ${id}`);
    api.purchase.bills.delete(id).catch(() => {
      (api.accounting.purchaseInvoices as any).delete?.(id)?.catch((err: any) => console.warn('Failed to delete purchase invoice on backend:', err));
    });
  };

  const postPurchaseInvoice = (id: string) => {
    setPurchaseInvoices((prev) => {
      const updated = prev.map((inv) =>
        inv.id === id ||
        inv.invoiceNumber === id ||
        (inv as any).invoice_number === id ||
        String(inv.id).toLowerCase() === String(id).toLowerCase() ||
        String(inv.invoiceNumber).toLowerCase() === String(id).toLowerCase()
          ? { ...inv, status: 'Posted' }
          : inv
      );
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('UMA_ERP_purchaseInvoices', JSON.stringify(updated));
        } catch (_) {}
      }
      return updated;
    });
    setCentralApprovals((prev) =>
      prev.map((a) =>
        a.id === id || a.recordNumber === id || String(a.recordNumber).toLowerCase() === String(id).toLowerCase()
          ? { ...a, status: 'Approved' }
          : a
      )
    );
    logAction('APPROVE', 'Accounting', 'Purchase Invoices', id, `Posted Purchase Invoice ${id} to Ledger`);
    api.accounting.purchaseInvoices.post(id).catch((err) => console.warn('Failed to post purchase invoice:', err));
  };

  const updatePurchaseInvoicePayment = (id: string, paymentData: {
    paymentStatus?: 'Paid' | 'Partially Paid' | 'Unpaid';
    paidAmount?: number;
    paymentMode?: string;
    referenceNumber?: string;
    paymentDate?: string;
    bankName?: string;
    notes?: string;
  }, localOnly = false) => {
    setPurchaseInvoices((prev) => {
      const updated: PurchaseInvoice[] = prev.map((inv) => {
        if (
          inv.id === id ||
          inv.invoiceNumber === id ||
          (inv as any).invoice_number === id ||
          (inv as any).vendorInvoiceNumber === id ||
          String(inv.id).toLowerCase() === String(id).toLowerCase() ||
          String(inv.invoiceNumber).toLowerCase() === String(id).toLowerCase() ||
          String((inv as any).vendorInvoiceNumber || '').toLowerCase() === String(id).toLowerCase()
        ) {
          const newPaid = paymentData.paidAmount !== undefined ? paymentData.paidAmount : (paymentData.paymentStatus === 'Paid' ? inv.grandTotal : inv.paidAmount || 0);
          const grand = Number(inv.grandTotal || 0);
          const newOutstanding = Math.max(0, grand - newPaid);
          const computedStatus: 'Paid' | 'Partially Paid' | 'Unpaid' = paymentData.paymentStatus || (newOutstanding <= 0 ? 'Paid' : newPaid > 0 ? 'Partially Paid' : 'Unpaid');

          return {
            ...inv,
            paymentStatus: computedStatus,
            paidAmount: newPaid,
            outstandingAmount: newOutstanding,
            paymentMode: paymentData.paymentMode || (inv as any).paymentMode,
            paymentReference: paymentData.referenceNumber || (inv as any).paymentReference,
            paymentDate: paymentData.paymentDate || new Date().toISOString().split('T')[0],
            bankName: paymentData.bankName || (inv as any).bankName,
            paymentNotes: paymentData.notes || (inv as any).paymentNotes,
          };
        }
        return inv;
      });
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('UMA_ERP_purchaseInvoices', JSON.stringify(updated));
        } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'Purchase', 'Purchase Bills', id, `Recorded payment for Purchase Bill ${id} - Paid: ₹${paymentData.paidAmount || 0}, Status: ${paymentData.paymentStatus}`);
    
    // Attempt backend sync (not when a supplier payment was just saved: the server already applied it)
    if (localOnly) return;
    if (paymentData.paidAmount !== undefined) {
      api.purchase.bills.recordPayment(id, {
        amount: paymentData.paidAmount,
        paymentMode: paymentData.paymentMode,
        referenceNumber: paymentData.referenceNumber,
        bankName: paymentData.bankName,
        remarks: paymentData.notes,
      }).catch(() => {
        api.accounting.purchaseInvoices.update(id, paymentData).catch((err: any) => {
          console.warn('Backend update purchase invoice payment failed:', err);
        });
      });
    } else {
      api.accounting.purchaseInvoices.update(id, paymentData).catch((err: any) => {
        console.warn('Backend update purchase invoice payment failed:', err);
      });
    }
  };

  const addCreditNote = (cn: Omit<CreditNote, 'id' | 'creditNoteNumber'>) => {
    const creditNoteNumber = `CN-2026-${String(creditNotes.length + 1).padStart(3, '0')}`;
    const newCN: CreditNote = { ...cn, id: creditNoteNumber, creditNoteNumber };
    setCreditNotes((prev) => {
      const updated = [newCN, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_creditNotes', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'Accounting', 'Credit Notes', newCN.id, `Issued Credit Note ${newCN.creditNoteNumber} for ₹${newCN.totalAmount?.toLocaleString()}`);
    // Sync to PythonAnywhere backend
    api.accounting.creditNotes.create(newCN).catch((err) => saveFailed('Credit note', err));
  };

  const updateCreditNote = (id: string, cn: Partial<CreditNote>) => {
    setCreditNotes((prev) => {
      const updated = prev.map((c) => (c.id === id ? { ...c, ...cn } : c));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_creditNotes', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    api.accounting.creditNotes.update(id, cn).catch((err) => console.warn('Failed to update credit note on backend:', err));
  };

  const deleteCreditNote = (id: string) => {
    setCreditNotes((prev) => {
      const updated = prev.filter((c) => c.id !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_creditNotes', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'Accounting', 'Credit Notes', id, `Deleted Credit Note ${id}`);
    api.accounting.creditNotes.delete(id).catch((err) => console.warn('Failed to delete credit note on backend:', err));
  };

  const addDebitNote = (dn: Omit<DebitNote, 'id' | 'debitNoteNumber'>) => {
    const debitNoteNumber = `DN-2026-${String(debitNotes.length + 1).padStart(3, '0')}`;
    const newDN: DebitNote = { ...dn, id: debitNoteNumber, debitNoteNumber };
    setDebitNotes((prev) => {
      const updated = [newDN, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_debitNotes', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'Accounting', 'Debit Notes', newDN.id, `Issued Debit Note ${newDN.debitNoteNumber} for ₹${newDN.totalAmount?.toLocaleString()}`);
    // Sync to PythonAnywhere backend
    api.accounting.debitNotes.create(newDN).catch((err) => saveFailed('Debit note', err));
  };

  const updateDebitNote = (id: string, dn: Partial<DebitNote>) => {
    setDebitNotes((prev) => {
      const updated = prev.map((d) => (d.id === id ? { ...d, ...dn } : d));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_debitNotes', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    api.accounting.debitNotes.update(id, dn).catch((err) => console.warn('Failed to update debit note on backend:', err));
  };

  const deleteDebitNote = (id: string) => {
    setDebitNotes((prev) => {
      const updated = prev.filter((d) => d.id !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_debitNotes', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'Accounting', 'Debit Notes', id, `Deleted Debit Note ${id}`);
    api.accounting.debitNotes.delete(id).catch((err) => console.warn('Failed to delete debit note on backend:', err));
  };

  const addCustomerReceipt = (rec: Omit<CustomerReceipt, 'id' | 'receiptNumber'>) => {
    const receiptNumber = `RCT-2026-${String(customerReceipts.length + 1).padStart(4, '0')}`;
    const newRec: CustomerReceipt = { ...rec, id: receiptNumber, receiptNumber };
    setCustomerReceipts((prev) => {
      const updated = [newRec, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_customerReceipts', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    // Update Sales Invoice payment status and balance
    if (newRec.salesInvoiceNumber && newRec.salesInvoiceNumber !== 'Direct Advance Payment' && newRec.salesInvoiceNumber !== 'Direct Payment') {
      const matchedInv = salesInvoices.find(
        (inv) =>
          inv.invoiceNumber === newRec.salesInvoiceNumber ||
          inv.id === newRec.salesInvoiceNumber ||
          (inv as any).invoice_number === newRec.salesInvoiceNumber
      );
      if (matchedInv) {
        const currentPaid = Number(matchedInv.paidAmount ?? (matchedInv as any).paid_amount ?? 0);
        const total = Number(matchedInv.grandTotal ?? (matchedInv as any).grand_total ?? 0);
        const recAmt = Number(newRec.amountPaid ?? newRec.amount ?? 0);
        const newPaid = currentPaid + recAmt;
        const newStatus = newPaid >= total ? 'Paid' : 'Partially Paid';
        updateSalesInvoicePayment(matchedInv.id || matchedInv.invoiceNumber, {
          paymentStatus: newStatus,
          paidAmount: newPaid,
          paymentMode: String(newRec.paymentMode),
          referenceNumber: newRec.referenceNumber,
          paymentDate: newRec.receiptDate || new Date().toISOString().split('T')[0],
        }, true);   // the receipt itself updates the invoice on the server (sending both counted the money twice)
      }
    }

    // Update target Bank/Cash Account balance (+ Credit/Deposit)
    const recAmt = Number(newRec.amountPaid ?? newRec.amount ?? 0);
    if (recAmt > 0 && newRec.bankAccountId) {
      setBankAccounts((prev) => {
        const updated = prev.map((b) =>
          b.id === newRec.bankAccountId || b.bankName === newRec.bankName
            ? { ...b, currentBalance: Number(b.currentBalance || 0) + recAmt }
            : b
        );
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_bankAccounts', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });
    }

    logAction('CREATE', 'Accounting', 'Customer Receipts', newRec.id, `Recorded Receipt ${newRec.receiptNumber} from ${newRec.customerName} (₹${(newRec.amountPaid ?? 0)?.toLocaleString()})`);
    sendNotification({
      title: `Payment Received: ${newRec.receiptNumber}`,
      message: `Received ₹${Number(newRec.amountPaid ?? newRec.amount ?? 0).toLocaleString('en-IN')} from ${newRec.customerName} via ${newRec.paymentMode}.`,
      type: 'success',
      department: 'accounting',
      priority: 'high',
      linkUrl: '/accounting/receipts',
    });
    api.accounting.customerReceipts.create(newRec).catch((err) => saveFailed('Customer receipt', err));
  };

  const deleteCustomerReceipt = (id: string) => {
    let deletedRec: CustomerReceipt | undefined;
    setCustomerReceipts((prev) => {
      deletedRec = prev.find((r) => r.id === id || r.receiptNumber === id);
      const updated = prev.filter((r) => r.id !== id && r.receiptNumber !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_customerReceipts', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    if (deletedRec) {
      const recAmt = Number(deletedRec.amountPaid ?? deletedRec.amount ?? 0);
      // Revert bank balance (- credit)
      if (recAmt > 0 && deletedRec.bankAccountId) {
        setBankAccounts((prev) => {
          const updated = prev.map((b) =>
            b.id === deletedRec!.bankAccountId || b.bankName === deletedRec!.bankName
              ? { ...b, currentBalance: Math.max(0, Number(b.currentBalance || 0) - recAmt) }
              : b
          );
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_bankAccounts', JSON.stringify(updated)); } catch (_) {}
          }
          return updated;
        });
      }
      // Revert sales invoice payment
      if (deletedRec.salesInvoiceNumber && deletedRec.salesInvoiceNumber !== 'Direct Receipt') {
        const matchedInv = salesInvoices.find(
          (inv) =>
            inv.invoiceNumber === deletedRec!.salesInvoiceNumber ||
            inv.id === deletedRec!.salesInvoiceNumber
        );
        if (matchedInv) {
          const currentPaid = Number(matchedInv.paidAmount ?? (matchedInv as any).paid_amount ?? 0);
          const newPaid = Math.max(0, currentPaid - recAmt);
          const total = Number(matchedInv.grandTotal ?? (matchedInv as any).grand_total ?? 0);
          const newStatus = newPaid <= 0 ? 'Unpaid' : newPaid >= total ? 'Paid' : 'Partially Paid';
          updateSalesInvoicePayment(matchedInv.id || matchedInv.invoiceNumber, {
            paymentStatus: newStatus,
            paidAmount: newPaid,
          });
        }
      }
    }
    logAction('DELETE', 'Accounting', 'Customer Receipts', id, `Deleted Receipt ${id}`);
    api.accounting.customerReceipts.delete(id).catch((err) => console.warn('Failed to delete customer receipt on backend:', err));
  };

  const addSupplierPayment = (pay: Omit<SupplierPayment, 'id' | 'paymentNumber'>) => {
    const paymentNumber = `PAY-2026-${String(supplierPayments.length + 1).padStart(4, '0')}`;
    const newPay: SupplierPayment = { ...pay, id: paymentNumber, paymentNumber };
    setSupplierPayments((prev) => {
      const updated = [newPay, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_supplierPayments', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    // Update Purchase Invoice payment status and balance
    const payAmt = Number(newPay.amountPaid ?? newPay.amount ?? 0) + Number((newPay as any).tdsAmount || 0);   // cash + TDS withheld settle the bill
    if (newPay.purchaseInvoiceNumber && newPay.purchaseInvoiceNumber !== 'Direct Payment') {
      const matchedInv = purchaseInvoices.find(
        (inv) =>
          inv.invoiceNumber === newPay.purchaseInvoiceNumber ||
          inv.id === newPay.purchaseInvoiceNumber ||
          (inv as any).invoice_number === newPay.purchaseInvoiceNumber
      );
      if (matchedInv) {
        const currentPaid = Number(matchedInv.paidAmount ?? (matchedInv as any).paid_amount ?? 0);
        const total = Number(matchedInv.grandTotal ?? (matchedInv as any).grand_total ?? 0);
        const newPaid = currentPaid + payAmt;
        const newStatus = newPaid >= total ? 'Paid' : 'Partially Paid';
        updatePurchaseInvoicePayment(matchedInv.id || matchedInv.invoiceNumber, {
          paymentStatus: newStatus,
          paidAmount: newPaid,
          paymentMode: String(newPay.paymentMode),
          referenceNumber: newPay.referenceNumber,
          paymentDate: newPay.paymentDate || new Date().toISOString().split('T')[0],
        }, true);
      }
    }

    // Update paying Bank/Cash Account balance (- actual cash outflow only; TDS goes to TDS Payable, not out of the bank)
    const cashOutflow = Number(newPay.amountPaid ?? newPay.amount ?? 0);
    if (cashOutflow > 0 && newPay.bankAccountId) {
      setBankAccounts((prev) => {
        const updated = prev.map((b) =>
          b.id === newPay.bankAccountId || b.bankName === newPay.bankName
            ? { ...b, currentBalance: Math.max(0, Number(b.currentBalance || 0) - cashOutflow) }
            : b
        );
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_bankAccounts', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });
    }

    logAction('CREATE', 'Accounting', 'Supplier Payments', newPay.id, `Recorded Payment ${newPay.paymentNumber} to ${newPay.supplierName} (₹${cashOutflow.toLocaleString('en-IN')})`);
    sendNotification({
      title: `Supplier Payment Disbursed: ${newPay.paymentNumber}`,
      message: `Disbursed ₹${cashOutflow.toLocaleString('en-IN')} to ${newPay.supplierName} via ${newPay.paymentMode}.`,
      type: 'info',
      department: 'accounting',
      priority: 'normal',
      linkUrl: '/accounting/payments',
    });
    api.accounting.supplierPayments.create(newPay).then(() => {
      // Refresh purchase invoices from server so Paid/Partially Paid & Due match backend recomputation
      api.accounting.purchaseInvoices.list().then((invs) => {
        if (Array.isArray(invs) && invs.length > 0) {
          setPurchaseInvoices(invs);
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_purchaseInvoices', JSON.stringify(invs)); } catch (_) {}
          }
        }
      }).catch(() => {});
    }).catch((err) => saveFailed('Supplier payment', err));
  };

  const deleteSupplierPayment = (id: string) => {
    let deletedPay: SupplierPayment | undefined;
    setSupplierPayments((prev) => {
      deletedPay = prev.find((p) => p.id === id || p.paymentNumber === id);
      const updated = prev.filter((p) => p.id !== id && p.paymentNumber !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_supplierPayments', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    if (deletedPay) {
      const payAmt = Number(deletedPay.amountPaid ?? deletedPay.amount ?? 0);
      // Revert bank balance (+ refund)
      if (payAmt > 0 && deletedPay.bankAccountId) {
        setBankAccounts((prev) => {
          const updated = prev.map((b) =>
            b.id === deletedPay!.bankAccountId || b.bankName === deletedPay!.bankName
              ? { ...b, currentBalance: Number(b.currentBalance || 0) + payAmt }
              : b
          );
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_bankAccounts', JSON.stringify(updated)); } catch (_) {}
          }
          return updated;
        });
      }
      // Revert purchase invoice payment
      if (deletedPay.purchaseInvoiceNumber && deletedPay.purchaseInvoiceNumber !== 'Direct Payment') {
        const matchedInv = purchaseInvoices.find(
          (inv) =>
            inv.invoiceNumber === deletedPay!.purchaseInvoiceNumber ||
            inv.id === deletedPay!.purchaseInvoiceNumber
        );
        if (matchedInv && updatePurchaseInvoicePayment) {
          const currentPaid = Number(matchedInv.paidAmount ?? (matchedInv as any).paid_amount ?? 0);
          const newPaid = Math.max(0, currentPaid - payAmt);
          const total = Number(matchedInv.grandTotal ?? (matchedInv as any).grand_total ?? 0);
          const newStatus = newPaid <= 0 ? 'Unpaid' : newPaid >= total ? 'Paid' : 'Partially Paid';
          updatePurchaseInvoicePayment(matchedInv.id || matchedInv.invoiceNumber, {
            paymentStatus: newStatus,
            paidAmount: newPaid,
          });
        }
      }
    }
    logAction('DELETE', 'Accounting', 'Supplier Payments', id, `Deleted Supplier Payment ${id}`);
    api.accounting.supplierPayments.delete(id).catch((err) => console.warn('Failed to delete supplier payment on backend:', err));
  };

  const addJournalEntry = (jv: Omit<JournalEntry, 'id' | 'journalNumber'>) => {
    const journalNumber = `JV-2026-${String(journalEntries.length + 1).padStart(4, '0')}`;
    const newJV: JournalEntry = { ...jv, id: journalNumber, journalNumber };
    setJournalEntries((prev) => {
      const updated = [newJV, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_journalEntries', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'Accounting', 'Journal Entries', newJV.id, `Created JV ${newJV.journalNumber}: Debit ₹${newJV.totalDebit?.toLocaleString()} = Credit ₹${newJV.totalCredit?.toLocaleString()}`);
    // Sync to PythonAnywhere backend
    api.accounting.journalEntries.create(newJV).catch((err) => saveFailed('Journal entry', err));
  };

  const deleteJournalEntry = (id: string) => {
    setJournalEntries((prev) => {
      const updated = prev.filter((j) => j.id !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_journalEntries', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'Accounting', 'Journal Entries', id, `Deleted JV ${id}`);
    api.accounting.journalEntries.delete(id).catch((err) => console.warn('Failed to delete journal entry on backend:', err));
  };

  const addContraEntry = (contra: Omit<ContraEntry, 'id' | 'contraNumber'>) => {
    const contraNumber = `CNT-2026-${String(contraEntries.length + 1).padStart(3, '0')}`;
    const newContra: ContraEntry = { ...contra, id: contraNumber, contraNumber };
    setContraEntries((prev) => {
      const updated = [newContra, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_contraEntries', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    // Update balances of fromAccount (-amount) and toAccount (+amount)
    const contraAmt = Number(newContra.amount || 0);
    if (contraAmt > 0) {
      setBankAccounts((prev) => {
        const updated = prev.map((b) => {
          if (b.id === newContra.fromAccountId || b.bankName === newContra.fromAccountName) {
            return { ...b, currentBalance: Number(b.currentBalance || 0) - contraAmt };
          }
          if (b.id === newContra.toAccountId || b.bankName === newContra.toAccountName) {
            return { ...b, currentBalance: Number(b.currentBalance || 0) + contraAmt };
          }
          return b;
        });
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_bankAccounts', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });
    }

    logAction('CREATE', 'Accounting', 'Contra Entries', newContra.id, `Created Contra ${newContra.contraNumber} for ₹${newContra.amount?.toLocaleString()}`);
    api.accounting.contraEntries.create(newContra).catch((err) => saveFailed('Contra voucher', err));
  };

  const deleteContraEntry = (id: string) => {
    let deletedContra: ContraEntry | undefined;
    setContraEntries((prev) => {
      deletedContra = prev.find((c) => c.id === id || c.contraNumber === id);
      const updated = prev.filter((c) => c.id !== id && c.contraNumber !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_contraEntries', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    if (deletedContra) {
      const contraAmt = Number(deletedContra.amount || 0);
      if (contraAmt > 0) {
        setBankAccounts((prev) => {
          const updated = prev.map((b) => {
            if (b.id === deletedContra!.fromAccountId || b.bankName === deletedContra!.fromAccountName) {
              return { ...b, currentBalance: Number(b.currentBalance || 0) + contraAmt };
            }
            if (b.id === deletedContra!.toAccountId || b.bankName === deletedContra!.toAccountName) {
              return { ...b, currentBalance: Math.max(0, Number(b.currentBalance || 0) - contraAmt) };
            }
            return b;
          });
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_bankAccounts', JSON.stringify(updated)); } catch (_) {}
          }
          return updated;
        });
      }
    }
    logAction('DELETE', 'Accounting', 'Contra Entries', id, `Deleted Contra Entry ${id}`);
    api.accounting.contraEntries.delete(id).catch((err) => console.warn('Failed to delete contra entry on backend:', err));
  };

  const addExpenseEntry = (exp: Omit<ExpenseEntry, 'id' | 'expenseNumber'>) => {
    const expenseNumber = `EXP-2026-${String(expenseEntries.length + 1).padStart(4, '0')}`;
    const newExp: ExpenseEntry = { ...exp, id: expenseNumber, expenseNumber };
    setExpenseEntries((prev) => {
      const updated = [newExp, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_expenseEntries', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'Accounting', 'Expense Entries', newExp.id, `Logged Expense ${newExp.expenseNumber} for ₹${(newExp.grandTotal || newExp.totalAmount || newExp.amount || 0)?.toLocaleString()}`);
    api.accounting.expenses.create(newExp).then((res) => {
      if (res && res.id) {
        setExpenseEntries((prev) => prev.map((e) => (e.id === expenseNumber ? { ...e, ...res } : e)));
      }
    }).catch((err) => console.warn('Failed to sync expense entry to backend:', err));
  };

  const updateExpenseEntry = (id: string, exp: Partial<ExpenseEntry>) => {
    setExpenseEntries((prev) => {
      const updated = prev.map((e) => (e.id === id || e.expenseNumber === id ? { ...e, ...exp } : e));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_expenseEntries', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    api.accounting.expenses.update(id, exp).catch((err) => console.warn('Failed to update expense on backend:', err));
  };

  const deleteExpenseEntry = (id: string) => {
    setExpenseEntries((prev) => {
      const updated = prev.filter((e) => e.id !== id && e.expenseNumber !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_expenseEntries', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'Accounting', 'Expense Entries', id, `Deleted Expense Entry ${id}`);
    api.accounting.expenses.delete(id).catch((err) => console.warn('Failed to delete expense entry on backend:', err));
  };

  const approveExpenseEntry = (id: string, approvedBy: string) => {
    let expAmt = 0;
    let expPaymentMode = '';
    setExpenseEntries((prev) => {
      const updated = prev.map((exp) => {
        if (exp.id === id || exp.expenseNumber === id) {
          expAmt = Number(exp.grandTotal ?? exp.totalAmount ?? exp.amount ?? 0);
          expPaymentMode = exp.paymentMode || 'Bank_Transfer';
          return { ...exp, status: 'Approved' as const, approvedBy };
        }
        return exp;
      });
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_expenseEntries', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    // Deduct approved expense amount from bank/cash account
    if (expAmt > 0) {
      setBankAccounts((prev) => {
        if (!prev || prev.length === 0) return prev;
        const isCash = expPaymentMode?.toLowerCase().includes('cash');
        let deducted = false;
        const updated = prev.map((b) => {
          if (!deducted) {
            const matchCash = isCash && ((b as any).accountType === 'Cash' || b.bankName?.toLowerCase().includes('cash'));
            const matchBank = !isCash && ((b as any).accountType !== 'Cash' || !b.bankName?.toLowerCase().includes('cash'));
            if (matchCash || matchBank) {
              deducted = true;
              return { ...b, currentBalance: Math.max(0, Number(b.currentBalance || 0) - expAmt) };
            }
          }
          return b;
        });
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('UMA_ERP_bankAccounts', JSON.stringify(updated)); } catch (_) {}
        }
        return updated;
      });
    }

    logAction('APPROVE', 'Accounting', 'Expense Entries', id, `Approved Expense Entry ${id} by ${approvedBy}`);
    api.accounting.expenses.approve(id, approvedBy).catch((err) => console.warn('Failed to approve expense on backend:', err));
  };

  const addBankAccount = (bank: Omit<BankAccount, 'id' | 'currentBalance'>) => {
    // Pick next free numeric BANK-NN instead of length + 1 to avoid PK collisions after deletions
    const usedNums = bankAccounts
      .map((b) => String(b.id || '').match(/^BANK-(\d+)$/i))
      .filter((m): m is RegExpMatchArray => Boolean(m))
      .map((m) => Number(m[1]));
    const nextNum = usedNums.length ? Math.max(...usedNums) + 1 : 1;
    const id = `BANK-${String(nextNum).padStart(2, '0')}`;
    const openBal = Number(bank.openingBalance) || 0;
    const accNum = String(bank.accountNumber || '').trim() || (String(bank.accountType || '').toLowerCase() === 'cash' ? 'CASH' : '');
    const newBank: BankAccount = { ...bank, id, accountNumber: accNum, openingBalance: openBal, currentBalance: openBal };
    const before = bankAccounts;
    setBankAccounts((prev) => {
      const updated = [newBank, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_bankAccounts', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'Accounting', 'Cash & Bank', id, `Added Bank Account ${bank.bankName} - ${accNum}`);
    api.accounting.bankAccounts.create(newBank).then((res) => {
      if (res && res.id) {
        setBankAccounts((prev) => {
          const updated = prev.map((b) => (b.id === id ? { ...b, ...res } : b));
          if (typeof window !== 'undefined') {
            try { localStorage.setItem('UMA_ERP_bankAccounts', JSON.stringify(updated)); } catch (_) {}
          }
          return updated;
        });
      }
    }).catch((err) => {
      setBankAccounts(before);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_bankAccounts', JSON.stringify(before)); } catch (_) {}
      }
      saveFailed('Bank account', err);
    });
  };

  const updateBankAccount = (id: string, bankData: Partial<BankAccount>) => {
    setBankAccounts((prev) => {
      const updated = prev.map((b) => (b.id === id ? { ...b, ...bankData } : b));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_bankAccounts', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'Accounting', 'Cash & Bank', id, `Updated Bank Account ${id}`);
    api.accounting.bankAccounts.update(id, bankData).catch((err) => console.warn('Failed to update bank account on backend:', err));
  };

  const deleteBankAccount = (id: string) => {
    setBankAccounts((prev) => {
      const updated = prev.filter((b) => b.id !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_bankAccounts', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'Accounting', 'Cash & Bank', id, `Deleted Bank Account ${id}`);
    api.accounting.bankAccounts.delete(id).catch((err) => console.warn('Failed to delete bank account on backend:', err));
  };

  const reconcileBankTransaction = (transactionId: string, matchedErpDocNumber: string) => {
    const docRef = String(matchedErpDocNumber || '').trim();
    if (!docRef) return;
    setBankTransactions((prev) => prev.map((tx) => (tx.id === transactionId ? { ...tx, isReconciled: true, matchedErpDocNumber: docRef, reconciliationStatus: 'Reconciled' } : tx)));
    logAction('UPDATE', 'Accounting', 'Bank Reconciliation', transactionId, `Reconciled bank transaction ${transactionId} with ERP Doc ${docRef}`);
    toast.success(`Matched with ${docRef}`, 'Bank transaction marked reconciled (local session only — server bank feed storage not yet configured).');
  };

  const addFixedAsset = (asset: Omit<FixedAsset, 'id'>) => {
    const id = `AST-${String(fixedAssets.length + 1).padStart(3, '0')}`;
    const newAsset: FixedAsset = { ...asset, id };
    setFixedAssets((prev) => {
      const updated = [newAsset, ...prev];
      try { localStorage.setItem('UMA_ERP_fixedAssets', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('CREATE', 'Accounting', 'Fixed Assets', id, `Registered Fixed Asset ${asset.assetCode} - ${asset.assetName}`);
    api.post('/fixed-assets/', newAsset).catch((err) => console.warn('Failed to save fixed asset to DB:', err));
  };

  const updateFixedAsset = (id: string, asset: Partial<FixedAsset>) => {
    setFixedAssets((prev) => {
      const updated = prev.map((a) => (a.id === id || a.assetCode === id ? { ...a, ...asset } : a));
      try { localStorage.setItem('UMA_ERP_fixedAssets', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('UPDATE', 'Accounting', 'Fixed Assets', id, `Updated Fixed Asset ${id}`);
    api.patch(`/fixed-assets/${id}/`, asset).catch((err) => console.warn('Failed to update fixed asset in DB:', err));
  };

  const deleteFixedAsset = (id: string) => {
    setFixedAssets((prev) => {
      const updated = prev.filter((a) => a.id !== id && a.assetCode !== id);
      try { localStorage.setItem('UMA_ERP_fixedAssets', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('DELETE', 'Accounting', 'Fixed Assets', id, `Deleted Fixed Asset ${id}`);
    api.delete(`/fixed-assets/${id}/`).catch((err) => console.warn('Failed to delete fixed asset from DB:', err));
  };

  const runDepreciation = (assetId: string, period: string, amount: number): boolean => {
    const asset = fixedAssets.find((a) => a.id === assetId || a.assetCode === assetId);
    const amt = Number(amount) || 0;
    if (!asset || amt <= 0) return false;
    const purchase = Number(asset.purchaseCost ?? 0);
    const prevAccum = Number(asset.accumulatedDepreciation ?? 0);
    const currentBook = Math.max(
      0,
      asset.currentBookValue !== undefined && asset.currentBookValue !== null
        ? Number(asset.currentBookValue)
        : purchase - prevAccum
    );
    if (currentBook <= 0) {
      toast.warning('Fully Depreciated', `${asset.assetName} already has remaining book value ₹0.`);
      return false;
    }
    if (amt > currentBook) {
      toast.warning('Amount Exceeds Book Value', `Depreciation (₹${amt.toLocaleString('en-IN')}) cannot exceed remaining book value (₹${currentBook.toLocaleString('en-IN')}).`);
      return false;
    }
    const newAccum = prevAccum + amt;
    const newBook = Math.max(0, currentBook - amt);
    const entry: DepreciationEntry = {
      id: `DEP-${Date.now().toString().slice(-6)}`,
      assetId: asset.id,
      period,
      depreciationDate: new Date().toISOString().split('T')[0],
      amount: amt,
      accumulatedDepreciationAfter: newAccum,
      bookValueAfter: newBook,
      journalEntryNumber: `JV-DEP-${Date.now().toString().slice(-4)}`,
    };
    setDepreciationEntries((prev) => {
      const updated = [entry, ...prev];
      try { localStorage.setItem('UMA_ERP_depreciationEntries', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    setFixedAssets((prev) => {
      const updated = prev.map((a) =>
        a.id === asset.id
          ? {
              ...a,
              accumulatedDepreciation: newAccum,
              currentBookValue: newBook,
            }
          : a
      );
      try { localStorage.setItem('UMA_ERP_fixedAssets', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    api.patch(`/fixed-assets/${asset.id}/`, {
      accumulatedDepreciation: newAccum,
      accumulated_depreciation: newAccum,
      currentBookValue: newBook,
      current_book_value: newBook,
    }).catch((err) => saveFailed('Fixed asset depreciation', err));
    logAction('CREATE', 'Accounting', 'Depreciation', asset.id, `Ran Depreciation of ₹${amt.toLocaleString()} for ${period}`);
    api.post('/journal-entries/', {
      entryNumber: entry.journalEntryNumber,
      date: entry.depreciationDate,
      referenceType: 'Depreciation',
      referenceNumber: asset.id,
      narration: `Depreciation for ${period} on Asset ${asset.id}`,
      debitAccount: 'Depreciation Expense',
      creditAccount: 'Accumulated Depreciation',
      amount: amt,
      totalAmount: amt,
    }).catch(() => {});
    return true;
  };

  // Module 8 Maintenance & Services State
  const [internalAssets, setInternalAssets] = useState<InternalAsset[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_internalAssets');
        if (stored) {
          const p = JSON.parse(stored);
          if (Array.isArray(p)) return p;
        }
      } catch (_) {}
    }
    return [];
  });

  const [customerMachines, setCustomerMachines] = useState<CustomerMachine[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_customerMachines');
        if (stored) {
          const p = JSON.parse(stored);
          if (Array.isArray(p)) return p;
        }
      } catch (_) {}
    }
    return [];
  });

  const DEFAULT_SERVICE_REQUESTS: ServiceRequest[] = [];

  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_serviceRequests');
        if (stored) {
          const p = JSON.parse(stored);
          if (Array.isArray(p) && p.length > 0) return p;
        }
      } catch (_) {}
    }
    return DEFAULT_SERVICE_REQUESTS;
  });

  const [breakdowns, setBreakdowns] = useState<BreakdownRecord[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_breakdowns');
        if (stored) {
          const p = JSON.parse(stored);
          if (Array.isArray(p)) return p;
        }
      } catch (_) {}
    }
    return [];
  });

  const [preventivePlans, setPreventivePlans] = useState<PreventiveMaintenancePlan[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_preventivePlans');
        if (stored) {
          const p = JSON.parse(stored);
          if (Array.isArray(p)) return p;
        }
      } catch (_) {}
    }
    return [];
  });

  const [servicePlanningItems, setServicePlanningItems] = useState<ServicePlanningItem[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_servicePlanningItems');
        if (stored) {
          const p = JSON.parse(stored);
          if (Array.isArray(p)) return p;
        }
      } catch (_) {}
    }
    return [];
  });

  const [serviceVisits, setServiceVisits] = useState<ServiceVisit[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_serviceVisits');
        if (stored) {
          const p = JSON.parse(stored);
          if (Array.isArray(p)) return p;
        }
      } catch (_) {}
    }
    return [];
  });

  const [serviceWorkOrders, setServiceWorkOrders] = useState<ServiceWorkOrder[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_serviceWorkOrders');
        if (stored) {
          const p = JSON.parse(stored);
          if (Array.isArray(p)) return p;
        }
      } catch (_) {}
    }
    return [];
  });

  const [servicePartIssues, setServicePartIssues] = useState<ServicePartIssue[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_servicePartIssues');
        if (stored) {
          const p = JSON.parse(stored);
          if (Array.isArray(p)) return p;
        }
      } catch (_) {}
    }
    return [];
  });

  const [servicePartReturns, setServicePartReturns] = useState<ServicePartReturn[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_servicePartReturns');
        if (stored) {
          const p = JSON.parse(stored);
          if (Array.isArray(p)) return p;
        }
      } catch (_) {}
    }
    return [];
  });

  const [serviceReports, setServiceReports] = useState<ServiceReport[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_serviceReports');
        if (stored) {
          const p = JSON.parse(stored);
          if (Array.isArray(p)) return p;
        }
      } catch (_) {}
    }
    return [];
  });

  const [warranties, setWarranties] = useState<WarrantyRecord[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_warranties');
        if (stored) {
          const p = JSON.parse(stored);
          if (Array.isArray(p)) return p;
        }
      } catch (_) {}
    }
    return [];
  });

  const [amcContracts, setAmcContracts] = useState<AMCContract[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_amcContracts');
        if (stored) {
          const p = JSON.parse(stored);
          if (Array.isArray(p)) return p;
        }
      } catch (_) {}
    }
    return [];
  });

  const [serviceContracts, setServiceContracts] = useState<ServiceContract[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_serviceContracts');
        if (stored) {
          const p = JSON.parse(stored);
          if (Array.isArray(p)) return p;
        }
      } catch (_) {}
    }
    return [];
  });

  const [downtimeRecords, setDowntimeRecords] = useState<DowntimeRecord[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_downtimeRecords');
        if (stored) {
          const p = JSON.parse(stored);
          if (Array.isArray(p)) return p;
        }
      } catch (_) {}
    }
    return [];
  });

  const [maintenanceCosts, setMaintenanceCosts] = useState<MaintenanceCostRecord[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_maintenanceCosts');
        if (stored) {
          const p = JSON.parse(stored);
          if (Array.isArray(p)) return p;
        }
      } catch (_) {}
    }
    return [];
  });

  const [checklistTemplates, setChecklistTemplates] = useState<ServiceChecklistTemplate[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_checklistTemplates');
        if (stored) {
          const p = JSON.parse(stored);
          if (Array.isArray(p)) return p;
        }
      } catch (_) {}
    }
    return [];
  });

  const [technicians, setTechnicians] = useState<TechnicianProfile[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_technicians');
        if (stored) {
          const p = JSON.parse(stored);
          if (Array.isArray(p)) return p;
        }
      } catch (_) {}
    }
    return [];
  });

  const addInternalAsset = (asset: Omit<InternalAsset, 'id'>) => {
    const newId = `AST-${100 + internalAssets.length + 1}`;
    const newAsset: InternalAsset = { ...asset, id: newId };
    setInternalAssets((prev) => {
      const updated = [newAsset, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_internalAssets', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'maintenance', 'assets', newId, `Created asset ${newAsset.assetName}`);
    api.post('/internal-assets/', newAsset).catch((err) => console.warn('Failed to add internal asset:', err));
  };

  const updateInternalAsset = (id: string, assetData: Partial<InternalAsset>) => {
    setInternalAssets((prev) => {
      const updated = prev.map((a) => (a.id === id ? { ...a, ...assetData } : a));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_internalAssets', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'maintenance', 'assets', id, `Updated asset ${id}`);
    api.patch(`/internal-assets/${id}/`, assetData).catch((err) => console.warn('Failed to update internal asset:', err));
  };

  const addCustomerMachine = (cm: Omit<CustomerMachine, 'id'>) => {
    const newId = `CM-2026-00${customerMachines.length + 1}`;
    const newMachine: CustomerMachine = { ...cm, id: newId };
    setCustomerMachines((prev) => {
      const updated = [newMachine, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_customerMachines', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'maintenance', 'customer-machines', newId, `Registered customer machine ${newMachine.machineName}`);
    api.post('/customer-machines/', newMachine).catch((err) => console.warn('Failed to add customer machine:', err));
  };

  const updateCustomerMachine = (id: string, cmData: Partial<CustomerMachine>) => {
    setCustomerMachines((prev) => {
      const updated = prev.map((m) => (m.id === id ? { ...m, ...cmData } : m));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_customerMachines', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'maintenance', 'customer-machines', id, `Updated customer machine ${id}`);
    api.patch(`/customer-machines/${id}/`, cmData).catch((err) => console.warn('Failed to update customer machine:', err));
  };

  const addServiceRequest = (sr: Omit<ServiceRequest, 'id' | 'requestNumber' | 'requestDate' | 'createdAt'>): ServiceRequest => {
    const reqNo = `SR-2026-00${serviceRequests.length + 1}`;
    const newSr: ServiceRequest = {
      ...sr,
      id: reqNo,
      requestNumber: reqNo,
      requestDate: new Date().toISOString().split('T')[0],
      createdAt: new Date().toISOString(),
    };
    setServiceRequests((prev) => {
      const updated = [newSr, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_serviceRequests', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'maintenance', 'service-requests', reqNo, `Created service request ${reqNo}`);
    sendNotification({
      title: 'New Service Request Logged',
      message: `Service request ${reqNo} created for ${newSr.customerName}`,
      type: 'info',
      department: 'maintenance',
      priority: newSr.priority === 'Critical' ? 'high' : 'normal',
    });
    api.maintenance.serviceRequests.create(newSr).catch((err) => console.warn('Failed to add service request:', err));
    return newSr;
  };

  const updateServiceRequestStatus = (id: string, status: ServiceRequestStatus, assignedTechId?: string, assignedTechName?: string) => {
    setServiceRequests((prev) => {
      const updated = prev.map((sr) => {
        if (sr.id === id || sr.requestNumber === id) {
          return {
            ...sr,
            status,
            ...(assignedTechId ? { assignedTechnicianId: assignedTechId, assignedTechnicianName: assignedTechName } : {}),
            ...(status === 'Closed' || status === 'Resolved' ? { closedAt: new Date().toISOString() } : {}),
          };
        }
        return sr;
      });
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_serviceRequests', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'maintenance', 'service-requests', id, `Updated SR status to ${status}`);
    api.patch(`/service-requests/${id}/`, {
      status,
      ...(assignedTechId ? { assignedTechnicianId: assignedTechId, assignedTechnicianName: assignedTechName } : {}),
      ...(status === 'Closed' || status === 'Resolved' ? { closedAt: new Date().toISOString() } : {}),
    }).catch((err) => console.warn('Failed to update SR status on backend:', err));
  };

  const updateServiceRequest = (id: string, updates: Partial<ServiceRequest>) => {
    setServiceRequests((prev) => {
      const updated = prev.map((sr) => (sr.id === id || sr.requestNumber === id ? { ...sr, ...updates } : sr));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_serviceRequests', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'maintenance', 'service-requests', id, `Updated service request ${id}`);
    api.patch(`/service-requests/${id}/`, updates).catch((err) => console.warn('Failed to update service request:', err));
  };

  const deleteServiceRequest = (id: string) => {
    setServiceRequests((prev) => {
      const updated = prev.filter((sr) => sr.id !== id && sr.requestNumber !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_serviceRequests', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'maintenance', 'service-requests', id, `Deleted service request ${id}`);
    api.delete(`/service-requests/${id}/`).catch((err) => console.warn('Failed to delete service request:', err));
  };

  const addBreakdown = (bd: Omit<BreakdownRecord, 'id' | 'breakdownNumber'>) => {
    const bdNo = `BD-2026-00${breakdowns.length + 1}`;
    const newBd: BreakdownRecord = { ...bd, id: bdNo, breakdownNumber: bdNo };
    setBreakdowns((prev) => {
      const updated = [newBd, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_breakdowns', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'maintenance', 'breakdowns', bdNo, `Reported breakdown ${bdNo} on ${newBd.assetName}`);
    if (newBd.severity === 'Critical') {
      sendNotification({
        title: 'CRITICAL BREAKDOWN ALERT',
        message: `Critical breakdown ${bdNo} reported on ${newBd.assetName}`,
        type: 'alert',
        department: 'maintenance',
        priority: 'high',
      });
    }
    api.post('/breakdowns/', newBd).catch((err) => console.warn('Failed to add breakdown:', err));
  };

  const updateBreakdownStatus = (id: string, status: BreakdownRecord['status'], remarks?: string) => {
    setBreakdowns((prev) => {
      const updated = prev.map((bd) => (bd.id === id || bd.breakdownNumber === id ? { ...bd, status, ...(remarks ? { remarks } : {}) } : bd));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_breakdowns', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'maintenance', 'breakdowns', id, `Updated breakdown status to ${status}`);
    api.patch(`/breakdowns/${id}/`, { status, ...(remarks ? { remarks } : {}) }).catch((err) => console.warn('Failed to update breakdown status:', err));
  };

  const addPreventivePlan = (plan: Omit<PreventiveMaintenancePlan, 'id' | 'planNumber'>) => {
    const planNo = `PM-PLAN-00${preventivePlans.length + 1}`;
    const newPlan: PreventiveMaintenancePlan = { ...plan, id: planNo, planNumber: planNo };
    setPreventivePlans((prev) => {
      const updated = [newPlan, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_preventivePlans', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'maintenance', 'preventive', planNo, `Created PM plan ${planNo}`);
    api.post('/pm-plans/', newPlan).catch((err) => console.warn('Failed to add PM plan:', err));
  };

  const addServiceVisit = (visit: Omit<ServiceVisit, 'id' | 'visitNumber'>) => {
    const vNo = `VISIT-2026-00${serviceVisits.length + 1}`;
    const newVisit: ServiceVisit = { ...visit, id: vNo, visitNumber: vNo };
    setServiceVisits((prev) => {
      const updated = [newVisit, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_serviceVisits', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'maintenance', 'service-visits', vNo, `Created service visit ${vNo}`);
    api.post('/service-visits/', newVisit).catch((err) => console.warn('Failed to add service visit:', err));
  };

  const updateServiceVisitStatus = (id: string, status: ServiceVisitStatus) => {
    setServiceVisits((prev) => {
      const updated = prev.map((v) => (v.id === id || v.visitNumber === id ? { ...v, status } : v));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_serviceVisits', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'maintenance', 'service-visits', id, `Updated visit status to ${status}`);
    api.patch(`/service-visits/${id}/`, { status }).catch((err) => console.warn('Failed to update service visit status:', err));
  };

  const addServiceWorkOrder = (swo: Omit<ServiceWorkOrder, 'id' | 'workOrderNumber'>) => {
    const swoNo = (swo as any).workOrderNumber || `SWO-2026-${Date.now().toString().slice(-4)}`;
    const newSwo: ServiceWorkOrder = { ...swo, id: (swo as any).id || swoNo, workOrderNumber: swoNo };
    setServiceWorkOrders((prev) => {
      const updated = [newSwo, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_serviceWorkOrders', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'maintenance', 'work-orders', swoNo, `Created service work order ${swoNo}`);
    api.maintenance.serviceWorkOrders.create(newSwo).catch((err) => console.warn('Failed to add service work order:', err));
  };

  const updateWorkOrderStatus = (id: string, status: WorkOrderStatus) => {
    setServiceWorkOrders((prev) => {
      const updated = prev.map((swo) => (swo.id === id || swo.workOrderNumber === id ? { ...swo, status } : swo));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_serviceWorkOrders', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'maintenance', 'work-orders', id, `Updated work order status to ${status}`);
    api.maintenance.serviceWorkOrders.update(id, { status }).catch((err) => console.warn('Failed to update work order status:', err));
  };

  const addServicePartIssue = (issue: Omit<ServicePartIssue, 'id' | 'issueNumber' | 'createdAt'>) => {
    const issueNo = `SPI-2026-00${servicePartIssues.length + 1}`;
    const newIssue: ServicePartIssue = {
      ...issue,
      id: issueNo,
      issueNumber: issueNo,
      createdAt: new Date().toISOString(),
    };
    setServicePartIssues((prev) => {
      const updated = [newIssue, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_servicePartIssues', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'maintenance', 'parts-issue', issueNo, `Created service part issue ${issueNo}`);
    api.maintenance.servicePartIssues.create(newIssue).catch((err) => console.warn('Failed to add service part issue:', err));
  };

  const addServicePartReturn = (ret: Omit<ServicePartReturn, 'id' | 'returnNumber'>) => {
    const retNo = `SPR-2026-00${servicePartReturns.length + 1}`;
    const newRet: ServicePartReturn = { ...ret, id: retNo, returnNumber: retNo };
    setServicePartReturns((prev) => {
      const updated = [newRet, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_servicePartReturns', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'maintenance', 'parts-return', retNo, `Created service part return ${retNo}`);
    api.maintenance.servicePartReturns.create(newRet).catch((err) => console.warn('Failed to add service part return:', err));
  };

  const addServiceReport = (rep: Omit<ServiceReport, 'id' | 'reportNumber'>) => {
    const repNo = `SREP-2026-00${serviceReports.length + 1}`;
    const newRep: ServiceReport = { ...rep, id: repNo, reportNumber: repNo };
    setServiceReports((prev) => {
      const updated = [newRep, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_serviceReports', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'maintenance', 'service-reports', repNo, `Created service report ${repNo}`);
    api.maintenance.serviceReports.create(newRep).catch((err) => console.warn('Failed to add service report:', err));
  };

  const addAMCContract = (amc: Omit<AMCContract, 'id' | 'amcNumber'>) => {
    const amcNo = `AMC-2026-00${amcContracts.length + 1}`;
    const newAmc: AMCContract = { ...amc, id: amcNo, amcNumber: amcNo };
    setAmcContracts((prev) => {
      const updated = [newAmc, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_amcContracts', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'maintenance', 'amc', amcNo, `Created AMC ${amcNo}`);
    api.post('/amc-contracts/', newAmc).catch((err) => console.warn('Failed to add AMC contract:', err));
  };

  const addDowntimeRecord = (dt: Omit<DowntimeRecord, 'id' | 'downtimeNumber'>) => {
    const dtNo = `DT-2026-00${downtimeRecords.length + 1}`;
    const newDt: DowntimeRecord = { ...dt, id: dtNo, downtimeNumber: dtNo };
    setDowntimeRecords((prev) => {
      const updated = [newDt, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_downtimeRecords', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'maintenance', 'downtime', dtNo, `Logged downtime ${dtNo} for ${newDt.machineName}`);
    api.post('/downtime-records/', newDt).catch((err) => console.warn('Failed to add downtime record on backend:', err));
  };

  const addMaintenanceCost = (mc: Omit<MaintenanceCostRecord, 'id'>) => {
    const newId = `MC-2026-00${maintenanceCosts.length + 1}`;
    const newCost: MaintenanceCostRecord = { ...mc, id: newId };
    setMaintenanceCosts((prev) => [newCost, ...prev]);
    logAction('CREATE', 'maintenance', 'costs', newId, `Recorded maintenance cost ${newId}`);
    const machineDesc = newCost.machineName || (newCost as any).assetName || newId;
    const costAmount = Number(newCost.totalCost || (newCost as any).amount || 0);
    api.post('/expenses/', {
      category: 'Maintenance',
      description: `Maintenance Cost for ${machineDesc}`,
      amount: costAmount,
      paymentMode: 'Direct',
      referenceNumber: newId,
    }).catch(() => {});
  };

  // Module 9 HR & Payroll State
  const [designations, setDesignations] = useState<Designation[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_designations');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return mockDesignations;
  });
  const [employeeDocuments, setEmployeeDocuments] = useState<EmployeeDocumentItem[]>(mockEmployeeDocuments);
  const [employeeOnboardings, setEmployeeOnboardings] = useState<EmployeeOnboardingItem[]>(mockEmployeeOnboardings);
  const [employeeTransfers, setEmployeeTransfers] = useState<EmployeeTransferItem[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_employeeTransfers');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [employeePromotions, setEmployeePromotions] = useState<EmployeePromotionItem[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_employeePromotions');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [employeeExits, setEmployeeExits] = useState<EmployeeExitItem[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_employeeExits');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [fullAndFinalSettlements, setFullAndFinalSettlements] = useState<FullAndFinalSettlementItem[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_fullAndFinalSettlements');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [shiftMasters, setShiftMasters] = useState<ShiftMaster[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_shiftMasters');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return mockShifts;
  });
  const [shiftRosters, setShiftRosters] = useState<ShiftRosterItem[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_shiftRosters');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [holidays, setHolidays] = useState<HolidayItem[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_holidays');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return mockHolidays;
  });
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_leaveTypes');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return mockLeaveTypes;
  });
  const [leaveBalances] = useState<LeaveBalance[]>(mockLeaveBalances);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('UMA_ERP_leaveRequests');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [wfhRequests, setWFHRequests] = useState<WFHRequest[]>(mockWFHRequests);
  const [missedPunchRequests, setMissedPunchRequests] = useState<MissedPunchRequest[]>(mockMissedPunchRequests);
  const [attendanceRegularizations, setAttendanceRegularizations] = useState<AttendanceRegularization[]>(mockRegularizationRequests);
  const [overtimeRecords, setOvertimeRecords] = useState<OvertimeRecord[]>(mockOvertimeRecords);
  const [earlyCheckoutRequests, setEarlyCheckoutRequests] = useState<EarlyCheckoutRequest[]>(mockEarlyCheckoutRequests);
  const [salaryComponents, setSalaryComponents] = useState<SalaryComponent[]>(mockSalaryComponents);
  const [salaryStructures, setSalaryStructures] = useState<SalaryStructure[]>(mockSalaryStructures);
  const [payrollRecords, setPayrollRecords] = useState<PayrollRecord[]>(mockPayrollRecords);
  const [employeeAdvanceLoans, setEmployeeAdvanceLoans] = useState<EmployeeAdvanceLoan[]>(mockEmployeeAdvances);
  const [reimbursementExpenses, setReimbursementExpenses] = useState<ReimbursementExpense[]>(mockReimbursements);
  const [kpiMasters, setKPIMasters] = useState<KPIMaster[]>(mockKPIMasters);
  const [employeeAppraisals, setEmployeeAppraisals] = useState<EmployeeAppraisal[]>(mockEmployeeAppraisals);
  const [trainingPrograms, setTrainingPrograms] = useState<TrainingProgram[]>(mockTrainingPrograms);
  const [jobPositions, setJobPositions] = useState<JobPosition[]>(mockJobPositions);
  const [candidateProfiles, setCandidateProfiles] = useState<CandidateProfile[]>(mockCandidateProfiles);
  const [interviewRecords, setInterviewRecords] = useState<InterviewRecord[]>(mockInterviewRecords);
  const [offerLetters, setOfferLetters] = useState<OfferLetter[]>(mockOfferLetters);

  // Module 9 HR Handlers
  const addDesignation = (desg: Omit<Designation, 'id'>) => {
    const rawCode = (desg.designationCode || '').trim();
    const newId = rawCode ? `DESG-${rawCode.replace(/[^A-Za-z0-9]/g, '').slice(0, 8)}` : `DESG-0${designations.length + 1}`;
    const newDesg: Designation = { ...desg, id: newId };
    setDesignations((prev) => {
      const updated = [newDesg, ...prev.filter((d) => d.id !== newId)];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_designations', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'hr', 'designations', newId, `Created Designation ${desg.designationName}`);
    api.post('/designations/', newDesg).catch((err) => console.warn('Failed to add designation on backend:', err));
  };

  const updateDesignation = (id: string, desg: Partial<Designation>) => {
    setDesignations((prev) => {
      const updated = prev.map((d) => (d.id === id ? { ...d, ...desg } : d));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_designations', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'hr', 'designations', id, `Updated Designation`);
    api.patch(`/designations/${id}/`, desg).catch((err) => console.warn('Failed to update designation on backend:', err));
  };

  const addEmployeeDocument = (doc: Omit<EmployeeDocumentItem, 'id'>) => {
    const newId = `DOC-${Date.now().toString(36).toUpperCase()}`;
    const newDoc = { ...doc, id: newId };
    setEmployeeDocuments((prev) => {
      const updated = [newDoc, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_employeeDocuments', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'hr', 'employee-documents', newId, `Uploaded document ${newDoc.documentType} for ${doc.employeeName}`);
    api.post('/employee-documents/', { ...newDoc, issueDate: newDoc.issueDate || null, expiryDate: newDoc.expiryDate || null })
      .catch((err) => {
        setEmployeeDocuments((prev) => prev.filter((d) => d.id !== newId));
        saveFailed('Document', err);
      });
  };

  const deleteEmployeeDocument = (id: string) => {
    setEmployeeDocuments((prev) => {
      const updated = prev.filter((d) => d.id !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_employeeDocuments', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'hr', 'employee-documents', id, `Deleted document ${id}`);
    api.delete(`/employee-documents/${id}/`).catch((err) => console.warn('Failed to delete document:', err));
  };
  const updateEmployeeDocumentStatus = (id: string, status: 'Verified' | 'Pending' | 'Rejected', verifiedBy?: string, remarks?: string) => {
    setEmployeeDocuments((prev) =>
      prev.map((d) =>
        d.id === id
          ? {
              ...d,
              verificationStatus: status,
              verifiedBy: verifiedBy || d.verifiedBy,
              verifiedDate: new Date().toISOString().split('T')[0],
              remarks: remarks || d.remarks,
            }
          : d
      )
    );
    logAction('UPDATE', 'hr', 'employee-documents', id, `Updated document verification status to ${status}`);
    api.patch(`/employee-documents/${id}/`, {
      verificationStatus: status,
      ...(verifiedBy ? { verifiedBy } : {}),
      verifiedDate: new Date().toISOString().split('T')[0],
      ...(remarks ? { remarks } : {}),
    }).catch((err) => console.warn('Failed to save document status on backend:', err));
  };

  const addEmployeeOnboarding = (onb: Omit<EmployeeOnboardingItem, 'id'>) => {
    const newId = `ONB-2026-0${employeeOnboardings.length + 1}`;
    const newOnb: EmployeeOnboardingItem = { ...onb, id: newId };
    setEmployeeOnboardings((prev) => {
      const updated = [newOnb, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_employeeOnboardings', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'hr', 'employee-onboarding', newId, `Created onboarding for ${onb.candidateName}`);
    api.hr.onboardings.create(newOnb).then((res) => {
      if (res && res.id) {
        setEmployeeOnboardings((prev) => prev.map((o) => (o.id === newId ? { ...o, ...res } : o)));
      }
    }).catch((err) => console.warn('Failed to sync onboarding to backend:', err));
  };

  const updateEmployeeOnboardingStatus = (id: string, status: EmployeeOnboardingItem['status']) => {
    setEmployeeOnboardings((prev) => {
      const updated = prev.map((o) => (o.id === id ? { ...o, status } : o));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_employeeOnboardings', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'hr', 'employee-onboarding', id, `Updated onboarding status to ${status}`);
    if (status === 'Completed') {
      api.hr.onboardings.complete(id).catch((err) => console.warn('Failed to complete onboarding on backend:', err));
    } else {
      api.hr.onboardings.update(id, { status }).catch((err) => console.warn('Failed to update onboarding status on backend:', err));
    }
  };

  const deleteEmployeeOnboarding = (id: string) => {
    setEmployeeOnboardings((prev) => {
      const updated = prev.filter((o) => o.id !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_employeeOnboardings', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'hr', 'employee-onboarding', id, `Deleted onboarding ${id}`);
    api.hr.onboardings.delete(id).catch((err) => console.warn('Failed to delete onboarding on backend:', err));
  };

  const toggleOnboardingChecklistTask = (onboardingId: string, taskIndex: number) => {
    setEmployeeOnboardings((prev) => {
      const updated = prev.map((o) => {
        if (o.id !== onboardingId) return o;
        const newChecklist = [...o.onboardingChecklist];
        if (newChecklist[taskIndex]) {
          newChecklist[taskIndex] = {
            ...newChecklist[taskIndex],
            completed: !newChecklist[taskIndex].completed,
          };
        }
        return { ...o, onboardingChecklist: newChecklist };
      });
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_employeeOnboardings', JSON.stringify(updated)); } catch (_) {}
      }
      const target = updated.find((o) => o.id === onboardingId);
      if (target) {
        api.hr.onboardings.update(onboardingId, { onboardingChecklist: target.onboardingChecklist }).catch((err) =>
          console.warn('Failed to update onboarding checklist:', err)
        );
      }
      return updated;
    });
  };

  const addEmployeeTransfer = (trn: Omit<EmployeeTransferItem, 'id'>) => {
    const newId = `TRN-2026-0${employeeTransfers.length + 1}`;
    const newTrn: EmployeeTransferItem = { ...trn, id: newId };
    setEmployeeTransfers((prev) => {
      const updated = [newTrn, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_employeeTransfers', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'hr', 'employee-transfers', newId, `Transferred ${trn.employeeName} to ${trn.toDepartment}`);
    api.post('/employee-transfers/', newTrn).catch((err) => console.warn('Failed to sync transfer to backend:', err));
  };

  const updateEmployeeTransfer = (id: string, trn: Partial<EmployeeTransferItem>) => {
    setEmployeeTransfers((prev) => {
      const updated = prev.map((t) => (t.id === id ? { ...t, ...trn } : t));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_employeeTransfers', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'hr', 'employee-transfers', id, `Updated transfer order ${id}`);
    api.patch(`/employee-transfers/${id}/`, trn).catch((err) => console.warn('Failed to update transfer on backend:', err));
  };

  const deleteEmployeeTransfer = (id: string) => {
    setEmployeeTransfers((prev) => {
      const updated = prev.filter((t) => t.id !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_employeeTransfers', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'hr', 'employee-transfers', id, `Deleted transfer order ${id}`);
    api.delete(`/employee-transfers/${id}/`).catch((err) => console.warn('Failed to delete transfer on backend:', err));
  };

  const addEmployeePromotion = (prm: Omit<EmployeePromotionItem, 'id'>) => {
    const newId = `PRM-2026-0${employeePromotions.length + 1}`;
    const newPrm: EmployeePromotionItem = { ...prm, id: newId };
    setEmployeePromotions((prev) => {
      const updated = [newPrm, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_employeePromotions', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'hr', 'employee-promotions', newId, `Promoted ${prm.employeeName} to ${prm.newDesignation}`);
    api.post('/employee-promotions/', newPrm).catch((err) => console.warn('Failed to sync promotion to backend:', err));
  };

  const updateEmployeePromotion = (id: string, prm: Partial<EmployeePromotionItem>) => {
    setEmployeePromotions((prev) => {
      const updated = prev.map((p) => (p.id === id ? { ...p, ...prm } : p));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_employeePromotions', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'hr', 'employee-promotions', id, `Updated promotion record ${id}`);
    api.patch(`/employee-promotions/${id}/`, prm).catch((err) => console.warn('Failed to update promotion on backend:', err));
  };

  const deleteEmployeePromotion = (id: string) => {
    setEmployeePromotions((prev) => {
      const updated = prev.filter((p) => p.id !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_employeePromotions', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'hr', 'employee-promotions', id, `Deleted promotion record ${id}`);
    api.delete(`/employee-promotions/${id}/`).catch((err) => console.warn('Failed to delete promotion on backend:', err));
  };

  const addEmployeeExit = (exit: Omit<EmployeeExitItem, 'id'>) => {
    const newId = `EXIT-2026-0${employeeExits.length + 1}`;
    const newExit: EmployeeExitItem = { ...exit, id: newId };
    setEmployeeExits((prev) => {
      const updated = [newExit, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_employeeExits', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'hr', 'resignation-exit', newId, `Logged exit for ${exit.employeeName}`);
    api.post('/employee-exits/', newExit).catch((err) => console.warn('Failed to sync exit to backend:', err));
  };

  const updateEmployeeExit = (id: string, exit: Partial<EmployeeExitItem>) => {
    setEmployeeExits((prev) => {
      const updated = prev.map((e) => (e.id === id ? { ...e, ...exit } : e));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_employeeExits', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'hr', 'resignation-exit', id, `Updated exit record ${id}`);
    api.patch(`/employee-exits/${id}/`, exit).catch((err) => console.warn('Failed to update exit on backend:', err));
  };

  const deleteEmployeeExit = (id: string) => {
    setEmployeeExits((prev) => {
      const updated = prev.filter((e) => e.id !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_employeeExits', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'hr', 'resignation-exit', id, `Deleted exit record ${id}`);
    api.delete(`/employee-exits/${id}/`).catch((err) => console.warn('Failed to delete exit on backend:', err));
  };

  const updateEmployeeExitClearance = (id: string, clearanceType: 'dept' | 'asset' | 'hr' | 'accounts', status: boolean) => {
    const field = { dept: 'departmentClearance', asset: 'assetReturnClearance', hr: 'hrClearance', accounts: 'accountsClearance' }[clearanceType];
    const current: any = employeeExits.find((e) => e.id === id);
    if (current) {
      const next = { ...current, [field]: status };
      const cleared = next.departmentClearance && next.assetReturnClearance && next.hrClearance && next.accountsClearance;
      api.patch(`/employee-exits/${id}/`, { [field]: status, ...(cleared ? { status: 'Cleared' } : {}) })
        .catch((err) => console.warn('Failed to save exit clearance on backend:', err));
    }
    setEmployeeExits((prev) => {
      const updated = prev.map((e) => {
        if (e.id === id) {
          const item = { ...e };
          if (clearanceType === 'dept') item.departmentClearance = status;
          if (clearanceType === 'asset') item.assetReturnClearance = status;
          if (clearanceType === 'hr') item.hrClearance = status;
          if (clearanceType === 'accounts') item.accountsClearance = status;
          if (item.departmentClearance && item.assetReturnClearance && item.hrClearance && item.accountsClearance) {
            item.status = 'Cleared';
          }
          return item;
        }
        return e;
      });
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_employeeExits', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'hr', 'resignation-exit', id, `Updated clearance (${clearanceType}) to ${status}`);
  };

  const addFullAndFinalSettlement = (fnf: Omit<FullAndFinalSettlementItem, 'id'>) => {
    const newId = `FNF-${Date.now().toString(36).toUpperCase()}`;
    const newFnf = { ...fnf, id: newId };
    setFullAndFinalSettlements((prev) => {
      const updated = [newFnf, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_fullAndFinalSettlements', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'hr', 'full-final-settlement', newId, `Calculated F&F settlement for ${fnf.employeeName}`);
    api.post('/full-final-settlements/', newFnf).catch((err) => (err?.status === 404 ? console.warn('Server cannot store settlements yet') : saveFailed('Settlement', err)));
  };
  const updateFinalSettlementStatus = (id: string, status: FullAndFinalSettlementItem['paymentStatus'], voucherNo?: string) => {
    setFullAndFinalSettlements((prev) => {
      const updated = prev.map((f) => (f.id === id ? { ...f, paymentStatus: status, ...(voucherNo ? { accountingVoucherNo: voucherNo } : {}) } : f));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_fullAndFinalSettlements', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'hr', 'full-final-settlement', id, `Updated F&F payment status to ${status}`);
    api.patch(`/full-final-settlements/${id}/`, { paymentStatus: status, ...(voucherNo ? { accountingVoucherNo: voucherNo } : {}) }).catch((err) => console.warn('Failed to update FNF status on backend:', err));
  };
  const deleteFullAndFinalSettlement = (id: string) => {
    setFullAndFinalSettlements((prev) => {
      const updated = prev.filter((f) => f.id !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_fullAndFinalSettlements', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'hr', 'full-final-settlement', id, `Deleted F&F settlement record ${id}`);
    api.delete(`/full-final-settlements/${id}/`).catch((err) => console.warn('Failed to delete FNF on backend:', err));
  };

  const addShiftMaster = (shift: Omit<ShiftMaster, 'id'>) => {
    const newId = `SHIFT-0${shiftMasters.length + 1}`;
    const newShift = { ...shift, id: newId };
    setShiftMasters((prev) => {
      const updated = [newShift, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_shiftMasters', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'hr', 'shift-management', newId, `Created Shift ${shift.shiftName}`);
    api.post('/shifts/', newShift).catch((err) => console.warn('Failed to add shift on backend:', err));
  };
  const updateShiftMaster = (id: string, shift: Partial<ShiftMaster>) => {
    setShiftMasters((prev) => {
      const updated = prev.map((s) => (s.id === id ? { ...s, ...shift } : s));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_shiftMasters', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'hr', 'shift-management', id, `Updated Shift ${id}`);
    api.patch(`/shifts/${id}/`, shift).catch((err) => console.warn('Failed to update shift on backend:', err));
  };
  const deleteShiftMaster = (id: string) => {
    setShiftMasters((prev) => {
      const updated = prev.filter((s) => s.id !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_shiftMasters', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'hr', 'shift-management', id, `Deleted Shift ${id}`);
    api.delete(`/shifts/${id}/`).catch((err) => console.warn('Failed to delete shift on backend:', err));
  };

  const addShiftRoster = (roster: Omit<ShiftRosterItem, 'id'>) => {
    const newId = `RST-${Date.now().toString(36).toUpperCase()}`;
    const newRoster = { ...roster, id: newId };
    setShiftRosters((prev) => {
      const updated = [newRoster, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_shiftRosters', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'hr', 'shift-roster', newId, `Assigned shift ${roster.shiftName} to ${roster.employeeName}`);
    api.post('/shift-rosters/', newRoster).catch((err) => (err?.status === 404 ? console.warn('Server cannot store rosters yet') : saveFailed('Shift roster', err)));
  };
  const updateShiftRoster = (id: string, roster: Partial<ShiftRosterItem>) => {
    setShiftRosters((prev) => {
      const updated = prev.map((r) => (r.id === id ? { ...r, ...roster } : r));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_shiftRosters', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'hr', 'shift-roster', id, `Updated shift roster ${id}`);
    api.patch(`/shift-rosters/${id}/`, roster).catch((err) => console.warn('Failed to update roster on backend:', err));
  };
  const deleteShiftRoster = (id: string) => {
    setShiftRosters((prev) => {
      const updated = prev.filter((r) => r.id !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_shiftRosters', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'hr', 'shift-roster', id, `Deleted shift roster ${id}`);
    api.delete(`/shift-rosters/${id}/`).catch((err) => console.warn('Failed to delete roster on backend:', err));
  };

  const addHoliday = (holiday: Omit<HolidayItem, 'id'>) => {
    const newId = `HOL-2026-${String(holidays.length + 1).padStart(2, '0')}`;
    const newHol: HolidayItem = {
      ...holiday,
      id: newId,
      applicableDepartments: holiday.applicableDepartments || ['All Departments'],
      financialYear: holiday.financialYear || 'FY 2026-27',
      isOptional: Boolean(holiday.isOptional),
    };
    setHolidays((prev) => {
      const updated = [newHol, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_holidays', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'hr', 'holiday-calendar', newId, `Added Holiday ${holiday.holidayName}`);
    api.hr.holidays.create(newHol).catch((err) => console.warn('Failed to save holiday to backend:', err));
  };

  const updateHoliday = (id: string, holidayData: Partial<HolidayItem>) => {
    setHolidays((prev) => {
      const updated = prev.map((h) => (h.id === id ? { ...h, ...holidayData } : h));
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_holidays', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'hr', 'holiday-calendar', id, `Updated Holiday ${id}`);
    api.hr.holidays.update(id, holidayData).catch((err) => console.warn('Failed to update holiday on backend:', err));
  };

  const deleteHoliday = (id: string) => {
    setHolidays((prev) => {
      const updated = prev.filter((h) => h.id !== id);
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_holidays', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('DELETE', 'hr', 'holiday-calendar', id, `Deleted Holiday ${id}`);
    api.hr.holidays.delete(id).catch((err) => console.warn('Failed to delete holiday on backend:', err));
  };

  const markAttendance = (record: Omit<AttendanceRecord, 'id'>) => {
    const newId = `ATT-2026-${1000 + attendanceRecords.length + 1}`;
    const newRecord = { ...record, id: newId };
    setAttendanceRecords((prev) => [newRecord, ...prev]);
    logAction('CREATE', 'hr', 'attendance', newId, `Marked attendance ${record.status} for ${record.employeeName}`);
    api.post('/attendance-records/', newRecord).catch((err) => console.warn('Failed to mark attendance via API:', err));
  };
  const updateAttendanceRecord = (id: string, record: Partial<AttendanceRecord>) => {
    setAttendanceRecords((prev) => prev.map((a) => (a.id === id ? { ...a, ...record } : a)));
    logAction('UPDATE', 'hr', 'attendance', id, `Updated attendance record ${id}`);
    api.patch(`/attendance-records/${id}/`, record).catch((err) => console.warn('Failed to update attendance on backend:', err));
  };

  const addLeaveType = (lt: Omit<LeaveType, 'id'>) => {
    const newId = `LT-0${leaveTypes.length + 1}`;
    const newLt = { ...lt, id: newId };
    setLeaveTypes((prev) => {
      const updated = [newLt, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_leaveTypes', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'hr', 'leave-management', newId, `Added Leave Type ${lt.leaveName}`);
    api.post('/leave-types/', newLt).catch((err) => console.warn('Failed to add leave type on backend:', err));
  };

  const addLeaveRequest = (req: Omit<LeaveRequest, 'id' | 'leaveNumber' | 'appliedDate' | 'status'>) => {
    const lNo = `LV-2026-${100 + leaveRequests.length + 1}`;
    const newReq: LeaveRequest = {
      ...req,
      id: lNo,
      leaveNumber: lNo,
      appliedDate: new Date().toISOString().split('T')[0],
      status: 'Pending',
    };
    setLeaveRequests((prev) => {
      const updated = [newReq, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_leaveRequests', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('CREATE', 'hr', 'leave-management', lNo, `Applied for leave ${req.leaveName} by ${req.employeeName}`);
    api.hr.leaves.create(newReq).catch((err) => console.warn('Failed to add leave request:', err));
  };
  const updateLeaveRequestStatus = (id: string, status: LeaveApprovalStatus, approvedBy?: string) => {
    setLeaveRequests((prev) => {
      const updated = prev.map((l) =>
        l.id === id || l.leaveNumber === id
          ? { ...l, status, approvedBy: approvedBy || 'HR / Manager', approvedDate: new Date().toISOString().split('T')[0] }
          : l
      );
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('UMA_ERP_leaveRequests', JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });
    logAction('UPDATE', 'hr', 'leave-approvals', id, `Leave request status updated to ${status}`);
    api.patch(`/leave-requests/${id}/`, { status, approvedBy }).catch((err) => console.warn('Failed to update leave request:', err));
  };

  const addWFHRequest = (req: Omit<WFHRequest, 'id' | 'wfhNumber' | 'status'>) => {
    const wNo = `WFH-2026-0${wfhRequests.length + 1}`;
    const newReq: WFHRequest = { ...req, id: wNo, wfhNumber: wNo, status: 'Pending' };
    setWFHRequests((prev) => {
      const updated = [newReq, ...prev];
      try { localStorage.setItem('UMA_ERP_wfhRequests', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('CREATE', 'hr', 'wfh-remote', wNo, `Applied for WFH by ${req.employeeName}`);
    api.post('/wfh-requests/', newReq).catch((err) => console.warn('Failed to add WFH request:', err));
  };

  const updateWFHRequestStatus = (id: string, status: LeaveApprovalStatus, remarks?: string) => {
    const today = new Date().toISOString().split('T')[0];
    setWFHRequests((prev) => {
      const updated = prev.map((w) =>
        w.id === id || w.wfhNumber === id
          ? {
              ...w,
              status,
              remarks: remarks !== undefined ? remarks : w.remarks,
              approvedBy: status === 'Approved' ? 'HR Admin' : status === 'Rejected' ? 'HR Admin' : undefined,
              approvedDate: status === 'Approved' || status === 'Rejected' ? today : undefined,
            }
          : w
      );
      try { localStorage.setItem('UMA_ERP_wfhRequests', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('UPDATE', 'hr', 'wfh-remote', id, `WFH request ${id} status updated to ${status}`);
    api.patch(`/wfh-requests/${id}/`, { status, remarks }).catch(() => {
      api.post(`/wfh-requests/${id}/${status === 'Approved' ? 'approve' : 'reject'}/`).catch((err) => console.warn('Failed to update WFH status:', err));
    });
  };

  const updateWFHRequest = (id: string, updatedData: Partial<WFHRequest>) => {
    setWFHRequests((prev) => {
      const updated = prev.map((w) => (w.id === id || w.wfhNumber === id ? { ...w, ...updatedData } : w));
      try { localStorage.setItem('UMA_ERP_wfhRequests', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('UPDATE', 'hr', 'wfh-remote', id, `Updated WFH request details for ${id}`);
    api.patch(`/wfh-requests/${id}/`, updatedData).catch((err) => console.warn('Failed to update WFH request:', err));
  };

  const deleteWFHRequest = (id: string) => {
    setWFHRequests((prev) => {
      const updated = prev.filter((w) => w.id !== id && w.wfhNumber !== id);
      try { localStorage.setItem('UMA_ERP_wfhRequests', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('DELETE', 'hr', 'wfh-remote', id, `Deleted WFH request ${id}`);
    api.delete(`/wfh-requests/${id}/`).catch((err) => console.warn('Failed to delete WFH request:', err));
  };

  const addMissedPunchRequest = (req: Omit<MissedPunchRequest, 'id' | 'requestNumber' | 'status'>) => {
    const rNo = `MP-2026-0${missedPunchRequests.length + 1}`;
    const newReq: MissedPunchRequest = { ...req, id: rNo, requestNumber: rNo, status: 'Pending' };
    setMissedPunchRequests((prev) => {
      const updated = [newReq, ...prev];
      try { localStorage.setItem('UMA_ERP_missedPunchRequests', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('CREATE', 'hr', 'missed-punch', rNo, `Submitted Missed Punch request for ${req.employeeName}`);
    api.post('/missed-punches/', newReq).catch((err) => console.warn('Failed to add missed punch to backend:', err));
  };

  const updateMissedPunchStatus = (id: string, status: LeaveApprovalStatus, remarks?: string) => {
    setMissedPunchRequests((prev) => {
      const updated = prev.map((m) =>
        m.id === id || m.requestNumber === id ? { ...m, status, remarks: remarks || (m as any).remarks } : m
      );
      try { localStorage.setItem('UMA_ERP_missedPunchRequests', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('UPDATE', 'hr', 'missed-punch', id, `Missed punch status updated to ${status}`);
    api.patch(`/missed-punches/${id}/`, { status, remarks }).catch(() => {
      api.post(`/missed-punches/${id}/${status === 'Approved' ? 'approve' : 'reject'}/`).catch((err) =>
        console.warn('Failed to update missed punch status:', err)
      );
    });
  };

  const updateMissedPunchRequest = (id: string, req: Partial<MissedPunchRequest>) => {
    setMissedPunchRequests((prev) => {
      const updated = prev.map((m) => (m.id === id || m.requestNumber === id ? { ...m, ...req } : m));
      try { localStorage.setItem('UMA_ERP_missedPunchRequests', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('UPDATE', 'hr', 'missed-punch', id, `Updated Missed Punch details for ${id}`);
    api.patch(`/missed-punches/${id}/`, req).catch((err) => console.warn('Failed to update missed punch in backend:', err));
  };

  const deleteMissedPunchRequest = (id: string) => {
    setMissedPunchRequests((prev) => {
      const updated = prev.filter((m) => m.id !== id && m.requestNumber !== id);
      try { localStorage.setItem('UMA_ERP_missedPunchRequests', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('DELETE', 'hr', 'missed-punch', id, `Deleted Missed Punch request ${id}`);
    api.delete(`/missed-punches/${id}/`).catch((err) => console.warn('Failed to delete missed punch from backend:', err));
  };

  const addAttendanceRegularization = (reg: Omit<AttendanceRegularization, 'id' | 'regularizationNo' | 'status'>) => {
    const regNo = `REG-2026-0${attendanceRegularizations.length + 1}`;
    const newReg: AttendanceRegularization = { ...reg, id: regNo, regularizationNo: regNo, status: 'Pending' };
    setAttendanceRegularizations((prev) => [newReg, ...prev]);
    logAction('CREATE', 'hr', 'attendance-regularization', regNo, `Submitted Regularization for ${reg.employeeName}`);
    api.post('/regularizations/', newReg).catch((err) => saveFailed('Regularization request', err));
  };
  const updateAttendanceRegularizationStatus = (id: string, status: LeaveApprovalStatus) => {
    setAttendanceRegularizations((prev) => prev.map((r) => (r.id === id || r.regularizationNo === id ? { ...r, status } : r)));
    logAction('UPDATE', 'hr', 'attendance-regularization', id, `Regularization status updated to ${status}`);
    const done = status === 'Approved' || status === 'Rejected'
      ? api.post(`/regularizations/${id}/${status === 'Approved' ? 'approve' : 'reject'}/`)
      : api.patch(`/regularizations/${id}/`, { status });
    done.catch((err) => saveFailed('Regularization status', err));
  };

  const addOvertimeRecord = (ot: Omit<OvertimeRecord, 'id' | 'overtimeNo' | 'status'>) => {
    const otNo = `OT-2026-0${overtimeRecords.length + 1}`;
    const newOt: OvertimeRecord = { ...ot, id: otNo, overtimeNo: otNo, status: 'Pending' };
    setOvertimeRecords((prev) => {
      const updated = [newOt, ...prev];
      try { localStorage.setItem('UMA_ERP_overtimeRecords', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('CREATE', 'hr', 'overtime', otNo, `Logged overtime ${ot.overtimeHours} hrs for ${ot.employeeName}`);
    api.hr.overtimeRecords.create(newOt).catch((err) => console.warn('Failed to add overtime record:', err));
  };

  const updateOvertimeStatus = (id: string, status: OvertimeRecord['status'], approvedBy?: string) => {
    setOvertimeRecords((prev) => {
      const updated = prev.map((o) =>
        o.id === id || o.overtimeNo === id
          ? {
              ...o,
              status,
              approvedBy: approvedBy || (status === 'Approved' ? 'HR Manager' : status === 'Rejected' ? 'HR Manager' : o.approvedBy),
            }
          : o
      );
      try { localStorage.setItem('UMA_ERP_overtimeRecords', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('UPDATE', 'hr', 'overtime', id, `Updated overtime status to ${status}`);
    if (status === 'Approved') {
      api.hr.overtimeRecords.approve(id).catch(() => {
        api.hr.overtimeRecords.update(id, { status, approvedBy: approvedBy || 'HR Manager' }).catch((err) =>
          console.warn('Failed to approve overtime:', err)
        );
      });
    } else if (status === 'Rejected') {
      api.hr.overtimeRecords.reject(id).catch(() => {
        api.hr.overtimeRecords.update(id, { status, approvedBy: approvedBy || 'HR Manager' }).catch((err) =>
          console.warn('Failed to reject overtime:', err)
        );
      });
    } else {
      api.hr.overtimeRecords.update(id, { status }).catch((err) => console.warn('Failed to update overtime status:', err));
    }
  };

  const updateOvertimeRecord = (id: string, ot: Partial<OvertimeRecord>) => {
    setOvertimeRecords((prev) => {
      const updated = prev.map((o) => (o.id === id || o.overtimeNo === id ? { ...o, ...ot } : o));
      try { localStorage.setItem('UMA_ERP_overtimeRecords', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('UPDATE', 'hr', 'overtime', id, `Updated overtime details for ${id}`);
    api.hr.overtimeRecords.update(id, ot).catch((err) => console.warn('Failed to update overtime record:', err));
  };

  const deleteOvertimeRecord = (id: string) => {
    setOvertimeRecords((prev) => {
      const updated = prev.filter((o) => o.id !== id && o.overtimeNo !== id);
      try { localStorage.setItem('UMA_ERP_overtimeRecords', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('DELETE', 'hr', 'overtime', id, `Deleted overtime record ${id}`);
    api.hr.overtimeRecords.delete(id).catch((err) => console.warn('Failed to delete overtime record:', err));
  };

  const addEarlyCheckoutRequest = (req: Omit<EarlyCheckoutRequest, 'id' | 'requestNumber' | 'status'>) => {
    const rNo = `ECO-2026-0${earlyCheckoutRequests.length + 1}`;
    const newReq: EarlyCheckoutRequest = { ...req, id: rNo, requestNumber: rNo, status: 'Pending' };
    setEarlyCheckoutRequests((prev) => {
      const updated = [newReq, ...prev];
      try { localStorage.setItem('UMA_ERP_earlyCheckoutRequests', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('CREATE', 'hr', 'early-checkout', rNo, `Early checkout request for ${req.employeeName}`);
    api.hr.earlyCheckouts.create(newReq).catch((err) => console.warn('Failed to add early checkout to backend:', err));
  };

  const updateEarlyCheckoutStatus = (id: string, status: LeaveApprovalStatus, remarks?: string) => {
    setEarlyCheckoutRequests((prev) => {
      const updated = prev.map((e) =>
        e.id === id || e.requestNumber === id
          ? { ...e, status, remarks: remarks || (e as any).remarks }
          : e
      );
      try { localStorage.setItem('UMA_ERP_earlyCheckoutRequests', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('UPDATE', 'hr', 'early-checkout', id, `Updated early checkout status to ${status}`);
    if (status === 'Approved') {
      api.hr.earlyCheckouts.approve(id).catch(() => {
        api.hr.earlyCheckouts.update(id, { status }).catch((err) => console.warn('Failed to approve early checkout:', err));
      });
    } else if (status === 'Rejected') {
      api.hr.earlyCheckouts.reject(id).catch(() => {
        api.hr.earlyCheckouts.update(id, { status }).catch((err) => console.warn('Failed to reject early checkout:', err));
      });
    } else {
      api.hr.earlyCheckouts.update(id, { status }).catch((err) => console.warn('Failed to update early checkout status:', err));
    }
  };

  const updateEarlyCheckoutRequest = (id: string, req: Partial<EarlyCheckoutRequest>) => {
    setEarlyCheckoutRequests((prev) => {
      const updated = prev.map((e) => (e.id === id || e.requestNumber === id ? { ...e, ...req } : e));
      try { localStorage.setItem('UMA_ERP_earlyCheckoutRequests', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('UPDATE', 'hr', 'early-checkout', id, `Updated early checkout details for ${id}`);
    api.hr.earlyCheckouts.update(id, req).catch((err) => console.warn('Failed to update early checkout:', err));
  };

  const deleteEarlyCheckoutRequest = (id: string) => {
    setEarlyCheckoutRequests((prev) => {
      const updated = prev.filter((e) => e.id !== id && e.requestNumber !== id);
      try { localStorage.setItem('UMA_ERP_earlyCheckoutRequests', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('DELETE', 'hr', 'early-checkout', id, `Deleted early checkout record ${id}`);
    api.hr.earlyCheckouts.delete(id).catch((err) => console.warn('Failed to delete early checkout:', err));
  };

  const addSalaryComponent = (comp: Omit<SalaryComponent, 'id'>) => {
    const newId = `SAL-COMP-0${salaryComponents.length + 1}`;
    const newComp = { ...comp, id: newId };
    setSalaryComponents((prev) => [newComp, ...prev]);
    logAction('CREATE', 'hr', 'salary-components', newId, `Added Salary Component ${comp.componentName}`);
    api.post('/salary-components/', newComp).catch((err) => saveFailed('Salary component', err));
  };
  const updateSalaryComponent = (id: string, comp: Partial<SalaryComponent>) => {
    setSalaryComponents((prev) => prev.map((c) => (c.id === id ? { ...c, ...comp } : c)));
    logAction('UPDATE', 'hr', 'salary-components', id, `Updated Salary Component ${id}`);
    api.patch(`/salary-components/${id}/`, comp).catch((err) => console.warn('Failed to update salary component:', err));
  };

  const addSalaryStructure = (sal: Omit<SalaryStructure, 'id'>) => {
    const newId = `SAL-STR-0${salaryStructures.length + 1}`;
    const newSal = { ...sal, id: newId };
    setSalaryStructures((prev) => [newSal, ...prev]);
    logAction('CREATE', 'hr', 'salary-structure', newId, `Created Salary Structure for ${sal.employeeName}`);
    api.post('/salary-structures/', newSal).catch((err) => console.warn('Failed to add salary structure:', err));
  };
  const updateSalaryStructure = (id: string, sal: Partial<SalaryStructure>) => {
    setSalaryStructures((prev) => prev.map((s) => (s.id === id ? { ...s, ...sal } : s)));
    logAction('UPDATE', 'hr', 'salary-structure', id, `Updated Salary Structure for ${id}`);
    api.patch(`/salary-structures/${id}/`, sal).catch((err) => console.warn('Failed to update salary structure:', err));
  };

  const generateMonthlyPayroll = (monthYear: string, financialYear: string) => {
    const newRecords: PayrollRecord[] = salaryStructures.map((struct, idx) => {
      const pNo = `PAY-2026-${monthYear.substring(0, 3)?.toUpperCase()}-0${idx + 1}`;
      const rec: PayrollRecord = {
        id: pNo,
        payrollNumber: pNo,
        monthYear,
        financialYear,
        employeeId: struct.employeeId,
        employeeName: struct.employeeName,
        department: 'Production',
        designation: 'Engineer',
        workingDays: 26,
        presentDays: 25,
        leaveDays: 1,
        lossOfPayDays: 0,
        overtimeHours: 6,
        basicSalary: struct.basicSalary,
        hra: struct.hra,
        allowances: struct.conveyanceAllowance + struct.medicalAllowance + struct.specialAllowance,
        overtimeAmount: 1800,
        grossEarnings: struct.grossSalary + 1800,
        pfDeduction: struct.employeePF,
        esiDeduction: struct.employeeESI,
        ptDeduction: struct.professionalTax,
        tdsDeduction: struct.tdsMonthly,
        loanAdvanceRecovery: 0,
        otherDeductions: 0,
        totalDeductions: struct.totalDeductions,
        netSalary: struct.netSalary + 1800,
        employerPF: struct.employerPF,
        employerESI: struct.employerESI,
        totalCTC: struct.totalCTC + 1800,
        status: 'Draft',
        processedDate: new Date().toISOString().split('T')[0],
      };
      api.post('/payrolls/', rec).catch(() => {});
      return rec;
    });
    setPayrollRecords((prev) => [...newRecords, ...prev]);
    logAction('CREATE', 'hr', 'monthly-payroll', monthYear, `Generated monthly payroll for ${monthYear}`);
  };
  const updatePayrollStatus = (id: string, status: PayrollStatusType, approvedBy?: string) => {
    setPayrollRecords((prev) =>
      prev.map((p) => (p.id === id || p.payrollNumber === id ? { ...p, status, approvedBy: approvedBy || p.approvedBy } : p))
    );
    logAction('UPDATE', 'hr', 'payroll-approvals', id, `Updated payroll status to ${status}`);
    api.patch(`/payrolls/${id}/`, { status, approvedBy }).catch(() => {});
  };

  const addEmployeeAdvanceLoan = (loan: Omit<EmployeeAdvanceLoan, 'id' | 'loanNumber' | 'status'>) => {
    const lNo = `ADV-2026-0${employeeAdvanceLoans.length + 1}`;
    const newLoan: EmployeeAdvanceLoan = { ...loan, id: lNo, loanNumber: lNo, status: 'Active' };
    setEmployeeAdvanceLoans((prev) => [newLoan, ...prev]);
    logAction('CREATE', 'hr', 'advances-loans', lNo, `Sanctioned advance/loan ${lNo} for ${loan.employeeName}`);
    api.post('/advance-loans/', newLoan).catch((err) => saveFailed('Advance / loan', err));
  };
  const updateEmployeeAdvanceLoan = (id: string, loan: Partial<EmployeeAdvanceLoan>) => {
    setEmployeeAdvanceLoans((prev) => prev.map((l) => (l.id === id || l.loanNumber === id ? { ...l, ...loan } : l)));
    logAction('UPDATE', 'hr', 'advances-loans', id, `Updated advance/loan ${id}`);
    api.patch(`/advance-loans/${id}/`, loan).catch((err) => console.warn('Failed to update advance loan:', err));
  };

  const addReimbursementExpense = (exp: Omit<ReimbursementExpense, 'id' | 'reimbursementNo' | 'status'>) => {
    const rNo = `EXP-2026-0${reimbursementExpenses.length + 1}`;
    const newExp: ReimbursementExpense = { ...exp, id: rNo, reimbursementNo: rNo, status: 'Pending Manager' };
    setReimbursementExpenses((prev) => [newExp, ...prev]);
    logAction('CREATE', 'hr', 'reimbursements', rNo, `Submitted expense ${rNo} by ${exp.employeeName}`);
    api.post('/reimbursements/', newExp).catch((err) => saveFailed('Expense claim', err));
  };
  const updateReimbursementStatus = (id: string, status: ReimbursementExpense['status'], approvedBy?: string) => {
    setReimbursementExpenses((prev) =>
      prev.map((r) => (r.id === id || r.reimbursementNo === id ? { ...r, status, approvedBy: approvedBy || r.approvedBy } : r))
    );
    logAction('UPDATE', 'hr', 'reimbursements', id, `Updated reimbursement status to ${status}`);
    api.patch(`/reimbursements/${id}/`, { status, approvedBy }).catch(() => {
      api.post(`/reimbursements/${id}/${status === 'Approved' ? 'approve' : 'reject'}/`).catch((err) =>
        console.warn('Failed to update reimbursement on backend:', err)
      );
    });
  };

  const addKPIMaster = (kpi: Omit<KPIMaster, 'id'>) => {
    const kNo = `KPI-0${kpiMasters.length + 1}`;
    const newKpi = { ...kpi, id: kNo };
    setKPIMasters((prev) => [newKpi, ...prev]);
    logAction('CREATE', 'hr', 'kpi-management', kNo, `Added KPI ${kpi.kpiName}`);
    api.post('/kpi-masters/', newKpi).catch((err) => console.warn('Failed to add KPI master:', err));
  };

  const addEmployeeAppraisal = (app: Omit<EmployeeAppraisal, 'id' | 'appraisalNumber' | 'status'> & { id?: string; appraisalNumber?: string; status?: EmployeeAppraisal['status'] }) => {
    const aNo = app.appraisalNumber || `APR-2026-0${employeeAppraisals.length + 1}`;
    const newApp: EmployeeAppraisal = {
      ...app,
      id: app.id || aNo,
      appraisalNumber: aNo,
      status: app.status || 'Self Review Pending',
    };
    setEmployeeAppraisals((prev) => {
      const updated = [newApp, ...prev];
      try { localStorage.setItem('UMA_ERP_employeeAppraisals', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('CREATE', 'hr', 'appraisals', aNo, `Initiated Appraisal ${aNo} for ${app.employeeName}`);
    api.hr.appraisals.create(newApp).catch((err) => console.warn('Failed to add appraisal to backend:', err));
  };

  const updateEmployeeAppraisal = (id: string, app: Partial<EmployeeAppraisal>) => {
    setEmployeeAppraisals((prev) => {
      const updated = prev.map((a) => (a.id === id || a.appraisalNumber === id ? { ...a, ...app } : a));
      try { localStorage.setItem('UMA_ERP_employeeAppraisals', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('UPDATE', 'hr', 'appraisals', id, `Updated appraisal details for ${id}`);
    api.hr.appraisals.update(id, app).catch((err) => console.warn('Failed to update appraisal in backend:', err));
  };

  const deleteEmployeeAppraisal = (id: string) => {
    setEmployeeAppraisals((prev) => {
      const updated = prev.filter((a) => a.id !== id && a.appraisalNumber !== id);
      try { localStorage.setItem('UMA_ERP_employeeAppraisals', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('DELETE', 'hr', 'appraisals', id, `Deleted appraisal ${id}`);
    api.hr.appraisals.delete(id).catch((err) => console.warn('Failed to delete appraisal from backend:', err));
  };

  const updateAppraisalStatus = (id: string, status: EmployeeAppraisal['status'], remarks?: string) => {
    setEmployeeAppraisals((prev) => {
      const updated = prev.map((a) =>
        a.id === id || a.appraisalNumber === id
          ? {
              ...a,
              status,
              managerComments: remarks
                ? `${a.managerComments || ''}\n[Status: ${status} - ${remarks}]`.trim()
                : a.managerComments,
            }
          : a
      );
      try { localStorage.setItem('UMA_ERP_employeeAppraisals', JSON.stringify(updated)); } catch (_) {}
      return updated;
    });
    logAction('UPDATE', 'hr', 'appraisals', id, `Updated appraisal status to ${status}`);
    if (status === 'Approved') {
      api.hr.appraisals.approve(id).catch(() => {
        api.hr.appraisals.update(id, { status }).catch((err) => console.warn('Failed to approve appraisal:', err));
      });
    } else if (status === 'Rejected') {
      api.hr.appraisals.reject(id).catch(() => {
        api.hr.appraisals.update(id, { status }).catch((err) => console.warn('Failed to reject appraisal:', err));
      });
    } else {
      api.hr.appraisals.update(id, { status }).catch((err) => console.warn('Failed to update appraisal status:', err));
    }
  };

  const addTrainingProgram = (tr: Omit<TrainingProgram, 'id'>) => {
    const tNo = `TRN-PROG-0${trainingPrograms.length + 1}`;
    const newTr = { ...tr, id: tNo };
    setTrainingPrograms((prev) => [newTr, ...prev]);
    logAction('CREATE', 'hr', 'training', tNo, `Scheduled Training ${tr.title}`);
    api.post('/trainings/', newTr).catch((err) => console.warn('Failed to add training program:', err));
  };
  const updateTrainingStatus = (id: string, status: TrainingProgram['status']) => {
    setTrainingPrograms((prev) => prev.map((t) => (t.id === id ? { ...t, status } : t)));
    logAction('UPDATE', 'hr', 'training', id, `Updated training status to ${status}`);
    api.patch(`/trainings/${id}/`, { status }).catch((err) => console.warn('Failed to update training status:', err));
  };

  const addJobPosition = (pos: Omit<JobPosition, 'id'>) => {
    const pNo = `JOB-POS-0${jobPositions.length + 1}`;
    const newPos = { ...pos, id: pNo };
    setJobPositions((prev) => [newPos, ...prev]);
    logAction('CREATE', 'hr', 'recruitment-positions', pNo, `Opened Job Position ${pos.title}`);
    api.post('/job-positions/', newPos).catch((err) => console.warn('Failed to add job position:', err));
  };
  const updateJobPositionStatus = (id: string, status: JobPosition['status']) => {
    setJobPositions((prev) => prev.map((p) => (p.id === id ? { ...p, status } : p)));
    logAction('UPDATE', 'hr', 'recruitment-positions', id, `Updated position status to ${status}`);
    api.patch(`/job-positions/${id}/`, { status }).catch((err) => console.warn('Failed to update job position status:', err));
  };

  const addCandidateProfile = (cand: Omit<CandidateProfile, 'id' | 'candidateCode'>) => {
    const cNo = `CAND-2026-0${candidateProfiles.length + 1}`;
    const newCand = { ...cand, id: cNo, candidateCode: cNo };
    setCandidateProfiles((prev) => [newCand, ...prev]);
    logAction('CREATE', 'hr', 'recruitment-candidates', cNo, `Added candidate ${cand.candidateName}`);
    api.post('/candidates/', newCand).catch((err) => console.warn('Failed to add candidate profile:', err));
  };
  const updateCandidateStatus = (id: string, status: CandidateProfile['status']) => {
    setCandidateProfiles((prev) => prev.map((c) => (c.id === id || c.candidateCode === id ? { ...c, status } : c)));
    logAction('UPDATE', 'hr', 'recruitment-candidates', id, `Updated candidate status to ${status}`);
    api.patch(`/candidates/${id}/`, { status }).catch((err) => console.warn('Failed to update candidate status:', err));
  };

  const addInterviewRecord = (interview: Omit<InterviewRecord, 'id'>) => {
    const iNo = `INT-2026-0${interviewRecords.length + 1}`;
    const newInt = { ...interview, id: iNo };
    setInterviewRecords((prev) => [newInt, ...prev]);
    logAction('CREATE', 'hr', 'interview-management', iNo, `Logged interview for ${interview.candidateName}`);
    api.post('/interviews/', newInt).catch((err) => console.warn('Failed to add interview record:', err));
  };

  const addOfferLetter = (offer: Omit<OfferLetter, 'id' | 'offerNumber' | 'status'>) => {
    const oNo = `OFF-2026-0${offerLetters.length + 1}`;
    const newOffer: OfferLetter = { ...offer, id: oNo, offerNumber: oNo, status: 'Sent' };
    setOfferLetters((prev) => [newOffer, ...prev]);
    logAction('CREATE', 'hr', 'offer-management', oNo, `Generated Offer Letter ${oNo} for ${offer.candidateName}`);
    api.post('/offer-letters/', newOffer).catch((err) => console.warn('Failed to add offer letter:', err));
  };
  const updateOfferLetterStatus = (id: string, status: OfferLetter['status']) => {
    setOfferLetters((prev) => prev.map((o) => (o.id === id || o.offerNumber === id ? { ...o, status } : o)));
    logAction('UPDATE', 'hr', 'offer-management', id, `Updated offer letter status to ${status}`);
    api.patch(`/offer-letters/${id}/`, { status }).catch((err) => console.warn('Failed to update offer letter status:', err));
  };
  const approveCentralItem = (id: string, approverName: string) => {
    setCentralApprovals((prev) => prev.map((item) => (item.id === id ? { ...item, status: 'Approved' } : item)));
    logAction('APPROVE', 'Integration', 'Approval Center', id, `Approved request ${id} by ${approverName}`);
    api.integration.approvals.approve(id).catch((err) =>
      console.warn('Failed to approve central approval item on backend:', err)
    );
  };

  const rejectCentralItem = (id: string, remarks: string) => {
    setCentralApprovals((prev) => prev.map((item) => (item.id === id ? { ...item, status: 'Rejected', remarks } : item)));
    logAction('REJECT', 'Integration', 'Approval Center', id, `Rejected request ${id}. Remarks: ${remarks}`);
    api.integration.approvals.reject(id).catch((err) =>
      console.warn('Failed to reject central approval item on backend:', err)
    );
  };

  const dismissCentralAlert = (id: string) => {
    setCentralAlerts((prev) => prev.map((alt) => (alt.id === id ? { ...alt, isRead: true } : alt)));
  };

  return (
    <ERPContext.Provider
      value={{
        currentUser,
        setCurrentUser,
        availableEmployees: derived('availableEmployees', [employees], () => deduplicateEmployees(employees || [])),
        assignableStaff: derived('assignableStaff', [employees, staffDirectory], () => deduplicateEmployees([
          // hasAccess (some ERP access is set for them) comes from the directory, which everyone can read
          ...(employees || []).map((e) => ({ ...e, hasAccess: (staffDirectory.find((d) => d.id === e.id) as any)?.hasAccess })),
          ...staffDirectory.filter((d) => !(employees || []).some((e) => e.id === d.id)),
        ])),
        isAuthenticated,
        isInitialLoading,
        isRouteDataLoading: routeModuleLoading || (isAuthenticated && !bootstrapSynced),
        loadedModules: loadedModuleKeys,
        dataPreload,
        retryDataPreload,
        skipDataPreload,
        isAuthReady,
        login,
        loginWithBackend,
        logout,
        updateCurrentUserProfile,
        changePassword,
        activeDepartment,
        setActiveDepartment,
        sidebarCollapsed,
        setSidebarCollapsed,
        sidebarMobileOpen,
        setSidebarMobileOpen,
        isSearchOpen,
        setIsSearchOpen,
        can,
        hasDepartmentAccess,
        updateEmployeePermissions,
        company,
        updateCompany,
        numbering,
        updateNumbering,
        addNumbering,
        resetNumbering,
        getNextDocNumber,
        departments,
        addDepartment,
        updateDepartment,
        deleteDepartment,
        roles,
        addRole,
        updateRole,
        deleteRole,
        employees,
        addEmployee,
        updateEmployee,
        deleteEmployee,
        deactivateEmployee,
        activateEmployee,
        refreshEmployees,
        refreshCurrentUser,
        resetEmployeePassword,
        leads: derived('leads', [leads], () => deduplicateLeads(leads)),
        addLead,
        updateLead,
        deleteLead,
        convertLeadToCustomer,
        customers: derived('customers', [customers], () => deduplicateCustomers(customers)),
        addCustomer,
        updateCustomer,
        deleteCustomer,
        contacts: sortByLatestDesc(contacts),
        addContact,
        enquiries: sortByLatestDesc(enquiries),
        addEnquiry,
        updateEnquiry,
        deleteEnquiry,
        convertLeadToEnquiry,
        opportunities: sortByLatestDesc(opportunities),
        addOpportunity,
        updateOpportunity,
        followUps: sortByLatestDesc(followUps),
        addFollowUp,
        updateFollowUp,
        completeFollowUp,
        siteVisits: sortByLatestDesc(siteVisits),
        addSiteVisit,
        updateSiteVisit,
        deleteSiteVisit,
        exhibitions: sortByLatestDesc(exhibitions),
        addExhibition,
        updateExhibition,
        deleteExhibition,
        quotations: derived('quotations', [quotations], () => deduplicateQuotations(quotations)),
        addQuotation,
        addQuotationRevision,
        updateQuotationStatus,
        updateQuotationRevision,
        updateQuotationFull,
        customerPOs: derived('customerPOs', [customerPOs], () => deduplicateCustomerPOs(customerPOs)),
        addCustomerPO,
        updateCustomerPO,
        deleteCustomerPO,
        convertCustomerPOToSalesOrder,
        salesOrders: derived('salesOrders', [salesOrders], () => deduplicateSalesOrders(salesOrders)),
        addSalesOrder,
        updateSalesOrder,
        deleteSalesOrder,
        refreshSalesOrders,
        createProjectFromSalesOrder,
        createProjectFromSalesOrderAsync,
        createProjectFromCustomerPO,
        createProjectFromLead,
        projectJobs: derived('projectJobs', [projectJobs], () => deduplicateProjects(projectJobs)),
        isProjectsLoading,
        updateProject,
        deleteProject,
        projectTasks: sortByLatestDesc(projectTasks),
        addProjectTask,
        updateProjectTask,
        deleteProjectTask,
        masterTasks,
        addMasterTask,
        addMasterTasksBatch,
        updateMasterTask,
        deleteMasterTask,
        projectPlanningRecords,
        saveProjectPlanningRecord,
        deleteProjectPlanningRecord,
        updateProjectPlanningTaskStatus,
        dispatchProjectPlanningToDepartments,
        updateProjectPlanningTaskSupervisorProgress,
        projectPlanningStages: derived('projectPlanningStages', [projectPlanningStages], () => deduplicatePlanningStages(projectPlanningStages)),
        updatePlanningStage,
        generateDefaultPlanningStages,
        addPlanningStage,
        deletePlanningStage,
        reorderPlanningStages,
        markPlanningStageCompleted,
        savePlanningStagesToDatabase,
        clearAndResetPlanningStages,
        syncProjects,
        departmentAssignments,
        assignDepartment,
        projectMilestones: sortByLatestDesc(projectMilestones),
        addProjectMilestone,
        updateProjectMilestone,
        projectIssues: sortByLatestDesc(projectIssues),
        addProjectIssue,
        resolveProjectIssue,
        projectDelays: sortByLatestDesc(projectDelays),
        addProjectDelay,
        changeRequests: sortByLatestDesc(changeRequests),
        addCustomerChangeRequest,
        approveChangeRequest,
        projectDocuments: sortByLatestDesc(projectDocuments),
        addProjectDocument,
        projectCosts: sortByLatestDesc(projectCosts),
        updateProjectCost,
        projectComments: sortByLatestDesc(projectComments),
        addProjectComment,
        projectApprovals,
        approveProjectAction,
        projectActivities,
        logProjectActivity,
        designJobs: derived('designJobs', [designJobs], () => deduplicateDesignJobs(designJobs)),
        addDesignJob,
        createDesignJobFromPlan,
        updateDesignJob,
        completeDesignJob,
        customerRequirements: sortByLatestDesc(customerRequirements),
        addCustomerRequirement,
        approveCustomerRequirement,
        designTasks: sortByLatestDesc(designTasks),
        addDesignTask,
        updateDesignTask,
        drawings2D: sortByLatestDesc(drawings2D),
        addDrawing2D,
        designs3D: sortByLatestDesc(designs3D),
        addDesign3D,
        assemblyDrawings: sortByLatestDesc(assemblyDrawings),
        addAssemblyDrawing,
        partDrawings: sortByLatestDesc(partDrawings),
        addPartDrawing,
        boms: derived('boms', [boms], () => deduplicateBOMs(boms)),
        addBOM,
        updateBOM,
        bomRevisions: sortByLatestDesc(bomRevisions),
        addBOMRevision,
        designRevisions: sortByLatestDesc(designRevisions),
        addDesignRevision,
        designReviews: sortByLatestDesc(designReviews),
        addDesignReview,
        technicalDocuments: sortByLatestDesc(technicalDocuments),
        addTechnicalDocument,
        releaseDesignToManufacturing,
        revokeDesignRelease,
        approveDesignJob,
        disapproveDesignJob,
        suppliers: sortByLatestDesc(suppliers),
        addSupplier,
        updateSupplier,
        deleteSupplier,
        supplierContacts: sortByLatestDesc(supplierContacts),
        addSupplierContact,
        materialRequirements: sortByLatestDesc(materialRequirements),
        addMaterialRequirement,
        purchaseRequisitions: sortByLatestDesc(purchaseRequisitions),
        addPurchaseRequisition,
        approvePurchaseRequisition,
        rejectPurchaseRequisition,
        updatePurchaseRequisitionStatus,
        rfqs: sortByLatestDesc(rfqs),
        addRFQ,
        updateRFQ,
        deleteRFQ,
        supplierQuotations: sortByLatestDesc(supplierQuotations),
        addSupplierQuotation,
        updateSupplierQuotation,
        deleteSupplierQuotation,
        approveSupplierQuotation,
        quotationComparisons: sortByLatestDesc(quotationComparisons),
        addQuotationComparison,
        updateQuotationComparison,
        deleteQuotationComparison,
        approveQuotationComparison,
        purchaseOrders: sortByLatestDesc(purchaseOrders),
        addPurchaseOrder,
        updatePurchaseOrder,
        deletePurchaseOrder,
        approvePurchaseOrder,
        poRevisions: sortByLatestDesc(poRevisions),
        addPORevision,
        purchaseFollowUps: sortByLatestDesc(purchaseFollowUps),
        addPurchaseFollowUp,
        purchaseReturns: sortByLatestDesc(purchaseReturns),
        addPurchaseReturn,
        itemMasters: sortByLatestDesc(activeItemMasters),
        allItemMasters: sortByLatestDesc(itemMasters),
        addItemMaster,
        updateItemMaster,
        deleteItemMaster,
        itemCategories,
        addItemCategory,
        uoms,
        addUOM,
        warehouses,
        addWarehouse,
        updateWarehouse,
        warehouseLocations,
        addWarehouseLocation,
        openingStocks,
        addOpeningStock,
        goodsReceipts: derived('goodsReceipts', [goodsReceipts], () => deduplicateGoodsReceipts(goodsReceipts)),
        addGRN,
        inwardGRNToStock,
        inspectGRN,
        qcInspections: sortByLatestDesc(qcInspections),
        addQCInspection,
        approveQCInspection,
        stockBalances,
        updateStockBalance,
        stockReservations,
        addStockReservation,
        releaseStockReservation,
        materialIssues: sortByLatestDesc(materialIssues),
        addMaterialIssue,
        materialReturns: sortByLatestDesc(materialReturns),
        addMaterialReturn,
        stockTransfers: sortByLatestDesc(stockTransfers),
        addStockTransfer,
        stockAdjustments: sortByLatestDesc(stockAdjustments),
        addStockAdjustment,
        scrapEntries: sortByLatestDesc(scrapEntries),
        addScrapEntry,
        physicalStockCounts: sortByLatestDesc(physicalStockCounts),
        addPhysicalStockCount,
        stockLedgers,
        logStockLedgerEntry,
        manufacturingJobs: sortByLatestDesc(manufacturingJobs),
        addManufacturingJob,
        updateManufacturingJob,
        productionPlans: sortByLatestDesc(productionPlans),
        addProductionPlan,
        workOrders: sortByLatestDesc(workOrders),
        addWorkOrder,
        releaseWorkOrder,
        productionOrders: sortByLatestDesc(productionOrders),
        addProductionOrder,
        routingOperations,
        addRoutingOperation,
        workCenters,
        addWorkCenter,
        updateWorkCenter,
        productionSchedules: sortByLatestDesc(productionSchedules),
        addProductionSchedule,
        mrpRequirements,
        productionEntries: sortByLatestDesc(productionEntries),
        recordProductionEntry,
        updateProductionEntry,
        deleteProductionEntry,
        wipRecords: sortByLatestDesc(wipRecords),
        productionHolds: sortByLatestDesc(productionHolds),
        addProductionHold,
        resumeProductionHold,
        reworkOrders: sortByLatestDesc(reworkOrders),
        addReworkOrder,
        productionScraps: sortByLatestDesc(productionScraps),
        addProductionScrap,
        productionCompletions,
        completeWorkOrder,
        finishedGoods: sortByLatestDesc(finishedGoods),
        addFinishedGoods,
        updateFinishedGoods,
        deleteFinishedGoods,
        dispatchOrders: sortByLatestDesc(dispatchOrders),
        addDispatchOrder,
        updateDispatchOrder,
        deleteDispatchOrder,
        markDispatchInTransit,
        markDispatchDelivered,
        productionCosts,

        // Module 7 Accounting exports
        financialYears,
        closeFinancialYear,
        chartOfAccounts,
        addChartOfAccount,
        accountGroups,
        addAccountGroup,
        taxMasters,
        addTaxMaster,
        tdsMasters,
        addTDSMaster,
        costCenters,
        addCostCenter,
        salesInvoices: sortByLatestDesc(salesInvoices),
        addSalesInvoice,
        approveSalesInvoice,
        updateSalesInvoicePayment,
        purchaseInvoices: sortByLatestDesc(purchaseInvoices),
        addPurchaseInvoice,
        postPurchaseInvoice,
        deletePurchaseInvoice,
        updatePurchaseInvoicePayment,
        creditNotes: sortByLatestDesc(creditNotes),
        addCreditNote,
        updateCreditNote,
        deleteCreditNote,
        debitNotes: sortByLatestDesc(debitNotes),
        addDebitNote,
        updateDebitNote,
        deleteDebitNote,
        customerReceipts: sortByLatestDesc(customerReceipts),
        addCustomerReceipt,
        deleteCustomerReceipt,
        supplierPayments: sortByLatestDesc(supplierPayments),
        addSupplierPayment,
        deleteSupplierPayment,
        journalEntries: sortByLatestDesc(journalEntries),
        addJournalEntry,
        deleteJournalEntry,
        contraEntries: sortByLatestDesc(contraEntries),
        addContraEntry,
        deleteContraEntry,
        expenseEntries: sortByLatestDesc(expenseEntries),
        addExpenseEntry,
        updateExpenseEntry,
        deleteExpenseEntry,
        approveExpenseEntry,
        bankAccounts,
        addBankAccount,
        updateBankAccount,
        deleteBankAccount,
        bankTransactions: sortByLatestDesc(bankTransactions),
        bankReconciliations,
        reconcileBankTransaction,
        fixedAssets: sortByLatestDesc(fixedAssets),
        addFixedAsset,
        updateFixedAsset,
        deleteFixedAsset,
        depreciationEntries: sortByLatestDesc(depreciationEntries),
        runDepreciation,
        jobCostings,
        receivableAging,
        payableAging,

        // Module 8 Maintenance & Services exports
        internalAssets: sortByLatestDesc(internalAssets),
        addInternalAsset,
        updateInternalAsset,
        customerMachines: sortByLatestDesc(customerMachines),
        addCustomerMachine,
        updateCustomerMachine,
        serviceRequests: sortByLatestDesc(serviceRequests),
        addServiceRequest,
        updateServiceRequestStatus,
        updateServiceRequest,
        deleteServiceRequest,
        breakdowns: sortByLatestDesc(breakdowns),
        addBreakdown,
        updateBreakdownStatus,
        preventivePlans: sortByLatestDesc(preventivePlans),
        addPreventivePlan,
        servicePlanningItems: sortByLatestDesc(servicePlanningItems),
        serviceVisits: sortByLatestDesc(serviceVisits),
        addServiceVisit,
        updateServiceVisitStatus,
        serviceWorkOrders: sortByLatestDesc(serviceWorkOrders),
        addServiceWorkOrder,
        updateWorkOrderStatus,
        servicePartIssues: sortByLatestDesc(servicePartIssues),
        addServicePartIssue,
        servicePartReturns: sortByLatestDesc(servicePartReturns),
        addServicePartReturn,
        serviceReports: sortByLatestDesc(serviceReports),
        addServiceReport,
        warranties: sortByLatestDesc(warranties),
        amcContracts: sortByLatestDesc(amcContracts),
        addAMCContract,
        serviceContracts: sortByLatestDesc(serviceContracts),
        downtimeRecords: sortByLatestDesc(downtimeRecords),
        addDowntimeRecord,
        maintenanceCosts: sortByLatestDesc(maintenanceCosts),
        addMaintenanceCost,
        checklistTemplates,
        technicians,

        // Module 9 HR & Payroll exports
        designations,
        addDesignation,
        updateDesignation,
        employeeDocuments: sortByLatestDesc(employeeDocuments),
        addEmployeeDocument,
        deleteEmployeeDocument,
        updateEmployeeDocumentStatus,
        employeeOnboardings: sortByLatestDesc(employeeOnboardings),
        addEmployeeOnboarding,
        updateEmployeeOnboardingStatus,
        deleteEmployeeOnboarding,
        toggleOnboardingChecklistTask,
        employeeTransfers: sortByLatestDesc(employeeTransfers),
        addEmployeeTransfer,
        updateEmployeeTransfer,
        deleteEmployeeTransfer,
        employeePromotions: sortByLatestDesc(employeePromotions),
        addEmployeePromotion,
        updateEmployeePromotion,
        deleteEmployeePromotion,
        employeeExits: sortByLatestDesc(employeeExits),
        addEmployeeExit,
        updateEmployeeExit,
        deleteEmployeeExit,
        updateEmployeeExitClearance,
        fullAndFinalSettlements: sortByLatestDesc(fullAndFinalSettlements),
        addFullAndFinalSettlement,
        updateFinalSettlementStatus,
        deleteFullAndFinalSettlement,
        shiftMasters,
        addShiftMaster,
        updateShiftMaster,
        deleteShiftMaster,
        shiftRosters: sortByLatestDesc(shiftRosters),
        addShiftRoster,
        updateShiftRoster,
        deleteShiftRoster,
        holidays,
        addHoliday,
        updateHoliday,
        deleteHoliday,
        attendanceRecords: sortByLatestDesc(attendanceRecords),
        markAttendance,
        updateAttendanceRecord,
        leaveTypes,
        addLeaveType,
        leaveBalances,
        leaveRequests: sortByLatestDesc(leaveRequests),
        addLeaveRequest,
        updateLeaveRequestStatus,
        wfhRequests: sortByLatestDesc(wfhRequests),
        addWFHRequest,
        updateWFHRequestStatus,
        updateWFHRequest,
        deleteWFHRequest,
        missedPunchRequests: sortByLatestDesc(missedPunchRequests),
        addMissedPunchRequest,
        updateMissedPunchStatus,
        updateMissedPunchRequest,
        deleteMissedPunchRequest,
        attendanceRegularizations: sortByLatestDesc(attendanceRegularizations),
        addAttendanceRegularization,
        updateAttendanceRegularizationStatus,
        overtimeRecords: sortByLatestDesc(overtimeRecords),
        addOvertimeRecord,
        updateOvertimeStatus,
        updateOvertimeRecord,
        deleteOvertimeRecord,
        earlyCheckoutRequests: sortByLatestDesc(earlyCheckoutRequests),
        addEarlyCheckoutRequest,
        updateEarlyCheckoutStatus,
        updateEarlyCheckoutRequest,
        deleteEarlyCheckoutRequest,
        salaryComponents,
        addSalaryComponent,
        updateSalaryComponent,
        salaryStructures,
        addSalaryStructure,
        updateSalaryStructure,
        payrollRecords: sortByLatestDesc(payrollRecords),
        generateMonthlyPayroll,
        updatePayrollStatus,
        employeeAdvanceLoans: sortByLatestDesc(employeeAdvanceLoans),
        addEmployeeAdvanceLoan,
        updateEmployeeAdvanceLoan,
        reimbursementExpenses: sortByLatestDesc(reimbursementExpenses),
        addReimbursementExpense,
        updateReimbursementStatus,
        kpiMasters,
        addKPIMaster,
        employeeAppraisals: sortByLatestDesc(employeeAppraisals),
        addEmployeeAppraisal,
        updateAppraisalStatus,
        updateEmployeeAppraisal,
        deleteEmployeeAppraisal,
        trainingPrograms: sortByLatestDesc(trainingPrograms),
        addTrainingProgram,
        updateTrainingStatus,
        jobPositions: sortByLatestDesc(jobPositions),
        addJobPosition,
        updateJobPositionStatus,
        candidateProfiles: sortByLatestDesc(candidateProfiles),
        addCandidateProfile,
        updateCandidateStatus,
        interviewRecords: sortByLatestDesc(interviewRecords),
        addInterviewRecord,
        offerLetters: sortByLatestDesc(offerLetters),
        addOfferLetter,
        updateOfferLetterStatus,



        job360List,
        centralApprovals,
        centralAlerts,
        jobProfitabilityList,
        customer360List,
        supplier360List,
        item360List,
        employee360List,
        activeRoleView,
        setActiveRoleView,
        approveCentralItem,
        rejectCentralItem,
        dismissCentralAlert,

        jobs,
        selectedJobForModal,
        openJobModal,
        closeJobModal,
        updateJobStatus,
        auditLogs: sortByLatestDesc(auditLogs),
        loadAuditLogs,
        logAction,
        notifications: sortByLatestDesc(notifications),
        markNotificationRead,
        markAllNotificationsRead,
        deleteNotification,
        clearAllNotifications,
        sendNotification,

        testCases,
        updateTestCaseStatus,
        resetTestCases,
        runAllMTOVerifications,
        bugTickets: sortByLatestDesc(bugTickets),
        addBugTicket,
        updateBugTicketStatus,
        backupRecords: sortByLatestDesc(backupRecords),
        createBackupRecord,
        restoreBackupRecord,
        dataImportLogs: sortByLatestDesc(dataImportLogs),
        executeDataImport,
        securityChecks,
        goLiveChecklist,
        toggleGoLiveItem,
      }}
    >
      {children}
      {process.env.NEXT_PUBLIC_E2E_HOOK === '1' && <E2EHook />}
    </ERPContext.Provider>
  );
}

/** Test builds only (NEXT_PUBLIC_E2E_HOOK=1): lets the end-to-end test call the same actions the buttons call. */
function E2EHook() {
  const ctx = useContext(ERPContext);
  useEffect(() => { (window as any).__erp = ctx; });
  return null;
}

export function useERP() {
  const context = useContext(ERPContext);
  if (!context) {
    throw new Error('useERP must be used within an ERPProvider');
  }
  return context;
}
