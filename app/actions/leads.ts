'use server';

import { ADMIN_SESSION_ENDED } from '@/lib/auth/messages';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { can } from '@/lib/permissions';
import { isMissingSchema, NEEDS_0042 } from '@/lib/data/schemaGuard';
import { ROUTES } from '@/lib/routes';

export interface LeadActionResult {
  ok: boolean;
  message: string;
}

/** Where a landing-page enquiry stands: new, contacted, or closed. */
export async function setLeadStatus(leadId: string, status: 'new' | 'contacted' | 'closed'): Promise<LeadActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  if (!can(session.role, 'enquiries.view')) return { ok: false, message: 'Your role cannot manage enquiries.' };

  const { error } = await createAdminClient()
    .from('leads')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', leadId);
  if (isMissingSchema(error)) return { ok: false, message: NEEDS_0042 };
  if (error) return { ok: false, message: 'Could not update this lead.' };

  revalidatePath(ROUTES.admin.leads);
  return { ok: true, message: status === 'contacted' ? 'Marked contacted.' : status === 'closed' ? 'Closed.' : 'Reopened.' };
}
