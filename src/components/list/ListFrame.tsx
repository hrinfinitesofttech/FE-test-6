'use client';

import { usePagePerms } from '@/lib/usePagePerms';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  Columns3,
  Download,
  Filter,
  FilterX,
  LayoutGrid,
  Loader2,
  MoreHorizontal,
  Plus,
  Printer,
  Search,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { printContent } from '@/lib/printUtils';
import { Breadcrumbs } from '../layout/Breadcrumbs';
import { nodeText, SplitView, ViewToggle, useListView, type SplitColumn } from '../glass/SplitView';
import { UmaLoader } from '@/components/common/UmaLoader';
import { ActorAvatars, extractActors, formatActorsExport } from './ActorAvatars';

export interface ListColumn<T> {
  key: string;
  header: string;
  /** Raw field on the row, used for sorting and export when it is a plain value. */
  field?: keyof T;
  render: (row: T, index: number) => React.ReactNode;
  exportValue?: (row: T) => string | number;
  className?: string;
  hidden?: boolean;
  isActions?: boolean;
}

export interface ListFrameProps<T extends Record<string, any>> {
  title: string;
  columns: ListColumn<T>[];
  data: T[];
  getKey: (row: T, index: number) => string | number;
  searchPlaceholder?: string;
  onRowClick?: (row: T) => void;
  isLoading?: boolean;
  /** Summary numbers shown above the table when "Cards" is switched on. */
  summary?: React.ReactNode;
  /** Page filters, shown in the panel opened by the Filter button. */
  filters?: React.ReactNode;
  /** Extra page buttons that stay visible in the toolbar. */
  extra?: React.ReactNode;
  addLabel?: string;
  addHref?: string;
  onAdd?: () => void;
  onExport?: () => void;
  printable?: boolean;
  defaultPageSize?: number;
  pageSizeOptions?: number[];
  /** Extra props for the list + details view. */
  split?: {
    columns: SplitColumn<T>[];
    onEdit?: (row: T) => void;
    onDelete?: (row: T) => void;
    onView?: (row: T) => void;
    onRowClick?: (row: T) => void;
  };
  /** Optional summary rendered inside the footer beside the record count (e.g. total amount). */
  footerSummary?: React.ReactNode;
}

const CARDS_KEY = 'uma-list-cards';
const DENSITY_KEY = 'uma-list-density';

const toolBtn = (active?: boolean) =>
  cn(
    'h-8 min-w-8 px-2 flex items-center justify-center gap-1.5 rounded-[10px] border text-[13px] font-semibold transition-colors cursor-pointer flex-shrink-0',
    active
      ? 'bg-crm-brand-50 border-crm-brand-300 text-crm-brand-800'
      : 'bg-[color:var(--panel)] border-[color:var(--line)] text-[color:var(--ink)] hover:bg-crm-brand-50'
  );

