'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check, Search, X } from 'lucide-react';
import { useAnchoredPanel } from './useAnchoredPanel';
import { cn } from '../../lib/utils';
import { OptionText } from './optionText';

export interface SelectOption {
  value: string | number;
  label: string;
  icon?: React.ReactNode;
  description?: string;
  disabled?: boolean;
}

export interface CustomSelectProps {
  value?: string | number;
  onChange?: (value: any, event?: any) => void;
  options?: SelectOption[];
  children?: React.ReactNode;
  placeholder?: string;
  label?: string;
  required?: boolean;
  error?: string;
  prefix?: React.ReactNode;
  className?: string;
  buttonClassName?: string;
  menuClassName?: string;
  disabled?: boolean;
  searchable?: boolean;
  clearable?: boolean;
  name?: string;
  id?: string;
  align?: 'left' | 'right';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
}

export function CustomSelect({
  value,
  onChange,
  options: propOptions,
  children,
  placeholder = 'Select...',
  label,
  required = false,
  error,
  prefix,
  className,
  buttonClassName,
  menuClassName,
  disabled = false,
  searchable = false,
  clearable = false,
  name,
  id,
  align = 'left',
  size = 'md',
  fullWidth = true,
}: CustomSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuStyle = useAnchoredPanel(isOpen, triggerRef, { minWidth: 260, maxHeight: 340, align });
  const searchInputRef = useRef<HTMLInputElement>(null);


  // Extract options from props or children (<option> tags)
  const options: SelectOption[] = useMemo(() => {
    if (propOptions && propOptions.length > 0) {
      return propOptions.filter(Boolean);
    }

    const getTextContent = (node: any): string => {
      if (node === null || node === undefined) return '';
      if (typeof node === 'string' || typeof node === 'number') return String(node);
      if (Array.isArray(node)) return node.map(getTextContent).join('');
      if (React.isValidElement(node) && (node.props as any)?.children) {
        return getTextContent((node.props as any).children);
      }
      return '';
    };

    const extracted: SelectOption[] = [];
    React.Children.forEach(children, (child) => {
      if (React.isValidElement(child) && child.type === 'option') {
        const props = (child as React.ReactElement<{ value?: any; children?: any; disabled?: boolean }>).props;
        const val = props.value !== undefined ? props.value : props.children;
        const lbl = props.children ? getTextContent(props.children) : String(val);
        extracted.push({
          value: val,
          label: lbl,
          disabled: props.disabled,
        });
      }
    });
    return extracted.filter(Boolean);
  }, [propOptions, children]);

  // Find currently selected option
  const selectedOption = useMemo(() => {
    return options.find((opt) => opt && String(opt.value ?? '') === String(value ?? ''));
  }, [options, value]);

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node) &&
        !menuRef.current?.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setSearchQuery('');
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Close on Escape
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && isOpen) {
        setIsOpen(false);
        setSearchQuery('');
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Auto-focus search input on open
  useEffect(() => {
    if (isOpen && menuStyle && (searchable || options.length > 0) && searchInputRef.current) {
      setTimeout(() => {
        searchInputRef.current?.focus({ preventScroll: true });
      }, 50);
    }
  }, [isOpen, !!menuStyle, searchable, options.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSelect = (option: SelectOption) => {
    if (disabled || option.disabled) return;
    if (onChange) {
      // Create synthetic event for compatibility with forms expecting e.target.value
      const fakeEvent = {
        target: { value: option.value, name: name || id || '' },
        currentTarget: { value: option.value, name: name || id || '' },
        value: option.value,
      };

      try {
        onChange(option.value, fakeEvent);
      } catch {
        onChange(fakeEvent as any);
      }
    }
    setIsOpen(false);
    setSearchQuery('');
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled) return;
    if (onChange) {
      const fakeEvent = {
        target: { value: '', name: name || id || '' },
        currentTarget: { value: '', name: name || id || '' },
        value: '',
      };
      onChange('', fakeEvent);
    }
  };

  const filteredOptions = useMemo(() => {
    if (!searchQuery.trim()) return options;
    const q = searchQuery.toLowerCase();
    return options.filter((opt) => {
      if (!opt) return false;
      const labelMatch = String(opt.label || '').toLowerCase().includes(q);
      const descMatch = opt.description ? String(opt.description).toLowerCase().includes(q) : false;
      return labelMatch || descMatch;
    });
  }, [options, searchQuery]);

  // Size styling classes
  const sizeClasses = {
    sm: 'py-1 px-2.5 text-xs rounded-lg',
    md: 'py-2 px-3 text-xs rounded-lg',
    lg: 'py-2.5 px-3.5 text-sm rounded-xl',
  };

  return (
    <div
      data-custom-select
      ref={containerRef}
      className={cn(
        'relative text-left',
        isOpen ? 'z-50' : 'z-auto',
        fullWidth ? 'w-full' : 'inline-block',
        className
      )}
    >
      {/* Label */}
      {label && (
        <label
          htmlFor={id}
          className="text-[11.5px] font-semibold text-[#475569] flex items-center gap-0.5 mb-1"
        >
          <span>{label}</span>
          {required && <span className="text-rose-500 font-bold ml-0.5">*</span>}
        </label>
      )}

      {/* Trigger Button */}
      <button
        ref={triggerRef}
        id={id}
        name={name}
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className={cn(
          'w-full flex items-center justify-between gap-2 border transition-all duration-150 select-none cursor-pointer shadow-2xs group',
          sizeClasses[size],
          'bg-white border-[#CBD5E1] text-[#1E293B]',
          'hover:bg-[#F4F6FA]/60 hover:border-[#94A3B8]',
          'focus:outline-none focus:ring-2 focus:ring-crm-brand-700/20 focus:border-crm-brand-700',
          disabled && 'opacity-60 cursor-not-allowed bg-[#F8FAFC] border-[#E2E8F0] text-[#94A3B8]',
          isOpen && 'ring-2 ring-crm-brand-700/20 border-crm-brand-700 bg-white',
          error && 'border-rose-400 focus:border-rose-500 focus:ring-rose-200',
          buttonClassName
        )}
      >
        <span className="flex items-center gap-2 truncate min-w-0">
          {prefix && <span className="shrink-0 text-[#64748B]">{prefix}</span>}
          {selectedOption?.icon && <span className="shrink-0">{selectedOption.icon}</span>}
          <span className={cn('truncate font-medium', !selectedOption && 'text-[#94A3B8]')}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>

        <div className="flex items-center gap-1 shrink-0 ml-1">
          {clearable && selectedOption && !disabled && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              title="Clear selection"
              className="p-0.5 text-[#94A3B8] hover:text-[#475569] rounded transition cursor-pointer"
            >
              <X className="w-3 h-3" />
            </span>
          )}
          <ChevronDown
            className={cn(
              'w-3.5 h-3.5 text-[#94A3B8] transition-transform duration-200 shrink-0',
              isOpen && 'rotate-180 text-crm-brand-700'
            )}
          />
        </div>
      </button>

      {/* Hidden input for native form serialization */}
      <input type="hidden" name={name} id={id ? `${id}-hidden` : undefined} value={value ?? ''} />

      {/* Floating Menu Popover */}
      {isOpen && menuStyle && createPortal(
        <div
          ref={menuRef}
          style={menuStyle}
          // a click in the list must not reach a clickable row or card around the field
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          className={cn('erp-dd text-left animate-in fade-in zoom-in-95 duration-150', menuClassName)}
        >
          {(searchable || options.length > 0) && (
            <div className="erp-dd-head">
              <label className="erp-dd-search">
                <Search className="w-3.5 h-3.5 shrink-0" />
                <input ref={searchInputRef} type="text" placeholder="Search options..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
              </label>
            </div>
          )}

          <div role="listbox" className="erp-dd-list min-h-0 flex-1 scrollbar-thin">
            {filteredOptions.length === 0 ? (
              <div className="erp-dd-empty">No matching options found</div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = String(opt.value) === String(value);
                return (
                  <button key={String(opt.value)} type="button" role="option" aria-selected={isSelected} disabled={opt.disabled} onClick={() => handleSelect(opt)} className="erp-dd-item">
                    {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                    <OptionText label={String(opt.label)} description={opt.description} />
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />}
                  </button>
                );
              })
            )}
          </div>
        </div>,
        document.body
      )}

      {/* Error message */}
      {error && <span className="text-[10.5px] text-rose-500 font-medium mt-1 block">{error}</span>}
    </div>
  );
}

// Export aliases
export const ERPDropdown = CustomSelect;
export default CustomSelect;
