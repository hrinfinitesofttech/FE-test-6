'use client';

import React, { useRef } from 'react';
import { api } from '@/lib/apiClient';
import { ExcelImport, ImportColumn } from './ExcelImport';

/**
 * Bulk "Import from Excel" buttons for the master-data lists. Each one downloads a template, reads the
 * uploaded .xlsx / .csv and creates one record per row through the same API the Add form uses.
 * Ids are numbered here from the highest existing number (the ERP's own counters are stale inside a loop).
 */

async function nextNumberer(list: () => Promise<any[]>, fields: string[], prefix: string, pad: number) {
  let max = 0;
  try {
    const rows = await list();
    const leadPattern = prefix === 'LEAD-' ? /^LEAD-(?:\d{4}-)?(\d+)$/ : null;
    for (const r of rows || []) {
      for (const f of fields) {
        const v = String(r?.[f] ?? '').trim();
        if (leadPattern) {
          const m = v.match(leadPattern);
          if (m) {
            const n = parseInt(m[1], 10);
            if (!isNaN(n) && n > max) max = n;
          }
        } else if (v.startsWith(prefix)) {
          const rest = v.slice(prefix.length);
          if (/^\d+$/.test(rest)) {
            const n = parseInt(rest, 10);
            if (!isNaN(n) && n > max) max = n;
          }
        }
      }
    }
  } catch { /* start from 1 */ }
  return () => `${prefix}${String(++max).padStart(pad, '0')}`;
}

const reload = () => { if (typeof window !== 'undefined') window.location.reload(); };
const lower = (s: string, allowed: string[], fallback: string) => {
  const v = String(s || '').trim().toLowerCase();
  return allowed.includes(v) ? v : fallback;
};

/* ---------------- Leads ---------------- */
const LEAD_COLS: ImportColumn[] = [
  { key: 'companyName', header: 'Company Name', required: true, example: 'Aarti Chemicals Pvt Ltd' },
  { key: 'contactPerson', header: 'Contact Person', required: true, example: 'Ramesh Patel' },
  { key: 'mobile', header: 'Mobile', required: true, example: '9825012345' },
  { key: 'email', header: 'Email', example: 'ramesh@aarti.com' },
  { key: 'productName', header: 'Product / Requirement', example: 'SS Reactor 1 KL' },
  { key: 'quantity', header: 'Quantity', type: 'number', example: '1' },
  { key: 'city', header: 'City', example: 'Vapi' },
  { key: 'state', header: 'State', example: 'Gujarat' },
  { key: 'industry', header: 'Industry', example: 'Chemical' },
  { key: 'source', header: 'Source', example: 'website' },
  { key: 'priority', header: 'Priority', example: 'medium' },
  { key: 'gstin', header: 'GSTIN', example: '' },
  { key: 'address', header: 'Address', example: '' },
  { key: 'remarks', header: 'Remarks', example: '' },
];
export function LeadsExcelImport() {
  const num = useRef<null | (() => string)>(null);
  return (
    <ExcelImport entity="Leads" columns={LEAD_COLS}
      onImportRow={async (r) => {
        if (!num.current) num.current = await nextNumberer(() => api.crm.leads.list(true), ['id', 'leadNo', 'lead_no'], 'LEAD-', 4);
        const leadNo = num.current();
        await api.crm.leads.create({
          id: leadNo, leadNo, companyName: r.companyName, contactPerson: r.contactPerson, mobile: r.mobile, email: r.email,
          productName: r.productName, quantity: r.quantity || 1, city: r.city, state: r.state, country: 'India', industry: r.industry,
          source: lower(r.source, ['website', 'phone', 'whatsapp', 'email', 'exhibition', 'referral', 'existing_customer', 'social_media', 'other'], 'other'),
          priority: lower(r.priority, ['low', 'medium', 'high', 'urgent'], 'medium'),
          gstin: r.gstin, address: r.address, remarks: r.remarks, status: 'new',
          createdDate: new Date().toISOString().split('T')[0],
        });
      }}
      onDone={() => { num.current = null; }}
      reloadOnClose />
  );
}

