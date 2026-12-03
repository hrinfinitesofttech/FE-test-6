'use client';

import React, { useMemo } from 'react';
import { useERP } from '@/context/ERPContext';
import { sortByLatestDesc } from '@/lib/sortHelper';
import { ListFrame, type ListColumn } from '../list/ListFrame';

export interface Column<T> {
  header: string;
  accessorKey?: keyof T;
  cell?: (item: T) => React.ReactNode;
  exportValue?: (item: T) => string | number;
  className?: string;
}

interface DataTableProps<T> {
  title?: string;
  subtitle?: string;
  columns: Column<T>[];
  data: T[];
  onRowClick?: (item: T) => void;
  searchPlaceholder?: string;
  /** Filters, shown under the Filter button. */
  filterComponent?: React.ReactNode;
  /** Extra toolbar buttons. */
  actions?: React.ReactNode;
  /** Summary numbers, shown under the Cards button. */
  summary?: React.ReactNode;
  addLabel?: string;
  addHref?: string;
  pageSizeDefault?: number;
  pageSizeOptions?: number[];
  isLoading?: boolean;
}

export function DataTable<T extends Record<string, any>>({
  title = 'Records',
  columns,
  data,
  onRowClick,
  searchPlaceholder = 'Search records...',
  filterComponent,
  actions,
  summary,
  addLabel,
  addHref,
  pageSizeDefault = 50,
  pageSizeOptions = [10, 25, 50, 100],
  isLoading: propIsLoading,
}: DataTableProps<T>) {
  const { isInitialLoading } = useERP();
  const isLoading = propIsLoading !== undefined ? propIsLoading : isInitialLoading;
  const sorted = useMemo(() => sortByLatestDesc(data), [data]);

  const cols: ListColumn<T>[] = columns.map((c, i) => ({
    key: c.header || `col-${i}`,
    header: c.header,
    field: c.accessorKey,
    className: c.className,
    exportValue: c.exportValue,
    isActions: !c.header || /^actions?$/i.test(c.header),
    render: (row) => (c.cell ? c.cell(row) : c.accessorKey ? String(row[c.accessorKey] ?? '-') : '-'),
  }));

  return (
    <ListFrame<T>
      title={title}
      columns={cols}
      data={sorted}
      getKey={(r, i) => (r as any).id ?? i}
      searchPlaceholder={searchPlaceholder}
      onRowClick={onRowClick}
      isLoading={isLoading}
      summary={summary}
      filters={filterComponent}
      extra={actions}
      addLabel={addLabel}
      addHref={addHref}
      printable
      defaultPageSize={pageSizeDefault}
      pageSizeOptions={pageSizeOptions}
      split={{
        columns: cols.map((c) => ({ key: c.key, header: c.isActions ? '' : c.header, accessorKey: c.field, cell: c.render })),
        onRowClick,
      }}
    />
  );
}
