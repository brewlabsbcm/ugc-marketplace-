import type { ReactNode } from 'react';
import DashboardShell, { type NavItem } from '@/components/shared/DashboardShell';
import { signOut } from '@/app/actions/auth';
import { ROUTES } from '@/lib/routes';

const NAV: NavItem[] = [
  { label: 'Home', href: ROUTES.brand.home },
  { label: 'Creator Status', href: ROUTES.brand.dashboard },
  { label: 'Create Brief', href: ROUTES.brand.createBrief },
  { label: 'Approvals', href: ROUTES.brand.approvals },
  { label: 'Settings', href: ROUTES.brand.settings },
];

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
      glass
    >
      {children}
    </DashboardShell>
  );
}
