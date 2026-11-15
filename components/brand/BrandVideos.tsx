'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import { addBrandVideoComment } from '@/app/actions/video-comments';
import { VideoInPlace } from './BrandApprovals';
import { safeHref } from '@/lib/safeUrl';
import { formatDate } from '@/lib/utils';
import { toast } from '@/lib/toast';
import type { BrandVideoView, BrandVideoStatus } from '@/lib/data/videos';
import styles from './brand.module.css';

const STATUS: Record<BrandVideoStatus, { tone: 'info' | 'warning' | 'success'; label: string }> = {
  with_bcn: { tone: 'info', label: 'BCN is checking it' },
  changes: { tone: 'warning', label: 'BCN asked for changes' },
  approved: { tone: 'success', label: 'Approved by BCN' },
};

function VideoCard({ video }: { video: BrandVideoView }) {
  const router = useRouter();
  const [body, setBody] = useState('');
  const [isPending, startTransition] = useTransition();
  const status = STATUS[video.status];

  const send = () =>
    startTransition(async () => {
      const result = await toast.action(() => addBrandVideoComment(video.id, body));
      if (result?.ok) {
        setBody('');
        router.refresh();
      }
    });

  return (
    <li className={styles.videoCard}>
      <div className={styles.approvalHead}>
        <span className={styles.name}>
          {video.creatorName}
          {video.slot > 1 ? ` · Video ${video.slot}` : ''}
        </span>
        <StatusPill status={video.status} tone={status.tone} label={status.label} />
      </div>
      <p className={styles.meta}>Sent {formatDate(video.submittedAt)}</p>
      <VideoInPlace url={video.link} />
      {safeHref(video.link) && (
        <a href={safeHref(video.link)} target="_blank" rel="noopener noreferrer" className={styles.link}>
          Open the video &rarr;
        </a>
      )}

      <div className={styles.commentBox}>
        <p className={styles.sectionTitle}>Comments</p>
        {video.comments.length === 0 ? (
          <p className={styles.meta}>No comments yet.</p>
        ) : (
          <ul className={styles.commentList}>
            {video.comments.map((c) => (
              <li key={c.id}>
                <span className={styles.commentWho}>
                  {c.author === 'bcn' ? 'BCN' : c.author_name} · {formatDate(c.created_at)}
                </span>
                <span className={styles.commentBody}>{c.body}</span>
              </li>
            ))}
          </ul>
        )}
        <textarea
          className={styles.textarea}
          rows={2}
          maxLength={1000}
          placeholder="Add a comment on this video. BCN passes it to the creator."
          value={body}
          onChange={(e) => setBody(e.target.value)}
          disabled={isPending}
          aria-label={`Comment on ${video.creatorName}'s video`}
        />
        <div className={styles.actions}>
          <Button variant="secondary" size="small" disabled={isPending || !body.trim()} onClick={send}>
            {isPending ? 'Sending' : 'Add comment'}
          </Button>
        </div>
      </div>
    </li>
  );
}

/**
 * A brief's videos for the brand, the moment they're submitted. The brand
 * watches and comments; BCN approves (and tells the creator).
 */
export default function BrandVideos({ videos }: { videos: BrandVideoView[] }) {
  if (videos.length === 0) {
    return <p className={styles.empty}>Videos show here as soon as a creator sends one. You can watch it and leave comments; BCN checks and approves it.</p>;
  }
  return (
    <ul className={styles.videoList}>
      {videos.map((v) => (
        <VideoCard key={v.id} video={v} />
      ))}
    </ul>
  );
}
