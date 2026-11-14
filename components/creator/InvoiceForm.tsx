'use client';

import { useRef, useState, useTransition } from 'react';
import { Paperclip } from 'lucide-react';
import Button from '@/components/shared/Button';
import { submitInvoice } from '@/app/actions/invoice';
import { toast } from '@/lib/toast';
import styles from './creator.module.css';

/** Sending an invoice for one campaign: a PDF or photo, or a link to it. */
export default function InvoiceForm({ briefId, replacing }: { briefId: string; replacing?: boolean }) {
  const [mode, setMode] = useState<'file' | 'link'>('file');
  const [link, setLink] = useState('');
  const [fileName, setFileName] = useState('');
  const [isPending, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const send = () => {
    const data = new FormData();
    data.set('briefId', briefId);
    if (mode === 'file' && fileRef.current?.files?.[0]) data.set('file', fileRef.current.files[0]);
    if (mode === 'link') data.set('link', link);
    startTransition(async () => {
      const result = await toast.action(() => submitInvoice(data));
      if (result?.ok) {
        setLink('');
        setFileName('');
        if (fileRef.current) fileRef.current.value = '';
      }
    });
  };

  const ready = mode === 'file' ? Boolean(fileName) : link.trim().length > 0;

  return (
    <div className={styles.invoiceForm}>
      <div className={styles.invoiceModes} role="radiogroup" aria-label="How to send it">
        <button type="button" role="radio" aria-checked={mode === 'file'} className={styles.invoiceMode} onClick={() => setMode('file')}>
          Upload a file
        </button>
        <button type="button" role="radio" aria-checked={mode === 'link'} className={styles.invoiceMode} onClick={() => setMode('link')}>
          Paste a link
        </button>
      </div>
      {mode === 'file' ? (
        <label className={styles.filePick}>
          <Paperclip size={16} aria-hidden="true" />
          <span>{fileName || 'Choose a PDF or photo (up to 10 MB)'}</span>
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp,image/heic"
            onChange={(e) => setFileName(e.target.files?.[0]?.name ?? '')}
          />
        </label>
      ) : (
        <label className={styles.invoiceLink}>
          <span className={styles.invoiceLinkLabel}>Link to your invoice (Drive, Dropbox)</span>
          <input type="url" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} className={styles.textInput} />
        </label>
      )}
      <div>
        <Button size="small" onClick={send} disabled={!ready || isPending}>
          {isPending ? 'Sending' : replacing ? 'Send a new invoice' : 'Send invoice'}
        </Button>
      </div>
    </div>
  );
}
