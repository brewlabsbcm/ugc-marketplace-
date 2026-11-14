'use client';

import { useCallback, useMemo, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

/**
 * Filters, tabs and search kept in the address bar instead of component
 * state, so Back, refresh and a shared link all come back to the same
 * view. A value equal to its default is left out of the address.
 *
 * Changes replace the current history entry (a filter isn't a page), so
 * Back from a creator's page returns to the list exactly as it was. They go
 * through the browser's history API, which Next keeps in step with
 * useSearchParams, so filtering a list already on the page costs no
 * server request.
 *
 *   const [filters, setFilters] = useUrlState({ status: 'approved', q: '' });
 *   setFilters({ status: 'all' });
 */
export function useUrlState<T extends Record<string, string>>(defaults: T): [T, (patch: Partial<T>) => void] {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // A literal at each call site: keep the first one so it's stable.
  const defaultsRef = useRef(defaults);

  const values = useMemo(() => {
    const out = { ...defaultsRef.current };
    for (const key of Object.keys(out) as (keyof T)[]) {
      const value = searchParams.get(key as string);
      if (value !== null) out[key] = value as T[keyof T];
    }
    return out;
  }, [searchParams]);

  const set = useCallback(
    (patch: Partial<T>) => {
      const params = new URLSearchParams(window.location.search);
      for (const [key, value] of Object.entries(patch)) {
        if (value === undefined || value === defaultsRef.current[key]) params.delete(key);
        else params.set(key, value as string);
      }
      const query = params.toString();
      window.history.replaceState(null, '', query ? `${pathname}?${query}` : pathname);
    },
    [pathname]
  );

  return [values, set];
}
