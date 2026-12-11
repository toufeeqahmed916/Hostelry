// Database migration tests: runs supabase/schema.sql + every migration (twice) in
// PGlite — a real Postgres 16 running inside Node, nothing is sent anywhere.
// Run: npm run test:db
// Uses small stand-ins for Supabase's auth, storage and cron schemas.
import { PGlite } from '@electric-sql/pglite';
import { uuid_ossp } from '@electric-sql/pglite/contrib/uuid_ossp';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.argv[2] ?? process.cwd();
const sql = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const db = new PGlite({ extensions: { uuid_ossp } });

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) { pass++; console.log('  ✓', msg); } else { fail++; console.log('  ✗', msg); } };
const q = async (s, p) => (await db.query(s, p)).rows;
const expectError = async (fn, msg, match) => {
  try { await fn(); ok(false, msg + ' (no error)'); }
  catch (e) { ok(!match || match.test(e.message), `${msg} → ${e.message.split('\n')[0]}`); }
  finally { await db.exec('reset role'); }
};

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const C = '00000000-0000-4000-8000-00000000000c';
const ADMIN = '00000000-0000-4000-8000-0000000000ad';

// Act as a logged-in user (or anon) the way Supabase does.
const as = async (user) => {
  await db.exec('reset role');
  if (user === 'anon') {
    await db.exec(`select set_config('request.jwt.claim.sub', '', false); set role anon;`);
  } else {
    await db.exec(`select set_config('request.jwt.claim.sub', '${user}', false); set role authenticated;`);
  }
};
const asAdmin = () => db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);

console.log('▶ Supabase stand-ins');
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin;
  create schema auth; create schema storage; create schema cron;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text, owner uuid);
  alter table storage.objects enable row level security;
  create table cron.job (jobid bigserial primary key, jobname text, schedule text, command text, active boolean default true);
  create function cron.schedule(n text, s text, c text) returns bigint language sql as
    $$ insert into cron.job (jobname, schedule, command) values (n, s, c) returning jobid $$;
  create function cron.unschedule(id bigint) returns boolean language sql as $$ delete from cron.job where jobid = id returning true $$;
  grant usage on schema public, auth, storage to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant all on storage.objects to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
`);

console.log('▶ Current schema (schema.sql + migration-3)');
await db.exec(sql('supabase/schema.sql'));
await db.exec(sql('supabase/migration-3-shared-backend.sql'));

console.log('▶ Sample data: two owners (A, B) signed up before Phase 2');
await db.exec(`
  insert into auth.users (id, email, raw_user_meta_data) values
    ('${A}', 'a@test.pk', '{"hostel_name":"Al-Hamd Boys Hostel","owner_name":"Ahmad","phone":"03001234567"}'),
    ('${B}', 'b@test.pk', '{"hostel_name":"Noor Girls Hostel","owner_name":"Bushra","phone":"03111234567"}'),
    ('${ADMIN}', 'admin@test.pk', '{}');
  delete from public.hostels where id = '${ADMIN}';
  update public.hostels set status = 'active';
  insert into app_settings (hostel_id, key, value) values ('${A}', 'hostelName', 'Al-Hamd Hostel Gulberg');
  insert into rooms (id, hostel_id, name, beds) values
    ('10000000-0000-4000-8000-000000000001', '${A}', '101', 3),
    ('20000000-0000-4000-8000-000000000001', '${B}', 'G1', 2);
  insert into students (id, hostel_id, name, room_id, bed, rent, join_date) values
    ('11000000-0000-4000-8000-000000000001', '${A}', 'Ali', '10000000-0000-4000-8000-000000000001', 'Bed A', 12000, '2026-01-20'),
    ('11000000-0000-4000-8000-000000000002', '${A}', 'Bilal', '10000000-0000-4000-8000-000000000001', 'Bed B', 10000, '2026-01-31'),
    ('22000000-0000-4000-8000-000000000001', '${B}', 'Sana', '20000000-0000-4000-8000-000000000001', 'Bed A', 15000, '2026-02-05');
  -- Ali paid Rs 8,000 of January; Sana paid February in full
  insert into payments (hostel_id, student_id, month, year, amount, paid, paid_amount, paid_date) values
    ('${A}', '11000000-0000-4000-8000-000000000001', 1, 2026, 12000, false, 8000, '2026-01-22'),
    ('${B}', '22000000-0000-4000-8000-000000000001', 2, 2026, 15000, true, 15000, '2026-02-05');
  insert into expenses (hostel_id, category, amount, date) values ('${A}', 'Electricity', 18500, '2026-02-10');
  insert into guests (hostel_id, name, room_id, bed, daily_rate, days, total_amount, check_in_date, check_out_date)
    values ('${A}', 'Guest Khan', '10000000-0000-4000-8000-000000000001', 'Bed C', 1500, 2, 3000, '2026-02-01', '2026-02-03');
  insert into staff (hostel_id, name, role, salary) values ('${A}', 'Aslam', 'Warden', 25000);
