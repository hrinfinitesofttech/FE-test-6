'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  ChevronUp,
  ArrowUp,
  Plus,
  Trash2,
  Pencil,
  ArrowLeft,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { CustomSelect } from './CustomSelect';

export interface ERPFormSectionProps {
  number?: string | number; // e.g. "1." or "2."
  title: string; // e.g. "Vendor Details"
  subtitle?: string;
  isCollapsible?: boolean;
  defaultExpanded?: boolean;
  rightAction?: React.ReactNode;
  badge?: React.ReactNode;
  children: React.ReactNode;
}

export function ERPFormSection({
  number,
  title,
  subtitle,
  isCollapsible = false,
  defaultExpanded = true,
  rightAction,
  badge,
  children,
}: ERPFormSectionProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  return (
    <div
      className={cn(
        'bg-white border border-[color:var(--crm-border-default)] rounded-xl transition-all relative',
        isCollapsible && !isExpanded ? 'overflow-hidden' : 'overflow-visible'
      )}
    >
      {/* Section Header */}
      <div
        onClick={() => isCollapsible && setIsExpanded(!isExpanded)}
        className={cn(
          'px-4 py-3 flex items-center justify-between border-b border-slate-100 select-none rounded-t-xl',
          isCollapsible && 'cursor-pointer hover:bg-[#F8FAFC]'
        )}
      >
        <div className="flex items-center gap-2">
          {number && <span className="w-5 h-5 rounded-full bg-crm-brand-50 text-crm-brand-700 text-[11px] font-bold flex items-center justify-center">{String(number).replace(/\./g, "")}</span>}
          <h2 className="text-sm font-semibold text-slate-900 tracking-tight">{title}</h2>
          {subtitle && <span className="text-xs text-[#94A3B8] font-normal">({subtitle})</span>}
        </div>

        <div className="flex items-center gap-3">
          {(badge || rightAction) && <div onClick={(e) => e.stopPropagation()}>{badge || rightAction}</div>}
          {isCollapsible && (
            <button
              type="button"
              className="p-1 text-[#64748B] hover:text-[#1E293B] rounded transition"
              title={isExpanded ? 'Collapse' : 'Expand'}
            >
              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {/* Section Body */}
      {(!isCollapsible || isExpanded) && (
        <div className="p-4 space-y-4 overflow-visible">
          {children}
        </div>
      )}
    </div>
  );
}

// 4-Column Responsive Grid container
export function ERPFormGrid({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-4 gap-y-3.5', className)}>
      {children}
    </div>
  );
}

// Standard Form Input
export function ERPInput({
  label,
  required,
  value,
  onChange,
  placeholder,
  type = 'text',
  disabled = false,
  error,
  className,
  name,
  prefix,
}: {
  label: string;
  required?: boolean;
  value: string | number;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  type?: string;
  disabled?: boolean;
  error?: string;
  className?: string;
  name?: string;
  prefix?: React.ReactNode;
}) {
  return (
    <div className={cn('flex flex-col space-y-1', className)}>
      <label className="text-xs font-medium text-slate-600 flex items-center gap-0.5">
        <span>{label}</span>
        {required && <span className="text-rose-500 font-bold">*</span>}
      </label>
      <div className="relative flex items-center">
        {prefix && (
          <div className="absolute left-3 text-xs text-[#64748B] pointer-events-none font-medium">
            {prefix}
          </div>
        )}
        <input
          name={name}
          type={type}
          value={value ?? ''}
          onChange={onChange}
          disabled={disabled}
          placeholder={placeholder || `Enter ${label}`}
          className={cn(
            'w-full h-9 px-3 text-[13px] bg-white border rounded-lg text-slate-900 placeholder:text-slate-400 transition',
            prefix ? 'pl-8' : '',
            disabled ? 'bg-[#F8FAFC] text-[#94A3B8] cursor-not-allowed border-[#E2E8F0]' : 'border-[#CBD5E1]',
            error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200' : ''
          )}
        />
      </div>
      {error && <span className="text-[10.5px] text-rose-500 font-medium">{error}</span>}
    </div>
  );
}

// Standard Form Select powered by modern CustomSelect
export function ERPSelect({
  label,
  required,
  value,
  onChange,
  options,
  disabled = false,
  error,
  className,
  name,
  prefix,
}: {
  label: string;
  required?: boolean;
  value: string | number;
  onChange?: (e: React.ChangeEvent<HTMLSelectElement> | any) => void;
  options: { label: string; value: string | number }[];
  disabled?: boolean;
  error?: string;
  className?: string;
  name?: string;
  prefix?: React.ReactNode;
}) {
  return (
    <CustomSelect
      label={label}
      required={required}
      value={value}
      onChange={(selectedVal, event) => {
        if (onChange) {
          onChange(event || { target: { value: selectedVal, name: name || '' } });
        }
      }}
      options={options}
      disabled={disabled}
      error={error}
      className={className}
      name={name}
      prefix={prefix}
    />
  );
}

// Standard Form Checkbox
export function ERPCheckbox({
  label,
  checked,
  onChange,
  disabled = false,
  className,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <label
      className={cn(
        'flex items-center gap-2.5 text-xs font-semibold text-[#334155] cursor-pointer select-none py-2',
        disabled && 'opacity-50 cursor-not-allowed',
        className
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 rounded text-[color:var(--crm-brand-600)] focus:ring-crm-brand-600/30 border-[#CBD5E1] accent-[color:var(--crm-brand-600)] cursor-pointer"
      />
      <span>{label}</span>
    </label>
  );
}

// Sub-table card for Address Details / Contact Details matching Screenshot 2
export interface ERPSubTableCardProps {
  title: string; // e.g. "Address Details"
  onAdd?: () => void;
  addLabel?: string; // e.g. "+ Add Address"
  isEmpty?: boolean;
  emptyText?: string;
  children?: React.ReactNode;
}

export function ERPSubTableCard({
  title,
  onAdd,
  addLabel = '+ Add Record',
  isEmpty = false,
  emptyText = 'No Records Found',
  children,
}: ERPSubTableCardProps) {
  return (
    <div className="bg-[#F4F6FA]/30 border border-[#E2E8F0] rounded-xl overflow-hidden shadow-2xs">
      <div className="py-2.5 px-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
        <h3 className="text-xs font-bold text-[#1E293B]">{title}</h3>
        {onAdd && (
          <button
            type="button"
            onClick={onAdd}
            className="text-xs font-bold text-[color:var(--crm-brand-600)] hover:text-[#6D28D9] flex items-center gap-1 cursor-pointer transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{String(addLabel).replace(/^\s*\+\s*/, '')}</span>
          </button>
        )}
      </div>

      <div className="p-4">
        {isEmpty ? (
          <div className="py-8 text-center text-[#94A3B8] font-semibold text-xs">
            {emptyText}
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

// Full Form View Layout
export interface ERPFormLayoutProps {
  breadcrumbs: string[]; // e.g. ['DASHBOARD', 'PROCUREMENT', 'VENDOR MASTER', 'CREATE']
  actionTitle?: 'CREATE' | 'UPDATE' | 'VIEW' | string;
  backHref?: string;
  onCancel?: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onSaveDraft?: () => void;
  isSubmitting?: boolean;
  submitLabel?: string;
  errorSummary?: string;
  successMessage?: string;
  children: React.ReactNode;
}

export function ERPFormLayout({
  breadcrumbs,
  actionTitle = 'CREATE',
  backHref,
  onCancel,
  onSubmit,
  onSaveDraft,
  isSubmitting = false,
  submitLabel = 'Submit & Save',
  errorSummary,
  successMessage,
  children,
}: ERPFormLayoutProps) {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const pageName = breadcrumbs.length > 1 ? breadcrumbs[breadcrumbs.length - 2] : breadcrumbs[0] || '';
  const titleCase = (t: string) => t.toLowerCase().replace(/(^|\s)(\S)/g, (_m, sp, c) => sp + c.toUpperCase());

  return (
    <form onSubmit={onSubmit} className="flex flex-col text-slate-700 space-y-4 relative max-w-6xl mx-auto pb-4">
      {/* Page title row */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight truncate">
            {titleCase(String(actionTitle))} {titleCase(pageName)}
          </h1>
        </div>
        {backHref && (
          <Link
            href={backHref}
            className="flex items-center gap-1.5 text-[13px] font-medium text-slate-500 hover:text-crm-brand-700 transition flex-shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to list</span>
          </Link>
        )}
      </div>

      {/* Notifications */}
      {successMessage && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorSummary && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
          <span>{errorSummary}</span>
        </div>
      )}

      {/* Form Content Sections */}
      <div className="space-y-5">{children}</div>

      {/* Sticky action bar (sticks to the bottom of the page area, never under the sidebar) */}
      <div className="sticky bottom-0 z-30 bg-white/95 backdrop-blur border border-[color:var(--crm-border-default)] rounded-xl py-2.5 px-4 shadow-[0_-4px_16px_-8px_rgba(15,23,42,0.15)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {backHref ? (
            <Link href={backHref} className="h-9 px-3.5 inline-flex items-center text-[13px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition">
              Cancel
            </Link>
          ) : onCancel ? (
            <button type="button" onClick={onCancel} className="h-9 px-3.5 text-[13px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition cursor-pointer">
              Cancel
            </button>
          ) : null}

          {onSaveDraft && (
            <button
              type="button"
              onClick={onSaveDraft}
              disabled={isSubmitting}
              className="h-9 px-3.5 text-[13px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition cursor-pointer"
            >
              Save as draft
            </button>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="h-9 flex items-center gap-2 px-5 bg-crm-brand-700 hover:bg-crm-brand-800 text-white text-[13px] font-semibold rounded-lg transition disabled:opacity-50 cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Saving…</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>{submitLabel}</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
