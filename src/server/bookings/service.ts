import "server-only";
import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import type { SearchCriteria } from "@/lib/types";
import { validateCriteria } from "@/lib/search-params";
import { env } from "../config/server-env";
import { db, schema } from "../db/client";
import type { Booking } from "../db/schema";
import { nightsISO } from "../dates";
import { adapterFor, fitsParty, parseHotelSlug, pricingContext } from "../catalog";
import { quote, refundFor } from "../pricing";
import { getSetting, getSettings } from "../settings";
import { bookingReference } from "../payments/references";
import { sendEmail } from "../email/send";
import { templates, type BookingMailData } from "../email/templates";
import { invoicePdf, voucherPdf } from "../pdf";
import { enqueue } from "../jobs";
import { gateway } from "../payments/gateways";
import type { SessionUser } from "../auth/session";

export class BookingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BookingError";
  }
}

export const HOLD_MINUTES = 20;
const hold = () => new Date(Date.now() + HOLD_MINUTES * 60_000);

export async function addEvent(bookingId: string, type: string, message: string, data?: unknown, actorId?: string | null) {
  await db.insert(schema.bookingEvents).values({ bookingId, type, message, data: (data ?? null) as never, actorId: actorId ?? null });
}

export function fmt(n: number, c: string) {
  return new Intl.NumberFormat(c === "NGN" ? "en-NG" : "en-US", { style: "currency", currency: c, maximumFractionDigits: c === "NGN" ? 0 : 2 }).format(n);
}
const pretty = (d: string) => new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

export function mailData(b: Booking): BookingMailData {
  return {
    reference: b.reference,
    guestName: b.guestFirstName ?? "Guest",
    hotel: b.propertySnapshot.name,
    checkIn: pretty(b.checkIn),
    checkOut: pretty(b.checkOut),
    room: `${b.rooms} × ${b.roomName}`,
    total: fmt(b.total, b.currency),
    url: `${env().NEXT_PUBLIC_SITE_URL}/booking/${b.reference}`,
  };
}

export const criteriaOf = (b: Booking): SearchCriteria => ({
  destination: b.propertySnapshot.city,
  checkIn: b.checkIn,
  checkOut: b.checkOut,
  rooms: b.rooms,
  adults: b.adults,
  children: b.children,
  childAges: b.childAges,
});

export async function getBooking(id: string) {
  return db.query.bookings.findFirst({ where: eq(schema.bookings.id, id) }) ?? null;
}
export async function getBookingByRef(reference: string) {
  return (await db.query.bookings.findFirst({ where: eq(schema.bookings.reference, reference) })) ?? null;
}

/* ── Member discount (sign-up offer) ─────────────────────────────────── */

/** Percent off the room price this account qualifies for right now (0 if none). Decided on the server only. */
export async function memberDiscountFor(userId: string | null | undefined): Promise<number> {
  if (!userId) return 0;
  const offer = await getSetting("memberDiscount");
  if (!offer.enabled || !(offer.percent > 0)) return 0;
  if (offer.firstBookingOnly) {
    const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.bookings).where(and(eq(schema.bookings.userId, userId), isNotNull(schema.bookings.paidAt)));
    if ((row?.n ?? 0) > 0) return 0;
  }
  return Math.min(50, offer.percent);
}

/* ── 1. Room selection → draft with a 20-minute hold (FR-3.4) ───────── */

