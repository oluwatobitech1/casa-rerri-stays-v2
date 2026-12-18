import "server-only";
import { createHash } from "node:crypto";
import { and, eq, gt, inArray, lt, sql } from "drizzle-orm";
import type { PaymentGatewayId } from "@/lib/types";
import { env } from "../config/server-env";
import { db, schema } from "../db/client";
import type { Booking, PaymentAttempt } from "../db/schema";
import { getSettings } from "../settings";
import { margin } from "../pricing";
import { enqueue } from "../jobs";
import { sendEmail } from "../email/send";
import { templates } from "../email/templates";
import { addEvent, alertAdmins, BookingError, finaliseRefund, fmt, getBooking, mailData } from "../bookings/service";
import { gateway, GATEWAYS } from "./gateways";
import { paymentReference } from "./references";
import { acceptance, recommendedGateway, type VerifyResult } from "./types";
import { maskPayload } from "./service-mask";
export { maskPayload };

export const PAYMENT_EXPIRY_MINUTES = 20;

/** Which gateways a guest may use for this booking right now (selection rules 1–3). */
export async function availableGateways(b: Pick<Booking, "currency" | "isDemo">) {
  const s = await getSettings();
  const list = (Object.keys(GATEWAYS) as PaymentGatewayId[]).map((id) => {
    const g = gateway(id);
    const enabled = id === "paystack" ? s.gateways.paystack.enabled : s.gateways.flutterwave.enabled;
    const currencyOk = id === "paystack" ? b.currency === "NGN" || s.gateways.paystack.usdEnabled : true;
    const configured = g.isConfigured();
    const demoBlocked = b.isDemo && g.mode() === "live";
    return { id, label: g.label, usable: enabled && currencyOk && configured && !demoBlocked, enabled, configured, currencyOk, demoBlocked, mode: g.mode() };
  });
  return { list, recommended: recommendedGateway(b.currency, s.gateways.paystack.usdEnabled) };
}

/* ── Start: create attempt + initialise hosted checkout (flow steps 2–3) ── */

export async function startPayment(b: Booking, gatewayId: PaymentGatewayId): Promise<string> {
  if (b.status !== "awaiting_payment" || !b.priceConfirmedAt) throw new BookingError("Please review and confirm the price before paying.");
  if (Date.now() - b.priceConfirmedAt.getTime() > PAYMENT_EXPIRY_MINUTES * 60_000) throw new BookingError("Your price confirmation has expired. Please review the booking again.");
  if (!b.guestEmail || !b.guestFirstName) throw new BookingError("Guest details are missing.");
  const { list } = await availableGateways(b);
  const g = list.find((x) => x.id === gatewayId);
  if (!g?.usable) {
    if (g?.demoBlocked) throw new BookingError("Demonstration listings can’t be paid with live payment keys.");
    if (!g?.configured) throw new BookingError(`${g?.label ?? "This gateway"} isn’t set up yet. Please choose another payment method.`);
    throw new BookingError(`${g?.label ?? "This gateway"} isn’t available for this booking. Please choose another payment method.`);
  }
  const [{ n }] = (await db.execute<{ n: number }>(sql`select count(*)::int as n from payment_attempts where booking_id = ${b.id}`)).rows as [{ n: number }];
  const reference = paymentReference(b.reference, n + 1);
  const expiresAt = new Date(Date.now() + PAYMENT_EXPIRY_MINUTES * 60_000);
  const [attempt] = await db
    .insert(schema.paymentAttempts)
    .values({ bookingId: b.id, gateway: gatewayId, reference, attempt: n + 1, amount: b.total, currency: b.currency, status: "pending", expiresAt })
    .returning();
  await db.update(schema.bookings).set({ holdExpiresAt: new Date(Math.max(b.holdExpiresAt.getTime(), expiresAt.getTime())) }).where(eq(schema.bookings.id, b.id));
  try {
    const { checkoutUrl } = await gateway(gatewayId).initialise({
      reference,
      bookingId: b.id,
      bookingReference: b.reference,
      amount: b.total,
      currency: b.currency,
      email: b.guestEmail,
      name: `${b.guestFirstName} ${b.guestLastName ?? ""}`.trim(),
      phone: b.guestPhone,
      callbackUrl: `${env().NEXT_PUBLIC_SITE_URL}/payment/callback?gateway=${gatewayId}&reference=${encodeURIComponent(reference)}`,
    });
    await db.update(schema.paymentAttempts).set({ checkoutUrl }).where(eq(schema.paymentAttempts.id, attempt!.id));
    await addEvent(b.id, "payment", `Payment started with ${gateway(gatewayId).label} (${reference})`, { amount: b.total, currency: b.currency });
    return checkoutUrl;
  } catch (e) {
    await db.update(schema.paymentAttempts).set({ status: "failed", lastError: String((e as Error).message).slice(0, 1000) }).where(eq(schema.paymentAttempts.id, attempt!.id));
    await addEvent(b.id, "payment", `Could not start ${gateway(gatewayId).label} checkout: ${(e as Error).message}`);
    throw new BookingError(`We couldn’t start ${gateway(gatewayId).label} checkout. Please try again or choose the other payment method.`);
  }
}

