# Casa Rerri Stays — completion report (16 Dec 2026)

**Statuses:** COMPLETED AND TESTED · IMPLEMENTED BUT AWAITING CREDENTIALS · BLOCKED BY EXTERNAL APPROVAL · NOT COMPLETED.
"Tested" means covered by the automated suites below, run against a production build and a real PostgreSQL 16 database. Payment and supplier HTTP calls were tested against **local test doubles** that reproduce the gateways' published APIs — not against the live services.

## Test results
| Suite | Result |
|---|---|
| Unit (Vitest) — pricing, markups, FX, refunds, payment acceptance, references, webhook signatures, payload masking, supplier normalisation, search validation | **34 / 34 passed** |
| End-to-end (Playwright, `bash tests/e2e/run.sh`) — 18 scenarios below | **18 / 18 passed** |
| Type-check, lint, production build | Clean |

E2E scenarios: search/filters/sort/empty/validation · full NGN journey (search → room → guest → review → Paystack → server verify → confirmation → voucher + invoice PDFs → emails → guest lookup) · declined payment then retry on the other gateway with a new reference · USD booking via Flutterwave on a supplier rate · browser closed after paying (webhook completes the booking), duplicate webhook ignored, forged webhooks rejected (401) · under-payment and wrong currency → `amount_mismatch`, never paid · supplier failure after payment → 3 retries → admin alert → automatic full refund · price change at recheck must be re-confirmed · 20-minute room hold blocks the last room · cancellation → refund preview → ops approval → finance approval → refund webhook → refunded · admin creates property, room, rate, availability and activates it · admin bookings, reconciliation, FX change, audit log · partner application (bank details encrypted) → approval → draft property · RBAC for support and finance · register → verify email → logout → login → reset password, earlier guest bookings attached · contact ticket + configurable WhatsApp · internal link crawl, sitemap, robots, health, security headers · no horizontal overflow at 390, 768 and 1440 px.

## 1. Pages — COMPLETED AND TESTED
Homepage · search (hero + modify) · search results · hotel details with room selection · guest information (`/checkout/[ref]`) · booking summary + checkout (`/checkout/[ref]/review`) · payment processing (`/payment/status`) · payment callback (`/payment/callback`) · booking confirmation · booking lookup (`/booking`) · booking details · cancellation request · login · registration · email verification · forgot/reset password · profile · my bookings (upcoming/completed/cancelled) · about · contact · privacy · terms · cancellation and refund policy · list your property (partners) · 404. Admin: dashboard, bookings, booking detail, payments/refunds/reconciliation, properties (list/new/edit), revenue, site content, partners, support, emails, staff, audit log.

## 2. Placeholders — COMPLETED, with two honest exceptions
All Day 1 "planned" placeholder pages, sample-data notices and the dev design-system page are gone. Remaining by design:
- **Photography:** no Casa Rerri photos were available and this environment can't download stock images. Every image renders through one component as a composed tonal frame; uploading in Admin → Properties / Site content replaces it. *Needs Casa Rerri photos.*
- **Demonstration inventory:** the 6 seeded properties and the mock international supplier are labelled "Demonstration" everywhere (cards, hotel page, banner, voucher, invoice). They can only be paid with test keys — the app refuses live keys for demo listings.
- **Legal text:** terms, privacy and refund policies are drafted from the PRD rules and show "awaiting final review by Casa Rerri’s legal adviser" until `LEGAL_TEXT_APPROVED=true`.

## 3. Features
| Feature | Status |
|---|---|
| Search with validation (past dates, ≥1 night, ≤30 nights, ≤5 rooms, adults ≥ rooms, child ages), URL state | COMPLETED AND TESTED |
| Results: photos, stars, guest rating, facilities, meal plan, cancellation, total price; 4 sorts; 7 filters; loading/empty/error | COMPLETED AND TESTED |
| Hotel details, room types, beds, occupancy, availability, refundable/non-refundable, verbatim policy, nightly breakdown | COMPLETED AND TESTED |
| 20-minute hold, server price + availability recheck, explicit re-confirmation of changed prices | COMPLETED AND TESTED |
| References `CRS-YYMMDD-XXXXX`, status lifecycle with timeline, guest checkout, lookup by ref + email | COMPLETED AND TESTED |
| Server-side pricing: global/supplier/destination markup, VAT, service charge (fixed/% , refundable flag), NGN/USD, daily FX, currency locked at room selection, net cost, gateway fee, margin | COMPLETED AND TESTED |
| Customer accounts: argon2id passwords, DB sessions (httpOnly, SameSite), verification, 30-min reset links, profile, booking history | COMPLETED AND TESTED |
| Voucher + invoice PDFs; 8 transactional email templates + admin alerts; outbox | COMPLETED AND TESTED (generation); delivery AWAITING CREDENTIALS |
| WhatsApp click-to-chat with booking reference, configurable contacts | COMPLETED AND TESTED |
| Admin with RBAC (super admin, operations, finance, support), audit log of every action | COMPLETED AND TESTED |
| Partner registration (AES-256-GCM bank details), approval/rejection, draft property | COMPLETED AND TESTED |
| SEO: titles, descriptions, Open Graph, canonicals, sitemap (excludes demo listings), robots, Hotel JSON-LD, server rendering | COMPLETED (not measured against LCP targets — needs real hosting + photos) |
| Security: rate limits (login, reset, lookup, contact, partner, drafts), CSRF via Server Actions' origin check, security headers, constant-time signature checks, masked gateway payloads, no card data stored | COMPLETED AND TESTED where listed above |

