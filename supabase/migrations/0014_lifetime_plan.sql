-- ============================================================
-- 0014 — One lifetime plan (pay once, use forever)
-- ------------------------------------------------------------
-- Run AFTER 0013. Additive and safe to run more than once.
--   * plans.lifetime: a lifetime plan never ends (no expiry date,
--     so no renewal banner and never view only).
--   * Adds the "Lifetime" plan and hides the old monthly plans from
--     the Get access form (they stay in the table, nothing is deleted).
--   * Approving a request: lifetime -> no end date; the app link is
--     made from the hostel name automatically (al-hamd, al-hamd-2, ...).
-- Existing clients and the Expo app: unchanged.
-- ============================================================

alter table public.plans add column if not exists lifetime boolean not null default false;

insert into public.plans (id, name, price, max_beds, max_hostels, custom_domain, sort, active, lifetime)
values ('lifetime', 'Lifetime', 25000, null, 5, false, 0, true, true)
on conflict (id) do update set lifetime = true, active = true;

-- Only the lifetime plan is offered for now (turn others back on in the table if needed).
update public.plans set active = false where id in ('starter', 'standard', 'pro') and active;

-- App link from a hostel name: "Al-Hamd Boys Hostel" -> "al-hamd"; null if nothing usable.
create or replace function public.slug_from_name(p_name text)
returns text
language plpgsql immutable
as $$
declare
  v text := lower(coalesce(p_name, ''));
begin
  v := regexp_replace(v, '\m(boys?|girls?|hostels?|pg|the)\M', ' ', 'g');
  v := regexp_replace(v, '[^a-z0-9]+', '-', 'g');
  v := trim(both '-' from v);
  v := trim(both '-' from left(v, 26));
  if v ~ '^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$' then return v; end if;
  return null;
end;
$$;

create or replace function public.provision_access_request(p_request uuid, p_user uuid, p_admin uuid, p_logo_url text default null)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  r public.access_requests;
  v_plan public.plans;
  v_org uuid;
  v_slug text;
  v_base text;
  v_contact text;
  i integer;
begin
  select * into r from public.access_requests where id = p_request and kind = 'new' and status = 'pending' for update;
  if r.id is null then raise exception 'request not found or already done' using errcode = 'P0002'; end if;

  select * into v_plan from public.plans where id = r.plan;
  if v_plan.id is null then
    select * into v_plan from public.plans where active order by lifetime desc, sort limit 1;
  end if;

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

  -- App link: the one asked for, else made from the hostel name; never a taken one.
  v_base := lower(trim(coalesce(r.wanted_slug, '')));
  if v_base !~ '^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$' or public.is_reserved_slug(v_base) then
    v_base := public.slug_from_name(r.hostel_names[1]);
  end if;
  v_slug := null;
  if v_base is not null and not public.is_reserved_slug(v_base) then
    for i in 1 .. 50 loop
      v_slug := case when i = 1 then v_base else v_base || '-' || i end;
      exit when not exists (select 1 from public.organizations where slug = v_slug and id <> v_org);
      v_slug := null;
    end loop;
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
      plan = v_plan.id,
      plan_expires_at = case when coalesce(v_plan.lifetime, false) then null else now() + make_interval(months => r.months) end,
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

revoke all on function public.provision_access_request(uuid, uuid, uuid, text) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.provision_access_request(uuid, uuid, uuid, text) to service_role;
  end if;
end $$;

-- Admin: "Make lifetime" on a client = lifetime plan, no end date, open.
create or replace function public.admin_make_lifetime(p_org uuid)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  v_plan text;
begin
  perform public.require_platform_admin();
  select id into v_plan from public.plans where lifetime order by sort limit 1;
  update public.hostels set status = 'active' where organization_id = p_org and status <> 'active';
  update public.organizations set plan = coalesce(v_plan, plan), plan_expires_at = null, status = 'active' where id = p_org;
end;
$$;
revoke all on function public.admin_make_lifetime(uuid) from public, anon;
grant execute on function public.admin_make_lifetime(uuid) to authenticated;
