import type { Metadata } from "next";
import { BadgeCheck, Building2, CreditCard, Globe2 } from "lucide-react";
import { PhotoSlot } from "@/components/media/PhotoSlot";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "About us",
  description: "Casa Rerri Stays brings Casa Rerri’s own apartments, selected partner hotels and international stays together, with secure payment in naira or US dollars.",
  alternates: { canonical: "/about" },
};

const PILLARS = [
  { icon: Building2, title: "Our own residences", body: "Casa Rerri runs its own serviced apartments. We know every one of them, and you can book them directly here." },
  { icon: BadgeCheck, title: "Partner hotels we vet", body: "Independent hotels and apartment owners apply to list with us. Each property is reviewed before it goes live." },
  { icon: Globe2, title: "Stays beyond Nigeria", body: "For trips abroad, we connect to established international hotel suppliers, with the same clear prices and policies." },
  { icon: CreditCard, title: "Pay the way that works", body: "Pay in naira or US dollars through Paystack or Flutterwave. Your booking is confirmed only once your payment is verified." },
];

export default function AboutPage() {
  return (
    <>
      <section className="bg-espresso-deep">
        <div className="container-page grid items-center gap-10 py-16 sm:py-24 lg:grid-cols-2">
          <div>
            <h1 className="type-display text-ivory">Hospitality we’d choose for ourselves.</h1>
            <p className="mt-6 max-w-lg text-[1.0625rem] text-ivory/75">
              Casa Rerri Stays started with Casa Rerri’s own apartments. Today it brings those residences, selected partner hotels and international stays together in
              one place — with honest prices, clear policies and secure payment.
            </p>
          </div>
          <PhotoSlot photo={{ alt: "Casa Rerri residence interior", tone: "clay" }} className="aspect-[4/3] rounded-[var(--radius-lg)]" sizes="(min-width:1024px) 600px, 100vw" />
        </div>
      </section>
      <section className="container-page py-20">
        <h2 className="type-h2 max-w-2xl">What you can expect when you book with us</h2>
        <ul className="mt-10 grid gap-px overflow-hidden rounded-[var(--radius-md)] border border-line bg-line sm:grid-cols-2">
          {PILLARS.map((p) => (
            <li key={p.title} className="flex flex-col gap-3 bg-surface p-8">
              <p.icon size={26} strokeWidth={1.6} className="text-bronze" aria-hidden />
              <h3 className="type-title text-[1.125rem]">{p.title}</h3>
              <p className="text-ink-soft">{p.body}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="bg-linen py-20">
        <div className="container-page grid gap-10 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <h2 className="type-h2">Own a hotel or apartments?</h2>
            <p className="mt-3 max-w-xl text-ink-soft">List your property with Casa Rerri Stays. Tell us about it, and our team will review it and set it up with you.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/partners" variant="primary" size="lg">
              List your property
            </ButtonLink>
            <ButtonLink href="/search" variant="secondary" size="lg">
              Explore stays
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
