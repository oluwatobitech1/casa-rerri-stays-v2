import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadBookingForVisitor } from "@/server/bookings/load";
import { cancellable, cancellationQuote, fmt } from "@/server/bookings/service";
import { CancelForm } from "./CancelForm";

export const metadata: Metadata = { title: "Cancel booking", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function CancelPage({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  const { booking: b } = await loadBookingForVisitor(reference);
  if (!cancellable(b)) redirect(`/booking/${reference}`);
  const q = await cancellationQuote(b);
  return (
    <div className="container-page max-w-3xl py-14">
      <h1 className="type-h1">Cancel your booking</h1>
      <p className="mt-3 text-ink-soft">
        {b.propertySnapshot.name} · {b.checkIn} to {b.checkOut} · {b.reference}
      </p>
      <section className="mt-8 rounded-[var(--radius-md)] border border-line bg-surface p-6 sm:p-8">
        <h2 className="type-h3">What you’ll get back</h2>
        <dl className="mt-5 space-y-3 text-[0.9375rem]">
          <div className="flex justify-between gap-4">
            <dt className="text-ink-soft">Amount paid</dt>
            <dd className="font-medium tabular-nums text-ink">{fmt(b.total, b.currency)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-soft">Cancellation charge under the policy</dt>
            <dd className="font-medium tabular-nums text-danger">− {fmt(q.penalty, b.currency)}</dd>
          </div>
          {q.serviceChargeKept > 0 && (
            <div className="flex justify-between gap-4">
              <dt className="text-ink-soft">Service charge (non-refundable)</dt>
              <dd className="font-medium tabular-nums text-danger">− {fmt(q.serviceChargeKept, b.currency)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-4 border-t border-line pt-4">
            <dt className="font-semibold text-ink">Refund to your original payment method</dt>
            <dd className="text-[1.5rem] font-bold tabular-nums text-ink">{fmt(q.refund, b.currency)}</dd>
          </div>
        </dl>
        <ul className="mt-6 space-y-1.5 border-t border-line pt-5 text-[0.875rem] text-ink-soft">
          {b.cancellationPolicy.map((r, i) => (
            <li key={i}>{r.text}</li>
          ))}
        </ul>
      </section>
      <CancelForm reference={b.reference} refund={fmt(q.refund, b.currency)} />
    </div>
  );
}