export async function createDraft(input: { slug: string; rateKey: string; criteria: SearchCriteria; currency: "NGN" | "USD"; user: SessionUser | null }) {
  const c = input.criteria;
  const problems = validateCriteria({ ...c, destination: c.destination || "x" });
  const first = Object.values(problems)[0];
  if (first) throw new BookingError(first);
  const { source, id } = parseHotelSlug(input.slug);
  const adapter = adapterFor(source);
  if (!adapter.isConfigured()) throw new BookingError("This property is not available right now.");
  const n = await adapter.getHotel(id, c);
  if (!n) throw new BookingError("This property is no longer available.");
  const room = n.rooms.find((r) => r.rates.some((x) => x.rateKey === input.rateKey));
  const rate = room?.rates.find((x) => x.rateKey === input.rateKey);
  if (!room || !rate) throw new BookingError("That rate is no longer available. Please choose again.");
  if (!fitsParty(room, c)) throw new BookingError("This room can’t take your party for these dates. Try more rooms or another room type.");

  const ctx = await pricingContext();
  const discountPercent = await memberDiscountFor(input.user?.id);
  const q = quote({ nightlyNet: rate.nightlyNet, netCurrency: rate.netCurrency, rooms: c.rooms, source, destinationId: n.hotel.destinationId, chargeCurrency: input.currency, pricing: ctx.pricing, fx: ctx.fx, markupRules: ctx.markupRules, discountPercent });

  for (let tries = 0; tries < 5; tries++) {
    try {
      const [row] = await db
        .insert(schema.bookings)
        .values({
          reference: bookingReference(),
          userId: input.user?.id ?? null,
          status: "draft",
          holdExpiresAt: hold(),
          source,
          propertyId: source === "casa-rerri" ? n.hotel.id : null,
          supplierHotelId: rate.supplierHotelId,
          propertySnapshot: {
            name: n.hotel.name,
            address: n.hotel.address,
            city: n.hotel.city,
            country: n.hotel.country,
            stars: n.hotel.stars,
            slug: n.hotel.slug,
            checkInFrom: n.hotel.checkInFrom || "14:00",
            checkOutUntil: n.hotel.checkOutUntil || "12:00",
            imageUrl: n.hotel.photos[0]?.src ?? null,
            tone: n.hotel.photos[0]?.tone,
          },
          rateKey: rate.rateKey,
          roomTypeId: source === "casa-rerri" ? room.id : null,
          roomName: room.name,
          bed: room.bed,
          board: rate.board,
          rooms: c.rooms,
          adults: c.adults,
          children: c.children,
          childAges: c.childAges,
          checkIn: c.checkIn,
          checkOut: c.checkOut,
          nights: nightsISO(c.checkIn, c.checkOut),
          refundable: rate.refundable,
          cancellationPolicy: rate.cancellationPolicy,
          guestEmail: input.user?.email ?? null,
          guestFirstName: input.user?.firstName ?? null,
          guestLastName: input.user?.lastName ?? null,
          guestPhone: input.user?.phone ?? null,
          guestNationality: input.user?.nationality ?? null,
          currency: q.currency,
          fxRate: q.fxRate,
          netCost: q.netCost,
          netCurrency: q.netCurrency,
          markup: q.markup,
          roomTotal: q.roomTotal,
          discountPercent: q.discountPercent,
          discount: q.discount,
          taxes: q.taxes,
          serviceCharge: q.serviceCharge,
          total: q.total,
          nightly: q.nightly,
          isDemo: n.hotel.isDemo,
        })
        .returning();
      await addEvent(row!.id, "status", "Room selected; held for 20 minutes", { rateKey: rate.rateKey, total: q.total, currency: q.currency });
      return row!;
    } catch (e) {
      if (!String((e as Error).message).includes("bookings_reference_unique")) throw e;
    }
  }
  throw new BookingError("Could not create a booking reference. Please try again.");
}

/* ── 2. Guest details (FR-4.1) ───────────────────────────────────────── */

export interface GuestInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  nationality: string;
  additionalGuests: string[];
  specialRequests: string;
}

export function validateGuest(g: GuestInput): Partial<Record<keyof GuestInput | "terms", string>> {
  const e: Partial<Record<keyof GuestInput | "terms", string>> = {};
  if (!g.firstName.trim() || g.firstName.length > 80) e.firstName = "Enter the lead guest’s first name.";
  if (!g.lastName.trim() || g.lastName.length > 80) e.lastName = "Enter the lead guest’s last name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(g.email.trim()) || g.email.length > 200) e.email = "Enter a valid email — your voucher is sent here.";
  const digits = g.phone.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) e.phone = "Enter a phone number the hotel can reach you on, with country code.";
  if (!g.nationality.trim()) e.nationality = "Choose a nationality.";
  if (g.specialRequests.length > 1000) e.specialRequests = "Keep special requests under 1,000 characters.";
  return e;
}