/* ── Verify (flow step 5) — the ONLY way a booking becomes paid ──────────── */

export type VerifyOutcome = { state: "unknown" } | { state: "paid" | "failed" | "pending" | "amount_mismatch" | "expired"; booking: Booking; attempt: PaymentAttempt };

export async function verifyAttempt(reference: string, source: "callback" | "webhook" | "job" | "admin"): Promise<VerifyOutcome> {
  const attempt = await db.query.paymentAttempts.findFirst({ where: eq(schema.paymentAttempts.reference, reference) });
  if (!attempt) return { state: "unknown" };
  const booking = (await getBooking(attempt.bookingId))!;
  if (["success", "refund_pending", "refunded", "partially_refunded"].includes(attempt.status)) return { state: "paid", booking, attempt };
  if (attempt.status === "amount_mismatch") return { state: "amount_mismatch", booking, attempt };

  let v: VerifyResult;
  try {
    v = await gateway(attempt.gateway).verify(reference);
  } catch (e) {
    await db.insert(schema.paymentEvents).values({ gateway: attempt.gateway, source, eventType: "verify_error", reference, signatureValid: true, payload: { error: String((e as Error).message) }, outcome: "error" });
    return { state: "pending", booking, attempt };
  }
  const acc = acceptance(v, { reference: attempt.reference, amount: attempt.amount, currency: attempt.currency });
  await db.insert(schema.paymentEvents).values({ gateway: attempt.gateway, source, eventType: "verify", reference, signatureValid: true, payload: maskPayload(v.raw) as never, outcome: acc });

  if (acc === "success") {
    await markPaid(attempt, v);
    const fresh = (await getBooking(attempt.bookingId))!;
    const a2 = (await db.query.paymentAttempts.findFirst({ where: eq(schema.paymentAttempts.id, attempt.id) }))!;
    return { state: "paid", booking: fresh, attempt: a2 };
  }
  if (acc === "amount_mismatch") {
    const [u] = await db
      .update(schema.paymentAttempts)
      .set({ status: "amount_mismatch", amountPaid: v.amountPaid, gatewayTxnId: v.gatewayTransactionId, verifiedAt: new Date() })
      .where(and(eq(schema.paymentAttempts.id, attempt.id), eq(schema.paymentAttempts.status, attempt.status)))
      .returning();
    if (u) {
      await addEvent(booking.id, "payment", `Amount or currency mismatch on ${reference}: expected ${fmt(attempt.amount, attempt.currency)}, gateway reported ${v.currency} ${v.amountPaid}. Held for finance review.`);
      await alertAdmins(`Payment amount mismatch: ${booking.reference}`, [`Expected ${fmt(attempt.amount, attempt.currency)}; gateway reported ${v.currency} ${v.amountPaid}.`, "No booking was made. Review and refund in admin."], booking.id);
    }
    return { state: "amount_mismatch", booking, attempt: u ?? attempt };
  }
  if (acc === "failed") {
    await db.update(schema.paymentAttempts).set({ status: "failed", gatewayTxnId: v.gatewayTransactionId }).where(and(eq(schema.paymentAttempts.id, attempt.id), eq(schema.paymentAttempts.status, "pending")));
    await addEvent(booking.id, "payment", `Payment ${reference} was not successful at ${attempt.gateway}`);
    return { state: "failed", booking, attempt };
  }
  if (attempt.expiresAt < new Date()) return { state: "expired", booking, attempt };
  return { state: "pending", booking, attempt };
}

/**
 * Idempotent "mark paid" (flow step 7). The conditional UPDATEs mean a
 * duplicate webhook, a callback racing a webhook, or a job re-verify can
 * never pay a booking twice or queue a second supplier booking.
 */
