import type { ReactNode } from 'react';
import DashboardShell, { type NavEntry } from '@/components/shared/DashboardShell';
import { adminSignOut } from '@/app/actions/admin-auth';
import { ROUTES } from '@/lib/routes';
import AdminSearch from './AdminSearch';

/**
 * Flat, five items, no nested dropdowns — each one a single click. The
 * switches that used to be separate nav sub-items (Applications vs. All
 * Creators; Brands vs. Briefs) now live inside the page itself as a tab
 * bar (see CreatorsTabs.tsx and BrandsBriefsTabBar.tsx). "Approvals" (every
 * creator's self-serve application to an open brief, migration 0025) used
 * to be its own cross-brief nav item too — now it lives inside each
 * brief's own Actions tab (BriefApplicationsList.tsx), next to the
 * shortlist it feeds into, since every application already belongs to one
 * specific brief. "Inbox" is everything waiting on BCN across every brief
 * (lib/data/inbox.ts), applicants included.
 */
const NAV: NavEntry[] = [
  { label: 'Dashboard', href: ROUTES.admin.dashboard },
  { label: 'Creators', href: ROUTES.admin.creators },
  { label: 'Brands & Briefs', href: ROUTES.admin.brands },
  { label: 'Inbox', href: ROUTES.admin.inbox },
  { label: 'Settings', href: ROUTES.admin.settings },
];

export default function AdminShell({
  pageTitle,
  pageSub,
  sessionEmail,
  children,
}: {
  pageTitle: string;
  pageSub?: string;
  sessionEmail?: string;
  children: ReactNode;
}) {
  return (
    <DashboardShell
      portalLabel="Admin"
      navItems={NAV}
      navExtra={<AdminSearch />}
      sessionName="BCN"
      sessionEmail={sessionEmail ?? ''}
      onLogout={adminSignOut}
      pageTitle={pageTitle}
      pageSub={pageSub}
    >
      {children}
    </DashboardShell>
  );
}