export async function saveGuest(b: Booking, g: GuestInput) {
  if (!["draft", "awaiting_payment"].includes(b.status)) throw new BookingError("This booking can no longer be changed.");
  await db
    .update(schema.bookings)
    .set({
      guestFirstName: g.firstName.trim(),
      guestLastName: g.lastName.trim(),
      guestEmail: g.email.trim().toLowerCase(),
      guestPhone: g.phone.trim(),
      guestNationality: g.nationality.trim(),
      additionalGuests: g.additionalGuests.map((x) => x.trim()).filter(Boolean).slice(0, 20),
      specialRequests: g.specialRequests.trim() || null,
      updatedAt: new Date(),
    })
    .where(eq(schema.bookings.id, b.id));
}

/* ── 3. Price and availability recheck before payment (FR-4.2) ──────── */

export type RecheckOutcome = { ok: true } | { ok: false; reason: "unavailable"; message: string } | { ok: false; reason: "price_changed"; oldTotal: number; newTotal: number; currency: string };

export async function recheck(b: Booking): Promise<RecheckOutcome> {
  if (!["draft", "awaiting_payment"].includes(b.status)) throw new BookingError("This booking can no longer be paid.");
  if (!b.guestEmail) throw new BookingError("Add guest details first.");
  const c = criteriaOf(b);
  const adapter = adapterFor(b.source);
  const res = await adapter.checkRate(b.rateKey, c, { supplierHotelId: b.supplierHotelId, roomId: b.roomTypeId ?? "" });
  if (!res.bookable || !res.rate) {
    await addEvent(b.id, "supplier", "Rate recheck: not bookable", { reason: res.reason });
    return { ok: false, reason: "unavailable", message: res.reason ?? "This room is no longer available." };
  }
  const ctx = await pricingContext();
  const destinationId = b.propertyId ? ((await db.query.properties.findFirst({ where: eq(schema.properties.id, b.propertyId) }))?.destinationId ?? null) : null;
  // FX was locked when the room was selected; keep it.
  // The discount still has to be earned at payment time (e.g. not already used on another booking).
  const discountPercent = b.discountPercent > 0 ? Math.min(b.discountPercent, await memberDiscountFor(b.userId)) : 0;
  const qq = quote({ nightlyNet: res.rate.nightlyNet, netCurrency: res.rate.netCurrency, rooms: b.rooms, source: b.source, destinationId, chargeCurrency: b.currency, pricing: ctx.pricing, fx: { ...ctx.fx, ngnPerUsd: b.fxRate }, markupRules: ctx.markupRules, discountPercent });
  const total = qq.total;
  const holdUntil = new Date(Math.max(b.holdExpiresAt.getTime(), hold().getTime()));
  if (Math.abs(total - b.total) >= 0.01) {
    await db
      .update(schema.bookings)
      .set({ netCost: qq.netCost, markup: qq.markup, roomTotal: qq.roomTotal, discountPercent: qq.discountPercent, discount: qq.discount, taxes: qq.taxes, serviceCharge: qq.serviceCharge, total: qq.total, nightly: qq.nightly, cancellationPolicy: res.rate.cancellationPolicy, refundable: res.rate.refundable, priceConfirmedAt: null, holdExpiresAt: holdUntil, updatedAt: new Date() })
      .where(eq(schema.bookings.id, b.id));
    await addEvent(b.id, "supplier", "Price changed at recheck — guest must re-confirm", { old: b.total, new: total });
    return { ok: false, reason: "price_changed", oldTotal: b.total, newTotal: total, currency: b.currency };
  }
  await db.update(schema.bookings).set({ status: "awaiting_payment", priceConfirmedAt: new Date(), holdExpiresAt: holdUntil, updatedAt: new Date() }).where(eq(schema.bookings.id, b.id));
  await addEvent(b.id, "status", "Price and availability rechecked; awaiting payment", { total });
  return { ok: true };
}

/** Guest explicitly accepts a changed price (never changed silently). */
export async function acceptPrice(b: Booking) {
  await db.update(schema.bookings).set({ status: "awaiting_payment", priceConfirmedAt: new Date(), updatedAt: new Date() }).where(eq(schema.bookings.id, b.id));
  await addEvent(b.id, "status", "Guest accepted the updated price", { total: b.total });
}

