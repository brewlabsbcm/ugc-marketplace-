import type { ReactNode } from 'react';
import DashboardShell, { type NavItem } from '@/components/shared/DashboardShell';
import { signOut } from '@/app/actions/auth';
import { requireCreator } from '@/lib/auth/current';
import { ROUTES } from '@/lib/routes';

/** Named for what a creator is trying to do: find work to apply for, then
 *  do the work they got. */
const NAV: NavItem[] = [
  { label: 'Home', href: ROUTES.creator.dashboard, icon: 'home' },
  { label: 'Find work', href: ROUTES.creator.opportunities, icon: 'search', under: [ROUTES.creator.opportunities] },
  { label: 'My work', href: ROUTES.creator.briefs, icon: 'campaigns', under: [ROUTES.creator.briefs, ROUTES.creator.offers, ROUTES.creator.videos] },
  { label: 'Earnings', href: ROUTES.creator.earnings, icon: 'earnings', under: [ROUTES.creator.earnings, ROUTES.creator.invoices] },
  { label: 'Profile', href: ROUTES.creator.profile, icon: 'profile' },
];

/** Account settings live under the menu, not the phone tab bar. */
const MENU: NavItem[] = [...NAV, { label: 'Account', href: ROUTES.creator.settings, icon: 'settings' }];

/** The creator portal's frame, for approved creators who have set a
 *  password and accepted the agreement. Everyone else is sent to the step
 *  they still owe before this renders. */
export default async function CreatorPortalLayout({ children }: { children: ReactNode }) {
  const creator = await requireCreator();

  return (
    <DashboardShell
      portalLabel="Creator"
      navItems={MENU}
      tabs={NAV}
      sessionName={creator.full_name}
      sessionEmail={creator.email ?? undefined}
      onLogout={signOut}
      glass
    >
      {children}
    </DashboardShell>
  );
}
