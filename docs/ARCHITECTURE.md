# Architecture

```
Browser ─► Next.js app (Node)
            ├─ (site) pages + server actions     ── customer flows
            ├─ admin pages + server actions      ── RBAC, audit log
            ├─ /api/webhooks/{paystack,flutterwave}   raw-body signature check → verify → mark paid
            ├─ /api/cron/tick (5 min), /api/cron/daily ── jobs, re-verify, alerts, reconciliation
            └─ src/server
                ├─ catalog.ts        orchestrates adapters (parallel, 10 s timeout, 10-min cache) + prices every rate
                ├─ suppliers/        SupplierAdapter × {casa-rerri (DB), hotelbeds, ratehawk, tbo, demo-supplier}
                ├─ pricing.ts        pure: markup rules, VAT, service charge, FX, refunds, margin
                ├─ bookings/         drafts + hold, recheck, fulfilment jobs, cancellations, refunds
                ├─ payments/         PaymentGateway × {paystack, flutterwave}, idempotent mark-paid, reconciliation
                ├─ email/, pdf.ts    templates + outbox; voucher/invoice
                └─ db/               Drizzle schema → PostgreSQL
```

- A booking is paid **only** by `verifyAttempt()` after the gateway API confirms status, reference, currency and amount. Conditional UPDATEs make it idempotent across callback, webhook and cron.
- Prices are computed server-side at room selection, locked (including FX), rechecked before payment, and never changed without the guest re-confirming.
- Jobs use `FOR UPDATE SKIP LOCKED` so concurrent cron ticks never double-book a supplier.
