import CreatorShell from '@/components/creator/CreatorShell';
import FinalVideos from '@/components/shared/FinalVideos';
import { requireCreator } from '@/lib/auth/current';
import { getFinalVideos } from '@/lib/data/videos';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Approved work · blackcoffee network' };

/** The creator's own approved videos, by brand, campaign and brief, with their links. */
export default async function CreatorVideosPage() {
  const creator = await requireCreator();
  const groups = await getFinalVideos({ creatorId: creator.id });

  return (
    <CreatorShell pageTitle="Approved work" back={{ href: ROUTES.creator.briefs, label: 'My work' }}>
      <FinalVideos groups={groups} showBrand showCreator={false} empty="Nothing approved yet." />
    </CreatorShell>
  );
}