/* ── 4. Supplier fulfilment after payment (jobs) ─────────────────────── */

async function sendConfirmation(b: Booking) {
  const [voucher, invoice] = await Promise.all([voucherPdf(b, await successfulPayment(b.id)), invoicePdf(b, await successfulPaymentFull(b.id))]);
  await sendEmail(b.guestEmail!, "bookingConfirmed", templates.bookingConfirmed({ ...mailData(b), hotelConfirmation: b.hotelConfirmation ?? "—" }), {
    bookingId: b.id,
    attachments: [
      { filename: `Voucher-${b.reference}.pdf`, content: voucher, contentType: "application/pdf" },
      { filename: `Receipt-${b.reference}.pdf`, content: invoice, contentType: "application/pdf" },
    ],
  });
}

export async function successfulPayment(bookingId: string) {
  const p = await db.query.paymentAttempts.findFirst({ where: and(eq(schema.paymentAttempts.bookingId, bookingId), sql`${schema.paymentAttempts.status} in ('success','refund_pending','refunded','partially_refunded')`) });
  return p ? { gateway: p.gateway, reference: p.reference } : null;
}
export async function successfulPaymentFull(bookingId: string) {
  const p = await db.query.paymentAttempts.findFirst({ where: and(eq(schema.paymentAttempts.bookingId, bookingId), sql`${schema.paymentAttempts.status} in ('success','refund_pending','refunded','partially_refunded')`) });
  return p ? { gateway: p.gateway, reference: p.reference, gatewayTransactionId: p.gatewayTxnId, paidAt: p.verifiedAt, attemptId: p.id, amount: p.amountPaid ?? p.amount, currency: p.currency } : null;
}

export const SUPPLIER_MAX_ATTEMPTS = 3;

export async function bookWithSupplier(bookingId: string) {
  const b = await getBooking(bookingId);
  if (!b || b.status !== "paid") return; // already handled, cancelled or refunded
  if (b.supplierRef && !b.hotelConfirmation && b.source !== "casa-rerri") return pollSupplier(bookingId);
  const attempt = b.supplierAttempts + 1;
  await db.update(schema.bookings).set({ supplierAttempts: attempt }).where(eq(schema.bookings.id, b.id));
  const adapter = adapterFor(b.source);
  let result: Awaited<ReturnType<typeof adapter.book>>;
  try {
    result = await adapter.book(b.rateKey, {
      bookingId: b.id,
      clientReference: b.reference,
      criteria: criteriaOf(b),
      roomId: b.roomTypeId ?? "",
      supplierHotelId: b.supplierHotelId,
      guests: { firstName: b.guestFirstName!, lastName: b.guestLastName!, email: b.guestEmail!, phone: b.guestPhone ?? "", nationality: b.guestNationality ?? "", additionalGuests: b.additionalGuests, specialRequests: b.specialRequests },
    });
  } catch (e) {
    result = { status: "failed", supplierRef: null, hotelConfirmation: null, message: (e as Error).message };
  }
  if (result.status === "confirmed") {
    const [updated] = await db
      .update(schema.bookings)
      .set({ status: "confirmed", supplierRef: result.supplierRef, hotelConfirmation: result.hotelConfirmation ?? result.supplierRef, confirmedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(schema.bookings.id, b.id), eq(schema.bookings.status, "paid")))
      .returning();
    if (!updated) return;
    await addEvent(b.id, "supplier", `Confirmed by ${adapter.displayName}`, { supplierRef: result.supplierRef, hotelConfirmation: updated.hotelConfirmation, attempt });
    await sendConfirmation(updated);
    return;
  }
  if (result.status === "pending") {
    await db.update(schema.bookings).set({ supplierRef: result.supplierRef, updatedAt: new Date() }).where(eq(schema.bookings.id, b.id));
    await addEvent(b.id, "supplier", "Supplier accepted the booking; awaiting confirmation", { supplierRef: result.supplierRef });
    await enqueue("supplier_poll", { bookingId: b.id }, new Date(Date.now() + 60_000), 10);
    return;
  }
  await addEvent(b.id, "supplier", `Supplier booking attempt ${attempt} failed: ${result.message ?? "unknown error"}`);
  if (attempt < SUPPLIER_MAX_ATTEMPTS) throw new Error(`Supplier booking failed (attempt ${attempt}); will retry`);
  await supplierFailedFinal(b, result.message ?? "unknown error");
}

