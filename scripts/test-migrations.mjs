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
  create role anon nologin; create role authenticated nologin;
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

console.log(`\n${fail === 0 ? 'ALL PASSED' : 'FAILURES'}: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
