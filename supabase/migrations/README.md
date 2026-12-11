# Database migrations — how to run them

These files change the Supabase database. **Claude never runs them on your live
project — you do**, by pasting each file into the Supabase SQL Editor.

Every file is:
- **additive**: it adds tables, columns, functions and rules. It never deletes or
  renames anything the Expo app uses (`0007` only removes one function; see below);
- **safe to run twice**: running a file again does no harm;
- **tested**: `npm run test:db` runs all of them, twice, in a local test database and
  checks 160 things (rent maths, who can see what, uploads). Nothing is sent anywhere.

## Recommended: try them on a free test project first

1. Go to <https://supabase.com/dashboard> → **New project** → name it `hostelry-dev`
   (free plan is fine) → choose region **Singapore** or **Mumbai** (closest to Pakistan).
2. In the new project open **SQL Editor** → **New query**, paste
   `supabase/schema.sql`, click **Run**. Then do the same with
   `supabase/migration-3-shared-backend.sql`.
3. Run the files below (steps 2–9) on this test project.
4. To point the website at it on your PC, copy `.env.example` to `.env.development.local`
   and fill in the test project's URL and anon key
   (**Project Settings → API**). `npm run dev` will then use the test project.
   Your real `.env` stays untouched.

## Running on the live project

Do this at a quiet time (e.g. late night). Each file takes a few seconds.

1. Open <https://supabase.com/dashboard> → your **live** project.
   If your plan shows backups under **Database → Backups**, check there is a recent one.
2. **SQL Editor** → **New query** → paste all of `0001_organizations.sql` → **Run**.
   You should see *Success. No rows returned*.
3. New query → `0002_link_existing_hostels.sql` → **Run**.
   Check: run `select count(*) from hostels where organization_id is null;` → must be **0**.
4. New query → `0003_rent_generation.sql` → **Run**.
5. Turn on the scheduler: **Database** → **Extensions** → search **pg_cron** → switch it **on**.
6. New query → `0004_schedule_daily_rent.sql` → **Run**.
   It shows `rent_rows_created` = how many missing rent rows it just made (0 is fine).
7. New query → `0005_storage_buckets.sql` → **Run**.
   Check: **Storage** now shows `logos`, `payment-proofs`, `receipts`, `tenant-docs`.
8. New query → `0006_activity_log.sql` → **Run**.
   Check: **Table Editor** → `activity_log` has rows (your existing history).
9. New query → `0007_remove_email_exists.sql` → **Run**.
   This removes the old "does this email have an account?" check, which let
   strangers find out who your clients are. The Expo app keeps working: it just
   sends the reset email without checking first.
10. **Make yourself a platform admin** (needed for `/admin` in Phase 7):
    **Authentication** → **Users** → find your own email → copy the **UID**, then run:
    ```sql
    insert into platform_admins (user_id) values ('PASTE-YOUR-UID-HERE');
    ```

**Do NOT run `9999_cleanup_after_expo_retired.sql`.** It is all comments on purpose and
is only for after the Expo app is switched off.

## Does the order with the website matter?

No. The website works before and after these files are run:
- before `0003`, it makes rent rows in the browser like it always did;
- before `0006`, the History page builds its list the old way.

## What changed for the Expo app

Nothing it relies on. It keeps reading and writing the same tables with the same
access rule (`auth.uid() = hostel_id`). Two things it will notice:
- rent rows now also appear overnight (the same rows it would have made itself);
- "Forgot password" no longer says "no account found"; it always sends the email.

## Checking the nightly job later

```sql
select status, start_time, return_message
from cron.job_run_details
where jobid = (select jobid from cron.job where jobname = 'hostelry-daily-rent')
order by start_time desc limit 5;
```
`succeeded` every night at 19:30 UTC (00:30 Pakistan time) means it's working.

## Later files

- `0010` to `0016`: run each one in number order the same way (New query → paste → **Run**).
- `0016_security_hardening.sql`: stops SVG files being uploaded as logos. Takes one second.
- The extra one-time steps (admin login, the two Edge Functions, push keys, security
  settings) are in `docs/SETUP.md`.