async function supplierFailedFinal(b: Booking, reason: string) {
  await addEvent(b.id, "supplier", "Supplier booking failed after all retries — admin alerted; auto-refund in 2 hours unless resolved", { reason });
  await alertAdmins(`Paid booking could not be confirmed: ${b.reference}`, [`${b.propertySnapshot.name}, ${b.checkIn} → ${b.checkOut}`, `Reason: ${reason}`, "Rebook or offer an alternative within 2 hours, or a full refund will be issued automatically."], b.id);
  if (b.guestEmail) await sendEmail(b.guestEmail, "bookingFailed", templates.bookingFailed(mailData(b)), { bookingId: b.id });
  await enqueue("auto_refund", { bookingId: b.id }, new Date((b.paidAt ?? new Date()).getTime() + 2 * 3600_000), 5);
}

export async function pollSupplier(bookingId: string) {
  const b = await getBooking(bookingId);
  if (!b || b.status !== "paid" || !b.supplierRef) return;
  const adapter = adapterFor(b.source);
  const r = await adapter.getBooking(b.supplierRef, { bookingId: b.id, clientReference: b.reference });
  if (r.status === "confirmed") {
    const [updated] = await db
      .update(schema.bookings)
      .set({ status: "confirmed", hotelConfirmation: r.hotelConfirmation ?? b.supplierRef, confirmedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(schema.bookings.id, b.id), eq(schema.bookings.status, "paid")))
      .returning();
    if (updated) {
      await addEvent(b.id, "supplier", "Supplier confirmed the booking", { supplierRef: b.supplierRef });
      await sendConfirmation(updated);
    }
  } else if (r.status === "failed") {
    await supplierFailedFinal(b, r.message ?? "Supplier reported failure");
  } else {
    throw new Error("Still pending at supplier"); // job retries
  }
}

/* ── 5. Admin manual actions (FR-11.4) ───────────────────────────────── */

export async function retrySupplier(bookingId: string, actor: SessionUser) {
  await db.update(schema.bookings).set({ supplierAttempts: 0 }).where(eq(schema.bookings.id, bookingId));
  await addEvent(bookingId, "admin", "Supplier booking retry requested", null, actor.id);
  await enqueue("supplier_book", { bookingId });
}

export async function markConfirmedManually(bookingId: string, hotelConfirmation: string, actor: SessionUser) {
  const [b] = await db
    .update(schema.bookings)
    .set({ status: "confirmed", hotelConfirmation, confirmedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(schema.bookings.id, bookingId), eq(schema.bookings.status, "paid")))
    .returning();
  if (!b) throw new BookingError("Only paid, unconfirmed bookings can be marked confirmed.");
  await addEvent(bookingId, "admin", `Marked confirmed manually (hotel confirmation ${hotelConfirmation})`, null, actor.id);
  await sendConfirmation(b);
}

/* ── 6. Cancellation and refunds (FR-4.8, Refunds) ───────────────────── */

export async function cancellationQuote(b: Booking) {
  const s = await getSettings();
  return refundFor(b, s.pricing);
}

export function cancellable(b: Booking) {
  return (b.status === "confirmed" || b.status === "paid") && b.checkIn > new Date().toISOString().slice(0, 10);
}

export async function requestCancellation(b: Booking, reason: string | null, actorId: string | null) {
  if (!cancellable(b)) throw new BookingError("This booking can’t be cancelled online. Please contact support.");
  const existing = await db.query.cancellationRequests.findFirst({ where: and(eq(schema.cancellationRequests.bookingId, b.id), eq(schema.cancellationRequests.status, "pending")) });
  if (existing) return existing;
  const q = await cancellationQuote(b);
  const [req] = await db.insert(schema.cancellationRequests).values({ bookingId: b.id, reason: reason?.slice(0, 1000) ?? null, penalty: q.penalty, refundAmount: q.refund }).returning();
  await db.update(schema.bookings).set({ status: "cancellation_requested", updatedAt: new Date() }).where(eq(schema.bookings.id, b.id));
  await addEvent(b.id, "status", `Cancellation requested; refund due ${fmt(q.refund, b.currency)}`, { penalty: q.penalty, refund: q.refund }, actorId);
  if (b.guestEmail) await sendEmail(b.guestEmail, "cancellationRequested", templates.cancellationRequested({ ...mailData(b), refund: fmt(q.refund, b.currency) }), { bookingId: b.id });
  return req!;
}

