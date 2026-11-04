-- ============================================================================
-- 0046: security audit High findings, database side.
--
-- H-1  Open briefs were readable by anyone with the public key, with every
--      column: the brand's contact email (created_by), the brand's price
--      (max_budget, estimated_pay) and BCN's internal owner (owner_email).
-- H-2  A brand could save a javascript: link as a reference, straight
--      through the API, and it was rendered as a link for admin.
-- H-3  Rate limits lived in each serverless instance's memory, so they
--      reset across Vercel instances. This adds a shared counter.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- H-1a: Find work is for approved creators only. Same rule as 0032, plus:
-- signed in, and the caller is an approved creator. Anonymous visitors get
-- nothing.
-- ----------------------------------------------------------------------------

drop policy if exists "creator reads open briefs" on briefs;
create policy "creator reads open briefs"
  on briefs for select
  to authenticated
  using (
    open_for_applications = true
    and review_status = 'approved'
    and exists (select 1 from creators c where c.auth_user_id = auth.uid() and c.status = 'approved')
    and (
      not exists (select 1 from brief_target_categories btc where btc.brief_id = briefs.id)
      or exists (
        select 1
        from brief_target_categories btc
        join creator_categories cc on cc.category_id = btc.category_id
        join creators c on c.id = cc.creator_id
        where btc.brief_id = briefs.id and c.auth_user_id = auth.uid()
      )
    )
  );

-- ----------------------------------------------------------------------------
-- H-1b: no user session reads the brand's price, the brand's login email or
-- BCN's owner, whichever policy lets it see the row. Brands get their own
-- briefs through the server (service role, scoped to their brand), and
-- admin always uses the service role. Inserts and updates are unchanged.
--
-- A column added to briefs later is NOT readable by signed-in users until
-- it's added to this grant.
-- ----------------------------------------------------------------------------

revoke select on briefs from anon, authenticated;
grant select (
  id, brand_id, title, message, created_at, shared_at, open_for_applications, origin, review_status,
  deliverables, content_format, deadline, required_platform, creators_needed, videos_needed,
  product_needed, product_details, product_units, product_return, reference_links
) on briefs to authenticated;

-- ----------------------------------------------------------------------------
-- H-2: links people type in are http(s) only, whoever writes them.
-- ----------------------------------------------------------------------------

create or replace function public.only_http_urls(urls text[])
returns boolean
language sql
immutable
as $$
  select coalesce(bool_and(u ~* '^https?://'), true) from unnest(urls) as u;
$$;

alter table briefs
  add constraint briefs_reference_links_http check (public.only_http_urls(reference_links));

-- A creator's video is a link to it (scripts are text and stay as they are).
alter table deliverables
  add constraint deliverables_video_link_http check (type <> 'video' or content ~* '^https?://');

-- ----------------------------------------------------------------------------
-- H-3: one rate-limit counter for every instance. Fixed window per key
-- (e.g. "login:admin:<ip>"). Only the service role can call it; no policies,
-- so no user session can read or change the counters.
-- ----------------------------------------------------------------------------

create table rate_limit_hits (
  key text primary key,
  window_start timestamptz not null,
  count integer not null
);

alter table rate_limit_hits enable row level security;

create or replace function public.rate_limit_hit(p_key text, p_limit integer, p_window_seconds integer)
returns table (allowed boolean, retry_after_seconds integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  hit rate_limit_hits;
  window_length interval := make_interval(secs => p_window_seconds);
begin
  insert into rate_limit_hits as h (key, window_start, count)
  values (p_key, now(), 1)
  on conflict (key) do update set
    window_start = case when h.window_start + window_length <= now() then now() else h.window_start end,
    count = case when h.window_start + window_length <= now() then 1 else h.count + 1 end
  returning * into hit;

  -- Keep the table small: now and then, drop windows that ended a day ago.
  if random() < 0.01 then
    delete from rate_limit_hits where window_start < now() - interval '1 day';
  end if;

  return query select
    hit.count <= p_limit,
    case when hit.count <= p_limit then 0
         else greatest(0, ceil(extract(epoch from (hit.window_start + window_length - now()))))::integer end;
end;
$$;

revoke all on function public.rate_limit_hit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, integer, integer) to service_role;
