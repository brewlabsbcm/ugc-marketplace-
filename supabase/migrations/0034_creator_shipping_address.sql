-- ============================================================================
-- Shipping address for creators who'll receive a physical product. Same
-- shape as 0024_creator_payout_details.sql (one row per creator, owning
-- creator + service role only), except admin DOES need this one — unlike
-- payment, which runs via the service role directly, shipping is something
-- admin actually arranges by hand, so they need to read the address (see
-- the "Address" tab added alongside this migration). Admin reads it the
-- same way it already reads creator_social_profiles/creator_sample_links
-- for the shortlist view: via the service-role client in application code,
-- not a second RLS policy here.
-- ============================================================================

create table creator_shipping_addresses (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null unique references creators (id) on delete cascade,

  recipient_name text not null check (length(trim(recipient_name)) between 2 and 80),
  phone text not null check (phone ~ '^\+?[0-9 ]{10,16}$'),
  address_line1 text not null check (length(trim(address_line1)) between 2 and 160),
  address_line2 text,
  city text not null check (length(trim(city)) between 2 and 80),
  state text not null check (length(trim(state)) between 2 and 80),
  pincode text not null check (pincode ~ '^[0-9]{6}$'),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table creator_shipping_addresses enable row level security;

create policy "creator manages own shipping address"
  on creator_shipping_addresses for all
  using (
    exists (select 1 from creators c where c.id = creator_id and c.auth_user_id = auth.uid())
  )
  with check (
    exists (select 1 from creators c where c.id = creator_id and c.auth_user_id = auth.uid())
  );

create function public.touch_shipping_address_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger creator_shipping_addresses_touch_updated_at
  before update on creator_shipping_addresses
  for each row execute function public.touch_shipping_address_updated_at();
