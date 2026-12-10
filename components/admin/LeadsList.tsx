'use client';

import { useState, useTransition } from 'react';
import { useUrlState } from '@/lib/useUrlState';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import { useConfirm } from '@/components/shared/useConfirm';
import { setLeadStatus } from '@/app/actions/leads';
import type { Lead } from '@/lib/data/operations';
import { cx, formatDate } from '@/lib/utils';
import { ROUTES } from '@/lib/routes';
import styles from './admin.module.css';
import { toast } from '@/lib/toast';

const TABS = [
  { key: 'new', label: 'New' },
  { key: 'contacted', label: 'Contacted' },
  { key: 'closed', label: 'Closed' },
  { key: 'all', label: 'All' },
] as const;

const TONE = { new: 'warning', contacted: 'info', closed: 'neutral' } as const;

/**
 * Enquiries from the landing page's "Start a campaign" form, saved before
 * the team is emailed (app/actions/brand-inquiry.ts), so none are lost.
 * Work through New: reply by email, mark contacted, close when done.
 */
export default function LeadsList({ leads }: { leads: Lead[] }) {
  const [view, setView] = useUrlState({ tab: leads.some((l) => l.status === 'new') ? 'new' : 'all' });
  const tab = (TABS.some((t) => t.key === view.tab) ? view.tab : 'all') as (typeof TABS)[number]['key'];
  const setTab = (key: (typeof TABS)[number]['key']) => setView({ tab: key });
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  const shown = leads.filter((l) => tab === 'all' || l.status === tab);

  const change = (lead: Lead, status: Lead['status']) =>
    confirm(
      {
        title:
          status === 'contacted'
            ? `Mark ${lead.brand_name} as contacted?`
            : status === 'closed'
              ? `Close ${lead.brand_name}?`
              : `Reopen ${lead.brand_name}?`,
        message:
          status === 'closed'
            ? 'It moves to Closed.'
            : 'Nothing is sent to them.',
        confirmLabel: status === 'contacted' ? 'Mark contacted' : status === 'closed' ? 'Close' : 'Reopen',
      },
      () => {
        setError('');
        startTransition(async () => {
          const result = await toast.action(() => setLeadStatus(lead.id, status));
          if (!result) return;
          if (!result.ok) setError(result.message);
        });
      }
    );

  return (
    <div>
      <div className={styles.sectionHead}>
        <nav className={styles.filterTabs} aria-label="Show leads">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              className={cx(styles.filterTab, tab === t.key && styles.filterTabActive)}
              aria-pressed={tab === t.key}
              onClick={() => setTab(t.key)}
            >
              {t.label}
              <span
                className={cx(styles.filterCount, t.key === 'new' && leads.some((l) => l.status === 'new') && styles.filterCountHot)}
              >
                {t.key === 'all' ? leads.length : leads.filter((l) => l.status === t.key).length}
              </span>
            </button>
          ))}
        </nav>
      </div>
      {error && <p className={styles.queueError}>{error}</p>}

      {shown.length === 0 ? (
        <div className={styles.queueEmpty}>
          <p className={styles.name}>{leads.length === 0 ? 'No enquiries yet.' : 'None in this view. Try another tab.'}</p>
        </div>
      ) : (
        <div className={`${styles.card} u-p-0`}>
          {shown.map((lead) => {
            const open = openId === lead.id;
            return (
              <div key={lead.id} className={styles.leadRow}>
                <button type="button" className={styles.leadHead} onClick={() => setOpenId(open ? null : lead.id)} aria-expanded={open}>
                  <span className={styles.inboxMain}>
                    <span className={styles.name}>{lead.brand_name}</span>
                    <span className={styles.muted}>
                      {lead.name} · {lead.email}
                      {lead.budget ? ` · ${lead.budget}` : ''}
                    </span>
                    {!open && lead.message && <span className={styles.inboxDetail}>{lead.message}</span>}
                  </span>
                  <span className={styles.inboxAge}>
                    <StatusPill status={lead.status} tone={TONE[lead.status]} />
                    <span className={styles.muted}>{formatDate(lead.created_at)}</span>
                  </span>
                </button>
                {open && (
                  <div className={styles.leadBody}>
                    {lead.message && <p className={styles.applicantMessage}>{lead.message}</p>}
                    <dl className={styles.brandAskList}>
                      {lead.services.length > 0 && (
                        <div>
                          <dt>Looking for</dt>
                          <dd>{lead.services.join(', ')}</dd>
                        </div>
                      )}
                      {lead.budget && (
                        <div>
                          <dt>Budget</dt>
                          <dd>{lead.budget}</dd>
                        </div>
                      )}
                      {lead.website && (
                        <div>
                          <dt>Website</dt>
                          <dd>
                            <a
                              href={/^https?:\/\//.test(lead.website) ? lead.website : `https://${lead.website}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={styles.socialLink}
                            >
                              {lead.website}
                            </a>
                          </dd>
                        </div>
                      )}
                      {lead.phone && (
                        <div>
                          <dt>Phone</dt>
                          <dd>{lead.phone}</dd>
                        </div>
                      )}
                    </dl>
                    <div className={`${styles.actions} u-mt-4`}>
                      {!lead.converted_brand_id ? (
                        <Button variant="primary" size="small" href={`${ROUTES.admin.brands}/new?lead=${lead.id}`}>
                          Create brand
                        </Button>
                      ) : (
                        <>
                          {lead.services.includes('Campaign request') && (
                            <Button variant="primary" size="small" href={`${ROUTES.admin.newCampaign}?brand=${lead.converted_brand_id}`}>
                              Start a campaign
                            </Button>
                          )}
                        <Button variant="secondary" size="small" href={`${ROUTES.admin.brands}/${lead.converted_brand_id}`}>
                          Open brand
                        </Button>
                        </>
                      )}
                      <Button variant="secondary" size="small" href={`mailto:${lead.email}?subject=${encodeURIComponent(`BCN x ${lead.brand_name}`)}`}>
                        Email them
                      </Button>
                      {lead.status === 'new' && (
                        <Button variant="primary" size="small" disabled={isPending} onClick={() => change(lead, 'contacted')}>
                          Mark contacted
                        </Button>
                      )}
                      {lead.status !== 'closed' ? (
                        <Button variant="ghost" size="small" disabled={isPending} onClick={() => change(lead, 'closed')}>
                          Close
                        </Button>
                      ) : (
                        <Button variant="ghost" size="small" disabled={isPending} onClick={() => change(lead, 'new')}>
                          Reopen
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      {confirmDialog}
    </div>
  );
}
