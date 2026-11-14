'use client';

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import type { Option } from './OptionTile';
import { cx } from '@/lib/utils';
import styles from './MultiSelect.module.css';

/** Lists longer than this get a search box. */
const SEARCH_FROM = 8;

/**
 * Pick one or more from a list, as a dropdown instead of a wall of tiles:
 * categories, styles, languages, formats, platforms. What is chosen shows
 * as removable tags under the control. Long lists get a search box, `max`
 * caps how many can be picked, and `allowOther` lets someone type a value
 * that isn't listed (kept as typed).
 *
 * Keyboard: Enter, Space or Down opens it; arrows move; Enter or Space
 * picks; Escape closes; typing goes to the search box.
 */
export default function MultiSelect({
  label,
  options,
  value,
  onChange,
  placeholder = 'Choose',
  max,
  error,
  hint,
  allowOther,
  disabled,
  id,
}: {
  label: string;
  options: Option[];
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  max?: number;
  error?: string;
  hint?: string;
  /** Label for typing in a value that isn't listed, e.g. "Another language". */
  allowOther?: string;
  disabled?: boolean;
  id?: string;
}) {
  const generatedId = useId();
  const baseId = id ?? generatedId;
  const listId = `${baseId}-list`;
  const errorId = `${baseId}-error`;
  const hintId = `${baseId}-hint`;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const searchable = options.length >= SEARCH_FROM || Boolean(allowOther);
  const full = max !== undefined && value.length >= max;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);

  const typedOther = allowOther ? query.trim() : '';
  const canAddOther =
    Boolean(typedOther) &&
    !options.some((o) => o.label.toLowerCase() === typedOther.toLowerCase()) &&
    !value.some((v) => v.toLowerCase() === typedOther.toLowerCase());

  const labelFor = (v: string) => options.find((o) => o.value === v);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [open]);

  useEffect(() => {
    if (open) {
      setActive(0);
      (searchable ? searchRef.current : listRef.current)?.focus();
    } else {
      setQuery('');
    }
  }, [open, searchable]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const toggle = (v: string) => {
    if (value.includes(v)) onChange(value.filter((x) => x !== v));
    else if (!full) onChange([...value, v]);
  };

  const addOther = () => {
    if (!canAddOther || full) return;
    onChange([...value, typedOther]);
    setQuery('');
  };

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  const onListKey = (e: KeyboardEvent) => {
    const count = filtered.length + (canAddOther ? 1 : 0);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, Math.max(count - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActive(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActive(Math.max(count - 1, 0));
    } else if (e.key === 'Enter' || (e.key === ' ' && e.target === listRef.current)) {
      e.preventDefault();
      if (active < filtered.length) toggle(filtered[active].value);
      else addOther();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  const summary =
    value.length === 0 ? placeholder : value.length === 1 ? (labelFor(value[0])?.label ?? value[0]) : `${value.length} chosen`;

  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className={styles.field} ref={rootRef}>
      <span className={styles.label} id={`${baseId}-label`}>
        {label}
        {max !== undefined && <span className={styles.count}>{`${value.length} of ${max}`}</span>}
      </span>

      <div className={styles.control}>
        <button
          ref={triggerRef}
          type="button"
          id={baseId}
          className={cx(styles.trigger, open && styles.triggerOpen, value.length === 0 && styles.placeholder)}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          aria-labelledby={`${baseId}-label ${baseId}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          disabled={disabled}
          onClick={() => setOpen((o) => !o)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && !open) {
              e.preventDefault();
              setOpen(true);
            }
          }}
        >
          <span className={styles.summary}>{summary}</span>
          <ChevronDown size={17} className={cx(styles.chevron, open && styles.chevronOpen)} aria-hidden="true" />
        </button>

        {open && (
          <div className={styles.popover}>
            {searchable && (
              <div className={styles.searchRow}>
                <Search size={15} aria-hidden="true" className={styles.searchIcon} />
                <input
                  ref={searchRef}
                  className={styles.search}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                  }}
                  onKeyDown={onListKey}
                  placeholder={allowOther ? 'Search, or type to add' : 'Search'}
                  aria-label={`Search ${label.toLowerCase()}`}
                  aria-controls={listId}
                  aria-activedescendant={`${baseId}-opt-${active}`}
                />
              </div>
            )}
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              aria-multiselectable="true"
              aria-labelledby={`${baseId}-label`}
              tabIndex={searchable ? -1 : 0}
              aria-activedescendant={searchable ? undefined : `${baseId}-opt-${active}`}
              className={styles.list}
              onKeyDown={searchable ? undefined : onListKey}
            >
              {filtered.map((option, index) => {
                const selected = value.includes(option.value);
                const blocked = !selected && full;
                return (
                  <li
                    key={option.value}
                    id={`${baseId}-opt-${index}`}
                    data-index={index}
                    role="option"
                    aria-selected={selected}
                    aria-disabled={blocked || undefined}
                    className={cx(styles.option, index === active && styles.optionActive, blocked && styles.optionBlocked)}
                    onPointerMove={() => setActive(index)}
                    onClick={() => toggle(option.value)}
                  >
                    <span className={cx(styles.box, selected && styles.boxOn)} aria-hidden="true">
                      {selected && <Check size={13} strokeWidth={2.5} />}
                    </span>
                    <span className={cx(option.script && styles.script)} dir={option.rtl ? 'rtl' : undefined}>
                      {option.label}
                    </span>
                  </li>
                );
              })}
              {canAddOther && (
                <li
                  id={`${baseId}-opt-${filtered.length}`}
                  data-index={filtered.length}
                  role="option"
                  aria-selected={false}
                  className={cx(styles.option, active === filtered.length && styles.optionActive)}
                  onPointerMove={() => setActive(filtered.length)}
                  onClick={addOther}
                >
                  <span className={styles.box} aria-hidden="true" />
                  <span>
                    {allowOther}: <strong>{typedOther}</strong>
                  </span>
                </li>
              )}
              {filtered.length === 0 && !canAddOther && <li className={styles.empty}>Nothing matches “{query}”.</li>}
            </ul>
            {full && <p className={styles.maxNote}>That’s the most you can choose. Remove one to pick another.</p>}
          </div>
        )}
      </div>

      {value.length > 0 && (
        <ul className={styles.tags} aria-label={`${label}: chosen`}>
          {value.map((v) => {
            const option = labelFor(v);
            return (
              <li key={v} className={styles.tag}>
                <span className={cx(option?.script && styles.script)} dir={option?.rtl ? 'rtl' : undefined}>
                  {option?.label ?? v}
                </span>
                <button
                  type="button"
                  className={styles.remove}
                  onClick={() => onChange(value.filter((x) => x !== v))}
                  aria-label={`Remove ${option?.label ?? v}`}
                  disabled={disabled}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {hint && !error && (
        <p className={styles.hint} id={hintId}>
          {hint}
        </p>
      )}
      {error && (
        <p className={styles.error} id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** One choice from a list, same look. For short lists a SelectField is
 *  simpler; this is for long or searchable ones. */
export function SingleSelect({
  value,
  onChange,
  ...props
}: Omit<Parameters<typeof MultiSelect>[0], 'value' | 'onChange' | 'max'> & {
  value: string | null | undefined;
  onChange: (next: string) => void;
}) {
  return (
    <MultiSelect
      {...props}
      value={value ? [value] : []}
      onChange={(next) => onChange(next.filter((v) => v !== value)[0] ?? '')}
    />
  );
}
