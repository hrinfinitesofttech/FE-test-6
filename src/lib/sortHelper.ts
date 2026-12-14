/**
 * Universal Descending Sorter for UMA Techno Fab ERP
 * Ensures latest created / last entered records appear at the top (ORDER BY 1 DESC).
 */

function extractDocCode(item: Record<string, any>): string {
  // 1. Primary entity business code (NEVER shadowed by secondary foreign keys like customerPoNumber)
  const primary = (
    item.projectNumber || item.project_number ||
    item.jobNumber || item.job_number ||
    item.planningNumber || item.planNumber || item.plan_number ||
    item.salesOrderNumber || item.sales_order_number || item.soNumber || item.so_number ||
    item.quotationNumber || item.quotation_number || item.quoteNumber || item.quote_number ||
    item.leadNo || item.lead_no || item.leadNumber || item.lead_number ||
    item.issueNumber || item.issue_number ||
    item.prNumber || item.pr_number || item.requisitionNumber || item.requisition_number ||
    item.poNumber || item.po_number ||
    item.grnNumber || item.grn_number ||
    item.inspectionNumber || item.inspection_number ||
    item.workOrderNumber || item.work_order_number || item.productionEntryNumber || item.production_entry_number ||
    item.taskNumber || item.task_number ||
    item.changeRequestNo || item.change_request_no ||
    item.rfqNumber || item.rfq_number ||
    item.invoiceNumber || item.invoice_number ||
    item.receiptNumber || item.receipt_number ||
    item.paymentNumber || item.payment_number ||
    item.expenseNumber || item.expense_number ||
    item.requestNumber || item.request_number ||
    item.breakdownNumber || item.breakdown_number ||
    item.customerCode || item.customer_code ||
    item.supplierCode || item.vendorCode || item.vendor_code ||
    item.itemCode || item.item_code ||
    item.assetCode || item.asset_code ||
    item.leaveNumber || item.loanNumber ||
    item.bugNo || item.ticketNo ||
    ''
  );
  if (primary) return String(primary).trim();

  // 2. Primary ID fallback if it looks like a business code or numeric ID
  const idStr = String(item.id || '').trim();
  if (idStr && !idStr.startsWith('http')) {
    return idStr;
  }

  // 3. Foreign key reference only if no primary code exists
  const fallback = item.customerPoNumber || item.customer_po_number || '';
  return String(fallback).trim();
}

function extractSequenceValue(code: string): number {
  if (!code) return 0;
  const nums = (code.match(/\d+/g) || []).map(Number);
  if (nums.length === 0) return 0;
  if (nums.length >= 2) {
    // If format like "PRJ-2026-0013" -> year 2026 * 1000000 + sequence 13
    return nums[0] * 1000000 + nums[nums.length - 1];
  }
  return nums[0];
}

function getTimestamp(item: Record<string, any>): number {
  const ts = item.createdAt || item.created_at || item.timestamp || item.created_time || item.dateTime || item.datetime || item.updatedAt || item.updated_at;
  if (ts) {
    const t = new Date(ts).getTime();
    if (!isNaN(t)) return t;
  }
  return NaN;
}

function getDate(item: Record<string, any>): number {
  const dt = item.startDate || item.start_date ||
             item.createdDate || item.created_date ||
             item.issueDate || item.issue_date ||
             item.requisitionDate || item.request_date ||
             item.prDate || item.date ||
             item.entryDate || item.entry_date ||
             item.invoiceDate || item.soDate || item.poDate ||
             item.quotationDate || item.quoteDate ||
             item.deliveryDate || item.delivery_date || item.target_delivery_date;
  if (dt) {
    const t = new Date(dt).getTime();
    if (!isNaN(t)) return t;
  }
  return NaN;
}

interface SortKey { ts: number; dt: number; day: number; seq: number }

// Keys are worked out once per record, and the sorted copy once per list: screens ask for the same lists on every
// render, and with hundreds of rows per list parsing dates inside each comparison froze the browser for seconds.
const keyCache = new WeakMap<object, SortKey>();
const sortedCache = new WeakMap<object, { length: number; sorted: any[] }>();

function sortKey(item: Record<string, any>): SortKey {
  let k = keyCache.get(item);
  if (!k) {
    const dt = getDate(item);
    k = {
      ts: getTimestamp(item),
      dt,
      day: isNaN(dt) ? NaN : Math.floor(dt / 86400000),   // UTC calendar day (ignores small time differences)
      seq: extractSequenceValue(extractDocCode(item)),
    };
    keyCache.set(item, k);
  }
  return k;
}

function compare(a: any, b: any): number {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  const x = sortKey(a);
  const y = sortKey(b);
  const hasTA = !isNaN(x.ts);
  const hasTB = !isNaN(y.ts);

  // 1. High precision timestamp (createdAt, created_at, etc.) if BOTH have it
  if (hasTA && hasTB && x.ts !== y.ts) return y.ts - x.ts;
  // 2. Date field comparison on different days (startDate, createdDate, date, etc.)
  if (!isNaN(x.dt) && !isNaN(y.dt) && x.day !== y.day) return y.dt - x.dt;
  // 3. Business document sequence number (PRJ-2026-0013 before PRJ-2026-0010)
  if (x.seq > 0 && y.seq > 0 && x.seq !== y.seq) return y.seq - x.seq;
  // 4. Timestamp tie-breaker if only one has it
  if (hasTA && !hasTB) return -1;
  if (!hasTA && hasTB) return 1;
  // 5. Stable fallback: retain array insertion order
  return 0;
}

const EMPTY: any[] = [];

export function sortByLatestDesc<T extends Record<string, any>>(list: T[]): T[] {
  if (!Array.isArray(list)) return EMPTY as T[];
  if (list.length <= 1) return list;   // nothing to sort: the same array, so screens see no change
  const hit = sortedCache.get(list);
  if (hit && hit.length === list.length) return hit.sorted as T[];
  const sorted = [...list].sort(compare);
  sortedCache.set(list, { length: list.length, sorted });
  return sorted;
}
