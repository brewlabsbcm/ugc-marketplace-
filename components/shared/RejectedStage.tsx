import Link from 'next/link';
import { signOut } from '@/app/actions/auth';
import { ROUTES } from '@/lib/routes';
import styles from './PendingStage.module.css';

/**
 * Same "no dashboard chrome at all" treatment as PendingStage. Covers two
 * different real situations with one screen: admin rejected the
 * application, or the creator deactivated their own account (Settings
 * reuses the same `rejected` status rather than adding a second one — see
 * app/actions/creator-settings.ts) — the copy stays neutral so it's never
 * wrong for either case.
 */
export default function RejectedStage() {
  return (
    <div className={styles.stage}>
      <div className={styles.top}>
        <Link href={ROUTES.home} className={styles.brand}>
          blackcoffee<span>.</span>
        </Link>
        <form action={signOut}>
          <button type="submit" className={styles.logout}>
            Log out
          </button>
        </form>
      </div>

      <div className={styles.head}>
        <p className={styles.big}>Account inactive.</p>
        <p className={styles.sub}>Reach out to the team if you think this isn&rsquo;t right.</p>
      </div>

      <div className={styles.toy} />
    </div>
  );
}
