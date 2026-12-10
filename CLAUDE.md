# CLAUDE.md — Hostelry

Read this whole file before doing anything. The task list is in `docs/ROADMAP.md`.

## What this project is

Hostelry is a hostel / PG management product for Pakistan (India later). Hostel owners use it to
manage rooms, beds, tenants (students), monthly rent, guests, staff salaries, expenses and reports.

The business model: owners do not sign up themselves. They tap **Get access**, fill in their
hostel details and pay by JazzCash / Easypaisa / bank / Raast, then the platform owner (Ahmed)
approves them in a super-admin panel. Each client then gets a workspace that looks like **their
own app**: their hostel name, logo, colours, contact details and their own web address.

Main competitor: RentMeter (rentmeter.in, India). Hostelry must match its visible features
(branded WhatsApp receipts, "who owes today", deposits, meter readings, multiple properties,
monthly hisaab download) and beat it on Pakistan-specific features.

## Codebases and the one-codebase decision

There are two folders on the owner's PC (Windows):

| Folder | What it is | Role from now on |
| --- | --- | --- |
| `C:\Users\Admin\Desktop\hostelry` (was `hostelry-web`) | React 18 + Vite + TypeScript + Tailwind + Supabase + React Query | **THE codebase. All work happens here.** |
| `C:\Users\Admin\Desktop\hostelry-app` | Expo / React Native app on the same Supabase backend | **Read-only reference.** Never edit it. |

Decision: **one codebase = this web app.**
- It becomes an installable web app (PWA) so each hostel can "Add to Home Screen" with its own
  name and icon, and receive push notifications.
- If a Play Store / App Store version is wanted later, wrap this same codebase with
  **Capacitor** (do not rebuild in React Native). Keep code Capacitor-friendly: no reliance on
  server-side rendering, all routes client-side, environment via `import.meta.env`.
- The Expo app stays live for existing users until the web app replaces it. Treat its
  behaviour as the spec for features it has.

### Accessing hostelry-app

Start Claude Code from the `hostelry` folder with the app folder added:

```
claude --add-dir ../hostelry-app
```

(or run `/add-dir ../hostelry-app` inside a session). Read it to port logic and UX. Useful files:
- `src/utils/paymentCycle.ts` — due day = tenant's joining day, backfill and carry-forward
- `src/database/students.ts`, `src/database/staff.ts` — partial payments, staff advances (peshgi)
- `src/screens/**` — screen flows, IntroScreen, onboarding, Lottie animations in `assets/animations`
- `brand.config.js`, `scripts/prepare-client-build.js` — old per-client APK branding (to be
  replaced by runtime branding, see below)
- `supabase/schema.sql`, `supabase/mobile-app-additions.sql`

## Step 0 — repository setup (do this first, before any feature work)

The owner has created an empty GitHub repository named **Hostelry**.

1. Confirm the folder has been renamed from `hostelry-web` to `hostelry`; set `"name": "hostelry"`
   in `package.json`. Update the README title.
2. Make sure `.gitignore` contains at least:
   `node_modules/`, `dist/`, `.env`, `.env.*` (but not `.env.example`), `*.tsbuildinfo`,
   `.DS_Store`, `.netlify/`, `supabase/.temp/`.
3. Create `.env.example` with `VITE_SUPABASE_URL=` and `VITE_SUPABASE_ANON_KEY=` (empty values).
   Never commit `.env`. Never put a Supabase **service role** key anywhere in the frontend.
4. Delete `tsconfig.tsbuildinfo` from the folder (build artefact).
5. `git init`, `git branch -M main`, first commit "Initial import of Hostelry web",
   then `git remote add origin https://github.com/<OWNER_USERNAME>/Hostelry.git` — ask the
   owner for their GitHub username if you don't know it — and `git push -u origin main`.
6. Copy this file to the repo root as `CLAUDE.md` and the checklist to `docs/ROADMAP.md`, commit.
7. From then on: one branch per roadmap step (`step-1-cleanup`, `step-2-ui`, …), small commits
   per task, open a PR into `main` when a step is done. Use the `gh` CLI if available.

## Stack and conventions

- React 18, Vite, TypeScript (strict), Tailwind 3, React Router 6, TanStack Query 5, date-fns,
  Recharts, Supabase JS v2. Hosting: Netlify.
- Additions planned: `vite-plugin-pwa` (PWA + service worker), `react-i18next` (English/Urdu),
  a PDF/image library for receipts and reports (`@react-pdf/renderer` or `html-to-image` + `jspdf`),
  Supabase Edge Functions, Supabase Storage, `pg_cron`. Capacitor later only if the owner confirms.
- Money: integer rupees, never floats. Format with `en-PK` style grouping in English and the
  Urdu formatter in Urdu. Currency comes from the organization's country setting (PKR default).
- Pakistan defaults: phone `03XX-XXXXXXX` stored as `923XXXXXXXXX`; CNIC `XXXXX-XXXXXXX-X`.
  Keep country-specific things (currency, ID type, phone prefix, payment methods, language
  defaults) in one config keyed by country so India can be added later.