`);

const migrations = fs.readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /^0\d{3}_.*\.sql$/.test(f)).sort();
for (const run of [1, 2]) {
  console.log(`▶ Run migrations (pass ${run}): ${migrations.join(', ')}`);
  for (const f of migrations) {
    try { await db.exec(sql('supabase/migrations/' + f)); }
    catch (e) { ok(false, `${f} failed: ${e.message}`); throw e; }
  }
  ok(true, `all migrations ran (pass ${run})`);
}
await db.exec(sql('supabase/migrations/9999_cleanup_after_expo_retired.sql'));
ok(true, '9999 cleanup file is all comments (runs as a no-op)');

console.log('▶ 0002 — organizations linked');
const orgs = await q(`select o.id, o.name, o.display_name, o.status, o.contact_phone, h.organization_id from organizations o join hostels h on h.id = o.id order by o.name`);
ok(orgs.length === 2, '2 organizations created, one per hostel');
ok(orgs.every((o) => o.id === o.organization_id), 'organization id = hostel id, and hostels linked');
ok(orgs.find((o) => o.id === A)?.display_name === 'Al-Hamd Hostel Gulberg', 'display name copied from app_settings');
ok(orgs.every((o) => o.status === 'active'), 'status copied from hostel');
ok((await q(`select count(*)::int c from members where role = 'owner'`))[0].c === 2, 'owner member row for each');
ok((await q(`select count(*)::int c from hostels where organization_id is null`))[0].c === 0, 'no hostel left without an organization');

console.log('▶ 0001 — new sign-up still works (Expo-style)');
await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values ('${C}', 'c@test.pk', '{"hostel_name":"New Hostel"}')`);
const c = await q(`select h.status, h.organization_id, o.status as org_status, (select role from members where user_id = '${C}') role from hostels h join organizations o on o.id = h.organization_id where h.id = '${C}'`);
ok(c[0]?.organization_id === C && c[0]?.role === 'owner' && c[0]?.org_status === 'pending', 'new hostel gets its own organization + owner member (pending)');
await db.exec(`update hostels set status = 'active' where id = '${C}'`);
ok((await q(`select status from organizations where id = '${C}'`))[0].status === 'active', 'manual activation mirrors to organization');

console.log('▶ RLS — owners only see their own data');
await as(A);
ok((await q(`select name from students order by name`)).map((r) => r.name).join() === 'Ali,Bilal', 'A sees only Ali, Bilal');
ok((await q(`select id from organizations`)).length === 1, 'A sees only their organization');
ok((await q(`select id from hostels`)).length === 1, 'A sees only their hostel');
await as(B);
ok((await q(`select name from students`)).map((r) => r.name).join() === 'Sana', 'B sees only Sana');
await db.exec('reset role');
await expectError(async () => { await as(B); await db.query(`insert into rooms (hostel_id, name, beds) values ('${A}', 'Hack', 1)`); }, 'B cannot add a room to A', /row-level security/);
await as(B);
await db.query(`update students set rent = 1 where hostel_id = '${A}'`);
await db.exec('reset role');
ok((await q(`select min(rent)::int r from students where hostel_id = '${A}'`))[0].r === 10000, "B's update of A's tenants changed nothing");
await as('anon');
ok((await q(`select * from students`)).length === 0 && (await q(`select * from organizations`)).length === 0, 'logged-out visitor sees nothing');
await db.exec('reset role');

console.log('▶ Organizations — owners edit branding only');
await as(A);
await db.query(`update organizations set display_name = 'Al-Hamd', primary_color = '#0F766E', jazzcash_number = '03001234567' where id = '${A}'`);
await db.exec('reset role');
ok((await q(`select display_name from organizations where id = '${A}'`))[0].display_name === 'Al-Hamd', 'owner can change display name / colour / JazzCash');
await expectError(async () => { await as(A); await db.query(`update organizations set plan_expires_at = now() + interval '10 years' where id = '${A}'`); }, 'owner cannot extend their own plan', /permission denied/);
await expectError(async () => { await as(A); await db.query(`update organizations set status = 'active' where id = '${A}'`); }, 'owner cannot change their own status', /permission denied/);
await expectError(async () => { await as(A); await db.query(`update organizations set primary_color = 'red' where id = '${A}'`); }, 'bad colour value rejected', /check constraint/);

console.log('▶ Access requests');
await as('anon');
await db.query(`insert into access_requests (owner_name, hostel_names, city, whatsapp, email) values ('Zahid', array['Zahid Hostel'], 'Lahore', '923001234567', 'z@test.pk')`);
ok((await q(`select * from access_requests`)).length === 0, 'anon can submit but cannot read requests back');
await db.exec('reset role');
await expectError(async () => { await as('anon'); await db.query(`insert into access_requests (owner_name, hostel_names, city, whatsapp, email, status) values ('X Y', array['X'], 'Lahore', '923001234567', 'x@test.pk', 'approved')`); }, 'anon cannot submit an already-approved request', /row-level security/);
await expectError(async () => { await as('anon'); await db.query(`insert into access_requests (owner_name, hostel_names, city, whatsapp, email) values ('X Y', array['X'], 'Lahore', '0300', 'x@test.pk')`); }, 'bad WhatsApp number rejected', /check constraint/);
await as(A);
ok((await q(`select * from access_requests`)).length === 0, 'a normal owner cannot read requests');
await db.exec(`reset role; insert into platform_admins (user_id) values ('${ADMIN}')`);
await as(ADMIN);
ok((await q(`select * from access_requests`)).length === 1, 'platform admin can read requests');
ok((await q(`select * from students`)).length === 0, "platform admin does NOT see hostels' tenant data");
await db.exec('reset role');

