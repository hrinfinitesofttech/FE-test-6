'use client';

import { usePagePerms } from '@/lib/usePagePerms';
import React, { useMemo } from 'react';
import { Eye, Pencil, Trash2 } from 'lucide-react';
import { sortByLatestDesc } from '@/lib/sortHelper';
import { ListFrame, type ListColumn } from '../list/ListFrame';

export interface ERPColumn<T> {
  key: string;
  header: string;
  accessorKey?: keyof T;
  cell?: (item: T, index: number) => React.ReactNode;
  isCodeLink?: boolean;
  onCodeClick?: (item: T) => void;
  className?: string;
  hidden?: boolean;
}

export interface ERPListPageLayoutProps<T> {
  breadcrumbs: string[]; // e.g. ['DASHBOARD', 'PROCUREMENT', 'VENDOR MASTER']
  title?: string;
  data: T[];
  columns: ERPColumn<T>[];
  searchPlaceholder?: string;
  onAddNew?: () => void;
  addNewHref?: string;
  addNewLabel?: string;
  onExport?: () => void;
  onEdit?: (item: T) => void;
  onDelete?: (item: T) => void;
  onView?: (item: T) => void;
  /** Clicking anywhere on a row (except on its own buttons / links) opens the record. */
  onRowClick?: (item: T) => void;
  isLoading?: boolean;
  extraHeaderActions?: React.ReactNode;
  /** Optional slim summary (e.g. <SummaryStrip/>) shown right under the title. */
  summary?: React.ReactNode;
  /** Optional summary rendered in the table footer (e.g. summed amount). */
  footerSummary?: React.ReactNode;
  filterDrawerContent?: React.ReactNode;
  defaultPageSize?: number;
  pageSizeOptions?: number[];
  getRowKey?: (item: T, index: number) => string | number;
}

export function ERPListPageLayout<T extends Record<string, any>>({
  breadcrumbs,
  title,
  data,
  columns,
  searchPlaceholder = 'Search...',
  onAddNew,
  addNewHref,
  addNewLabel = 'Add New',
  onExport,
  onEdit: editHandler,
  onDelete: deleteHandler,
  onView,
  onRowClick,
  isLoading = false,
  extraHeaderActions,
  summary,
  footerSummary,
  filterDrawerContent,
  defaultPageSize = 50,
  pageSizeOptions = [10, 25, 50, 100],
  getRowKey,
}: ERPListPageLayoutProps<T>) {
  const perms = usePagePerms();
  const onEdit = perms.edit ? editHandler : undefined;
  const onDelete = perms.delete ? deleteHandler : undefined;
  const sorted = useMemo(() => sortByLatestDesc(data), [data]);

  const rawTitle = title || breadcrumbs[breadcrumbs.length - 1] || '';
  // breadcrumbs were written in CAPS — show them as normal title case
  const pageTitle = rawTitle === rawTitle.toUpperCase() ? rawTitle.toLowerCase().replace(/(^|\s)(\S)/g, (_m, sp, c) => sp + c.toUpperCase()) : rawTitle;

  const valueOf = (col: ERPColumn<T>, row: T) => (col.accessorKey ? row[col.accessorKey] : (row as any)[col.key]);

  const cols: ListColumn<T>[] = columns.map((col) => ({
    key: col.key,
    header: col.header,
    field: col.accessorKey,
    className: col.className,
    hidden: col.hidden,
    isActions: /^actions?$/i.test(col.key),
    render: (row, i) => {
      if (col.cell) return col.cell(row, i);
      const v = valueOf(col, row);
      if (col.isCodeLink) {
        return (
          <button
            onClick={() => {
              if (col.onCodeClick) col.onCodeClick(row);
              else if (onEdit) onEdit(row);
              else if (onView) onView(row);
            }}
            className="text-crm-brand-700 hover:underline font-semibold cursor-pointer"
          >
            {String(v ?? '-')}
          </button>
        );
      }
      return String(v ?? '-');
    },
  }));

  if (onEdit || onDelete || onView) {
    const btn = 'w-8 h-8 flex items-center justify-center rounded-[10px] bg-[color:var(--panel)] transition cursor-pointer';
    cols.push({
      key: '__actions',
      header: 'Actions',
      isActions: true,
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          {onView && (
            <button onClick={() => onView(row)} title="View" aria-label="View" className={`${btn} text-crm-brand-700 hover:bg-crm-brand-100`}>
              <Eye className="w-4 h-4" />
            </button>
          )}
          {onEdit && (
            <button onClick={() => onEdit(row)} title="Edit" aria-label="Edit" className={`${btn} text-crm-brand-700 hover:bg-crm-brand-100`}>
              <Pencil className="w-4 h-4" />
            </button>
          )}
          {onDelete && (
            <button onClick={() => onDelete(row)} title="Delete" aria-label="Delete" className={`${btn} text-red-600 hover:bg-red-100`}>
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    });
  }

  return (
    <ListFrame<T>
      title={pageTitle}
      columns={cols}
      data={sorted}
      getKey={(r, i) => (getRowKey ? getRowKey(r, i) : (r as any).id ?? i)}
      searchPlaceholder={searchPlaceholder}
      onRowClick={onRowClick}
      isLoading={isLoading}
      summary={summary}
      footerSummary={footerSummary}
      filters={filterDrawerContent}
      extra={extraHeaderActions}
      addLabel={addNewLabel}
      addHref={addNewHref}
      onAdd={onAddNew}
      onExport={onExport}
      defaultPageSize={defaultPageSize}
      pageSizeOptions={pageSizeOptions}
      split={{ columns, onEdit, onDelete, onView, onRowClick }}
    />
  );
}
