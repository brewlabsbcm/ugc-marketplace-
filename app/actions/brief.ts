'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { getCreatorQueue } from '@/lib/data/admin';
import { ROUTES } from '@/lib/routes';

export interface BriefActionResult {
  ok: boolean;
  message: string;
}

const briefInputSchema = z.object({
  title: z.string().trim().min(2).max(120),
  clientName: z.string().trim().min(2).max(120),
  clientEmail: z.string().trim().toLowerCase().email(),
  message: z.string().trim().max(4000),
  creatorIds: z.array(z.string().uuid()).min(1, 'Shortlist at least one creator.'),
});

export type BriefFormInput = z.infer<typeof briefInputSchema>;

async function replaceBriefCreators(briefId: string, creatorIds: string[]) {
  const supabase = createAdminClient();
  const { error: deleteError } = await supabase.from('brief_creators').delete().eq('brief_id', briefId);
  if (deleteError) throw deleteError;

  const { error: insertError } = await supabase
    .from('brief_creators')
    .insert(creatorIds.map((creator_id) => ({ brief_id: briefId, creator_id })));
  if (insertError) throw insertError;
}

export async function createBrief(input: BriefFormInput): Promise<BriefActionResult & { briefId?: string }> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const parsed = briefInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('briefs')
    .insert({
      title: parsed.data.title,
      client_name: parsed.data.clientName,
      client_email: parsed.data.clientEmail,
      message: parsed.data.message,
      created_by: session.email,
    })
    .select('id')
    .single();

  if (error || !data) return { ok: false, message: 'Could not create the brief.' };

  try {
    await replaceBriefCreators(data.id, parsed.data.creatorIds);
  } catch {
    return { ok: false, message: 'Brief created, but the shortlist failed to save.' };
  }

  revalidatePath(ROUTES.admin.briefs);
  redirect(`${ROUTES.admin.briefs}/${data.id}`);
}

export async function updateBrief(briefId: string, input: BriefFormInput): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const parsed = briefInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const supabase = createAdminClient();
  const { error } = await supabase
    .from('briefs')
    .update({
      title: parsed.data.title,
      client_name: parsed.data.clientName,
      client_email: parsed.data.clientEmail,
      message: parsed.data.message,
    })
    .eq('id', briefId);

  if (error) return { ok: false, message: 'Could not update the brief.' };

  try {
    await replaceBriefCreators(briefId, parsed.data.creatorIds);
  } catch {
    return { ok: false, message: 'Brief updated, but the shortlist failed to save.' };
  }

  revalidatePath(`${ROUTES.admin.briefs}/${briefId}`);
  return { ok: true, message: 'Saved.' };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildBriefHtml(title: string, message: string, creators: Awaited<ReturnType<typeof getCreatorQueue>>) {
  const intro = message.trim()
    ? `<p style="white-space:pre-wrap;">${escapeHtml(message)}</p>`
    : '';

  const cards = creators
    .map((c) => {
      const instagram = c.social_profiles.find((p) => p.platform === 'instagram');
      const instagramLine = instagram
        ? `<a href="https://instagram.com/${escapeHtml(instagram.handle)}">@${escapeHtml(instagram.handle)}</a>`
        : '—';
      const links = c.sample_links.length
        ? c.sample_links.map((url) => `<a href="${escapeHtml(url)}">${escapeHtml(url)}</a>`).join('<br/>')
        : '—';

      return `
        <tr>
          <td style="padding:12px 16px;border-bottom:1px solid #e5e5e5;font-weight:600;">${escapeHtml(c.full_name)}</td>
          <td style="padding:12px 16px;border-bottom:1px solid #e5e5e5;">${escapeHtml(c.category_label ?? '—')}</td>
          <td style="padding:12px 16px;border-bottom:1px solid #e5e5e5;">${instagramLine}</td>
          <td style="padding:12px 16px;border-bottom:1px solid #e5e5e5;">${links}</td>
        </tr>`;
    })
    .join('');

  return `
    <div style="font-family:sans-serif;color:#111;max-width:640px;margin:0 auto;">
      <h1 style="font-size:20px;">${escapeHtml(title)}</h1>
      ${intro}
      <table style="border-collapse:collapse;width:100%;margin-top:16px;">
        <thead>
          <tr style="text-align:left;">
            <th style="padding:8px 16px;border-bottom:2px solid #111;">Creator</th>
            <th style="padding:8px 16px;border-bottom:2px solid #111;">Category</th>
            <th style="padding:8px 16px;border-bottom:2px solid #111;">Instagram</th>
            <th style="padding:8px 16px;border-bottom:2px solid #111;">Sample links</th>
          </tr>
        </thead>
        <tbody>${cards}</tbody>
      </table>
      <p style="margin-top:24px;color:#666;font-size:13px;">Sent by Black Coffee Media.</p>
    </div>`;
}

export async function sendBrief(briefId: string): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const supabase = createAdminClient();
  const { data: brief, error } = await supabase.from('briefs').select('*').eq('id', briefId).maybeSingle();
  if (error || !brief) return { ok: false, message: 'Brief not found.' };

  const { data: links, error: linksError } = await supabase
    .from('brief_creators')
    .select('creator_id')
    .eq('brief_id', briefId);
  if (linksError) return { ok: false, message: 'Could not load the shortlist.' };
  if (links.length === 0) return { ok: false, message: 'Shortlist at least one creator before sending.' };

  const creatorIds = new Set(links.map((l) => l.creator_id));
  const allCreators = await getCreatorQueue();
  const shortlisted = allCreators.filter((c) => creatorIds.has(c.id));

  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.BRIEF_SENDER_EMAIL;
  if (!apiKey || !fromEmail) return { ok: false, message: 'Email sending is not configured yet.' };

  const html = buildBriefHtml(brief.title, brief.message, shortlisted);

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [brief.client_email],
      subject: brief.title,
      html,
    }),
  });

  if (!res.ok) return { ok: false, message: 'Resend rejected the email. Check the sender domain.' };

  const { error: updateError } = await supabase
    .from('briefs')
    .update({ status: 'sent', sent_at: new Date().toISOString() })
    .eq('id', briefId);

  if (updateError) return { ok: false, message: 'Email sent, but the brief status failed to update.' };

  revalidatePath(`${ROUTES.admin.briefs}/${briefId}`);
  revalidatePath(ROUTES.admin.briefs);
  return { ok: true, message: 'Sent.' };
}
