-- ============================================================
-- 0008 — Default language per organization (Phase 3)
-- New staff see the app in this language until they pick their own
-- (each person's choice is saved on their login, in user metadata).
-- Additive and safe to run twice. The Expo app does not read this.
-- ============================================================

alter table public.organizations
  add column if not exists default_language text not null default 'en';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'organizations_default_language_check') then
    alter table public.organizations
      add constraint organizations_default_language_check check (default_language in ('en', 'ur'));
  end if;
end $$;

-- Owners and managers may change it (same rule as branding).
grant update (default_language) on public.organizations to authenticated;
