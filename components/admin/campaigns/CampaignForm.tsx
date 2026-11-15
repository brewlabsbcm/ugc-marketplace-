'use client';

import { useState, useTransition } from 'react';
import { campaignSchema } from '@/lib/schemas/campaign';
import { todayIST } from '@/lib/dates';
import { useRouter } from 'next/navigation';
import FormField from '@/components/shared/FormField';
import SelectField from '@/components/shared/SelectField';
import Button from '@/components/shared/Button';
import { createCampaign, updateCampaign } from '@/app/actions/campaign';
import { toast } from '@/lib/toast';
import { ROUTES } from '@/lib/routes';
import styles from './campaigns.module.css';

export interface CampaignFormValues {
  brandId: string;
  name: string;
  ownerEmail: string;
  startsOn: string;
  dueOn: string;
  budget: string;
}

/**
 * New campaign, or editing one: the brand, a name, who at BCN runs it, the
 * dates, and BCN's two money numbers (budget for creators, what the brand
 * pays). Briefs are added on the campaign's own page afterwards.
 */
export default function CampaignForm({
  brands,
  staff,
  initial,
  campaignId,
  sessionEmail,
}: {
  brands: { id: string; name: string }[];
  staff: { email: string; name: string }[];
  initial?: Partial<CampaignFormValues>;
  campaignId?: string;
  sessionEmail: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [v, setV] = useState<CampaignFormValues>({
    brandId: initial?.brandId ?? '',
    name: initial?.name ?? '',
    ownerEmail: initial?.ownerEmail ?? sessionEmail,
    startsOn: initial?.startsOn ?? '',
    dueOn: initial?.dueOn ?? '',
    budget: initial?.budget ?? '',
  });
  const set = (k: keyof CampaignFormValues) => (e: { target: { value: string } }) => setV((cur) => ({ ...cur, [k]: e.target.value }));

  const save = () => {
    setError('');
    startTransition(async () => {
      // The same checks the server makes, so a bad entry is caught before sending.
      const check = campaignSchema.safeParse(v);
      if (!check.success) {
        setError(check.error.issues[0].message);
        return;
      }
      const result = campaignId ? await toast.action(() => updateCampaign(campaignId, v)) : await toast.action(() => createCampaign(v));
      if (!result) return;
      if (!result.ok) {
        setError(result.message ?? 'Could not save.');
        return;
      }
      const id = campaignId ?? ('campaignId' in result ? result.campaignId : undefined);
      router.push(id ? `${ROUTES.admin.campaigns}/${id}` : ROUTES.admin.campaigns);
      router.refresh();
    });
  };

  return (
    <form
      className={styles.formCard}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className={styles.fieldRowFirst}>
        <SelectField
          label="Brand"
          placeholder="Pick the brand"
          value={v.brandId}
          onChange={set('brandId')}
          disabled={isPending || Boolean(campaignId)}
          options={brands.map((b) => ({ value: b.id, label: b.name }))}
        />
        <FormField label="Campaign name" value={v.name} onChange={set('name')} disabled={isPending} placeholder="e.g. Winter glow launch" />
      </div>
      <div className={styles.fieldRow}>
        <SelectField label="Run by" value={v.ownerEmail} onChange={set('ownerEmail')} disabled={isPending} options={staff.map((s) => ({ value: s.email, label: s.name }))} />
        <FormField label="Videos needed by" type="date" min={v.startsOn > todayIST() ? v.startsOn : todayIST()} value={v.dueOn} onChange={set('dueOn')} disabled={isPending} />
      </div>
      <div className={styles.fieldRow}>
        <FormField label="Budget (BCN only, optional)" inputMode="numeric" value={v.budget} onChange={set('budget')} disabled={isPending} placeholder="₹" />
      </div>
      <p className={styles.hint}>The brand sees the campaign’s name and dates, never any money.</p>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div className={styles.formActions}>
        <Button type="submit" disabled={isPending || !v.brandId || v.name.trim().length < 2}>
          {isPending ? 'Saving' : campaignId ? 'Save changes' : 'Create campaign'}
        </Button>
        <Button variant="ghost" href={campaignId ? `${ROUTES.admin.campaigns}/${campaignId}` : ROUTES.admin.campaigns}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
