-- ============================================================
-- 0012 — Allow more than one hostel per owner (Phase 6, OPTIONAL)
-- ------------------------------------------------------------
-- Run this only if a client needs a second hostel under the same login.
--
-- Today every row in `hostels` must have the same id as a login
-- (hostels.id -> auth.users.id). A second hostel has no login of its own,
-- so that link has to go. What changes:
--   * Nothing is deleted. No data changes. The Expo app keeps working
--     (it still opens the hostel whose id is the owner's login id).
--   * Before: deleting a login in Supabase Auth also deleted that owner's
--     hostel and all its data automatically. After: the hostel and data
--     stay; a platform admin removes them by hand if ever needed.
--     (Safer against accidental loss.)
-- Safe to run twice.
-- ============================================================

do $$
declare
  c record;
begin
  for c in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace ns on ns.oid = rel.relnamespace
    where ns.nspname = 'public'
      and rel.relname = 'hostels'
      and con.contype = 'f'
      and con.confrelid = 'auth.users'::regclass
  loop
    execute format('alter table public.hostels drop constraint %I', c.conname);
  end loop;
end $$;
