import { redirect } from 'next/navigation';
import CreatorShell from '@/components/creator/CreatorShell';
import ProfileEditor from '@/components/creator/ProfileEditor';
import { getCurrentCreator, getSampleLinks, getSocialProfiles } from '@/lib/data/creator';
import { hasAcceptedCurrentAgreement } from '@/lib/data/agreement';
import { getCategories, getContentStyles } from '@/lib/data/options';
import { getPayoutDetails } from '@/lib/data/payout';
import { getShippingAddress } from '@/lib/data/address';
import { ROUTES } from '@/lib/routes';
import type { CreatorProfileInput } from '@/lib/schemas/creator';

export const metadata = { title: 'Profile · blackcoffee. UGC' };

export default async function CreatorProfilePage() {
  const creator = await getCurrentCreator();
  if (!creator) redirect(ROUTES.creator.login);
  if (!creator.password_set_at) redirect(ROUTES.creator.createPassword);
  if (!(await hasAcceptedCurrentAgreement(creator.id))) redirect(ROUTES.creator.agreement);
  if (creator.status !== 'approved') redirect(ROUTES.creator.dashboard);

  const [socialProfiles, sampleLinks, categories, contentStyles, payoutDetails, address] = await Promise.all([
    getSocialProfiles(creator.id),
    getSampleLinks(creator.id),
    getCategories(),
    getContentStyles(),
    getPayoutDetails(),
    getShippingAddress(),
  ]);

  const profile: CreatorProfileInput = {
    bio: creator.bio,
    categoryId: creator.category_id ?? '',
    contentStyles: creator.content_styles,
    languages: creator.languages,
    socialProfiles: socialProfiles.map((p) => ({
      platform: p.platform,
      handle: p.handle,
      followerCount: p.follower_count,
    })),
    sampleLinks: sampleLinks.map((l) => l.url),
  };

  return (
    <CreatorShell
      pageTitle="Profile"
      pageSub="What BCN sees when matching you to work."
      sessionName={creator.full_name}
      sessionEmail={creator.email ?? undefined}
    >
      <ProfileEditor
        profile={profile}
        categories={categories}
        contentStyles={contentStyles}
        payoutDetails={payoutDetails}
        address={address}
      />
    </CreatorShell>
  );
}
