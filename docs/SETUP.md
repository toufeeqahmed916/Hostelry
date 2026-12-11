# Hostelry setup guide (one-time steps for the owner)

Everything you must do by hand in Supabase and Vercel, in one place. Do the steps in order.
Steps you have already done can be skipped. Claude never runs SQL on the live project; you do.

## 1. Database updates

1. <https://supabase.com/dashboard> → your project → **SQL Editor** → **New query**.
2. Paste one file from `supabase/migrations/`, click **Run**, and wait for
   "Success. No rows returned". Then do the next file.
3. Run them in number order, `0001` up to `0016`. Each one is safe to run twice.
4. **Do not run `9999_cleanup_after_expo_retired.sql`.** It is only for after the Expo app is
   switched off.

Turn on two extensions first (**Database → Extensions**): `pg_cron` (before `0004`) and
`pg_net` (needed for push alerts).

## 2. Make yourself the admin

SQL Editor → New query → put your own login email in place of the example → **Run**:

```sql
insert into platform_admins (user_id)
select id from auth.users where email = 'your-email@example.com'
on conflict do nothing;
```

Check: `select count(*) from platform_admins;` gives **1**. Only these logins can open `/admin`.
Anyone else who types `/admin` is sent back to their own home screen, and the database refuses
every admin action from them anyway.

## 3. Security settings in Supabase (5 minutes, important)

1. **Authentication → Sign In / Providers → Email**: switch **Allow new users to sign up** OFF.
   Logins are only made by you (Approve or Add client). The approve function still works.
2. Same page: set **Minimum password length** to **8**, and turn on
   **Prevent use of leaked passwords** if your plan shows it.
3. **Authentication → Sign In / Providers**: make sure Google and every other provider is OFF.
4. **Authentication → URL Configuration**: *Site URL* = your live address
   (for example `https://hostelry-xxxx.vercel.app`). Add the same address followed by `/**`
   to *Redirect URLs*. Remove `localhost` entries once you go live.
5. **Project Settings → API**: never copy the `service_role` key anywhere. Only the `anon` key
   goes into Vercel.
6. **Database → Backups**: check that daily backups are on.

## 4. Approve-access function (makes client logins)

1. **Edge Functions → Deploy a new function → Via Editor**. Name: `approve-access`.
2. Delete the sample code, paste all of `supabase/functions/approve-access/index.ts`.
3. Keep **Verify JWT ON** (default) → **Deploy function**. No keys needed.

## 5. Push alerts on phones

1. On your PC in the `hostelry` folder run `npx web-push generate-vapid-keys`. Keep the two keys.
2. **Edge Functions → Deploy a new function → Via Editor**. Name: `send-push`. Paste all of
   `supabase/functions/send-push/index.ts`. Switch **Verify JWT OFF** for this one → Deploy.
3. **Edge Functions → Secrets**, add four secrets:
   `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`mailto:you@gmail.com`) and
   `PUSH_SECRET` (40 random letters and numbers you make up).
4. SQL Editor → New query (put in your project ref and the same `PUSH_SECRET`) → Run:

```sql
insert into push_config (function_url, secret)
values ('https://YOUR-REF.supabase.co/functions/v1/send-push', 'YOUR-PUSH_SECRET')
on conflict (id) do update set function_url = excluded.function_url, secret = excluded.secret;
```

## 6. Vercel (hosting)

1. <https://vercel.com> → **Sign Up / Log in with GitHub** → allow Vercel to see the `Hostelry` repo.
2. **Add New… → Project** → `Hostelry` → **Import**.
3. Framework Preset: **Vite**. Build command `npm run build`, output `dist` (both come from
   `vercel.json`; leave them as they are). Root directory: `./`.
4. Open **Environment Variables** and add (all environments):
   - `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (same as your `.env`, the **anon** key only)
   - `VITE_VAPID_PUBLIC_KEY` (the **public** push key only)
   - `VITE_SALES_WHATSAPP` (optional, `923XXXXXXXXX`)
   - `VITE_ROOT_DOMAIN`: leave out until you own a domain (step 8)
5. **Deploy**. Your address will look like `https://hostelry-xxxx.vercel.app`.
6. Every `git push` to `main` deploys again by itself. After changing an environment
   variable: **Deployments → ⋯ on the latest → Redeploy**.
7. `vercel.json` already sends the security headers. Check at <https://securityheaders.com>
   (grade **A**).

(`netlify.toml` has the same settings if you ever move to Netlify.)

## 7. First run

1. Sign in → **More → Hostelry admin** (or `/admin`) → **Settings**: plan price, your JazzCash /
   Easypaisa / bank / Raast details, your WhatsApp, and the live app address → **Save changes**.
2. Try the flow once: sign out → **Get access** → send a test request → sign in as admin →
   **Requests** → **Approve** → send the login on WhatsApp → sign in with it in a private window.
3. For clients who pay you on WhatsApp: `/admin` → **Add client**.
4. Demo for sales calls: approve a demo login, then `/admin` → **Clients** → open it →
   **Add sample data** (only works on an empty hostel).

## 8. Later: your own domain (`alhamd.hostelry.pk`)

1. Vercel → your project → **Settings → Domains** → add `hostelry.pk`, then `*.hostelry.pk`.
2. The wildcard needs Vercel's nameservers: where you bought the domain, set them to
   `ns1.vercel-dns.com` and `ns2.vercel-dns.com` (can take a few hours).
3. **Settings → Environment Variables** → add `VITE_ROOT_DOMAIN` = `hostelry.pk` → Redeploy.
4. Supabase → **Authentication → URL Configuration**: *Site URL* `https://hostelry.pk`, add
   `https://hostelry.pk/**` and `https://*.hostelry.pk/**` to *Redirect URLs*.
5. `/admin` → Settings → live app address `https://hostelry.pk`.

A Pro client's own domain (e.g. `app.alhamdhostel.com`): add it in Vercel → Domains, the client
adds a CNAME to `cname.vercel-dns.com`, then give them `https://app.alhamdhostel.com/h/their-link`.

## Checks you can run any time

```sql
-- nightly rent job (should say succeeded)
select status, start_time from cron.job_run_details order by start_time desc limit 5;
-- push alerts sent (pushed_at filled in)
select kind, created_at, pushed_at from notifications order by created_at desc limit 5;
```