## 4. Integrations
| Integration | Status |
|---|---|
| Paystack: initialise, hosted checkout, verify, HMAC-SHA512 webhooks, refunds, transaction list for reconciliation | IMPLEMENTED BUT AWAITING CREDENTIALS (logic tested against local double) |
| Flutterwave **v3**: initialise, hosted checkout, verify by reference, `verif-hash` webhooks, refunds, transaction list | IMPLEMENTED BUT AWAITING CREDENTIALS. If the Casa Rerri dashboard shows **v4** keys, the client must be adapted (OAuth + HMAC-SHA256 signature) — about a day's work |
| Casa Rerri own/partner inventory adapter (PostgreSQL) | COMPLETED AND TESTED |
| Hotelbeds adapter (search, hotel, checkrates, book, get, cancel; signature auth; normalisation) | IMPLEMENTED BUT AWAITING CREDENTIALS — normalisation unit-tested on the documented response shape; never called live |
| RateHawk (ETG v3) and TBO adapters | IMPLEMENTED BUT AWAITING CREDENTIALS — built to published references, **not exercised at all**; expect fixes during sandbox certification |
| Supplier call logging (raw request/response), retries, 10 s timeout, 10-min search cache | COMPLETED AND TESTED |
| Email delivery via Resend or Postmark | IMPLEMENTED BUT AWAITING CREDENTIALS |
| Cloudinary image upload (local disk fallback outside production) | IMPLEMENTED BUT AWAITING CREDENTIALS (local fallback tested) |

## 5. Database and backend
PostgreSQL schema with 22 tables + invoice sequence, one migration (`drizzle/0000_init.sql`), idempotent seed. Backend lives inside the Next.js app (server actions + route handlers) — a decision taken because the PRD left NestJS vs Laravel open; supplier, payment and pricing modules are framework-free TypeScript and can move to a separate service. Jobs, rate limits and caching use Postgres (no Redis needed at launch volume).

## 6. External dependencies still required
1. Paystack and Flutterwave business accounts with **test** keys for staging, then live keys + owner approval. Confirm Flutterwave v3 vs v4.
2. Sandbox access from Hotelbeds, RateHawk or TBO (plus destination/region code mapping). — BLOCKED BY EXTERNAL APPROVAL
3. Email provider account and verified sending domain.
4. Cloudinary account.
5. Casa Rerri photography, final property data and rates for its own apartments.
6. Legal approval of the three policies.
7. Business decisions: markup %, service charge and whether it is refundable, launch currencies, support contacts/WhatsApp number, social links.

## 7. Environment variables still required
`APP_SECRET`, `DATA_ENCRYPTION_KEY`, `CRON_SECRET`, `DATABASE_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_APP_ENV`, `PAYSTACK_SECRET_KEY`, `FLUTTERWAVE_SECRET_KEY`, `FLUTTERWAVE_SECRET_HASH`, `EMAIL_PROVIDER`, `EMAIL_API_KEY`, `EMAIL_FROM`, `ADMIN_ALERT_EMAIL`, `CLOUDINARY_*`, one supplier's credentials and code map. See `.env.example`.

## 8. Deployment status — NOT COMPLETED (blocked on accounts)
Not deployed: there is no hosting account, domain or production database available from this environment. The app is production-built and documented (`docs/DEPLOYMENT.md`, `vercel.json` with crons). SSL, domain and backups come from the chosen host and managed database.

## 9. Not done / known limits
- No load test of 50 concurrent searches and no LCP measurement (needs real hosting).
- No Sentry wiring (host logs + `/api/health` only).
- Saved travellers (FR-7.4, P1) and promo codes (P1) not built; booking modification is Stage 2 (out of scope).
- The admin "add room type" panel collapses after saving; the new room appears expanded, so this is cosmetic.
