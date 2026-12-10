-- ============================================================
-- 0002 — One organization per existing hostel
-- ------------------------------------------------------------
-- For every hostel that has no organization yet:
--   1. create an organization with the SAME id as the hostel
--      (= the owner's auth user id), copying name, phone and status;
--   2. link the hostel to it;
--   3. make the owner an 'owner' member.
-- Then copy owner profile details from app_settings where present.
--
-- Only ADDS rows and fills the new organization_id column.
-- No existing data is changed or deleted. Safe to run more than once.
-- Run 0001 first.
-- ============================================================

-- 1. Organizations
insert into public.organizations (id, name, display_name, contact_phone, status, created_at)
select
  h.id,
  h.name,
  h.name,
  nullif(h.phone, ''),
  case when h.status in ('pending', 'active', 'suspended') then h.status else 'pending' end,
  h.created_at
from public.hostels h
where h.organization_id is null
on conflict (id) do nothing;

-- 2. Link hostels
update public.hostels
set organization_id = id
where organization_id is null
  and exists (select 1 from public.organizations o where o.id = hostels.id);

-- 3. Owner memberships (only where the auth user still exists)
insert into public.members (organization_id, user_id, role)
select h.organization_id, h.id, 'owner'
from public.hostels h
join auth.users u on u.id = h.id
where h.organization_id is not null
on conflict (organization_id, user_id) do nothing;

-- 4. Prefer the profile the owner set in the app (app_settings) for the
--    display name and phone, if they filled it in. Only fills empty values.
update public.organizations o
set display_name = s.value
from public.app_settings s
where s.hostel_id = o.id
  and s.key = 'hostelName'
  and length(trim(s.value)) > 0
  and (o.display_name is null or o.display_name = o.name);

update public.organizations o
set contact_phone = s.value
from public.app_settings s
where s.hostel_id = o.id
  and s.key = 'ownerPhone'
  and length(trim(s.value)) > 0
  and o.contact_phone is null;

-- ------------------------------------------------------------
-- Check (optional): every hostel should now have an organization.
--   select count(*) as hostels_without_org from hostels where organization_id is null;
-- Expected result: 0
-- ------------------------------------------------------------
