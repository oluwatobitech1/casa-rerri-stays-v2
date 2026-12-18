import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Pencil } from "lucide-react";
import { loadBookingForVisitor } from "@/server/bookings/load";
import { toView } from "@/server/bookings/view";
import { availableGateways } from "@/server/payments/service";
import { BookingSummary } from "@/components/booking/BookingSummary";
import { PriceBreakdownCard } from "@/components/booking/PriceBreakdownCard";
import { CheckoutSteps } from "@/components/booking/CheckoutSteps";
import { HoldTimer } from "@/components/booking/HoldTimer";
import { ReviewForm } from "./ReviewForm";

export const metadata: Metadata = { title: "Review and pay", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function ReviewPage({ params, searchParams }: { params: Promise<{ reference: string }>; searchParams: Promise<{ retry?: string }> }) {
  const { reference } = await params;
  const { retry } = await searchParams;
  const { booking } = await loadBookingForVisitor(reference);
  if (!["draft", "awaiting_payment"].includes(booking.status)) redirect(`/booking/${reference}`);
  if (!booking.guestEmail) redirect(`/checkout/${reference}`);
  const b = toView(booking);
  const gw = await availableGateways(booking);
  const options = gw.list.map((g) => ({
    id: g.id,
    label: g.label,
    usable: g.usable,
    note: !g.enabled ? "Temporarily unavailable" : !g.configured ? "Not available yet" : g.demoBlocked ? "Not available for demonstration listings" : !g.currencyOk ? `Not available for ${b.currency}` : null,
  }));
  return (
    <div className="pb-20">
      <div className="border-b border-line bg-surface">
        <div className="container-page flex flex-col gap-4 py-5 md:flex-row md:items-center md:justify-between">
          <Link href={`/checkout/${reference}`} className="inline-flex min-h-11 items-center gap-2 text-[0.875rem] font-semibold text-ink-soft hover:text-ink">
            <ArrowLeft size={16} aria-hidden /> Guest details
          </Link>
          <CheckoutSteps current={2} />
        </div>
      </div>
      <div className="container-page grid gap-10 pt-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-12 lg:pt-12">
        <div className="flex flex-col gap-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="type-h1">Review and pay</h1>
              <p className="mt-2 text-ink-soft">Check everything below. We’ll confirm the latest price and availability with the hotel before you pay.</p>
            </div>
            <HoldTimer until={b.holdExpiresAt} />
          </div>

          <section aria-labelledby="guest-title" className="rounded-[var(--radius-md)] border border-line bg-surface p-5 sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <h2 id="guest-title" className="type-h3">
                Guest details
              </h2>
              <Link href={`/checkout/${reference}`} className="inline-flex min-h-11 items-center gap-1.5 text-[0.875rem] font-semibold text-bronze-deep hover:underline">
                <Pencil size={14} aria-hidden /> Edit
              </Link>
            </div>
            <dl className="mt-4 grid gap-x-8 gap-y-3 text-[0.9375rem] sm:grid-cols-2">
              {[
                ["Lead guest", `${b.guest.firstName} ${b.guest.lastName}`],
                ["Email", b.guest.email],
                ["Phone", b.guest.phone],
                ["Nationality", b.guest.nationality],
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

          <ReviewForm b={b} options={options} recommended={gw.recommended} retry={retry === "1"} />
        </div>
        <aside aria-label="Booking summary" className="order-first lg:order-none">
          <div className="flex flex-col gap-5 lg:sticky lg:top-[144px]">
            <BookingSummary b={b} />
            <PriceBreakdownCard b={b} />
          </div>
        </aside>
      </div>
    </div>
  );
}
