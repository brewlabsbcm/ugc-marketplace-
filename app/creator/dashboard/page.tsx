import { redirect } from 'next/navigation';
import PendingStage from '@/components/shared/PendingStage';
import RejectedStage from '@/components/shared/RejectedStage';
import { getCurrentCreator } from '@/lib/data/creator';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'blackcoffee. UGC' };

/**
 * A pure gate, not a page of its own — there's no "Overview" anymore. Applied
 * and in-review get the waiting stage (no dashboard chrome at all, nothing
 * else loads). Approved skips straight to Briefs, the actual desktop.
 * Rejected (including a self-deactivated account, same status) gets a plain
 * inactive message, same no-chrome treatment.
 */
export default async function CreatorDashboardPage() {
  const creator = await getCurrentCreator();
  if (!creator) redirect(ROUTES.creator.login);
  if (!creator.password_set_at) redirect(ROUTES.creator.createPassword);

  if (creator.status === 'applied' || creator.status === 'in_review') {
    return <PendingStage submittedAt={creator.created_at} />;
  }

  if (creator.status === 'approved') redirect(ROUTES.creator.briefs);

  return <RejectedStage />;
}