console.log('▶ 0003 — rent generation (same rules as src/domain)');
const pay = (sid) => q(`select month, year, amount, carried_amount, paid, rolled_forward from payments where student_id = '${sid}' order by year, month`);
await expectError(async () => { await as('anon'); await db.query(`select generate_rent_rows()`); }, 'anon cannot run the all-hostels job', /permission denied/);
await expectError(async () => { await as(A); await db.query(`select generate_rent_rows()`); }, 'owners cannot run the all-hostels job', /permission denied/);
await expectError(async () => { await as(A); await db.query(`select generate_my_rent_rows('${B}')`); }, "A cannot generate rows for B's hostel", /Not allowed/);
// 0004 already ran the job with the real date; check what it did, then
// reset and pin "today" to 25 Mar 2026 for predictable results.
await db.exec('reset role');
const realRun = (await q(`select count(*)::int c from payments where student_id = '11000000-0000-4000-8000-000000000001'`))[0].c;
ok(realRun >= 3, `0004's first real run already created Ali's rows up to this month (${realRun} rows)`);
await db.exec(`delete from payments where paid_amount = 0; update payments set rolled_forward = false;`);
const created = (await q(`select generate_rent_rows(null, '2026-03-25') n`))[0].n;
const ali = await pay('11000000-0000-4000-8000-000000000001');
ok(ali.length === 3, `Ali (joined 20 Jan) has Jan, Feb, Mar rows`);
ok(ali[1].amount === 16000 && ali[1].carried_amount === 4000, 'Feb = 12,000 rent + 4,000 carried from partial Jan');
ok(ali[0].rolled_forward && ali[1].rolled_forward && !ali[2].rolled_forward, 'Jan and Feb rolled forward, Mar open');
ok(ali[2].amount === 28000 && ali[2].carried_amount === 16000, 'Mar = 12,000 + 16,000 still owed');
const bilal = await pay('11000000-0000-4000-8000-000000000002');
ok(bilal.length === 2 && bilal[0].month === 1 && bilal[1].month === 2, 'Bilal (joined 31 Jan): Jan, Feb (due 28 Feb) — Mar not due until 31 Mar');
const sana = await pay('22000000-0000-4000-8000-000000000001');
ok(sana.length === 2 && sana[1].carried_amount === 0 && sana[1].amount === 15000, 'Sana: paid Feb carries nothing into Mar');
ok(created === 5, `5 rows created in total (got ${created})`);
ok((await q(`select generate_rent_rows(null, '2026-03-25') n`))[0].n === 0, 'second run creates nothing (safe to repeat)');
await as(A);
ok((await q(`select generate_my_rent_rows('${A}') n`))[0].n >= 0, 'A can refresh their own hostel');
await db.exec('reset role');
ok((await q(`select rent_due_date('2026-01-31', 2, 2028) d`))[0].d.toISOString().startsWith('2028-02-29'), 'leap year: due 29 Feb 2028');
ok((await q(`select count(*)::int c from cron.job where jobname = 'hostelry-daily-rent' and schedule = '30 19 * * *'`))[0].c === 1, 'nightly job scheduled once at 19:30 UTC (00:30 PKT)');

console.log('▶ 0006 — activity log');
const backfilled = await q(`select action, count(*)::int c from activity_log where source_key like 'backfill:%' group by action order by action`);
ok(backfilled.length >= 4, 'existing history copied: ' + backfilled.map((r) => `${r.action}=${r.c}`).join(', '));
const before = (await q(`select count(*)::int c from activity_log`))[0].c;
await as(A);
await db.query(`update payments set paid_amount = 20000 where student_id = '11000000-0000-4000-8000-000000000001' and month = 3 and year = 2026`);
await db.query(`update students set active = false where name = 'Bilal'`);
await db.query(`insert into expenses (hostel_id, category, amount, date) values ('${A}', 'Water', 2500, '2026-03-20')`);
const mine = await q(`select action, title, amount, actor_id from activity_log order by created_at desc limit 3`);
ok(mine.some((r) => r.action === 'rent_paid' && r.amount === 20000 && r.title === 'Ali paid rent' && r.actor_id === A), 'rent collection logged with amount and who did it');
ok(mine.some((r) => r.action === 'student_left' && r.title.startsWith('Bilal')), 'tenant leaving logged');
ok(mine.some((r) => r.action === 'expense_added' && r.amount === 2500), 'expense logged');
await expectError(async () => { await as(A); await db.query(`insert into activity_log (hostel_id, action, entity_type, title) values ('${A}', 'fake', 'x', 'fake')`); }, 'users cannot write fake history', /permission denied|row-level security/);
await as(B);
ok((await q(`select * from activity_log where hostel_id = '${A}'`)).length === 0, "B cannot read A's history");
await db.exec('reset role');
ok((await q(`select count(*)::int c from activity_log`))[0].c === before + 3, 'exactly 3 new log rows (rent generation itself is not logged)');

console.log('▶ 0005 — storage');
ok((await q(`select id from storage.buckets order by id`)).map((r) => r.id).join() === 'logos,payment-proofs,receipts,tenant-docs', '4 buckets created');
await as(A);
await db.query(`insert into storage.objects (bucket_id, name) values ('tenant-docs', '${A}/students/x/cnic.jpg')`);
ok(true, 'A can upload into their own folder');
await db.exec('reset role');
await expectError(async () => { await as(A); await db.query(`insert into storage.objects (bucket_id, name) values ('tenant-docs', '${B}/steal.jpg')`); }, "A cannot upload into B's folder", /row-level security/);
await expectError(async () => { await as(A); await db.query(`insert into storage.objects (bucket_id, name) values ('tenant-docs', 'not-a-uuid/x.jpg')`); }, 'files outside an organization folder are refused', /row-level security/);
await as(B);
ok((await q(`select * from storage.objects where bucket_id = 'tenant-docs'`)).length === 0, "B cannot see A's CNIC photos");
await as('anon');
await db.query(`insert into storage.objects (bucket_id, name) values ('payment-proofs', 'access-requests/abc/proof.jpg')`);
ok((await q(`select * from storage.objects`)).length === 0, 'anon can upload a payment proof for Get access, but cannot list files');
await db.exec('reset role');
await expectError(async () => { await as('anon'); await db.query(`insert into storage.objects (bucket_id, name) values ('tenant-docs', 'access-requests/x.jpg')`); }, 'anon cannot upload tenant documents', /row-level security/);

