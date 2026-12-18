import type { Metadata } from "next";
import { ChevronDown, FileSearch, Headset, MessageCircle } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { getSetting } from "@/server/settings";

export const metadata: Metadata = {
  title: "Help and FAQs",
  description: "Answers about searching, booking, paying, cancelling and finding your Casa Rerri Stays booking.",
  alternates: { canonical: "/help" },
};

import { FAQ } from "@/content/faq";
import { JsonLd } from "@/components/seo/JsonLd";

export default async function HelpPage() {
  const contact = await getSetting("contact");
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.flatMap((g) => g.items.map((it) => ({ "@type": "Question", name: it.q, acceptedAnswer: { "@type": "Answer", text: it.a } }))),
  };
  return (
    <>
      <JsonLd data={faqLd} />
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
        <aside className="flex flex-col gap-4 lg:sticky lg:top-[144px] lg:self-start">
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
