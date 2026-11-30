import type { ReactNode } from 'react';
import DashboardShell, { type NavItem } from '@/components/shared/DashboardShell';
import { signOut } from '@/app/actions/auth';
import { requireCreator } from '@/lib/auth/current';
import { countWaitingOffers } from '@/lib/data/creatorMoney';
import { ROUTES } from '@/lib/routes';

/** Named for what a creator is trying to do: find work, answer the offers BCN
 *  sends, then do the work they got. Offers is its own item, with a count,
 *  because an offer is the one thing that is waiting on them. */
function navFor(waitingOffers: number): NavItem[] {
  return [
    { label: 'Home', href: ROUTES.creator.dashboard, icon: 'home' },
    { label: 'Find work', href: ROUTES.creator.opportunities, icon: 'search', under: [ROUTES.creator.opportunities] },
    { label: 'Offers', href: ROUTES.creator.offers, icon: 'inbox', badge: waitingOffers, under: [ROUTES.creator.offers] },
    {
      label: 'My work',
      href: ROUTES.creator.briefs,
      icon: 'campaigns',
      under: [ROUTES.creator.briefs, ROUTES.creator.videos],
      children: [
        { label: 'Campaigns', href: ROUTES.creator.briefs },
        { label: 'Approved work', href: ROUTES.creator.videos },
      ],
    },
    {
      label: 'Earnings',
      href: ROUTES.creator.earnings,
      icon: 'earnings',
      under: [ROUTES.creator.earnings, ROUTES.creator.invoices],
      children: [
        { label: 'Earnings', href: ROUTES.creator.earnings },
        { label: 'Invoices', href: ROUTES.creator.invoices },
      ],
    },
    {
      label: 'Profile',
      href: ROUTES.creator.profile,
      icon: 'profile',
      under: [ROUTES.creator.profile],
      children: [
        { label: 'Profile', href: ROUTES.creator.profile },
        { label: 'Payment and tax', href: `${ROUTES.creator.profile}?tab=bank` },
        { label: 'Shipping address', href: `${ROUTES.creator.profile}?tab=address` },
      ],
    },
  ];
}

/** The creator portal's frame, for approved creators who have set a
 *  password and accepted the agreement. Everyone else is sent to the step
 *  they still owe before this renders. */
export default async function CreatorPortalLayout({ children }: { children: ReactNode }) {
  const creator = await requireCreator();
  const nav = navFor(await countWaitingOffers(creator.id));
  /** Account settings live under the menu, not the phone tab bar. */
  const menu: NavItem[] = [...nav, { label: 'Account', href: ROUTES.creator.settings, icon: 'settings' }];

  return (
    <DashboardShell
      portalLabel="Creator"
      navItems={menu}
      tabs={nav}
      sessionName={creator.full_name}
      sessionEmail={creator.email ?? undefined}
      onLogout={signOut}
      glass
    >
      {children}
    </DashboardShell>
  );
}
