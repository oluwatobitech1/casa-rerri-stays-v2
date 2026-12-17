#!/usr/bin/env bash
# End-to-end suite: fresh test DB → migrate → seed → production server with the
# LOCAL gateway test double → Playwright scenarios.
set -euo pipefail
cd "$(dirname "$0")/../.."
export E2E_DATABASE_URL=${E2E_DATABASE_URL:-postgresql://crs:crs@localhost:5432/casa_rerri_test}
psql "${E2E_DATABASE_URL%/*}/postgres" -q -c "drop database if exists casa_rerri_test with (force)" -c "create database casa_rerri_test"
DATABASE_URL=$E2E_DATABASE_URL npx tsx scripts/migrate.ts
DATABASE_URL=$E2E_DATABASE_URL SEED_ADMIN_EMAIL=admin@casarerri.test SEED_ADMIN_PASSWORD='LocalAdmin2026!' SEED_DEMO_STAFF=true npx tsx scripts/seed.ts

export DATABASE_URL=$E2E_DATABASE_URL
export PAYSTACK_SECRET_KEY=sk_test_stub_key PAYSTACK_API_BASE=http://localhost:4010/paystack
export FLUTTERWAVE_SECRET_KEY=FLWSECK_TEST-stub FLUTTERWAVE_SECRET_HASH=stub-secret-hash FLUTTERWAVE_API_BASE=http://localhost:4010/flutterwave
export MOCK_SUPPLIER_ENABLED=true ADMIN_ALERT_EMAIL=ops@casarerri.test CRON_SECRET=dev-cron-secret EMAIL_PROVIDER=none
npx next start -p 3000 > /tmp/e2e-server.log 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null || true' EXIT
for i in $(seq 1 60); do curl -sf http://localhost:3000/api/health >/dev/null && break; sleep 1; done
python3 tests/e2e/run.py
