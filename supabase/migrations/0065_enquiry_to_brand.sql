-- ============================================================================
-- 0065: link an enquiry to the brand made from it.
-- Source: docs/BCN_PROTOTYPE_PROMPT.md ("Create brand from an enquiry fills
-- the form from the enquiry"). NOT APPLIED by the author; review, then apply
-- to staging first. Safe to run twice. Reverse: alter table leads drop column
-- converted_brand_id;
-- ============================================================================
alter table leads add column if not exists converted_brand_id uuid references brands (id) on delete set null;
create index if not exists leads_converted_brand_idx on leads (converted_brand_id) where converted_brand_id is not null;

-- Enquiries are read and written by the server only (service role). Say so
-- explicitly so a future policy cannot open them by accident.
alter table leads enable row level security;
revoke all on leads from anon, authenticated;
