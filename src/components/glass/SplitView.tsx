'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Eye, LayoutList, Pencil, Rows3, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DetailCard, GlassButton } from './index';

/** Minimal column shape shared by ERPListPageLayout and DataTable. */
export interface SplitColumn<T> {
  key: string;
  header: string;
  accessorKey?: keyof T;
  cell?: (row: T, index: number) => React.ReactNode;
  isCodeLink?: boolean;
  hidden?: boolean;
}

/* ------------------------------------------------------------------ view preference */
const VIEW_KEY = 'uma-list-view-v2';
export type ListView = 'split' | 'table';

export function useListView(): [ListView, (v: ListView) => void] {
  const [view, setView] = useState<ListView>('table');
  useEffect(() => {
    try {
      const v = localStorage.getItem(VIEW_KEY);
      if (v === 'table' || v === 'split') setView(v);
    } catch {
      /* ignore */
    }
  }, []);
  const set = (v: ListView) => {
    setView(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* ignore */
    }
  };
  return [view, set];
}

/** Small segmented control: list + detail  |  table. */
export function ViewToggle({ view, onChange }: { view: ListView; onChange: (v: ListView) => void }) {
  const btn = (v: ListView, label: string, Icon: React.ComponentType<{ className?: string }>) => (
    <button
      type="button"
      aria-pressed={view === v}
      title={label}
      onClick={() => onChange(v)}
      className={cn(
        'h-9 w-10 flex items-center justify-center rounded-[10px] transition-colors cursor-pointer',
        view === v ? 'bg-[color:var(--acc)] text-white' : 'text-[color:var(--muted)] hover:bg-[color:var(--hover)]'
      )}
    >
      <Icon className="w-4 h-4" />
    </button>
  );
  return (
    <div className="inline-flex items-center gap-0.5 p-0.5 rounded-xl border border-[color:var(--line)] bg-[color:var(--hover)]" role="group" aria-label="View">
      {btn('table', 'List', Rows3)}
      {btn('split', 'List + details', LayoutList)}
    </div>
  );
}

/* ------------------------------------------------------------------ helpers */
/** Plain text of a rendered cell (so a list row can show it without the cell's own colours). */
export function nodeText(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) {
    // plain text pieces ("{a} · {b} revs") are joined as written; separate elements get a middle dot
    if (node.every((n) => n === null || n === undefined || typeof n === 'boolean' || typeof n === 'string' || typeof n === 'number')) {
      return node.map(nodeText).join('').replace(/\s+/g, ' ');
    }
    return node
      .map(nodeText)
      .map((t) => t.trim())
      .filter(Boolean)
      .join(' · ');
  }
  if (React.isValidElement(node)) {
    const p: any = node.props;
    if (p && p.children !== undefined) return nodeText(p.children);
  }
  return '';
}