async function markPaid(attempt: PaymentAttempt, v: VerifyResult) {
  const outcome = await db.transaction(async (tx) => {
    const [a] = await tx
      .update(schema.paymentAttempts)
      .set({ status: "success", verifiedAt: new Date(), gatewayTxnId: v.gatewayTransactionId, amountPaid: v.amountPaid, fee: v.fee })
      .where(and(eq(schema.paymentAttempts.id, attempt.id), inArray(schema.paymentAttempts.status, ["pending", "failed", "expired"])))
      .returning();
    if (!a) return "noop" as const;
    const [b] = await tx.execute<Booking>(sql`select * from bookings where id = ${attempt.bookingId} for update`).then((r) => r.rows);
    const booking = b as unknown as { status: string; markup: string; service_charge: string; discount?: string };
    if (["draft", "awaiting_payment", "failed"].includes(booking.status)) {
      const fee = v.fee ?? 0;
      const [{ n }] = (await tx.execute<{ n: string }>(sql`select nextval('invoice_seq') as n`)).rows as [{ n: string }];
      await tx
        .update(schema.bookings)
        .set({
          status: "paid",
          paidAt: new Date(),
          gatewayFee: fee,
          margin: margin({ markup: Number(booking.markup), serviceCharge: Number(booking.service_charge), discount: Number(booking.discount ?? 0) }, fee),
          invoiceNumber: `INV-${new Date().getUTCFullYear()}-${String(n).padStart(6, "0")}`,
          updatedAt: new Date(),
        })
        .where(eq(schema.bookings.id, attempt.bookingId));
      return "paid" as const;
    }
    return "duplicate" as const;
  });

  if (outcome === "noop") return;
  const b = (await getBooking(attempt.bookingId))!;
  if (outcome === "duplicate") {
    // A second successful payment for an already-paid booking: refund it after finance review.
    await db.insert(schema.refunds).values({ bookingId: b.id, paymentAttemptId: attempt.id, amount: v.amountPaid, currency: attempt.currency, status: "pending_approval", reason: "Duplicate payment for an already-paid booking" });
    await addEvent(b.id, "payment", `Duplicate payment ${attempt.reference} received — refund queued for finance approval`);
    await alertAdmins(`Duplicate payment on ${b.reference}`, [`${attempt.reference} succeeded after the booking was already paid.`, "A refund is waiting for approval."], b.id);
    return;
  }
  await addEvent(b.id, "payment", `Payment verified with ${attempt.gateway} (${attempt.reference})`, { amount: v.amountPaid, fee: v.fee });
  if (b.guestEmail) await sendEmail(b.guestEmail, "paymentReceived", templates.paymentReceived(mailData(b)), { bookingId: b.id });
  await enqueue("supplier_book", { bookingId: b.id });
}

/* ── Webhooks (flow step 6) ──────────────────────────────────────────────── */

export async function handleWebhook(gatewayId: PaymentGatewayId, rawBody: string, headers: Headers): Promise<{ status: number; body: string }> {
  const g = gateway(gatewayId);
  const parsed = g.parseWebhook(rawBody, headers);
  if (!parsed.valid) {
    await db.insert(schema.paymentEvents).values({ gateway: gatewayId, source: "webhook", eventType: parsed.eventType, reference: parsed.reference, signatureValid: false, payload: null, outcome: "rejected_signature" });
    return { status: 401, body: "invalid signature" };
  }
  const dedupeKey = `${gatewayId}:${parsed.eventId ?? sha(rawBody)}`;
  const inserted = await db
    .insert(schema.paymentEvents)
    .values({ gateway: gatewayId, source: "webhook", eventType: parsed.eventType, reference: parsed.reference, dedupeKey, signatureValid: true, payload: maskPayload(parsed.payload) as never, outcome: "received" })
    .onConflictDoNothing({ target: schema.paymentEvents.dedupeKey })
    .returning({ id: schema.paymentEvents.id });
  if (!inserted.length) return { status: 200, body: "duplicate ignored" };

  if (parsed.refund) {
    const r = parsed.refund.gatewayRefundId ? await db.query.refunds.findFirst({ where: eq(schema.refunds.gatewayRefundId, parsed.refund.gatewayRefundId) }) : null;
    if (r && parsed.refund.status === "processed") await finaliseRefund(r.id);
    if (r && parsed.refund.status === "failed") {
      await db.update(schema.refunds).set({ status: "failed", lastError: "Gateway reported refund failure" }).where(eq(schema.refunds.id, r.id));
      await alertAdmins("Refund failed at gateway", [`Refund ${r.id} for booking failed. Review in admin.`], r.bookingId);
    }
    return { status: 200, body: "ok" };
  }
  if (parsed.reference && /^CRSPAY-/.test(parsed.reference)) {
    // never trust the webhook body for amounts: always re-verify via the API
    const out = await verifyAttempt(parsed.reference, "webhook");
    await db.update(schema.paymentEvents).set({ outcome: out.state }).where(eq(schema.paymentEvents.id, inserted[0]!.id));
  }
  return { status: 200, body: "ok" };
}

