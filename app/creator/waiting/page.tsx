import { redirect } from 'next/navigation';
import PendingStage from '@/components/shared/PendingStage';
import { requireCreator } from '@/lib/auth/current';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Application in review · blackcoffee network' };

/** While an application is in review: no portal, just where it stands. */
export default async function CreatorWaitingPage() {
  const creator = await requireCreator({ approved: false, agreement: false, password: false });
  if (creator.status === 'approved') redirect(ROUTES.creator.dashboard);
  return <PendingStage submittedAt={creator.created_at} />;
}
