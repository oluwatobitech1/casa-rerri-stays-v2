import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { loadBookingForVisitor } from "@/server/bookings/load";
import { toView } from "@/server/bookings/view";
import { BookingSummary } from "@/components/booking/BookingSummary";
import { PriceBreakdownCard } from "@/components/booking/PriceBreakdownCard";
import { CheckoutSteps } from "@/components/booking/CheckoutSteps";
import { HoldTimer } from "@/components/booking/HoldTimer";
import { GuestForm } from "./GuestForm";

export const metadata: Metadata = { title: "Guest details", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function GuestDetailsPage({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  const { booking } = await loadBookingForVisitor(reference);
  if (!["draft", "awaiting_payment"].includes(booking.status)) redirect(`/booking/${reference}`);
  const b = toView(booking);
  const back = `/hotel/${b.property.slug}?checkIn=${b.checkIn}&checkOut=${b.checkOut}&rooms=${b.rooms}&adults=${b.adults}${b.children ? `&children=${b.children}&ages=${b.childAges.join(",")}` : ""}`;
  return (
    <div className="pb-20">
      <div className="border-b border-line bg-surface">
        <div className="container-page flex flex-col gap-4 py-5 md:flex-row md:items-center md:justify-between">
          <Link href={back} className="inline-flex min-h-11 items-center gap-2 text-[0.875rem] font-semibold text-ink-soft hover:text-ink">
            <ArrowLeft size={16} aria-hidden /> Back to rooms
          </Link>
          <CheckoutSteps current={1} />
        </div>
      </div>
      <div className="container-page grid gap-10 pt-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-12 lg:pt-12">
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="type-h1">Who’s staying?</h1>
              <p className="mt-2 text-ink-soft">Fields are required unless marked optional. Booking reference {b.reference}.</p>
            </div>
            <HoldTimer until={b.holdExpiresAt} />
          </div>
          <GuestForm b={b} />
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
