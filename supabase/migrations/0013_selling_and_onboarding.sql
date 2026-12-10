-- ============================================================
-- 0013 — Selling and onboarding clients (Phase 7)
-- ------------------------------------------------------------
-- ADDITIVE ONLY. Safe for the live Expo app:
--   * Existing hostels have no plan and no expiry date, so the new
--     plan limits and "read-only after expiry" rules never touch them.
--   * Nothing is renamed or deleted.
-- Safe to run more than once.
--
-- Adds:
--   plans               prices and limits (edit them in /admin)
--   platform_settings   where clients pay YOU (JazzCash, Easypaisa, bank, Raast)
--   access_requests     + months, payment method, wanted app link, spam limit
--   read-only rule      plan ended + 7 days grace -> view only, no changes
--   plan limits         beds and hostels per plan
--   my_plan()           banner data for the owner
--   admin_* functions   for the /admin panel (platform admins only)
--   provision_access_request()  used ONLY by the approve-access server function
--   seed_demo_data()    sample Pakistani data for a demo account
-- ============================================================

-- ---------- plans ----------
create table if not exists public.plans (
  id text primary key check (id ~ '^[a-z0-9_]{2,20}$'),
  name text not null check (length(name) between 2 and 40),
  price integer not null check (price >= 0),           -- rupees per month
  max_beds integer check (max_beds is null or max_beds > 0), -- null = no limit
  max_hostels integer not null default 1 check (max_hostels between 1 and 20),
  custom_domain boolean not null default false,
  sort integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.plans (id, name, price, max_beds, max_hostels, custom_domain, sort) values
  ('starter',  'Starter',  1500, 30,   1,  false, 1),
  ('standard', 'Standard', 3000, 100,  3,  false, 2),
  ('pro',      'Pro',      6000, null, 10, true,  3)
on conflict (id) do nothing;

alter table public.plans enable row level security;
drop policy if exists "anyone reads plans" on public.plans;
create policy "anyone reads plans" on public.plans for select to anon, authenticated using (true);
drop policy if exists "platform admins manage plans" on public.plans;
create policy "platform admins manage plans" on public.plans
  for all to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());
grant select on public.plans to anon, authenticated;
grant insert, update, delete on public.plans to authenticated;

-- ---------- platform settings (one row): where clients pay Hostelry ----------
create table if not exists public.platform_settings (
  id integer primary key default 1 check (id = 1),
  jazzcash_number text,
  jazzcash_name text,
  easypaisa_number text,
  easypaisa_name text,
  bank_name text,
  iban text,
  account_title text,
  raast_id text,
  sales_whatsapp text check (sales_whatsapp is null or sales_whatsapp ~ '^92[0-9]{10}$'),
  app_url text,  -- e.g. https://hostelry.vercel.app (used in the welcome WhatsApp)
  updated_at timestamptz not null default now()
);
insert into public.platform_settings (id, sales_whatsapp) values (1, '923243633449') on conflict (id) do nothing;

alter table public.platform_settings enable row level security;
-- Payment details are meant to be seen by people paying, so they are public.
drop policy if exists "anyone reads platform settings" on public.platform_settings;
create policy "anyone reads platform settings" on public.platform_settings for select to anon, authenticated using (true);
drop policy if exists "platform admins edit platform settings" on public.platform_settings;
create policy "platform admins edit platform settings" on public.platform_settings
  for update to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());
grant select on public.platform_settings to anon, authenticated;
grant update on public.platform_settings to authenticated;

