import type { ReactNode } from 'react';
import DashboardShell, { type NavItem } from '@/components/shared/DashboardShell';
import { signOut } from '@/app/actions/auth';
import { getBrandApprovals } from '@/lib/data/approvals';
import { ROUTES } from '@/lib/routes';

/** Server-rendered on every brand page so the Approvals item can show how
 *  many are waiting: the one thing a brand must act on, visible from
 *  anywhere in the portal. */
export default async function BrandShell({
  pageTitle,
  pageSub,
  sessionName,
  sessionEmail,
  children,
}: {
  pageTitle: string;
  pageSub?: string;
  sessionName?: string;
  sessionEmail?: string;
  children: ReactNode;
}) {
  const waiting = (await getBrandApprovals()).filter((a) => a.status === 'pending').length;
  const nav: NavItem[] = [
    { label: 'Home', href: ROUTES.brand.home },
    { label: 'Briefs', href: ROUTES.brand.dashboard },
    { label: 'Approvals', href: ROUTES.brand.approvals, badge: waiting },
    { label: 'Settings', href: ROUTES.brand.settings },
  ];

  return (
    <DashboardShell
      portalLabel="Brand"
      navItems={nav}
      sessionName={sessionName ?? ''}
      sessionEmail={sessionEmail ?? ''}
      onLogout={signOut}
      pageTitle={pageTitle}
      pageSub={pageSub}
      glass
    >
      {children}
    </DashboardShell>
  );
}
