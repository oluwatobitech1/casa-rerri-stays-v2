# Casa Rerri Stays

Hotel booking platform for Casa Rerri: its own apartments, partner hotels and international supplier stays behind one search, paid with Paystack or Flutterwave, with an admin panel for operations, finance and support.

**Status:** feature-complete MVP, tested end-to-end against local gateway/supplier test doubles. Awaiting live credentials, photography and hosting. See **docs/COMPLETION-REPORT.md**.

## Stack
Next.js 15 (App Router, server actions) · React 19 · TypeScript · Tailwind CSS 4 · PostgreSQL + Drizzle ORM · argon2id · pdfkit · Vitest · Playwright.

## Run locally
```bash
npm ci
cp .env.example .env.local      # fill DATABASE_URL, APP_SECRET, DATA_ENCRYPTION_KEY, CRON_SECRET
npm run db:migrate
SEED_ADMIN_EMAIL=you@example.com SEED_ADMIN_PASSWORD='ChooseAStrong1' npm run db:seed
npm run dev                     # http://localhost:3000 — admin at /admin
```

| Script | |
|---|---|
| `npm run dev` / `build` / `start` | Develop / production build / serve |
| `npm run db:generate` / `db:migrate` / `db:seed` | Schema migrations and seed data |
| `npm test` | Unit tests |
| `bash tests/e2e/run.sh` | Full end-to-end suite (needs local Postgres and Chrome) |
| `npm run lint` / `typecheck` | Quality checks |

## Layout
```
src/app/(site)       public site, checkout, accounts
src/app/admin        admin panel (role-based)
src/app/api          webhooks, cron, PDFs, health
src/server           db, auth, pricing, catalog, suppliers/, payments/, bookings/, email/, pdf, jobs
src/components       UI
drizzle/             SQL migrations
tests/unit, tests/e2e
docs/                completion report, deployment, design system, architecture
```

## Key flows
Search → hotel → **Select room** (server prices it, holds it 20 min) → guest details → review (server rechecks price/availability) → gateway hosted checkout → callback **and** webhook both verify server-side → idempotent "mark paid" → supplier booking job → voucher + invoice emailed.
