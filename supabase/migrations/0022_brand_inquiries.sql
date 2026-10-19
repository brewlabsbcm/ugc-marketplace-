-- ============================================================================
-- Brand-side "Contact us" on the landing page — a plain lead capture table
-- for an unauthenticated public form. RLS is enabled with deliberately no
-- policies at all: only the service-role client (the new submitBrandInquiry
-- server action) can read or write it, same "no self-serve, service role
-- only" shape brand creation already uses. No admin UI reads this table
-- yet — for now the lead is surfaced by email (see lib/emails/
-- brand-inquiry.ts), with this table as the durable record.
-- ============================================================================

create table brand_inquiries (
  id uuid primary key default gen_random_uuid(),
  company_name text not null check (length(trim(company_name)) between 1 and 200),
  contact_name text not null check (length(trim(contact_name)) between 1 and 200),
  email text not null check (length(trim(email)) between 3 and 200),
  phone text,
  message text not null check (length(trim(message)) between 1 and 4000),
  created_at timestamptz not null default now()
);

alter table brand_inquiries enable row level security;
