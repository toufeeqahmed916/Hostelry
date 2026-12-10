-- ============================================================
-- 0001 — Organizations, members, platform admins, access requests
-- ------------------------------------------------------------
-- ADDITIVE ONLY. Safe for the live Expo app: nothing is renamed or
-- dropped, and the old rule "auth.uid() = hostel_id" keeps working.
-- Safe to run more than once.
--
-- Model:
--   organization  = the paying client (one hostel owner's business)
--   hostels       = existing table; one organization has many hostels
--   members       = who can log in to an organization, and their role
--   platform_admins = Hostelry staff allowed into /admin
--   access_requests = "Get access" form submissions
-- ============================================================

-- ---------- organizations ----------
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique check (slug is null or slug ~ '^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$'),
  country text not null default 'PK',
  plan text,
  plan_expires_at timestamptz,
  status text not null default 'pending' check (status in ('pending', 'active', 'suspended', 'read_only')),

  -- branding ("their own app")
  display_name text,
  logo_url text,
  primary_color text check (primary_color is null or primary_color ~ '^#[0-9a-fA-F]{6}$'),
  contact_phone text,
  contact_whatsapp text,
  address text,
  show_powered_by boolean not null default true,

  -- where tenants pay the owner (shown on reminders and receipts)
  jazzcash_number text,
  jazzcash_name text,
  easypaisa_number text,
  easypaisa_name text,
  bank_name text,
  iban text,
  account_title text,
  raast_id text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- hostels: link to organization (+ address details) ----------
alter table public.hostels add column if not exists organization_id uuid references public.organizations(id) on delete restrict;
alter table public.hostels add column if not exists address text;
alter table public.hostels add column if not exists city text;
create index if not exists idx_hostels_organization on public.hostels(organization_id);

-- ---------- members ----------
create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'manager', 'warden', 'accountant')),
  -- null = every hostel in the organization; otherwise only these hostels
  hostel_ids uuid[],
  created_at timestamptz not null default now(),
  unique (organization_id, user_id)
);
create index if not exists idx_members_user on public.members(user_id);

-- ---------- platform admins ----------
create table if not exists public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ---------- access requests ("Get access" form) ----------
create table if not exists public.access_requests (
  id uuid primary key default gen_random_uuid(),
  owner_name text not null check (length(owner_name) between 2 and 100),
  hostel_names text[] not null check (cardinality(hostel_names) between 1 and 20),
  city text not null check (length(city) between 2 and 60),
  whatsapp text not null check (whatsapp ~ '^92[0-9]{10}$'),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  beds integer check (beds is null or beds between 1 and 5000),
  plan text,
  brand_color text check (brand_color is null or brand_color ~ '^#[0-9a-fA-F]{6}$'),
  address text,
  tenant_contact text,
  logo_path text,
  payment_proof_path text,
  transaction_id text,
  amount integer check (amount is null or amount >= 0),
  -- 'renewal' requests come from an existing organization's Renew button (Phase 7)
  kind text not null default 'new' check (kind in ('new', 'renewal')),
  organization_id uuid references public.organizations(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_access_requests_status on public.access_requests(status, created_at desc);

-- ============================================================
-- Helper functions (used by RLS). SECURITY DEFINER so they can read
-- members/hostels without being blocked by RLS themselves; each one
-- only ever answers about the *calling* user.
-- ============================================================

create or replace function public.is_platform_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid());
$$;

create or replace function public.is_member(org_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.members
    where organization_id = org_id and user_id = auth.uid()
  );
$$;

-- Role check for actions only some members may do (e.g. edit branding).
create or replace function public.has_org_role(org_id uuid, roles text[])
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.members
    where organization_id = org_id and user_id = auth.uid() and role = any(roles)
  );
$$;

-- True when the caller may work with this hostel's data:
--   * legacy rule: the hostel id is the caller's own user id (Expo app), or
--   * the caller is a member of the hostel's organization and either has
--     access to every hostel (hostel_ids is null) or this one is listed.
create or replace function public.can_access_hostel(p_hostel_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select auth.uid() = p_hostel_id
    or exists (
      select 1
      from public.hostels h
      join public.members m on m.organization_id = h.organization_id
      where h.id = p_hostel_id
        and m.user_id = auth.uid()
        and (m.hostel_ids is null or p_hostel_id = any(m.hostel_ids))
    );
$$;

revoke all on function public.is_platform_admin() from public;
revoke all on function public.is_member(uuid) from public;
revoke all on function public.has_org_role(uuid, text[]) from public;
revoke all on function public.can_access_hostel(uuid) from public;
grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.is_member(uuid) to authenticated;
grant execute on function public.has_org_role(uuid, text[]) to authenticated;
grant execute on function public.can_access_hostel(uuid) to authenticated;

-- ============================================================
-- Row Level Security for the new tables
-- ============================================================
alter table public.organizations enable row level security;
alter table public.members enable row level security;
alter table public.platform_admins enable row level security;
alter table public.access_requests enable row level security;

-- organizations: members read their own; owners/managers edit branding
-- and payment accounts only (plan, status and expiry are locked below);
-- platform admins can do everything.
drop policy if exists "members read own organization" on public.organizations;
create policy "members read own organization" on public.organizations
  for select to authenticated using (public.is_member(id) or public.is_platform_admin());

drop policy if exists "owners update own organization" on public.organizations;
create policy "owners update own organization" on public.organizations
  for update to authenticated
  using (public.has_org_role(id, array['owner', 'manager']))
  with check (public.has_org_role(id, array['owner', 'manager']));

drop policy if exists "platform admins manage organizations" on public.organizations;
create policy "platform admins manage organizations" on public.organizations
  for all to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());

