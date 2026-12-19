# Deployment

One Next.js application (web + API + admin) and one PostgreSQL database. No Redis is required: jobs, rate limits and the 10-minute supplier search cache use Postgres.

## Recommended setup
| Piece | Recommendation |
|---|---|
| App | Vercel (Node runtime; `vercel.json` includes the two cron jobs) — or any Node 20+ host running `npm start` behind HTTPS |
| Database | Managed PostgreSQL 15+ with daily backups kept ≥30 days and point-in-time recovery (Neon, Supabase, RDS, DigitalOcean). Set `DATABASE_SSL=require` |
| Images | Cloudinary (`CLOUDINARY_*`) |
| Email | Resend or Postmark, sender domain verified (SPF, DKIM) |
| Errors/uptime | Vercel/host logs plus an uptime monitor on `/api/health`; add Sentry if wanted (not bundled) |

## First deploy (staging)
1. Create the database; set every **required** variable from `.env.example` with `NEXT_PUBLIC_APP_ENV=staging`. `NEXT_PUBLIC_*` values are inlined at build time, so set them before building.
2. `npm ci && npm run db:migrate && npm run build`.
3. Seed once: `SEED_ADMIN_EMAIL=… SEED_ADMIN_PASSWORD=… npm run db:seed` (demonstration properties + first super admin). Change the password after first sign-in.
4. Register webhooks in each gateway dashboard: `https://<domain>/api/webhooks/paystack` and `https://<domain>/api/webhooks/flutterwave`; set the Flutterwave secret hash to `FLUTTERWAVE_SECRET_HASH`.
5. Cron (built into `vercel.json`, otherwise any scheduler):
   - every 5 min: `GET /api/cron/tick` — jobs, payment re-verification, alerts, housekeeping.
     Vercel's Hobby plan only allows daily crons, so `vercel.json` schedules the daily job only.
     Trigger the tick from an external scheduler (e.g. cron-job.org) every 5 minutes with the header
     `Authorization: Bearer <CRON_SECRET>`, or move it back into `vercel.json` on the Pro plan.
   - daily 01:30 UTC: `GET /api/cron/daily` — reconciliation of yesterday's transactions
   Both need `Authorization: Bearer $CRON_SECRET`.
6. Smoke test: `/api/health` returns `{"ok":true}`; run a test-mode booking on each gateway.

## Going live (only with the owner's written approval)
1. Replace test keys with live keys in the **production** environment only. Never reuse production keys elsewhere.
2. Remove or deactivate demonstration properties in Admin → Properties (demo listings cannot be paid with live keys — the app blocks it).
3. Keep `MOCK_SUPPLIER_ENABLED=false` (ignored in production anyway).
4. Set `LEGAL_TEXT_APPROVED=true` once policies are approved.
5. Confirm markup, service charge, VAT and FX in Admin → Revenue; set contact details and WhatsApp in Admin → Site content.
6. Run a live ₦100 payment on each gateway and refund it (PRD Day 15).

## Operations
- Netlify secret scanning: `netlify.toml` excludes only the database TLS mode (`DATABASE_SSL`) and the public Next.js environment and site URL (`NEXT_PUBLIC_APP_ENV`, `NEXT_PUBLIC_SITE_URL`). These settings are not credentials and can appear in build output. Keep database connection strings, keys, and other credentials marked as secrets and out of the exclusions.
- Migrations: `npm run db:migrate` on every deploy (idempotent).
- Backups: rely on the managed provider's daily snapshots (≥30 days) and test a restore before launch.
- Security headers (HSTS, frame denial, nosniff, referrer policy) are set in `next.config.ts`. HTTPS is provided by the host.
