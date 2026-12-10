import { forwardRef, useId, useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from '@/components/shared/glyphs';
import { cx } from '@/lib/utils';
import styles from './FormField.module.css';

interface FormFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

/**
 * Labeled text input with inline error text. Every `type="password"` field
 * in the app goes through this one component, so the show/hide toggle
 * below is added here once rather than at each of the ~9 call sites
 * (creator/admin/brand login, Settings, admin's BrandForm, etc.), see the
 * 2026-09-21 entry in DECISIONS.md.
 *
 * **Must forward its ref.** Callers spread `register()` onto this component,
 * and React strips `ref` out of the props of a plain function component, so
 * without `forwardRef` react-hook-form never sees the DOM node: the field
 * reads back as `undefined` and every value a person types is discarded at
 * validation time.
 */
const FormField = forwardRef<HTMLInputElement, FormFieldProps>(function FormField(
  { label, error, id, type, ...inputProps },
  ref
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const isPassword = type === 'password';
  const [revealed, setRevealed] = useState(false);

  return (
    <label className={styles.field} htmlFor={inputId}>
      <span className={styles.label}>{label}</span>
      <div className={styles.inputWrap}>
        <input
          id={inputId}
          ref={ref}
          type={isPassword && revealed ? 'text' : type}
          className={cx(styles.input, isPassword && styles.inputPassword)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          {...inputProps}
        />
        {isPassword && (
          <button
            type="button"
            className={styles.toggle}
            onClick={() => setRevealed((r) => !r)}
            // Keeps focus on the input through the click (rather than
            // moving it to the button first) without removing the button
            // from tab order, a screen reader / keyboard user can still
            // reach and activate it normally.
            onMouseDown={(e) => e.preventDefault()}
            aria-label={revealed ? 'Hide password' : 'Show password'}
            aria-pressed={revealed}
          >
            {revealed ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
          </button>
        )}
      </div>
      {error && (
        <span id={errorId} className={styles.error}>
          {error}
        </span>
      )}
    </label>
  );
});

export default FormField;