export async function decideCancellation(requestId: string, approve: boolean, note: string | null, actor: SessionUser) {
  const req = await db.query.cancellationRequests.findFirst({ where: eq(schema.cancellationRequests.id, requestId) });
  if (!req || req.status !== "pending") throw new BookingError("This request has already been decided.");
  const b = (await getBooking(req.bookingId))!;
  if (!approve) {
    await db.update(schema.cancellationRequests).set({ status: "rejected", decidedBy: actor.id, decidedAt: new Date(), decisionNote: note }).where(eq(schema.cancellationRequests.id, requestId));
    await db.update(schema.bookings).set({ status: b.hotelConfirmation ? "confirmed" : "paid" }).where(eq(schema.bookings.id, b.id));
    await addEvent(b.id, "admin", `Cancellation request rejected${note ? `: ${note}` : ""}`, null, actor.id);
    return;
  }
  if (b.supplierRef && b.source !== "casa-rerri") {
    const r = await adapterFor(b.source).cancel(b.supplierRef, { bookingId: b.id });
    if (!r.cancelled) throw new BookingError(`Supplier did not confirm the cancellation: ${r.message ?? "unknown"}`);
    await addEvent(b.id, "supplier", "Supplier cancellation confirmed", r.penalty, actor.id);
  }
  await db.update(schema.cancellationRequests).set({ status: "approved", decidedBy: actor.id, decidedAt: new Date(), decisionNote: note }).where(eq(schema.cancellationRequests.id, requestId));
  await db.update(schema.bookings).set({ status: "cancelled", cancelledAt: new Date(), updatedAt: new Date() }).where(eq(schema.bookings.id, b.id));
  await addEvent(b.id, "status", "Booking cancelled", null, actor.id);
  if (req.refundAmount > 0) await createRefund(b, req.refundAmount, "Cancellation under booking policy", actor.id, false);
  if (b.guestEmail) await sendEmail(b.guestEmail, "cancellationConfirmed", templates.cancellationConfirmed({ ...mailData(b), refund: req.refundAmount > 0 ? fmt(req.refundAmount, b.currency) : "none" }), { bookingId: b.id });
}

export async function createRefund(b: Booking, amount: number, reason: string, actorId: string | null, autoApprove: boolean) {
  const p = await successfulPaymentFull(b.id);
  if (!p) throw new BookingError("No verified payment to refund.");
  const [r] = await db
    .insert(schema.refunds)
    .values({ bookingId: b.id, paymentAttemptId: p.attemptId, amount: Math.min(amount, p.amount), currency: p.currency, status: autoApprove ? "pending" : "pending_approval", reason, requestedBy: actorId, approvedBy: autoApprove ? actorId : null })
    .returning();
  await addEvent(b.id, "payment", `Refund of ${fmt(r!.amount, r!.currency)} ${autoApprove ? "approved" : "awaiting finance approval"}: ${reason}`, null, actorId);
  if (autoApprove) await processRefund(r!.id);
  return r!;
}

export async function approveRefund(refundId: string, actor: SessionUser) {
  const [r] = await db
    .update(schema.refunds)
    .set({ status: "pending", approvedBy: actor.id })
    .where(and(eq(schema.refunds.id, refundId), eq(schema.refunds.status, "pending_approval")))
    .returning();
  if (!r) throw new BookingError("Refund is not awaiting approval.");
  await addEvent(r.bookingId, "payment", "Refund approved by finance", null, actor.id);
  await processRefund(r.id);
}