console.log('▶ 0007 — email_exists removed');
ok((await q(`select count(*)::int c from pg_proc where proname = 'email_exists'`))[0].c === 0, 'email_exists no longer exists');

console.log('▶ 0008 — default language');
await db.exec('reset role');
ok((await q(`select default_language from organizations where id = '${A}'`))[0].default_language === 'en', 'organizations default to English');
await as(A);
await db.query(`update organizations set default_language = 'ur' where id = '${A}'`);
await db.exec('reset role');
ok((await q(`select default_language from organizations where id = '${A}'`))[0].default_language === 'ur', 'owner can switch their organization to Urdu');
await expectError(async () => { await as(A); await db.query(`update organizations set default_language = 'fr' where id = '${A}'`); }, 'unknown language rejected', /check constraint/);
await db.exec('reset role');

console.log('▶ 0009 — rent collection');
await as(A);
await db.query(`update payments set pay_mode = 'jazzcash', tid = '123456789' where hostel_id = '${A}'`);
await db.exec('reset role');
ok((await q(`select count(*)::int n from payments where hostel_id = '${A}' and pay_mode = 'jazzcash' and tid = '123456789'`))[0].n > 0, 'owner can save payment mode and TID');
await expectError(async () => { await as(A); await db.query(`update payments set pay_mode = 'bitcoin' where hostel_id = '${A}'`); }, 'unknown payment mode rejected', /check constraint/);
await as(A);
await db.query(`update students set reminder_language = 'roman' where name = 'Ali'`);
await db.exec('reset role');
ok((await q(`select reminder_language from students where name = 'Ali'`))[0].reminder_language === 'roman', 'owner can set a tenant reminder language');
await expectError(async () => { await as(A); await db.query(`update students set reminder_language = 'fr' where name = 'Ali'`); }, 'unknown reminder language rejected', /check constraint/);
await as(A);
await db.query(`update organizations set reminder_templates = '{"en":"Hi {name}"}' where id = '${A}'`);
await db.exec('reset role');
ok((await q(`select reminder_templates->>'en' t from organizations where id = '${A}'`))[0].t === 'Hi {name}', 'owner can save reminder templates');
await as(B);
await db.query(`update organizations set reminder_templates = '{"en":"hacked"}' where id = '${A}'`);
await db.exec('reset role');
ok((await q(`select reminder_templates->>'en' t from organizations where id = '${A}'`))[0].t === 'Hi {name}', "another owner cannot change A's templates");

console.log('▶ 0010 — tenant profile, deposits, receipts');
const ALI = '11000000-0000-4000-8000-000000000001';
const SANA = '22000000-0000-4000-8000-000000000001';
await as(A);
await db.query(`update students set father_name = 'Akbar', institute = 'UET Lahore' where id = '${ALI}'`);
await db.query(`insert into deposit_entries (hostel_id, student_id, kind, amount) values ('${A}', '${ALI}', 'received', 20000)`);
await db.exec('reset role');
ok((await q(`select father_name from students where id = '${ALI}'`))[0].father_name === 'Akbar', 'owner can save tenant profile fields');
await expectError(async () => { await as(A); await db.query(`insert into deposit_entries (hostel_id, student_id, kind, amount) values ('${A}', '${ALI}', 'stolen', 5)`); }, 'unknown deposit entry kind rejected', /check constraint/);
await as(B);
ok((await q(`select * from deposit_entries`)).length === 0, "B cannot see A's deposits");
await expectError(async () => { await as(B); await db.query(`insert into deposit_entries (hostel_id, student_id, kind, amount) values ('${A}', '${ALI}', 'refunded', 20000)`); }, "B cannot add to A's deposit ledger", /row-level security/);

const issue = (hostel, student, amount) =>
  q(`select * from issue_receipt('${hostel}', '${student}', null, 'rent', ${amount}, 0, 3, 2026, 'cash', null, '2026-03-05', 'en', '{"tenantName":"x"}')`);
await as(A);
const r1 = (await issue(A, ALI, 12000))[0];
const r2 = (await issue(A, ALI, 500))[0];
ok(/^ALH-2026-0001$/.test(r1.number) && r2.number === 'ALH-2026-0002', `receipt numbers count up per organization (${r1.number}, ${r2.number})`);
ok(r1.token.length >= 32 && r1.token !== r2.token, 'each receipt gets its own long secret token');
await expectError(async () => { await as(A); await db.query(`insert into receipts (hostel_id, number, token) values ('${A}', 'FAKE-1', '${'x'.repeat(40)}')`); }, 'receipts cannot be inserted directly (only numbered by the function)', /row-level security|permission/);
await as(B);
const rb = (await issue(B, SANA, 15000))[0];
ok(rb.number === 'NOO-2026-0001', `another organization starts its own numbering (${rb.number})`);
ok((await q(`select * from receipts`)).length === 1, "B sees only B's receipts");
await expectError(async () => { await as(B); await issue(A, ALI, 1); }, "B cannot issue receipts for A's hostel", /not allowed/);
await as('anon');
ok((await q(`select get_public_receipt('${r1.token}') r`))[0].r?.number === r1.number, 'a logged-out visitor can open a receipt with its link');
ok((await q(`select get_public_receipt('nope') r`))[0].r === null, 'a wrong link shows nothing');
await expectError(async () => { await as('anon'); await db.query(`select * from receipts`); }, 'a logged-out visitor cannot list receipts', /permission/);
await db.exec('reset role');

