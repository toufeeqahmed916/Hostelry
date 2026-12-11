# Hostelry

Hostel / PG management for Pakistan: rooms and beds, tenants, monthly rent with partial
payments and carry-forward, deposits, branded WhatsApp receipts, guests, staff salaries and
advances (peshgi), expenses, monthly hisaab, Hotel Eye register, push alerts, vacancy and
health cards. Each client gets a branded app (name, logo, colour, own link) and installs it
on their phone (PWA). English and Urdu.

The same Supabase backend is shared with the older Expo app, so every database change is
additive (see `supabase/migrations/README.md`).

## Stack

React 18, Vite, TypeScript, Tailwind, TanStack Query, react-i18next, vite-plugin-pwa,
Supabase (Postgres, Auth, Row Level Security, Storage, Edge Functions, pg_cron), Vercel (Netlify config also included).

## Run on your PC

```bash
npm install
cp .env.example .env     # fill in the Supabase URL and anon key
npm run dev              # http://localhost:5173
```

## Checks

```bash
npm test          # unit tests (rent maths, hisaab, register, growth, validation, i18n)
npm run test:db   # runs every migration twice in a local test database (nothing sent online)
npm run build     # must pass before every commit
```

## Folders

| Folder | What is in it |
| --- | --- |
| `src/pages` | Screens, one folder per area |
| `src/domain` | Business rules as pure functions, with tests |
| `src/lib` | All Supabase calls (pages never call Supabase directly) |
| `src/components` | Shared layout and UI pieces |
| `src/i18n` | English and Urdu text |
| `supabase/migrations` | Database changes, numbered, run by the owner |
| `supabase/functions` | Edge Functions: `approve-access`, `send-push` |
| `docs` | `ROADMAP.md` (what is done) and `SETUP.md` (one-time owner steps) |

## Going live

Follow `docs/SETUP.md` from top to bottom.
