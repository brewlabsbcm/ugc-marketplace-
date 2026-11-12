import 'server-only';
import type { createAdminClient } from '@/lib/supabase/admin';
import { looksLike } from '@/lib/fileSniff';

/**
 * Files a brand attaches to its brief (migration 0043): product photos, a
 * mood board, a PDF. A private bucket only the server touches; callers
 * check the caller is the brand that owns the brief, or an admin.
 */

export const REFERENCES_BUCKET = 'brief-references';
export const MAX_REFERENCE_BYTES = 10 * 1024 * 1024;
export const MAX_REFERENCE_FILES = 5;

const TYPES: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
};

type Admin = ReturnType<typeof createAdminClient>;

export async function checkReferenceFile(
  file: FormDataEntryValue | null
): Promise<{ ok: true; file: File; ext: string } | { ok: false; message: string }> {
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: 'Choose a file to attach.' };
  if (file.size > MAX_REFERENCE_BYTES) return { ok: false, message: `${file.name} is over 10 MB.` };
  const ext = TYPES[file.type];
  if (!ext) return { ok: false, message: `${file.name}: attach a photo (JPG, PNG, WebP, HEIC) or a PDF.` };
  if (!(await looksLike(file, ext))) return { ok: false, message: `${file.name} doesn't look like a real ${ext.toUpperCase()} file.` };
  return { ok: true, file, ext };
}

export async function storeReferenceFile(admin: Admin, briefId: string, file: File, ext: string): Promise<string | null> {
  const path = `${briefId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await admin.storage
    .from(REFERENCES_BUCKET)
    .upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
  return error ? null : path;
}

/** A one-minute link to view a stored reference. */
export async function referenceDownloadUrl(admin: Admin, path: string): Promise<string | null> {
  const { data, error } = await admin.storage.from(REFERENCES_BUCKET).createSignedUrl(path, 60);
  return error ? null : data.signedUrl;
}