console.log('▶ 0011/0012 — branding, app link, more hostels');
await as(A);
ok((await q(`select claim_app_link('Al-Hamd') s`))[0].s === 'al-hamd', 'owner picks their app link (lower case)');
await expectError(async () => { await as(A); await db.query(`select claim_app_link('other')`); }, 'the link can only be picked once', /already set/);
await expectError(async () => { await as(B); await db.query(`select claim_app_link('al-hamd')`); }, 'a link already used by someone else is refused', /taken/);
await expectError(async () => { await as(B); await db.query(`select claim_app_link('admin')`); }, 'reserved words are refused', /bad link/);
await expectError(async () => { await as(B); await db.query(`select claim_app_link('a b!')`); }, 'spaces and symbols are refused', /bad link/);
await expectError(async () => { await as('anon'); await db.query(`select claim_app_link('free')`); }, 'logged-out visitors cannot pick a link', /permission/);
await as('anon');
const brand = (await q(`select get_public_branding('AL-HAMD') b`))[0].b;
ok(brand?.name === 'Al-Hamd' && brand.color === '#0F766E' && brand.showPoweredBy === true, 'login page can read name and branding before login');
ok(!('iban' in brand) && !('contact_phone' in brand) && Object.keys(brand).length === 5, 'public branding shows only name, logo, colour, link, powered-by');
ok((await q(`select get_public_branding('nobody') b`))[0].b === null, 'unknown link shows nothing');
await as(A);
const extra = (await q(`select add_hostel('Al-Hamd Girls', 'Lahore', 'Model Town') id`))[0].id;
ok(!!extra, 'owner adds a second hostel (after 0012)');
const mineH = await q(`select id, name, is_primary from my_hostels()`);
ok(mineH.length === 2 && mineH[0].is_primary && mineH[1].name === 'Al-Hamd Girls', 'switcher lists own hostel first, then the new one');
await db.query(`insert into rooms (hostel_id, name, beds) values ('${extra}', 'G-1', 2)`);
ok((await q(`select count(*)::int c from rooms where hostel_id = '${extra}'`))[0].c === 1, 'owner can add rooms in the second hostel');
await as(B);
ok((await q(`select * from my_hostels()`)).length === 1, "B does not see A's hostels");
ok((await q(`select * from rooms where hostel_id = '${extra}'`)).length === 0, "B cannot read A's second hostel");
await expectError(async () => { await as(B); await db.query(`insert into rooms (hostel_id, name, beds) values ('${extra}', 'X', 1)`); }, "B cannot write into A's second hostel", /row-level security/);
await db.exec('reset role');
ok((await q(`select status, organization_id from hostels where id = '${extra}'`))[0].status === 'active', 'second hostel is active because the owner account is active');

await as('anon');
const man = (await q(`select get_app_manifest('al-hamd', 'https://hostelry.vercel.app') m`))[0].m;
ok(man?.name === 'Al-Hamd' && man.start_url === 'https://hostelry.vercel.app/h/al-hamd' && man.icons[1].src.endsWith('/icon-512.png'), 'install details (manifest) per hostel, readable before login');
ok((await q(`select get_app_manifest('al-hamd', 'javascript:alert(1)') m`))[0].m === null, 'manifest refuses a strange web address');
await db.exec('reset role');
console.log('▶ 0013 — selling, onboarding, plans, read-only');
const N = '00000000-0000-4000-8000-0000000000ee';
await as('anon');
ok((await q(`select id from plans where active order by sort`)).map((r) => r.id).join() === 'lifetime', 'Get access form offers only the lifetime plan (0014)');
ok((await q(`select sales_whatsapp from platform_settings`))[0]?.sales_whatsapp === '923243633449', 'Get access form can read where to pay');
await db.query(`update platform_settings set iban = 'HACK'`);
await db.exec('reset role');
ok((await q(`select iban from platform_settings`))[0].iban === null, 'a visitor cannot change the payment details');
await as('anon');
await db.query(`insert into access_requests (owner_name, hostel_names, city, whatsapp, email, plan, months, payment_method, wanted_slug, brand_color, tenant_contact, transaction_id, amount)
  values ('Naveed Akhtar', array['Madina Boys Hostel', 'Madina Girls Hostel'], 'Lahore', '923331112222', 'naveed@test.pk', 'standard', 1, 'jazzcash', 'madina', '#1D4ED8', '0333-1112223', '012345678901', 3000)`);
