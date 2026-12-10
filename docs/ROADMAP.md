# Hostelry roadmap — checklist

Work top to bottom. Tick `- [x]` when a task is done and committed. Rules are in `CLAUDE.md`.

## Step 0 — Repository

- [x] Folder renamed to `hostelry`, `package.json` name `hostelry`, README updated
- [x] `.gitignore` covers `node_modules`, `dist`, `.env*` (not `.env.example`), `*.tsbuildinfo`
- [x] `.env.example` added; `.env` not tracked; `tsconfig.tsbuildinfo` removed
- [x] Git initialised, pushed to GitHub repo **Hostelry** (`main`)
- [x] `CLAUDE.md` at root, this file at `docs/ROADMAP.md`
- [ ] Netlify connected to the repo (owner does this; give steps)

## Step 1 — Clean code and fix problems

- [ ] Add Vitest; unit tests for due-date, partial payment carry-forward, peshgi deduction (port logic from `hostelry-app/src/utils/paymentCycle.ts` and `src/database/*`)
- [ ] Move monthly rent row generation (`ensureCurrentMonthPayments`, `backfillHistoricalPayments`) from the browser into a Postgres function run daily by `pg_cron`; dashboard only reads
- [ ] New data model (additive, Expo-app safe): `organizations`, `hostels.organization_id`, `members`, `platform_admins`, `access_requests`; helper functions `is_member`, `can_access_hostel`, `is_platform_admin`; RLS updated with OR on old `auth.uid() = hostel_id`
- [ ] Migration that creates one organization per existing hostel and links data
- [ ] Remove `email_exists` RPC; forgot-password shows a neutral message
- [ ] Migration file (commented, run later) to drop dead PIN columns once Expo app is retired
- [ ] Supabase Storage buckets with RLS: `logos`, `tenant-docs`, `payment-proofs`, `receipts`
- [ ] `activity_log` table filled by triggers; History page reads from it
- [ ] Split `src/lib/db.ts` by domain; business logic into `src/domain/`
- [ ] Split oversized pages (StudentsPage 596 lines, FinancePage 416)
- [ ] Form validation: phone `03XX-XXXXXXX`, CNIC 13 digits, positive amounts, no future join dates
- [ ] Error boundary, toast on every save, confirm dialog on every delete
- [ ] Country config module (currency, ID type, phone prefix, payment methods, default language) — PK now, IN later

## Step 2 — Whole UI/UX overhaul + branding foundation

- [ ] Design tokens as CSS variables; brand colour and logo applied at runtime per organization
- [ ] Set up `react-i18next` with `en.json` / `ur.json`; all new and touched strings go through `t()`
- [ ] Mobile-first layout, bottom tabs on phones: Aaj, Tenants, Rooms, Paisa, More (Staff, Guests, Reports, History, Settings under More)
- [ ] "Aaj" home screen: Collected / Pending this month; Today's dues, Overdue, Next 7 days; each row Call / WhatsApp / Mark paid
- [ ] Visual bed map: room cards with bed dots (green paid, amber partial, red overdue, grey vacant); tap vacant bed → add tenant
- [ ] 3-step Add tenant: person → room/bed → money (rent, deposit, advance, due day)
- [ ] Hostel switcher in top bar + "All hostels" combined view
- [ ] Global search (name, room, phone, CNIC), Ctrl+K on desktop
- [ ] Skeleton loaders, helpful empty states, dark mode
- [ ] PWA with `vite-plugin-pwa`: installable, offline shell, per-organization manifest (name, icons, theme colour)
- [ ] Branding resolved from subdomain before login (public RPC returning display name, logo, colour only)

## Step 2b — Client delivery (Get access → approval → branded workspace)

- [ ] Login page: Sign in + Get access only
- [ ] Get access form: owner name, hostel name(s), city, WhatsApp, email, beds, plan, logo, brand colour, address, tenant-facing contact; platform payment details + amount; payment screenshot + TID upload
- [ ] `/admin` for platform admins: requests (view proof, approve, reject with reason), organizations (plan, expiry, status, branding edit, extend, suspend)
- [ ] Edge Function `approve-access` (service role, server-side only) creates user, organization, hostels, member, plan, expiry
- [ ] Prefilled WhatsApp message to the owner with link, email, temp password
- [ ] Forced password change on first login + setup wizard (rooms → tenants/Excel import → payment accounts → receipt preview)
- [ ] Plan limits enforced in DB (beds, hostels, staff logins)
- [ ] Expiry banner (7 days), 7-day grace, then read-only; Renew button with payment proof
- [ ] Demo organization with sample data and a demo login
- [ ] Netlify wildcard subdomain setup instructions for the owner (`*.hostelry.pk`), custom domain option for top plan