- No hard-coded user-facing strings once i18n is added (Step 2): every string goes through `t()`.
- Data access lives in `src/lib/` (split `db.ts` by domain: `rooms.ts`, `tenants.ts`,
  `payments.ts`, `staff.ts`, `expenses.ts`, `guests.ts`, `branding.ts`, `admin.ts`).
  Pages never call `supabase` directly.
- Business logic (due dates, carry-forward, peshgi, deposit settlement, electricity split) lives
  in pure functions in `src/domain/` with unit tests (Vitest). Prefer moving recurring/batch logic
  into Postgres functions.
- UI: mobile-first. Reuse components in `src/components/ui`. Tailwind colour tokens must come from
  CSS variables so each client's brand colour can be applied at runtime.
- Keep files under ~300 lines; split big pages (e.g. `StudentsPage.tsx` is 596 lines).

## Database rules (very important)

- The **same Supabase project is used by the live Expo app.** Every migration must be additive and
  backward compatible until the owner says the Expo app is retired: add tables/columns, don't
  rename or drop anything the app reads (`students`, `payments`, `rooms`, `staff`,
  `salary_payments`, `staff_advances`, `guests`, `expenses`, `app_settings`, `hostels`).
- Put migrations in `supabase/migrations/NNNN_description.sql`, numbered, idempotent
  (`if not exists`, `create or replace`). Never run SQL against the live project yourself; give the
  owner the file and tell them exactly where to run it. Recommend a separate dev Supabase project.
- Row-level security on every table. Today RLS is `auth.uid() = hostel_id`. The new model must keep
  that condition working (OR it with membership checks) so the Expo app doesn't break.
- Ask before anything destructive (drops, deletes, data rewrites).

### Target data model (Step 1)

- `organizations` — the paying client: name, slug (for subdomain), country, plan, plan_expires_at,
  status (`pending|active|suspended|read_only`), branding (logo_url, primary_color, display_name,
  contact_phone, contact_whatsapp, address), payment accounts (JazzCash, Easypaisa, IBAN, Raast ID),
  `show_powered_by` boolean.
- `hostels` — existing table; add `organization_id`, `address`, `city`. One organization has many.
  Existing rows: create one organization per existing hostel and link it (id can stay the same).
- `members` — (organization_id, user_id, role: `owner|manager|warden|accountant`), plus optional
  list of hostel_ids a staff member can see.
- `platform_admins` — user_ids allowed into `/admin`.
- `access_requests` — Get access form submissions (anon can insert only; only platform admins read).
- `activity_log` — written by triggers.
- Later steps add: `deposits`/deposit ledger, `receipts` (number sequence per organization),
  `meter_readings`, `charges`, `notification_subscriptions`, `notifications`, `complaints`,
  `notices`, `mess_*`.
- Helper SQL functions: `is_member(org_id)`, `can_access_hostel(hostel_id)`, `is_platform_admin()`.

## Branding / "their own app"

- Resolve the organization from the hostname **before login** (`alhamd.hostelry.pk` → slug
  `alhamd`), via a public, read-only RPC that returns only display_name, logo_url, primary_color.
  Fallback: Hostelry default brand on the main domain.
- Apply branding to: login page, sidebar, page `<title>`, favicon, theme colour, PWA manifest
  (name, short_name, icons — served per organization, e.g. by a Netlify Edge Function), receipts,
  PDFs, WhatsApp message signature, public receipt page.
- Tenants see the hostel's contact details, never Hostelry's. "Powered by Hostelry" footer only
  when `show_powered_by` is true.

## Delivery flow to implement (Step 2b)

1. Login page: **Sign in** and **Get access** only. No public signup, no Google sign-in.
2. Get access form → `access_requests` + logo and payment screenshot to Storage; show platform
   payment details and plan price; success screen says "We'll WhatsApp you within 24 hours".
3. `/admin` (platform admins only): list requests, view proof, Approve / Reject with reason;
   list organizations with plan, expiry, status; extend plan; suspend; edit branding.
4. Approve calls an Edge Function (`approve-access`, uses service role server-side) that creates
   the auth user, organization, hostel(s), member row, plan + expiry, then returns credentials.
   Admin UI opens a prefilled `wa.me` message to the owner with link, email, temp password.
5. First login forces password change, then a setup wizard: rooms → tenants (or Excel import) →
   payment accounts → receipt preview.
6. Renewals: banner 7 days before expiry, 7-day grace, then read-only. **Renew** button reuses the
   payment-proof form.

## How to work

- Work through `docs/ROADMAP.md` in order. Do one task at a time, tick it (`- [x]`) when done,
  commit with a clear message.
- After every task: `npm run build` must pass; run tests; fix TypeScript errors, don't silence them.
- When a task needs a decision the roadmap doesn't settle, ask the owner briefly, then continue.
- Before porting a feature from `hostelry-app`, read its implementation there and keep behaviour
  identical unless the roadmap says otherwise.
- Write user-facing text in simple English; Urdu translations added to `ur.json` alongside.
- The owner is not a deep backend specialist: when they must do something manually (run SQL,
  set env vars, Netlify DNS, Supabase settings), give exact click-by-click steps.
