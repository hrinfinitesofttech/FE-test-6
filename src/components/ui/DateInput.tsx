'use client';

import React, { forwardRef, useState } from 'react';
import { ERPDatePicker } from './ERPDatePicker';
import { cn } from '../../lib/utils';

type DateInputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'defaultValue' | 'onChange' | 'type'> & {
  type?: string;
  value?: string | number | readonly string[] | null;
  defaultValue?: string | number | readonly string[] | null;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
};

// Classes that place or size the field go on its outer box; the rest style the box you click.
const OUTER = /^!?(?:[a-z0-9]+:)*(?:w-|min-w-|max-w-|flex-|basis-|grow|shrink|col-|row-|absolute$|relative$|fixed$|sticky$|inset-|top-|left-|right-|bottom-|z-|order-|self-|justify-self-|m[trblxy]?-|-m[trblxy]?-|hidden$|block$|inline)/;
const BOTH = /^!?(?:[a-z0-9]+:)*h-/;

/**
 * The ERP date field. Used like <input type="date"> (value 'YYYY-MM-DD', onChange gets e.target.value),
 * but every date in the ERP opens the same ERP calendar instead of the browser's own one.
 */
export const DateInput = forwardRef<HTMLInputElement, DateInputProps>(function DateInput(
  {
    value,
    defaultValue,
    onChange,
    onBlur,
    className,
    min,
    max,
    required,
    disabled,
    readOnly,
    name,
    id,
    placeholder,
    title,
    'aria-label': ariaLabel,
  },
  ref
) {
  const controlled = value !== undefined;
  const [own, setOwn] = useState(String(defaultValue ?? ''));
  const current = controlled ? String(value ?? '').slice(0, 10) : own;

  const classes = String(className || '').split(/\s+/).filter(Boolean);
  const outer = classes.filter((c) => OUTER.test(c) || BOTH.test(c));
  const inner = classes.filter((c) => !OUTER.test(c));
  const hasWidth = outer.some((c) => /(?:^|:)!?(?:w-|flex-1|flex-auto|grow|basis-)/.test(c));

  const change = (v: string) => {
    if (!controlled) setOwn(v);
    if (!onChange) return;
    const target = { value: v, name: name || '', id: id || '', type: 'date' } as unknown as EventTarget & HTMLInputElement;
    onChange({
      target,
      currentTarget: target,
      type: 'change',
      preventDefault() {},
      stopPropagation() {},
      persist() {},
      isDefaultPrevented: () => false,
      isPropagationStopped: () => false,
    } as unknown as React.ChangeEvent<HTMLInputElement>);
  };

  return (
    <div data-date-input="" className={cn('relative', hasWidth ? '' : 'inline-block min-w-[9.5rem] align-middle', outer)}>
      <ERPDatePicker
        value={current}
        onChange={change}
        onClose={onBlur ? () => onBlur({ target: { value: current, name: name || '' } } as unknown as React.FocusEvent<HTMLInputElement>) : undefined}
        minDate={min !== undefined && min !== '' ? String(min).slice(0, 10) : undefined}
        maxDate={max !== undefined && max !== '' ? String(max).slice(0, 10) : undefined}
        disabled={disabled || readOnly}
        clearable={!required}
        placeholder={placeholder || 'Select date...'}
        name={name}
        id={id}
        ariaLabel={ariaLabel}
        title={title}
        className="h-full"
        buttonClassName={cn(inner, 'w-full')}
        triggerRef={(el) => {
          const box = el as unknown as HTMLInputElement | null;
          if (typeof ref === 'function') ref(box);
          else if (ref) (ref as React.MutableRefObject<HTMLInputElement | null>).current = box;
        }}
      />
      {/* lets the browser stop a form that is sent without a required date */}
      {required && !disabled && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          required
          value={current}
          onChange={() => {}}
          className="absolute bottom-0 left-4 h-px w-px opacity-0 pointer-events-none"
        />
      )}
    </div>
  );
});

export default DateInput;
