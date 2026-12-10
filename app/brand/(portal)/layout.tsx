import type { ReactNode } from 'react';
import PanelShell, { type NavItem } from '@/components/panel/PanelShell';
import { signOut } from '@/app/actions/auth';
import { requireBrand } from '@/lib/auth/current';
import { getBrandApprovals, getBrandScripts } from '@/lib/data/approvals';
import { ROUTES } from '@/lib/routes';

/** The brand portal's frame. Approvals shows how many are waiting: the one
 *  thing a brand must act on, visible from anywhere. */
export default async function BrandPortalLayout({ children }: { children: ReactNode }) {
  const brand = await requireBrand();
  const [approvals, scripts] = await Promise.all([getBrandApprovals().catch(() => []), getBrandScripts(brand.id).catch(() => [])]);
  const waiting = approvals.filter((a) => a.status === 'pending' && a.stageLabel === 'Creator').length + scripts.filter((s) => s.status === 'pending').length;

  const nav: NavItem[] = [
    { label: 'Campaigns', href: ROUTES.brand.campaigns, icon: 'brief', under: ['/brand/campaigns', '/brand/briefs', '/brand/dashboard'] },
    { label: 'Videos', href: ROUTES.brand.videos, icon: 'video' },
    { label: 'Approvals', href: ROUTES.brand.approvals, icon: 'approvals', badge: waiting },
    { label: 'Settings', href: ROUTES.brand.settings, icon: 'settings' },
  ];

  return (
    <PanelShell
      portalLabel="Brand"
      navItems={nav}
      tabs={nav}
      sessionName={brand.name}
      sessionEmail={brand.contact_email ?? undefined}
      onLogout={signOut}
      glass
    >
      {children}
    </PanelShell>
  );
}
