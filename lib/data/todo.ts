import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { getInboxItems } from '@/lib/data/inbox';
import { buildTodo, type TodoTransfer, type TodoView } from '@/lib/todo';
import type { StaffRole } from '@/lib/permissions';

/** The signed-in person's To-do: what needs them and nothing else. */
export async function getTodoFor(me: { role: StaffRole; email: string }): Promise<TodoView> {
  const admin = createAdminClient();
  const items = await getInboxItems();

  // Who owns the campaign behind each item: brief, then campaign, then owner.
  const briefIds = [...new Set(items.map((i) => i.briefId).filter(Boolean))];
  const ownerByBrief = new Map<string, string | null>();
  if (briefIds.length > 0) {
    const { data: briefs } = await admin.from('briefs').select('id, campaign_id').in('id', briefIds);
    const campaignIds = [...new Set((briefs ?? []).map((b) => b.campaign_id).filter((c): c is string => Boolean(c)))];
    const { data: campaigns } = campaignIds.length ? await admin.from('campaigns').select('id, owner_email').in('id', campaignIds) : { data: [] };
    const ownerByCampaign = new Map((campaigns ?? []).map((c) => [c.id, c.owner_email ?? null]));
    for (const b of briefs ?? []) ownerByBrief.set(b.id, b.campaign_id ? (ownerByCampaign.get(b.campaign_id) ?? null) : null);
  }

  // Hand-overs waiting on this person, or sent by them.
  const email = me.email.toLowerCase();
  const { data: pending } = await admin
    .from('campaign_transfers')
    .select('id, campaign_id, from_email, to_email, created_at')
    .eq('state', 'pending')
    .or(`from_email.eq.${email},to_email.eq.${email}`);
  const names = new Map<string, string>();
  const transferCampaignIds = [...new Set((pending ?? []).map((t) => t.campaign_id))];
  if (transferCampaignIds.length) {
    const { data } = await admin.from('campaigns').select('id, name').in('id', transferCampaignIds);
    for (const c of data ?? []) names.set(c.id, c.name);
  }
  const { data: staff } = (pending ?? []).length ? await admin.from('staff_accounts').select('email, name') : { data: [] };
  const person = (e: string) => staff?.find((s) => s.email === e)?.name;
  const transfers: TodoTransfer[] = (pending ?? []).map((t) => ({
    fromName: person(t.from_email),
    toName: person(t.to_email),
    id: t.id,
    campaignId: t.campaign_id,
    campaignName: names.get(t.campaign_id) ?? 'A campaign',
    fromEmail: t.from_email,
    toEmail: t.to_email,
    since: t.created_at,
  }));

  return buildTodo({ role: me.role, email, items, ownerOf: (i) => ownerByBrief.get(i.briefId) ?? null, transfers });
}

/** Just the number for the sidebar badge. */
export async function getTodoCount(me: { role: StaffRole; email: string }): Promise<number> {
  try {
    return (await getTodoFor(me)).count;
  } catch {
    return 0;
  }
}
