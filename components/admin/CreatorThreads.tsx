'use client';

import { useState, useTransition } from 'react';
import MessageThread from '@/components/shared/MessageThread';
import Button from '@/components/shared/Button';
import { markCreatorThreadRead, replyToCreator } from '@/app/actions/creator-messages';
import type { CreatorMessage } from '@/lib/data/creatorMessages';
import { toast } from '@/lib/toast';
import styles from './admin.module.css';

/**
 * BCN's conversations with the creators on one campaign. The brand never
 * sees these. Unread threads come first; replying marks them read and
 * emails the creator that there's a message waiting.
 */
export default function CreatorThreads({
  briefId,
  brandId,
  creators,
  byCreator,
  available,
}: {
  briefId: string;
  brandId: string;
  creators: { id: string; name: string }[];
  byCreator: Record<string, CreatorMessage[]>;
  available: boolean;
}) {
  const [startWith, setStartWith] = useState('');
  const [isPending, startTransition] = useTransition();

  if (!available) {
    return <p className={styles.muted}>Creator messages need migration 0053. Apply it in the Supabase SQL Editor to switch them on.</p>;
  }

  const unread = (id: string) => (byCreator[id] ?? []).filter((m) => m.author === 'creator' && !m.readAt).length;
  const withThreads = creators
    .filter((c) => (byCreator[c.id]?.length ?? 0) > 0 || c.id === startWith)
    .sort((a, b) => unread(b.id) - unread(a.id));
  const withoutThreads = creators.filter((c) => !(byCreator[c.id]?.length ?? 0) && c.id !== startWith);

  return (
    <div className={styles.stack}>
      {withThreads.length === 0 && (
        <p className={styles.muted}>No messages with creators on this campaign yet. Creators can write to BCN from their campaign card.</p>
      )}
      {withThreads.map((c) => (
        <section key={c.id} className={styles.card}>
          <div className={styles.sectionHead}>
            <p className={styles.cardTitle}>
              {c.name}
              {unread(c.id) > 0 && <span className={styles.tabBadge}>{unread(c.id)} new</span>}
            </p>
            {unread(c.id) > 0 && (
              <Button
                variant="ghost"
                size="small"
                disabled={isPending}
                onClick={() => startTransition(async () => void (await toast.action(() => markCreatorThreadRead(briefId, c.id))))}
              >
                Mark as read
              </Button>
            )}
          </div>
          <MessageThread
            messages={(byCreator[c.id] ?? []).map((m) => ({
              id: m.id,
              mine: m.author === 'bcn',
              who: m.author === 'bcn' ? 'BCN' : c.name,
              body: m.body,
              at: m.at,
            }))}
            onSend={(body) => replyToCreator(briefId, c.id, brandId, body)}
            placeholder={`Write to ${c.name}`}
            sendLabel={`Send to ${c.name.split(' ')[0]}`}
            emptyText={`Start a conversation with ${c.name}. They’ll get an email saying there’s a message.`}
          />
        </section>
      ))}
      {withoutThreads.length > 0 && (
        <label className={styles.filterBar}>
          <span className={styles.filterLabel}>Message a creator on this campaign</span>
          <select className={styles.filterSelect} value="" onChange={(e) => setStartWith(e.target.value)}>
            <option value="">Choose a creator</option>
            {withoutThreads.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