const isActions = (c: SplitColumn<any>) => /^actions?$/i.test(c.key.trim()) || /^actions?$/i.test(c.header.trim()) || c.header.trim() === '';
const isStatus = (c: SplitColumn<any>) => /status/i.test(c.key) || /status/i.test(c.header);
const isCodeLike = (c: SplitColumn<any>) =>
  !!c.isCodeLink || /(^|\s)(no\.?|number|code|ref|reference|id|#)(\s|$)/i.test(c.header) || /(no|number|code|ref)$/i.test(c.key);

/* ------------------------------------------------------------------ split view */
export interface SplitViewProps<T extends Record<string, any>> {
  rows: T[];
  columns: SplitColumn<T>[];
  getKey: (row: T, index: number) => string | number;
  isLoading?: boolean;
  emptyTitle?: string;
  emptyHint?: string;
  onEdit?: (row: T) => void;
  onDelete?: (row: T) => void;
  onView?: (row: T) => void;
  onRowClick?: (row: T) => void;
  page: { current: number; total: number; start: number; end: number; totalRecords: number; set: (p: number) => void };
}

export function SplitView<T extends Record<string, any>>({
  rows,
  columns,
  getKey,
  isLoading,
  emptyTitle = 'No records found',
  emptyHint,
  onEdit,
  onDelete,
  onView,
  onRowClick,
  page,
}: SplitViewProps<T>) {
  const [selectedKey, setSelectedKey] = useState<string>('');

  const text = (c: SplitColumn<T> | undefined, row: T, i: number) => {
    if (!c) return '';
    if (c.cell) return nodeText(c.cell(row, i)).trim();
    const v = c.accessorKey ? row[c.accessorKey] : (row as any)[c.key];
    return v === null || v === undefined || v === '' ? '' : String(v);
  };
  // an ID such as LEAD-2026-0117, QT-2026-0138, PO-UTF-78822, CUST-003
  const ID_RE = /^[A-Z][A-Z0-9]{1,9}[-/][A-Z0-9/-]*\d/;
  const sample = rows[0];

  const roles = useMemo(() => {
    // the running-number column (#) is noise in a list + detail view
    const vis = columns.filter((c) => !c.hidden && c.header.trim() !== '#');
    const actions = vis.find(isActions);
    const status = vis.find((c) => !isActions(c) && isStatus(c));
    const rest = vis.filter((c) => c !== actions && c !== status);
    const looksLikeId = (c: SplitColumn<T>) => !!sample && ID_RE.test(text(c, sample, 0));
    const code = rest.find((c) => isCodeLike(c) || looksLikeId(c));
    const title = rest.find((c) => c !== code) || code;
    const meta = rest.find((c) => c !== code && c !== title);
    return { vis, actions, status, code, title, meta };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columns, sample]);

  const keyed = rows.map((r, i) => ({ row: r, i, key: String(getKey(r, i)) }));
  const current = keyed.find((k) => k.key === selectedKey) || keyed[0];

  const valueNode = (c: SplitColumn<T>, row: T, i: number): React.ReactNode => {
    if (c.cell) return c.cell(row, i);
    const v = c.accessorKey ? row[c.accessorKey] : (row as any)[c.key];
    return v === null || v === undefined || v === '' ? '—' : String(v);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[360px_minmax(0,1fr)] gap-[14px] xl:h-[calc(100dvh-300px)] xl:min-h-[420px]">
      {/* LIST */}
      <section className="glass-inner flex flex-col min-h-[320px] max-h-[520px] xl:max-h-none overflow-hidden" aria-label="Records">
        <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1">
          {isLoading && rows.length === 0 ? (
            [0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="erp-skeleton h-[78px]" />)
          ) : rows.length === 0 ? (
            <div className="py-12 px-6 text-center">
              <p className="text-[14px] font-semibold text-[color:var(--ink)]">{emptyTitle}</p>
              {emptyHint && <p className="text-[13px] mt-1 text-[color:var(--muted)]">{emptyHint}</p>}
            </div>
          ) : (
            keyed.map(({ row, i, key }) => {
              const sel = current?.key === key;
              const title = text(roles.title, row, i) || text(roles.code, row, i) || '—';
              const code = roles.code && roles.code !== roles.title ? text(roles.code, row, i) : '';
              const meta = text(roles.meta, row, i);
              return (
                <button key={key} type="button" className="g-row" aria-current={sel ? 'true' : undefined} onClick={() => setSelectedKey(key)}>
                  <div className="text-[14px] font-bold truncate">{title}</div>
                  {meta && <div className="text-[14px] truncate mt-0.5">{meta}</div>}
                  {code && <div className="g-sub erp-num mt-0.5 truncate">{code}</div>}
                  {roles.status && (
                    <div className="mt-2 pointer-events-none">
                      {roles.status.cell ? roles.status.cell(row, i) : <span className="g-pill neutral">{text(roles.status, row, i)}</span>}
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>
        <div className="px-3 py-2 border-t border-[color:var(--line)] flex items-center justify-between text-[13px] text-[color:var(--muted)]">
          <span className="erp-num">
            {page.totalRecords > 0 ? page.start + 1 : 0}–{page.end} of {page.totalRecords}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => page.set(Math.max(1, page.current - 1))}
              disabled={page.current === 1}
              className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-[color:var(--hover)] disabled:opacity-30 cursor-pointer"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => page.set(Math.min(page.total, page.current + 1))}
              disabled={page.current >= page.total}
              className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-[color:var(--hover)] disabled:opacity-30 cursor-pointer"
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* DETAIL */}
      <section className="glass-inner flex flex-col min-h-[260px] overflow-hidden" aria-label="Details">
        {!current ? (
          <div className="flex-1 flex items-center justify-center p-8 text-center text-[14px] text-[color:var(--muted)]">
            Select a record to see its details.
          </div>
        ) : (
          (() => {
            const { row, i } = current;
            const title = text(roles.title, row, i) || text(roles.code, row, i) || 'Record';
            const code = roles.code && roles.code !== roles.title ? text(roles.code, row, i) : '';
            const bodyCols = roles.vis.filter((c) => c !== roles.actions && c !== roles.status && c !== roles.title && c !== roles.code);
            return (
              <>
                <div className="p-4 sm:p-5 border-b border-[color:var(--line)] flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[20px] font-bold text-[color:var(--ink)] break-words">{title}</h2>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      {code && <span className="text-[13px] text-[color:var(--muted)] erp-num">{code}</span>}
                      {roles.status && <span>{valueNode(roles.status, row, i)}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap" onClick={(e) => e.stopPropagation()}>
                    {roles.actions?.cell && <div className="flex items-center gap-1 [&_button]:min-h-[40px] [&_a]:min-h-[40px]">{roles.actions.cell(row, i)}</div>}
                    {!roles.actions && onRowClick && !onView && (
                      <GlassButton variant="secondary" onClick={() => onRowClick(row)}>
                        <ExternalLink className="w-4 h-4" /> Open
                      </GlassButton>
                    )}
                    {onView && (
                      <GlassButton variant="secondary" onClick={() => onView(row)} aria-label="View" title="View">
                        <Eye className="w-4 h-4" /> View
                      </GlassButton>
                    )}
                    {onEdit && (
                      <GlassButton variant="secondary" className="!px-3" onClick={() => onEdit(row)} aria-label="Edit" title="Edit">
                        <Pencil className="w-4 h-4" />
                      </GlassButton>
                    )}
                    {onDelete && (
                      <GlassButton variant="secondary" className="!px-3 !text-[color:var(--signout)]" onClick={() => onDelete(row)} aria-label="Delete" title="Delete">
                        <Trash2 className="w-4 h-4" />
                      </GlassButton>
                    )}
                  </div>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {bodyCols.map((c) => (
                      <DetailCard key={c.key} label={c.header}>
                        <div className="[&_*]:!whitespace-normal">{valueNode(c, row, i)}</div>
                      </DetailCard>
                    ))}
                  </div>
                </div>
              </>
            );
          })()
        )}
      </section>
    </div>
  );
}
