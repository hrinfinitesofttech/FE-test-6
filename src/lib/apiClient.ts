/**
 * UMA Techno Fab Private Limited - ERP API Client
 * Connects Next.js frontend to Django REST Framework backend on PythonAnywhere.
 */

import { canDoOnPage, findPageByPath, getPageGrants, isTrueSuperAdmin, isUniversalPath } from './pageRegistry';
import { toast } from '../context/ToastContext';

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || 'https://erpuma.pythonanywhere.com/api';

export class ApiError extends Error {
  constructor(public status: number, message: string, public data?: any) {
    super(message);
    this.name = 'ApiError';
  }
}

// Auto-authentication helper with Inflight Deduplication & Fast Failure Cooldown
let inflightAuthPromise: Promise<string | null> | null = null;
let lastAuthFailureTime = 0;
const AUTH_FAILURE_COOLDOWN_MS = 30000; // 30s cooldown on login failure to prevent hammering backend

async function getOrRefreshToken(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  const token = localStorage.getItem('access_token');
  if (token) return token;

  const refreshToken = localStorage.getItem('refresh_token');
  if (!refreshToken) return null;

  // Deduplicate concurrent authentication refresh requests
  if (inflightAuthPromise) {
    return inflightAuthPromise;
  }

  inflightAuthPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/token/refresh/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh: refreshToken }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.access) {
          localStorage.setItem('access_token', data.access);
          return data.access;
        }
      } else {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('UMA_ERP_currentUser');
        if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
          window.dispatchEvent(new Event('uma_session_expired'));
        }
      }
    } catch (err) {
      console.warn('Auto-refresh token failed:', err);
    } finally {
      inflightAuthPromise = null;
    }
    return null;
  })();

  return inflightAuthPromise;
}

/**
 * A PATCH / PUT changes only the fields it sends. The normaliser below was written for creating records and also fills
 * defaults (supplierName 'Supplier', supplierId '', a new document number, today's date ...). On an update those defaults
 * overwrote real data or were rejected (e.g. approving a supplier quotation failed with "supplierId may not be blank").
 * For updates we keep only what the caller sent plus snake_case / camelCase copies of those same values.
 */
function normalizePayload(endpoint: string, body: any, method = 'POST'): any {
  const out = normalizePayloadAll(endpoint, body, method);
  const m = (method || '').toUpperCase();
  if ((m !== 'PATCH' && m !== 'PUT') || !body || typeof body !== 'object' || Array.isArray(body) || !out || typeof out !== 'object') return out;
  const sentValues = Object.values(body).filter((v) => v !== '' && v !== null && v !== undefined);
  const same = (a: any, b: any) => a === b || (typeof a === 'object' && typeof b === 'object' && JSON.stringify(a) === JSON.stringify(b));
  const kept: any = {};
  for (const [k, v] of Object.entries(out)) {
    if (k in body) kept[k] = v;                                    // a field the caller sent (possibly converted)
    else if (sentValues.some((sv) => same(sv, v))) kept[k] = v;     // an alias copy of a sent field (supplierId -> supplier_id)
  }
  return kept;
}

