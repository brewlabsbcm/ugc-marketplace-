import { notFound, redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import BriefForm from '@/components/admin/BriefForm';
import { getAdminSession } from '@/lib/admin/guard';
import { getCreatorQueue } from '@/lib/data/admin';
import { getCategories } from '@/lib/data/options';
import { getBrief } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Edit brief · blackcoffee. UGC' };

export default async function EditBriefPage({ params }: { params: { id: string } }) {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const [found, rows, categories] = await Promise.all([
    getBrief(params.id),
    getCreatorQueue(),
    getCategories(),
  ]);

  if (!found) notFound();

  const approvedCreators = rows.filter((c) => c.status === 'approved');

  return (
    <AdminShell
      pageTitle={found.brief.title}
      pageSub={`${found.brief.client_name} · ${found.brief.client_email}`}
      sessionEmail={session.email}
    >
      <BriefForm
        mode="edit"
        briefId={found.brief.id}
        status={found.brief.status}
        sentAt={found.brief.sent_at}
        initialValues={{
          title: found.brief.title,
          clientName: found.brief.client_name,
          clientEmail: found.brief.client_email,
          message: found.brief.message,
          creatorIds: found.creatorIds,
        }}
        approvedCreators={approvedCreators}
        categories={categories}
      />
    </AdminShell>
  );
}
