'use client';

import { forwardRef, useId } from 'react';
import { ChevronDown } from '@/components/shared/glyphs';
import { DIAL_CODES, joinPhone, splitPhone } from '@/lib/phone';
import styles from './PhoneField.module.css';

/**
 * A phone number with its country code: a code picker (India by default)
 * and the number. The value is one string, "+91 9876543210".
 */
const PhoneField = forwardRef<
  HTMLInputElement,
  {
    label: string;
    value: string;
    onChange: (value: string) => void;
    onBlur?: () => void;
    error?: string;
    hint?: string;
    name?: string;
  }
>(function PhoneField({ label, value, onChange, onBlur, error, hint, name }, ref) {
  const id = useId();
  const { code, number } = splitPhone(value);
  const describedBy = [hint && !error ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={`${id}-number`}>
        {label}
      </label>
      <div className={styles.row} data-invalid={error ? 'true' : undefined}>
        <div className={styles.codeWrap}>
          <select className={styles.code} value={code} onChange={(e) => onChange(joinPhone(e.target.value, number))} aria-label="Country code">
            {DIAL_CODES.map((d) => (
              <option key={`${d.code}-${d.country}`} value={d.code}>
                {d.code} {d.country}
              </option>
            ))}
          </select>
          <span className={styles.codeShown} aria-hidden="true">
            {code}
          </span>
          <ChevronDown size={15} className={styles.chevron} aria-hidden="true" />
        </div>
        <input
          ref={ref}
          id={`${id}-number`}
          name={name}
          className={styles.number}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          value={number}
          onChange={(e) => onChange(joinPhone(code, e.target.value))}
          onBlur={onBlur}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
        />
      </div>
      {hint && !error && (
        <span id={`${id}-hint`} className={styles.hint}>
          {hint}
        </span>
      )}
      {error && (
        <span id={`${id}-error`} className={styles.error} role="alert">
          {error}
        </span>
      )}
    </div>
  );
});

export default PhoneField;
