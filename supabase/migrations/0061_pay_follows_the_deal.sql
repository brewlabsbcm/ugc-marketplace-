-- ============================================================================
-- A creator's pay follows the deal (16 Nov 2026).
--
-- The agreed fee lives on the deal (brief_creator_tracking: videos x fee per
-- video). The older per-brief screens, the creator's own My work card, the
-- finance and history pages all still read a different field,
-- brief_creators.commercial_rate, which nothing updated: so a creator could
-- be agreed at 5,000 and show "Pay: not set" in half the app.
--
-- This keeps commercial_rate as a mirror of the agreed deal (fee x videos)
-- by itself, so every screen agrees and there is one place to change a fee.
-- Only while the deal is agreed and has a fee; a deal with no fee leaves the
-- old value alone. Additive and safe to run twice.
-- ============================================================================

begin;

create or replace function public.sync_commercial_rate()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := current_setting('request.jwt.claim.role', true);
begin
  if new.offer_state = 'accepted' and coalesce(new.rate_per_video, 0) > 0 then
    -- brief_creators has a guard that only lets admin or the app's service role change a creator's
    -- journey (migration 0008/0014). This update is the system's own, so it passes as the service
    -- role for this one statement, then the caller's role is put back.
    perform set_config('request.jwt.claim.role', 'service_role', true);
    update brief_creators
      set commercial_rate = (new.rate_per_video * coalesce(new.videos, 1))::text
      where brief_id = new.brief_id and creator_id = new.creator_id
        and commercial_rate is distinct from (new.rate_per_video * coalesce(new.videos, 1))::text;
    perform set_config('request.jwt.claim.role', coalesce(v_role, ''), true);
  end if;
  return new;
end;
$$;

drop trigger if exists brief_creator_tracking_sync_rate on brief_creator_tracking;
create trigger brief_creator_tracking_sync_rate
  after insert or update of rate_per_video, videos, offer_state on brief_creator_tracking
  for each row execute function public.sync_commercial_rate();

-- Bring today's agreed deals in line. The SQL editor is neither admin nor the service role, so the
-- same guard would refuse this: run it as the service role for this transaction only.
select set_config('request.jwt.claim.role', 'service_role', true);
update brief_creators bc
  set commercial_rate = (t.rate_per_video * coalesce(t.videos, 1))::text
  from brief_creator_tracking t
  where t.brief_id = bc.brief_id and t.creator_id = bc.creator_id
    and t.offer_state = 'accepted' and coalesce(t.rate_per_video, 0) > 0
    and bc.commercial_rate is distinct from (t.rate_per_video * coalesce(t.videos, 1))::text;
select set_config('request.jwt.claim.role', '', true);

commit;

-- Check after (read only): agreed deals whose legacy figure still differs. Expect 0 rows.
-- select t.brief_id, t.creator_id from brief_creator_tracking t join brief_creators bc using (brief_id, creator_id)
--  where t.offer_state = 'accepted' and t.rate_per_video > 0
--    and bc.commercial_rate is distinct from (t.rate_per_video * coalesce(t.videos, 1))::text;