/* ── Scheduled maintenance (Failure and edge cases) ──────────────────────── */

/** Every 5 minutes: re-verify pending attempts older than 10 minutes; expire stale ones. */
export async function reverifyPending() {
  const stale = await db
    .select()
    .from(schema.paymentAttempts)
    .where(and(eq(schema.paymentAttempts.status, "pending"), lt(schema.paymentAttempts.createdAt, new Date(Date.now() - 10 * 60_000)), gt(schema.paymentAttempts.createdAt, new Date(Date.now() - 48 * 3600_000))));
  let expired = 0;
  for (const a of stale) {
    if (!gateway(a.gateway).isConfigured()) continue;
    const out = await verifyAttempt(a.reference, "job");
    if (out.state === "expired" || (out.state === "pending" && a.expiresAt < new Date(Date.now() - 30 * 60_000))) {
      await db.update(schema.paymentAttempts).set({ status: "expired" }).where(and(eq(schema.paymentAttempts.id, a.id), eq(schema.paymentAttempts.status, "pending")));
      expired++;
    }
  }
  return { checked: stale.length, expired };
}

/** Alert on paid bookings still unconfirmed after 15 minutes (FR-10.2). */
export async function alertPaidUnconfirmed() {
  const rows = await db
    .update(schema.bookings)
    .set({ alertedAt: new Date() })
    .where(and(eq(schema.bookings.status, "paid"), lt(schema.bookings.paidAt, new Date(Date.now() - 15 * 60_000)), sql`${schema.bookings.alertedAt} is null`))
    .returning();
  for (const b of rows) await alertAdmins(`Paid but unconfirmed for 15+ minutes: ${b.reference}`, [`${b.propertySnapshot.name}, ${b.checkIn} → ${b.checkOut}`, `Paid ${b.paidAt?.toISOString()}`], b.id);
  return rows.length;
}

/** Nightly reconciliation: match gateway transactions to payment attempts. */
export async function reconcile(dayISO: string) {
  const from = `${dayISO}T00:00:00.000Z`;
  const to = `${dayISO}T23:59:59.999Z`;
  const report: { gateway: string; matched: number; missingLocally: string[]; amountDiffers: string[]; error?: string }[] = [];
  for (const id of Object.keys(GATEWAYS) as PaymentGatewayId[]) {
    const g = gateway(id);
    if (!g.isConfigured()) continue;
    const r = { gateway: id, matched: 0, missingLocally: [] as string[], amountDiffers: [] as string[] };
    try {
      const txns = (await g.listTransactions(from, to)).filter((t) => /^(success|successful)$/i.test(t.status) && t.reference.startsWith("CRSPAY-"));
      for (const t of txns) {
        const a = await db.query.paymentAttempts.findFirst({ where: eq(schema.paymentAttempts.reference, t.reference) });
        if (!a || !["success", "refund_pending", "refunded", "partially_refunded"].includes(a.status)) {
          r.missingLocally.push(t.reference);
          if (a) await verifyAttempt(a.reference, "job"); // self-heal: verify now
          continue;
        }
        if (Math.abs((a.amountPaid ?? a.amount) - t.amount) > 0.01 || a.currency !== t.currency) r.amountDiffers.push(t.reference);
        await db.update(schema.paymentAttempts).set({ reconciledAt: new Date(), fee: t.fee ?? a.fee, settledAmount: t.fee != null ? t.amount - t.fee : null }).where(eq(schema.paymentAttempts.id, a.id));
        r.matched++;
      }
      report.push(r);
    } catch (e) {
      report.push({ ...r, error: (e as Error).message });
    }
  }
  await db
    .insert(schema.settings)
    .values({ key: `reconciliation:${dayISO}`, value: report as never })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value: report as never, updatedAt: new Date() } });
  return report;
}

/* ── helpers ─────────────────────────────────────────────────────────────── */

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

