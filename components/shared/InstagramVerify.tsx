import { ShieldCheck } from '@/components/ui/icons';
import InstagramStats from './InstagramStats';
import InstagramDisconnect from './InstagramDisconnect';
import type { InstagramSummary } from '@/lib/data/instagram';
import styles from './InstagramVerify.module.css';

const RESULT: Record<string, { tone: 'ok' | 'error'; text: string }> = {
  connected: { tone: 'ok', text: 'Instagram verified.' },
  denied: { tone: 'error', text: 'Instagram wasn’t connected. You can try again, or carry on without it.' },
  personal: {
    tone: 'error',
    text: 'That’s a personal Instagram account. Switch it to a Creator or Business account in Instagram’s settings (it’s free), then verify again.',
  },
  taken: { tone: 'error', text: 'That Instagram account is already verified on another creator profile. Write to brew@blackcoffee.media if it’s yours.' },
  expired: { tone: 'error', text: 'That took too long. Press Verify with Instagram again.' },
  error: { tone: 'error', text: 'Instagram didn’t answer. Try again in a minute.' },
  unavailable: { tone: 'error', text: 'Instagram verification isn’t switched on yet. Carry on without it.' },
};

/**
 * "Verify with Instagram": proves the creator owns the account and brings
 * in their real numbers, so they don't type follower counts. A plain link
 * (the sign-in happens on Instagram); `from` decides where they come back.
 */
export default function InstagramVerify({
  from,
  enabled,
  verified,
  result,
}: {
  from: 'apply' | 'profile';
  enabled: boolean;
  verified: InstagramSummary | null;
  /** ?instagram= on the page they came back to. */
  result?: string;
}) {
  const message = result ? RESULT[result] : undefined;
  if (!enabled && !verified) return null;

  return (
    <div className={styles.wrap}>
      {message && (
        <p className={message.tone === 'ok' ? styles.ok : styles.error} role={message.tone === 'ok' ? 'status' : 'alert'}>
          {message.text}
        </p>
      )}
      {verified ? (
        <>
          <InstagramStats data={verified} />
          <div className={styles.links}>
            {enabled && (
              <a href={`/api/instagram/connect?from=${from}`} className={styles.again}>
                Verify a different account
              </a>
            )}
            {from === 'profile' && <InstagramDisconnect />}
          </div>
        </>
      ) : (
        <div className={styles.cta}>
          <div>
            <p className={styles.title}>Verify your Instagram</p>
            <p className={styles.text}>
              Confirm it’s your account and bring in your followers, reach and audience, so brands see real numbers. Takes a
              minute; works with Creator and Business accounts.
            </p>
          </div>
          <a href={`/api/instagram/connect?from=${from}`} className={styles.button}>
            <ShieldCheck size={16} aria-hidden="true" /> Verify with Instagram
          </a>
        </div>
      )}
    </div>
  );
}
