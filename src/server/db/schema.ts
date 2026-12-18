/**
 * Database schema (PRD "Core data model"). PostgreSQL via Drizzle ORM.
 * Change it here, then `npm run db:generate` to write a migration.
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgSequence,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const money = (name: string) => numeric(name, { precision: 14, scale: 2, mode: "number" });
const created = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updated = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const roleEnum = pgEnum("role", ["customer", "super_admin", "operations", "finance", "support"]);
export const bookingStatusEnum = pgEnum("booking_status", [
  "draft",
  "awaiting_payment",
  "paid",
  "confirmed",
  "completed",
  "failed",
  "cancellation_requested",
  "cancelled",
  "refunded",
]);
export const paymentStatusEnum = pgEnum("payment_status", [
  "pending",
  "success",
  "failed",
  "expired",
  "amount_mismatch",
  "refund_pending",
  "refunded",
  "partially_refunded",
]);
export const gatewayEnum = pgEnum("gateway", ["paystack", "flutterwave"]);
export const currencyEnum = pgEnum("currency", ["NGN", "USD"]);

export const invoiceSeq = pgSequence("invoice_seq", { startWith: 1001 });

/* ── People ─────────────────────────────────────────────── */

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    phone: text("phone"),
    nationality: text("nationality"),
    preferredCurrency: currencyEnum("preferred_currency").notNull().default("NGN"),
    role: roleEnum("role").notNull().default("customer"),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    consentAt: timestamp("consent_at", { withTimezone: true }),
    disabledAt: timestamp("disabled_at", { withTimezone: true }),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [uniqueIndex("users_email_uq").on(sql`lower(${t.email})`)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(), // sha256 of the cookie token
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ip: text("ip"),
    userAgent: text("user_agent"),
    createdAt: created(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const authTokens = pgTable("auth_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  type: text("type", { enum: ["verify_email", "reset_password"] }).notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: created(),
});

export const partners = pgTable("partners", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessName: text("business_name").notNull(),
  cacNumber: text("cac_number").notNull(),
  contactName: text("contact_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  address: text("address").notNull(),
  /** AES-256-GCM ciphertext (PRD: encrypted partner bank details). */
  bankDetailsEnc: text("bank_details_enc").notNull(),
  propertyName: text("property_name").notNull(),
  propertyCity: text("property_city").notNull(),
  propertyDescription: text("property_description").notNull(),
  roomCount: integer("room_count").notNull(),
  status: text("status", { enum: ["pending", "approved", "rejected"] }).notNull().default("pending"),
  reviewNote: text("review_note"),
  reviewedBy: uuid("reviewed_by").references(() => users.id),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  propertyId: uuid("property_id"),
  createdAt: created(),
});

/* ── Inventory ──────────────────────────────────────────── */

export const destinations = pgTable("destinations", {
  id: text("id").primaryKey(), // slug
  name: text("name").notNull(),
  country: text("country").notNull(),
  blurb: text("blurb").notNull(),
  imageUrl: text("image_url"),
  tone: text("tone").notNull().default("dusk"),
  featured: boolean("featured").notNull().default(true),
  sort: integer("sort").notNull().default(0),
});

export const properties = pgTable(
  "properties",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    type: text("type").notNull(),
    source: text("source", { enum: ["casa-rerri", "partner"] }).notNull().default("casa-rerri"),
    partnerId: uuid("partner_id").references(() => partners.id),
    status: text("status", { enum: ["draft", "active", "inactive"] }).notNull().default("draft"),
    stars: integer("stars").notNull().default(0),
    destinationId: text("destination_id").references(() => destinations.id),
    area: text("area").notNull(),
    city: text("city").notNull(),
    country: text("country").notNull(),
    address: text("address").notNull(),
    summary: text("summary").notNull(),
    description: text("description").notNull(),
    facilities: jsonb("facilities").$type<string[]>().notNull().default([]),
    checkInFrom: text("check_in_from").notNull().default("14:00"),
    checkOutUntil: text("check_out_until").notNull().default("12:00"),
    featured: boolean("featured").notNull().default(false),
    /** Demonstration listing: shown labelled, bookable only with test-mode payments. */
    isDemo: boolean("is_demo").notNull().default(false),
    guestRating: numeric("guest_rating", { precision: 3, scale: 1, mode: "number" }),
    guestRatingCount: integer("guest_rating_count"),
    guestRatingProvider: text("guest_rating_provider"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("properties_city_idx").on(t.city), index("properties_status_idx").on(t.status)],
);

export const propertyImages = pgTable("property_images", {
  id: uuid("id").primaryKey().defaultRandom(),
  propertyId: uuid("property_id")
    .notNull()
    .references(() => properties.id, { onDelete: "cascade" }),
  url: text("url"),
  alt: text("alt").notNull(),
  tone: text("tone").notNull().default("linen"),
  sort: integer("sort").notNull().default(0),
  createdAt: created(),
});

export const roomTypes = pgTable("room_types", {
  id: uuid("id").primaryKey().defaultRandom(),
  propertyId: uuid("property_id")
    .notNull()
    .references(() => properties.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  bed: text("bed").notNull(),
  sizeSqm: integer("size_sqm"),
  maxAdults: integer("max_adults").notNull(),
  maxChildren: integer("max_children").notNull().default(0),
  highlights: jsonb("highlights").$type<string[]>().notNull().default([]),
  imageUrl: text("image_url"),
  tone: text("tone").notNull().default("linen"),
  /** Default rooms available per night when no calendar row exists. */
  defaultAllotment: integer("default_allotment").notNull().default(3),
  active: boolean("active").notNull().default(true),
  sort: integer("sort").notNull().default(0),
});

export const ratePlans = pgTable("rate_plans", {
  id: uuid("id").primaryKey().defaultRandom(),
  roomTypeId: uuid("room_type_id")
    .notNull()
    .references(() => roomTypes.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  board: text("board", { enum: ["room-only", "breakfast", "half-board", "full-board", "all-inclusive"] }).notNull(),
  refundable: boolean("refundable").notNull(),
  /** Free cancellation until N days before check-in (refundable rates). */
  freeCancelDays: integer("free_cancel_days").notNull().default(3),
  /** Net nightly price per room (before markup). */
  netPrice: money("net_price").notNull(),
  currency: currencyEnum("currency").notNull().default("NGN"),
  active: boolean("active").notNull().default(true),
});

export const availability = pgTable(
  "availability",
  {
    roomTypeId: uuid("room_type_id")
      .notNull()
      .references(() => roomTypes.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    allotment: integer("allotment").notNull(),
    /** Optional multiplier-free override of the net nightly price for this date. */
    priceOverride: money("price_override"),
    closed: boolean("closed").notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.roomTypeId, t.date] })],
);

/* ── Revenue settings ───────────────────────────────────── */

export const markupRules = pgTable("markup_rules", {
  id: uuid("id").primaryKey().defaultRandom(),
  scope: text("scope", { enum: ["global", "supplier", "destination"] }).notNull(),
  scopeKey: text("scope_key"), // supplier id or destination id
  percent: numeric("percent", { precision: 6, scale: 2, mode: "number" }).notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: created(),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: updated(),
  updatedBy: uuid("updated_by"),
});

/* ── Bookings ───────────────────────────────────────────── */

export interface PolicyRule {
  until?: string;
  penaltyFraction: number;
  text: string;
}

export const bookings = pgTable(
  "bookings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reference: text("reference").notNull().unique(),
    userId: uuid("user_id").references(() => users.id),
    status: bookingStatusEnum("status").notNull().default("draft"),
    holdExpiresAt: timestamp("hold_expires_at", { withTimezone: true }).notNull(),
    // stay
    source: text("source").notNull(),
    propertyId: uuid("property_id").references(() => properties.id),
    supplierHotelId: text("supplier_hotel_id").notNull(),
    propertySnapshot: jsonb("property_snapshot").$type<{ name: string; address: string; city: string; country: string; stars: number; slug: string; checkInFrom: string; checkOutUntil: string; imageUrl?: string | null; tone?: string }>().notNull(),
    rateKey: text("rate_key").notNull(),
    roomTypeId: uuid("room_type_id"),
    roomName: text("room_name").notNull(),
    bed: text("bed").notNull(),
    board: text("board").notNull(),
    rooms: integer("rooms").notNull(),
    adults: integer("adults").notNull(),
    children: integer("children").notNull().default(0),
    childAges: jsonb("child_ages").$type<number[]>().notNull().default([]),
    checkIn: date("check_in").notNull(),
    checkOut: date("check_out").notNull(),
    nights: integer("nights").notNull(),
    refundable: boolean("refundable").notNull(),
    cancellationPolicy: jsonb("cancellation_policy").$type<PolicyRule[]>().notNull(),
    // guest
    guestEmail: text("guest_email"),
    guestFirstName: text("guest_first_name"),
    guestLastName: text("guest_last_name"),
    guestPhone: text("guest_phone"),
    guestNationality: text("guest_nationality"),
    additionalGuests: jsonb("additional_guests").$type<string[]>().notNull().default([]),
    specialRequests: text("special_requests"),
    // money (charge currency)
    currency: currencyEnum("currency").notNull(),
    fxRate: numeric("fx_rate", { precision: 12, scale: 4, mode: "number" }).notNull(), // NGN per USD at lock time
    netCost: money("net_cost").notNull(),
    netCurrency: text("net_currency").notNull(),
    markup: money("markup").notNull(),
    roomTotal: money("room_total").notNull(),
    /** Member discount (first booking with an account). Taxes are on the discounted price. */
    discountPercent: numeric("discount_percent", { precision: 5, scale: 2, mode: "number" }).notNull().default(0),
    discount: money("discount").notNull().default(0),
    taxes: money("taxes").notNull(),
    serviceCharge: money("service_charge").notNull(),
    total: money("total").notNull(),
    nightly: jsonb("nightly").$type<{ date: string; amount: number }[]>().notNull(),
    gatewayFee: money("gateway_fee"),
    margin: money("margin"),
    priceConfirmedAt: timestamp("price_confirmed_at", { withTimezone: true }),
    // fulfilment
    supplierRef: text("supplier_ref"),
    hotelConfirmation: text("hotel_confirmation"),
    supplierAttempts: integer("supplier_attempts").notNull().default(0),
    invoiceNumber: text("invoice_number").unique(),
    isDemo: boolean("is_demo").notNull().default(false),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    alertedAt: timestamp("alerted_at", { withTimezone: true }),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [
    index("bookings_status_idx").on(t.status),
    index("bookings_user_idx").on(t.userId),
    index("bookings_email_idx").on(sql`lower(${t.guestEmail})`),
  ],
);

export const bookingEvents = pgTable(
  "booking_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    type: text("type").notNull(), // status | payment | supplier | email | admin | note
    message: text("message").notNull(),
    data: jsonb("data"),
    actorId: uuid("actor_id"),
    createdAt: created(),
  },
  (t) => [index("booking_events_booking_idx").on(t.bookingId)],
);

