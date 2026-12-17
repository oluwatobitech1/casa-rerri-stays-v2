import type { Metadata } from "next";
import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { Download, FileText, XCircle } from "lucide-react";
import { db, schema } from "@/server/db/client";
import { loadBookingForVisitor } from "@/server/bookings/load";
import { toView } from "@/server/bookings/view";
import { cancellable, cancellationQuote, fmt, successfulPaymentFull } from "@/server/bookings/service";
import { STATUS_LABELS } from "@/lib/booking-view";
import { formatDateTime } from "@/lib/format";
import { BookingSummary } from "@/components/booking/BookingSummary";
import { PriceBreakdownCard } from "@/components/booking/PriceBreakdownCard";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink, buttonClasses } from "@/components/ui/Button";
import { Notification } from "@/components/ui/States";
import { AutoRefresh } from "@/components/ui/AutoRefresh";

export const metadata: Metadata = { title: "Your booking", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function BookingDetailsPage({ params, searchParams }: { params: Promise<{ reference: string }>; searchParams: Promise<{ cancelled?: string }> }) {
  const { reference } = await params;
  const { cancelled } = await searchParams;
  const { booking } = await loadBookingForVisitor(reference);
  const b = toView(booking);
  const status = STATUS_LABELS[b.status];
  const [payment, pendingCancel, refunds] = await Promise.all([
    successfulPaymentFull(booking.id),
    db.query.cancellationRequests.findFirst({ where: and(eq(schema.cancellationRequests.bookingId, booking.id), eq(schema.cancellationRequests.status, "pending")) }),
    db.select().from(schema.refunds).where(eq(schema.refunds.bookingId, booking.id)),
  ]);
  const canCancel = cancellable(booking);
  const quote = canCancel ? await cancellationQuote(booking) : null;
  const unpaid = ["draft", "awaiting_payment"].includes(b.status);
  const docsReady = ["confirmed", "completed", "paid", "cancellation_requested"].includes(b.status);

  return (
    <div className="container-page pb-20 pt-10">
      {b.status === "paid" && <AutoRefresh seconds={6} maxTries={30} />}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[0.875rem] text-muted">Booking {b.reference}</p>
          <h1 className="type-h1 mt-1">{b.property.name}</h1>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge tone={status.tone}>{status.label}</Badge>
            {b.isDemo && <Badge tone="warning">Demonstration booking</Badge>}
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          {docsReady && (
            <a href={`/api/bookings/${b.reference}/voucher`} className={buttonClasses("primary", "md")}>
              <Download size={16} aria-hidden /> Voucher (PDF)
            </a>
          )}
          {payment && b.invoiceNumber && (
            <a href={`/api/bookings/${b.reference}/invoice`} className={buttonClasses("secondary", "md")}>
              <FileText size={16} aria-hidden /> Receipt (PDF)
            </a>
          )}
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-3">
        {cancelled === "requested" && (
          <Notification tone="success" title="Cancellation request received">
            We’ve emailed you a copy. We’ll confirm once the cancellation is processed.
          </Notification>
        )}
        {unpaid && (
          <Notification tone="warning" title="This booking isn’t paid yet">
            Rooms are only held for 20 minutes.{" "}
            <Link href={`/checkout/${b.reference}/review`} className="font-semibold underline">
              Continue to payment
            </Link>
          </Notification>
        )}
        {b.status === "paid" && (
          <Notification tone="info" title="Payment received — confirming with the hotel">
            This page updates automatically. We’ll email your voucher once the hotel confirms.
          </Notification>
        )}
        {b.status === "failed" && (
          <Notification tone="danger" title="The hotel couldn’t confirm this booking">
            Your payment is being refunded in full to your original payment method.
          </Notification>
        )}
        {pendingCancel && (
          <Notification tone="info" title="Cancellation requested">
            Refund due under the policy: {fmt(pendingCancel.refundAmount, b.currency)}. We’ll confirm once processed.
          </Notification>
        )}
        {refunds.map((r) => (
          <Notification key={r.id} tone={r.status === "processed" ? "success" : "info"} title={`Refund ${r.status === "processed" ? "processed" : r.status === "failed" ? "needs attention" : "in progress"}: ${fmt(r.amount, r.currency)}`}>
            {r.status === "processed" ? `Processed ${r.processedAt ? formatDateTime(r.processedAt) : ""}. It can take 5–10 working days to reach your account.` : "We’ll email you when it’s processed."}
          </Notification>
        ))}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex flex-col gap-6">
          <section className="rounded-[var(--radius-md)] border border-line bg-surface p-6">
            <h2 className="type-h3">Booking details</h2>
            <dl className="mt-4 grid gap-x-8 gap-y-4 text-[0.9375rem] sm:grid-cols-2">
              {[
                ["Lead guest", `${b.guest.firstName} ${b.guest.lastName}`],
                ["Email", b.guest.email],
                ["Phone", b.guest.phone],
                ["Hotel confirmation", b.hotelConfirmation ?? (b.status === "paid" ? "Confirming…" : "—")],
                ["Payment", payment ? `Paid via ${payment.gateway === "paystack" ? "Paystack" : "Flutterwave"} · ${payment.reference}` : "Not paid"],
                ["Invoice", b.invoiceNumber ?? "—"],
                ...(b.guest.additionalGuests.length ? [["Other guests", b.guest.additionalGuests.join(", ")]] : []),
                ...(b.guest.specialRequests ? [["Special requests", b.guest.specialRequests]] : []),
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[0.8125rem] text-muted">{k}</dt>
                  <dd className="break-words font-medium text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="rounded-[var(--radius-md)] border border-line bg-surface p-6">
            <h2 className="type-h3">Cancellation policy</h2>
            <ul className="mt-3 space-y-2 text-[0.9375rem] text-ink-soft">
              {b.cancellationPolicy.map((r, i) => (
                <li key={i}>{r.text}</li>
              ))}
            </ul>
            {canCancel && quote && !pendingCancel && (
              <div className="mt-5 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[0.9375rem] text-ink-soft">
                  If you cancel now, the refund due is <strong className="text-ink">{fmt(quote.refund, b.currency)}</strong>.
                </p>
                <ButtonLink href={`/booking/${b.reference}/cancel`} variant="secondary" icon={<XCircle size={16} aria-hidden />}>
                  Cancel booking
                </ButtonLink>
              </div>
            )}
          </section>
        </div>
        <aside className="flex flex-col gap-5">
          <BookingSummary b={b} />
          <PriceBreakdownCard b={b} paid={!!payment} title={payment ? "Payment" : "Price breakdown"} />
        </aside>
      </div>
    </div>
  );
}
