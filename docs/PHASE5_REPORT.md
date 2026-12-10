# Phase 5 report: tenants, beds and receipts

## What is new

| Feature | Where |
| --- | --- |
| **Bed map.** Every bed is a coloured tile: green paid, amber due or part paid, red late, blue guest, dashed grey empty. Tap an empty bed to add a tenant there. Tap a person to open their page. | Rooms |
| **Add tenant in 3 steps.** 1 person (name, phone, CNIC, father, guardian, institute), 2 room, bed, joining date and rent, 3 money (security deposit, months of rent paid now, paid by, TID, reminder language). Shows "Take now". | Tenants → Add |
| **Tenant details.** Photo, CNIC front and back pictures, father's name, guardian phone, institute, home address, emergency contact. Pictures are made smaller before upload and kept private. | Tenant page → Personal details |
| **Security deposit.** Each tenant has a deposit record (received, taken from, given back). The Dashboard shows **Deposits held** below the two rent cards. | Tenant page, Dashboard |
| **Numbered receipts.** Numbers like `ALH-2026-0001`, counted per organization by the database, so they never repeat. A receipt opens automatically after every payment, after adding a tenant with money, and at checkout. Printed in the tenant's language (English or Urdu). | Everywhere money is taken |
| **Send receipt.** "Send on WhatsApp" shares the picture straight into WhatsApp on phones. On computers it opens WhatsApp with a link. Also: save image, save PDF, copy link. | Receipt popup |
| **Public receipt page.** `/r/<long secret code>` opens without a login and shows only that receipt. | Link in the WhatsApp message |
| **Checkout.** "Mark as left" now opens checkout: unpaid rent (filled in), electricity, damages, other. Shows what comes out of the deposit and what to give back (or what is still owed). Unpaid rent paid from the deposit is marked as collected. Then a checkout slip opens to send. | Tenant page → Mark as left |
| **Import and export.** Download a template, fill it in Excel, save as CSV, choose the file. Every line is checked first (room exists, bed free, rent, date, phone, CNIC); bad lines are listed and skipped. Export downloads one CSV per list (tenants, rent, deposits, rooms, guests, expenses, staff, salaries). | Settings → Import and export |

## What you must do: run 2 database updates

The app keeps working before you run these (receipts and deposits simply stay off), but you need them for Phase 5.

1. Open https://supabase.com/dashboard and choose your Hostelry project.
2. Left menu → **SQL Editor** → **New query**.
3. If you have **not** run `0009_rent_collection.sql` yet: open that file from `supabase/migrations/` in Notepad, copy everything, paste it in the editor, click **Run**. Wait for "Success".
4. New query again. Open `supabase/migrations/0010_tenants_deposits_receipts.sql`, copy everything, paste, click **Run**. Wait for "Success".

Both are safe to run twice and only add new things. The Expo app keeps working.

## Checks

- `npm run build` passes
- 99 unit tests pass (new: bed colour, deposit maths, checkout maths, advance months, CSV, import checks)
- 80 database tests pass (new for 0010: deposit rules, receipt numbering per organization, no direct insert, other hostels blocked, public link works, logged-out visitors cannot list receipts)
- Tried in the browser: public receipt page (wrong link), receipt card in English and Urdu, image and PDF export (PDF about 50 KB), bed map tiles and legend, 3-step add on a phone screen

Not tried with a real login (I don't use your password): saving a tenant, uploading pictures, checkout and import against your live data. Please try one full round after running 0010.