function normalizePayloadAll(endpoint: string, body: any, method = 'POST'): any {
  if (!body || typeof body !== 'object') return body;
  if (Array.isArray(body)) return body;
  const d = { ...body };
  const ep = endpoint.toLowerCase();
  const nowStr = new Date().toISOString().split('T')[0];
  const isPatchOrPut = method === 'PATCH' || method === 'PUT';

  // Nesting module: payloads are already in the shape the API expects; do not inject fallback ids
  if (ep.includes('/nesting/') || ep.includes('/bom-templates') || ep.includes('/planning-records') || ep.includes('/wage-sheet/') || ep.includes('/approval-routes/') || ep.includes('/reset-password')) return d;

  // Master Tasks Normalization
  if (ep.includes('/master-tasks')) {
    if (d.taskCode && !d.task_code) d.task_code = d.taskCode;
    if (d.taskName && !d.task_name) d.task_name = d.taskName;
    if (d.departmentId && !d.department_id) d.department_id = d.departmentId;
    if (d.estimatedDays !== undefined && d.estimated_days === undefined) d.estimated_days = Number(d.estimatedDays);
    if (d.estimatedHours !== undefined && d.estimated_hours === undefined) d.estimated_hours = Number(d.estimatedHours);
    return d;
  }

  // Only assign fallback ID for POST (creation) requests, NEVER for PATCH/PUT updates!
  if (!isPatchOrPut) {
    d.id = d.id || d.salesOrderNumber || d.sales_order_number || d.code || d.departmentCode || d.department_code || d.leadNumber || d.leadNo || d.customerCode || d.enquiryNo || d.opportunityNo || d.quotationNumber || d.poNumber || d.soNumber || d.job_number || d.designJobNumber || d.bomNumber || d.supplierCode || d.vendorCode || d.requisitionNumber || d.rfqNumber || d.itemCode || d.warehouseCode || d.grnNumber || d.inspectionNumber || d.issueNumber || d.transferNumber || d.workCenterCode || d.planNumber || d.workOrderNumber || d.assetCode || d.requestNumber || d.designationCode || d.leaveNumber || d.loanNumber || d.invoiceNumber || d.receiptNumber || d.paymentNumber || d.expenseNumber || `DOC-${Date.now().toString().slice(-6)}`;
  }

  // Organization & Employees
  if (ep.includes('/departments')) {
    d.code = d.code || d.departmentCode || d.department_code || d.id || 'DEPT';
    d.name = d.name || d.departmentName || d.code;
  } else if (ep.includes('/roles')) {
    d.id = d.id || d.code || d.roleCode || `ROLE-${Date.now().toString().slice(-4)}`;
    d.role_code = d.role_code || d.roleCode || d.code || d.id;
    d.name = d.name || 'Role';
    d.department = d.department || 'Production';
  } else if (ep.includes('/employees')) {
    d.username = d.username || (d.email ? d.email.split('@')[0] : (d.employeeId || d.id || `emp_${Date.now()}`));
    d.employee_id = d.employee_id || d.employeeId || d.id || `EMP-${Date.now().toString().slice(-4)}`;
    d.first_name = d.first_name || d.firstName || 'First';
    d.last_name = d.last_name || d.lastName || 'Last';
    d.email = d.email || `${d.username}@umaerp.com`;
  }
  // CRM
  else if (ep.includes('/leads')) {
    if (isPatchOrPut) {
      delete d.id;
      delete d.lead_no;
      delete d.leadNo;
      const fieldMap: Record<string, string> = {
        companyName: 'company_name',
        contactPerson: 'contact_person',
        productName: 'product_name',
        altMobile: 'alt_mobile',
        machineType: 'machine_type',
        requirementDescription: 'requirement_description',
        expectedDelivery: 'expected_delivery',
        assignedSalesPersonId: 'assigned_sales_person_id',
        assignedSalesPersonName: 'assigned_sales_person_name',
        nextFollowUpDate: 'next_follow_up_date',
        createdDate: 'created_date',
        convertedCustomerId: 'converted_customer_id',
        convertedEnquiryId: 'converted_enquiry_id',
        convertedOpportunityId: 'converted_opportunity_id',
        exhibitionId: 'exhibition_id',
        exhibitionName: 'exhibition_name',
      };
      for (const [camel, snake] of Object.entries(fieldMap)) {
        if (d[camel] !== undefined && d[snake] === undefined) {
          d[snake] = d[camel];
        }
      }
      if (d.expected_delivery === null) d.expected_delivery = '';
      if (d.next_follow_up_date === null) d.next_follow_up_date = '';
    } else {
      d.lead_no = d.lead_no || d.leadNo || d.id;
      d.leadNo = d.lead_no;
      d.company_name = d.company_name || d.companyName || '';
      d.companyName = d.company_name;
      d.contact_person = d.contact_person || d.contactPerson || '';
      d.contactPerson = d.contact_person;
      d.product_name = d.product_name || d.productName || d.requirementDescription || '';
      d.productName = d.product_name;
      d.mobile = d.mobile || d.phone || '';
      d.alt_mobile = d.alt_mobile || d.altMobile || '';
      d.country = d.country || 'India';
      d.machine_type = d.machine_type || d.machineType || '';
      d.requirement_description = d.requirement_description || d.requirementDescription || '';
      d.expected_delivery = (d.expected_delivery !== undefined && d.expected_delivery !== null) ? String(d.expected_delivery) : (d.expectedDelivery ? String(d.expectedDelivery) : '');
      d.next_follow_up_date = (d.next_follow_up_date !== undefined && d.next_follow_up_date !== null) ? String(d.next_follow_up_date) : (d.nextFollowUpDate ? String(d.nextFollowUpDate) : '');
      d.exhibition_id = d.exhibition_id || d.exhibitionId || '';
      d.exhibition_name = d.exhibition_name || d.exhibitionName || '';
      d.assigned_sales_person_id = d.assigned_sales_person_id || d.assignedSalesPersonId || '';
      d.assigned_sales_person_name = d.assigned_sales_person_name || d.assignedSalesPersonName || '';
      d.created_date = d.created_date || d.createdDate || nowStr;
    }
  } else if (ep.includes('/customers')) {
    d.companyName = d.companyName || d.company_name || d.name || '';
    d.contactPerson = d.contactPerson || d.contact_person || d.name || '';
    d.mobile = d.mobile || d.phone || '';
  } else if (ep.includes('/enquiries')) {
    d.customer_id = d.customer_id || d.customerId || '';
    d.customerId = d.customerId || d.customer_id || '';
    d.customer_name = d.customer_name || d.customerName || '';
    d.customerName = d.customerName || d.customer_name || '';
    d.contact_person = d.contact_person || d.contactPerson || '';
    d.contactPerson = d.contactPerson || d.contact_person || '';
    d.contact_mobile = d.contact_mobile || d.contactMobile || d.mobile || d.phone || '';
    d.contactMobile = d.contactMobile || d.contact_mobile || '';
    d.customer_email = d.customer_email || d.customerEmail || d.email || '';
    d.customerEmail = d.customerEmail || d.customer_email || '';
    d.lead_id = d.lead_id || d.leadId || '';
    d.leadId = d.leadId || d.lead_id || '';
    d.machine_product = d.machine_product || d.machineProduct || d.productName || '';
    d.machineProduct = d.machineProduct || d.machine_product || '';
    d.requirement = d.requirement || d.title || d.specification || '';
    d.specification = d.specification !== undefined ? d.specification : (d.requirement || '');
    d.quantity = d.quantity !== undefined && d.quantity !== null && d.quantity !== '' ? Number(d.quantity) : 1;
    d.expected_delivery = d.expected_delivery || d.expectedDelivery || '';
    d.expectedDelivery = d.expectedDelivery || d.expected_delivery || '';
    d.assigned_person_id = d.assigned_person_id || d.assignedPersonId || '';
    d.assignedPersonId = d.assignedPersonId || d.assigned_person_id || '';
    d.assigned_person_name = d.assigned_person_name || d.assignedPersonName || '';
    d.assignedPersonName = d.assignedPersonName || d.assigned_person_name || '';
    d.status = d.status || 'new';
    d.date = d.date || d.enquiryDate || nowStr;
    d.enquiry_date = d.enquiry_date || d.enquiryDate || d.date || nowStr;
    d.enquiryDate = d.enquiryDate || d.enquiry_date || d.date || nowStr;
    d.machine_type = d.machine_type || d.machineType || '';
    d.material_grade = d.material_grade || d.materialGrade || '';
    d.unit_of_measure = d.unit_of_measure || d.unitOfMeasure || 'Unit';
    d.operating_conditions = d.operating_conditions || d.operatingConditions || '';
    d.technical_clarifications = d.technical_clarifications || d.technicalClarifications || '';
  } else if (ep.includes('/followups')) {
    d.lead_or_customer_id = d.lead_or_customer_id || d.leadOrCustomerId || d.customerId || d.leadId || '';
    d.lead_or_customer_name = d.lead_or_customer_name || d.leadOrCustomerName || d.customerName || '';
    d.entity_type = d.entity_type || d.entityType || 'lead';
    d.enquiry_id = d.enquiry_id || d.enquiryId || '';
    d.quotation_id = d.quotation_id || d.quotationId || '';
    d.outcome = d.outcome || '';
    d.customer_response = d.customer_response || d.customerResponse || '';
  } else if (ep.includes('/visits')) {
    d.lead_id = d.lead_id || d.leadId || '';
    d.enquiry_id = d.enquiry_id || d.enquiryId || '';
    d.site_measurements = d.site_measurements || d.siteMeasurements || '';
    d.operating_conditions = d.operating_conditions || d.operatingConditions || '';
    d.technical_observations = d.technical_observations || d.technicalObservations || '';
    d.pending_clarifications = d.pending_clarifications || d.pendingClarifications || '';
  } else if (ep.includes('/opportunities')) {
    d.customerId = d.customerId || d.customer_id || '';
    d.customerName = d.customerName || d.customer_name || '';
    d.machineProduct = d.machineProduct || d.productName || d.title || '';
    d.expectedValue = d.expectedValue || d.estimatedValue || 0;
  } else if (ep.includes('/sales-orders')) {
    if (d.salesOrderNumber || d.sales_order_number || d.soNumber) {
      d.sales_order_number = d.sales_order_number || d.salesOrderNumber || d.soNumber;
      d.salesOrderNumber = d.sales_order_number;
    }
    if (!isPatchOrPut && !d.id && d.sales_order_number) {
      d.id = d.sales_order_number;
    }
    if (d.deliveryDate && !d.target_delivery_date) {
      d.target_delivery_date = d.deliveryDate;
    }
    if (d.orderValue !== undefined && d.grand_total === undefined) {
      d.grand_total = Number(d.orderValue);
      d.total_amount = Number(d.orderValue);
    }
  } else if (ep.includes('/customer-pos')) {
    if (d.poNumber || d.po_number) {
      d.po_number = d.po_number || d.poNumber;
      d.poNumber = d.po_number;
    }
    if (!isPatchOrPut && !d.id && d.po_number) {
      d.id = d.po_number;
    }
    if (d.poAmount !== undefined && d.po_value === undefined) {
      d.po_value = Number(d.poAmount);
    }
  }
  // Projects
  else if (ep.includes('/projects')) {
    d.customerId = d.customerId || d.customer_id || '';
    d.customer_id = d.customerId;
    const resolvedCustName = d.customerName || d.customer_name || d.client_name || d.clientName || '';
    if (resolvedCustName && resolvedCustName !== 'Customer') {
      d.customerName = resolvedCustName;
      d.customer_name = resolvedCustName;
    } else {
      d.customerName = d.customerName || d.customer_name || 'Customer';
      d.customer_name = d.customerName;
    }
    const resolvedProdName = d.productName || d.product_name || d.title || d.machineProduct || d.machine_product || '';
    if (resolvedProdName && resolvedProdName !== 'Project Work') {
      d.productName = resolvedProdName;
      d.product_name = resolvedProdName;
    } else {
      d.productName = d.productName || d.product_name || d.title || 'Process Equipment';
      d.product_name = d.productName;
    }
    d.startDate = d.startDate || d.start_date || nowStr;
    d.start_date = d.startDate;
    d.targetDeliveryDate = d.targetDeliveryDate || d.target_delivery_date || d.deliveryDate || d.delivery_date || nowStr;
    d.target_delivery_date = d.targetDeliveryDate;
    if (d.projectNumber || d.project_number) {
      d.projectNumber = d.projectNumber || d.project_number;
      d.project_number = d.projectNumber;
    }
    if (d.jobNumber || d.job_number) {
      d.jobNumber = d.jobNumber || d.job_number;
      d.job_number = d.jobNumber;
    }
    if (d.salesOrderId || d.sales_order_id) {
      d.salesOrderId = d.salesOrderId || d.sales_order_id;
      d.sales_order_id = d.salesOrderId;
    }
    if (d.salesOrderNumber || d.sales_order_number) {
      d.salesOrderNumber = d.salesOrderNumber || d.sales_order_number;
      d.sales_order_number = d.salesOrderNumber;
    }
    if (d.customerPoNumber || d.customer_po_number) {
      d.customerPoNumber = d.customerPoNumber || d.customer_po_number;
      d.customer_po_number = d.customerPoNumber;
    }
  }
  // Purchase
  else if (ep.includes('/suppliers')) {
    d.vendorCode = d.vendorCode || d.supplierCode || d.code || d.id || '';
    d.contactPerson = d.contactPerson || d.contact_person || d.name || '';
    d.mobile = d.mobile || d.phone || '';
  } else if (ep.includes('/rfqs')) {
    const due = new Date();
    due.setDate(due.getDate() + 7);
    d.dueDate = d.dueDate || d.due_date || due.toISOString().split('T')[0];
    d.rfqNumber = d.rfqNumber || d.rfq_number || d.id || `RFQ-2026-${Date.now().toString().slice(-4)}`;
    d.rfq_number = d.rfqNumber;
    d.rfqDate = d.rfqDate || d.date || nowStr;
    d.date = d.rfqDate;
  } else if (ep.includes('/supplier-quotations')) {
    d.quotationNumber = d.quotationNumber || d.quotation_number || d.id || `SQ-2026-${Date.now().toString().slice(-4)}`;
    d.quotation_number = d.quotationNumber;
    d.supplierId = d.supplierId || d.supplier_id || '';
    d.supplier_id = d.supplierId;
    d.supplierName = d.supplierName || d.supplier_name || 'Supplier';
    d.supplier_name = d.supplierName;
    d.date = d.date || d.quotationDate || nowStr;
    d.quotationDate = d.quotationDate || d.date || nowStr;
    d.valid_until = d.valid_until || d.validityDate || d.validUntil || nowStr;
    d.validityDate = d.validityDate || d.valid_until || d.validUntil || nowStr;
    d.validUntil = d.validUntil || d.valid_until || d.validityDate || nowStr;
  } else if (ep.includes('/purchase-orders')) {
    const deliv = new Date();
    deliv.setDate(deliv.getDate() + 14);
    d.poNumber = d.poNumber || d.po_number || d.id || `PO-2026-${Date.now().toString().slice(-4)}`;
    d.po_number = d.poNumber;
    d.supplierId = d.supplierId || d.supplier_id || '';
    d.supplier_id = d.supplierId;
    d.supplierName = d.supplierName || d.supplier_name || 'Supplier';
    d.supplier_name = d.supplierName;
    d.deliveryDate = d.deliveryDate || d.delivery_date || deliv.toISOString().split('T')[0];
    d.preparedBy = d.preparedBy || d.prepared_by || 'Purchase Officer';
    d.date = d.date || d.poDate || nowStr;
  } else if (ep.includes('/purchase-returns')) {
    d.returnNumber = d.returnNumber || d.return_number || d.id || `PRT-2026-${Date.now().toString().slice(-4)}`;
    d.return_number = d.returnNumber;
    d.supplierId = d.supplierId || d.supplier_id || '';
    d.supplier_name = d.supplierName || d.supplier_name || 'Supplier';
    d.reason = d.reason || 'Quality Rejection';
    d.date = d.date || d.returnDate || nowStr;
  }
  // Store
  else if (ep.includes('/grns')) {
    d.grnNumber = d.grnNumber || d.grn_number || d.id || `GRN-2026-${Date.now().toString().slice(-4)}`;
    d.grn_number = d.grnNumber;
    d.id = d.id || d.grnNumber;
    d.date = d.date || d.grnDate || d.receiptDate || nowStr;
    d.po_id = d.po_id || d.poId || '';
    d.po_number = d.po_number || d.poNumber || '';
    d.supplier_id = d.supplier_id || d.supplierId || '';
    d.supplier_name = d.supplier_name || d.supplierName || 'Supplier';
    d.challan_number = d.challan_number || d.deliveryChallanNumber || d.challanNumber || '';
    d.invoice_number = d.invoice_number || d.invoiceNumber || '';
    d.vehicle_number = d.vehicle_number || d.vehicleNumber || '';
    d.warehouse_id = d.warehouse_id || d.warehouseId || '';
    d.received_by = d.received_by || d.receivedBy || 'Store Officer';
    d.items = d.items || [];
  } else if (ep.includes('/warehouses')) {
    d.warehouseCode = d.warehouseCode || d.warehouse_code || d.code || d.id || 'WH-001';
    d.warehouse_code = d.warehouseCode;
    d.name = d.name || 'Main Warehouse';
  } else if (ep.includes('/qc-inspections')) {
    d.grnId = d.grnId || d.grn_id || 'GRN-001';
    d.grnNumber = d.grnNumber || d.grn_number || d.id || '';
    d.date = d.date || d.inspectionDate || nowStr;
  } else if (ep.includes('/material-issues')) {
    d.id = d.id || d.issueNumber || d.issue_number || `ISS-2026-${Date.now().toString().slice(-4)}`;
    d.issue_number = d.issue_number || d.issueNumber || d.id;
    d.issueNumber = d.issue_number;
    d.issue_date = d.issue_date || d.issueDate || d.date || nowStr;
    d.issueDate = d.issue_date;
    d.project_id = d.project_id || d.projectId || 'PRJ-2026-0001';
    d.projectId = d.project_id;
    d.job_number = d.job_number || d.jobId || d.jobNumber || '';
    d.jobId = d.job_number;
    d.work_order_id = d.work_order_id || d.workOrderNumber || d.workOrderId || '';
    d.workOrderNumber = d.work_order_id;
    d.bom_number = d.bom_number || d.bomNumber || '';
    d.bomNumber = d.bom_number;
    d.bom_revision = d.bom_revision || d.bomRevision || 'Rev-01';
    d.bomRevision = d.bom_revision;
    d.production_stage = d.production_stage || d.productionStage || 'Shell & Dish End Cutting / Rolling';
    d.productionStage = d.production_stage;
    d.department = d.department || 'Production';
    d.issued_to = d.issued_to || d.requestedBy || '';
    d.requestedBy = d.issued_to;
    d.issued_by = d.issued_by || d.issuedBy || '';
    d.issuedBy = d.issued_by;
    d.warehouse_id = d.warehouse_id || d.warehouseId || 'WH-001';
    d.warehouseId = d.warehouse_id;
    d.warehouse_name = d.warehouse_name || d.warehouseName || 'Main Raw Material Warehouse';
    d.warehouseName = d.warehouse_name;
    d.total_issue_value = Number(d.total_issue_value ?? d.totalIssueValue ?? 0);
    d.totalIssueValue = d.total_issue_value;
    d.notes = d.notes || d.remarks || '';
    d.remarks = d.notes;
    d.status = d.status || 'Fully Issued';
    d.items = d.items || [];
  } else if (ep.includes('/material-returns')) {
    d.id = d.id || d.returnNumber || d.return_number || `RET-2026-${Date.now().toString().slice(-4)}`;
    d.return_number = d.return_number || d.returnNumber || d.id;
    d.returnNumber = d.return_number;
    d.return_date = d.return_date || d.returnDate || d.date || nowStr;
    d.returnDate = d.return_date;
    d.project_id = d.project_id || d.projectId || 'PRJ-2026-0001';
    d.projectId = d.project_id;
    d.job_number = d.job_number || d.jobId || d.jobNumber || '';
    d.jobId = d.job_number;
    d.work_order_number = d.work_order_number || d.workOrderNumber || '';
    d.workOrderNumber = d.work_order_number;
    d.material_issue_number = d.material_issue_number || d.materialIssueNumber || '';
    d.materialIssueNumber = d.material_issue_number;
    d.department = d.department || 'Production';
    d.returned_by = d.returned_by || d.returnedBy || 'Shop Floor Supervisor';
    d.returnedBy = d.returned_by;
    d.received_by = d.received_by || d.receivedBy || '';
    d.receivedBy = d.received_by;
    d.warehouse_id = d.warehouse_id || d.warehouseId || 'WH-001';
    d.warehouseId = d.warehouse_id;
    d.warehouse_name = d.warehouse_name || d.warehouseName || 'Main Raw Material Warehouse';
    d.warehouseName = d.warehouse_name;
    d.total_return_value = Number(d.total_return_value ?? d.totalReturnValue ?? 0);
    d.totalReturnValue = d.total_return_value;
    d.notes = d.notes || d.remarks || '';
    d.remarks = d.notes;
    d.status = d.status || 'Completed';
    d.items = d.items || [];
  }
  // Production
  else if (ep.includes('/work-centers')) {
    d.workCenterCode = d.workCenterCode || d.center_code || d.code || d.id || 'WC-001';
    d.workCenterName = d.workCenterName || d.name || 'Work Center';
  } else if (ep.includes('/production-plans')) {
    d.planNumber = d.planNumber || d.plan_number || d.id || `PP-2026-${Date.now().toString().slice(-4)}`;
    d.plan_number = d.planNumber;
  }
  // Maintenance
  else if (ep.includes('/internal-assets')) {
    d.assetName = d.assetName || d.name || 'Industrial Asset';
    d.assetCode = d.assetCode || d.asset_code || d.code || d.id || 'AST-001';
  } else if (ep.includes('/service-requests')) {
    d.requestNumber = d.requestNumber || d.request_number || d.id || `SR-2026-${Date.now().toString().slice(-4)}`;
    d.request_number = d.requestNumber;
    d.requestDate = d.requestDate || d.date || nowStr;
    d.customerName = d.customerName || d.client_name || d.assetName || 'Client';
  } else if (ep.includes('/pm-plans')) {
    d.planNumber = d.planNumber || d.plan_number || d.id || `PM-2026-${Date.now().toString().slice(-4)}`;
    d.plan_number = d.planNumber;
    d.startDate = d.startDate || nowStr;
    const nextDue = new Date();
    nextDue.setDate(nextDue.getDate() + 30);
    d.nextDueDate = d.nextDueDate || nextDue.toISOString().split('T')[0];
  }
  // HR
  else if (ep.includes('/designations')) {
    d.designationCode = d.designationCode || d.code || d.id || 'DES-001';
    d.designationName = d.designationName || d.name || 'Designation';
  } else if (ep.includes('/leave-requests')) {
    d.id = d.id || d.leaveNumber || `LV-${Date.now().toString().slice(-4)}`;
    d.leaveNumber = d.id;
    d.employeeId = d.employeeId || d.employee_id || 'EMP-001';
    d.department = d.department || 'General';
    // The Leaves screen sends snake_case: a default here must never replace what the user picked
    if (!d.leave_type_id) d.leaveName = d.leaveName || d.leaveType || 'Casual Leave';
    d.appliedDate = d.appliedDate || d.date || nowStr;
    d.fromDate = d.fromDate || d.from_date || d.startDate || nowStr;
    d.toDate = d.toDate || d.to_date || d.endDate || nowStr;
    d.reason = d.reason || 'Personal / Sick Leave';
  } else if (ep.includes('/advance-loans') || ep.includes('/employee-advances')) {
    d.id = d.id || d.loanNumber || `ADV-${Date.now().toString().slice(-4)}`;
    d.loanNumber = d.id;
    d.employeeId = d.employeeId || d.employee_id || 'EMP-001';
    d.department = d.department || 'General';
    d.disbursementDate = d.disbursementDate || nowStr;
  } else if (ep.includes('/employee-onboardings')) {
    d.id = d.id || `ONB-${Date.now().toString().slice(-4)}`;
    d.designation = d.designation || d.position || 'Staff';
    d.department = d.department || 'Production';
    d.joiningDate = d.joiningDate || d.joining_date || nowStr;
  } else if (ep.includes('/employee-exits')) {
    d.id = d.id || `EXIT-${Date.now().toString().slice(-4)}`;
    d.employeeId = d.employeeId || d.employee_id || 'EMP-001';
    d.department = d.department || 'General';
    d.designation = d.designation || 'Staff';
    d.reason = d.reason || 'Career Growth / Personal';
    d.lastWorkingDate = d.lastWorkingDate || d.resignationDate || nowStr;
  }
  // Accounting
  else if (ep.includes('/sales-invoices')) {
    const due = new Date();
    due.setDate(due.getDate() + 30);
    d.invoiceNumber = d.invoiceNumber || d.invoice_number || d.id || `INV-2026-${Date.now().toString().slice(-4)}`;
    d.invoice_number = d.invoiceNumber;
    d.invoiceDate = d.invoiceDate || d.date || nowStr;
    d.date = d.invoiceDate;
    d.dueDate = d.dueDate || due.toISOString().split('T')[0];
    d.customerId = d.customerId || d.customer_id || '';
    d.customerName = d.customerName || d.customer_name || '';
  } else if (ep.includes('/purchase-invoices')) {
    const due = new Date();
    due.setDate(due.getDate() + 30);
    d.invoiceNumber = d.invoiceNumber || d.invoice_number || d.id || `PINV-2026-${Date.now().toString().slice(-4)}`;
    d.invoice_number = d.invoiceNumber;
    d.invoiceDate = d.invoiceDate || d.date || nowStr;
    d.date = d.invoiceDate;
    d.dueDate = d.dueDate || due.toISOString().split('T')[0];
    d.supplierId = d.supplierId || d.supplier_id || '';
    d.supplierName = d.supplierName || d.supplier_name || '';
  } else if (ep.includes('/customer-receipts')) {
    d.receiptNumber = d.receiptNumber || d.receipt_number || d.id || `REC-2026-${Date.now().toString().slice(-4)}`;
    d.receipt_number = d.receiptNumber;
    d.receiptDate = d.receiptDate || d.date || nowStr;
    d.date = d.receiptDate;
    d.customerId = d.customerId || d.customer_id || '';
    d.customerName = d.customerName || d.customer_name || '';
  } else if (ep.includes('/supplier-payments')) {
    d.paymentNumber = d.paymentNumber || d.payment_number || d.id || `PAY-2026-${Date.now().toString().slice(-4)}`;
    d.payment_number = d.paymentNumber;
    d.paymentDate = d.paymentDate || d.date || nowStr;
    d.date = d.paymentDate;
    d.supplierId = d.supplierId || d.supplier_id || '';
    d.supplierName = d.supplierName || d.supplier_name || '';
  } else if (ep.includes('/expense-entries') || ep.includes('/expenses')) {
    d.expenseNumber = d.expenseNumber || d.expense_number || d.id || `EXP-2026-${Date.now().toString().slice(-4)}`;
    d.expense_number = d.expenseNumber;
    d.expenseDate = d.expenseDate || d.date || nowStr;
    d.date = d.expenseDate;
    d.category = d.category || 'General';
  }
  // Production Module Normalization
  else if (ep.includes('/production-schedules')) {
    d.scheduleNumber = d.scheduleNumber || d.schedule_number || d.id || `SCH-2026-${Date.now().toString().slice(-4)}`;
    d.schedule_number = d.scheduleNumber;
    d.job_number = d.jobNumber || d.job_number || d.jobId || '';
    d.work_order_number = d.workOrderNumber || d.work_order_number || d.woNum || '';
    d.operation_name = d.operationName || d.operation_name || d.opName || 'Operation';
    d.work_center_code = d.workCenterCode || d.work_center_code || d.wcCode || '';
    d.work_center_name = d.workCenterName || d.work_center_name || '';
    d.assigned_operator = d.assignedOperator || d.assigned_operator || d.operator || '';
  } else if (ep.includes('/production-entries')) {
    d.productionEntryNumber = d.productionEntryNumber || d.production_entry_number || d.id || `PENTRY-2026-${Date.now().toString().slice(-4)}`;
    d.production_entry_number = d.productionEntryNumber;
    d.entry_date = d.entryDate || d.entry_date || nowStr;
    d.job_number = d.jobNumber || d.job_number || d.jobId || '';
    d.work_order_number = d.workOrderNumber || d.work_order_number || '';
    d.operation_name = d.operationName || d.operation_name || 'Production Operation';
    d.operator_name = d.operatorName || d.operator_name || d.operator || 'Operator';
    d.produced_quantity = d.producedQuantity !== undefined ? d.producedQuantity : (d.produced_quantity || 0);
    d.rejected_quantity = d.rejectedQuantity !== undefined ? d.rejectedQuantity : (d.rejected_quantity || 0);
    d.rework_quantity = d.reworkQuantity !== undefined ? d.reworkQuantity : (d.rework_quantity || 0);
    d.scrap_quantity = d.scrapQuantity !== undefined ? d.scrapQuantity : (d.scrap_quantity || 0);
    d.good_quantity = d.goodQuantity !== undefined ? d.goodQuantity : Math.max(0, Number(d.produced_quantity) - Number(d.rejected_quantity) - Number(d.scrap_quantity));
  } else if (ep.includes('/rework-orders')) {
    d.reworkNumber = d.reworkNumber || d.rework_number || d.id || `RWK-2026-${Date.now().toString().slice(-4)}`;
    d.rework_number = d.reworkNumber;
    d.job_number = d.jobNumber || d.job_number || d.jobId || '';
    d.work_order_number = d.workOrderNumber || d.work_order_number || '';
    d.item_code = d.itemCode || d.item_code || 'ITEM-001';
    d.item_name = d.itemName || d.item_name || 'Component';
    d.start_date = d.startDate || d.start_date || nowStr;
    d.assigned_operator = d.assignedOperator || d.assigned_operator || d.operator || '';
    d.rework_instructions = d.reworkInstructions || d.rework_instructions || d.instructions || '';
  } else if (ep.includes('/production-scraps')) {
    d.scrapNumber = d.scrapNumber || d.scrap_number || d.id || `PSCRAP-2026-${Date.now().toString().slice(-4)}`;
    d.scrap_number = d.scrapNumber;
    d.entry_date = d.entryDate || d.entry_date || nowStr;
    d.job_number = d.jobNumber || d.job_number || d.jobId || '';
    d.work_order_number = d.workOrderNumber || d.work_order_number || '';
    d.material_code = d.materialCode || d.material_code || 'SCRAP-001';
    d.material_name = d.materialName || d.material_name || 'Scrap Material';
    d.scrap_type = d.scrapType || d.scrap_type || 'Cutting Scrap';
    d.operator_name = d.operatorName || d.operator_name || d.operator || '';
  } else if (ep.includes('/routing-operations')) {
    d.id = d.id || `OP-${(d.operationNumber || d.sequence || 1) * 10}`;
    d.operation_number = d.operationNumber !== undefined ? d.operationNumber : (d.operation_number || 10);
    d.operation_name = d.operationName || d.operation_name || 'Routing Operation';
    d.sequence = d.sequence !== undefined ? d.sequence : (d.sequence_number || 1);
    d.work_center_code = d.workCenterCode || d.work_center_code || '';
    d.work_center_name = d.workCenterName || d.work_center_name || '';
    d.machine_name = d.machineName || d.machine_name || '';
    d.department = d.department || 'Production';
    d.planned_setup_minutes = d.plannedSetupMinutes !== undefined ? d.plannedSetupMinutes : (d.planned_setup_minutes || 0);
    d.planned_processing_minutes = d.plannedProcessingMinutes !== undefined ? d.plannedProcessingMinutes : (d.planned_processing_minutes || 0);
    d.total_planned_minutes = d.totalPlannedMinutes !== undefined ? d.totalPlannedMinutes : (Number(d.planned_setup_minutes) + Number(d.planned_processing_minutes));
    d.assigned_operator = d.assignedOperator || d.assigned_operator || '';
    d.qc_required = d.qcRequired !== undefined ? d.qcRequired : (d.qc_required !== undefined ? d.qc_required : true);
    d.instructions = d.instructions || '';
    d.status = d.status || 'Ready';
  } else if (ep.includes('/production-holds')) {
    d.holdNumber = d.holdNumber || d.hold_number || d.id || `HLD-2026-${Date.now().toString().slice(-4)}`;
    d.hold_number = d.holdNumber;
    d.job_number = d.jobNumber || d.job_number || d.jobId || '';
    d.work_order_number = d.workOrderNumber || d.work_order_number || '';
    d.operation_name = d.operationName || d.operation_name || 'Fitting & Assembly';
    d.reason = d.reason || 'Material Shortage';
    d.description = d.description || '';
    d.start_date = d.startDate || d.start_date || nowStr;
    d.expected_resume_date = d.expectedResumeDate || d.expected_resume_date || null;
    d.approved_by = d.approvedBy || d.approved_by || 'Production Manager';
    d.status = d.status || 'Active Hold';
  } else if (ep.includes('/material-issues')) {
    d.issueNumber = d.issueNumber || d.issue_number || d.id || `ISS-2026-${Date.now().toString().slice(-4)}`;
    d.issue_number = d.issueNumber;
    d.job_number = d.jobNumber || d.job_number || d.jobId || '';
    d.work_order_id = d.workOrderNumber || d.work_order_id || d.workOrderId || '';
    d.issued_to = d.issuedTo || d.issued_to || d.requestedBy || 'Production Head';
    d.issue_date = d.issueDate || d.issue_date || nowStr;
  }
  // Accounting & Finance Normalization
  else if (ep.includes('/sales-invoices')) {
    d.invoiceNumber = d.invoiceNumber || d.invoice_number || d.id || `SINV-2026-${Date.now().toString().slice(-4)}`;
    d.invoice_number = d.invoiceNumber;
    d.invoiceDate = d.invoiceDate || d.invoice_date || d.date || nowStr;
    d.invoice_date = d.invoiceDate;
    d.customerId = d.customerId || d.customer_id || '';
    d.customer_id = d.customerId;
    d.customerName = d.customerName || d.customer_name || 'Valued Customer';
    d.customer_name = d.customerName;
    d.salesOrderNumber = d.salesOrderNumber || d.sales_order_number || '';
    d.sales_order_number = d.salesOrderNumber;
    d.grandTotal = d.grandTotal !== undefined ? Number(d.grandTotal) : (d.grand_total !== undefined ? Number(d.grand_total) : 0);
    d.grand_total = d.grandTotal;
    d.paidAmount = d.paidAmount !== undefined ? Number(d.paidAmount) : (d.paid_amount !== undefined ? Number(d.paid_amount) : 0);
    d.paid_amount = d.paidAmount;
    d.outstandingAmount = d.outstandingAmount !== undefined ? Number(d.outstandingAmount) : (d.outstanding_amount !== undefined ? Number(d.outstanding_amount) : Math.max(0, d.grandTotal - d.paidAmount));
    d.outstanding_amount = d.outstandingAmount;
  } else if (ep.includes('/customer-receipts')) {
    d.receiptNumber = d.receiptNumber || d.receipt_number || d.id || `RCT-2026-${Date.now().toString().slice(-4)}`;
    d.receipt_number = d.receiptNumber;
    d.receiptDate = d.receiptDate || d.receipt_date || d.date || nowStr;
    d.receipt_date = d.receiptDate;
    d.date = d.receiptDate;
    d.customerId = d.customerId || d.customer_id || '';
    d.customer_id = d.customerId;
    d.customerName = d.customerName || d.customer_name || 'Customer';
    d.customer_name = d.customerName;
    d.salesInvoiceNumber = d.salesInvoiceNumber || d.sales_invoice_number || '';
    d.sales_invoice_number = d.salesInvoiceNumber;
    const amt = d.amountPaid !== undefined ? Number(d.amountPaid) : (d.amount !== undefined ? Number(d.amount) : 0);
    d.amount = amt;
    d.amount_paid = amt;
    d.amountPaid = amt;
    d.paymentMode = d.paymentMode || d.payment_mode || 'Bank Transfer';
    d.payment_mode = d.paymentMode;
  } else if (ep.includes('/supplier-payments')) {
    d.paymentNumber = d.paymentNumber || d.payment_number || d.id || `PAY-2026-${Date.now().toString().slice(-4)}`;
    d.payment_number = d.paymentNumber;
    d.paymentDate = d.paymentDate || d.payment_date || d.date || nowStr;
    d.payment_date = d.paymentDate;
    d.supplierId = d.supplierId || d.supplier_id || '';
    d.supplier_id = d.supplierId;
    d.supplierName = d.supplierName || d.supplier_name || 'Supplier';
    d.supplier_name = d.supplierName;
    d.purchaseInvoiceNumber = d.purchaseInvoiceNumber || d.purchase_invoice_number || '';
    d.purchase_invoice_number = d.purchaseInvoiceNumber;
    const amt = d.amountPaid !== undefined ? Number(d.amountPaid) : (d.amount !== undefined ? Number(d.amount) : 0);
    d.amount = amt;
    d.amount_paid = amt;
    d.paymentMode = d.paymentMode || d.payment_mode || 'Bank Transfer';
    d.payment_mode = d.paymentMode;
  } else if (ep.includes('/contacts')) {
    d.customerId = d.customerId || d.customer_id || '';
    d.customer_id = d.customerId;
    d.customerName = d.customerName || d.customer_name || '';
    d.customer_name = d.customerName;
    d.isPrimary = d.isPrimary !== undefined ? Boolean(d.isPrimary) : (d.is_primary !== undefined ? Boolean(d.is_primary) : false);
    d.is_primary = d.isPrimary;
    d.mobile = d.mobile || d.phone || '';
  } else if (ep.includes('/drawings-2d')) {
    d.design_job_id = d.design_job_id || d.designJobId || d.jobNumber || d.projectId || 'DJ-001';
    d.drawing_number = d.drawing_number || d.drawingNumber || d.id || `DWG-2D-${Date.now().toString().slice(-4)}`;
    d.title = d.title || d.drawingTitle || d.drawingName || '2D CAD Drawing';
    d.revision = d.revision || d.revisionNumber || 'REV-00';
    d.prepared_by = d.prepared_by || d.preparedBy || d.designer || d.drawnBy || 'Super Admin';
    d.sheet_size = d.sheet_size || d.sheetSize || 'A1';
    d.scale = d.scale || '1:10';
    d.status = d.status || 'approved';
    d.file_url = d.file_url || d.fileUrl || '';
  } else if (ep.includes('/audit-logs')) {
    d.user_id = d.user_id || d.userId || 'EMP-000';
    d.user_name = d.user_name || d.userName || 'Super Admin';
    d.role = d.role || 'Super Admin';
    d.department = d.department || 'Management';
    d.action = d.action || 'ACTION';
    d.module = d.module || 'General';
    d.page = d.page || '';
    d.record_id = d.record_id || d.recordId || '';
    if (d.oldValue !== undefined && d.old_value === undefined) {
      d.old_value = typeof d.oldValue === 'object' ? JSON.stringify(d.oldValue) : String(d.oldValue || '');
    }
    if (d.newValue !== undefined && d.new_value === undefined) {
      d.new_value = typeof d.newValue === 'object' ? JSON.stringify(d.newValue) : String(d.newValue || '');
    }
    d.ip_address = d.ip_address || d.ipAddress || '';
    d.notes = d.notes || '';
  }
  return d;
}