/* ---------------- Customers ---------------- */
const CUSTOMER_COLS: ImportColumn[] = [
  { key: 'companyName', header: 'Company Name', required: true, example: 'Sun Pharma Equipments Ltd' },
  { key: 'contactPerson', header: 'Contact Person', required: true, example: 'Suresh Shah' },
  { key: 'mobile', header: 'Mobile', required: true, example: '9898012345' },
  { key: 'email', header: 'Email', example: 'suresh@sunpharma.com' },
  { key: 'gstin', header: 'GSTIN', example: '24ABCDE1234F1Z5' },
  { key: 'pan', header: 'PAN', example: 'ABCDE1234F' },
  { key: 'billingAddress', header: 'Billing Address', example: 'Plot 12, GIDC' },
  { key: 'city', header: 'City', example: 'Ankleshwar' },
  { key: 'state', header: 'State', example: 'Gujarat' },
  { key: 'pincode', header: 'Pincode', example: '393002' },
  { key: 'industry', header: 'Industry', example: 'Pharma' },
  { key: 'paymentTerms', header: 'Payment Terms', example: '30% advance, balance against PI' },
  { key: 'creditLimit', header: 'Credit Limit', type: 'number', example: '500000' },
];
export function CustomersExcelImport() {
  const ids = useRef<null | (() => string)>(null);
  const codes = useRef<null | (() => string)>(null);
  return (
    <ExcelImport entity="Customers" columns={CUSTOMER_COLS}
      onImportRow={async (r) => {
        if (!ids.current) {
          ids.current = await nextNumberer(() => api.crm.customers.list(true), ['id'], 'CUST-2026-', 4);
          codes.current = await nextNumberer(() => api.crm.customers.list(true), ['customerCode', 'customer_code'], 'CUST-', 3);
        }
        const id = ids.current();
        await api.crm.customers.create({
          id, customerCode: codes.current!(), customerType: 'company', companyName: r.companyName, contactPerson: r.contactPerson,
          mobile: r.mobile, email: r.email, gstin: r.gstin, pan: r.pan, billingAddress: r.billingAddress, shippingAddress: r.billingAddress,
          city: r.city, state: r.state, country: 'India', pincode: r.pincode, industry: r.industry,
          paymentTerms: r.paymentTerms || '30% advance, balance against PI', creditLimit: r.creditLimit || 0,
          currency: 'INR (₹)', category: 'standard', createdDate: new Date().toISOString().split('T')[0],
        });
      }}
      onDone={() => { ids.current = null; codes.current = null; }}
      reloadOnClose />
  );
}

