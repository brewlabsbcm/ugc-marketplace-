'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import LandingRoot from '@/components/home/LandingRoot';
import ThemeToggle from '@/components/home/ThemeToggle';
import Wordmark from '@/components/home/Wordmark';
import Button from '@/components/shared/Button';
import { acceptAgreement } from '@/app/actions/agreement';
import { useConfirm } from '@/components/shared/useConfirm';
import { toast } from '@/lib/toast';
import { signOut } from '@/app/actions/auth';
import { AGREEMENT_PREAMBLE, AGREEMENT_SECTIONS, type AgreementBlock } from '@/lib/agreement';
import { ROUTES } from '@/lib/routes';
import legalStyles from '@/components/shared/LegalPage.module.css';
import styles from './AgreementGate.module.css';

function Block({ block }: { block: AgreementBlock }) {
  if (block.type === 'ul') {
    return (
      <ul>
        {block.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    );
  }
  return <p>{block.text}</p>;
}

/** Full-page gate rendered instead of any creator dashboard content until
 *  the current agreement version is accepted — see app/creator/agreement/page.tsx
 *  and the guard added to dashboard/briefs/profile/settings. */
export default function AgreementGate({ version }: { version: number }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();
  const [error, setError] = useState('');
  const [disagreed, setDisagreed] = useState(false);

  const handleAgree = () => {
    setError('');
    startTransition(async () => {
      let result;
      try {
        result = await acceptAgreement();
      } catch {
        setError('We couldn’t reach the server. Check your connection and press Agree again.');
        return;
      }
      if (!result.ok) setError(result.message);
      else {
        toast.success('Agreement accepted', 'Welcome to blackcoffee network.');
        router.push(ROUTES.creator.dashboard);
      }
    });
  };

  return (
    <LandingRoot>
      <div className={legalStyles.page}>
        <div className={`${legalStyles.top} ${styles.top}`}>
          <Link href={ROUTES.home} className={legalStyles.brand} aria-label="blackcoffee network, home">
            <Wordmark />
          </Link>
          <ThemeToggle />
        </div>

        <div className={`${legalStyles.body} ${legalStyles.bodySingle}`}>
          <h1 className={legalStyles.title}>Creator agreement</h1>
          <p className={legalStyles.updated}>Version {version} &middot; blackcoffee network</p>

          {AGREEMENT_PREAMBLE.map((block, i) => (
            <Block key={i} block={block} />
          ))}

          {AGREEMENT_SECTIONS.map((section) => (
            <div key={section.heading}>
              <h2>{section.heading}</h2>
              {section.blocks.map((block, i) => (
                <Block key={i} block={block} />
              ))}
            </div>
          ))}

          {error && <p className={styles.error}>{error}</p>}

          {disagreed ? (
            <div className={styles.disagreedNotice}>
              <p>You need to accept the agreement to continue using the creator platform.</p>
              <form action={signOut}>
                <button type="submit" className={styles.logoutLink}>
                  Log out instead
                </button>
              </form>
            </div>
          ) : (
            <div className={styles.actions}>
              <Button variant="ghost" onClick={() => setDisagreed(true)} disabled={isPending}>
                Disagree
              </Button>
              <Button
                variant="primary"
                onClick={() =>
                  confirm(
                    {
                      title: `Agree to the Creator Agreement (version ${version})?`,
                      message: 'Your acceptance is recorded with today\'s date, and it applies to every campaign you take on through BCN.',
                      confirmLabel: 'I agree',
                    },
                    handleAgree
                  )
                }
                disabled={isPending}
              >
                {isPending ? 'Recording…' : 'Agree & continue'}
              </Button>
            </div>
          )}
          {confirmDialog}
        </div>
      </div>
    </LandingRoot>
  );
}
