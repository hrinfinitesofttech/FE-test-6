'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';

export type ERPModalSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | 'full';

export interface ERPModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  icon?: React.ReactNode;
  size?: ERPModalSize;
  children: React.ReactNode;
  footer?: React.ReactNode;
  backdropDismiss?: boolean;
  showCloseButton?: boolean;
  className?: string;
  bodyClassName?: string;
  headerClassName?: string;
  id?: string;
}

const SIZE_CLASSES: Record<ERPModalSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-3xl',
  '2xl': 'max-w-4xl',
  '3xl': 'max-w-5xl',
  '4xl': 'max-w-6xl',
  '5xl': 'max-w-7xl',
  full: 'max-w-[96vw]',
};

/** The dialogs open now, the last one on top. */
const openStack: object[] = [];
let pageOverflow = '';

export function ERPModal({
  isOpen,
  onClose,
  title,
  subtitle,
  badge,
  icon,
  size = 'xl',
  children,
  footer,
  backdropDismiss = true,
  showCloseButton = true,
  className,
  bodyClassName,
  headerClassName,
  id,
}: ERPModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // Lock body scroll and handle Escape key: only the dialog on top closes (one opened over another stays below)
  useEffect(() => {
    if (!isOpen) return;

    if (!openStack.length) pageOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.body.classList.add('erp-modal-open');

    const token = {};
    openStack.push(token);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openStack[openStack.length - 1] === token) {
        closeRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      const at = openStack.indexOf(token);
      if (at >= 0) openStack.splice(at, 1);
      if (!openStack.length) {
        document.body.style.overflow = pageOverflow;
        document.body.classList.remove('erp-modal-open');
      }
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (!isOpen || !mounted) return null;

  // Inside <main> the dialog opens as a full page (see PAGE MODE in globals.css).
  const host = document.querySelector('main');

  const modalMarkup = (
    <div
      id={id ? `${id}-backdrop` : undefined}
      data-erp-modal="true"
      className="erp-modal-backdrop fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 md:p-6 animate-in fade-in duration-150 overflow-y-auto"
      onClick={(e) => {
        // a full page must not close (and lose the typed data) on a click beside the card
        if (!host && backdropDismiss && e.target === e.currentTarget) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        id={id}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'erp-modal-dialog relative w-full bg-white border border-[color:var(--crm-border-default)] rounded-2xl md:rounded-3xl shadow-2xl flex flex-col my-auto max-h-[92dvh] overflow-hidden animate-in zoom-in-95 duration-150',
          SIZE_CLASSES[size] || 'max-w-3xl',
          className
        )}
      >
        {/* Header (if title or close button provided) */}
        {(title || showCloseButton) && (
          <div
            className={cn(
              'px-5 sm:px-6 py-4 border-b border-[color:var(--crm-border-default)] bg-gradient-to-r from-[color:var(--crm-bg-app)] via-[color:var(--crm-brand-50)] to-[#EDF1FA] flex items-center justify-between gap-4 flex-shrink-0',
              headerClassName
            )}
          >
            <div className="flex items-center gap-3 min-w-0">
              {icon && (
                <div className="w-10 h-10 rounded-xl bg-white border border-[#D0D6E5] text-crm-brand-700 flex items-center justify-center shadow-xs flex-shrink-0">
                  {icon}
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  {typeof title === 'string' ? (
                    <h3 className="text-base font-extrabold text-[color:var(--crm-text-primary)] tracking-tight truncate">
                      {title}
                    </h3>
                  ) : (
                    title
                  )}
                  {badge}
                </div>
                {subtitle && (
                  <p className="text-xs text-[color:var(--crm-text-secondary)] mt-0.5 truncate">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            {showCloseButton && (
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 sm:p-2 rounded-xl text-[color:var(--crm-text-secondary)] hover:text-[color:var(--crm-text-primary)] hover:bg-white border border-transparent hover:border-[color:var(--crm-border-default)] transition cursor-pointer flex-shrink-0"
                title="Close modal (Esc)"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        )}

        {/* Scrollable Body */}
        <div
          className={cn(
            'flex-1 overflow-y-auto p-5 sm:p-6 text-xs text-[color:var(--crm-text-primary)] scrollbar-thin',
            bodyClassName
          )}
        >
          {children}
        </div>

        {/* Optional Sticky Footer */}
        {footer && (
          <div className="px-5 sm:px-6 py-3.5 bg-[color:var(--crm-bg-app)] border-t border-[color:var(--crm-border-default)] flex items-center justify-end gap-3 flex-shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalMarkup, host || document.body)
    : null;
}

export default ERPModal;
