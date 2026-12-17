# Day 1 — technical summary

## Done
- **Project foundation**: Next.js 15 + React 19 + TypeScript strict + Tailwind 4; ESLint; `.env.example` with public/secret split; `.gitignore`; GitHub Actions CI (lint, typecheck, build); Git repository initialised on `main`.
- **Design system**: colour, type, radius, shadow and layout tokens in one place; 30+ reusable components; living style guide at `/design-system` (see `DESIGN-SYSTEM.md`).
- **Navigation**: sticky header with active states, full-height mobile menu, NGN/USD switch, footer with quick links, support, policies and social placeholders.
- **Homepage**: hero with working search (autocomplete, date validation, rooms/adults/children with ages), featured stays, destinations, why-book, CTA, footer.
- **Search results**: summary + modify search, filters (price, stars, guest rating, meal plan, facilities, location, free cancellation) as sidebar on desktop and full-screen sheet on mobile, four sort orders, loading / empty / error states, source badges for Casa Rerri vs partner vs supplier inventory.
- **Hotel details**: gallery (mosaic desktop / swipe mobile), description, facilities, rooms with bed type, occupancy, size, meal plan, refundable vs non-refundable rates, verbatim cancellation policy, nightly breakdown, totals, Select room; sticky stay panel; house policies.
- **Checkout**: progress steps, booking summary, lead guest + additional guests + special requests with validation, cancellation policy before payment, price breakdown (room rate, VAT, service charge, total, currency), Paystack/Flutterwave choice with recommended gateway, secure-payment messaging. Submitting validates and states plainly that payment isn’t connected.
- **Architecture**: normalised domain model; `SupplierAdapter` contract with orchestrator (parallel, 10 s timeout); stubs for Casa Rerri DB, Hotelbeds, RateHawk, TBO; `PaymentGateway` contract with Paystack/Flutterwave stubs; payment acceptance rule; booking/payment reference generators; pricing engine.
- **All 12 routes exist**; unbuilt ones state what they’ll do and when, without simulating functionality.
- **Checked**: production build passes, lint and typecheck clean; pages screenshotted at 1440px and 390px with no horizontal overflow and no console errors.

## Not done / honest gaps
- **No live staging URL on a real host yet** — needs the team’s Vercel (or other) account connected to the repo. A static design-review preview was published instead.
- **No photography** — the build environment couldn’t fetch stock photos. Every image slot is a labelled tonal placeholder; drop in Casa Rerri photos via `PhotoRef.src`.
- Backend, database, Redis, auth, suppliers, payments and email are **not connected** (by schedule).
- Prices, ratings, reviews, tax/service-charge levels and FX are **sample values**.

## Decisions taken (easy to reverse)
- `/booking` is the guest “find your booking” page (FR-4.7); guest details live on `/checkout`, as in the brief’s checkout wireframe.
- “Recommended” sort puts Casa Rerri’s own inventory first, then guest rating.
- Native date inputs for check-in/out (most reliable on Android/iOS); a custom range calendar can follow on Day 2–3 if preferred.

## For Day 2 review
Open `/design-system` → “Day 2 review” for the four pages; check each on desktop and phone.
