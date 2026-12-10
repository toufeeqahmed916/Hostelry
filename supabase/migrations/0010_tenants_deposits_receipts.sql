-- ============================================================
-- 0010 — Tenants, deposits and receipts (Phase 5)
--   students:        profile details and photo paths (tenant-docs bucket)
--   deposit_entries: security deposit ledger (received / deducted / refunded)
--   receipts:        numbered receipts per organization, each with a secret
--                    token for the public no-login receipt page
--   issue_receipt(): creates a receipt with the next number, atomically
--   get_public_receipt(token): the only thing a logged-out visitor can read
-- Additive only and safe to run twice. The Expo app ignores all of this.
-- ============================================================

-- ---------- students: profile ----------
alter table public.students add column if not exists father_name text;
alter table public.students add column if not exists guardian_phone text;
alter table public.students add column if not exists home_address text;
alter table public.students add column if not exists institute text;
alter table public.students add column if not exists emergency_name text;
alter table public.students add column if not exists emergency_phone text;
alter table public.students add column if not exists photo_path text;
alter table public.students add column if not exists cnic_front_path text;
alter table public.students add column if not exists cnic_back_path text;

-- ---------- deposit ledger ----------
create table if not exists public.deposit_entries (
  id uuid primary key default gen_random_uuid(),
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  kind text not null check (kind in ('received', 'deducted', 'refunded')),
  amount integer not null check (amount > 0),
  reason text,
  entry_date date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists idx_deposit_entries_hostel on public.deposit_entries(hostel_id);
create index if not exists idx_deposit_entries_student on public.deposit_entries(student_id);

alter table public.deposit_entries enable row level security;
drop policy if exists "members access deposit_entries" on public.deposit_entries;
create policy "members access deposit_entries" on public.deposit_entries for all to authenticated
  using (public.can_access_hostel(hostel_id)) with check (public.can_access_hostel(hostel_id));

-- ---------- receipts ----------
create table if not exists public.receipt_counters (
  scope_id uuid not null, -- organization id (or hostel id when there is none)
  year integer not null,
  last_number integer not null default 0,
  primary key (scope_id, year)
);
alter table public.receipt_counters enable row level security; -- only issue_receipt() touches it

create table if not exists public.receipts (
  id uuid primary key default gen_random_uuid(),
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  student_id uuid references public.students(id) on delete set null,
  payment_id uuid references public.payments(id) on delete set null,
  kind text not null default 'rent' check (kind in ('rent', 'advance', 'deposit', 'settlement')),
  number text not null,
  token text not null unique,
  month integer,
  year integer,
  amount integer not null default 0,
  balance integer not null default 0,
  pay_mode text,
  tid text,
  paid_date date not null default current_date,
  language text not null default 'en' check (language in ('en', 'ur')),
  -- frozen copy of names and details at the time of the receipt
  snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_receipts_hostel on public.receipts(hostel_id, created_at desc);
create index if not exists idx_receipts_student on public.receipts(student_id, created_at desc);

alter table public.receipts enable row level security;
drop policy if exists "members read receipts" on public.receipts;
create policy "members read receipts" on public.receipts for select to authenticated
  using (public.can_access_hostel(hostel_id));
drop policy if exists "members delete receipts" on public.receipts;
create policy "members delete receipts" on public.receipts for delete to authenticated
  using (public.can_access_hostel(hostel_id));
-- No insert/update policy: receipts are only created by issue_receipt(),
-- so numbers can't be skipped or reused.

-- Three-letter prefix from the hostel name: "Wasii Hostel" -> WAS.
create or replace function public.receipt_prefix(p_name text)
returns text
language sql immutable
as $$
  select coalesce(nullif(left(upper(regexp_replace(coalesce(p_name, ''), '[^A-Za-z]', '', 'g')), 3), ''), 'RCT');
$$;

create or replace function public.issue_receipt(
  p_hostel_id uuid,
  p_student_id uuid,
  p_payment_id uuid,
  p_kind text,
  p_amount integer,
  p_balance integer,
  p_month integer,
  p_year integer,
  p_pay_mode text,
  p_tid text,
  p_paid_date date,
  p_language text,
  p_snapshot jsonb
)
returns public.receipts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_scope uuid;
  v_year integer := extract(year from coalesce(p_paid_date, current_date))::integer;
  v_seq integer;
  v_name text;
  v_row public.receipts;
begin
  if not public.can_access_hostel(p_hostel_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select coalesce(h.organization_id, h.id) into v_scope from public.hostels h where h.id = p_hostel_id;
  v_name := coalesce(
    nullif(p_snapshot->>'hostelName', ''),
    (select value from public.app_settings where hostel_id = p_hostel_id and key = 'hostelName'),
    (select name from public.hostels where id = p_hostel_id)
  );

  insert into public.receipt_counters (scope_id, year, last_number)
  values (v_scope, v_year, 1)
  on conflict (scope_id, year) do update set last_number = public.receipt_counters.last_number + 1
  returning last_number into v_seq;

  insert into public.receipts (
    hostel_id, student_id, payment_id, kind, number, token, month, year, amount, balance,
    pay_mode, tid, paid_date, language, snapshot
  ) values (
    p_hostel_id, p_student_id, p_payment_id, coalesce(p_kind, 'rent'),
    public.receipt_prefix(v_name) || '-' || v_year || '-' || lpad(v_seq::text, 4, '0'),
    replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
    p_month, p_year, greatest(coalesce(p_amount, 0), 0), greatest(coalesce(p_balance, 0), 0),
    p_pay_mode, nullif(trim(p_tid), ''), coalesce(p_paid_date, current_date),
    case when p_language = 'ur' then 'ur' else 'en' end, coalesce(p_snapshot, '{}'::jsonb)
  )
  returning * into v_row;
  return v_row;
end;
$$;

revoke all on function public.issue_receipt(uuid, uuid, uuid, text, integer, integer, integer, integer, text, text, date, text, jsonb) from public, anon;
grant execute on function public.issue_receipt(uuid, uuid, uuid, text, integer, integer, integer, integer, text, text, date, text, jsonb) to authenticated;

-- Public receipt page: returns ONE receipt's display fields for a valid
-- token, nothing else. Safe for logged-out visitors.
create or replace function public.get_public_receipt(p_token text)
returns jsonb
language sql stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'number', r.number, 'kind', r.kind, 'month', r.month, 'year', r.year,
    'amount', r.amount, 'balance', r.balance, 'payMode', r.pay_mode, 'tid', r.tid,
    'paidDate', r.paid_date, 'language', r.language, 'snapshot', r.snapshot
  )
  from public.receipts r
  where length(coalesce(p_token, '')) >= 32 and r.token = p_token;
$$;

revoke all on function public.get_public_receipt(text) from public;
grant execute on function public.get_public_receipt(text) to anon, authenticated;

-- Logged-out visitors only ever use get_public_receipt(), never the tables.
revoke all on public.receipts from anon;
revoke all on public.receipt_counters from anon, authenticated;
revoke all on public.deposit_entries from anon;

grant select, delete on public.receipts to authenticated;
grant select, insert, update, delete on public.deposit_entries to authenticated;