export async function processRefund(refundId: string) {
  const r = await db.query.refunds.findFirst({ where: eq(schema.refunds.id, refundId) });
  if (!r || r.status !== "pending" || r.gatewayRefundId) return;
  const p = (await db.query.paymentAttempts.findFirst({ where: eq(schema.paymentAttempts.id, r.paymentAttemptId) }))!;
  try {
    const res = await gateway(p.gateway).refund({ reference: p.reference, gatewayTransactionId: p.gatewayTxnId, amount: r.amount, currency: r.currency });
    await db.update(schema.refunds).set({ gatewayRefundId: res.gatewayRefundId, lastError: null }).where(eq(schema.refunds.id, r.id));
    await db.update(schema.paymentAttempts).set({ status: "refund_pending" }).where(eq(schema.paymentAttempts.id, p.id));
    await addEvent(r.bookingId, "payment", `Refund sent to ${p.gateway} (${res.gatewayRefundId})`);
    if (res.status === "processed") await finaliseRefund(r.id);
  } catch (e) {
    await db.update(schema.refunds).set({ lastError: String((e as Error).message).slice(0, 1000) }).where(eq(schema.refunds.id, r.id));
    await addEvent(r.bookingId, "payment", `Refund request to gateway failed: ${(e as Error).message}`);
    throw e;
  }
}

export async function finaliseRefund(refundId: string) {
  const [r] = await db.update(schema.refunds).set({ status: "processed", processedAt: new Date() }).where(and(eq(schema.refunds.id, refundId), sql`${schema.refunds.status} <> 'processed'`)).returning();
  if (!r) return;
  const p = (await db.query.paymentAttempts.findFirst({ where: eq(schema.paymentAttempts.id, r.paymentAttemptId) }))!;
  const all = await db.select().from(schema.refunds).where(and(eq(schema.refunds.paymentAttemptId, p.id), eq(schema.refunds.status, "processed")));
  const refunded = all.reduce((s, x) => s + x.amount, 0);
  await db.update(schema.paymentAttempts).set({ status: refunded + 0.005 >= (p.amountPaid ?? p.amount) ? "refunded" : "partially_refunded" }).where(eq(schema.paymentAttempts.id, p.id));
  const b = (await getBooking(r.bookingId))!;
  if (b.status === "cancelled" || b.status === "paid" || b.status === "failed") await db.update(schema.bookings).set({ status: "refunded", updatedAt: new Date() }).where(eq(schema.bookings.id, b.id));
  await addEvent(b.id, "payment", `Refund processed: ${fmt(r.amount, r.currency)}`);
  if (b.guestEmail) await sendEmail(b.guestEmail, "refundProcessed", templates.refundProcessed({ ...mailData(b), refund: fmt(r.amount, r.currency) }), { bookingId: b.id });
}

/** PRD: paid but unconfirmed for 2 hours after supplier failure → full refund. */
export async function autoRefund(bookingId: string) {
  const b = await getBooking(bookingId);
  if (!b || b.status !== "paid") return;
  const existing = await db.query.refunds.findFirst({ where: eq(schema.refunds.bookingId, b.id) });
  if (existing) return;
  await db.update(schema.bookings).set({ status: "failed", updatedAt: new Date() }).where(eq(schema.bookings.id, b.id));
  await addEvent(b.id, "status", "Not confirmed within 2 hours of supplier failure — full refund issued automatically");
  await createRefund(b, b.total, "Supplier could not confirm the booking", null, true);
}

/* ── helpers ──────────────────────────────────────────────────────────── */

export async function alertAdmins(title: string, lines: string[], bookingId?: string) {
  const to = env().ADMIN_ALERT_EMAIL;
  const url = `${env().NEXT_PUBLIC_SITE_URL}/admin/bookings${bookingId ? `/${bookingId}` : ""}`;
  if (bookingId) await addEvent(bookingId, "admin", `Admin alert: ${title}`);
  if (to) await sendEmail(to, "adminAlert", templates.adminAlert({ title, lines, url }), { bookingId });
}

export async function bookingTimeline(bookingId: string) {
  return db.select().from(schema.bookingEvents).where(eq(schema.bookingEvents.bookingId, bookingId)).orderBy(desc(schema.bookingEvents.createdAt));
}