ok(true, 'visitor submits a Get access request with plan, months and app link');
await expectError(async () => { await as('anon'); await db.query(`insert into access_requests (owner_name, hostel_names, city, whatsapp, email, kind, organization_id) values ('X Y', array['X'], 'Lahore', '923009998877', 'x@test.pk', 'renewal', '${A}')`); }, 'a visitor cannot send a renewal for someone else', /row-level security/);
await as('anon');
for (let i = 0; i < 3; i++) await db.query(`insert into access_requests (owner_name, hostel_names, city, whatsapp, email) values ('Spam', array['S'], 'Lahore', '923009990000', 's${i}@test.pk')`);
await db.exec('reset role');
await expectError(async () => { await as('anon'); await db.query(`insert into access_requests (owner_name, hostel_names, city, whatsapp, email) values ('Spam', array['S'], 'Lahore', '923009990000', 's9@test.pk')`); }, 'more than 3 requests a day from one number are refused', /TOO_MANY/);

// The approve-access server function: create the login, then provision (as service role).
const req = (await q(`select id from access_requests where email = 'naveed@test.pk'`))[0].id;
await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values ('${N}', 'naveed@test.pk', '{"hostel_name":"Madina Boys Hostel","owner_name":"Naveed Akhtar","phone":"923331112222"}')`);
await expectError(async () => { await as(ADMIN); await db.query(`select provision_access_request('${req}', '${N}', '${ADMIN}')`); }, 'even a platform admin cannot call provision directly from the app', /permission/);
await db.exec(`set role service_role`);
const org = (await q(`select provision_access_request('${req}', '${N}', '${ADMIN}', 'https://x.supabase.co/storage/v1/object/public/logos/access-requests/1/logo.png') o`))[0].o;
await db.exec('reset role');
const o13 = (await q(`select * from organizations where id = '${org}'`))[0];
ok(org === N && o13.status === 'active' && o13.plan === 'standard' && o13.slug === 'madina' && o13.primary_color === '#1D4ED8', 'approve makes an active organization with plan, app link and colour');
ok(o13.contact_whatsapp === '923331112223' && o13.logo_url.endsWith('logo.png') && o13.plan_expires_at > new Date(), 'tenant contact, logo and expiry set');
const hs = await q(`select id, name, status from hostels where organization_id = '${org}' order by (id = '${N}') desc`);
ok(hs.length === 2 && hs.every((h) => h.status === 'active') && hs[1].name === 'Madina Girls Hostel', 'both hostels from the form created and active');
ok((await q(`select value from app_settings where hostel_id = '${N}' and key = 'onboardingDone'`))[0]?.value === 'true', 'welcome screen already done for the new owner');
ok((await q(`select status from access_requests where id = '${req}'`))[0].status === 'approved', 'request marked approved');
await expectError(async () => { await db.exec(`set role service_role`); await db.query(`select provision_access_request('${req}', '${N}', '${ADMIN}')`); }, 'the same request cannot be approved twice', /already done/);

await as(N);
let plan = (await q(`select my_plan() p`))[0].p;
ok(plan.state === 'active' && plan.planName === 'Standard' && plan.maxBeds === 100 && plan.daysLeft >= 27, 'owner sees their plan (Standard, about a month left)');
await db.query(`insert into rooms (hostel_id, name, beds) values ('${N}', '1', 60)`);
await expectError(async () => { await as(N); await db.query(`insert into rooms (hostel_id, name, beds) values ('${N}', '2', 41)`); }, 'plan bed limit (100) enforced', /PLAN_BEDS/);
await as(N);
await db.query(`update rooms set beds = 50 where hostel_id = '${N}'`);
ok(true, 'making a room smaller is always allowed');
await db.query(`select add_hostel('Madina Executive', 'Lahore', '')`);
await expectError(async () => { await as(N); await db.query(`select add_hostel('Fourth', 'Lahore', '')`); }, 'plan hostel limit (3) enforced', /PLAN_HOSTELS/);
await as(N);
const room13 = (await q(`select id from rooms where hostel_id = '${N}'`))[0].id;
await db.query(`insert into students (hostel_id, name, room_id, bed, rent, join_date) values ('${N}', 'Kashif', '${room13}', 'Bed A', 10000, current_date - 70)`);

await db.exec(`reset role; update organizations set plan_expires_at = now() - interval '2 days' where id = '${N}'`);
await as(N);
plan = (await q(`select my_plan() p`))[0].p;
ok(plan.state === 'grace' && plan.daysLeft === 5, 'plan ended 2 days ago: grace, 5 days left to renew');
await db.query(`insert into expenses (hostel_id, category, amount, date) values ('${N}', 'Gas', 100, current_date)`);
ok(true, 'changes still allowed during the 7-day grace');

await db.exec(`reset role; update organizations set plan_expires_at = now() - interval '10 days' where id = '${N}'`);
await as(N);
plan = (await q(`select my_plan() p`))[0].p;
ok(plan.state === 'read_only', 'after grace the plan is read-only');
ok((await q(`select * from students where hostel_id = '${N}'`)).length === 1, 'read-only owner can still see their data');
await expectError(async () => { await as(N); await db.query(`insert into expenses (hostel_id, category, amount, date) values ('${N}', 'Gas', 100, current_date)`); }, 'read-only: adding is blocked with a clear message', /READ_ONLY/);
await expectError(async () => { await as(N); await db.query(`update students set rent = 1 where hostel_id = '${N}'`); }, 'read-only: editing is blocked', /READ_ONLY/);
await expectError(async () => { await as(N); await db.query(`delete from expenses where hostel_id = '${N}'`); }, 'read-only: deleting is blocked', /READ_ONLY/);
await as(N);
await db.query(`select generate_my_rent_rows('${N}')`);
await db.exec('reset role');
ok((await q(`select count(*)::int c from payments where hostel_id = '${N}'`))[0].c >= 2, 'rent dues still build up while read-only');
await as(A);
await db.query(`insert into expenses (hostel_id, category, amount, date) values ('${A}', 'Gas', 100, current_date)`);
await db.exec('reset role');
ok(true, 'existing hostels (no plan) are never read-only');

await as(N);
await db.query(`insert into access_requests (owner_name, hostel_names, city, whatsapp, email, kind, organization_id, plan, months, amount)
  values ('Naveed Akhtar', array['Madina Boys Hostel'], 'Lahore', '923331112222', 'naveed2@test.pk', 'renewal', '${N}', 'standard', 6, 18000)`);
ok((await q(`select my_plan() p`))[0].p.renewalPending === true, 'owner sends a renewal; banner shows it is waiting');
await expectError(async () => { await as(B); await db.query(`insert into access_requests (owner_name, hostel_names, city, whatsapp, email, kind, organization_id) values ('B B', array['X'], 'Lahore', '923111234567', 'b@test.pk', 'renewal', '${N}')`); }, "B cannot send a renewal for someone else's account", /row-level security/);

await expectError(async () => { await as(A); await db.query(`select admin_organizations()`); }, 'a normal owner cannot open the admin list', /not allowed/);
await as(ADMIN);
const list = (await q(`select admin_organizations() l`))[0].l;
const row = list.find((x) => x.id === N);
ok(list.length >= 4 && row?.owner_email === 'naveed@test.pk' && Number(row.hostels) === 3 && Number(row.tenants) === 1, 'admin sees every client with owner email, hostels and tenants');
const renewal = (await q(`select id from access_requests where kind = 'renewal' and organization_id = '${N}'`))[0].id;
await db.query(`select admin_approve_renewal('${renewal}')`);
await as(N);
plan = (await q(`select my_plan() p`))[0].p;
ok(plan.state === 'active' && plan.daysLeft >= 175 && plan.renewalPending === false, 'renewal approved: 6 months from today, writable again');
await db.query(`insert into expenses (hostel_id, category, amount, date) values ('${N}', 'Gas', 100, current_date)`);
await as(ADMIN);
await db.query(`select admin_set_status('${N}', 'suspended')`);
await db.exec('reset role');
ok((await q(`select count(*)::int c from hostels where organization_id = '${N}' and status = 'suspended'`))[0].c === 3, 'suspend closes every hostel of that client');
await as(ADMIN);
await db.query(`select admin_set_status('${N}', 'active')`);
await db.query(`select admin_set_slug('${N}', 'madina-hostels')`);
await db.exec('reset role');
const o13b = (await q(`select status, slug from organizations where id = '${N}'`))[0];
ok(o13b.status === 'active' && o13b.slug === 'madina-hostels', 'admin re-opens the client and changes the app link');
await expectError(async () => { await as(ADMIN); await db.query(`select admin_set_slug('${N}', 'al-hamd')`); }, 'admin cannot give a link that is taken', /taken/);

await as(ADMIN);
await db.query(`select admin_update_branding('${N}', 'Madina Hostels', '#0F766E', '923331112229', 'Johar Town', false)`);
await db.exec('reset role');
const o13c = (await q(`select display_name, show_powered_by, contact_whatsapp from organizations where id = '${N}'`))[0];
ok(o13c.display_name === 'Madina Hostels' && o13c.show_powered_by === false && o13c.contact_whatsapp === '923331112229', 'admin edits branding and turns off Powered by Hostelry');
await expectError(async () => { await as(N); await db.query(`select admin_update_branding('${N}', 'X', null, null, null, false)`); }, 'an owner cannot turn off Powered by Hostelry themselves', /not allowed/);
await expectError(async () => { await as(N); await db.query(`update organizations set show_powered_by = true, plan_expires_at = now() + interval '9 years' where id = '${N}'`); }, 'an owner cannot change their own plan end date', /permission/);

await as(ADMIN);
ok((await q(`select seed_demo_data('${C}') n`))[0].n === 12, 'demo data: 12 sample tenants added to an empty hostel');
await db.exec('reset role');
const demo = (await q(`select (select count(*)::int from rooms where hostel_id = '${C}') r, (select count(*)::int from payments where hostel_id = '${C}' and paid) p, (select count(*)::int from staff where hostel_id = '${C}') s`))[0];
ok(demo.r === 5 && demo.p > 0 && demo.s === 3, 'demo has rooms, paid rent and staff');
await expectError(async () => { await as(ADMIN); await db.query(`select seed_demo_data('${A}')`); }, 'demo data never goes into a hostel that has data', /not empty/);
await expectError(async () => { await as(A); await db.query(`select seed_demo_data('${C}')`); }, 'only platform admins can add demo data', /not allowed/);

console.log('▶ 0014 — lifetime plan');
const L = '00000000-0000-4000-8000-0000000000ff';
await as('anon');
await db.query(`insert into access_requests (owner_name, hostel_names, city, whatsapp, email, plan, months, payment_method, amount)
  values ('Kamran Ali', array['Madina Boys Hostel'], 'Multan', '923451112222', 'kamran@test.pk', 'lifetime', 1, 'easypaisa', 25000)`);
await db.exec('reset role');
const reqL = (await q(`select id from access_requests where email = 'kamran@test.pk'`))[0].id;
await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values ('${L}', 'kamran@test.pk', '{}')`);
await db.exec(`set role service_role`);
await db.query(`select provision_access_request('${reqL}', '${L}', '${ADMIN}')`);
await db.exec('reset role');
const oL = (await q(`select plan, plan_expires_at, slug, status from organizations where id = '${L}'`))[0];
ok(oL.plan === 'lifetime' && oL.plan_expires_at === null && oL.status === 'active', 'lifetime approval: active with no end date');
ok(oL.slug === 'madina', 'app link made from the hostel name automatically');
await as(L);
ok((await q(`select my_plan() p`))[0].p.state === 'none', 'lifetime owner never sees a renewal banner');
await db.exec('reset role');
ok((await q(`select slug_from_name('Al-Noor Girls Hostel, Lahore') s`))[0].s === 'al-noor-lahore', 'link from name drops boys/girls/hostel');
await as(ADMIN);
await db.query(`select admin_make_lifetime('${N}')`);
await db.exec('reset role');
const oN = (await q(`select plan, plan_expires_at from organizations where id = '${N}'`))[0];
ok(oN.plan === 'lifetime' && oN.plan_expires_at === null, 'admin can move a client to lifetime');
await expectError(async () => { await as(A); await db.query(`select admin_make_lifetime('${A}')`); }, 'an owner cannot make themselves lifetime', /not allowed/);

