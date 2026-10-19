import { redirect } from 'next/navigation';
import CreatorShell from '@/components/creator/CreatorShell';
import AvailabilityForm from '@/components/creator/AvailabilityForm';
import { getCurrentCreator, getSampleLinks, getSocialProfiles } from '@/lib/data/creator';
import { hasAcceptedCurrentAgreement } from '@/lib/data/agreement';
import { ROUTES } from '@/lib/routes';
import type { CreatorProfile } from '@/lib/schemas/creator';

export const metadata = { title: 'Availability · blackcoffee. UGC' };

export default async function CreatorAvailabilityPage() {
  const creator = await getCurrentCreator();
  if (!creator) redirect(ROUTES.creator.login);
  if (!creator.password_set_at) redirect(ROUTES.creator.createPassword);
  if (!(await hasAcceptedCurrentAgreement(creator.id))) redirect(ROUTES.creator.agreement);
  if (creator.status !== 'approved') redirect(ROUTES.creator.dashboard);

  const [socialProfiles, sampleLinks] = await Promise.all([getSocialProfiles(creator.id), getSampleLinks(creator.id)]);

  const profile: CreatorProfile = {
    bio: creator.bio,
    availability: creator.availability,
    shootCapacity: creator.shoot_capacity,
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
    <CreatorShell pageTitle="My Availability" pageSub="Let BCN know how much work you can currently take on.">
      <AvailabilityForm profile={profile} />
    </CreatorShell>
  );
}