/* ---------------- Suppliers / Vendors ---------------- */
const SUPPLIER_COLS: ImportColumn[] = [
  { key: 'name', header: 'Supplier Name', required: true, example: 'Jindal Steel Traders' },
  { key: 'contactPerson', header: 'Contact Person', required: true, example: 'Mahesh Jindal' },
  { key: 'mobile', header: 'Mobile', example: '9825098250' },
  { key: 'email', header: 'Email', example: 'mahesh@jindal.com' },
  { key: 'category', header: 'Category', example: 'Raw Material' },
  { key: 'address', header: 'Address', example: '' },
  { key: 'city', header: 'City', example: 'Ahmedabad' },
  { key: 'state', header: 'State', example: 'Gujarat' },
  { key: 'pincode', header: 'Pincode', example: '380001' },
  { key: 'gstin', header: 'GSTIN', example: '' },
  { key: 'pan', header: 'PAN', example: '' },
  { key: 'paymentTerms', header: 'Payment Terms', example: '30 Days Credit' },
  { key: 'creditPeriodDays', header: 'Credit Days', type: 'number', example: '30' },
];
export function SuppliersExcelImport() {
  const ids = useRef<null | (() => string)>(null);
  const codes = useRef<null | (() => string)>(null);
  return (
    <ExcelImport entity="Suppliers" columns={SUPPLIER_COLS}
      onImportRow={async (r) => {
        if (!ids.current) {
          ids.current = await nextNumberer(() => api.purchase.suppliers.list(), ['id'], 'SUP-2026-', 3);
          codes.current = await nextNumberer(() => api.purchase.suppliers.list(), ['vendorCode', 'vendor_code'], 'VEN-', 3);
        }
        const id = ids.current();
        const code = codes.current!();
        await api.purchase.suppliers.create({
          id, vendorCode: code, supplierCode: code, name: r.name, supplierName: r.name, contactPerson: r.contactPerson,
          mobile: r.mobile, phone: r.mobile, email: r.email, category: r.category || 'Raw Material', supplierType: 'Manufacturer',
          address: r.address, city: r.city, state: r.state, country: 'India', pincode: r.pincode, pinCode: r.pincode,
          gstin: r.gstin, pan: r.pan, panNumber: r.pan, paymentTerms: r.paymentTerms || '30 Days Credit',
          creditPeriodDays: r.creditPeriodDays || 30, status: 'active',
        });
      }}
      onDone={() => { ids.current = null; codes.current = null; }}
      reloadOnClose />
  );
}

/* ---------------- Holidays ---------------- */
const HOLIDAY_COLS: ImportColumn[] = [
  { key: 'holidayName', header: 'Holiday Name', required: true, example: 'Diwali' },
  { key: 'holidayDate', header: 'Date', required: true, type: 'date', example: '2026-11-08' },
  { key: 'holidayType', header: 'Type', example: 'Public Holiday' },
  { key: 'isOptional', header: 'Optional (Yes/No)', type: 'boolean', example: 'No' },
  { key: 'financialYear', header: 'Financial Year', example: 'FY 2026-27' },
  { key: 'description', header: 'Description', example: '' },
];
export function HolidaysExcelImport() {
  const ids = useRef<null | (() => string)>(null);
  return (
    <ExcelImport entity="Holidays" columns={HOLIDAY_COLS}
      onImportRow={async (r) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(r.holidayDate)) throw new Error('Date must look like 2026-11-08 or 08/11/2026');
        if (!ids.current) ids.current = await nextNumberer(() => api.hr.holidays.list(), ['id'], 'HOL-2026-', 3);
        const id = ids.current();
        await api.hr.holidays.create({
          id, holidayName: r.holidayName, holidayDate: r.holidayDate, date: r.holidayDate,
          holidayType: r.holidayType || 'Public Holiday', applicableDepartments: ['All Departments'],
          isOptional: !!r.isOptional, financialYear: r.financialYear || 'FY 2026-27', description: r.description,
        });
      }}
      onDone={() => { ids.current = null; }}
      reloadOnClose />
  );
}

/* ---------------- Item categories ---------------- */
const CATEGORY_COLS: ImportColumn[] = [
  { key: 'categoryCode', header: 'Category Code', required: true, example: 'CAT-PIPE' },
  { key: 'categoryName', header: 'Category Name', required: true, example: 'SS Pipes' },
  { key: 'parentCategory', header: 'Parent Category', example: 'Raw Material' },
  { key: 'description', header: 'Description', example: '' },
];
export function CategoriesExcelImport() {
  return (
    <ExcelImport entity="Item Categories" columns={CATEGORY_COLS}
      onImportRow={async (r) => {
        await api.post('/item-categories/', {
          id: r.categoryCode, code: r.categoryCode, name: r.categoryName, categoryCode: r.categoryCode, categoryName: r.categoryName,
          parent_category: r.parentCategory, description: r.description, status: 'Active',
        });
      }}
      reloadOnClose />
  );
}
