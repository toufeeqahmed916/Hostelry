-- ============================================================
-- Hostelry — Supabase schema
-- Run this once in your Supabase project: Dashboard → SQL Editor → New query → paste → Run
--
-- Multi-tenant model: one row in `hostels` per owner, id = their
-- auth.users id. Every other table has hostel_id, and Row Level
-- Security makes sure an owner can only ever read/write their own
-- rows. Ahmed (you) activates accounts manually after payment via
-- the `status` column ('pending' -> 'active').
-- ============================================================

create extension if not exists "uuid-ossp";

-- ---------- hostels (one row per owner account) ----------
create table if not exists hostels (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  owner_name text not null,
  phone text not null,
  status text not null default 'pending' check (status in ('pending', 'active', 'suspended')),
  pin_hash text,
  created_at timestamptz not null default now()
);

-- ---------- rooms ----------
create table if not exists rooms (
  id uuid primary key default uuid_generate_v4(),
  hostel_id uuid not null references hostels(id) on delete cascade,
  name text not null,
  beds integer not null default 1,
  floor integer default 1,
  type text default 'Shared',
  branch text default 'Main Branch',
  notes text,
  created_at timestamptz not null default now()
);

-- ---------- students ----------
create table if not exists students (
  id uuid primary key default uuid_generate_v4(),
  hostel_id uuid not null references hostels(id) on delete cascade,
  name text not null,
  cnic text,
  phone text,
  room_id uuid references rooms(id) on delete set null,
  bed text not null,
  rent integer not null,
  join_date date not null,
  active boolean not null default true,
  left_month integer,
  left_year integer,
  pay_method text default 'Cash',
  notes text,
  created_at timestamptz not null default now()
);

-- ---------- payments (rent) ----------
create table if not exists payments (
  id uuid primary key default uuid_generate_v4(),
  hostel_id uuid not null references hostels(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  month integer not null,
  year integer not null,
  amount integer not null,
  paid boolean not null default false,
  paid_date date,
  created_at timestamptz not null default now(),
  unique (student_id, month, year)
);

-- ---------- expenses ----------
create table if not exists expenses (
  id uuid primary key default uuid_generate_v4(),
  hostel_id uuid not null references hostels(id) on delete cascade,
  category text not null,
  amount integer not null,
  description text,
  date date not null,
  paid boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- staff ----------
create table if not exists staff (
  id uuid primary key default uuid_generate_v4(),
  hostel_id uuid not null references hostels(id) on delete cascade,
  name text not null,
  role text not null,
  salary integer not null,
  phone text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- salary_payments ----------
create table if not exists salary_payments (
  id uuid primary key default uuid_generate_v4(),
  hostel_id uuid not null references hostels(id) on delete cascade,
  staff_id uuid not null references staff(id) on delete cascade,
  month integer not null,
  year integer not null,
  amount integer not null,
  paid boolean not null default false,
  paid_date date,
  expense_id uuid references expenses(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (staff_id, month, year)
);

-- ---------- guests (short daily-rate stays) ----------
create table if not exists guests (
  id uuid primary key default uuid_generate_v4(),
  hostel_id uuid not null references hostels(id) on delete cascade,
  name text not null,
  phone text,
  cnic text,
  room_id uuid references rooms(id) on delete set null,
  bed text not null,
  daily_rate integer not null,
  days integer not null,
  total_amount integer not null,
  check_in_date date not null,
  check_out_date date not null,
  active boolean not null default true,
  notes text,
  created_at timestamptz not null default now()
);

-- ============================================================
-- Row Level Security — an owner only ever sees rows where
-- hostel_id = their own auth uid.
-- ============================================================

alter table hostels enable row level security;
alter table rooms enable row level security;
alter table students enable row level security;
alter table payments enable row level security;
alter table expenses enable row level security;
alter table staff enable row level security;
alter table salary_payments enable row level security;
alter table guests enable row level security;

-- hostels: an owner can read/update only their own account row.
-- Insert happens once at signup (handled via a trigger below).
create policy "hostel owner can view own account" on hostels
  for select using (auth.uid() = id);
create policy "hostel owner can update own account" on hostels
  for update using (auth.uid() = id);

-- Generic per-table policy pattern, repeated for every data table.
create policy "owner full access to own rooms" on rooms
  for all using (auth.uid() = hostel_id) with check (auth.uid() = hostel_id);

create policy "owner full access to own students" on students
  for all using (auth.uid() = hostel_id) with check (auth.uid() = hostel_id);

create policy "owner full access to own payments" on payments
  for all using (auth.uid() = hostel_id) with check (auth.uid() = hostel_id);

create policy "owner full access to own expenses" on expenses
  for all using (auth.uid() = hostel_id) with check (auth.uid() = hostel_id);

create policy "owner full access to own staff" on staff
  for all using (auth.uid() = hostel_id) with check (auth.uid() = hostel_id);

create policy "owner full access to own salary_payments" on salary_payments
  for all using (auth.uid() = hostel_id) with check (auth.uid() = hostel_id);

create policy "owner full access to own guests" on guests
  for all using (auth.uid() = hostel_id) with check (auth.uid() = hostel_id);

-- ============================================================
-- Auto-create a `hostels` row (status = pending) whenever
-- someone signs up via Supabase Auth. Hostel name / owner name /
-- phone are passed in as signup metadata from the Signup page.
-- ============================================================
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.hostels (id, name, owner_name, phone, status)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'hostel_name', 'My Hostel'),
    coalesce(new.raw_user_meta_data->>'owner_name', ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    'pending'
  );
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================
-- To activate a hostel after you receive payment:
--   update hostels set status = 'active' where phone = '+92...';
-- To find pending accounts:
--   select id, name, owner_name, phone, created_at from hostels where status = 'pending';
-- ============================================================
