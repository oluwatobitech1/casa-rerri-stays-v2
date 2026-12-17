import type { Metadata } from "next";
import { PartnerForm } from "./PartnerForm";

export const metadata: Metadata = { title: "List your property", description: "Apply to list your hotel or apartments on Casa Rerri Stays.", alternates: { canonical: "/partners" } };

export default function PartnersPage() {
  return (
    <div className="container-page grid gap-12 py-14 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,40rem)] lg:gap-16">
      <div>
        <h1 className="type-h1">List your property with Casa Rerri Stays</h1>
        <p className="mt-4 max-w-md text-[1.0625rem] text-ink-soft">
          Independent hotels and apartment owners can apply to reach guests who book with Casa Rerri. Tell us about your business and property — our team reviews every
          application before a listing goes live.
        </p>
        <ol className="mt-8 space-y-4 text-ink-soft">
          {["Apply with your business, property and payout details.", "We review your application and contact you.", "Once approved, we set up your rooms, rates and availability with you."].map((s, i) => (
            <li key={s} className="flex gap-4">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-espresso text-[0.875rem] font-bold text-ivory">{i + 1}</span>
              <span className="pt-1">{s}</span>
            </li>
          ))}
        </ol>
        <p className="mt-8 text-[0.875rem] text-muted">Bank details are encrypted when stored and are only visible to authorised Casa Rerri finance staff.</p>
      </div>
      <PartnerForm />
    </div>
  );
}
