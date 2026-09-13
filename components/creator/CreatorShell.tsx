import type { ReactNode } from 'react';
import DashboardShell, { type NavItem } from '@/components/shared/DashboardShell';
import { signOut } from '@/app/actions/auth';
import { ROUTES } from '@/lib/routes';

// No "Overview" — an approved creator lands straight on Briefs (see
// app/creator/dashboard/page.tsx, which is now a pure redirect gate, not a
// page of its own). Payout details is deliberately off the nav for now
// (the route and everything behind it still exist, just unlinked) — add it
// back by putting the item back here, nothing else to undo.
const NAV: NavItem[] = [
  { label: 'Briefs', href: ROUTES.creator.briefs },
  { label: 'Profile', href: ROUTES.creator.profile },
  { label: 'Settings', href: ROUTES.creator.settings },
];

export default function CreatorShell({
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
      portalLabel="Creator portal"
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
