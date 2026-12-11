# Phase 8 + 9 report: extra charges, monthly hisaab, Hotel Eye register, push alerts

You asked for only these four things. Electricity meter readings, mess billing, the police
form, girls' hostel log, complaints and the QR poster were **left out on purpose**.

## What was built

| Feature | Where to find it | Works before you do anything? |
| --- | --- | --- |
| **Extra charges** | Tenant page → this month's card → "Add extra charges" | Needs step 1 |
| **Monthly hisaab PDF** | Reports → Monthly hisaab (also More) | Yes |
| **Hotel Eye register** | Reports → Hotel Eye register (also More) | Yes (guest father's name/address need step 1) |
| **Alerts in the bell** | Bell icon → "Recent alerts" | Needs step 1 |
| **Push alerts on phones** | Bell icon → "Alerts on this phone" | Needs steps 1 to 4 |

### Extra charges
On a tenant's page, this month's card has **Add extra charges**. Type the amount and,
if you like, what it is for (for example "Gas bill"). It is added to what the tenant owes
this month. The reminder, the "who owes" list and the hisaab all include it. If it is not
paid, it moves to next month like unpaid rent. Tap it again to change or remove it.

### Monthly hisaab
Pick a month with the arrows and choose English or Urdu. The page shows:
- money in: rent collected, rent due, extra charges and guests;
- money out: expenses by type, plus staff salaries and advances;
- profit or loss;
- who still owes, and how much;
- security deposits held.

**Download PDF** saves the file. **Send on WhatsApp** opens the phone's share sheet with
the PDF. On a computer it saves the PDF and opens WhatsApp with a short summary, so you can
attach the file.

### Hotel Eye register
This lists everyone staying (tenants and guests) with name, father's name, CNIC, phone,
address, room, bed, check-in and check-out. You can filter by **Staying now**, **This month**
or **Everyone**, and search. Anyone with missing police details gets an amber
"Missing: ..." tag.
- **Excel** downloads a CSV file that opens in Excel.
- **Copy** copies the list so you can paste it into Excel or Google Sheets.
- **Print** opens a clean A4 page.

The add-guest form now also asks for father's name and home address.

### Alerts
- **9:00 am every day (Pakistan time):** for each hostel with rent due, "Rs X to collect,
  N late, M due today".
- **Plan ending:** 7, 3 and 1 days before the plan ends, and on the last day.
- **New Get access request:** sent to you as the platform admin.
- Each alert shows in the bell (with a red count) and, if push is on, on the phone.
- Owners choose which alerts they get and set quiet hours (default 10 pm to 8 am).
- On iPhone, owners are told to add the app to their Home Screen first. Apple only allows
  alerts that way (iOS 16.4 or newer).
- Alerts come in the language the app was in when push was turned on.

## What you need to do

### Step 1: Run the database update (2 minutes)
1. Go to <https://supabase.com/dashboard> → your project → **SQL Editor** → **New query**.
2. Paste everything from `supabase/migrations/0015_extra_charges_register_alerts.sql` and click
   **Run**. You should see "Success. No rows returned".

This only **adds** things. The Expo app keeps working. Extra charges are already part of the
rent amount it reads.

### Step 2: Make the push keys (once)
On your PC, in the `hostelry` folder, run:

```powershell
npx web-push generate-vapid-keys
```

It prints a **Public Key** and a **Private Key**. Keep this window open.

### Step 3: Add the send-push function
1. Supabase → **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Name it exactly: `send-push`
3. Delete the sample code and paste everything from `supabase/functions/send-push/index.ts`.
4. **Switch Verify JWT OFF** for this one. The database calls it with its own secret instead.
   Click **Deploy function**.
5. Go to **Edge Functions → Secrets** (or **Manage secrets**) and add these four:
   - `VAPID_PUBLIC_KEY` = the Public Key from step 2
   - `VAPID_PRIVATE_KEY` = the Private Key from step 2
   - `VAPID_SUBJECT` = `mailto:` followed by your email, for example `mailto:you@gmail.com`
   - `PUSH_SECRET` = any long random text you make up, for example 40 random letters and numbers.

### Step 4: Let the database call the function
1. Supabase → **Database** → **Extensions** → search **pg_net** → switch it **on**.
2. SQL Editor → New query. Put in your project ref (from your Supabase URL,
   `https://<ref>.supabase.co`) and the same `PUSH_SECRET`, then **Run**:

```sql
insert into push_config (function_url, secret)
values ('https://YOUR-REF.supabase.co/functions/v1/send-push', 'YOUR-PUSH_SECRET')
on conflict (id) do update set function_url = excluded.function_url, secret = excluded.secret;
```

### Step 5: Put the public key in the website
1. Netlify → your site → **Site configuration** → **Environment variables** → **Add a variable**.
   - Key: `VITE_VAPID_PUBLIC_KEY`
   - Value: the **Public** Key from step 2.
2. **Deploys** → **Trigger deploy** → **Deploy site**.
3. For your own PC, add the same line to your `.env` file. Never put the private key there.

### Step 6: Test it
1. Open the live site on your Android phone in Chrome. On iPhone, add it to the Home Screen
   first and open it from there. Then sign in.
2. Bell → **Alerts on this phone** → switch it on → tap **Allow**.
3. In the SQL Editor, run `select public.queue_daily_alerts();` (it makes today's alerts now),
   then wait up to 5 minutes. The alert should arrive on the phone.
4. Check: `select kind, created_at, pushed_at from notifications order by created_at desc limit 5;`
   `pushed_at` filled in means it was sent.

## What was tested here
- Unit tests:
  - extra charges: add, change, remove, and a paid month opening again;
  - hisaab numbers: rent, extras, guests, salaries kept apart, deposits at month end;
  - register: filters, CNIC format, missing details, Excel table.
- All migrations run twice in the local test database. 17 new checks pass:
  - extra charges and guest details save;
  - daily alerts are made once per day;
  - owners only see their own alerts and cannot create alerts themselves;
  - turning an alert type off stops it;
  - the admin gets an alert for each new Get access request;
  - push settings stay hidden from the app;
  - both schedules are created.
- Checked by hand in the preview, on a phone-sized screen:
  - the tenant page and the extra charges popup;
  - the hisaab in English and Urdu (the PDF is made and saved);
  - the register;
  - the bell page with alert settings;
  - the add-guest form.

## Not tested here
- Real push delivery. The send-push function runs only on Supabase and needs your keys, so
  test it with step 6.
- Printing on a real printer, and WhatsApp sharing on a real phone.
