-- ============================================================================
-- 0044: creators BCN already works with, imported from its own sheets.
--
-- Every creator so far signed up through /join, so a row always had a login
-- (auth_user_id), an email, a phone, a city and a turnaround. The creators
-- in BCN's Creators Mastersheet mostly have only a name, an Instagram
-- handle and a follower count: no email, so no login can exist for them.
-- They go in as approved so admin can shortlist them, and these five
-- columns become optional. The checks on phone and city still apply
-- whenever a value is there.
--
-- A creator without auth_user_id can't sign in and is never emailed (the
-- app skips creator emails when email is null). RLS is unchanged: every
-- creator policy matches auth_user_id = auth.uid(), which a null never does.
--
-- `source` marks where an imported row came from, so the import can be
-- found, re-run safely, or removed.
-- ============================================================================

alter table creators
  alter column auth_user_id drop not null,
  alter column email drop not null,
  alter column phone drop not null,
  alter column city drop not null,
  alter column turnaround drop not null,
  add column source text check (source is null or length(source) <= 60);

create index creators_source_idx on creators (source) where source is not null;

-- ----------------------------------------------------------------------------
-- Payout details and shipping addresses BCN already collected for these
-- creators. Admin reads both on the creator's page (service role, server
-- side); RLS still gives each creator only their own row and nobody else.
--
-- Payout: many creators gave a UPI ID, few gave a PAN, and some only part of
-- their bank details. So upi_id is added, the bank fields and PAN become
-- optional, and a row needs at least a UPI ID or an account number + IFSC.
-- Each field's format check still applies whenever it's filled in. The
-- creator's own Payments form still asks for every bank field and PAN.
-- ----------------------------------------------------------------------------

alter table creator_payout_details
  add column upi_id text check (upi_id is null or upi_id ~ '^[A-Za-z0-9._-]{2,64}@[A-Za-z0-9]{2,64}$'),
  alter column account_holder_name drop not null,
  alter column bank_name drop not null,
  alter column account_number drop not null,
  alter column ifsc drop not null,
  alter column pan_number drop not null,
  add constraint creator_payout_details_has_a_method
    check (upi_id is not null or (account_number is not null and ifsc is not null));

-- Shipping address: some addresses in the sheet have no state or PIN code.
alter table creator_shipping_addresses
  alter column state drop not null,
  alter column pincode drop not null;

-- ----------------------------------------------------------------------------
-- Brands from the same sheet (ARKs, EZRA, Black Sand) come without a contact
-- email, so it becomes optional too. Brand emails are skipped when it's
-- null, and such a brand has no login until BCN adds one.
-- ----------------------------------------------------------------------------

alter table brands alter column contact_email drop not null;
