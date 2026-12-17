import type { Metadata } from "next";
import { LookupForm } from "./LookupForm";

export const metadata: Metadata = { title: "Find your booking", description: "Look up a Casa Rerri Stays booking with its reference and email address." };

export default function BookingLookupPage() {
  return (
    <div className="container-page grid gap-12 py-14 sm:py-20 lg:grid-cols-2 lg:gap-16">
      <div>
        <h1 className="type-h1">Find your booking</h1>
        <p className="mt-4 max-w-md text-[1.0625rem] text-ink-soft">
          Booked without an account? Enter your booking reference and the email you used. You can view your booking, download your voucher and receipt, and request a
          cancellation.
        </p>
        <p className="mt-6 text-[0.9375rem] text-ink-soft">Your reference starts with CRS- and is in your confirmation email.</p>
      </div>
      <LookupForm />
    </div>
  );
}
