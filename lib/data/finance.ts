import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCreatorPayByBrief } from '@/lib/data/pricing';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { parseWholeNumber } from '@/lib/schemas/brief';

export interface Payable {
  briefId: string;
  brandId: string;
  briefTitle: string;
  brandName: string;
  creatorId: string;
  creatorName: string;
  amount: number | null;
  completedAt: string | null;
  paidAt: string | null;
  invoiceAt: string | null;
}

export interface CampaignMoney {
  briefId: string;
  brandId: string;
  title: string;
  brandName: string;
  brandBudget: number | null;
  creatorCost: number;
  creators: number;
  paid: number;
}

/**
 * Money across every campaign: each creator's pay (the rate recorded on
 * them, else the brief's creator pay), whether they've finished, sent an
 * invoice and been paid, and per campaign what the brand budgeted against
 * what the creators cost. Read in a few queries, not per campaign.
 */
export async function getFinance(): Promise<{ payables: Payable[]; campaigns: CampaignMoney[] }> {
  const admin = createAdminClient();
  const { data: links, error } = await admin
    .from('brief_creators')
    .select('brief_id, creator_id, commercial_rate, completed_at, payment_completed_at')
    .eq('decision', 'accepted');
  if (error) throw error;
  if (links.length === 0) return { payables: [], campaigns: [] };

  const briefIds = [...new Set(links.map((l) => l.brief_id))];
  const creatorIds = [...new Set(links.map((l) => l.creator_id))];
  const [briefs, creators, payByBrief, tracking] = await Promise.all([
    admin.from('briefs').select('id, title, brand_id, max_budget').in('id', briefIds),
    admin.from('creators').select('id, full_name').in('id', creatorIds),
    getCreatorPayByBrief(admin, briefIds),
    admin.from('brief_creator_tracking').select('brief_id, creator_id, invoice_received_at').in('brief_id', briefIds),
  ]);
  if (briefs.error) throw briefs.error;
  if (creators.error) throw creators.error;
  if (tracking.error && !isMissingSchema(tracking.error)) throw tracking.error;

  const brandIds = [...new Set(briefs.data.map((b) => b.brand_id))];
  const { data: brands } = await admin.from('brands').select('id, name').in('id', brandIds);
  const brandName = new Map((brands ?? []).map((b) => [b.id, b.name]));
  const briefById = new Map(briefs.data.map((b) => [b.id, b]));
  const creatorName = new Map(creators.data.map((c) => [c.id, c.full_name]));
  const invoiceAt = new Map((tracking.data ?? []).map((t) => [`${t.brief_id}:${t.creator_id}`, t.invoice_received_at]));

  const payables: Payable[] = links.map((l) => {
    const brief = briefById.get(l.brief_id);
    const recorded = l.commercial_rate ? parseWholeNumber(l.commercial_rate) : null;
    return {
      briefId: l.brief_id,
      brandId: brief?.brand_id ?? '',
      briefTitle: brief?.title ?? '',
      brandName: brandName.get(brief?.brand_id ?? '') ?? '',
      creatorId: l.creator_id,
      creatorName: creatorName.get(l.creator_id) ?? '',
      amount: recorded ?? payByBrief.get(l.brief_id) ?? null,
      completedAt: l.completed_at,
      paidAt: l.payment_completed_at,
      invoiceAt: invoiceAt.get(`${l.brief_id}:${l.creator_id}`) ?? null,
    };
  });

  const byBrief = new Map<string, CampaignMoney>();
  for (const p of payables) {
    const brief = briefById.get(p.briefId);
    const entry =
      byBrief.get(p.briefId) ??
      ({
        briefId: p.briefId,
        brandId: p.brandId,
        title: p.briefTitle,
        brandName: p.brandName,
        brandBudget: brief?.max_budget ?? null,
        creatorCost: 0,
        creators: 0,
        paid: 0,
      } satisfies CampaignMoney);
    entry.creators += 1;
    entry.creatorCost += p.amount ?? 0;
    if (p.paidAt) entry.paid += p.amount ?? 0;
    byBrief.set(p.briefId, entry);
  }

  return { payables, campaigns: [...byBrief.values()].sort((a, b) => b.creatorCost - a.creatorCost) };
}
