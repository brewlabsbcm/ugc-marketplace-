import type { ReactNode } from 'react';
import DashboardShell, { type NavItem } from '@/components/shared/DashboardShell';
import { signOut } from '@/app/actions/auth';
import { ROUTES } from '@/lib/routes';

/** Named for what a first-time creator is trying to do: find work to
 *  apply for, then do the work they got. */
const NAV: NavItem[] = [
  { label: 'Home', href: ROUTES.creator.dashboard },
  { label: 'Find work', href: ROUTES.creator.opportunities },
  { label: 'My campaigns', href: ROUTES.creator.briefs },
  { label: 'Profile', href: ROUTES.creator.profile },
  { label: 'Account', href: ROUTES.creator.settings },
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
      glass
    >
      {children}
    </DashboardShell>
  );
}