// High-performance API cache & request deduplication store
interface CacheEntry<T> {
  data: T;
  timestamp: number;
}
const memoryCache = new Map<string, CacheEntry<any>>();
const inflightRequests = new Map<string, Promise<any>>();

// Every different URL (search text, filter, record id) used to stay in memory for as long as the tab was open,
// so a long working day kept growing the tab. Keep the most recently used answers only.
const MEMORY_CACHE_MAX = 150;
function remember(cacheKey: string, entry: CacheEntry<any>) {
  memoryCache.delete(cacheKey);            // re-insert: a Map keeps insertion order, so the oldest is first
  memoryCache.set(cacheKey, entry);
  while (memoryCache.size > MEMORY_CACHE_MAX) {
    const oldest = memoryCache.keys().next().value;
    if (oldest === undefined) break;
    memoryCache.delete(oldest);
  }
}

// Cache TTL: 30 seconds fresh, 5 minutes stale-while-revalidate
const FRESH_TTL_MS = 30 * 1000;
const STALE_TTL_MS = 5 * 60 * 1000;

// ---------------------------------------------------------------------------------------------------------------
// Copy of every GET answer in the browser's database (IndexedDB, no 5 MB limit like localStorage).
// After a page refresh or a new sign-in, a list is shown AT ONCE from this copy while the server is asked again in
// the background; when the fresh answer arrives the screens are updated (event 'uma-api-refreshed').
// Copies are kept per signed-in user, and a save drops the copies of the lists it changes.
// ---------------------------------------------------------------------------------------------------------------
const IDB_NAME = 'uma_erp_cache';
const IDB_STORE = 'answers';
const PERSIST_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
let idbPromise: Promise<IDBDatabase | null> | null = null;

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return Promise.resolve(null);
  if (!idbPromise) {
    idbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => { try { req.result.createObjectStore(IDB_STORE); } catch (_) {} };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch (_) { resolve(null); }
    });
  }
  return idbPromise;
}

function persistOwner(): string {
  try {
    const raw = localStorage.getItem('UMA_ERP_currentUser');
    return raw ? String(JSON.parse(raw)?.id || '') : '';
  } catch (_) { return ''; }
}

async function idbGet<T>(cacheKey: string): Promise<CacheEntry<T> | null> {
  const owner = persistOwner();
  if (!owner) return null;
  const db = await openIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const req = db.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get(`${owner}|${cacheKey}`);
      req.onsuccess = () => {
        const v = req.result as CacheEntry<T> | undefined;
        resolve(v && v.data !== undefined && Date.now() - v.timestamp < PERSIST_MAX_AGE_MS ? v : null);
      };
      req.onerror = () => resolve(null);
    } catch (_) { resolve(null); }
  });
}

function idbPut(cacheKey: string, entry: CacheEntry<any>) {
  const owner = persistOwner();
  if (!owner) return;
  openIdb().then((db) => {
    if (!db) return;
    try { db.transaction(IDB_STORE, 'readwrite').objectStore(IDB_STORE).put(entry, `${owner}|${cacheKey}`); } catch (_) {}
  });
}

/** Drop stored copies whose endpoint contains the text (all of them when it is empty). */
function idbDrop(match = '') {
  openIdb().then((db) => {
    if (!db) return;
    try {
      const store = db.transaction(IDB_STORE, 'readwrite').objectStore(IDB_STORE);
      if (!match) { store.clear(); return; }
      const req = store.openKeyCursor();
      req.onsuccess = () => {
        const cur = req.result;
        if (!cur) return;
        const key = String(cur.key);
        if (key.slice(key.indexOf('|') + 1).toLowerCase().includes(match)) store.delete(cur.key);
        cur.continue();
      };
    } catch (_) {}
  });
}

/** Remove every stored copy (e.g. "clear cache" in settings). Sign-out keeps them: they are per user. */
export function clearPersistedApiCache() {
  idbDrop('');
}

const refreshing = new Set<string>();
let refreshedEndpoints: string[] = [];
let refreshedTimer: ReturnType<typeof setTimeout> | null = null;

