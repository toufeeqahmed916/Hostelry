-- 0017: receipts, the vacancy card and the login page showed "My Hostel" when the
-- owner had changed the hostel name in their profile after the account was made.
-- This copies the profile name (app_settings.hostelName) into the organization's
-- display name, but only where the display name was never changed on purpose
-- (still empty or still the same as the first name). Safe to run twice.
update public.organizations o
set display_name = trim(s.value)
from public.app_settings s
where s.hostel_id = o.id
  and s.key = 'hostelName'
  and length(trim(s.value)) > 0
  and (o.display_name is null or o.display_name = '' or o.display_name = o.name)
  and o.display_name is distinct from trim(s.value);
