# Phase 6 report: each hostel gets its own app

## What is new

- **Your app link.** Settings → *Your app*: pick a short name once (for example `alhamd`).
  Your link becomes `https://YOUR-SITE/h/alhamd` (or `https://alhamd.hostelry.pk` later, when
  you have a domain). Opening that link shows the hostel's own name, logo and colour on the login
  page, before anyone signs in.
- **Branding everywhere:** login page, sidebar, browser tab title, small tab icon, phone status bar
  colour, receipts, PDFs and WhatsApp messages. Logo upload, app name, colour, tenant phone,
  WhatsApp and address are all in Settings → *Your app*.
- **Install as an app.** "Add to Home Screen" (or the *Install* button) installs the app with the
  hostel's own name and logo. The app opens even with no signal and shows the last saved data.
- **Bad internet:** saves made while offline wait and send themselves when internet returns
  (a small bar shows this). The *Add tenant* form keeps what you typed for 3 days if you close it.
- **More than one hostel:** Settings → *Your hostels* → *Add hostel*. A switcher appears in the
  sidebar (and on the dashboard on phones), and the dashboard shows an *All hostels* total.
  Each hostel has its own rooms, tenants, staff and expenses.
- **Search:** the search button in the top bar, or **Ctrl+K** on a computer. Finds tenants,
  guests, staff and rooms by name, room, phone or CNIC.
- **"Powered by Hostelry"** only shows when `show_powered_by` is on for that client.

## What you need to do

### 1. Run migration 0011 (required)

1. Open <https://supabase.com/dashboard> → your project → **SQL Editor** (left menu) → **New query**.
2. Open `supabase/migrations/0011_branding_and_hostels.sql` in this folder, copy everything, paste it in.
3. Click **Run**. You should see "Success. No rows returned".

Safe for the Expo app: it only adds new functions, nothing is changed or deleted.

### 2. Run migration 0012 (optional, only for a second hostel)

Today the database says "every hostel row must be a login". That blocks adding a second hostel
under one login. `0012_allow_more_hostels.sql` removes only that rule.

- No data is changed or deleted. The Expo app keeps working.
- One side effect: if you ever delete a login in Supabase → Authentication, its hostel row is no
  longer deleted automatically (you would delete it by hand). This is rare.

Run it the same way as step 1 only if you want multi-hostel. Without it, *Add hostel* shows a
message asking for this update; everything else works.

### 3. Check

Run this in the SQL Editor; it should return one row of `true`:

```sql
select
  exists(select 1 from pg_proc where proname = 'get_public_branding') as branding,
  exists(select 1 from pg_proc where proname = 'claim_app_link')      as app_link,
  exists(select 1 from pg_proc where proname = 'my_hostels')          as hostels,
  exists(select 1 from pg_proc where proname = 'get_app_manifest')    as manifest;
```

### 4. Logos storage

Logo upload uses the `logos` storage bucket from migration 0005. You already ran it, so
nothing more is needed.

## Deploying on Vercel

`vercel.json` is included (all pages go to the app, and updates reach phones quickly).

1. <https://vercel.com> → **Add New → Project** → import the GitHub repo `Hostelry`.
2. Framework: **Vite** (auto). Build command `npm run build`, output `dist` (auto).
3. **Environment Variables** → add:
   - `VITE_SUPABASE_URL` = same as your `.env`
   - `VITE_SUPABASE_ANON_KEY` = same as your `.env` (the *anon* key, never the service role key)
   - `VITE_ROOT_DOMAIN` = leave empty for now. Later, if you buy `hostelry.pk`, set it to
     `hostelry.pk` and add a wildcard domain `*.hostelry.pk` in Vercel → Settings → Domains.
4. Click **Deploy**.
5. In Supabase → **Authentication → URL Configuration**, add your Vercel address
   (for example `https://hostelry.vercel.app`) to *Site URL* / *Redirect URLs*.

Netlify still works too (`netlify.toml` has the same settings).

## Decisions I made

- **App link set by the owner, once.** The owner picks it in Settings; after that only you
  (the platform admin, Phase 7 admin panel) can change it. Words like `admin`, `www`, `api`
  are blocked.
- **No Netlify Edge Function.** The install details (name, icon, colour) come straight from a
  Supabase function, so it works the same on Vercel, Netlify or anywhere.
- **`/h/name` links** work today without buying a domain. Subdomains work as soon as
  `VITE_ROOT_DOMAIN` is set.

## Limits to know

- Saves made offline are kept while the app stays open. If the app is fully closed before
  internet returns, those saves are lost (the add-tenant form draft is kept).
- Install with the hostel's own icon needs the app on **https** (Vercel/Netlify give this).
- I could not test logged-in screens in the browser (that needs your password). Database parts
  were tested: 98 database checks and 108 app tests pass, and the build passes.

## How to test after deploying

1. Sign in → Settings → *Your app* → choose a link name, upload logo, pick colour, Save.
2. Sign out, open the link → login page shows your name and logo.
3. On an Android phone in Chrome: open the link → menu → *Add to Home screen* / *Install app*.
   The icon and name should be your hostel's.
4. (After 0012) Settings → *Your hostels* → *Add hostel* → switch between them from the sidebar.
5. Press Ctrl+K and type a tenant's name or phone.
