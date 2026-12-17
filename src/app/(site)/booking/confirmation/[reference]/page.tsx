import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CircleCheck, Download, FileText, Mail } from "lucide-react";
import { loadBookingForVisitor } from "@/server/bookings/load";
import { toView } from "@/server/bookings/view";
import { BookingSummary } from "@/components/booking/BookingSummary";
import { PriceBreakdownCard } from "@/components/booking/PriceBreakdownCard";
import { CheckoutSteps } from "@/components/booking/CheckoutSteps";
import { ButtonLink, buttonClasses } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Booking confirmed", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function ConfirmationPage({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  const { booking } = await loadBookingForVisitor(reference);
  if (!["confirmed", "completed"].includes(booking.status)) redirect(`/booking/${reference}`);
  const b = toView(booking);
  return (
    <div className="pb-20">
      <div className="border-b border-line bg-surface">
        <div className="container-page flex justify-end py-5">
          <CheckoutSteps current={3} />
        </div>
      </div>
      <div className="container-page grid gap-10 pt-10 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex flex-col gap-6">
          <div className="flex items-start gap-4">
            <span className="grid size-14 shrink-0 place-items-center rounded-full bg-success-soft text-success">
              <CircleCheck size={30} aria-hidden />
            </span>
            <div>
              <h1 className="type-h1">Your stay is confirmed</h1>
              <p className="mt-2 text-[1.0625rem] text-ink-soft">
                Thank you, {b.guest.firstName}. {b.property.name} has confirmed your booking.
              </p>
            </div>
          </div>
          <dl className="grid gap-px overflow-hidden rounded-[var(--radius-md)] border border-line bg-line sm:grid-cols-2">
            <div className="bg-surface p-5">
              <dt className="text-[0.8125rem] text-muted">Casa Rerri reference</dt>
              <dd className="mt-1 font-serif text-[1.75rem] font-semibold text-ink">{b.reference}</dd>
            </div>
            <div className="bg-surface p-5">
              <dt className="text-[0.8125rem] text-muted">Hotel confirmation</dt>
              <dd className="mt-1 font-serif text-[1.75rem] font-semibold text-ink">{b.hotelConfirmation}</dd>
            </div>
          </dl>
          <div className="flex flex-wrap gap-3">
            <a href={`/api/bookings/${b.reference}/voucher`} className={buttonClasses("accent", "lg")}>
              <Download size={18} aria-hidden /> Download voucher
            </a>
            <a href={`/api/bookings/${b.reference}/invoice`} className={buttonClasses("secondary", "lg")}>
              <FileText size={18} aria-hidden /> Download receipt
            </a>
          </div>
          <section className="rounded-[var(--radius-md)] border border-line bg-surface p-6">
            <h2 className="type-h3">What happens next</h2>
            <ul className="mt-4 space-y-3 text-[0.9375rem] text-ink-soft">
              <li className="flex gap-3">
                <Mail size={18} className="mt-0.5 shrink-0 text-bronze" aria-hidden /> We’ve sent your voucher and receipt to {b.guest.email}.
              </li>
              <li className="flex gap-3">
                <CircleCheck size={18} className="mt-0.5 shrink-0 text-bronze" aria-hidden /> At check-in, show your voucher and photo ID matching {b.guest.firstName} {b.guest.lastName}.
              </li>
              <li className="flex gap-3">
                <CircleCheck size={18} className="mt-0.5 shrink-0 text-bronze" aria-hidden /> Need to change or cancel? Manage it from your booking page.
              </li>
            </ul>
            <ButtonLink href={`/booking/${b.reference}`} variant="secondary" className="mt-5">
              Manage booking
            </ButtonLink>
          </section>
        </div>
        <aside className="flex flex-col gap-5">
          <BookingSummary b={b} />
          <PriceBreakdownCard b={b} paid title="Payment" />
        </aside>
      </div>
    </div>
  );
}
