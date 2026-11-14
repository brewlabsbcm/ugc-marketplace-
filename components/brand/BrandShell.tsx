import type { ReactNode } from 'react';
import PageHeader from '@/components/shared/PageHeader';

/**
 * A brand portal page's header and content. The portal's frame (menu,
 * tab bar, who is signed in) is app/brand/(portal)/layout.tsx, drawn once
 * and kept between pages.
 */
export default function BrandShell({
  pageTitle,
  pageSub,
  back,
  actions,
  children,
}: {
  pageTitle: string;
  pageSub?: ReactNode;
  back?: { href: string; label: string };
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <PageHeader title={pageTitle} sub={pageSub} back={back} actions={actions} />
      {children}
    </>
  );
}
