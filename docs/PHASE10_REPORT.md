# Phase 10 report + admin fixes

## Why the price showed "•••"

The database your website uses does **not have updates 0013, 0014 and 0015 yet**. I checked
this read-only: the `plans` and `platform_settings` tables don't exist. Without them:
- there is no plan price to show;
- the WhatsApp chat buttons have no number;
- the price can't be set in /admin.

**Fix (5 minutes):** Supabase → **SQL Editor** → **New query**. Paste each file below, click
**Run**, and wait for "Success" before starting the next one:
1. `supabase/migrations/0013_selling_and_onboarding.sql`
2. `supabase/migrations/0014_lifetime_plan.sql`
3. `supabase/migrations/0015_extra_charges_register_alerts.sql`

Then make yourself the admin (step 2 in `docs/PHASE7_REPORT.md`), if you haven't already.

## Setting the plan price
Sign in → **More → Hostelry admin** (or open `/admin`) → **Settings**. **Plans** is now the
first card. Type the price, then tap **Save changes**. The Get access page shows the new
price straight away. While the plan is missing, Settings shows a yellow warning instead of
an empty list.

## WhatsApp button on Get access
The plan screen now has a green **Get it on WhatsApp** button under **Get lifetime access**.
It opens a chat with your sales number. The number comes from /admin → Settings → Sales
WhatsApp. Until you set it there, you can put it in Netlify as `VITE_SALES_WHATSAPP`
(for example `923001234567`) and redeploy.

The gradient outline was removed from the "New hostel owner?" card on the login page.

## Adding a client yourself
In /admin, tap **Add client** (next to the tabs). Fill in:
- owner name, hostel name, WhatsApp, email and city;
- the amount paid, how they paid (cash, JazzCash, Easypaisa, bank or Raast);
- a transaction ID or note, and a screenshot if you have one (both optional).

Tap **Make client and login**. This uses the same approve-access function as a normal
request, so the client gets their login, hostel and plan. You then see the email and temporary
password, with a **Send on WhatsApp** button. The request is also saved in Requests →
Approved for your records. If approval fails (for example, the email already has a login), the
request waits in Requests → Waiting.

## Phase 10 (only the three you picked)
Three buttons on the home screen, under the quick actions:
- **Today's summary:** opens WhatsApp with today's message:
  - collected this month and still to collect;
  - who is due today and who is late (with days late);
  - free beds and guests leaving today.
  You pick the chat: yourself, a partner or the warden.
- **Vacancy card:** a picture of your free beds by room type, "rent from", your note
  (for example "Near Punjab University · AC · Mess") and your phone number, in your hostel's
  colour and logo.
  - Buttons: **Share** (phone share sheet), **Save picture**, **Copy text**.
  - What you type is remembered on that phone.
- **Health card:** for any month, it shows:
  - beds filled %, rent collected %;
  - profit compared with last month;
  - the three biggest dues and a short tip.
  You can share it as a picture.

The health card and vacancy card are also on the Reports page.

Skipped on purpose: the public hostel page and referrals.

## Tested
- Unit tests for free beds, the morning summary and the health numbers: 131 tests pass.
- Database checks: 159 pass. The build works.
- Checked in the preview:
  - the summary message text;
  - the vacancy picture file is made;
  - the health card;
  - the Add client form;
  - the login card without the gradient.
- Not tested: actually making a client from Add client. That needs your Supabase with the
  approve-access function deployed.