export function ListFrame<T extends Record<string, any>>({
  title,
  columns,
  data,
  getKey,
  searchPlaceholder = 'Search…',
  onRowClick,
  isLoading,
  summary,
  filters,
  extra,
  addLabel = 'Add new',
  addHref,
  onAdd,
  onExport,
  printable,
  defaultPageSize = 50,
  pageSizeOptions = [10, 25, 50, 100],
  split,
  footerSummary,
}: ListFrameProps<T>) {
  const [view, setView] = useListView();
  const perms = usePagePerms();

  // A dashboard shortcut (`?new=1`) opens the add form straight away
  useEffect(() => {
    if (!onAdd || !perms.create) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('new') !== '1') return;
    url.searchParams.delete('new');
    window.history.replaceState(window.history.state, '', url.toString());
    onAdd();
  }, [onAdd, perms.create]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [hiddenCols, setHiddenCols] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(columns.filter((c) => c.hidden || c.header.trim() === '#').map((c) => [c.key, true]))
  );
  const [showColumns, setShowColumns] = useState(false);
  const [showTools, setShowTools] = useState(false);
  const [density, setDensity] = useState<'comfortable' | 'compact'>('comfortable');
  const [showFilters, setShowFilters] = useState(false);
  const [showCards, setShowCards] = useState(false);
  const [pageHas, setPageHas] = useState({ cards: false, bars: false });
  const rootRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLDivElement>(null);
  const columnsRef = useRef<HTMLDivElement>(null);
  const toolsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      setShowCards(localStorage.getItem(CARDS_KEY) === '1');
      if (localStorage.getItem(DENSITY_KEY) === 'compact') setDensity('compact');
    } catch {
      /* ignore */
    }
  }, []);

  const toggleDensity = () => {
    const next = density === 'compact' ? 'comfortable' : 'compact';
    setDensity(next);
    try {
      localStorage.setItem(DENSITY_KEY, next);
    } catch {
      /* ignore */
    }
  };

  const toggleCards = () => {
    const next = !showCards;
    setShowCards(next);
    try {
      localStorage.setItem(CARDS_KEY, next ? '1' : '0');
    } catch {
      /* ignore */
    }
  };

  // Many pages draw their own summary cards / filter bars above the list.
  // Find them and put them under the same Cards and Filter buttons.
  const placeOuterBlocks = () => {
    const el = rootRef.current;
    const main = el?.closest('main');
    if (!el || !main) return;
    let cards = false;
    let bars = false;
    let node: HTMLElement | null = el;
    while (node && node !== main) {
      let sib = node.previousElementSibling as HTMLElement | null;
      while (sib) {
        if (!sib.classList.contains('fixed') && !sib.querySelector('table, textarea, h1, h2')) {
          const isCards = sib.matches('[class*="grid-cols"], .erp-summary') && !sib.querySelector('input, select, [data-custom-select]');
          const isBar = !isCards && !!sib.querySelector('select, input[type="text"], input[type="search"], [data-custom-select]');
          if (isCards) {
            cards = true;
            sib.toggleAttribute('data-list-hidden', !showCards);
          } else if (isBar) {
            bars = true;
            sib.toggleAttribute('data-list-hidden', !showFilters);
          }
        }
        sib = sib.previousElementSibling as HTMLElement | null;
      }
      node = node.parentElement;
    }
    setPageHas((p) => (p.cards === cards && p.bars === bars ? p : { cards, bars }));
  };

  const fitHeight = () => {
    const el = rootRef.current;
    const main = el?.closest('main');
    if (!el || !main) return;
    if (window.innerWidth < 768) {
      el.style.height = '';
      return;
    }
    const offset = el.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop;
    const pad = parseFloat(getComputedStyle(main).paddingBottom) || 0;
    el.style.height = `${Math.max(340, Math.floor(main.clientHeight - offset - pad - 2))}px`;
  };

  useEffect(() => {
    placeOuterBlocks();
    fitHeight();
  });
  useEffect(() => {
    window.addEventListener('resize', fitHeight);
    const main = rootRef.current?.closest('main');
    const ro = typeof ResizeObserver !== 'undefined' && main ? new ResizeObserver(() => fitHeight()) : null;
    if (ro && main) ro.observe(main);
    return () => {
      window.removeEventListener('resize', fitHeight);
      ro?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const t = setTimeout(() => {
      placeOuterBlocks(); // cards that appear after data arrives
      fitHeight();
    }, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showCards, showFilters]);

  const hasFilters = !!filters || pageHas.bars;
  const hasCards = !!summary || pageHas.cards;

  // keyboard: F opens / closes the filters
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'f' || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (hasFilters) {
        e.preventDefault();
        setShowFilters((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hasFilters]);

  useEffect(() => {
    if (!showColumns && !showTools) return;
    const onDown = (e: MouseEvent) => {
      if (columnsRef.current && !columnsRef.current.contains(e.target as Node)) setShowColumns(false);
      if (toolsRef.current && !toolsRef.current.contains(e.target as Node)) setShowTools(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [showColumns, showTools]);

  const effectiveColumns = useMemo<ListColumn<T>[]>(() => {
    const alreadyHasActor = columns.some(
      (c) => c.key === '__actors' || /^by$/i.test((c.header || '').trim())
    );
    if (alreadyHasActor) return columns;
    const hasActorData = data.some((row) => extractActors(row).length > 0);
    if (!hasActorData) return columns;

    const actorCol: ListColumn<T> = {
      key: '__actors',
      header: 'By',
      className: 'w-[96px] min-w-[96px] text-center',
      exportValue: (row) => formatActorsExport(row),
      render: (row) => <ActorAvatars row={row} />,
    };

    const actionsIdx = columns.findIndex(
      (c) =>
        c.isActions ||
        /^actions?$/i.test((c.header || '').trim()) ||
        /^(__)?actions?$/i.test(c.key)
    );
    if (actionsIdx >= 0) {
      return [...columns.slice(0, actionsIdx), actorCol, ...columns.slice(actionsIdx)];
    }
    return [...columns, actorCol];
  }, [columns, data]);

  const visible = effectiveColumns.filter((c) => !hiddenCols[c.key]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data;
    return data.filter((row) => Object.values(row).some((v) => v !== null && v !== undefined && String(v).toLowerCase().includes(q)));
  }, [data, search]);

  const rawValue = (c: ListColumn<T>, row: T, i: number): string | number => {
    const v = c.field ? row[c.field] : (row as any)[c.key];
    if (typeof v === 'number' || (typeof v === 'string' && v !== '')) return v;
    if (c.exportValue) return c.exportValue(row);
    return nodeText(c.render(row, i));
  };

  const sorted = (() => {
    if (!sort) return filtered;
    const col = effectiveColumns.find((c) => c.key === sort.key);
    if (!col) return filtered;
    return filtered
      .map((row, i) => ({ row, v: rawValue(col, row, i) }))
      .sort((a, b) =>
        typeof a.v === 'number' && typeof b.v === 'number'
          ? (a.v - b.v) * sort.dir
          : String(a.v).localeCompare(String(b.v), undefined, { numeric: true, sensitivity: 'base' }) * sort.dir
      )
      .map((x) => x.row);
  })();

  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, totalPages);
  const start = (current - 1) * pageSize;
  const rows = sorted.slice(start, start + pageSize);
  const end = start + rows.length;

  useEffect(() => setPageInput(String(current)), [current]);

  const goTo = (p: number) => setPage(Math.min(totalPages, Math.max(1, p || 1)));

  const cycleSort = (key: string) => {
    setSort((s) => (!s || s.key !== key ? { key, dir: 1 } : s.dir === 1 ? { key, dir: -1 } : null));
    setPage(1);
  };

  const resetAll = () => {
    setSearch('');
    setSort(null);
    setPage(1);
  };

  const exportCsv = () => {
    if (onExport) return onExport();
    const cols = visible.filter((c) => !c.isActions);
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const body = sorted.map((row, i) => cols.map((c) => esc(c.exportValue ? c.exportValue(row) : rawValue(c, row, i))).join(','));
    const url = URL.createObjectURL(new Blob([[cols.map((c) => esc(c.header)).join(','), ...body].join('\n')], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/\s+/g, '_') || 'export'}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const label = addLabel.replace(/^\s*\+\s*/, '');
  const addCls =
    'w-8 h-8 flex items-center justify-center rounded-[10px] bg-crm-brand-700 hover:bg-crm-brand-800 text-white transition-colors cursor-pointer flex-shrink-0';

  return (
    <div ref={rootRef} className="erp-listframe" data-density={density}>
      {/* ───── one slim bar: path and record count on the left, clean list tools on the right ───── */}
      <div className="erp-panel erp-listbar relative z-30 px-2.5 py-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <div className="min-w-0 flex-1 overflow-hidden flex items-center gap-2 whitespace-nowrap">
          <h1 className="sr-only">{title}</h1>
          <div className="lg:hidden min-w-0 overflow-hidden">
            <Breadcrumbs />
          </div>
          <span className="text-[12px] font-medium text-[color:var(--muted)] erp-num rounded-full border border-[color:var(--line)] bg-[color:var(--panel)] px-2.5 leading-6 flex-shrink-0">
            {isLoading && data.length === 0 ? 'Loading…' : `${total} ${total === 1 ? 'record' : 'records'}${search ? ' found' : ''}`}
          </span>
        </div>

        <div className="ml-auto max-w-full flex flex-wrap items-center justify-end gap-1.5">
        <div className="relative w-full sm:w-52 lg:w-60 xl:w-64 2xl:w-72">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[color:var(--muted)] pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="w-full h-8 pl-8 pr-2 rounded-[10px] border border-[color:var(--line)] bg-[color:var(--panel)] text-[13px] text-[color:var(--ink)]"
          />
        </div>

        {hasFilters && (
          <button type="button" className={toolBtn(showFilters)} aria-pressed={showFilters} onClick={() => setShowFilters((v) => !v)} title="Show / hide filters (F)">
            <Filter className="w-4 h-4" />
            <span className="hidden xl:inline">Filter</span>
          </button>
        )}
        {hasCards && (
          <button type="button" className={toolBtn(showCards)} aria-pressed={showCards} onClick={toggleCards} title="Show / hide summary cards">
            <LayoutGrid className="w-4 h-4" />
            <span className="hidden 2xl:inline">Cards</span>
          </button>
        )}

        <ViewToggle view={view} onChange={setView} />

        {/* Secondary tools grouped cleanly in a popover so the toolbar stays uncluttered */}
        <div ref={toolsRef} className="relative">
          <button
            type="button"
            className={toolBtn(showTools)}
            aria-expanded={showTools}
            onClick={() => {
              setShowTools((v) => !v);
              setShowColumns(false);
            }}
            title="More options (Columns, Density, Export, Print)"
            aria-label="More options"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
          {showTools && (
            <div className="erp-popover absolute right-0 top-full mt-2 w-60 p-1.5 z-50 text-[13px]">
              <button
                type="button"
                onClick={toggleDensity}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-crm-brand-50 cursor-pointer text-left"
              >
                <span>Row density</span>
                <span className="text-[11px] font-bold uppercase text-crm-brand-700">{density}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowColumns((v) => !v)}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-crm-brand-50 cursor-pointer text-left"
              >
                <span className="inline-flex items-center gap-2"><Columns3 className="w-4 h-4 text-[color:var(--muted)]" />Columns</span>
                <span className="text-[11px] text-[color:var(--muted)]">{showColumns ? 'Hide' : 'Edit'}</span>
              </button>
              {showColumns && (
                <div className="max-h-52 overflow-y-auto px-1 py-1 border-y border-[color:var(--line)] my-1">
                  {effectiveColumns
                    .filter((c) => !c.isActions)
                    .map((c) => (
                      <label key={c.key} className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg cursor-pointer text-[12.5px] hover:bg-crm-brand-50">
                        <span className="truncate">{c.header || c.key}</span>
                        <input type="checkbox" checked={!hiddenCols[c.key]} onChange={() => setHiddenCols((h) => ({ ...h, [c.key]: !h[c.key] }))} className="w-3.5 h-3.5" />
                      </label>
                    ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => { resetAll(); setShowTools(false); }}
                disabled={!search && !sort}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-crm-brand-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed text-left"
              >
                <FilterX className="w-4 h-4 text-[color:var(--muted)]" />
                <span>Clear search &amp; sort</span>
              </button>
              {perms.export && (
                <button
                  type="button"
                  onClick={() => { exportCsv(); setShowTools(false); }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-crm-brand-50 cursor-pointer text-left"
                >
                  <Download className="w-4 h-4 text-[color:var(--muted)]" />
                  <span>Export CSV</span>
                </button>
              )}
              {printable && perms.print && (
                <button
                  type="button"
                  onClick={() => {
                    setShowTools(false);
                    if (tableRef.current) printContent(tableRef.current, { title: `${title.replace(/\s+/g, '_')}_Report` });
                    else window.print();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-crm-brand-50 cursor-pointer text-left"
                >
                  <Printer className="w-4 h-4 text-[color:var(--muted)]" />
                  <span>Print</span>
                </button>
              )}
            </div>
          )}
        </div>
        {extra}
        {!perms.create ? null : addHref ? (
          <Link href={addHref} className={addCls} title={label} aria-label={label}>
            <Plus className="w-5 h-5" />
          </Link>
        ) : onAdd ? (
          <button type="button" onClick={onAdd} className={addCls} title={label} aria-label={label}>
            <Plus className="w-5 h-5" />
          </button>
        ) : null}
        </div>
      </div>

      {showFilters && filters && <div className="erp-panel relative z-20 px-3 py-2 flex flex-wrap items-center gap-2">{filters}</div>}
      {showCards && summary && <div>{summary}</div>}

      {/* ───── data ───── */}
      {view === 'split' && split ? (
        <div className="flex-1 min-h-0 overflow-auto">
          <SplitView<T>
            rows={rows}
            columns={split.columns}
            getKey={(r, i) => getKey(r, start + i)}
            isLoading={isLoading}
            emptyHint={search ? 'Nothing matches your search.' : 'Nothing here yet.'}
            onEdit={perms.edit ? split.onEdit : undefined}
            onDelete={perms.delete ? split.onDelete : undefined}
            onView={split.onView}
            onRowClick={split.onRowClick}
            page={{ current, total: totalPages, start, end, totalRecords: total, set: setPage }}
          />
        </div>
      ) : (
        <div className="erp-panel flex-1 min-h-0 flex flex-col overflow-hidden">
          <div ref={tableRef} className="erp-grid-scroll flex-1 min-h-0 overflow-auto pb-2">
            <table className="erp-grid w-full text-left text-[13px] whitespace-nowrap">
              <thead>
                <tr>
                  {visible.map((c) => (
                    <th key={c.key} className={cn(c.className, c.isActions && 'text-right')} aria-sort={sort?.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
                      {c.isActions ? (
                        'Actions'
                      ) : (
                        <button type="button" onClick={() => cycleSort(c.key)} className="w-full flex items-center justify-between gap-3 uppercase cursor-pointer" title="Sort">
                          <span>{c.header}</span>
                          {sort?.key === c.key ? (
                            sort.dir === 1 ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronsUpDown className="w-3.5 h-3.5 opacity-45" />
                          )}
                        </button>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {isLoading && rows.length === 0 ? (
                  <tr>
                    <td colSpan={visible.length || 1}><UmaLoader variant="block" /></td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={visible.length || 1} className="!text-center !py-14 whitespace-normal">
                      <p className="font-semibold text-sm">No records found</p>
                      <p className="text-xs mt-1 text-[color:var(--muted)]">{search ? 'Nothing matches your search.' : 'Nothing here yet.'}</p>
                    </td>
                  </tr>
                ) : (
                  rows.map((row, i) => (
                    <tr
                      key={getKey(row, start + i)}
                      className={cn(onRowClick && 'cursor-pointer')}
                      onClick={
                        onRowClick
                          ? (ev) => {
                              // buttons, links and form controls inside the row keep their own action
                              if ((ev.target as HTMLElement).closest('a,button,input,select,textarea,label,[data-no-row-click]')) return;
                              if (window.getSelection()?.toString()) return;
                              onRowClick(row);
                            }
                          : undefined
                      }
                    >
                      {visible.map((c) => (
                        <td key={c.key} className={cn(c.className, c.isActions && 'text-right')}>
                          {c.render(row, start + i)}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* ───── pagination ───── */}
          <div className="erp-pager flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-[12.5px]">
            <span className="text-[color:var(--muted)] erp-num flex items-center gap-3 flex-wrap">
              <span className="inline-flex items-center gap-1.5">
                {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {total ? start + 1 : 0}–{end} of {total}
              </span>
              {footerSummary}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 text-[color:var(--muted)]">
                Page size
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="h-8 rounded-lg border border-[color:var(--line)] bg-[color:var(--panel)] px-2 text-[color:var(--ink)] font-semibold"
                >
                  {Array.from(new Set([...pageSizeOptions, defaultPageSize]))
                    .sort((a, b) => a - b)
                    .map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                </select>
              </label>
              <button type="button" className="erp-page-btn" onClick={() => goTo(1)} disabled={current === 1}>First</button>
              <button type="button" className="erp-page-btn" onClick={() => goTo(current - 1)} disabled={current === 1}>Prev</button>
              <label className="flex items-center gap-2 text-[color:var(--muted)]">
                Page
                <input
                  inputMode="numeric"
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ''))}
                  onBlur={() => goTo(Number(pageInput))}
                  onKeyDown={(e) => e.key === 'Enter' && goTo(Number(pageInput))}
                  aria-label="Page number"
                  className="h-8 w-12 text-center rounded-[10px] border border-[color:var(--line)] bg-[color:var(--panel)] text-[color:var(--ink)] font-semibold"
                />
                <span className="erp-num">of {totalPages}</span>
              </label>
              <button type="button" className="erp-page-btn" onClick={() => goTo(current + 1)} disabled={current === totalPages}>Next</button>
              <button type="button" className="erp-page-btn" onClick={() => goTo(totalPages)} disabled={current === totalPages}>Last</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
