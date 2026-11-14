import BrandShell from '@/components/brand/BrandShell';
import BrandBriefList from '@/components/brand/BrandBriefList';
import Button from '@/components/shared/Button';
import { requireBrand } from '@/lib/auth/current';
import { getBrandDashboard } from '@/lib/data/brief';
import { getBrandApprovals } from '@/lib/data/approvals';
import { getMessagesForBriefs } from '@/lib/data/operations';
import { createClient } from '@/lib/supabase/server';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Briefs · blackcoffee network' };

export default async function BrandBriefsPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  await requireBrand();
  const [found, approvals, { show }] = await Promise.all([getBrandDashboard(), getBrandApprovals(), searchParams]);
  const briefs = found?.briefs ?? [];
  const messagesByBrief = await getMessagesForBriefs(
    createClient(),
    briefs.map((b) => b.brief.id)
  );

  return (
    <BrandShell
      pageTitle="Briefs"
      pageSub="Every brief you’ve sent BCN. Open one for its creators, videos and messages."
      actions={briefs.length > 0 ? <Button href={ROUTES.brand.createBrief}>New brief</Button> : undefined}
    >
      <BrandBriefList briefs={briefs} approvals={approvals} messagesByBrief={messagesByBrief} show={show ?? 'all'} />
    </BrandShell>
  );
}
