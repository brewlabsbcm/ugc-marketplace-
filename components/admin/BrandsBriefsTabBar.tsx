import Link from 'next/link';
import { ROUTES } from '@/lib/routes';
import styles from './admin.module.css';

/**
 * Brands and Briefs, presented as one switch instead of two separate nav
 * items — but still two real routes underneath, not a client-side toggle
 * like CreatorsTabs.tsx. Brand detail (/admin/brands/[id]) and brief detail
 * (/admin/brands/[id]/briefs/[briefId]) are both nested under /admin/brands
 * all through the action layer (every revalidatePath in app/actions/
 * brief.ts assumes that prefix), so collapsing these into one page/route
 * would mean re-plumbing that — not worth it just to match Creators'
 * pattern exactly. This gets the same "it's one switch" feel in the UI
 * while leaving that plumbing alone. A brand's own briefs are still reached
 * by drilling into that brand from the Brands tab; the Briefs tab is the
 * flat, every-brand-at-once view. Leads are website enquiries not yet a
 * brand (LeadsList.tsx).
 */
export default function BrandsBriefsTabBar({ active }: { active: 'brands' | 'briefs' | 'leads' }) {
  return (
    <div className={styles.tabGroup} role="tablist" aria-label="Brands and briefs">
      <Link
        href={ROUTES.admin.brands}
        role="tab"
        aria-selected={active === 'brands'}
        className={styles.tab}
        data-active={active === 'brands'}
      >
        Brands
      </Link>
      <Link
        href={ROUTES.admin.briefs}
        role="tab"
        aria-selected={active === 'briefs'}
        className={styles.tab}
        data-active={active === 'briefs'}
      >
        Briefs
      </Link>
      <Link
        href={ROUTES.admin.leads}
        role="tab"
        aria-selected={active === 'leads'}
        className={styles.tab}
        data-active={active === 'leads'}
      >
        Leads
      </Link>
    </div>
  );
}