-- ---------- access requests: a few more fields ----------
alter table public.access_requests add column if not exists months integer not null default 1;
alter table public.access_requests add column if not exists payment_method text;
alter table public.access_requests add column if not exists wanted_slug text;
do $$ begin
  alter table public.access_requests add constraint access_requests_months_check check (months between 1 and 24);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.access_requests add constraint access_requests_method_check
    check (payment_method is null or payment_method in ('jazzcash', 'easypaisa', 'bank', 'raast'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.access_requests add constraint access_requests_text_lengths check (
    length(coalesce(address, '')) <= 300 and length(coalesce(tenant_contact, '')) <= 100
    and length(coalesce(transaction_id, '')) <= 60 and length(coalesce(wanted_slug, '')) <= 30
    and length(coalesce(plan, '')) <= 20 and length(coalesce(reject_reason, '')) <= 300
  );
exception when duplicate_object then null; end $$;

-- New requests from anyone; renewals only by a member of that organization.
drop policy if exists "anyone can submit access request" on public.access_requests;
create policy "anyone can submit access request" on public.access_requests
  for insert to anon
  with check (status = 'pending' and reviewed_by is null and reviewed_at is null and reject_reason is null
              and kind = 'new' and organization_id is null);
drop policy if exists "owners submit access or renewal request" on public.access_requests;
create policy "owners submit access or renewal request" on public.access_requests
  for insert to authenticated
  with check (status = 'pending' and reviewed_by is null and reviewed_at is null and reject_reason is null
              and ((kind = 'new' and organization_id is null)
                   or (kind = 'renewal' and organization_id is not null and public.is_member(organization_id))));

-- Stop the form being flooded: max 3 requests per WhatsApp number or email a day,
-- and 100 new requests an hour overall.
create or replace function public.limit_access_requests()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if (select count(*) from public.access_requests
      where (whatsapp = new.whatsapp or lower(email) = lower(new.email))
        and created_at > now() - interval '1 day') >= 3
     or (select count(*) from public.access_requests where created_at > now() - interval '1 hour') >= 100 then
    raise exception 'HOSTELRY_TOO_MANY_REQUESTS' using errcode = 'P0001', hint = 'too_many';
  end if;
  return new;
end;
$$;
drop trigger if exists access_requests_limit on public.access_requests;
create trigger access_requests_limit before insert on public.access_requests
  for each row execute function public.limit_access_requests();

-- ============================================================
-- Read-only after the plan ends
-- ------------------------------------------------------------
-- plan_expires_at null (all existing hostels) = never expires.
-- Plan ended: 7 more days to renew (grace), then view only.
-- ============================================================
create or replace function public.org_is_writable(p_org uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select coalesce((
    select not (o.status in ('read_only', 'suspended')
                or (o.plan_expires_at is not null and o.plan_expires_at + interval '7 days' < now()))
    from public.organizations o where o.id = p_org
  ), true);
$$;

create or replace function public.hostel_is_writable(p_hostel uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select coalesce((select public.org_is_writable(h.organization_id) from public.hostels h where h.id = p_hostel), true);
$$;

revoke all on function public.org_is_writable(uuid) from public;
revoke all on function public.hostel_is_writable(uuid) from public;
grant execute on function public.org_is_writable(uuid) to authenticated;
grant execute on function public.hostel_is_writable(uuid) to authenticated;

-- Only changes made by a logged-in person are checked. The nightly rent job
-- and the server functions (no login) keep working, so dues still add up.
create or replace function public.guard_read_only()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_hostel uuid;
begin
  if auth.uid() is null then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    v_hostel := old.hostel_id;
  else
    v_hostel := new.hostel_id;
    -- A plain unpaid rent row (made by rent generation) is not a change by the owner.
    if tg_table_name = 'payments' and tg_op = 'INSERT' then
      if not new.paid and coalesce(new.paid_amount, 0) = 0 then return new; end if;
    end if;
    -- Rent generation marking an old month as "carried forward" is not either.
    if tg_table_name = 'payments' and tg_op = 'UPDATE' then
      if (to_jsonb(new) - 'rolled_forward') = (to_jsonb(old) - 'rolled_forward') then return new; end if;
    end if;
  end if;

  if not public.hostel_is_writable(v_hostel) then
    raise exception 'HOSTELRY_READ_ONLY: plan ended, renew to make changes' using errcode = 'P0001', hint = 'read_only';
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['rooms', 'students', 'payments', 'expenses', 'staff', 'salary_payments',
                           'guests', 'staff_advances', 'deposit_entries', 'receipts']
  loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists %I on public.%I', t || '_read_only', t);
      execute format('create trigger %I before insert or update or delete on public.%I
                        for each row execute function public.guard_read_only()', t || '_read_only', t);
    end if;
  end loop;
end $$;

-- ============================================================
-- Plan limits (beds, hostels). Only for organizations that have a plan.
-- ============================================================
create or replace function public.org_plan(p_org uuid)
returns public.plans
language sql stable security definer
set search_path = public
as $$
  select p.* from public.organizations o join public.plans p on p.id = o.plan where o.id = p_org;
$$;
revoke all on function public.org_plan(uuid) from public, anon, authenticated;

create or replace function public.enforce_bed_limit()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_plan public.plans;
  v_used integer;
begin
  if auth.uid() is null then return new; end if;
  -- Making a room smaller is always allowed.
  if tg_op = 'UPDATE' and new.beds <= old.beds and new.hostel_id = old.hostel_id then return new; end if;

  select organization_id into v_org from public.hostels where id = new.hostel_id;
  v_plan := public.org_plan(v_org);
  if v_plan.id is null or v_plan.max_beds is null then return new; end if;

  select coalesce(sum(r.beds), 0) into v_used
  from public.rooms r join public.hostels h on h.id = r.hostel_id
  where h.organization_id = v_org and r.id <> new.id;

  if v_used + new.beds > v_plan.max_beds then
    raise exception 'HOSTELRY_PLAN_BEDS: your plan allows % beds', v_plan.max_beds
      using errcode = 'P0001', hint = 'plan_beds';
  end if;
  return new;
end;
$$;
drop trigger if exists rooms_plan_beds on public.rooms;
create trigger rooms_plan_beds before insert or update of beds, hostel_id on public.rooms
  for each row execute function public.enforce_bed_limit();

create or replace function public.enforce_hostel_limit()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_plan public.plans;
begin
  if auth.uid() is null or new.organization_id is null then return new; end if;
  v_plan := public.org_plan(new.organization_id);
  if v_plan.id is null then return new; end if;
  if (select count(*) from public.hostels where organization_id = new.organization_id) >= v_plan.max_hostels then
    raise exception 'HOSTELRY_PLAN_HOSTELS: your plan allows % hostels', v_plan.max_hostels
      using errcode = 'P0001', hint = 'plan_hostels';
  end if;
  return new;
end;
$$;
-- "zz" so it runs after hostels_ensure_organization has filled organization_id.
drop trigger if exists hostels_zz_plan_limit on public.hostels;
create trigger hostels_zz_plan_limit before insert on public.hostels
  for each row execute function public.enforce_hostel_limit();

-- ============================================================
-- my_plan(): what the owner's banner shows
-- state: none (no plan, never ends) | active | expiring (7 days left)
--        | grace (ended, 7 days to renew) | read_only | suspended
-- ============================================================
create or replace function public.my_plan()
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_org public.organizations;
  v_plan public.plans;
  v_state text;
  v_days integer;
begin
  select o.* into v_org
  from public.members m join public.organizations o on o.id = m.organization_id
  where m.user_id = auth.uid() and m.role = 'owner'
  order by (o.id = auth.uid()) desc, o.created_at
  limit 1;
  if v_org.id is null then return null; end if;
  select * into v_plan from public.plans where id = v_org.plan;

  if v_org.status = 'suspended' then v_state := 'suspended';
  elsif v_org.status = 'read_only' then v_state := 'read_only';
  elsif v_org.plan_expires_at is null then v_state := 'none';
  elsif now() > v_org.plan_expires_at + interval '7 days' then v_state := 'read_only';
  elsif now() > v_org.plan_expires_at then v_state := 'grace';
  elsif v_org.plan_expires_at - now() <= interval '7 days' then v_state := 'expiring';
  else v_state := 'active';
  end if;

  v_days := case
    when v_org.plan_expires_at is null then null
    when v_state = 'grace' then ceil(extract(epoch from (v_org.plan_expires_at + interval '7 days' - now())) / 86400)::int
    else greatest(0, ceil(extract(epoch from (v_org.plan_expires_at - now())) / 86400)::int)
  end;

  return jsonb_build_object(
    'organizationId', v_org.id,
    'plan', v_org.plan,
    'planName', v_plan.name,
    'price', v_plan.price,
    'maxBeds', v_plan.max_beds,
    'maxHostels', v_plan.max_hostels,
    'expiresAt', v_org.plan_expires_at,
    'state', v_state,
    'daysLeft', v_days,
    'bedsUsed', (select coalesce(sum(r.beds), 0) from public.rooms r join public.hostels h on h.id = r.hostel_id where h.organization_id = v_org.id),
    'renewalPending', exists (select 1 from public.access_requests a where a.organization_id = v_org.id and a.kind = 'renewal' and a.status = 'pending')
  );
end;
$$;
revoke all on function public.my_plan() from public, anon;
grant execute on function public.my_plan() to authenticated;

-- ============================================================
-- Admin panel functions (platform admins only)
-- ============================================================
create or replace function public.require_platform_admin()
returns void
language plpgsql stable security definer
set search_path = public
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public.require_platform_admin() from public, anon;
grant execute on function public.require_platform_admin() to authenticated;

-- Every client with plan, expiry, owner login and size.
create or replace function public.admin_organizations()
returns jsonb
language plpgsql stable security definer
set search_path = public, auth
as $$
begin
  perform public.require_platform_admin();
  return coalesce((
    select jsonb_agg(row_to_json(x) order by x.created_at desc)
    from (
      select o.id, o.name, o.display_name, o.slug, o.plan, o.plan_expires_at, o.status, o.created_at,
             o.logo_url, o.primary_color, o.contact_phone, o.contact_whatsapp, o.address, o.show_powered_by,
             (select u.email from public.members m join auth.users u on u.id = m.user_id
               where m.organization_id = o.id and m.role = 'owner' order by m.created_at limit 1) as owner_email,
             (select h.phone from public.hostels h where h.id = o.id) as owner_phone,
             (select count(*) from public.hostels h where h.organization_id = o.id) as hostels,
             (select coalesce(sum(r.beds), 0) from public.rooms r join public.hostels h on h.id = r.hostel_id where h.organization_id = o.id) as beds,
             (select count(*) from public.students s join public.hostels h on h.id = s.hostel_id where h.organization_id = o.id and s.active) as tenants
      from public.organizations o
    ) x
  ), '[]'::jsonb);
end;
$$;

-- Add months to a plan (from today, or from the current end date if still running).
create or replace function public.admin_extend_plan(p_org uuid, p_months integer, p_plan text default null)
returns timestamptz
language plpgsql security definer
set search_path = public
as $$
declare
  v_new timestamptz;
begin
  perform public.require_platform_admin();
  if p_months is null or p_months not between 1 and 36 then
    raise exception 'months must be 1 to 36' using errcode = 'P0001', hint = 'months';
  end if;
  if p_plan is not null and not exists (select 1 from public.plans where id = p_plan) then
    raise exception 'unknown plan' using errcode = 'P0001', hint = 'plan';
  end if;
  update public.hostels set status = 'active' where organization_id = p_org and status <> 'active';
  update public.organizations
  set plan = coalesce(p_plan, plan),
      plan_expires_at = greatest(coalesce(plan_expires_at, now()), now()) + make_interval(months => p_months),
      status = 'active'
  where id = p_org
  returning plan_expires_at into v_new;
  if v_new is null then raise exception 'organization not found' using errcode = 'P0002'; end if;
  return v_new;
end;
$$;

-- active | suspended (cannot open the app) | read_only (can look, cannot change)
create or replace function public.admin_set_status(p_org uuid, p_status text)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  perform public.require_platform_admin();
  if p_status not in ('active', 'suspended', 'read_only') then
    raise exception 'bad status' using errcode = 'P0001', hint = 'status';
  end if;
  -- Hostels first (their status is mirrored to the organization), then the organization.
  update public.hostels set status = case when p_status = 'suspended' then 'suspended' else 'active' end
  where organization_id = p_org;
  update public.organizations set status = p_status where id = p_org;
end;
$$;

create or replace function public.admin_set_slug(p_org uuid, p_slug text)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  v_slug text := nullif(lower(trim(coalesce(p_slug, ''))), '');
begin
  perform public.require_platform_admin();
  if v_slug is not null and (v_slug !~ '^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$' or public.is_reserved_slug(v_slug)) then
    raise exception 'bad link' using errcode = 'P0001', hint = 'invalid';
  end if;
  if v_slug is not null and exists (select 1 from public.organizations where slug = v_slug and id <> p_org) then
    raise exception 'link taken' using errcode = 'P0001', hint = 'taken';
  end if;
  update public.organizations set slug = v_slug where id = p_org;
end;
$$;

-- Branding fixes for a client, including the "Powered by Hostelry" switch
-- (owners cannot change that one themselves).
create or replace function public.admin_update_branding(
  p_org uuid, p_display_name text, p_color text, p_whatsapp text, p_address text, p_show_powered_by boolean)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  perform public.require_platform_admin();
  if p_color is not null and p_color !~ '^#[0-9a-fA-F]{6}$' then
    raise exception 'bad colour' using errcode = 'P0001', hint = 'color';
  end if;
  if p_whatsapp is not null and p_whatsapp !~ '^92[0-9]{10}$' then
    raise exception 'bad phone' using errcode = 'P0001', hint = 'phone';
  end if;
  update public.organizations
  set display_name = nullif(trim(coalesce(p_display_name, '')), ''),
      primary_color = p_color,
      contact_whatsapp = p_whatsapp,
      contact_phone = coalesce(p_whatsapp, contact_phone),
      address = nullif(trim(coalesce(p_address, '')), ''),
      show_powered_by = coalesce(p_show_powered_by, true)
  where id = p_org;
end;
$$;

-- Renewal paid: extend the plan by the months paid for, and close the request.
create or replace function public.admin_approve_renewal(p_request uuid)
returns timestamptz
language plpgsql security definer
set search_path = public
as $$
declare
  r public.access_requests;
  v_new timestamptz;
begin
  perform public.require_platform_admin();
  select * into r from public.access_requests where id = p_request and kind = 'renewal' and status = 'pending' for update;
  if r.id is null then raise exception 'request not found' using errcode = 'P0002'; end if;
  v_new := public.admin_extend_plan(r.organization_id, r.months, case when exists (select 1 from public.plans where id = r.plan) then r.plan end);
  update public.access_requests set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now() where id = p_request;
  return v_new;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array['admin_organizations()', 'admin_extend_plan(uuid, integer, text)', 'admin_set_status(uuid, text)',
                           'admin_set_slug(uuid, text)', 'admin_approve_renewal(uuid)',
                           'admin_update_branding(uuid, text, text, text, text, boolean)']
  loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ============================================================
-- provision_access_request(): turns an approved request into a
-- ready workspace. Called ONLY by the approve-access server function
-- (service role), right after it creates the login. Never by the app.
-- ============================================================
create or replace function public.provision_access_request(p_request uuid, p_user uuid, p_admin uuid, p_logo_url text default null)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  r public.access_requests;
  v_org uuid;
  v_slug text;
  v_contact text;
  i integer;
begin
  select * into r from public.access_requests where id = p_request and kind = 'new' and status = 'pending' for update;
  if r.id is null then raise exception 'request not found or already done' using errcode = 'P0002'; end if;

  -- Main hostel: id = the new login's id (the rule the Expo app also uses).
  -- The sign-up trigger may already have made it as "pending"; finish it.
  insert into public.hostels (id, name, owner_name, phone, status, city, address)
  values (p_user, r.hostel_names[1], r.owner_name, r.whatsapp, 'active', r.city, r.address)
  on conflict (id) do update
    set name = excluded.name, owner_name = excluded.owner_name, phone = excluded.phone,
        status = 'active', city = excluded.city, address = excluded.address;

  select organization_id into v_org from public.hostels where id = p_user;
  insert into public.members (organization_id, user_id, role) values (v_org, p_user, 'owner')
  on conflict (organization_id, user_id) do nothing;

  v_slug := lower(trim(coalesce(r.wanted_slug, '')));
  if v_slug !~ '^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$' or public.is_reserved_slug(v_slug)
     or exists (select 1 from public.organizations where slug = v_slug and id <> v_org) then
    v_slug := null;
  end if;
  v_contact := regexp_replace(coalesce(r.tenant_contact, ''), '\D', '', 'g');
  if v_contact ~ '^03[0-9]{9}$' then v_contact := '92' || substr(v_contact, 2); end if;
  if v_contact !~ '^92[0-9]{10}$' then v_contact := r.whatsapp; end if;

  update public.organizations
  set name = r.hostel_names[1],
      display_name = r.hostel_names[1],
      primary_color = coalesce(r.brand_color, primary_color),
      logo_url = coalesce(p_logo_url, logo_url),
      contact_phone = v_contact,
      contact_whatsapp = v_contact,
      address = coalesce(r.address, address),
      plan = case when exists (select 1 from public.plans where id = r.plan) then r.plan else 'starter' end,
      plan_expires_at = now() + make_interval(months => r.months),
      slug = coalesce(slug, v_slug),
      status = 'active'
  where id = v_org;

  -- More hostels from the form (needs 0012).
  for i in 2 .. coalesce(cardinality(r.hostel_names), 1) loop
    if length(trim(r.hostel_names[i])) >= 2 then
      insert into public.hostels (id, name, owner_name, phone, status, organization_id, city)
      values (gen_random_uuid(), trim(r.hostel_names[i]), r.owner_name, r.whatsapp, 'active', v_org, r.city);
    end if;
  end loop;

  -- Owner profile, so the one-time "Welcome" screen is already done.
  insert into public.app_settings (hostel_id, key, value) values
    (p_user, 'ownerName', r.owner_name),
    (p_user, 'hostelName', r.hostel_names[1]),
    (p_user, 'ownerPhone', r.whatsapp),
    (p_user, 'onboardingDone', 'true')
  on conflict (hostel_id, key) do update set value = excluded.value;

  update public.access_requests
  set status = 'approved', organization_id = v_org, reviewed_by = p_admin, reviewed_at = now()
  where id = p_request;
  return v_org;
end;
$$;

-- If making the workspace failed after the login was made, remove what the
-- sign-up trigger created for that brand-new login (it has no data yet).
create or replace function public.discard_failed_provision(p_user uuid)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  v_org uuid;
begin
  select organization_id into v_org from public.hostels where id = p_user;
  if exists (select 1 from public.rooms where hostel_id = p_user) or exists (select 1 from public.students where hostel_id = p_user) then
    return; -- not a fresh login: never delete real data
  end if;
  delete from public.app_settings where hostel_id = p_user;
  delete from public.members where user_id = p_user;
  delete from public.hostels where id = p_user;
  if v_org is not null and not exists (select 1 from public.hostels where organization_id = v_org) then
    delete from public.organizations where id = v_org;
  end if;
end;
$$;

revoke all on function public.provision_access_request(uuid, uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.discard_failed_provision(uuid) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.provision_access_request(uuid, uuid, uuid, text) to service_role;
    grant execute on function public.discard_failed_provision(uuid) to service_role;
  end if;
end $$;

-- ============================================================
-- Demo account: fill an EMPTY hostel with sample Pakistani data
-- (for sales calls). Refuses if the hostel already has rooms or tenants.
-- ============================================================
create or replace function public.seed_demo_data(p_hostel uuid)
returns integer
language plpgsql security definer
set search_path = public
as $$
declare
  v_room uuid[];
  v_names text[] := array['Ali Raza', 'Hamza Khan', 'Usman Tariq', 'Bilal Ahmed', 'Saad Malik', 'Zain Abbas',
                          'Fahad Iqbal', 'Hassan Shah', 'Talha Javed', 'Umer Farooq', 'Danish Akhtar', 'Asad Mehmood'];
  v_inst text[] := array['UET Lahore', 'Punjab University', 'FAST', 'LUMS', 'COMSATS', 'UCP'];
  v_today date := (now() at time zone 'Asia/Karachi')::date;
  v_count integer := 0;
  i integer;
  v_join date;
begin
  perform public.require_platform_admin();
  if not exists (select 1 from public.hostels where id = p_hostel) then
    raise exception 'hostel not found' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.rooms where hostel_id = p_hostel) or exists (select 1 from public.students where hostel_id = p_hostel) then
    raise exception 'hostel is not empty' using errcode = 'P0001', hint = 'not_empty';
  end if;

  with ins as (
    insert into public.rooms (hostel_id, name, beds, floor, type)
    values (p_hostel, '101', 3, 1, 'Shared'), (p_hostel, '102', 3, 1, 'Shared'), (p_hostel, '103', 2, 1, 'Shared'),
           (p_hostel, '201', 4, 2, 'Shared'), (p_hostel, '202', 2, 2, 'Shared')
    returning id, name
  )
  select array_agg(id order by name) into v_room from ins;

  for i in 1 .. array_length(v_names, 1) loop
    v_join := (date_trunc('month', v_today) - make_interval(months => (i % 4)))::date + ((i * 3) % 25);
    insert into public.students (hostel_id, name, phone, cnic, room_id, bed, rent, join_date, pay_method, father_name, institute)
    values (
      p_hostel, v_names[i],
      '92300' || lpad((1000000 + i * 76543)::text, 7, '0'),
      '35202-' || lpad((1234500 + i)::text, 7, '0') || '-' || (i % 9 + 1)::text,
      v_room[1 + ((i - 1) % 5)], 'Bed ' || chr(64 + 1 + ((i - 1) / 5)),
      case when (i - 1) % 5 = 4 then 18000 else 12000 + (i % 3) * 1000 end,
      v_join, case when i % 3 = 0 then 'JazzCash' else 'Cash' end,
      'Muhammad ' || split_part(v_names[i], ' ', 2), v_inst[1 + i % 6]
    );
    v_count := v_count + 1;
  end loop;

  perform public.generate_rent_rows(p_hostel, v_today);
  -- Older months paid; this month: some paid, some part paid, some not yet.
  update public.payments set paid = true, paid_amount = amount, paid_date = make_date(year, month, 5)
  where hostel_id = p_hostel and make_date(year, month, 1) < date_trunc('month', v_today)::date;
  update public.payments p set paid = true, paid_amount = p.amount, paid_date = v_today
  where p.hostel_id = p_hostel and not p.paid and p.student_id in (
    select id from public.students where hostel_id = p_hostel and name in ('Ali Raza', 'Usman Tariq', 'Saad Malik', 'Fahad Iqbal', 'Talha Javed'));
  update public.payments p set paid_amount = p.amount / 2, paid_date = v_today
  where p.hostel_id = p_hostel and not p.paid and p.student_id in (
    select id from public.students where hostel_id = p_hostel and name in ('Hamza Khan', 'Zain Abbas'));

  insert into public.staff (hostel_id, name, role, salary, phone) values
    (p_hostel, 'Muhammad Aslam', 'Warden', 30000, '923001112233'),
    (p_hostel, 'Shakeel', 'Cook', 25000, '923004445566'),
    (p_hostel, 'Nadeem', 'Guard', 22000, '923007778899');
  insert into public.expenses (hostel_id, category, amount, description, date) values
    (p_hostel, 'Electricity', 38500, 'LESCO bill', v_today - 6),
    (p_hostel, 'Gas', 9200, 'SNGPL bill', v_today - 5),
    (p_hostel, 'Groceries', 54000, 'Mess ration', v_today - 3),
    (p_hostel, 'Internet', 4500, 'PTCL fiber', v_today - 2);
  insert into public.guests (hostel_id, name, phone, room_id, bed, daily_rate, days, total_amount, check_in_date, check_out_date)
  values (p_hostel, 'Kamran Yousaf', '923211234567', v_room[4], 'Bed D', 2000, 2, 4000, v_today - 1, v_today + 1);
  return v_count;
end;
$$;
revoke all on function public.seed_demo_data(uuid) from public, anon;
grant execute on function public.seed_demo_data(uuid) to authenticated;
