import DataTable from '@/components/shared/DataTable';
import Button from '@/components/shared/Button';
import { briefColumns } from './BriefsList';
import type { BriefRow } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';
import styles from './admin.module.css';

/** One brand's briefs, with the same columns as the Briefs tab. A new one starts from a campaign. */
export default function BriefList({ brandId, briefs }: { brandId: string; briefs: BriefRow[] }) {
  return (
    <div>
      <div className={styles.sectionHead}>
        <p className={styles.sectionTitle}>
          {briefs.length} brief{briefs.length === 1 ? '' : 's'}
        </p>
        <Button href={`${ROUTES.admin.newCampaign}?brand=${brandId}`} size="small">
          New campaign
        </Button>
      </div>
      <div className={styles.tableScroll}>
        <DataTable columns={briefColumns(false)} rows={briefs} emptyLabel="No briefs yet." />
      </div>
    </div>
  );
}