export const paymentAttempts = pgTable(
  "payment_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id),
    gateway: gatewayEnum("gateway").notNull(),
    reference: text("reference").notNull().unique(), // CRSPAY-<ref>-<n>
    attempt: integer("attempt").notNull(),
    gatewayTxnId: text("gateway_txn_id"),
    amount: money("amount").notNull(),
    currency: currencyEnum("currency").notNull(),
    amountPaid: money("amount_paid"),
    fee: money("fee"),
    status: paymentStatusEnum("status").notNull().default("pending"),
    checkoutUrl: text("checkout_url"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    settledAmount: money("settled_amount"),
    settlementDate: date("settlement_date"),
    reconciledAt: timestamp("reconciled_at", { withTimezone: true }),
    lastError: text("last_error"),
    createdAt: created(),
  },
  (t) => [index("payment_attempts_booking_idx").on(t.bookingId), index("payment_attempts_status_idx").on(t.status)],
);

/** Append-only log of every gateway event (webhooks, verify results). */
export const paymentEvents = pgTable("payment_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  gateway: gatewayEnum("gateway").notNull(),
  source: text("source", { enum: ["webhook", "callback", "job", "admin"] }).notNull(),
  eventType: text("event_type").notNull(),
  reference: text("reference"),
  dedupeKey: text("dedupe_key").unique(),
  signatureValid: boolean("signature_valid").notNull(),
  payload: jsonb("payload"),
  outcome: text("outcome"),
  createdAt: created(),
});