console.log('▶ 0015 — extra charges, register details, alerts');
await as(A);
await db.query(`update payments set extra_charges = 500, extra_note = 'Gas', amount = amount + 500
  where student_id = '11000000-0000-4000-8000-000000000002' and not rolled_forward`);
ok((await q(`select extra_note from payments where extra_charges = 500`)).length >= 1, 'owner can add extra charges to a month');
await db.query(`update guests set father_name = 'Khan Sb', home_address = 'Peshawar' where name = 'Guest Khan'`);
ok((await q(`select father_name from guests where name = 'Guest Khan'`))[0].father_name === 'Khan Sb', 'guest father name + address saved (register)');
await db.exec('reset role');
const made = (await q(`select queue_daily_alerts('2027-01-02') n`))[0].n;
ok(made >= 2, `daily alerts made for owners with dues (${made})`);
ok((await q(`select queue_daily_alerts('2027-01-02') n`))[0].n === 0, 'running the daily alerts twice the same day makes no duplicates');
const dueA = (await q(`select params from notifications where user_id = '${A}' and kind = 'dues'`))[0]?.params;
ok(dueA && dueA.amount > 0 && dueA.overdue >= 1, 'A gets a dues alert with amount and overdue count');
await as(A);
ok((await q(`select distinct user_id from notifications`)).every((r) => r.user_id === A), 'A sees only their own alerts');
await db.query(`update notifications set read_at = now() where user_id = '${A}'`);
ok((await q(`select count(*)::int c from notifications where read_at is null`))[0].c === 0, 'A can mark alerts read');
await db.query(`insert into notification_settings (dues) values (false)`);
await db.query(`insert into notification_subscriptions (endpoint, p256dh, auth) values ('https://push.example/abc', 'k', 'a')`);
await db.exec('reset role');
await expectError(async () => { await as(A); await db.query(`insert into notifications (user_id, kind, dedupe_key) values ('${A}', 'dues', 'x')`); }, 'owners cannot make alerts themselves', /permission|row-level/);
await expectError(async () => { await as(B); await db.query(`select * from push_config`); }, 'push settings are hidden from the app', /permission/);
await db.exec('reset role');
await q(`select queue_daily_alerts('2027-01-03')`);
ok((await q(`select count(*)::int c from notifications where user_id = '${A}' and kind = 'dues' and dedupe_key like '%2027-01-03'`))[0].c === 0, 'no dues alert after the owner turns dues alerts off');
ok((await q(`select count(*)::int c from notifications where user_id = '${B}' and dedupe_key like '%2027-01-03'`))[0].c >= 1, 'other owners still get theirs');
ok((await q(`select count(*)::int c from notifications where user_id = '${ADMIN}' and kind = 'access_request'`))[0].c >= 1, 'platform admin gets an alert for a new Get access request');
ok((await q(`select kick_push_sender() k`))[0].k === false, 'push sender waits quietly until pg_net and push_config are set up');
ok((await q(`select count(*)::int c from cron.job where jobname in ('hostelry-daily-alerts', 'hostelry-push')`))[0].c === 2, 'daily alerts (09:00 PKT) and push check are scheduled');

