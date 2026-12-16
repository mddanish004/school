# VidyaManage Clone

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
