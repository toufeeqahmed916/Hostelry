-- ============================================================
-- Hostelry — additions needed for the mobile app to share the
-- same Supabase project/tables as the web app.
-- Run this ONCE in the SAME Supabase project as schema.sql:
-- Dashboard → SQL Editor → New query → paste → Run.
-- Safe to re-run — every statement is guarded with IF NOT EXISTS.
-- ============================================================

-- ---------- generic per-hostel key/value settings ----------
-- Backs saveSetting/getSetting on mobile (owner name, hostel name,
-- PIN hash, recovery code hash, biometric flag, etc — anything that
-- used to live in the local `settings` table).
create table if not exists app_settings (
  id uuid primary key default uuid_generate_v4(),
  hostel_id uuid not null references hostels(id) on delete cascade,
  key text not null,
  value text not null,
  created_at timestamptz not null default now(),
  unique (hostel_id, key)
);

alter table app_settings enable row level security;

drop policy if exists "owner full access to own app_settings" on app_settings;
create policy "owner full access to own app_settings" on app_settings
  for all using (auth.uid() = hostel_id) with check (auth.uid() = hostel_id);

-- ---------- staff advances ("peshgi") — mobile-only feature ----------
create table if not exists staff_advances (
  id uuid primary key default uuid_generate_v4(),
  hostel_id uuid not null references hostels(id) on delete cascade,
  staff_id uuid not null references staff(id) on delete cascade,
  amount integer not null,
  date_given date not null,
  notes text,
  settled boolean not null default false,
  settled_date date,
  expense_id uuid references expenses(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table staff_advances enable row level security;

drop policy if exists "owner full access to own staff_advances" on staff_advances;
create policy "owner full access to own staff_advances" on staff_advances
  for all using (auth.uid() = hostel_id) with check (auth.uid() = hostel_id);

-- ---------- partial payment + carry-forward columns on payments ----------
-- (mobile-only features not yet in the web app's payments flow)
alter table payments add column if not exists paid_amount integer default 0;
alter table payments add column if not exists promise_date date;
alter table payments add column if not exists carried_amount integer default 0;
alter table payments add column if not exists rolled_forward boolean not null default false;

-- Backfill: any payment already marked paid gets paid_amount = amount,
-- so it doesn't look partial once the column exists.
update payments set paid_amount = amount where paid = true and paid_amount = 0;

-- ============================================================
-- After running this AND schema.sql, both apps share one dataset.
-- To activate a hostel after payment (same as before):
--   update hostels set status = 'active' where phone = '+92...';
-- ============================================================

-- ============================================================
-- Safe "does this email exist" check for Forgot Password
-- ------------------------------------------------------------
-- Supabase's resetPasswordForEmail() always reports success, even
-- for an email with no account — that's a deliberate security
-- default (it stops people from using "forgot password" to check
-- who has an account). This RPC lets the app show a real "no
-- account found" message instead, at the cost of that protection.
-- It only ever returns true/false — nothing else about the account.
-- ============================================================
create or replace function public.email_exists(check_email text)
returns boolean
language sql
security definer
set search_path = public, auth
as $$
  select exists (
    select 1 from auth.users where lower(email) = lower(check_email)
  );
$$;

revoke all on function public.email_exists(text) from public;
grant execute on function public.email_exists(text) to anon, authenticated;

-- ---------- optional cleanup: pin_hash is no longer used ----------
-- Uncomment if you want to drop the leftover column from when the
-- app had a local PIN lock (safe to leave in place too — it's just
-- an unused column now).
-- alter table hostels drop column if exists pin_hash;

-- ============================================================
-- Indexes — every query filters by hostel_id (that's how RLS
-- isolates each owner's data), so without an index on that column,
-- Postgres scans the whole table on every screen load. This gets
-- slower as your data grows. Safe to run anytime, and safe to re-run.
-- ============================================================
create index if not exists idx_rooms_hostel on rooms(hostel_id);
create index if not exists idx_students_hostel on students(hostel_id);
create index if not exists idx_students_room on students(room_id);
create index if not exists idx_payments_hostel on payments(hostel_id);
create index if not exists idx_payments_student on payments(student_id, month, year);
create index if not exists idx_staff_hostel on staff(hostel_id);
create index if not exists idx_salary_payments_hostel on salary_payments(hostel_id);
create index if not exists idx_salary_payments_staff on salary_payments(staff_id, month, year);
create index if not exists idx_staff_advances_hostel on staff_advances(hostel_id);
create index if not exists idx_expenses_hostel on expenses(hostel_id);
create index if not exists idx_guests_hostel on guests(hostel_id);
create index if not exists idx_guests_room on guests(room_id);
create index if not exists idx_app_settings_hostel on app_settings(hostel_id);

-- ============================================================
-- Web-app cleanup: columns from an earlier PIN-lock experiment
-- on the web app that the mobile app never used. Safe to drop —
-- nothing reads them anymore now that PIN lock has been removed
-- from both apps in favor of email-based password reset.
-- ============================================================
alter table hostels drop column if exists pin_enabled;
alter table hostels drop column if exists recovery_code_hash;
alter table hostels drop column if exists onboarded;
-- pin_hash: see the mobile app's own note above — safe to drop too,
-- left as a manual step in case you want to double check first:
-- alter table hostels drop column if exists pin_hash;