export const refunds = pgTable("refunds", {
  id: uuid("id").primaryKey().defaultRandom(),
  bookingId: uuid("booking_id")
    .notNull()
    .references(() => bookings.id),
  paymentAttemptId: uuid("payment_attempt_id")
    .notNull()
    .references(() => paymentAttempts.id),
  amount: money("amount").notNull(),
  currency: currencyEnum("currency").notNull(),
  status: text("status", { enum: ["pending_approval", "pending", "processed", "failed", "rejected"] }).notNull(),
  reason: text("reason").notNull(),
  gatewayRefundId: text("gateway_refund_id"),
  requestedBy: uuid("requested_by"),
  approvedBy: uuid("approved_by"),
  lastError: text("last_error"),
  createdAt: created(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
});

export const cancellationRequests = pgTable("cancellation_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  bookingId: uuid("booking_id")
    .notNull()
    .references(() => bookings.id),
  reason: text("reason"),
  penalty: money("penalty").notNull(),
  refundAmount: money("refund_amount").notNull(),
  status: text("status", { enum: ["pending", "approved", "rejected"] }).notNull().default("pending"),
  decidedBy: uuid("decided_by"),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  decisionNote: text("decision_note"),
  createdAt: created(),
});

/* ── Operations ─────────────────────────────────────────── */

