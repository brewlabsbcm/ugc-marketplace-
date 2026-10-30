import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import AdminDashboard from '@/components/admin/AdminDashboard';
import { getAdminSession } from '@/lib/admin/guard';
import { getCreatorQueue } from '@/lib/data/admin';
import { getAllBriefs } from '@/lib/data/brief';
import { getInboxItems } from '@/lib/data/inbox';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Dashboard · blackcoffee. UGC' };

export default async function AdminDashboardPage() {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const [creators, actionItems, briefs] = await Promise.all([
    getCreatorQueue(),
    getInboxItems(),
    getAllBriefs(),
  ]);

  const pendingApplications = creators.filter((c) => c.status === 'applied' || c.status === 'in_review').length;
  const liveBriefCount = briefs.filter((b) => b.open_for_applications).length;
  const briefRequestCount = briefs.filter((b) => b.origin === 'brand' && b.review_status === 'pending').length;

  return (
    <AdminShell pageTitle="Dashboard" pageSub="What's happening right now." sessionEmail={session.email}>
      <AdminDashboard
        pendingApplications={pendingApplications}
        briefRequestCount={briefRequestCount}
        liveBriefCount={liveBriefCount}
        totalBriefCount={briefs.length}
        actionItems={actionItems}
      />
    </AdminShell>
  );
}