console.log('▶ 0016 — security hardening');
ok(!(await q(`select allowed_mime_types m from storage.buckets where id = 'logos'`))[0].m.includes('image/svg+xml'), 'logos no longer accept SVG files (they can hide scripts)');

console.log('▶ 0017 — hostel name from the profile');
await db.exec('reset role');
await db.query(`update organizations set name = 'My Hostel', display_name = 'My Hostel' where id = '${B}'`);
await db.query(`insert into app_settings (hostel_id, key, value) values ('${B}', 'hostelName', 'Wasii Hostel') on conflict (hostel_id, key) do update set value = excluded.value`);
await db.query(`update organizations set display_name = 'Al-Hamd Boys' where id = '${A}'`);
await db.exec(sql('supabase/migrations/0017_sync_hostel_names.sql'));
await db.exec(sql('supabase/migrations/0017_sync_hostel_names.sql'));
ok((await q(`select display_name from organizations where id = '${B}'`))[0].display_name === 'Wasii Hostel', 'default "My Hostel" name replaced by the name in the profile');
ok((await q(`select display_name from organizations where id = '${A}'`))[0].display_name === 'Al-Hamd Boys', 'a brand name chosen on purpose is kept');

console.log(`\n${fail === 0 ? 'ALL PASSED' : 'FAILURES'}: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