// Background refreshes run a few at a time, so a page the user opens is not stuck behind dozens of them
// (the live server answers one request at a time).
const REFRESH_PARALLEL = 4;
let refreshRunning = 0;
const refreshWaiting: Array<() => void> = [];
function refreshSlot(): Promise<void> {
  if (refreshRunning < REFRESH_PARALLEL) { refreshRunning++; return Promise.resolve(); }
  return new Promise((r) => refreshWaiting.push(() => { refreshRunning++; r(); }));
}
function refreshDone() {
  refreshRunning--;
  const next = refreshWaiting.shift();
  if (next) next();
}

/** Ask the server again for an answer that was shown from the stored copy; tell the screens when it arrives. */
function revalidate(endpoint: string, url: string, options: RequestInit, cacheKey: string) {
  if (refreshing.has(cacheKey)) return;
  refreshing.add(cacheKey);
  const p = refreshSlot().then(() => fetchNetworkRequest<any>(url, endpoint, options, cacheKey).finally(refreshDone));
  inflightRequests.set(cacheKey, p);
  p.then(() => {
    refreshedEndpoints.push(endpoint);
    if (!refreshedTimer) {
      refreshedTimer = setTimeout(() => {
        const list = refreshedEndpoints;
        refreshedEndpoints = [];
        refreshedTimer = null;
        try { window.dispatchEvent(new CustomEvent('uma-api-refreshed', { detail: list })); } catch (_) {}
      }, 400);
    }
  }).catch(() => {}).finally(() => {
    refreshing.delete(cacheKey);
    if (inflightRequests.get(cacheKey) === p) inflightRequests.delete(cacheKey);
  });
}

let apiFailureCount = 0;
/** Number of requests so far that failed because the server could not be reached or answered with a 5xx. */
export function getApiFailureCount() {
  return apiFailureCount;
}

export function invalidateApiCache(endpointPrefix?: string) {
  if (!endpointPrefix) {
    memoryCache.clear();
    inflightRequests.clear();
    if (typeof window !== 'undefined') {
      try {
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const key = localStorage.key(i);
          if (key && key.startsWith('UMA_CACHE_')) {
            localStorage.removeItem(key);
          }
        }
      } catch (_) {}
    }
    return;
  }
  const prefix = endpointPrefix.toLowerCase();
  idbDrop(prefix);
  for (const key of memoryCache.keys()) {
    if (key.toLowerCase().includes(prefix)) {
      memoryCache.delete(key);
    }
  }
  if (typeof window !== 'undefined') {
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key && key.startsWith('UMA_CACHE_') && key.toLowerCase().includes(prefix)) {
          localStorage.removeItem(key);
        }
      }
    } catch (_) {}
  }
}


/**
 * Client-side guard: when the signed-in employee has page-level access configured, a write
 * (POST/PUT/PATCH/DELETE) is allowed only if the CURRENT page grants the matching action.
 * UX layer only — real enforcement must also exist on the server.
 */
const WRITE_GUARD_EXEMPT = ['/auth/', '/audit', '/notification', '/attendance-records/check', '/activity', '/my', '/hr/punch-machine/auto-sync'];
function assertPageActionAllowed(endpoint: string, method: string) {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem('UMA_ERP_currentUser');
    if (!raw) return;
    const user = JSON.parse(raw);
    if (isTrueSuperAdmin(user) || !getPageGrants(user)) return;
    if (WRITE_GUARD_EXEMPT.some((e) => endpoint.includes(e))) return;
    const path = window.location.pathname;
    if (isUniversalPath(path)) return;
    const page = findPageByPath(path);
    if (!page) return;
    const ep = endpoint.toLowerCase();
    const action =
      method === 'DELETE' ? 'delete'
      : ep.includes('/approve') || ep.includes('/reject') ? 'approve'
      : method === 'POST' ? 'create'
      : 'edit';
    if (canDoOnPage(user, page.key, action)) return;
    const msg = `You do not have permission to ${action} on "${page.label}".`;
    try { toast.error(msg, 'Permission denied'); } catch (_) {}
    throw new ApiError(403, msg, { error: msg });
  } catch (e) {
    if (e instanceof ApiError) throw e;
  }
}

export async function request<T>(
  endpoint: string,
  options: RequestInit = {},
  bypassCache = false
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const cacheKey = `GET:${endpoint}`;

  // 0. Page-level permission guard for writes (Users & Employees → Access tab)
  if (method !== 'GET' && !(options as any).skipPageGuard) assertPageActionAllowed(endpoint, method);

  // 1. Invalidate cache on mutations (POST, PUT, PATCH, DELETE)
  if (method !== 'GET') {
    const basePrefix = endpoint.split('/')[1] || endpoint;
    invalidateApiCache(basePrefix);
  }

  // 2. High-speed cache lookup for GET requests (only when fresh and NOT bypassing cache)
  if (method === 'GET' && !bypassCache && !options.headers) {
    const memCached = memoryCache.get(cacheKey);
    const now = Date.now();

    if (memCached) {
      const age = now - memCached.timestamp;
      if (age < FRESH_TTL_MS) {
        return memCached.data as T;
      }
    }

    // Inflight Request Deduplication: avoid duplicate network requests for same endpoint
    if (inflightRequests.has(cacheKey)) {
      return inflightRequests.get(cacheKey)! as Promise<T>;
    }

    // First read of this list in this tab (page refresh / new sign-in): show the stored copy at once and
    // refresh it in the background, instead of keeping the page empty while the server builds the list.
    if (!memCached) {
      const stored = await idbGet<T>(cacheKey);
      if (stored && !memoryCache.has(cacheKey)) {
        remember(cacheKey, { data: stored.data, timestamp: 0 });   // stale: the next normal read goes to the server
        revalidate(endpoint, url, options, cacheKey);
        return stored.data;
      }
      const again = memoryCache.get(cacheKey);
      if (again && Date.now() - again.timestamp < FRESH_TTL_MS) return again.data as T;
      if (inflightRequests.has(cacheKey)) return inflightRequests.get(cacheKey)! as Promise<T>;
    }
  }

  // 3. Execute network request
  const fetchPromise = fetchNetworkRequest<T>(url, endpoint, options, method === 'GET' ? cacheKey : undefined);

  if (method === 'GET' && !bypassCache) {
    inflightRequests.set(cacheKey, fetchPromise);
    fetchPromise
      .finally(() => inflightRequests.delete(cacheKey))
      .catch(() => {});
  }

  return fetchPromise;
}



/** Copy of a GET answer for the next page load (IndexedDB, written when the browser is idle). */
function persistCache(cacheKey: string, entry: { data: any; timestamp: number }) {
  if (typeof window === 'undefined') return;
  const write = () => idbPut(cacheKey, entry);
  const ric = (window as any).requestIdleCallback;
  if (typeof ric === 'function') ric(write, { timeout: 3000 }); else setTimeout(write, 50);
}

// ---------------------------------------------------------------------------------------------------------------
// GET batching: a screen that needs 20-50 lists used to open that many connections (browsers allow ~6 at a time, so
// on the live server they queued up one behind the other). GETs issued within a few milliseconds are now sent
// together in ONE request to POST /batch/; each answer is the same JSON the single call would have returned.
// Anything that fails inside a batch (or if the server has no /batch/) quietly falls back to the normal single call.
// ---------------------------------------------------------------------------------------------------------------
type BatchWaiter = { endpoint: string; resolve: (r: { ok: boolean; data?: any }) => void };
let batchQueue: BatchWaiter[] = [];
let batchTimer: ReturnType<typeof setTimeout> | null = null;
let batchUnsupported = false;
const BATCH_WINDOW_MS = 12;
const BATCH_MAX = 30;
const BATCH_SKIP = ['/auth/', '/batch/', '/export', '/download', '/pdf', '/print', '/zip', '/csv', '/health'];

function batchGet(endpoint: string): Promise<{ ok: boolean; data?: any }> {
  if (batchUnsupported || typeof window === 'undefined' || BATCH_SKIP.some((x) => endpoint.includes(x))) {
    return Promise.resolve({ ok: false });
  }
  return new Promise((resolve) => {
    batchQueue.push({ endpoint, resolve });
    if (batchQueue.length >= BATCH_MAX) { flushBatch(); return; }
    if (!batchTimer) batchTimer = setTimeout(flushBatch, BATCH_WINDOW_MS);
  });
}

