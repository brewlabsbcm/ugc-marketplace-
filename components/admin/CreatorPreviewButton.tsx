'use client';

import { useState } from 'react';
import Button from '@/components/shared/Button';
import CreatorPreview from './CreatorPreview';
import type { CreatorRow } from '@/lib/data/admin';

/** Opens the creator's profile and sample work in the side panel. */
export default function CreatorPreviewButton({ creator }: { creator: CreatorRow }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" size="small" onClick={() => setOpen(true)}>
        Preview profile and work
      </Button>
      {open && <CreatorPreview creator={creator} onClose={() => setOpen(false)} />}
    </>
  );
}
