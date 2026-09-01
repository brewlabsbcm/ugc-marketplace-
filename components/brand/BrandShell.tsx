import type { ReactNode } from 'react';
import DashboardShell, { type NavItem } from '@/components/shared/DashboardShell';
import { signOut } from '@/app/actions/auth';

const NAV: NavItem[] = [];

export default function BrandShell({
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
  return (
    <DashboardShell
      portalLabel="Brand"
      navItems={NAV}
      sessionName={sessionName ?? ''}
      sessionEmail={sessionEmail ?? ''}
      onLogout={signOut}
      pageTitle={pageTitle}
      pageSub={pageSub}
    >
      {children}
    </DashboardShell>
  );
}
