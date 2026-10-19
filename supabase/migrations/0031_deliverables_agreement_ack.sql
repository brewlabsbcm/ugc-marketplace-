-- ============================================================================
-- A real on-platform gate: a creator must acknowledge the deliverables
-- agreement for a brief before admin can share a script with them. This is
-- the first concrete piece of "platform-first, not email" for the journey
-- (see the 2026-10 status-relabeling work) — the creator's own explicit
-- action, not admin recording something that happened over email.
--
-- `deliverables_agreement_ack_at` is one-way: the guard trigger below lets
-- a creator move it from null to now() exactly once, on their own row, and
-- blocks them touching anything else on brief_creators while they're at
-- it. shareScript() (app/actions/brief.ts) is the real enforcement point
-- for the "no ack, no script" rule — this column and policy just make the
-- creator's side of it possible at all.
-- ============================================================================

alter table brief_creators
  add column deliverables_agreement_ack_at timestamptz;

create policy "creator acknowledges own deliverables agreement"
  on brief_creators for update
  using (
    exists (select 1 from creators c where c.id = creator_id and c.auth_user_id = auth.uid())
  )
  with check (
    exists (select 1 from creators c where c.id = creator_id and c.auth_user_id = auth.uid())
  );

create function public.guard_creator_deliverables_ack()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_admin() or auth.role() = 'service_role' then
    return new;
  end if;

  if old.deliverables_agreement_ack_at is not null then
    raise exception 'deliverables agreement already acknowledged';
  end if;

  if new.decision is distinct from old.decision
    or new.commercial_rate is distinct from old.commercial_rate
    or new.commercial_notes is distinct from old.commercial_notes
    or new.commercials_agreed_at is distinct from old.commercials_agreed_at
    or new.mou_link is distinct from old.mou_link
    or new.mou_sent_at is distinct from old.mou_sent_at
    or new.mou_received_at is distinct from old.mou_received_at
    or new.finalized_at is distinct from old.finalized_at
    or new.shipping_status is distinct from old.shipping_status
    or new.shipping_tracking is distinct from old.shipping_tracking
    or new.shipped_at is distinct from old.shipped_at
    or new.delivered_at is distinct from old.delivered_at
    or new.completed_at is distinct from old.completed_at
    or new.payment_completed_at is distinct from old.payment_completed_at
    or new.brief_id is distinct from old.brief_id
    or new.creator_id is distinct from old.creator_id
    or new.created_at is distinct from old.created_at
    or new.decided_at is distinct from old.decided_at
  then
    raise exception 'a creator can only acknowledge the deliverables agreement, nothing else';
  end if;

  return new;
end;
$$;

create trigger brief_creators_guard_creator_ack
  before update on brief_creators
  for each row execute function public.guard_creator_deliverables_ack();

-- Found while adding this: brands have had no legitimate write path to
-- brief_creators since the brand-approval step was removed from the app
-- (submitDecision deleted) — this policy let a brand UPDATE far more than
-- just `decision` (only brief_id/creator_id reassignment was actually
-- blocked), entirely unused by the app now but still reachable by a direct
-- API call. Closing it while touching this table's RLS anyway.
drop policy "brand updates own decisions" on brief_creators;
