import { forwardRef, useId, type SelectHTMLAttributes } from 'react';
import { ChevronDown } from '@/components/shared/glyphs';
import styles from './FormField.module.css';

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  /** The first, empty choice shown until one is picked. */
  placeholder?: string;
  error?: string;
}

/**
 * Labeled dropdown, styled like FormField. Forwards its ref so
 * `register()` from react-hook-form can be spread onto it (see FormField).
 * Nothing picked reads as `undefined`, so a required enum shows its own
 * message: pass `register(name, { setValueAs: (v) => v || undefined })`.
 */
const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(function SelectField(
  { label, options, placeholder = 'Choose one', error, id, ...selectProps },
  ref
) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const errorId = `${selectId}-error`;

  return (
    <label className={styles.field} htmlFor={selectId}>
      <span className={styles.label}>{label}</span>
      <div className={styles.inputWrap}>
        <select
          id={selectId}
          ref={ref}
          className={`${styles.input} ${styles.select}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          {...(selectProps.value === undefined && selectProps.defaultValue === undefined ? { defaultValue: '' } : {})}
          {...selectProps}
        >
          <option value="" disabled>
            {placeholder}
          </option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown size={17} className={styles.selectIcon} aria-hidden="true" />
      </div>
      {error && (
        <span id={errorId} className={styles.error}>
          {error}
        </span>
      )}
    </label>
  );
});

export default SelectField;
