'use client';

import { useCallback, useEffect, useRef } from 'react';

/**
 * Keeps a long form's work on this device, so a reload, a dropped
 * connection or a closed tab doesn't lose it. `key` names the form (and
 * the record, for edits); `value` is saved a moment after it changes;
 * `restore` gets the saved copy once on mount, if there is one. Call
 * `clear` once the form is sent.
 *
 * Only for what the person typed: never passwords or bank details.
 */
export function useDraft<T>(key: string, value: T, restore: (saved: T) => void, enabled = true) {
  const storageKey = `bcn-draft:${key}`;
  const restored = useRef(false);
  // What the form started with: nothing is saved until it differs.
  const initial = useRef<string | null>(null);

  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) restore(JSON.parse(raw) as T);
    } catch {
      // Storage blocked or the saved copy is unreadable: start fresh.
    }
    // Runs once on mount by design.
  }, []);

  useEffect(() => {
    if (!enabled || !restored.current) return;
    const json = JSON.stringify(value);
    if (initial.current === null) {
      initial.current = json;
      return;
    }
    if (json === initial.current) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(storageKey, json);
      } catch {
        // Storage full or blocked: the form still works, just without a draft.
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [storageKey, value, enabled]);

  return useCallback(() => {
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // Nothing to clear.
    }
  }, [storageKey]);
}
