-- ============================================================================
-- 0056: row-level security checks the signed-in user once per query
-- (2026-11-13 review).
--
-- 74 policies call auth.uid() directly. Postgres then calls it once for
-- every row it checks. Wrapped as (select auth.uid()), it's called once per
-- query and reused: the same rule, the same security, much faster on big
-- tables. This is Supabase's own advice (the "auth_rls_initplan" lint).
--
-- Rather than rewrite 74 policies by hand (and risk changing one), this
-- rewrites whatever is live: every public policy whose rule mentions
-- auth.uid() not already wrapped gets the wrapped form, nothing else in the
-- rule changes. Safe to run more than once (already-wrapped rules are
-- skipped). Runs in one transaction: if any policy fails, none change.
-- ============================================================================

do $$
declare
  p record;
  new_qual text;
  new_check text;
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (coalesce(qual, '') ~ 'auth\.uid\(\)' or coalesce(with_check, '') ~ 'auth\.uid\(\)')
  loop
    new_qual := case
      when p.qual is null then null
      else regexp_replace(p.qual, '(?<!SELECT )auth\.uid\(\)', '( SELECT auth.uid() AS uid)', 'g')
    end;
    new_check := case
      when p.with_check is null then null
      else regexp_replace(p.with_check, '(?<!SELECT )auth\.uid\(\)', '( SELECT auth.uid() AS uid)', 'g')
    end;

    if new_qual is distinct from p.qual then
      execute format('alter policy %I on %I.%I using (%s)', p.policyname, p.schemaname, p.tablename, new_qual);
    end if;
    if new_check is distinct from p.with_check then
      execute format('alter policy %I on %I.%I with check (%s)', p.policyname, p.schemaname, p.tablename, new_check);
    end if;
  end loop;
end
$$;

-- Check: this should return no rows afterwards.
-- select tablename, policyname from pg_policies
-- where schemaname = 'public'
--   and (qual ~ '(?<!SELECT )auth\.uid\(\)' or with_check ~ '(?<!SELECT )auth\.uid\(\)');
