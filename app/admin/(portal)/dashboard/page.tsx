import AdminShell from '@/components/admin/AdminShell';
import AdminDashboard from '@/components/admin/AdminDashboard';
import { requireAdmin } from '@/lib/admin/guard';
import { getInboxItems } from '@/lib/data/inbox';
import { createAdminClient } from '@/lib/supabase/admin';

export const metadata = { title: 'Dashboard · blackcoffee network' };

/** Counts come from the database (head-only count queries), not by loading
 *  every creator and brief to count them here. */
export default async function AdminDashboardPage() {
  await requireAdmin();
  const admin = createAdminClient();

  const [actionItems, applications, requests, live, total] = await Promise.all([
    getInboxItems(),
    admin.from('creators').select('id', { count: 'exact', head: true }).in('status', ['applied', 'in_review']),
    admin.from('briefs').select('id', { count: 'exact', head: true }).eq('origin', 'brand').eq('review_status', 'pending'),
    admin.from('briefs').select('id', { count: 'exact', head: true }).eq('open_for_applications', true),
    admin.from('briefs').select('id', { count: 'exact', head: true }).neq('review_status', 'draft'),
  ]);
  for (const r of [applications, requests, live, total]) if (r.error) throw r.error;

  return (
    <AdminShell pageTitle="Dashboard" pageSub="What needs BCN today, and where things stand.">
      <AdminDashboard
        pendingApplications={applications.count ?? 0}
        briefRequestCount={requests.count ?? 0}
        liveBriefCount={live.count ?? 0}
        totalBriefCount={total.count ?? 0}
        actionItems={actionItems}
      />
    </AdminShell>
  );
}
