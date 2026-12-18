import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown, FileSearch, Headset, MessageCircle } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { getSetting } from "@/server/settings";

export const metadata: Metadata = {
  title: "Help and FAQs",
  description: "Answers about searching, booking, paying, cancelling and finding your Casa Rerri Stays booking.",
  alternates: { canonical: "/help" },
};

/** Answers describe how the platform works today; policies per stay are shown on each room before booking. */
const FAQ: { topic: string; items: { q: string; a: React.ReactNode }[] }[] = [
  {
    topic: "Booking",
    items: [
      { q: "How do I book a stay?", a: "Search by city, area or hotel name, choose your dates and guests, pick a room, enter the lead guest’s details and pay. Your booking reference looks like CRS-261218-AB3CD." },
      { q: "How long is my room held while I pay?", a: "Your selected room is held for 20 minutes from the moment you choose it. If the hold runs out, search again — availability and price are checked again before you pay." },
      { q: "Can I book without creating an account?", a: "Yes. You can book as a guest. Use your booking reference and email on the Find a booking page to see it later, or create an account to keep all your bookings in one place." },
      { q: "When is my booking confirmed?", a: "Only after your payment has been verified with the payment provider and the property has accepted the reservation. You’ll then see a confirmation page with your voucher and receipt." },
    ],
  },
  {
    topic: "Prices and payment",
    items: [
      { q: "Which payment methods can I use?", a: "Payments go through Paystack (and Flutterwave where enabled) on their secure checkout pages. Casa Rerri never sees or stores your card details." },
      { q: "Are taxes included in the price?", a: "The total you pay is shown before checkout, with VAT and any service charge listed separately in the price breakdown." },
      { q: "Can I pay in US dollars?", a: "You can view prices in naira or US dollars. Whether you can pay in dollars depends on the payment options enabled for your booking, which are shown at checkout." },
      { q: "What if the price changes before I pay?", a: "We re-check the price and availability just before payment. If anything changed, we show you the new price and ask you to confirm before continuing." },
    ],
  },
  {
    topic: "Changes and cancellations",
    items: [
      { q: "How do I cancel?", a: "Open your booking (from My bookings, or Find a booking with your reference and email) and choose Request cancellation. The room’s cancellation policy and any charge are shown before you confirm." },
      { q: "Will I get a refund?", a: "Refunds follow the cancellation policy shown on your room when you booked. Approved refunds are returned to your original payment method; your bank’s processing time applies." },
    ],
  },
  {
    topic: "After booking",
    items: [
      { q: "Where are my voucher and receipt?", a: "On your confirmation page and in your booking details you can download a PDF voucher and an invoice/receipt at any time." },
      { q: "I can’t find my booking", a: <>Use <Link href="/booking" className="font-semibold text-deep-blue hover:underline">Find a booking</Link> with your booking reference and the email used to book. If that doesn’t work, contact us with your reference.</> },
    ],
  },
];

export default async function HelpPage() {
  const contact = await getSetting("contact");
  return (
    <>
      <section className="bg-navy">
        <div className="container-page py-14 sm:py-20">
          <p className="type-eyebrow text-gold">Help centre</p>
          <h1 className="type-h1 mt-3 text-white">How can we help?</h1>
          <p className="mt-4 max-w-xl text-[1.0625rem] text-white/75">Answers to common questions about booking, payment and cancellations.</p>
        </div>
      </section>
      <div className="container-page grid gap-10 py-14 lg:grid-cols-[1fr_320px] lg:py-16">
        <div className="flex flex-col gap-10">
          {FAQ.map((g) => (
            <section key={g.topic} aria-labelledby={`faq-${g.topic}`}>
              <h2 id={`faq-${g.topic}`} className="type-h3">
                {g.topic}
              </h2>
              <div className="mt-4 divide-y divide-line overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface">
                {g.items.map((it) => (
                  <details key={it.q} className="group">
                    <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-3.5 text-[1rem] font-semibold text-ink hover:bg-ivory [&::-webkit-details-marker]:hidden">
                      {it.q}
                      <ChevronDown size={18} className="shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
                    </summary>
                    <div className="px-5 pb-5 text-[0.9375rem] leading-relaxed text-ink-soft">{it.a}</div>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
        <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-[var(--radius-md)] border border-line bg-surface p-6">
            <FileSearch size={22} className="text-deep-blue" aria-hidden />
            <h2 className="type-title mt-3">Find your booking</h2>
            <p className="mt-1.5 text-[0.9375rem] text-ink-soft">Use your booking reference and email to view, download or cancel.</p>
            <ButtonLink href="/booking" variant="secondary" className="mt-4" fullWidth>
              Find a booking
            </ButtonLink>
          </div>
          <div className="rounded-[var(--radius-md)] bg-navy p-6 text-white">
            <Headset size={22} className="text-gold" aria-hidden />
            <h2 className="type-title mt-3 text-white">Still need help?</h2>
            <p className="mt-1.5 text-[0.9375rem] text-white/75">Send us a message with your booking reference and we’ll reply as soon as we can.</p>
            <ButtonLink href="/contact" variant="accent" className="mt-4" fullWidth>
              Contact support
            </ButtonLink>
            {contact.whatsappNumber && (
              <a href={`https://wa.me/${contact.whatsappNumber}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[var(--radius-sm)] border border-white/30 text-[0.9375rem] font-semibold hover:bg-white/10">
                <MessageCircle size={17} aria-hidden /> WhatsApp us
              </a>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