export const supplierCalls = pgTable(
  "supplier_calls",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    source: text("source").notNull(),
    operation: text("operation").notNull(),
    bookingId: uuid("booking_id"),
    request: jsonb("request"),
    response: text("response"),
    ok: boolean("ok").notNull(),
    error: text("error"),
    durationMs: integer("duration_ms").notNull(),
    createdAt: created(),
  },
  (t) => [index("supplier_calls_booking_idx").on(t.bookingId)],
);

export const searchCache = pgTable("search_cache", {
  key: text("key").primaryKey(),
  payload: jsonb("payload").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const jobs = pgTable(
  "jobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: text("type").notNull(),
    payload: jsonb("payload").notNull(),
    runAt: timestamp("run_at", { withTimezone: true }).notNull().defaultNow(),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(3),
    status: text("status", { enum: ["queued", "running", "done", "failed"] }).notNull().default("queued"),
    lastError: text("last_error"),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    createdAt: created(),
  },
  (t) => [index("jobs_due_idx").on(t.status, t.runAt)],
);

export const emailOutbox = pgTable("email_outbox", {
  id: uuid("id").primaryKey().defaultRandom(),
  to: text("to").notNull(),
  subject: text("subject").notNull(),
  template: text("template").notNull(),
  html: text("html").notNull(),
  text: text("text").notNull(),
  attachments: jsonb("attachments").$type<string[]>().notNull().default([]),
  bookingId: uuid("booking_id"),
  status: text("status", { enum: ["queued", "sent", "failed", "not_configured"] }).notNull().default("queued"),
  provider: text("provider"),
  providerId: text("provider_id"),
  error: text("error"),
  createdAt: created(),
  sentAt: timestamp("sent_at", { withTimezone: true }),
});

export const supportTickets = pgTable("support_tickets", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  bookingReference: text("booking_reference"),
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  status: text("status", { enum: ["open", "closed"] }).notNull().default("open"),
  createdAt: created(),
});

export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id"),
    actorEmail: text("actor_email"),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: text("entity_id"),
    before: jsonb("before"),
    after: jsonb("after"),
    ip: text("ip"),
    createdAt: created(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt)],
);

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
});

export type User = typeof users.$inferSelect;
export type Booking = typeof bookings.$inferSelect;
export type PaymentAttempt = typeof paymentAttempts.$inferSelect;
export type Property = typeof properties.$inferSelect;
export type RoomTypeRow = typeof roomTypes.$inferSelect;
export type RatePlanRow = typeof ratePlans.$inferSelect;

/* ── Homepage content managed in admin (Day 2) ──────────── */

export const offers = pgTable("offers", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  imageUrl: text("image_url"),
  tone: text("tone").notNull().default("clay"),
  ctaLabel: text("cta_label").notNull(),
  /** Internal path only, e.g. /search?destination=Lagos */
  ctaHref: text("cta_href").notNull(),
  /** Demonstration offer: shown with a visible label until replaced by a real one. */
  isDemo: boolean("is_demo").notNull().default(false),
  active: boolean("active").notNull().default(true),
  sort: integer("sort").notNull().default(0),
  createdAt: created(),
});

export const testimonials = pgTable("testimonials", {
  id: uuid("id").primaryKey().defaultRandom(),
  quote: text("quote").notNull(),
  author: text("author").notNull(),
  context: text("context"),
  /** Only verified testimonials are shown as genuine guest feedback. */
  verified: boolean("verified").notNull().default(false),
  active: boolean("active").notNull().default(true),
  sort: integer("sort").notNull().default(0),
  createdAt: created(),
});

/** Newsletter sign-ups from the homepage. Stored only; no email is sent until an email provider is configured. */
export const newsletterSubscribers = pgTable(
  "newsletter_subscribers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    source: text("source").notNull().default("homepage"),
    consentAt: timestamp("consent_at", { withTimezone: true }).notNull().defaultNow(),
    unsubscribedAt: timestamp("unsubscribed_at", { withTimezone: true }),
    createdAt: created(),
  },
  (t) => [uniqueIndex("newsletter_email_uq").on(sql`lower(${t.email})`)],
);
