'use client';

import React, { useEffect, useState } from 'react';
import { NumInput } from '@/components/ui/NumInput';

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  value: number | string;
  onValue: (value: string) => void;
  /** the value an empty box stands for; it is shown as grey placeholder text instead of being typed in */
  empty?: number;
};

/** A number box that never leaves a "0" (or the default quantity) in front of what is being typed. */
export default function NumberInput({ value, onValue, empty = 0, onFocus, ...rest }: Props) {
  const shown = (v: number | string) => (v === '' || Number(v) === empty ? '' : String(v));
  const [text, setText] = useState(() => shown(value));

  // follow changes made elsewhere (e.g. the unit rate worked out from a typed total)
  useEffect(() => {
    setText((current) => ((current === '' ? empty : Number(current)) === (value === '' ? empty : Number(value)) ? current : shown(value)));
  }, [value, empty]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <NumInput
      {...rest}
      type="number"
      inputMode="decimal"
      placeholder={String(empty)}
      value={text}
      onFocus={(e) => { e.target.select(); onFocus?.(e); }}
      onChange={(e) => {
        const next = e.target.value.replace(/^0+(?=\d)/, '');
        setText(next);
        onValue(next === '' ? String(empty) : next);
      }}
    />
  );
}
