# Kilkari The Education Point

A full-stack school management app built with Next.js 16 and Neon Postgres. It includes:

- Dashboard with student, staff, dues and recent collection summaries
- Student directory with add/edit/delete, WhatsApp links, filters and Excel export
- Student profiles with overview, attendance calendar, fee ledger, receipts and timetable
- Fee management: fee structure, periodic due generation, tuition overrides, opening dues entry, fee collection with receipts/PDF, uniform and book billing, defaulters and reports
- Classes and sections management with inline editing and year-end promotion
- Weekly timetable with class/teacher views, slots, copy-to-section and printing
- Staff directory, salary ledger, salary payments, opening dues settlement and printable slips
- Attendance entry with bulk marking and WhatsApp absence messages
- Announcements with audience targeting and WhatsApp sharing
- School settings: profile, logo, academic year, grade scale, receipt numbering and WhatsApp templates
- Excel/CSV student import wizard
- Profile pages

## Backend

All data is stored in Neon Postgres using the `@neondatabase/serverless` driver. Connection strings live in `.env.local` (git-ignored).

```bash
npm install
npm run db:init   # create tables and seed the original school data
npm run dev       # http://localhost:3000
```

Use `npm run db:reset` to restore the seeded state.

The Neon project was provisioned through Claimable Neon (`muddy-fire-05799484`) and can be claimed with:

```bash
npx neon@latest claim accept muddy-fire-05799484
```

## Deploying to Vercel

1. Push the repository to GitHub and import it in Vercel. Next.js is detected automatically; default build settings work.
2. Add every variable from `.env.example` to the Vercel project (Production, Preview, and Development). Values are the same as `.env.local`, except `NEXT_PUBLIC_NEON_REALTIME_URL` must be the full `wss://...` URL rather than `$NEON_REALTIME_URL`.
3. If the production database has not been initialised yet, run `npm run db:init` locally with the production `DATABASE_URL`.
4. After deploying, sign in, then check `/api/health` for Postgres, storage, and realtime status.

The app is serverless-compatible as-is: Neon Postgres uses the HTTP driver, file uploads go to Neon Object Storage, and PDFs are generated in memory. Vercel caps request bodies at 4.5 MB, so logo uploads are limited to 4 MB.
