import { redirect } from 'next/navigation';
import BrandShell from '@/components/brand/BrandShell';
import BrandShortlist from '@/components/brand/BrandShortlist';
import { getBrandDashboard } from '@/lib/data/brief';
import { getBrandApprovals } from '@/lib/data/approvals';
import { getMessagesForBriefs, getReferenceFiles } from '@/lib/data/operations';
import { createClient } from '@/lib/supabase/server';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Briefs · blackcoffee network' };

export default async function BrandDashboardPage() {
  const found = await getBrandDashboard();
  if (!found || found.brand.status !== 'active') redirect(ROUTES.brand.login);

  const briefIds = found.briefs.map((b) => b.brief.id);
  const [approvals, messagesByBrief, referenceFilesByBrief] = await Promise.all([
    getBrandApprovals(),
    getMessagesForBriefs(createClient(), briefIds),
    // Brief ids come from the brand's own RLS-scoped read above.
    getReferenceFiles(briefIds),
  ]);

  return (
    <BrandShell
      pageTitle="Briefs"
      pageSub="Open a brief to see where the project stands and who is on it."
      sessionName={found.brand.name}
      sessionEmail={found.brand.contact_email ?? undefined}
    >
      <BrandShortlist
        briefs={found.briefs}
        approvals={approvals}
        messagesByBrief={messagesByBrief}
        referenceFilesByBrief={referenceFilesByBrief}
      />
    </BrandShell>
  );
}