async function flushBatch() {
  if (batchTimer) { clearTimeout(batchTimer); batchTimer = null; }
  const jobs = batchQueue;
  batchQueue = [];
  if (jobs.length === 0) return;
  if (jobs.length === 1) { jobs[0].resolve({ ok: false }); return; }   // nothing to share: normal call
  try {
    let token = localStorage.getItem('access_token');
    if (!token && localStorage.getItem('refresh_token')) token = await getOrRefreshToken();
    if (!token) throw new Error('no token');
    const res = await fetch(`${API_BASE_URL}/batch/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ requests: jobs.map((j, i) => ({ id: String(i), path: j.endpoint.startsWith('/') ? j.endpoint : `/${j.endpoint}` })) }),
    });
    if (res.status === 404) batchUnsupported = true;
    if (!res.ok) throw new Error(`batch ${res.status}`);
    const out = await res.json();
    jobs.forEach((j, i) => {
      const part = out?.[String(i)];
      if (part && part.status >= 200 && part.status < 300 && part.data !== undefined) j.resolve({ ok: true, data: part.data });
      else j.resolve({ ok: false });
    });
  } catch {
    jobs.forEach((j) => j.resolve({ ok: false }));
  }
}

async function fetchNetworkRequest<T>(
  url: string,
  endpoint: string,
  options: RequestInit,
  cacheKey?: string
): Promise<T> {
  // Plain GETs ride together in one /batch/ call (see above); on any problem fall through to the normal request.
  const isPlainGet = (options.method || 'GET').toUpperCase() === 'GET' && !options.headers && !options.body;
  if (isPlainGet) {
    const hit = await batchGet(endpoint);
    if (hit.ok) {
      const json = hit.data;
      const resultData: any = (json && typeof json === 'object' && Array.isArray(json.results)) ? json.results : json;
      if (cacheKey && typeof window !== 'undefined') {
        const entry: CacheEntry<T> = { data: resultData as T, timestamp: Date.now() };
        remember(cacheKey, entry);
        persistCache(cacheKey, entry);
      }
      return resultData as T;
    }
  }

  let token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
  if (!token && typeof window !== 'undefined') {
    const hasRefresh = !!localStorage.getItem('refresh_token');
    if (hasRefresh) {
      token = await getOrRefreshToken();
    }
  }

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((options.headers as Record<string, string>) || {}),
  };
  if (!isFormData && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  let body = options.body;
  if (body && typeof body === 'string' && (options.method === 'POST' || options.method === 'PATCH' || options.method === 'PUT')) {
    try {
      const parsed = JSON.parse(body);
      const normalized = normalizePayload(endpoint, parsed, (options.method || 'GET').toUpperCase());
      body = JSON.stringify(normalized);
    } catch (_) {}
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      body,
      headers,
    });
  } catch (netErr: any) {
    apiFailureCount++;
    // Network failure (Django backend offline, connection refused, CORS, network down)
    console.warn(`[apiClient] Network request failed for ${url}:`, netErr?.message || netErr);

    // If cached data exists in localStorage, return it as offline recovery
    if (cacheKey && typeof window !== 'undefined') {
      const stored = await idbGet<T>(cacheKey);
      if (stored) return stored.data;
    }

    // For GET list endpoints, return empty array fallback to prevent UI crash when backend is offline
    const method = (options.method || 'GET').toUpperCase();
    if (method === 'GET' && (endpoint.endsWith('/') || endpoint.includes('list'))) {
      return [] as unknown as T;
    }

    if (method !== 'GET' && typeof window !== 'undefined') {
      try { toast.error('No connection to the server - this change was not saved. Please check the internet and try again.', 'Not saved'); } catch (_) {}
    }
    throw new ApiError(
      0,
      `Backend unreachable at ${url}. Please ensure Django server is running (python manage.py runserver 8000).`,
      netErr
    );
  }

  if (response.status >= 500) apiFailureCount++;

  // If 401, attempt token refresh/re-login once and retry
  if (response.status === 401 && typeof window !== 'undefined') {
    localStorage.removeItem('access_token');
    const newToken = await getOrRefreshToken();
    if (newToken) {
      try {
        response = await fetch(url, {
          ...options,
          headers: {
            ...headers,
            Authorization: `Bearer ${newToken}`,
          },
        });
      } catch (_) {}
    }
  }

  const writeMethod = (options.method || 'GET').toUpperCase() !== 'GET';
  if (!response.ok) {
    let errData: any;
    let text = '';
    try {
      text = await response.text();
      try {
        errData = JSON.parse(text);
      } catch {
        errData = text;
      }
    } catch {
      errData = 'Unknown error';
    }
    // The server was busy with another save ("database is locked"): wait a moment and send the same save once more.
    if (writeMethod && response.status >= 500 && /database is locked/i.test(text) && !(options as any).__retried) {
      await new Promise((r) => setTimeout(r, 1500));
      return fetchNetworkRequest<T>(url, endpoint, { ...options, __retried: true } as any, cacheKey);
    }
    // Saves that fail on the server must not look successful: the screen already shows the new record, so say it
    // was NOT stored (before, this was only written to the browser console and the record vanished on refresh).
    if (writeMethod && response.status >= 500 && typeof window !== 'undefined') {
      try { toast.error(`The server could not save this (${response.status}). Please try again.`, 'Not saved'); } catch (_) {}
    }
    throw new ApiError(response.status, `API Error: ${response.status} ${response.statusText}`, errData);
  }

  if (response.status === 204) {
    return {} as T;
  }

  let resultData: any;
  try {
    const json = await response.json();
    resultData = (json && typeof json === 'object' && Array.isArray(json.results)) ? json.results : json;
  } catch (err) {
    console.warn(`Failed to parse JSON response from ${endpoint}:`, err);
    resultData = {} as T;
  }

  // Store in cache for GET requests
  if (cacheKey && typeof window !== 'undefined') {
    const entry: CacheEntry<T> = { data: resultData as T, timestamp: Date.now() };
    remember(cacheKey, entry);
    try {
      persistCache(cacheKey, entry);
    } catch (_) {}
  }

  return resultData as T;
}

export const api = {
  // A decision from the approvals box: the box can be used on any page, and the server checks who may decide
  decide: (endpoint: string, data: object) =>
    request<any>(endpoint, { method: 'POST', body: JSON.stringify(data), skipPageGuard: true } as RequestInit),

  // Generic HTTP verbs
  get: <T = any>(endpoint: string) => request<T>(endpoint, { method: 'GET' }),
  post: <T = any>(endpoint: string, data?: any) =>
    request<T>(endpoint, { method: 'POST', body: data ? JSON.stringify(data) : undefined }),
  put: <T = any>(endpoint: string, data?: any) =>
    request<T>(endpoint, { method: 'PUT', body: data ? JSON.stringify(data) : undefined }),
  patch: <T = any>(endpoint: string, data?: any) =>
    request<T>(endpoint, { method: 'PATCH', body: data ? JSON.stringify(data) : undefined }),
  delete: <T = any>(endpoint: string) => request<T>(endpoint, { method: 'DELETE' }),
  invalidateCache: invalidateApiCache,

  // Authentication
  auth: {
    login: (credentials: { username?: string; email?: string; password: string }) =>
      request<{ access: string; refresh: string; user: any }>('/auth/login/', {
        method: 'POST',
        body: JSON.stringify(credentials),
      }),
    logout: (data?: { refresh?: string }) =>
      request<{ success: boolean; message: string }>('/auth/logout/', {
        method: 'POST',
        body: JSON.stringify(data || {}),
      }),
    // never from cache: permissions an admin has just changed must apply on the next load
    me: () => request<any>('/auth/me/', {}, true),
    changePassword: (data: { oldPassword: string; newPassword: string }) =>
      request<{ message: string }>('/auth/change-password/', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
  },

  // Company Settings & Auto Numbering
  company: {
    get: () => request<any>('/company/'),
    update: (data: any) =>
      request<any>('/company/', {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
  },
  numbering: {
    list: () => request<any[]>('/numbering/'),
    nextNumber: (docType: string) =>
      request<{ nextNumber: string; prefix: string; currentNumber: number }>(
        `/numbering/next-number/?docType=${docType}`
      ),
  },

  // Organization
  departments: {
    list: () => request<any[]>('/departments/'),
    create: (data: any) => request<any>('/departments/', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: any) => request<any>(`/departments/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (id: string) => request<any>(`/departments/${id}/`, { method: 'DELETE' }),
    deactivate: (id: string) => request<any>(`/departments/${id}/deactivate/`, { method: 'POST' }),
    activate: (id: string) => request<any>(`/departments/${id}/activate/`, { method: 'POST' }),
    configureModules: (id: string, data: any) =>
      request<any>(`/departments/${id}/configure-modules/`, { method: 'PATCH', body: JSON.stringify(data) }),
  },
  roles: {
    list: () => request<any[]>('/roles/'),
    create: (data: any) => request<any>('/roles/', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: any) => request<any>(`/roles/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (id: string) => request<any>(`/roles/${id}/`, { method: 'DELETE' }),
  },
  employees: {
    list: (bypassCache = false) => request<any[]>('/employees/', { method: 'GET' }, bypassCache),
    // names and departments of everyone, to assign work to (an employee's own list holds only themselves)
    directory: () => request<any[]>('/employees/directory/'),
    get: (id: string, bypassCache = false) => request<any>(`/employees/${id}/`, { method: 'GET' }, bypassCache),
    create: (data: any) => request<any>('/employees/', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: any) => request<any>(`/employees/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (id: string) => request<any>(`/employees/${id}/`, { method: 'DELETE' }),
    deactivate: (id: string) => request<any>(`/employees/${id}/deactivate/`, { method: 'POST' }),
    activate: (id: string) => request<any>(`/employees/${id}/activate/`, { method: 'POST' }),
    resetPassword: (id: string, password: string) =>
      request<any>(`/employees/${id}/reset-password/`, { method: 'POST', body: JSON.stringify({ password }) }),
    getPermissions: (id: string) => request<any>(`/employees/${id}/permissions/`),
    updatePermissions: (id: string, data: any) =>
      request<any>(`/employees/${id}/permissions/`, { method: 'POST', body: JSON.stringify(data) }),
    effectivePermissions: (id: string) => request<any>(`/employees/${id}/effective-permissions/`),
  },

  // CRM
  crm: {
    leads: {
      list: (bypassCache = false) => request<any[]>('/leads/', { method: 'GET' }, bypassCache),
      get: (id: string, bypassCache = false) => request<any>(`/leads/${encodeURIComponent(String(id || '').trim())}/`, { method: 'GET' }, bypassCache),
      create: (data: any) => request<any>('/leads/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/leads/${encodeURIComponent(String(id || '').trim())}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/leads/${encodeURIComponent(String(id || '').trim())}/`, { method: 'DELETE' }),
      convert: (id: string) => request<any>(`/leads/${encodeURIComponent(String(id || '').trim())}/convert/`, { method: 'POST' }),
      convertToEnquiry: (id: string) => request<any>(`/leads/${encodeURIComponent(String(id || '').trim())}/convert-to-enquiry/`, { method: 'POST' }),
    },
    customers: {
      list: (bypassCache = false) => request<any[]>('/customers/', { method: 'GET' }, bypassCache),
      get: (id: string, bypassCache = false) => request<any>(`/customers/${id}/`, { method: 'GET' }, bypassCache),
      create: (data: any) => request<any>('/customers/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/customers/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/customers/${id}/`, { method: 'DELETE' }),
    },
    contacts: {
      list: (bypassCache = false) => request<any[]>('/contacts/', { method: 'GET' }, bypassCache),
      create: (data: any) => request<any>('/contacts/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/contacts/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/contacts/${id}/`, { method: 'DELETE' }),
    },
    enquiries: {
      list: (bypassCache = false) => request<any[]>('/enquiries/', { method: 'GET' }, bypassCache),
      get: (id: string, bypassCache = false) => request<any>(`/enquiries/${id}/`, { method: 'GET' }, bypassCache),
      create: (data: any) => request<any>('/enquiries/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/enquiries/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/enquiries/${id}/`, { method: 'DELETE' }),
    },
    opportunities: {
      list: () => request<any[]>('/opportunities/'),
      create: (data: any) => request<any>('/opportunities/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/opportunities/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
    },
    quotations: {
      list: () => request<any[]>('/quotations/'),
      get: (id: string, bypassCache = false) => request<any>(`/quotations/${id}/`, { method: 'GET' }, bypassCache),
      create: (data: any) => request<any>('/quotations/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/quotations/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/quotations/${id}/`, { method: 'DELETE' }),
      updateRevision: (id: string, data: { revisionNumber: string; items: any[] }) =>
        request<any>(`/quotations/${id}/update-revision/`, { method: 'POST', body: JSON.stringify(data) }),
      updateFull: (id: string, data: any) =>
        request<any>(`/quotations/${id}/update-full/`, { method: 'POST', body: JSON.stringify(data) }),
      addRevision: (id: string, data: any) => request<any>(`/quotations/${id}/add-revision/`, { method: 'POST', body: JSON.stringify(data) }),
      updateStatus: (id: string, data: { revisionNumber?: string; status: string; approvedBy?: string; reason?: string }) =>
        request<any>(`/quotations/${id}/update-status/`, { method: 'POST', body: JSON.stringify(data) }),
      approve: (id: string, reason?: string) =>
        request<any>(`/quotations/${id}/approve/`, { method: 'POST', body: JSON.stringify({ reason: reason || 'Approved' }) }),
      reject: (id: string, reason: string) =>
        request<any>(`/quotations/${id}/reject/`, { method: 'POST', body: JSON.stringify({ reason }) }),
      sendEmail: (id: string, recipientEmail?: string, quotationPayload?: any) =>
        request<any>(`/quotations/${id}/send-email/`, { method: 'POST', body: JSON.stringify({ recipientEmail, quotation: quotationPayload }) }),
      getPdfUrl: (id: string, revision?: string) =>
        `${API_BASE_URL}/quotations/${encodeURIComponent(id)}/pdf/${revision ? `?revision=${encodeURIComponent(revision)}` : ''}`,
      printPdf: async (id: string, revision?: string) => {
        const token = await getOrRefreshToken();
        const headers: Record<string, string> = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;
        const url = `${API_BASE_URL}/quotations/${encodeURIComponent(id)}/pdf/${revision ? `?revision=${encodeURIComponent(revision)}` : ''}`;
        const res = await fetch(url, { headers });
        if (!res.ok) {
          const msg = await res.text().catch(() => '');
          throw new Error(msg || `Failed to load quotation PDF (${res.status})`);
        }
        const blobUrl = URL.createObjectURL(await res.blob());
        document.getElementById('erp-pdf-print-frame')?.remove();
        const frame = document.createElement('iframe');
        frame.id = 'erp-pdf-print-frame';
        frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
        frame.onload = () => {
          frame.contentWindow?.focus();
          frame.contentWindow?.print();
          setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
        };
        frame.src = blobUrl;
        document.body.appendChild(frame);
      },
      downloadPdf: async (id: string, revision?: string, filename?: string) => {
        const token = await getOrRefreshToken();
        const headers: Record<string, string> = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;
        const url = `${API_BASE_URL}/quotations/${encodeURIComponent(id)}/pdf/${revision ? `?revision=${encodeURIComponent(revision)}` : ''}`;
        const res = await fetch(url, { headers });
        if (!res.ok) {
          const msg = await res.text().catch(() => '');
          throw new Error(msg || `Failed to download quotation PDF (${res.status})`);
        }
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = filename || `Quotation_${id}_${revision || 'Rev-00'}.pdf`;
        link.rel = 'noopener';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        // Defer revoke so Chrome/Edge does not abort the download before reading the blob
        setTimeout(() => URL.revokeObjectURL(blobUrl), 30000);
      },
    },
    customerPos: {
      list: () => request<any[]>('/customer-pos/'),
      create: (data: any) => request<any>('/customer-pos/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/customer-pos/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/customer-pos/${id}/`, { method: 'DELETE' }),
      convertToSo: (id: string) => request<any>(`/customer-pos/${id}/convert-to-so/`, { method: 'POST' }),
    },
    salesOrders: {
      list: () => request<any[]>('/sales-orders/'),
      get: (id: string) => request<any>(`/sales-orders/${id}/`),
      create: (data: any) => request<any>('/sales-orders/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/sales-orders/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/sales-orders/${id}/`, { method: 'DELETE' }),
    },
    followUps: {
      list: async () => {
        try {
          return await request<any[]>('/followups/');
        } catch {
          return await request<any[]>('/crm/followups/');
        }
      },
      get: async (id: string) => {
        try {
          return await request<any>(`/followups/${id}/`);
        } catch {
          return await request<any>(`/crm/followups/${id}/`);
        }
      },
      create: async (data: any) => {
        try {
          return await request<any>('/followups/', { method: 'POST', body: JSON.stringify(data) });
        } catch {
          return await request<any>('/crm/followups/', { method: 'POST', body: JSON.stringify(data) });
        }
      },
      update: async (id: string, data: any) => {
        try {
          return await request<any>(`/followups/${id}/`, { method: 'PATCH', body: JSON.stringify(data) });
        } catch {
          return await request<any>(`/crm/followups/${id}/`, { method: 'PATCH', body: JSON.stringify(data) });
        }
      },
      delete: async (id: string) => {
        try {
          return await request<any>(`/followups/${id}/`, { method: 'DELETE' });
        } catch {
          return await request<any>(`/crm/followups/${id}/`, { method: 'DELETE' });
        }
      },
      complete: async (id: string, data: { notes?: string; nextDate?: string }) => {
        try {
          return await request<any>(`/followups/${id}/complete/`, { method: 'POST', body: JSON.stringify(data) });
        } catch {
          return await request<any>(`/crm/followups/${id}/complete/`, { method: 'POST', body: JSON.stringify(data) });
        }
      },
    },
    siteVisits: {
      list: async () => {
        try {
          return await request<any[]>('/visits/');
        } catch {
          return await request<any[]>('/crm/visits/');
        }
      },
      create: async (data: any) => {
        const payload = {
          ...data,
          id: data.id || data.visitNo,
          visit_no: data.visitNo || data.id,
          customer_id: data.customerId || '',
          customer_name: data.customerName || '',
          contact_person: data.contactPerson || '',
          contact_mobile: data.contactMobile || '',
          visit_date: data.visitDate || '',
          location: data.location || '',
          employee_id: data.employeeId || '',
          employee_name: data.employeeName || '',
          purpose: data.purpose || '',
          discussion_notes: data.discussionNotes || data.discussionSummary || '',
          requirement_details: data.requirementDetails || '',
          outcome: data.outcome || 'positive',
          next_action: data.nextAction || '',
          next_follow_up_date: data.nextFollowUpDate || '',
        };
        try {
          return await request<any>('/visits/', { method: 'POST', body: JSON.stringify(payload) });
        } catch {
          return await request<any>('/crm/visits/', { method: 'POST', body: JSON.stringify(payload) });
        }
      },
      update: async (id: string, data: any) => {
        const payload = {
          ...data,
          visit_no: data.visitNo || data.id || id,
          customer_id: data.customerId,
          customer_name: data.customerName,
          contact_person: data.contactPerson,
          contact_mobile: data.contactMobile,
          visit_date: data.visitDate,
          location: data.location,
          employee_id: data.employeeId,
          employee_name: data.employeeName,
          purpose: data.purpose,
          discussion_notes: data.discussionNotes || data.discussionSummary,
          requirement_details: data.requirementDetails,
          outcome: data.outcome,
          next_action: data.nextAction,
          next_follow_up_date: data.nextFollowUpDate,
        };
        try {
          return await request<any>(`/visits/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) });
        } catch {
          return await request<any>(`/crm/visits/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) });
        }
      },
      delete: async (id: string) => {
        try {
          return await request<any>(`/visits/${id}/`, { method: 'DELETE' });
        } catch {
          return await request<any>(`/crm/visits/${id}/`, { method: 'DELETE' });
        }
      },
    },
    exhibitions: {
      list: async () => {
        try {
          return await request<any[]>('/exhibitions/');
        } catch {
          return await request<any[]>('/crm/exhibitions/');
        }
      },
      create: async (data: any) => {
        const payload = {
          ...data,
          id: data.id || `EXPO-2026-${Date.now().toString().slice(-4)}`,
          expo_name: data.expoName || data.expo_name || 'Exhibition',
          organizer: data.organizer || '',
          location: data.location || '',
          start_date: data.startDate || data.start_date || '',
          end_date: data.endDate || data.end_date || '',
          stall_number: data.stallNumber || data.stall_number || '',
          contact_person: data.contactPerson || data.contact_person || '',
          budget: Number(data.budget) || 0,
          assigned_team: Array.isArray(data.assignedTeam) ? data.assignedTeam : (Array.isArray(data.assigned_team) ? data.assigned_team : []),
          products_displayed: data.productsDisplayed || data.products_displayed || '',
          notes: data.notes || '',
          total_contacts: Number(data.totalContacts) || Number(data.total_contacts) || 0,
          qualified_leads: Number(data.qualifiedLeads) || Number(data.qualified_leads) || 0,
          quotations_sent: Number(data.quotationsSent) || Number(data.quotations_sent) || 0,
          converted_customers: Number(data.convertedCustomers) || Number(data.converted_customers) || 0,
        };
        try {
          return await request<any>('/exhibitions/', { method: 'POST', body: JSON.stringify(payload) });
        } catch {
          return await request<any>('/crm/exhibitions/', { method: 'POST', body: JSON.stringify(payload) });
        }
      },
      update: async (id: string, data: any) => {
        const payload = {
          ...data,
          expo_name: data.expoName ?? data.expo_name,
          organizer: data.organizer ?? data.organizer,
          location: data.location ?? data.location,
          venue: data.venue ?? data.venue,
          city: data.city ?? data.city,
          country: data.country ?? data.country,
          participation_status: data.participationStatus ?? data.participation_status,
          start_date: data.startDate ?? data.start_date,
          end_date: data.endDate ?? data.end_date,
          stall_number: data.stallNumber ?? data.stall_number,
          contact_person: data.contactPerson ?? data.contact_person,
          budget: data.budget !== undefined ? Number(data.budget) : undefined,
          actual_expenses: data.actualExpenses !== undefined ? Number(data.actualExpenses) : (data.actual_expenses !== undefined ? Number(data.actual_expenses) : undefined),
          assigned_team: data.assignedTeam ?? data.assigned_team,
          products_displayed: data.productsDisplayed ?? data.products_displayed,
          notes: data.notes ?? data.notes,
          total_contacts: data.totalContacts !== undefined ? Number(data.totalContacts) : (data.total_contacts !== undefined ? Number(data.total_contacts) : undefined),
          qualified_leads: data.qualifiedLeads !== undefined ? Number(data.qualifiedLeads) : (data.qualified_leads !== undefined ? Number(data.qualified_leads) : undefined),
          quotations_sent: data.quotationsSent !== undefined ? Number(data.quotationsSent) : (data.quotations_sent !== undefined ? Number(data.quotations_sent) : undefined),
          converted_customers: data.convertedCustomers !== undefined ? Number(data.convertedCustomers) : (data.converted_customers !== undefined ? Number(data.converted_customers) : undefined),
        };
        try {
          return await request<any>(`/exhibitions/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) });
        } catch {
          return await request<any>(`/crm/exhibitions/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) });
        }
      },
      delete: async (id: string) => {
        try {
          return await request<any>(`/exhibitions/${id}/`, { method: 'DELETE' });
        } catch {
          return await request<any>(`/crm/exhibitions/${id}/`, { method: 'DELETE' });
        }
      },
    },
  },

  // Project Management
  projects: {
    dashboardSummary: () => request<any>('/projects/dashboard-summary/'),
    list: () => request<any[]>('/projects/'),
    get: (id: string) => request<any>(`/projects/${id}/`),
    /** Everything about one project: sales, planning, design, cutting, purchase, store, production, dispatch, payments, history */
    profile: (id: string) => request<any>(`/projects/${encodeURIComponent(id)}/profile/`, { method: 'GET' }, true),
    create: (data: any) => request<any>('/projects/', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: any) => request<any>(`/projects/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (id: string) => request<any>(`/projects/${id}/`, { method: 'DELETE' }),
    planningStages: (projectId?: string) =>
      request<any[]>(projectId ? `/planning-stages/?projectId=${projectId}` : '/planning-stages/'),
    createPlanningStage: (data: any) =>
      request<any>('/planning-stages/', { method: 'POST', body: JSON.stringify(data) }),
    updatePlanningStage: (id: string, data: any) =>
      request<any>(`/planning-stages/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
    deletePlanningStage: (id: string) =>
      request<any>(`/planning-stages/${id}/`, { method: 'DELETE' }),
    generatePlanningStages: (projectId: string) =>
      request<any>(`/projects/${projectId}/generate-stages/`, { method: 'POST' }),
    milestones: (projectId?: string) =>
      request<any[]>(projectId ? `/project-milestones/?projectId=${projectId}` : '/project-milestones/'),
    tasks: (projectId?: string) =>
      request<any[]>(projectId ? `/project-tasks/?projectId=${projectId}` : '/project-tasks/'),
    listTasks: (params?: { projectId?: string; assignedToId?: string; department?: string; status?: string }) => {
      let query = '';
      if (params) {
        const q = new URLSearchParams();
        if (params.projectId) q.append('projectId', params.projectId);
        if (params.assignedToId) q.append('assigned_to_id', params.assignedToId);
        if (params.department) q.append('department', params.department);
        if (params.status) q.append('status', params.status);
        query = `?${q.toString()}`;
      }
      return request<any[]>(`/project-tasks/${query}`);
    },
    createTask: (data: any) => request<any>('/project-tasks/', { method: 'POST', body: JSON.stringify(data) }),
    updateTask: (id: string, data: any) => request<any>(`/project-tasks/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
    updateTaskProgress: (id: string, data: any) =>
      request<any>(`/project-tasks/${id}/progress/`, { method: 'POST', body: JSON.stringify(data) }),
    acceptTask: (id: string) => request<any>(`/project-tasks/${id}/accept/`, { method: 'POST' }),
    startTask: (id: string) => request<any>(`/project-tasks/${id}/start/`, { method: 'POST' }),
    submitTaskForReview: (id: string, data?: { remarks?: string }) =>
      request<any>(`/project-tasks/${id}/submit-for-review/`, { method: 'POST', body: JSON.stringify(data || {}) }),
    reviewTask: (id: string, data: { action: string; reviewNotes?: string; feedback?: string }) =>
      request<any>(`/project-tasks/${id}/review/`, { method: 'POST', body: JSON.stringify(data) }),
    holdTask: (id: string) => request<any>(`/project-tasks/${id}/hold/`, { method: 'POST' }),
    cancelTask: (id: string) => request<any>(`/project-tasks/${id}/cancel/`, { method: 'POST' }),
    taskMetrics: () => request<any>('/project-tasks/metrics/'),
    deleteTask: (id: string) => request<any>(`/project-tasks/${id}/`, { method: 'DELETE' }),
    departmentAssignments: (projectId?: string) =>
      request<any[]>(projectId ? `/department-assignments/?projectId=${projectId}` : '/department-assignments/'),
    createDepartmentAssignment: (data: any) =>
      request<any>('/department-assignments/', { method: 'POST', body: JSON.stringify(data) }),
    updateDepartmentAssignment: (id: string, data: any) =>
      request<any>(`/department-assignments/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
    deleteDepartmentAssignment: (id: string) =>
      request<any>(`/department-assignments/${id}/`, { method: 'DELETE' }),
    documents: (projectId?: string) =>
      request<any[]>(projectId ? `/project-documents/?projectId=${projectId}` : '/project-documents/'),
    createDocument: (data: any) =>
      request<any>('/project-documents/', { method: 'POST', body: JSON.stringify(data) }),
    deleteDocument: (id: string) =>
      request<any>(`/project-documents/${id}/`, { method: 'DELETE' }),
    changeRequests: (projectId?: string) =>
      request<any[]>(projectId ? `/change-requests/?projectId=${projectId}` : '/change-requests/'),
    createChangeRequest: (data: any) =>
      request<any>('/change-requests/', { method: 'POST', body: JSON.stringify(data) }),
    updateChangeRequest: (id: string, data: any) =>
      request<any>(`/change-requests/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
    deleteChangeRequest: (id: string) =>
      request<any>(`/change-requests/${id}/`, { method: 'DELETE' }),
    masterTasks: {
      list: (department?: string) =>
        request<any[]>(department ? `/master-tasks/?department=${encodeURIComponent(department)}` : '/master-tasks/'),
      get: (id: string) => request<any>(`/master-tasks/${id}/`),
      create: (data: any) => request<any>('/master-tasks/', { method: 'POST', body: JSON.stringify(data) }),
      batchCreate: (data: any[]) => request<any>('/master-tasks/batch/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/master-tasks/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/master-tasks/${id}/`, { method: 'DELETE' }),
    },
  },

  // Design & Engineering
  designer: {
    jobs: {
      list: () => request<any[]>('/designer/jobs/'),
      create: (data: any) => request<any>('/designer/jobs/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/designer/jobs/${encodeURIComponent(id)}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      releaseToProduction: (id: string, data?: any) =>
        request<any>(`/designer/jobs/${encodeURIComponent(id)}/release-to-production/`, { method: 'POST', body: JSON.stringify(data || {}) }),
      revokeRelease: (id: string, data?: any) =>
        request<any>(`/designer/jobs/${encodeURIComponent(id)}/revoke-release/`, { method: 'POST', body: JSON.stringify(data || {}) }),
      approve: (id: string, data?: any) =>
        request<any>(`/designer/jobs/${encodeURIComponent(id)}/approve/`, { method: 'POST', body: JSON.stringify(data || {}) }),
      disapprove: (id: string, data?: any) =>
        request<any>(`/designer/jobs/${encodeURIComponent(id)}/disapprove/`, { method: 'POST', body: JSON.stringify(data || {}) }),
    },
    requirements: {
      list: () => request<any[]>('/designer/requirements/'),
      get: (id: string) => request<any>(`/designer/requirements/${id}/`),
      create: (data: any) => request<any>('/designer/requirements/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/designer/requirements/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/designer/requirements/${id}/`, { method: 'DELETE' }),
    },
    tasks: {
      list: async () => {
        try {
          return await request<any[]>('/designer/tasks/');
        } catch {
          try {
            return await request<any[]>('/designer/design-tasks/');
          } catch {
            return [];
          }
        }
      },
      get: async (id: string) => {
        try {
          return await request<any>(`/designer/tasks/${id}/`);
        } catch {
          try {
            return await request<any>(`/designer/design-tasks/${id}/`);
          } catch {
            return null;
          }
        }
      },
      create: async (data: any) => {
        try {
          return await request<any>('/designer/tasks/', { method: 'POST', body: JSON.stringify(data) });
        } catch {
          return await request<any>('/designer/design-tasks/', { method: 'POST', body: JSON.stringify(data) });
        }
      },
      update: async (id: string, data: any) => {
        try {
          return await request<any>(`/designer/tasks/${id}/`, { method: 'PATCH', body: JSON.stringify(data) });
        } catch {
          return await request<any>(`/designer/design-tasks/${id}/`, { method: 'PATCH', body: JSON.stringify(data) });
        }
      },
      delete: async (id: string) => {
        try {
          return await request<any>(`/designer/tasks/${id}/`, { method: 'DELETE' });
        } catch {
          return await request<any>(`/designer/design-tasks/${id}/`, { method: 'DELETE' });
        }
      },
    },
    drawings2d: () => request<any[]>('/designer/drawings-2d/'),
    models3d: () => request<any[]>('/designer/models-3d/'),
    boms: {
      list: () => request<any[]>('/designer/boms/'),
      create: (data: any) => request<any>('/designer/boms/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/designer/boms/${encodeURIComponent(id)}/`, { method: 'PATCH', body: JSON.stringify(data) }),
    },
    technicalDocuments: {
      list: async () => {
        try {
          return await request<any[]>('/designer/technical-documents/');
        } catch {
          try {
            return await request<any[]>('/technical-documents/');
          } catch {
            return [];
          }
        }
      },
      get: async (id: string) => {
        try {
          return await request<any>(`/designer/technical-documents/${id}/`);
        } catch {
          try {
            return await request<any>(`/technical-documents/${id}/`);
          } catch {
            return null;
          }
        }
      },
      create: async (data: any) => {
        try {
          return await request<any>('/designer/technical-documents/', { method: 'POST', body: JSON.stringify(data) });
        } catch {
          return await request<any>('/technical-documents/', { method: 'POST', body: JSON.stringify(data) });
        }
      },
      update: async (id: string, data: any) => {
        try {
          return await request<any>(`/designer/technical-documents/${id}/`, { method: 'PATCH', body: JSON.stringify(data) });
        } catch {
          return await request<any>(`/technical-documents/${id}/`, { method: 'PATCH', body: JSON.stringify(data) });
        }
      },
      delete: async (id: string) => {
        try {
          return await request<any>(`/designer/technical-documents/${id}/`, { method: 'DELETE' });
        } catch {
          return await request<any>(`/technical-documents/${id}/`, { method: 'DELETE' });
        }
      },
    },
  },

  // Purchase Management
  purchase: {
    mrp: {
      list: () => request<any[]>('/material-requirements/'),
      get: (id: string) => request<any>(`/material-requirements/${id}/`),
      create: (data: any) => request<any>('/material-requirements/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/material-requirements/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/material-requirements/${id}/`, { method: 'DELETE' }),
    },
    suppliers: {
      list: () => request<any[]>('/suppliers/'),
      create: (data: any) => request<any>('/suppliers/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/suppliers/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/suppliers/${id}/`, { method: 'DELETE' }),
    },
    requisitions: {
      list: () => request<any[]>('/purchase-requisitions/'),
      get: (id: string) => request<any>(`/purchase-requisitions/${id}/`),
      create: (data: any) => request<any>('/purchase-requisitions/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/purchase-requisitions/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/purchase-requisitions/${id}/`, { method: 'DELETE' }),
      convertToRfq: (id: string) => request<any>(`/purchase-requisitions/${id}/convert-to-rfq/`, { method: 'POST' }),
    },
    rfqs: {
      list: () => request<any[]>('/rfqs/'),
      get: (id: string) => request<any>(`/rfqs/${id}/`),
      create: (data: any) => request<any>('/rfqs/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/rfqs/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/rfqs/${id}/`, { method: 'DELETE' }),
      sendEmail: (id: string, payload?: string | { recipientEmail?: string; recipients?: string[]; additionalEmails?: string[]; rfq?: any }) => {
        const bodyData = typeof payload === 'string' ? { recipientEmail: payload } : (payload || {});
        const fullPayload = { ...bodyData, id, rfqId: id, rfqNumber: (bodyData as any)?.rfq?.rfqNumber || id };
        // Use direct collection endpoint /rfqs/send-email/ to avoid slash issues in custom RFQ numbers (e.g. 216-26/27)
        return request<any>('/rfqs/send-email/', { method: 'POST', body: JSON.stringify(fullPayload) }).catch(() => {
          const safeId = encodeURIComponent(id);
          return request<any>(`/rfqs/${safeId}/send-email/`, { method: 'POST', body: JSON.stringify(fullPayload) });
        });
      },
    },
    supplierQuotations: {
      list: () => request<any[]>('/supplier-quotations/'),
      get: (id: string) => request<any>(`/supplier-quotations/${id}/`),
      create: (data: any) => request<any>('/supplier-quotations/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/supplier-quotations/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/supplier-quotations/${id}/`, { method: 'DELETE' }),
    },
    quotationComparisons: {
      list: () => request<any[]>('/quotation-comparisons/'),
      create: (data: any) => request<any>('/quotation-comparisons/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/quotation-comparisons/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
    },
    orders: {
      list: () => request<any[]>('/purchase-orders/'),
      get: (id: string) => request<any>(`/purchase-orders/${id}/`),
      create: (data: any) => request<any>('/purchase-orders/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/purchase-orders/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/purchase-orders/${id}/`, { method: 'DELETE' }),
      approve: (id: string, comment?: string) =>
        request<any>(`/purchase-orders/${id}/approve/`, { method: 'POST', body: JSON.stringify({ comment }) }),
      reject: (id: string, reason?: string) =>
        request<any>(`/purchase-orders/${id}/reject/`, { method: 'POST', body: JSON.stringify({ reason }) }),
      sendEmail: (id: string, payload?: string | { recipientEmail?: string; recipients?: string[]; additionalEmails?: string[]; po?: any }) => {
        const bodyData = typeof payload === 'string' ? { recipientEmail: payload } : (payload || {});
        const fullPayload = { ...bodyData, id, poId: id, poNumber: (bodyData as any)?.po?.poNumber || id };
        return request<any>('/purchase-orders/send-email/', { method: 'POST', body: JSON.stringify(fullPayload) }).catch(() => {
          const safeId = encodeURIComponent(id);
          return request<any>(`/purchase-orders/${safeId}/send-email/`, { method: 'POST', body: JSON.stringify(fullPayload) });
        });
      },
    },
    bills: {
      list: () => request<any[]>('/purchase-invoices/'),
      get: (id: string) => request<any>(`/purchase-invoices/${id}/`),
      create: (data: any) => request<any>('/purchase-invoices/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/purchase-invoices/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/purchase-invoices/${id}/`, { method: 'DELETE' }),
      recordPayment: (id: string, data: { amount: number; paymentMode?: string; referenceNumber?: string; bankName?: string; remarks?: string }) =>
        request<any>(`/purchase-invoices/${id}/record-payment/`, { method: 'POST', body: JSON.stringify(data) }),
    },
    returns: () => request<any[]>('/purchase-returns/'),
  },

  // Store & Inventory
  store: {
    items: {
      list: () => request<any[]>('/items/'),
      create: (data: any) => request<any>('/items/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/items/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/items/${id}/`, { method: 'DELETE' }),
      importExcel: (formData: FormData) => request<any>('/items/import-excel/', { method: 'POST', body: formData }),
      importBatch: (items: any[]) => request<any>('/items/import-excel/', { method: 'POST', body: JSON.stringify({ items }) }),
      /** Stock put in by hand; inAltUnit: quantity is in the item's second unit. */
      stockIn: (id: string, data: { quantity: number; inAltUnit?: boolean; rate?: number; location?: string; reference?: string }) =>
        request<any>(`/items/${encodeURIComponent(id)}/stock-in/`, { method: 'POST', body: JSON.stringify(data) }),
      /** Store item list (Excel): check the rows; with apply also save them (hideOthers hides items left out). */
      itemListImport: (file: File, apply = false, hideOthers = false) => {
        const fd = new FormData();
        fd.append('file', file);
        if (apply) fd.append('apply', '1');
        if (hideOthers) fd.append('hideOthers', '1');
        return request<any>('/items/item-list-import/', { method: 'POST', body: fd });
      },
      /** Downloads the store item list format; prefill puts the ERP's current items in it. */
      itemListFormat: async (prefill: boolean) => {
        const token = await getOrRefreshToken();
        const res = await fetch(`${API_BASE_URL}/items/item-list-format/${prefill ? '?prefill=1' : ''}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) throw new Error('Could not download the item list format');
        const link = document.createElement('a');
        link.href = URL.createObjectURL(await res.blob());
        link.download = prefill ? 'UMA Store Item List - with current items.xlsx' : 'UMA Store Item List - format.xlsx';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(link.href);
      },
    },
    categories: () => request<any[]>('/item-categories/'),
    uoms: () => request<any[]>('/uoms/'),
    warehouses: {
      list: () => request<any[]>('/warehouses/'),
      create: (data: any) => request<any>('/warehouses/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/warehouses/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
    },
    grns: {
      list: () => request<any[]>('/grns/'),
      create: (data: any) => request<any>('/grns/', { method: 'POST', body: JSON.stringify(data) }),
    },
    qcInspections: () => request<any[]>('/qc-inspections/'),
    stock: () => request<any[]>('/stock/'),
    materialIssues: {
      list: () => request<any[]>('/material-issues/'),
      create: (data: any) => request<any>('/material-issues/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/material-issues/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/material-issues/${id}/`, { method: 'DELETE' }),
    },
    materialReturns: {
      list: () => request<any[]>('/material-returns/'),
      create: (data: any) => request<any>('/material-returns/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/material-returns/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/material-returns/${id}/`, { method: 'DELETE' }),
    },
    transfers: () => request<any[]>('/stock-transfers/'),
    adjustments: () => request<any[]>('/stock-adjustments/'),
    stockLedger: () => request<any[]>('/stock-ledger/'),
    scrap: () => request<any[]>('/scrap/'),
  },

  // Production Execution
  production: {
    dashboardStats: () => request<any>('/production/dashboard-stats/'),
    jobs: () => request<any[]>('/manufacturing-jobs/'),
    workCenters: {
      list: () => request<any[]>('/work-centers/'),
      create: (data: any) => request<any>('/work-centers/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/work-centers/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/work-centers/${id}/`, { method: 'DELETE' }),
    },
    routingOperations: {
      list: () => request<any[]>('/routing-operations/'),
      create: (data: any) => request<any>('/routing-operations/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/routing-operations/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/routing-operations/${id}/`, { method: 'DELETE' }),
    },
    workOrders: {
      list: async () => {
        try {
          return await request<any[]>('/work-orders/');
        } catch (err: any) {
          if (err?.status === 404 || String(err?.message || '').includes('404')) {
            console.warn(
              '[UMA ERP Backend Note] GET /api/work-orders/ returned 404 Not Found. ' +
              'The backend WorkOrderViewSet is implemented in apps/production/views.py but needs router registration in erp_backend/urls.py.'
            );
            return [];
          }
          throw err;
        }
      },
      create: (data: any) => request<any>('/work-orders/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/work-orders/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      release: (id: string, data?: any) => request<any>(`/work-orders/${id}/release/`, { method: 'POST', body: data ? JSON.stringify(data) : undefined }),
    },
    orders: {
      list: () => request<any[]>('/production-orders/'),
      get: (id: string) => request<any>(`/production-orders/${id}/`),
      create: (data: any) => request<any>('/production-orders/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/production-orders/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/production-orders/${id}/`, { method: 'DELETE' }),
    },
    schedules: {
      list: () => request<any[]>('/production-schedules/'),
      create: (data: any) => request<any>('/production-schedules/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/production-schedules/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/production-schedules/${id}/`, { method: 'DELETE' }),
    },
    entries: {
      list: () => request<any[]>('/production-entries/'),
      create: (data: any) => request<any>('/production-entries/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/production-entries/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/production-entries/${id}/`, { method: 'DELETE' }),
    },
    wip: {
      list: () => request<any[]>('/wip-records/'),
      create: (data: any) => request<any>('/wip-records/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/wip-records/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/wip-records/${id}/`, { method: 'DELETE' }),
    },
    holds: {
      list: () => request<any[]>('/production-holds/'),
      create: (data: any) => request<any>('/production-holds/', { method: 'POST', body: JSON.stringify(data) }),
      resume: (id: string, resumeDate?: string) =>
        request<any>(`/production-holds/${id}/resume/`, { method: 'POST', body: JSON.stringify({ resume_date: resumeDate || new Date().toISOString().split('T')[0] }) }),
      update: (id: string, data: any) => request<any>(`/production-holds/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/production-holds/${id}/`, { method: 'DELETE' }),
    },
    reworkOrders: {
      list: () => request<any[]>('/rework-orders/'),
      create: (data: any) => request<any>('/rework-orders/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/rework-orders/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/rework-orders/${id}/`, { method: 'DELETE' }),
    },
    scraps: {
      list: () => request<any[]>('/production-scraps/'),
      create: (data: any) => request<any>('/production-scraps/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/production-scraps/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/production-scraps/${id}/`, { method: 'DELETE' }),
    },
    finishedGoods: {
      list: () => request<any[]>('/finished-goods/'),
      create: (data: any) => request<any>('/finished-goods/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/finished-goods/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/finished-goods/${id}/`, { method: 'DELETE' }),
      qcPass: (id: string) => request<any>(`/finished-goods/${id}/qc-pass/`, { method: 'POST' }),
    },
    completions: {
      list: () => request<any[]>('/production-completions/'),
      create: (data: any) => request<any>('/production-completions/', { method: 'POST', body: JSON.stringify(data) }),
      get: (id: string) => request<any>(`/production-completions/${id}/`),
    },
    materialRequests: {
      list: () => request<any[]>('/production-material-requests/'),
      create: (data: any) => request<any>('/production-material-requests/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/production-material-requests/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/production-material-requests/${id}/`, { method: 'DELETE' }),
    },
    dispatch: {
      list: () => request<any[]>('/dispatch-orders/'),
      get: (id: string) => request<any>(`/dispatch-orders/${id}/`),
      create: (data: any) => request<any>('/dispatch-orders/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/dispatch-orders/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/dispatch-orders/${id}/`, { method: 'DELETE' }),
      markDispatched: (id: string) => request<any>(`/dispatch-orders/${id}/mark-dispatched/`, { method: 'POST' }),
      markDelivered: (id: string) => request<any>(`/dispatch-orders/${id}/mark-delivered/`, { method: 'POST' }),
    },
    packingOrders: {
      list: () => request<any[]>('/packing-orders/'),
      get: (id: string) => request<any>(`/packing-orders/${id}/`),
      create: (data: any) => request<any>('/packing-orders/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/packing-orders/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/packing-orders/${id}/`, { method: 'DELETE' }),
      markInspected: (id: string) => request<any>(`/packing-orders/${id}/mark-inspected/`, { method: 'POST' }),
    },
    workers: {
      list: (params?: { isActive?: boolean; trade?: string; search?: string }) => {
        const q = new URLSearchParams();
        if (params?.isActive !== undefined) q.append('is_active', String(params.isActive));
        if (params?.trade) q.append('trade', params.trade);
        if (params?.search) q.append('search', params.search);
        const qs = q.toString();
        return request<any[]>(`/workers/${qs ? `?${qs}` : ''}`);
      },
      create: (data: any) => request<any>('/workers/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/workers/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/workers/${id}/`, { method: 'DELETE' }),
    },
    workerRoutines: {
      list: (params?: { date?: string; month?: string; workerId?: string; startDate?: string; endDate?: string }) => {
        const q = new URLSearchParams();
        if (params?.date) q.append('date', params.date);
        if (params?.month) q.append('month', params.month);
        if (params?.workerId) q.append('worker_id', params.workerId);
        if (params?.startDate) q.append('start_date', params.startDate);
        if (params?.endDate) q.append('end_date', params.endDate);
        const qs = q.toString();
        return request<any[]>(`/worker-routines/${qs ? `?${qs}` : ''}`);
      },
      create: (data: any) => request<any>('/worker-routines/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/worker-routines/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/worker-routines/${id}/`, { method: 'DELETE' }),
      bulkUpsert: (entries: any[]) => request<any>('/worker-routines/bulk-upsert/', { method: 'POST', body: JSON.stringify(entries) }),
      markAllPresent: (date: string) => request<any>('/worker-routines/mark-all-present/', { method: 'POST', body: JSON.stringify({ date }) }),
    },
  },

  // Plant Maintenance & Field Service
  maintenance: {
    internalAssets: () => request<any[]>('/internal-assets/'),
    customerMachines: () => request<any[]>('/customer-machines/'),
    installations: {
      list: () => request<any[]>('/installations/'),
      get: (id: string) => request<any>(`/installations/${id}/`),
      create: (data: any) => request<any>('/installations/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/installations/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/installations/${id}/`, { method: 'DELETE' }),
    },
    serviceRequests: {
      list: () => request<any[]>('/service-requests/'),
      create: (data: any) => request<any>('/service-requests/', { method: 'POST', body: JSON.stringify(data) }),
      assign: (id: string, data: { technicianId: string; technicianName: string }) =>
        request<any>(`/service-requests/${id}/assign/`, { method: 'POST', body: JSON.stringify(data) }),
      resolve: (id: string) => request<any>(`/service-requests/${id}/resolve/`, { method: 'POST' }),
    },
    breakdowns: () => request<any[]>('/breakdowns/'),
    pmPlans: () => request<any[]>('/pm-plans/'),
    serviceVisits: () => request<any[]>('/service-visits/'),
    amcContracts: () => request<any[]>('/amc-contracts/'),
    serviceWorkOrders: {
      list: () => request<any[]>('/service-work-orders/'),
      create: (data: any) => request<any>('/service-work-orders/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/service-work-orders/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
    },
    servicePartIssues: {
      list: () => request<any[]>('/service-part-issues/'),
      create: (data: any) => request<any>('/service-part-issues/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/service-part-issues/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
    },
    servicePartReturns: {
      list: () => request<any[]>('/service-part-returns/'),
      create: (data: any) => request<any>('/service-part-returns/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/service-part-returns/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
    },
    serviceReports: {
      list: () => request<any[]>('/service-reports/'),
      create: (data: any) => request<any>('/service-reports/', { method: 'POST', body: JSON.stringify(data) }),
      get: (id: string) => request<any>(`/service-reports/${id}/`),
    },
    warrantyRecords: () => request<any[]>('/warranty-records/'),
    serviceContracts: () => request<any[]>('/service-contracts/'),
    downtimeRecords: () => request<any[]>('/downtime-records/'),
  },

  // HR & Payroll
  hr: {
    employeeDashboard: (employeeId?: string) =>
      request<any>(`/hr/employee-dashboard/${employeeId ? `?employee_id=${employeeId}` : ''}`),
    designations: () => request<any[]>('/designations/'),
    shifts: () => request<any[]>('/shifts/'),
    attendance: {
      list: (params?: { employeeId?: string; date?: string; status?: string; dateFrom?: string; dateTo?: string }) => {
        let query = '';
        if (params) {
          const q = new URLSearchParams();
          if (params.employeeId) q.append('employee_id', params.employeeId);
          if (params.date) q.append('date', params.date);
          if (params.status) q.append('status', params.status);
          if (params.dateFrom) q.append('date_from', params.dateFrom);
          if (params.dateTo) q.append('date_to', params.dateTo);
          query = `?${q.toString()}`;
        }
        return request<any[]>(`/attendance-records/${query}`);
      },
      monthlySummary: (params?: { employeeId?: string; monthYear?: string }) => {
        const q = new URLSearchParams();
        if (params?.employeeId) q.append('employee_id', params.employeeId);
        if (params?.monthYear) q.append('month_year', params.monthYear);
        const qs = q.toString() ? `?${q.toString()}` : '';
        return request<any>(`/attendance-records/monthly-summary/${qs}`);
      },
      myHistory: (employeeId?: string) =>
        request<any[]>(`/attendance-records/my-history/${employeeId ? `?employee_id=${employeeId}` : ''}`),
      dailySheet: (params?: { date?: string }, fresh = false) => {
        const q = new URLSearchParams();
        if (params?.date) q.append('date', params.date);
        const qs = q.toString() ? `?${q.toString()}` : '';
        return request<any>(`/attendance-records/daily-sheet/${qs}`, {}, fresh);
      },
      monthlySheet: (params?: { month_year?: string; month?: number; year?: number }, fresh = false) => {
        const q = new URLSearchParams();
        if (params?.month_year) q.append('month_year', params.month_year);
        if (params?.month) q.append('month', String(params.month));
        if (params?.year) q.append('year', String(params.year));
        const qs = q.toString() ? `?${q.toString()}` : '';
        return request<any>(`/attendance-records/monthly-sheet/${qs}`, {}, fresh);
      },
      employeeDetail: (params: {
        employee_id: string;
        from_date?: string;
        to_date?: string;
        month?: number;
        year?: number;
        month_year?: string;
      }) => {
        const q = new URLSearchParams();
        q.append('employee_id', params.employee_id);
        if (params.from_date) q.append('from_date', params.from_date);
        if (params.to_date) q.append('to_date', params.to_date);
        if (params.month) q.append('month', String(params.month));
        if (params.year) q.append('year', String(params.year));
        if (params.month_year) q.append('month_year', params.month_year);
        return request<any>(`/attendance-records/employee-detail/?${q.toString()}`);
      },
      countReport: (params: { from_date?: string; to_date?: string }) => {
        const q = new URLSearchParams();
        if (params.from_date) q.append('from_date', params.from_date);
        if (params.to_date) q.append('to_date', params.to_date);
        return request<any>(`/attendance-records/count-report/?${q.toString()}`);
      },
      create: (data: any) => request<any>('/attendance-records/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/attendance-records/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/attendance-records/${id}/`, { method: 'DELETE' }),
    },
    biometricMappings: {
      list: () => request<any[]>('/hr/biometric-mappings/'),
      create: (data: any) => request<any>('/hr/biometric-mappings/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/hr/biometric-mappings/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/hr/biometric-mappings/${id}/`, { method: 'DELETE' }),
      summary: () => request<any>('/hr/biometric-mappings/summary/'),
      reprocess: () => request<any>('/hr/biometric-mappings/reprocess/', { method: 'POST' }),
    },
    punchMachine: {
      // pulls today's punches in the background (at most once a minute on the server)
      autoSync: () => request<any>('/hr/punch-machine/auto-sync/', { method: 'POST' }),
      // GET sync status
      status: (fresh = false) => request<any>('/hr/punch-machine/sync/', {}, fresh),
      // POST trigger sync
      sync: (data?: { sync_mode?: 'incremental' | 'date_range' | 'simulated' | 'historical_raw'; from_date?: string; to_date?: string; dry_run?: boolean; clean?: boolean; action?: string }) =>
        request<any>('/hr/punch-machine/sync/', { method: 'POST', body: JSON.stringify(data || {}) }),
      // Import all machine employees
      importMachineEmployees: () =>
        request<any>('/hr/punch-machine/sync/', { method: 'POST', body: JSON.stringify({ action: 'import_machine_employees' }) }),
      // Save machine credentials
      saveCredentials: (data: { corporate_id?: string; username?: string; password?: string; base_url?: string }) =>
        request<any>('/hr/punch-machine/sync/', { method: 'POST', body: JSON.stringify({ action: 'save_credentials', ...data }) }),
      // Machine config CRUD
      configs: {
        list: () => request<any[]>('/hr/punch-machine-configs/'),
        create: (data: any) => request<any>('/hr/punch-machine-configs/', { method: 'POST', body: JSON.stringify(data) }),
        update: (id: string, data: any) => request<any>(`/hr/punch-machine-configs/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
        delete: (id: string) => request<any>(`/hr/punch-machine-configs/${id}/`, { method: 'DELETE' }),
      },
      // Raw punch logs
      logs: (params?: { emp_code?: string; synced?: boolean; unmapped?: boolean }) => {
        const q = new URLSearchParams();
        if (params?.emp_code) q.append('emp_code', params.emp_code);
        if (params?.synced !== undefined) q.append('synced_to_attendance', String(params.synced));
        if (params?.unmapped) q.append('unmapped', 'true');
        const qs = q.toString() ? `?${q.toString()}` : '';
        return request<any[]>(`/hr/punch-logs/${qs}`);
      },
      unmappedLogs: () => request<any[]>('/hr/punch-logs/unmapped/'),
    },
    leaveTypes: {
      list: () => request<any[]>('/leave-types/'),
      create: (data: any) => request<any>('/leave-types/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/leave-types/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
    },
    leaveBalances: {
      list: (params?: { employeeId?: string; financialYear?: string }) => {
        const q = new URLSearchParams();
        if (params?.employeeId) q.append('employee_id', params.employeeId);
        if (params?.financialYear) q.append('financial_year', params.financialYear);
        const qs = q.toString() ? `?${q.toString()}` : '';
        return request<any[]>(`/leave-balances/${qs}`);
      },
      get: (id: string) => request<any>(`/leave-balances/${id}/`),
    },
    leaves: {
      list: (params?: { employeeId?: string; status?: string }) => {
        let query = '';
        if (params) {
          const q = new URLSearchParams();
          if (params.employeeId) q.append('employee_id', params.employeeId);
          if (params.status) q.append('status', params.status);
          query = `?${q.toString()}`;
        }
        return request<any[]>(`/leave-requests/${query}`);
      },
      create: (data: any) => request<any>('/leave-requests/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/leave-requests/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      approve: (id: string, approvedBy?: string, remarks?: string) =>
        request<any>(`/leave-requests/${id}/approve/`, { method: 'POST', body: JSON.stringify({ approvedBy, approved_by: approvedBy, managerRemarks: remarks }) }),
      reject: (id: string, rejectedBy?: string, remarks?: string) =>
        request<any>(`/leave-requests/${id}/reject/`, { method: 'POST', body: JSON.stringify({ approvedBy: rejectedBy, approved_by: rejectedBy, managerRemarks: remarks }) }),
      delete: (id: string) => request<any>(`/leave-requests/${id}/`, { method: 'DELETE' }),
    },
    missedPunch: {
      list: (params?: { employeeId?: string; status?: string }) => {
        const q = new URLSearchParams();
        if (params?.employeeId) q.append('employee_id', params.employeeId);
        if (params?.status) q.append('status', params.status);
        const qs = q.toString() ? `?${q.toString()}` : '';
        return request<any[]>(`/missed-punches/${qs}`);
      },
      create: (data: any) => request<any>('/missed-punches/', { method: 'POST', body: JSON.stringify(data) }),
      approve: (id: string) => request<any>(`/missed-punches/${id}/approve/`, { method: 'POST' }),
      reject: (id: string) => request<any>(`/missed-punches/${id}/reject/`, { method: 'POST' }),
    },
    regularization: {
      list: (params?: { employeeId?: string; status?: string }) => {
        const q = new URLSearchParams();
        if (params?.employeeId) q.append('employee_id', params.employeeId);
        if (params?.status) q.append('status', params.status);
        const qs = q.toString() ? `?${q.toString()}` : '';
        return request<any[]>(`/attendance-regularizations/${qs}`);
      },
      create: (data: any) => request<any>('/attendance-regularizations/', { method: 'POST', body: JSON.stringify(data) }),
      approve: (id: string) => request<any>(`/attendance-regularizations/${id}/approve/`, { method: 'POST' }),
      reject: (id: string, data?: any) => request<any>(`/attendance-regularizations/${id}/reject/`, { method: 'POST', body: JSON.stringify(data || {}) }),
    },
    salaryStructures: () => request<any[]>('/salary-structures/'),
    payroll: {
      list: () => request<any[]>('/payroll-records/'),
      generate: (monthYear: string, financialYear: string) =>
        request<any[]>('/payroll-records/generate-monthly-payroll/', {
          method: 'POST',
          body: JSON.stringify({ monthYear, financialYear }),
        }),
    },
    onboardings: {
      list: () => request<any[]>('/employee-onboardings/'),
      create: (data: any) => request<any>('/employee-onboardings/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/employee-onboardings/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/employee-onboardings/${id}/`, { method: 'DELETE' }),
      complete: (id: string) => request<any>(`/employee-onboardings/${id}/complete_onboarding/`, { method: 'POST' }),
    },
    transfers: {
      list: () => request<any[]>('/employee-transfers/'),
      create: (data: any) => request<any>('/employee-transfers/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/employee-transfers/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/employee-transfers/${id}/`, { method: 'DELETE' }),
    },
    promotions: {
      list: () => request<any[]>('/employee-promotions/'),
      create: (data: any) => request<any>('/employee-promotions/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/employee-promotions/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/employee-promotions/${id}/`, { method: 'DELETE' }),
    },
    exits: {
      list: () => request<any[]>('/employee-exits/'),
      create: (data: any) => request<any>('/employee-exits/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/employee-exits/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/employee-exits/${id}/`, { method: 'DELETE' }),
    },
    holidays: {
      list: () => request<any[]>('/holidays/'),
      create: (data: any) => request<any>('/holidays/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/holidays/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/holidays/${id}/`, { method: 'DELETE' }),
    },
    wfhRequests: {
      list: () => request<any[]>('/wfh-requests/'),
      create: (data: any) => request<any>('/wfh-requests/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/wfh-requests/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/wfh-requests/${id}/`, { method: 'DELETE' }),
      approve: (id: string) => request<any>(`/wfh-requests/${id}/approve/`, { method: 'POST' }),
      reject: (id: string) => request<any>(`/wfh-requests/${id}/reject/`, { method: 'POST' }),
    },
    missedPunches: {
      list: () => request<any[]>('/missed-punches/'),
      create: (data: any) => request<any>('/missed-punches/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/missed-punches/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/missed-punches/${id}/`, { method: 'DELETE' }),
      approve: (id: string) => request<any>(`/missed-punches/${id}/approve/`, { method: 'POST' }),
      reject: (id: string) => request<any>(`/missed-punches/${id}/reject/`, { method: 'POST' }),
    },
    overtimeRecords: {
      list: () => request<any[]>('/overtime-records/'),
      create: (data: any) => request<any>('/overtime-records/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/overtime-records/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/overtime-records/${id}/`, { method: 'DELETE' }),
      approve: (id: string) => request<any>(`/overtime-records/${id}/approve/`, { method: 'POST' }),
      reject: (id: string) => request<any>(`/overtime-records/${id}/reject/`, { method: 'POST' }),
    },
    earlyCheckouts: {
      list: () => request<any[]>('/early-checkouts/'),
      create: (data: any) => request<any>('/early-checkouts/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/early-checkouts/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/early-checkouts/${id}/`, { method: 'DELETE' }),
      approve: (id: string) => request<any>(`/early-checkouts/${id}/approve/`, { method: 'POST' }),
      reject: (id: string) => request<any>(`/early-checkouts/${id}/reject/`, { method: 'POST' }),
    },
    appraisals: {
      list: () => request<any[]>('/employee-appraisals/'),
      create: (data: any) => request<any>('/employee-appraisals/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/employee-appraisals/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/employee-appraisals/${id}/`, { method: 'DELETE' }),
      approve: (id: string) => request<any>(`/employee-appraisals/${id}/approve/`, { method: 'POST' }),
      reject: (id: string) => request<any>(`/employee-appraisals/${id}/reject/`, { method: 'POST' }),
    },
  },

  // Accounting & Finance
  accounting: {
    dashboardMetrics: () => request<any>('/accounting/dashboard-metrics/'),
    financialYears: () => request<any[]>('/financial-years/'),
    chartOfAccounts: () => request<any[]>('/chart-of-accounts/'),
    taxes: () => request<any[]>('/taxes/'),
    costCenters: () => request<any[]>('/cost-centers/'),
    ewayBills: {
      list: () => request<any[]>('/eway-bills/'),
      get: (id: string) => request<any>(`/eway-bills/${id}/`),
      create: (data: any) => request<any>('/eway-bills/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/eway-bills/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/eway-bills/${id}/`, { method: 'DELETE' }),
    },
    salesInvoices: {
      list: () => request<any[]>('/sales-invoices/'),
      get: (id: string) => request<any>(`/sales-invoices/${id}/`),
      create: (data: any) => request<any>('/sales-invoices/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/sales-invoices/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/sales-invoices/${id}/`, { method: 'DELETE' }),
      approve: (id: string) => request<any>(`/sales-invoices/${id}/`, { method: 'PATCH', body: JSON.stringify({ status: 'Approved' }) }),
      recordPayment: (id: string, data: { amount: number; paymentMode?: string; referenceNumber?: string }) =>
        request<any>(`/sales-invoices/${id}/record-payment/`, { method: 'POST', body: JSON.stringify(data) }),
    },
    purchaseInvoices: {
      list: () => request<any[]>('/purchase-invoices/'),
      create: (data: any) => request<any>('/purchase-invoices/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/purchase-invoices/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/purchase-invoices/${id}/`, { method: 'DELETE' }),
      post: (id: string) => request<any>(`/purchase-invoices/${id}/`, { method: 'PATCH', body: JSON.stringify({ status: 'Posted' }) }),
      recordPayment: (id: string, data: { amount: number; paymentMode?: string; referenceNumber?: string; bankName?: string; remarks?: string }) =>
        request<any>(`/purchase-invoices/${id}/record-payment/`, { method: 'POST', body: JSON.stringify(data) }),
    },
    customerReceipts: {
      list: () => request<any[]>('/customer-receipts/'),
      get: (id: string) => request<any>(`/customer-receipts/${id}/`),
      create: (data: any) => request<any>('/customer-receipts/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/customer-receipts/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/customer-receipts/${id}/`, { method: 'DELETE' }),
    },
    supplierPayments: {
      list: () => request<any[]>('/supplier-payments/'),
      get: (id: string) => request<any>(`/supplier-payments/${id}/`),
      create: (data: any) => request<any>('/supplier-payments/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/supplier-payments/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/supplier-payments/${id}/`, { method: 'DELETE' }),
    },
    receipts: () => request<any[]>('/customer-receipts/'),
    payments: () => request<any[]>('/supplier-payments/'),
    journalEntries: {
      list: () => request<any[]>('/journal-entries/'),
      create: (data: any) => request<any>('/journal-entries/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/journal-entries/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/journal-entries/${id}/`, { method: 'DELETE' }),
    },
    jobCostings: () => request<any[]>('/job-costings/'),
    creditNotes: {
      list: () => request<any[]>('/credit-notes/'),
      create: (data: any) => request<any>('/credit-notes/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/credit-notes/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/credit-notes/${id}/`, { method: 'DELETE' }),
    },
    debitNotes: {
      list: () => request<any[]>('/debit-notes/'),
      create: (data: any) => request<any>('/debit-notes/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/debit-notes/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/debit-notes/${id}/`, { method: 'DELETE' }),
    },
    contraEntries: {
      list: () => request<any[]>('/contra-entries/'),
      create: (data: any) => request<any>('/contra-entries/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/contra-entries/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/contra-entries/${id}/`, { method: 'DELETE' }),
    },
    bankAccounts: {
      list: () => request<any[]>('/bank-accounts/'),
      create: (data: any) => request<any>('/bank-accounts/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/bank-accounts/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/bank-accounts/${id}/`, { method: 'DELETE' }),
    },
    expenses: {
      list: () => request<any[]>('/expenses/'),
      create: (data: any) => request<any>('/expenses/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/expenses/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/expenses/${id}/`, { method: 'DELETE' }),
      approve: (id: string, approvedBy?: string) =>
        request<any>(`/expenses/${id}/approve/`, { method: 'POST', body: JSON.stringify({ approved_by: approvedBy || 'Super Admin' }) }),
    },
    fixedAssets: {
      list: () => request<any[]>('/fixed-assets/'),
      create: (data: any) => request<any>('/fixed-assets/', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: any) => request<any>(`/fixed-assets/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
      delete: (id: string) => request<any>(`/fixed-assets/${id}/`, { method: 'DELETE' }),
    },
  },

  // 360° Traceability & Central Approvals
  integration: {
    job360: (jobNumber: string) => request<any>(`/job-360/${jobNumber}/`),
    approvals: {
      list: () => request<any[]>('/approvals/'),
      approve: (id: string) => request<any>(`/approvals/${id}/approve/`, { method: 'POST' }),
      reject: (id: string) => request<any>(`/approvals/${id}/reject/`, { method: 'POST' }),
    },
    alerts: {
      list: () => request<any[]>('/alerts/'),
      markRead: (id: string) => request<any>(`/alerts/${id}/mark-read/`, { method: 'POST' }),
    },
  },

  // Audit Logs & Central Notifications
  auditLogs: {
    list: (limit?: number) => request<any[]>(limit ? `/audit-logs/?limit=${limit}` : '/audit-logs/'),
    create: (data: any) => request<any>('/audit-logs/', { method: 'POST', body: JSON.stringify(data) }),
  },
  notifications: {
    list: () => request<any[]>('/notifications/'),
    create: (data: any) => request<any>('/notifications/', { method: 'POST', body: JSON.stringify(data) }),
    markRead: (id: string) => request<any>(`/notifications/${id}/`, { method: 'PATCH', body: JSON.stringify({ isRead: true }) }),
    delete: (id: string) => request<any>(`/notifications/${id}/`, { method: 'DELETE' }),
  },

  // Versioning & Visual Diff Engine (Figma / Sheets Model)
  versions: {
    list: (params?: { entityType?: string; entityId?: string; milestoneOnly?: boolean }) => {
      const q = new URLSearchParams();
      if (params?.entityType) q.append('entityType', params.entityType);
      if (params?.entityId) q.append('entityId', params.entityId);
      if (params?.milestoneOnly) q.append('milestoneOnly', 'true');
      const qs = q.toString();
      return request<any[]>(`/versions/${qs ? `?${qs}` : ''}`);
    },
    create: (data: any) => request<any>('/versions/', { method: 'POST', body: JSON.stringify(data) }),
    get: (id: string) => request<any>(`/versions/${id}/`),
    compare: (params: { baseVersionId?: string; targetVersionId?: string; versionA?: any; versionB?: any }) =>
      request<any>('/versions/compare/', { method: 'POST', body: JSON.stringify(params) }),
  },
  fieldHistory: {
    list: (params?: { entityType?: string; entityId?: string; fieldPath?: string }) => {
      const q = new URLSearchParams();
      if (params?.entityType) q.append('entityType', params.entityType);
      if (params?.entityId) q.append('entityId', params.entityId);
      if (params?.fieldPath) q.append('fieldPath', params.fieldPath);
      const qs = q.toString();
      return request<any[]>(`/field-history/${qs ? `?${qs}` : ''}`);
    },
    create: (data: any) => request<any>('/field-history/', { method: 'POST', body: JSON.stringify(data) }),
  },
};

export default api;
