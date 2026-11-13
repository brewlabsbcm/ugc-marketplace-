'use client';

import { createContext, useContext, type MouseEvent, type ReactNode } from 'react';
import { ROUTES } from '@/lib/routes';

/**
 * The landing page is two views behind the header's tabs: Creator (the
 * default) and Brand. The hero is shared; everything below it belongs to
 * one view or the other. Each has its own address: `/` for creators and
 * `/brands` for brands (app/brands/page.tsx), so a brand link can be
 * shared. Old `/?view=brand` and `/for-brands` links still open Brands.
 */
export type LandingView = 'creator' | 'brand';

/** Section ids that live in the Brand view. A hash for one of these on
 *  arrival (old /for-brands links land on #contact) opens that view. */
export const BRAND_SECTIONS = ['brands', 'services', 'process', 'contact'];

export function viewHref(view: LandingView, anchor?: string) {
  return `${view === 'brand' ? ROUTES.brands : ROUTES.home}${anchor ? `#${anchor}` : ''}`;
}

type Ctx = {
  view: LandingView;
  /** Switch view (if needed) and scroll: to `anchor`, or to the top. */
  show: (view: LandingView, anchor?: string) => void;
};

const LandingViewContext = createContext<Ctx>({ view: 'creator', show: () => {} });

export const LandingViewProvider = LandingViewContext.Provider;

export function useLandingView() {
  return useContext(LandingViewContext);
}

/**
 * A link that opens a view, optionally at a section. Its href is the real
 * URL, so opening it in a new tab works. On a plain click it stops the
 * event before Lenis (listening on window) can try to scroll to a section
 * that is not rendered yet.
 */
export function ViewLink({
  view,
  anchor,
  className,
  children,
  ...rest
}: {
  view: LandingView;
  anchor?: string;
  className?: string;
  children: ReactNode;
  'aria-current'?: 'location' | undefined;
}) {
  const { show } = useLandingView();
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    show(view, anchor);
  };
  return (
    <a href={viewHref(view, anchor)} className={className} onClick={onClick} {...rest}>
      {children}
    </a>
  );
}
