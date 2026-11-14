'use client';

import { ChevronDown } from 'lucide-react';
import MessageThread from '@/components/shared/MessageThread';
import { sendCreatorMessage } from '@/app/actions/creator-messages';
import type { CreatorMessage } from '@/lib/data/creatorMessages';
import styles from './creator.module.css';

/** The creator's conversation with BCN about one campaign. The brand never
 *  sees it. Open by default when BCN wrote last. */
export default function CampaignMessages({
  briefId,
  messages,
  available,
}: {
  briefId: string;
  messages: CreatorMessage[];
  available: boolean;
}) {
  const last = messages[messages.length - 1];
  const waiting = last?.author === 'bcn';
  return (
    <details className={styles.messages} open={waiting}>
      <summary className={styles.messagesSummary}>
        Messages with BCN{messages.length > 0 ? ` (${messages.length})` : ''}
        {waiting && <span className={styles.messagesNew}>New reply</span>}
        <ChevronDown size={16} aria-hidden="true" className={styles.messagesChevron} />
      </summary>
      <MessageThread
        messages={messages.map((m) => ({ id: m.id, mine: m.author === 'creator', who: m.author === 'bcn' ? 'BCN' : 'You', body: m.body, at: m.at }))}
        onSend={(body) => sendCreatorMessage(briefId, body)}
        placeholder="Ask BCN about this campaign"
        sendLabel="Send to BCN"
        emptyText="Questions about the brief, the product or payment? Write to BCN here. The brand doesn’t see these messages."
        unavailable={available ? undefined : 'Messages aren’t switched on yet. Write to brew@blackcoffee.media instead.'}
      />
    </details>
  );
}