## Step 3 — Must-have features

- [ ] **Who owes today:** list by each tenant's due day, overdue day count, one-tap reminder
- [ ] **Mark paid sheet:** amount prefilled, payment mode chips (Cash, JazzCash, Easypaisa, Bank transfer, Raast, Other), transaction ID, screenshot upload
- [ ] **Branded receipt:** receipt number per organization (e.g. ALH-2026-0042), logo, hostel name, address, phone, tenant, room/bed, month, paid, balance, mode, TID, stamp/signature; image + PDF
- [ ] **Receipt to WhatsApp:** phone → share image via Web Share API into the tenant's chat; desktop → `wa.me` message with public branded receipt link
- [ ] **Public receipt page** (no login, unguessable id, hostel branding)
- [ ] **Security deposit + advance rent:** at joining, deposit ledger, total deposits held on dashboard
- [ ] **Exit / checkout settlement:** unpaid rent, electricity, damages deducted from deposit; refund or due; settlement slip to WhatsApp
- [ ] **Multiple hostels** per client: separate rooms, staff, expenses; combined reports
- [ ] **Owner payment accounts** (JazzCash, Easypaisa, IBAN, Raast ID) shown on reminders and receipts
- [ ] **Monthly hisaab PDF:** collected, pending list, expenses by category, salaries, profit, deposits held; download + share
- [ ] **Editable reminder templates** (Urdu, Roman Urdu, English); bulk reminder queue opening chats one by one
- [ ] **Electricity / meter readings:** per room, unit rate, split by bed or per AC, added to that month's dues
- [ ] **Extra charges:** admission fee, late-fee rule (e.g. Rs 100/day after 5 days), one-time charges
- [ ] **Tenant profile:** photo, CNIC front/back, guardian name + phone, home address, institute/office, emergency contact
- [ ] **Excel import** of tenants with a downloadable template; full data export
- [ ] **English / Urdu switch for the whole website:**
    - [ ] Header toggle, choice saved per user, default per organization
    - [ ] Every screen translated (`en.json`, `ur.json`), no hard-coded strings left
    - [ ] Urdu = right-to-left layout (`dir="rtl"`, mirrored sidebar, icons, tables), Noto Nastaliq Urdu font
    - [ ] Dates, months and Rs amounts formatted per language
    - [ ] Receipts, hisaab PDF and WhatsApp messages follow language, with per-tenant override
- [ ] **Push notifications (web app):**
    - [ ] Web Push via service worker; device subscriptions stored in `notification_subscriptions`
    - [ ] Edge Function sends alerts, scheduled by `pg_cron`
    - [ ] Alerts: morning dues summary, overdue tenants, payment proof uploaded, new access request (platform admin), plan expiring in 7 days, new complaint
    - [ ] Settings: choose alerts, quiet hours, per-role alerts for staff
    - [ ] Prompt iPhone users to "Add to Home Screen" (push needs it on iOS 16.4+)
    - [ ] Same alerts stored in `notifications` and shown in the in-app bell

## Step 4 — Pakistan-edge features

- [ ] Hotel Eye-ready register for guests and tenants (CNIC, father's name, address, CNIC photos, check-in/out) with export / copy sheet
- [ ] Printable police tenant-registration form with photo and CNIC
- [ ] Mess billing: monthly fee, meal on/off days, weekly menu
- [ ] Guardian copy of reminders; in-out log for girls' hostels
- [ ] Staff logins with roles (manager, warden, accountant) and per-hostel access
- [ ] Complaints and notices board
- [ ] Printable payment QR / account poster for the hostel

## Step 5 — Growth extras

- [ ] Morning WhatsApp summary to owner (link-based now, WhatsApp Business API later)
- [ ] Vacancy card image (free beds, logo, contact) to share on Facebook / OLX
- [ ] Public hostel page `slug.hostelry.pk/rooms` with photos, rent, facilities, WhatsApp enquiry
- [ ] Referral: one free month per referred owner
- [ ] Monthly hostel health card (occupancy, collection rate, top overdue, profit vs last month)

## Later (only when the owner confirms)

- [ ] Capacitor wrapper for Play Store (Android) using this same codebase
- [ ] Online collection via wallet / Raast gateway
- [ ] India mode: INR, UPI links, Aadhaar KYC, Hindi / Hinglish
- [ ] Retire the Expo app, then run the clean-up migration dropping old columns
