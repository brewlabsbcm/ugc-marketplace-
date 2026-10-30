import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import type { BriefRow } from '@/lib/data/brief';
import type { Brand } from '@/lib/types';

export interface BrandOverview {
  activeCampaigns: number;
  lastContact: { at: string; what: string } | null;
  pendingApprovals: { id: string; briefId: string; briefTitle: string; creatorName: string; stage: string; since: string }[];
  recentMessages: { id: string; briefId: string; briefTitle: string; author: 'bcn' | 'brand'; body: string; at: string }[];
}

/**
 * The brand at a glance for admin: what's running, when BCN last heard
 * from them, and what's sitting with them for approval.
 */
export async function getBrandOverview(brand: Brand, briefs: BriefRow[]): Promise<BrandOverview> {
  const admin = createAdminClient();
  const briefIds = briefs.map((b) => b.id);
  const titleOf = new Map(briefs.map((b) => [b.id, b.title]));

  const [approvals, messages, user] = await Promise.all([
    briefIds.length
      ? admin
          .from('brief_approvals')
          .select('id, brief_id, creator_id, stage_label, created_at')
          .in('brief_id', briefIds)
          .eq('status', 'pending')
          .order('created_at', { ascending: true })
      : Promise.resolve({ data: [], error: null }),
    briefIds.length
      ? admin
          .from('brief_messages')
          .select('id, brief_id, author, body, created_at')
          .in('brief_id', briefIds)
          .order('created_at', { ascending: false })
          .limit(5)
      : Promise.resolve({ data: [], error: null }),
    brand.auth_user_id ? admin.auth.admin.getUserById(brand.auth_user_id) : Promise.resolve({ data: { user: null } }),
  ]);
  if (approvals.error) throw approvals.error;
  if (messages.error && !isMissingSchema(messages.error)) throw messages.error;

  const live = briefs.filter(
    (b) =>
      !(b.origin === 'brand' && b.review_status !== 'approved') &&
      !(b.accepted_count > 0 && b.completed_count === b.accepted_count)
  );

  const contacts: { at: string; what: string }[] = [];
  const lastBrandMessage = (messages.data ?? []).find((m) => m.author === 'brand');
  if (lastBrandMessage) contacts.push({ at: lastBrandMessage.created_at, what: 'Message from the brand' });
  const lastSignIn = user.data.user?.last_sign_in_at;
  if (lastSignIn) contacts.push({ at: lastSignIn, what: 'Logged in' });
  const lastBrandBrief = briefs.filter((b) => b.origin === 'brand').sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  if (lastBrandBrief) contacts.push({ at: lastBrandBrief.created_at, what: `Sent "${lastBrandBrief.title}"` });

  const creatorIds = Array.from(new Set((approvals.data ?? []).map((a) => a.creator_id)));
  const { data: creators } = creatorIds.length
    ? await admin.from('creators').select('id, full_name').in('id', creatorIds)
    : { data: [] as { id: string; full_name: string }[] };
  const nameOf = new Map((creators ?? []).map((c) => [c.id, c.full_name]));

  return {
    activeCampaigns: live.length,
    lastContact: contacts.sort((a, b) => b.at.localeCompare(a.at))[0] ?? null,
    pendingApprovals: (approvals.data ?? []).map((a) => ({
      id: a.id,
      briefId: a.brief_id,
      briefTitle: titleOf.get(a.brief_id) ?? '',
      creatorName: nameOf.get(a.creator_id) ?? 'A creator',
      stage: a.stage_label,
      since: a.created_at,
    })),
    recentMessages: (messages.data ?? []).map((m) => ({
      id: m.id,
      briefId: m.brief_id,
      briefTitle: titleOf.get(m.brief_id) ?? '',
      author: m.author,
      body: m.body,
      at: m.created_at,
    })),
  };
}
