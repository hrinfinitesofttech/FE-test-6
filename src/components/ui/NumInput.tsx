'use client';

import React, { forwardRef, useState } from 'react';
import { DateInput } from './DateInput';

const isZero = (v: unknown) => v !== '' && v !== null && v !== undefined && Number(v) === 0;

/**
 * <input> where a number field never has a real "0" sitting in it: zero is only a grey placeholder,
 * so the first key typed is the first digit of the price. Other input types are passed through.
 */
export const NumInput = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function NumInput({ type = 'number', value, defaultValue, placeholder, required, onChange, onFocus, onBlur, ...rest }, ref) {
    const [typed, setTyped] = useState<string | null>(null); // what is being typed while focused

    if (type === 'date') {
      // every date in the ERP opens the same ERP calendar
      return <DateInput ref={ref} {...{ value: value as string, defaultValue: defaultValue as string, placeholder, required, onChange, onBlur }} {...rest} />;
    }

    if (type !== 'number') {
      return <input ref={ref} type={type} {...{ value, defaultValue, placeholder, required, onChange, onFocus, onBlur }} {...rest} />;
    }

    const controlled = value !== undefined;
    const resting = isZero(value) ? '' : (value ?? '');
    // Keep the typed text ("0", "0.", "") as long as it means the same number as the form's value
    const shown = typed !== null && Number(typed || 0) === Number(value || 0) ? typed : resting;

    return (
      <input
        ref={ref}
        type="number"
        {...rest}
        {...(controlled ? { value: shown } : { defaultValue: isZero(defaultValue) ? '' : defaultValue })}
        placeholder={placeholder ?? '0'}
        required={required && !isZero(value) && !isZero(defaultValue)}
        onFocus={(e) => {
          if (controlled) setTyped(String(resting));
          onFocus?.(e);
        }}
        onChange={(e) => {
          setTyped(e.target.value);
          onChange?.(e);
        }}
        onBlur={(e) => {
          setTyped(null);
          onBlur?.(e);
        }}
      />
    );
  }
);
