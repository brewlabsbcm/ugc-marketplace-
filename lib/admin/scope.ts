import 'server-only';
import { notFound } from 'next/navigation';
import { createAdminClient } from '@/lib/supabase/admin';
import { can, canSeeCampaign } from '@/lib/permissions';
import type { StaffMember } from '@/lib/admin/staff';

/**
 * Which campaigns a person may open. Super Admin and Finance + HR see all (Finance
 * + HR to look, never to change: the actions refuse). An Executor sees their
 * own, one being handed to them, and a brand's request nobody owns yet.
 * Null means "all of them".
 */
export async function visibleCampaignIds(session: StaffMember): Promise<string[] | null> {
  if (can(session.role, 'campaigns.view_all')) return null;
  const admin = createAdminClient();
  const email = session.email.toLowerCase();
  const [{ data: campaigns }, { data: transfers }] = await Promise.all([
    admin.from('campaigns').select('id, owner_email, status'),
    admin.from('campaign_transfers').select('campaign_id').eq('state', 'pending').eq('to_email', email),
  ]);
  const handed = new Set((transfers ?? []).map((t) => t.campaign_id));
  return (campaigns ?? [])
    .filter((c) => handed.has(c.id) || (c.status === 'requested' && !c.owner_email) || canSeeCampaign(session.role, email, { ownerId: c.owner_email?.toLowerCase() ?? null }))
    .map((c) => c.id);
}

export async function maySeeCampaign(session: StaffMember, campaignId: string | null | undefined): Promise<boolean> {
  const ids = await visibleCampaignIds(session);
  return ids === null || Boolean(campaignId && ids.includes(campaignId));
}

/** For a page of one campaign: someone who may not see it gets "not found". */
export async function requireCampaignView(session: StaffMember, campaignId: string | null | undefined): Promise<void> {
  if (!(await maySeeCampaign(session, campaignId))) notFound();
}
