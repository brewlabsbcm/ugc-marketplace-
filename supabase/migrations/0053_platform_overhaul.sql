-- ============================================================================
-- 0053: platform overhaul (2026-11-13). Additive only: nothing is dropped or
-- renamed, so the site keeps working before and after it runs, and the code
-- that uses it falls back until it has.
--
--   option_items       Languages and equipment, editable in Admin, Settings,
--                      Lists (categories and content styles already are).
--   creator_messages   A thread between BCN and a creator on each campaign.
--                      Separate from brief_messages, which the brand reads.
--   creators.left_at   When a creator closed their own account. They keep
--                      status 'rejected' (no login, no writes) and this tells
--                      admin they left rather than were turned down.
--
-- Safe to run more than once.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Option lists
-- ---------------------------------------------------------------------------
create table if not exists option_items (
  id uuid primary key default gen_random_uuid(),
  list text not null check (list in ('language', 'equipment')),
  value text not null check (length(trim(value)) between 1 and 60),
  label text not null check (length(trim(label)) between 1 and 80),
  rtl boolean not null default false,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (list, value)
);

alter table option_items enable row level security;

drop policy if exists "option items are world readable" on option_items;
create policy "option items are world readable"
  on option_items for select
  using (true);

-- Writes: the service role only (admin is not a Supabase login).

insert into option_items (list, value, label, rtl, sort_order) values
  ('language', 'hindi', 'हिंदी', false, 10),
  ('language', 'english', 'English', false, 20),
  ('language', 'tamil', 'தமிழ்', false, 30),
  ('language', 'telugu', 'తెలుగు', false, 40),
  ('language', 'marathi', 'मराठी', false, 50),
  ('language', 'bengali', 'বাংলা', false, 60),
  ('language', 'gujarati', 'ગુજરાતી', false, 70),
  ('language', 'malayalam', 'മലയാളം', false, 80),
  ('language', 'punjabi', 'ਪੰਜਾਬੀ', false, 90),
  ('language', 'kannada', 'ಕನ್ನಡ', false, 100),
  ('language', 'urdu', 'اردو', true, 110),
  ('language', 'konkani', 'कोंकणी', false, 120),
  ('language', 'odia', 'ଓଡ଼ିଆ', false, 130),
  ('language', 'assamese', 'অসমীয়া', false, 140),
  ('equipment', 'smartphone_high_fps', 'Smartphone (high frame rate)', false, 10),
  ('equipment', 'lapel_mic', 'Lapel or wireless microphone', false, 20),
  ('equipment', 'ring_light', 'Ring light or softbox', false, 30),
  ('equipment', 'camera_setup', 'Mirrorless or DSLR camera', false, 40)
on conflict (list, value) do nothing;

-- ---------------------------------------------------------------------------
-- Creator <-> BCN messages, per campaign
-- ---------------------------------------------------------------------------
create table if not exists creator_messages (
  id uuid primary key default gen_random_uuid(),
  brief_id uuid not null references briefs (id) on delete cascade,
  creator_id uuid not null references creators (id) on delete cascade,
  author text not null check (author in ('bcn', 'creator')),
  author_email text,
  body text not null check (length(trim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  -- When BCN read a creator's message (null: unread, shown in Inbox).
  read_at timestamptz
);

create index if not exists creator_messages_thread_idx on creator_messages (brief_id, creator_id, created_at);
create index if not exists creator_messages_unread_idx on creator_messages (created_at) where author = 'creator' and read_at is null;

alter table creator_messages enable row level security;

drop policy if exists "creator reads own messages" on creator_messages;
create policy "creator reads own messages"
  on creator_messages for select
  using (
    exists (select 1 from creators c where c.id = creator_messages.creator_id and c.auth_user_id = auth.uid())
  );

-- A creator writes only as themselves, only while approved, and only on a
-- campaign they are on.
drop policy if exists "creator writes on own campaign threads" on creator_messages;
create policy "creator writes on own campaign threads"
  on creator_messages for insert
  with check (
    author = 'creator'
    and read_at is null
    and exists (
      select 1
      from creators c
      join brief_creators bc on bc.creator_id = c.id
      where c.id = creator_messages.creator_id
        and c.auth_user_id = auth.uid()
        and c.status = 'approved'
        and bc.brief_id = creator_messages.brief_id
    )
  );

-- ---------------------------------------------------------------------------
-- Creators who left
-- ---------------------------------------------------------------------------
alter table creators add column if not exists left_at timestamptz;
