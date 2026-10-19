'use client';

import { useState, useTransition } from 'react';
import { saveProfile } from '@/app/actions/profile';
import { SHOOT_CAPACITIES, type CreatorProfile } from '@/lib/schemas/creator';
import type { ShootCapacity } from '@/lib/types';
import styles from './AvailabilityForm.module.css';
import creatorStyles from './creator.module.css';

const AVAILABLE = 'Available';
const NOT_AVAILABLE = 'Not available';

/** Toggles only `availability` (and, when available, `shootCapacity`) on the
 *  shared profile object, then calls the same saveProfile() the full
 *  Profile page uses — everything else on `profile` is sent back unchanged.
 *  Anything already stored in `availability` from the old free-text version
 *  of this field reads as "Available" unless it's literally "Not
 *  available" — no migration needed to switch. */
export default function AvailabilityForm({ profile }: { profile: CreatorProfile }) {
  const [status, setStatus] = useState(profile.availability === NOT_AVAILABLE ? NOT_AVAILABLE : AVAILABLE);
  const [capacity, setCapacity] = useState<ShootCapacity | null>(profile.shootCapacity);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const save = (nextStatus: string, nextCapacity: ShootCapacity | null) => {
    const previousStatus = status;
    const previousCapacity = capacity;
    setStatus(nextStatus);
    setCapacity(nextCapacity);
    setMessage(null);
    startTransition(async () => {
      const result = await saveProfile({ ...profile, availability: nextStatus, shootCapacity: nextCapacity });
      if (!result.ok) {
        setStatus(previousStatus);
        setCapacity(previousCapacity);
        setMessage({ ok: false, text: result.message });
      }
    });
  };

  const setAvailability = (next: string) => {
    if (next === status || isPending) return;
    // Not available and a shoot count don't make sense together — clearing
    // capacity here matches what saveProfile forces server-side either way.
    save(next, next === NOT_AVAILABLE ? null : capacity);
  };

  const setShootCapacity = (next: ShootCapacity) => {
    if (next === capacity || isPending) return;
    save(status, next);
  };

  return (
    <div>
      <p className={styles.label}>What&rsquo;s your current availability?</p>

      <div className={styles.toggleGroup} role="group" aria-label="Availability">
        <button
          type="button"
          className={styles.toggleOption}
          data-tone="available"
          data-active={status === AVAILABLE}
          aria-pressed={status === AVAILABLE}
          onClick={() => setAvailability(AVAILABLE)}
          disabled={isPending}
        >
          Available
        </button>
        <button
          type="button"
          className={styles.toggleOption}
          data-tone="unavailable"
          data-active={status === NOT_AVAILABLE}
          aria-pressed={status === NOT_AVAILABLE}
          onClick={() => setAvailability(NOT_AVAILABLE)}
          disabled={isPending}
        >
          Not available
        </button>
      </div>

      {status === AVAILABLE && (
        <div style={{ marginTop: '1.4rem' }}>
          <p className={styles.label}>How many shoots can you take on this month?</p>
          <div className={styles.chipGroup} role="group" aria-label="Shoot capacity">
            {SHOOT_CAPACITIES.map((option) => (
              <button
                key={option}
                type="button"
                className={styles.chip}
                data-active={capacity === option}
                aria-pressed={capacity === option}
                onClick={() => setShootCapacity(option)}
                disabled={isPending}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
      )}

      {message && (
        <p className={creatorStyles.authNoteError} style={{ marginTop: '0.9rem' }}>
          {message.text}
        </p>
      )}
    </div>
  );
}
