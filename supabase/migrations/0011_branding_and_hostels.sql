-- ============================================================
-- 0011 — Their own branded app (Phase 6)
--   get_public_branding(slug): what the login page shows BEFORE login
--     (name, logo, colour, powered-by). Nothing else is public.
--   claim_app_link(slug): the owner picks their app link once
--     (alhamd -> /h/alhamd or alhamd.<domain>). Later changes: platform admin.
--   my_hostels(): the hostels this login can open (for the switcher).
--   add_hostel(name, city, address): adds another hostel to the owner's
--     organization. Needs 0012 (see that file) to work.
-- Additive only and safe to run twice. The Expo app ignores all of this.
-- ============================================================

create or replace function public.get_public_branding(p_slug text)
returns jsonb
language sql stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'slug', o.slug,
    'name', coalesce(nullif(o.display_name, ''), o.name),
    'logoUrl', o.logo_url,
    'color', o.primary_color,
    'showPoweredBy', o.show_powered_by
  )
  from public.organizations o
  where o.slug = lower(trim(p_slug))
    and o.status <> 'suspended';
$$;

revoke all on function public.get_public_branding(text) from public;
grant execute on function public.get_public_branding(text) to anon, authenticated;

-- Words that can never be an app link.
create or replace function public.is_reserved_slug(p_slug text)
returns boolean
language sql immutable
as $$
  select p_slug = any (array[
    'www', 'app', 'api', 'admin', 'mail', 'help', 'support', 'hostelry', 'login', 'static',
    'assets', 'cdn', 'test', 'dev', 'staging', 'demo', 'h', 'r', 'status', 'blog'
  ]);
$$;

create or replace function public.claim_app_link(p_slug text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slug text := lower(trim(coalesce(p_slug, '')));
  v_org uuid;
  v_current text;
begin
  select m.organization_id into v_org
  from public.members m
  where m.user_id = auth.uid() and m.role = 'owner'
  order by m.created_at
  limit 1;
  if v_org is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select slug into v_current from public.organizations where id = v_org;
  if v_current is not null then
    raise exception 'link already set' using errcode = 'P0001', hint = 'already_set';
  end if;
  if v_slug !~ '^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$' or public.is_reserved_slug(v_slug) then
    raise exception 'bad link' using errcode = 'P0001', hint = 'invalid';
  end if;
  if exists (select 1 from public.organizations where slug = v_slug) then
    raise exception 'link taken' using errcode = 'P0001', hint = 'taken';
  end if;

  update public.organizations set slug = v_slug, updated_at = now() where id = v_org;
  return v_slug;
end;
$$;

revoke all on function public.claim_app_link(text) from public, anon;
grant execute on function public.claim_app_link(text) to authenticated;

-- Hostels this login can open, own account first.
create or replace function public.my_hostels()
returns table (id uuid, name text, city text, address text, status text, organization_id uuid, is_primary boolean)
language sql stable
security definer
set search_path = public
as $$
  select h.id, h.name, h.city, h.address, h.status, h.organization_id, h.id = auth.uid()
  from public.hostels h
  where public.can_access_hostel(h.id)
  order by (h.id = auth.uid()) desc, h.created_at;
$$;

revoke all on function public.my_hostels() from public, anon;
grant execute on function public.my_hostels() to authenticated;

-- Another hostel for the same owner. It belongs to the owner's organization,
-- so the same login, plan and branding cover it. Active only while the
-- organization's own account is active.
create or replace function public.add_hostel(p_name text, p_city text, p_address text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_status text;
  v_owner public.hostels;
  v_id uuid := gen_random_uuid();
  v_count integer;
begin
  select m.organization_id into v_org
  from public.members m
  where m.user_id = auth.uid() and m.role = 'owner'
  order by m.created_at
  limit 1;
  if v_org is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if length(trim(coalesce(p_name, ''))) < 2 then
    raise exception 'name needed' using errcode = 'P0001', hint = 'name';
  end if;

  select count(*) into v_count from public.hostels where organization_id = v_org;
  if v_count >= 20 then
    raise exception 'too many hostels' using errcode = 'P0001', hint = 'limit';
  end if;

  select * into v_owner from public.hostels where id = auth.uid();
  select status into v_status from public.organizations where id = v_org;

  insert into public.hostels (id, name, owner_name, phone, status, organization_id, city, address)
  values (
    v_id, trim(p_name), coalesce(v_owner.owner_name, ''), coalesce(v_owner.phone, ''),
    case when coalesce(v_owner.status, v_status) = 'active' then 'active' else 'pending' end,
    v_org, nullif(trim(p_city), ''), nullif(trim(p_address), '')
  );
  return v_id;
end;
$$;

revoke all on function public.add_hostel(text, text, text) from public, anon;
grant execute on function public.add_hostel(text, text, text) to authenticated;

-- Install details for "Add to Home Screen" (the web app manifest), per hostel.
-- The browser loads it straight from Supabase:
--   /rest/v1/rpc/get_app_manifest?p_slug=alhamd&p_origin=https://...
-- so it works the same on Netlify, Vercel or any other host.
-- Public on purpose: only name, logo and colour, same as the login page.
create or replace function public.get_app_manifest(p_slug text, p_origin text)
returns jsonb
language sql stable
security definer
set search_path = public
as $$
  with o as (
    select coalesce(nullif(display_name, ''), name) as name, logo_url, primary_color, slug
    from public.organizations
    where slug = lower(trim(p_slug)) and status <> 'suspended'
  ),
  base as (
    select case when p_origin ~ '^https?://[A-Za-z0-9.-]+(:[0-9]{1,5})?$' then p_origin end as origin
  )
  select jsonb_build_object(
    'id', base.origin || '/h/' || o.slug,
    'name', o.name,
    'short_name', left(o.name, 12),
    'start_url', base.origin || '/h/' || o.slug,
    'scope', base.origin || '/',
    'display', 'standalone',
    'orientation', 'portrait',
    'background_color', '#ffffff',
    'theme_color', coalesce(o.primary_color, '#000000'),
    'icons', case
      when o.logo_url is not null then jsonb_build_array(
        jsonb_build_object('src', o.logo_url, 'sizes', '512x512', 'type', 'image/png', 'purpose', 'any'))
      else jsonb_build_array(
        jsonb_build_object('src', base.origin || '/icon-192.png', 'sizes', '192x192', 'type', 'image/png'),
        jsonb_build_object('src', base.origin || '/icon-512.png', 'sizes', '512x512', 'type', 'image/png'))
    end
  )
  from o, base
  where base.origin is not null;
$$;

revoke all on function public.get_app_manifest(text, text) from public;
grant execute on function public.get_app_manifest(text, text) to anon, authenticated;
