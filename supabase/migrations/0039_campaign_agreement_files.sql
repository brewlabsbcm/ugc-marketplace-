-- Campaign agreements become real files instead of a click-to-sign button.
--
-- BCN uploads the agreement PDF for a creator on a brief; the creator
-- downloads it, signs it, and uploads the signed copy; BCN accepts it
-- (which is what stamps mou_received_at and unlocks the script) or asks
-- for a new upload with a note.
--
-- Files live in a private Storage bucket with no access policies at all:
-- nothing reads or writes it except the server, through the service role,
-- after checking that the caller is an admin or the creator on that row
-- (app/actions/agreement-files.ts, app/api/agreements/...). Downloads are
-- short-lived signed URLs.

alter table brief_creators
  add column if not exists mou_file_path text,
  add column if not exists signed_mou_path text,
  add column if not exists signed_mou_uploaded_at timestamptz,
  add column if not exists signed_mou_feedback text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'agreements',
  'agreements',
  false,
  10485760,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
on conflict (id) do nothing;
