-- ============================================================
-- 0009 — Daily rent collection (Phase 4)
--   payments:      how the rent was paid (mode), JazzCash/Easypaisa/bank
--                  transaction id (TID) and an optional screenshot
--   students:      language for this tenant's WhatsApp reminders
--   organizations: the owner's own reminder message templates
-- Additive only and safe to run twice. The Expo app ignores these columns.
-- ============================================================

-- ---------- payments: mode, TID, screenshot ----------
alter table public.payments add column if not exists pay_mode text;
alter table public.payments add column if not exists tid text;
alter table public.payments add column if not exists proof_path text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'payments_pay_mode_check') then
    alter table public.payments
      add constraint payments_pay_mode_check
      check (pay_mode is null or pay_mode in ('cash', 'jazzcash', 'easypaisa', 'bank', 'raast', 'other'));
  end if;
end $$;

-- ---------- students: reminder language ----------
-- null = use the language the owner is using the app in.
alter table public.students add column if not exists reminder_language text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'students_reminder_language_check') then
    alter table public.students
      add constraint students_reminder_language_check
      check (reminder_language is null or reminder_language in ('en', 'ur', 'roman'));
  end if;
end $$;

-- ---------- organizations: reminder templates ----------
-- Shape: {"en": "...", "ur": "...", "roman": "..."}; a missing language uses
-- the built-in text. Placeholders: {name} {amount} {month} {due} {hostel} {accounts}
alter table public.organizations
  add column if not exists reminder_templates jsonb not null default '{}'::jsonb;

-- Owners may edit their templates (same rule as branding and payment accounts).
grant update (reminder_templates) on public.organizations to authenticated;
