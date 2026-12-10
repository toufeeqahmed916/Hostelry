# Phase 7 report: selling and onboarding clients

## What is new

- **Login page:** only **Sign in** and **Get access**. The WhatsApp sales button is gone. Your
  WhatsApp now shows after someone sends a request. A hostel's own link (`/h/name`) shows only
  Sign in, never Hostelry sales.
- **Get access form** (`/get-access`), works without a login. It asks for:
  - owner name, WhatsApp, email and city;
  - hostel name(s), beds, phone for tenants, address;
  - logo, colour and the app link they want;
  - plan and months; it then shows **your** JazzCash, Easypaisa, bank and Raast details and the
    amount to pay;
  - transaction ID and a payment screenshot.

  Half-filled forms are saved on the phone. After sending, the owner sees *"We'll WhatsApp you
  within 24 hours"*. Spam limit: at most 3 requests a day from one number or email.
- **`/admin` (only for you):**
  - **Requests:** view the details and the payment screenshot, then **Approve** or **Reject**
    with a reason. Rejecting has a WhatsApp button to tell them.
  - **Approve new client:** the login, hostel(s), plan, expiry, logo, colour and app link are made
    automatically. Then tap **Send login on WhatsApp**: a ready message with the link, email and a
    temporary password.
  - **Approve renewal:** the plan is extended by the months they paid for.
  - **Clients:** every client with their plan, end date, status, hostels, beds and tenants. You can:
    - extend or change the plan;
    - set it to **Open**, **View only** or **Suspend**;
    - change the app link;
    - edit branding, including turning **Powered by Hostelry** off;
    - add sample data to a demo account.
  - **Settings:** your payment accounts, your WhatsApp, the live app address, and plan names,
    prices and limits.
- **First sign-in of a new owner:** they must choose their own password first. Then a short
  setup wizard: rooms → tenants (one by one or the Excel sheet) → payment accounts → receipt
  preview. Every step can be skipped.
- **One lifetime plan (from migration 0014):** pay once, use forever, no end date and no renewal.
  The starting price is **Rs 25,000** with up to 5 hostels and no bed limit. This is a placeholder;
  change it in `/admin` → Settings before you share the link. On approval the app link is made from
  the hostel name automatically (for example `al-hamd`). To move an existing client to lifetime,
  use `/admin` → Clients → **Make lifetime**.
- **Get access is 3 short screens:** the plan, then about you and your hostel name, then payment
  proof. There is a WhatsApp chat button at the top. Owners no longer pick a logo, colour or link
  on the form; they can set those later in Settings → Your app.
- **Settings is a menu:** each item opens its own screen instead of one long page. On a computer
  the screen opens next to the menu.
- **End of plan:**
  - From 7 days before the end, a banner on every page says how many days are left, with a
    **Renew** button.
  - After the end there are 7 more days to renew (grace period).
  - Then the account becomes **view only**: the owner can see everything but cannot add or change
    anything. Rent dues still build up.
  - **Renew** (also in More → Plan and renewal) uses the same payment form.
- **Your existing clients and the Expo app are not affected.** They have no plan and no end date,
  so the limits and view-only rule never apply to them. To start billing one of them, use
  `/admin` → Clients → **Extend plan**.

## What you need to do (about 10 minutes)

### 1. Run migrations 0013 and 0014 (in this order)

1. Go to <https://supabase.com/dashboard> → your project → **SQL Editor** → **New query**.
2. Copy everything from `supabase/migrations/0013_selling_and_onboarding.sql`, paste it in, and
   click **Run**. You should see "Success. No rows returned".
3. Open a **New query**, then do the same with `supabase/migrations/0014_lifetime_plan.sql`.

### 2. Make yourself the admin

In a new query, put your own login email in place of the example and **Run**:

```sql
insert into platform_admins (user_id)
select id from auth.users where email = 'your-email@example.com'
on conflict do nothing;
```

Check: `select count(*) from platform_admins;` should give **1**.

You can use your own hostel login for this. If you would rather have a separate admin login,
first create it in **Authentication → Users → Add user → Create new user** and tick *Auto Confirm
User*. When that login signs in it goes straight to `/admin`.

### 3. Add the approve-access function (this is what makes the logins)

