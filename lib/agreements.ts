import 'server-only';
import type { createAdminClient } from '@/lib/supabase/admin';
import type { AgreementKind } from '@/lib/agreementLinks';
import { looksLike } from '@/lib/fileSniff';

/**
 * Campaign agreement files (migration 0039): BCN's agreement PDF and the
 * creator's signed copy, in a private bucket only the server touches.
 * Callers check who is asking before calling anything here.
 */

export const AGREEMENTS_BUCKET = 'agreements';
export const MAX_AGREEMENT_BYTES = 10 * 1024 * 1024;

/** What BCN may upload as the agreement: a PDF. */
const AGREEMENT_TYPES: Record<string, string> = { 'application/pdf': 'pdf' };

/** What a creator may send back: a PDF, or photos of the signed pages from
 *  a phone. */
const SIGNED_TYPES: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
};


type Admin = ReturnType<typeof createAdminClient>;

/** A file from a form, checked: present, small enough, an allowed type. */
export async function checkAgreementFile(
  file: FormDataEntryValue | null,
  kind: AgreementKind
): Promise<{ ok: true; file: File; ext: string } | { ok: false; message: string }> {
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: 'Choose a file to upload.' };
  if (file.size > MAX_AGREEMENT_BYTES) return { ok: false, message: 'That file is over 10 MB. Try a smaller scan.' };
  const ext = (kind === 'agreement' ? AGREEMENT_TYPES : SIGNED_TYPES)[file.type];
  if (!ext) {
    return {
      ok: false,
      message: kind === 'agreement' ? 'Upload the agreement as a PDF.' : 'Upload a PDF or a photo (JPG, PNG, HEIC).',
    };
  }
  if (!(await looksLike(file, ext))) return { ok: false, message: `${file.name} doesn't look like a real ${ext.toUpperCase()} file.` };
  return { ok: true, file, ext };
}

/** Stores a file under the brief and creator it belongs to. A new name
 *  every time, so an earlier upload is never overwritten. */
export async function storeAgreementFile(
  admin: Admin,
  briefId: string,
  creatorId: string,
  kind: AgreementKind,
  file: File,
  ext: string
): Promise<string | null> {
  const path = `${briefId}/${creatorId}/${kind}-${Date.now()}.${ext}`;
  const { error } = await admin.storage
    .from(AGREEMENTS_BUCKET)
    .upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
  return error ? null : path;
}

/** A one-minute download link for a stored file. */
export async function agreementDownloadUrl(admin: Admin, path: string): Promise<string | null> {
  const { data, error } = await admin.storage.from(AGREEMENTS_BUCKET).createSignedUrl(path, 60);
  return error ? null : data.signedUrl;
}
