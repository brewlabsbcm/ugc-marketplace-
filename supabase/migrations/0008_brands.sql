-- ============================================================================
-- Brands, and Briefs scoped to a brand. Replaces the old share-link Briefs
-- model entirely (see the 2026-09-01 entries in DECISIONS.md — the old
-- briefs/brief_creators existed for six days and never left draft in
-- production). Brands are real accounts on Supabase Auth, the same
-- infrastructure creators use, signing in with a password admin sets rather
-- than a magic link — not built like admin (env-var credentials, a custom
-- session cookie), because a brand is a dynamic, admin-created, potentially-
-- many row, exactly like a creator, not a fixed pair like the two admins.
--
-- A Brief is the named, titled thing admin creates for a brand — "Diwali
-- Campaign", a message, a shortlist. A brand can have several over time.
-- There is no publish step and no share link: a brief is visible in its
-- brand's dashboard the moment it exists, gated by the brand's own RLS-
-- scoped Supabase session, not by anyone having a URL.
-- ============================================================================

drop table if exists brief_creators;
drop table if exists briefs;
drop type if exists brief_status;

create type brand_status as enum ('active', 'inactive');
create type brief_decision as enum ('pending', 'accepted', 'rejected');

create table brands (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users (id) on delete set null,

  name text not null check (length(trim(name)) between 2 and 120),
  contact_email text not null check (contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  contact_phone text,

  status brand_status not null default 'active',

  created_at timestamptz not null default now()
);

create table briefs (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references brands (id) on delete cascade,

  title text not null check (length(trim(title)) between 2 and 120),
  message text not null default '' check (length(message) <= 4000),

  -- Admin email, not a uuid FK to auth.users — admins don't have a row
  -- there (lib/admin/session.ts). Same shape admin_notes.author got wrong
  -- and briefs itself got wrong the first time; right from the start here.
  created_by text not null,

  created_at timestamptz not null default now()
);

create table brief_creators (
  brief_id uuid not null references briefs (id) on delete cascade,
  creator_id uuid not null references creators (id) on delete cascade,

  decision brief_decision not null default 'pending',

  created_at timestamptz not null default now(),
  decided_at timestamptz,

  primary key (brief_id, creator_id)
);

alter table brands enable row level security;
alter table briefs enable row level security;
alter table brief_creators enable row level security;

-- A brand reads its own record only. Nothing writes to `brands` under a
-- brand's own session — admin sets name/contact/status, service role only.
create policy "brand reads own record"
  on brands for select
  using (auth_user_id = auth.uid());

create policy "admins manage brands"
  on brands for all
  using (public.is_admin() or auth.role() = 'service_role')
  with check (public.is_admin() or auth.role() = 'service_role');

-- A brand reads only briefs that belong to it.
create policy "brand reads own briefs"
  on briefs for select
  using (exists (select 1 from brands where brands.id = briefs.brand_id and brands.auth_user_id = auth.uid()));

create policy "admins manage briefs"
  on briefs for all
  using (public.is_admin() or auth.role() = 'service_role')
  with check (public.is_admin() or auth.role() = 'service_role');

-- A brand reads and updates the decision on its own briefs' shortlists. It
-- cannot insert or delete rows, and brief_creators_guard below stops it
-- changing anything but `decision` even on a row it can see — admin is the
-- only one who shortlists a creator to a brief in the first place.
create policy "brand reads own brief shortlists"
  on brief_creators for select
  using (
    exists (
      select 1 from briefs
      join brands on brands.id = briefs.brand_id
      where briefs.id = brief_creators.brief_id and brands.auth_user_id = auth.uid()
    )
  );

create policy "brand updates own decisions"
  on brief_creators for update
  using (
    exists (
      select 1 from briefs
      join brands on brands.id = briefs.brand_id
      where briefs.id = brief_creators.brief_id and brands.auth_user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from briefs
      join brands on brands.id = briefs.brand_id
      where briefs.id = brief_creators.brief_id and brands.auth_user_id = auth.uid()
    )
  );

create policy "admins manage brief shortlists"
  on brief_creators for all
  using (public.is_admin() or auth.role() = 'service_role')
  with check (public.is_admin() or auth.role() = 'service_role');

create function public.guard_brief_creator_reassignment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_admin() or auth.role() = 'service_role' then
    return new;
  end if;

  if new.brief_id is distinct from old.brief_id or new.creator_id is distinct from old.creator_id then
    raise exception 'a brand cannot reassign a shortlist entry, only decide on it';
  end if;

  return new;
end;
$$;

create trigger brief_creators_guard
  before update on brief_creators
  for each row execute function public.guard_brief_creator_reassignment();

create function public.stamp_brief_decision()
returns trigger
language plpgsql
as $$
begin
  if new.decision is distinct from old.decision then
    new.decided_at := now();
  end if;
  return new;
end;
$$;

create trigger brief_creators_stamp
  before update on brief_creators
  for each row execute function public.stamp_brief_decision();
