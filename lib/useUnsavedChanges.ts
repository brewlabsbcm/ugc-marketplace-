'use client';

import { useEffect } from 'react';

/**
 * Warns before the tab is closed or reloaded while a form has unsaved
 * changes. (Links inside the app are left alone: a confirm on every
 * navigation gets in the way more than it helps, and the form's own
 * draft, where there is one, keeps the work.)
 */
export function useUnsavedChanges(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);
}
