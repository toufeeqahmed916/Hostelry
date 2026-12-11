-- 0016: small security fixes. Safe to run twice. Nothing is deleted.
--
-- Logos: the app always turns a logo into a PNG before upload, so SVG is no
-- longer accepted. SVG files can carry scripts, and the logos bucket is public.
update storage.buckets
set allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp']
where id = 'logos';
