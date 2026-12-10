-- ============================================================
-- 0005 — File storage buckets with access rules
-- ------------------------------------------------------------
-- Every file lives in a folder named after its organization:
--     <organization_id>/<anything>
-- e.g. tenant-docs/8f1c.../students/<student_id>/cnic-front.jpg
-- Members can only reach their own organization's folder.
--
--   logos           PUBLIC read (login page, receipts, PWA icon), 2 MB, images
--   tenant-docs     private: CNIC photos, tenant photos, 5 MB, images/PDF
--   payment-proofs  private: payment screenshots, 5 MB, images/PDF
--   receipts        private: generated receipt images/PDFs, 5 MB
--
-- "Get access" form (logged-out visitors, Phase 7) may only UPLOAD into
--   logos/access-requests/...  and  payment-proofs/access-requests/...
-- and can never read anything back. Only platform admins read those.
--
-- Safe to run more than once.
-- ============================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('logos',          'logos',          true,  2097152, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']),
  ('tenant-docs',    'tenant-docs',    false, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'application/pdf']),
  ('payment-proofs', 'payment-proofs', false, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'application/pdf']),
  ('receipts',       'receipts',       false, 5242880, array['image/png', 'image/jpeg', 'application/pdf'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Organization id from the first folder of a file path, or null if the
-- folder is not a valid id (never raises an error).
create or replace function public.storage_org_id(p_name text)
returns uuid
language plpgsql immutable
as $$
declare
  v_first text := split_part(p_name, '/', 1);
begin
  if v_first ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return v_first::uuid;
  end if;
  return null;
end;
$$;

-- ---------- members: their own organization's folder ----------
drop policy if exists "hostelry members read org files" on storage.objects;
create policy "hostelry members read org files" on storage.objects
  for select to authenticated
  using (
    bucket_id in ('logos', 'tenant-docs', 'payment-proofs', 'receipts')
    and public.is_member(public.storage_org_id(name))
  );

drop policy if exists "hostelry members upload org files" on storage.objects;
create policy "hostelry members upload org files" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('tenant-docs', 'payment-proofs', 'receipts')
    and public.is_member(public.storage_org_id(name))
  );

drop policy if exists "hostelry members update org files" on storage.objects;
create policy "hostelry members update org files" on storage.objects
  for update to authenticated
  using (
    bucket_id in ('tenant-docs', 'payment-proofs', 'receipts')
    and public.is_member(public.storage_org_id(name))
  )
  with check (
    bucket_id in ('tenant-docs', 'payment-proofs', 'receipts')
    and public.is_member(public.storage_org_id(name))
  );

drop policy if exists "hostelry members delete org files" on storage.objects;
create policy "hostelry members delete org files" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('tenant-docs', 'payment-proofs', 'receipts')
    and public.is_member(public.storage_org_id(name))
  );

-- Logos: only owners/managers change their organization's logo.
drop policy if exists "hostelry owners manage logo" on storage.objects;
create policy "hostelry owners manage logo" on storage.objects
  for all to authenticated
  using (bucket_id = 'logos' and public.has_org_role(public.storage_org_id(name), array['owner', 'manager']))
  with check (bucket_id = 'logos' and public.has_org_role(public.storage_org_id(name), array['owner', 'manager']));

-- ---------- Get access form: upload only, into access-requests/ ----------
drop policy if exists "hostelry access request uploads" on storage.objects;
create policy "hostelry access request uploads" on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id in ('logos', 'payment-proofs')
    and split_part(name, '/', 1) = 'access-requests'
  );

-- ---------- platform admins: everything in these buckets ----------
drop policy if exists "hostelry platform admins manage files" on storage.objects;
create policy "hostelry platform admins manage files" on storage.objects
  for all to authenticated
  using (bucket_id in ('logos', 'tenant-docs', 'payment-proofs', 'receipts') and public.is_platform_admin())
  with check (bucket_id in ('logos', 'tenant-docs', 'payment-proofs', 'receipts') and public.is_platform_admin());

-- Note: the logos bucket is public, so anyone with a logo's URL can view it
-- (that is intended: logos appear on the login page and on receipts).
-- Receipts for tenants (Phase 5) will be shared through short-lived signed
-- links or a public receipt page, never by making this bucket public.