1. In Supabase, click **Edge Functions** in the left menu → **Deploy a new function** →
   **Via Editor**.
2. Name it exactly: `approve-access`
3. Delete the sample code, then paste everything from
   `supabase/functions/approve-access/index.ts`.
4. Click **Deploy function**. Keep **Verify JWT** switched on, which is the default.

You do not need to add any keys. Supabase gives the function its own keys automatically, and the
service-role key never goes into the website or GitHub.

### 4. Fill in your settings

Sign in, go to **More → Hostelry admin** (or open `/admin`) → **Settings**, then:
- add your JazzCash, Easypaisa, bank and Raast details (clients pay you here);
- add your WhatsApp;
- add the live app address, like `https://hostelry.vercel.app`. Leave it empty until you deploy;
  until then, links use the address you are on.
- check the plan prices, then tap **Save changes**.

### 5. Try the whole flow once

1. Sign out → **Get access** → fill it in with a test email you own, and attach any screenshot.
2. Sign in as admin → `/admin` → **Requests** → open it → **View payment screenshot** →
   **Approve** → **Send login on WhatsApp**.
3. In a private browser window, sign in with that email and temporary password. You should be
   asked for a new password, then see the setup wizard.

### 6. Demo account for sales calls

1. Send a Get access request with a demo email, for example `demo@yourdomain.com`, and approve it.
2. In `/admin` → **Clients**, open the demo → **Add sample data**. This adds 12 tenants with
   Pakistani names, 5 rooms, paid, part-paid and unpaid rent, staff, expenses and a guest. It only
   works on an empty hostel, so it can never mix into real data.
3. Sign in once as the demo and set the password you will share in sales calls.

## Later: your own domain (`alhamd.hostelry.pk`)

When you buy `hostelry.pk` and the app is on Vercel:

1. In Vercel, open your project → **Settings → Domains** → add `hostelry.pk`, then add
   `*.hostelry.pk`.
2. Vercel will ask you to use its nameservers for the star (wildcard) domain. At the place you
   bought the domain (PKNIC or the reseller), change the nameservers to `ns1.vercel-dns.com` and
   `ns2.vercel-dns.com`. This can take a few hours.
3. In Vercel, go to **Settings → Environment Variables** → add `VITE_ROOT_DOMAIN` = `hostelry.pk`
   → **Redeploy**.
4. In Supabase, go to **Authentication → URL Configuration** → set *Site URL* to
   `https://hostelry.pk` and add `https://*.hostelry.pk/**` to *Redirect URLs*.
5. In `/admin` → Settings, set the live app address to `https://hostelry.pk`.

Each client then opens `https://their-link.hostelry.pk`. On Netlify the steps are the same idea:
**Domain management** → add the domain and `*.hostelry.pk` (wildcard needs Netlify DNS).

**Own web address for Pro clients** (for example `app.alhamdhostel.com`):
1. Add the domain in Vercel → Domains.
2. The client adds a CNAME record pointing to `cname.vercel-dns.com`.
3. Give them `https://app.alhamdhostel.com/h/their-link` the first time. The phone remembers the
   branding after that.

## Decisions I made

- **Approve uses a small server function.** Creating logins needs the secret service-role key,
  which must never be in the website. Everything else (hostels, plan, branding) is done by one
  database function in a single step, so a half-made client cannot happen. If anything fails, the
  new login is removed again.
- **The temporary password is shown only once,** to you, right after approving. Owners must change
  it on first sign-in.
- **The amount is plan price × months,** with no discount for long plans. You can change prices
  any time.
- **View only, not locked out,** after the grace period, so owners can still see who owes them and
  are pushed to renew. **Suspend** is the hard stop.
- **Payment screenshots stay private.** Only admins can see them, through a link that works for
  10 minutes.

## Limits to know

- I could not click through the admin panel or the first-login screens in the browser, because
  that needs a real login. They are covered by database tests (139 checks, including approve,
  renew, limits, view-only, suspend and demo data), type checks and the build. Please do step 5
  above once.
- The approve-access function itself runs only on Supabase, so I could not run it here. Its
  database part is tested.
- Your current clients (Expo users) keep working with no plan. Nothing changes for them until you
  extend a plan for them.