-- members: you can see your own membership rows and, as owner, your team.
drop policy if exists "members read own org members" on public.members;
create policy "members read own org members" on public.members
  for select to authenticated
  using (user_id = auth.uid() or public.has_org_role(organization_id, array['owner']) or public.is_platform_admin());

drop policy if exists "platform admins manage members" on public.members;
create policy "platform admins manage members" on public.members
  for all to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());
-- Owners adding staff logins comes in Phase 9 (via an Edge Function).

-- platform_admins: an admin can check the list; nobody edits it from the app.
-- Add yourself in the SQL editor:  insert into platform_admins (user_id) values ('<your auth user id>');
drop policy if exists "platform admins read admins" on public.platform_admins;
create policy "platform admins read admins" on public.platform_admins
  for select to authenticated using (public.is_platform_admin());

-- access_requests: anyone (even logged out) may submit a NEW pending request;
-- only platform admins can read or review them.
drop policy if exists "anyone can submit access request" on public.access_requests;
create policy "anyone can submit access request" on public.access_requests
  for insert to anon, authenticated
  with check (status = 'pending' and reviewed_by is null and reviewed_at is null and reject_reason is null);

drop policy if exists "platform admins manage access requests" on public.access_requests;
create policy "platform admins manage access requests" on public.access_requests
  for all to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());

-- Table permissions (RLS above decides which rows).
grant insert on public.access_requests to anon, authenticated;
grant select, insert, update, delete on public.organizations, public.members, public.platform_admins, public.access_requests to authenticated;

-- Owners may only change these organization columns; plan, status, expiry and
-- slug stay admin-only. Platform admins change those through the service-role
-- Edge Function (Phase 7), which these column grants do not limit.
revoke update on public.organizations from anon, authenticated;
grant update (
  display_name, logo_url, primary_color, contact_phone, contact_whatsapp, address,
  jazzcash_number, jazzcash_name, easypaisa_number, easypaisa_name,
  bank_name, iban, account_title, raast_id, updated_at
) on public.organizations to authenticated;

-- ============================================================
-- Existing tables: ADD member-based policies next to the old ones.
-- Postgres combines policies with OR, so the old
-- "auth.uid() = hostel_id" policies (used by the Expo app) still work
-- exactly as before; these only add access for organization members.
-- ============================================================
do $$
declare
  t text;
begin
  foreach t in array array['rooms', 'students', 'payments', 'expenses', 'staff', 'salary_payments', 'guests', 'staff_advances', 'app_settings']
  loop
    execute format('drop policy if exists "members access %1$s" on public.%1$I', t);
    execute format(
      'create policy "members access %1$s" on public.%1$I for all to authenticated
         using (public.can_access_hostel(hostel_id)) with check (public.can_access_hostel(hostel_id))',
      t
    );
  end loop;
end $$;

-- hostels: members can see the hostels they have access to; owners and
-- managers can edit hostel details. (Old "own account" policies stay.)
drop policy if exists "members read hostels" on public.hostels;
create policy "members read hostels" on public.hostels
  for select to authenticated using (public.can_access_hostel(id) or public.is_platform_admin());

drop policy if exists "owners update hostels" on public.hostels;
create policy "owners update hostels" on public.hostels
  for update to authenticated
  using (organization_id is not null and public.has_org_role(organization_id, array['owner', 'manager']))
  with check (organization_id is not null and public.has_org_role(organization_id, array['owner', 'manager']));

-- ============================================================
-- Keep new sign-ups consistent: every new hostel row gets its own
-- organization + an owner membership, exactly like the backfill in 0002.
-- (Phase 7 replaces self sign-up with the approve-access flow.)
-- ============================================================
create or replace function public.ensure_hostel_organization()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if new.organization_id is null then
    insert into public.organizations (id, name, display_name, contact_phone, status)
    values (
      new.id, new.name, new.name, nullif(new.phone, ''),
      case when new.status in ('pending', 'active', 'suspended') then new.status else 'pending' end
    )
    on conflict (id) do nothing;
    new.organization_id := new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists hostels_ensure_organization on public.hostels;
create trigger hostels_ensure_organization
  before insert on public.hostels
  for each row execute function public.ensure_hostel_organization();

-- Legacy hostels: id = the owner's auth user id, so make them an owner member.
create or replace function public.ensure_hostel_owner_member()
returns trigger
language plpgsql security definer
set search_path = public, auth
as $$
begin
  if exists (select 1 from auth.users where id = new.id) then
    insert into public.members (organization_id, user_id, role)
    values (new.organization_id, new.id, 'owner')
    on conflict (organization_id, user_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists hostels_ensure_owner_member on public.hostels;
create trigger hostels_ensure_owner_member
  after insert on public.hostels
  for each row execute function public.ensure_hostel_owner_member();

-- While the Expo app and the manual "update hostels set status = 'active'"
-- step are still in use, mirror a legacy hostel's status onto its organization.
create or replace function public.sync_hostel_status_to_org()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if new.status is distinct from old.status and new.organization_id = new.id then
    update public.organizations set status = new.status, updated_at = now()
    where id = new.organization_id and status <> 'read_only';
  end if;
  return new;
end;
$$;

drop trigger if exists hostels_sync_status on public.hostels;
create trigger hostels_sync_status
  after update of status on public.hostels
  for each row execute function public.sync_hostel_status_to_org();

-- Keep updated_at fresh.
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists organizations_touch on public.organizations;
create trigger organizations_touch
  before update on public.organizations
  for each row execute function public.touch_updated_at();
