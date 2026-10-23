import type { ReactNode } from 'react';
import DashboardShell, { type NavEntry } from '@/components/shared/DashboardShell';
import { adminSignOut } from '@/app/actions/admin-auth';
import { ROUTES } from '@/lib/routes';

/**
 * Flat, five items, no nested dropdowns — each one a single click. The
 * switches that used to be separate nav sub-items (Applications vs. All
 * Creators; Brands vs. Briefs) now live inside the page itself as a tab
 * bar (see CreatorsTabs.tsx and BrandsBriefsTabBar.tsx). "Approvals" (every
 * creator's self-serve application to an open brief, migration 0025) used
 * to be its own cross-brief nav item too — now it lives inside each
 * brief's own Actions tab (BriefApplicationsList.tsx), next to the
 * shortlist it feeds into, since every application already belongs to one
 * specific brief. "Action Required" is a different queue entirely — MOU/
 * shipping/payment follow-ups, not applications.
 */
const NAV: NavEntry[] = [
  { label: 'Dashboard', href: ROUTES.admin.dashboard },
  { label: 'Creators', href: ROUTES.admin.creators },
  { label: 'Brands & Briefs', href: ROUTES.admin.brands },
  { label: 'Action Required', href: ROUTES.admin.actionRequired },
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
