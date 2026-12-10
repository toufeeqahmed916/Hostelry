# Hostelry

The online, multi-tenant version of your Hostelry mobile app — **and it now shares the
exact same Supabase backend as the app.** A hostel owner's students, rooms, rent, staff,
and guests are the same data whether they open the phone app or this website; nothing is
duplicated or synced separately.

## Stack
- React + Vite + TypeScript + Tailwind CSS (same colors, Hanken Grotesk font, same layout as your Stitch design)
- Supabase (Postgres + Auth + Row Level Security) — the same project your mobile app uses
- Netlify for hosting

## 1. Database setup
If you're pointing this at a **brand-new** Supabase project:
1. Run `supabase/schema.sql` in the SQL Editor (base tables — identical to the mobile app's own schema.sql).
2. Run `supabase/migration-3-shared-backend.sql` (adds `app_settings`, `staff_advances`, partial-payment
   columns on `payments`, the `email_exists` RPC for real password resets, and performance indexes).

If you're pointing this at your **existing** Supabase project that the mobile app already uses:
1. Just run `supabase/migration-3-shared-backend.sql` — your `schema.sql` tables already exist.
   The script only adds what's missing (safe to run more than once).

## 2. Configure the app
```bash
cp .env.example .env
```
Paste your Supabase Project URL and anon key (Project Settings → API) into `.env`.

## 3. Run locally
```bash
npm install
npm run dev
```
Open http://localhost:5173

## 4. Creating a customer account (manual activation)
No self-serve signup — you create each customer's login after they pay, same as before:
1. Supabase Dashboard → **Authentication → Users → Add user**. Set their email + password
   (this is what you hand them), and turn on "Auto Confirm User".
2. A trigger creates a matching `hostels` row with `status = 'pending'`.
3. Table Editor → `hostels` → find their row → set `status = 'active'` (fill in name/owner_name/phone
   too if you like, though these are mostly superseded by what they enter in onboarding — see below).
4. Send them their email + password. On first login they'll fill in their name, hostel name, and
   phone (or it'll already be filled in if they set up the mobile app first — same account, same data).

## 5. Deploy
1. Push this folder to a GitHub repo.
2. Netlify → New site from Git → pick the repo.
3. Build command: `npm run build` · Publish directory: `dist`
4. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under Site settings → Environment variables.

## Pages / navigation
**Dashboard, Students, Rooms, Finance, Guests, Staff, Reports, History, Account, Settings** —
plus a Notifications page behind the bell icon, and Support.

- **Dashboard** — Total Revenue, Income/Expenses split, time filters (All Time/This Month/Last
  Month/Custom month), Net Profit, Pending Rent, occupancy, Quick Actions, recent activity.
- **Students** — All/Active/Inactive/Paid/Unpaid filters, room+bed picker, partial rent payments.
- **Finance** — Income/Expense tabs, same time filters, Rent-vs-Guest income split, partial payments.
- **Staff** — salary tracking plus **advances (peshgi)**: give an advance, it's deducted automatically
  from their next salary payment.
- **Rooms / Guests** — detail pages with bed-level occupancy, guest checkouts, WhatsApp reminders.
- **Reports** — lifetime totals, revenue-vs-expenses chart, CSV export.
- **History** — full activity log grouped by date (Today/Yesterday/N days ago), like the app.
- **Account** — logged-in-as email, change password (real email reset link), log out. No PIN lock —
  matches the app's move away from it.

## What changed from the earlier PIN-based version
Your mobile app removed its PIN lock system entirely in favor of simple email/password + a real
"forgot password" email flow, so the web app now matches that:
- No PIN, no recovery codes, no manual backup/export — Supabase handles persistence automatically.
- `resetPassword()` in `AuthContext` sends a real Supabase password-reset email (checks the account
  exists first via the `email_exists` RPC, so a mistyped email gets an honest error).
- Sessions auto-expire after 15 days of inactivity, matching the app.

## Partial rent payments & carry-forward
Marking rent paid now opens a small dialog instead of instantly flipping a switch — you can collect
the full amount or just part of it. Whatever's left over automatically rolls into next month's due
amount the next time that student's payment is generated (`rollForwardAndCreatePayment` in `lib/db.ts`),
so nothing is ever silently forgiven or double-charged.

## Staff advances (peshgi)
"Give Advance" on a staff member's profile records an expense immediately and marks it pending. The
next time you mark that person's salary paid, any pending advances are automatically subtracted from
the payout (and the linked expense description says so) — exactly like the mobile app.

## Shared profile data (`app_settings`)
Owner name, hostel name, and phone shown around the app come from the `app_settings` table (same
table the mobile app reads/writes), not the `hostels` columns — so editing your profile on one app
shows up on the other. `hostels.name/owner_name/phone` remain the record used for account activation.

## Next steps you may want
- A super-admin view to activate pending hostels without opening Supabase directly.
- PDF export of reports (CSV already exists on the Reports page).
- Promise-date reminders — the `promise_date` column exists (for a partial payment's "pay the
  rest by" date) but there's no automated reminder for it yet.
