import type { Metadata } from "next";
import Link from "next/link";
import { CreditCard, FileCheck2, Headset, LifeBuoy, Lock, MessageCircle, ShieldCheck, Timer } from "lucide-react";
import { HeroSearch } from "@/components/search/HeroSearch";
import { FeaturedHotelCard } from "@/components/hotel/HotelCard";
import { DestinationCard } from "@/components/hotel/DestinationCard";
import { CategoryCard } from "@/components/home/CategoryCard";
import { OfferCard } from "@/components/home/OfferCard";
import { TestimonialCard } from "@/components/home/TestimonialCard";
import { WhyBookSection } from "@/components/home/WhyBookSection";
import { ListPropertySection } from "@/components/home/ListPropertySection";
import { PhotoSlot } from "@/components/media/PhotoSlot";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ButtonLink } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";
import { JsonLd } from "@/components/seo/JsonLd";
import { accommodationCategories, featuredHotels, listDestinations, listOffers, listTestimonials, liveStays, suggestions } from "@/server/catalog";
import { formatShortDate } from "@/lib/dates";
import { getSetting } from "@/server/settings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "Casa Rerri Stays — Hotels, apartments and stays in Nigeria and beyond" },
  description: "Search and compare hotels, serviced apartments and Casa Rerri residences in Lagos, Abuja, Port Harcourt and more. See total prices up front and pay securely with Paystack.",
  alternates: { canonical: "/" },
};


const SECURITY = [
  { icon: Lock, text: "You pay on Paystack’s secure checkout — Casa Rerri never sees or stores your card details." },
  { icon: ShieldCheck, text: "Every payment is verified with the payment provider before a booking is confirmed." },
  { icon: Timer, text: "If a price changes before you pay, we show you the new price and ask before continuing." },
  { icon: FileCheck2, text: "Your details are handled in line with the Nigeria Data Protection Act 2023." },
];

export default async function HomePage() {
  const [partnerHotels, ownStays, destinations, sugg, offers, testimonials, categories, homepage, contact, liveLagos, liveAbuja] = await Promise.all([
    featuredHotels(3, { source: "partner" }),
    featuredHotels(3, { featuredOnly: false, source: "casa-rerri" }),
    listDestinations(),
    suggestions(),
    listOffers(),
    listTestimonials(),
    accommodationCategories(),
    getSetting("homepage"),
    getSetting("contact"),
    liveStays("Lagos"),
    liveStays("Abuja", 3),
  ]);
  const live = [liveLagos, liveAbuja].filter((l) => l.results.length > 0);
  const local = destinations.filter((d) => d.country === "Nigeria").slice(0, 6);
  const abroad = destinations.filter((d) => d.country !== "Nigeria");
  const verified = testimonials.filter((t) => t.verified);
  const anyDemo = [...partnerHotels, ...ownStays].some((f) => f.hotel.isDemo);
  const whatsapp = contact.whatsappNumber ? `https://wa.me/${contact.whatsappNumber}` : null;
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const sameAs = Object.values(contact.socials).filter((u) => /^https:\/\//.test(u));
  const structured = [
    {
      "@context": "https://schema.org",
      "@type": "TravelAgency",
      "@id": `${site}/#organization`,
      name: "Casa Rerri Stays",
      url: site,
      logo: `${site}/brand/logo-navy.png`,
      image: `${site}/opengraph-image.png`,
      description: "Online booking for hotels, serviced apartments and Casa Rerri residences in Nigeria and beyond, with total prices shown before payment.",
      areaServed: { "@type": "Country", name: "Nigeria" },
      currenciesAccepted: "NGN, USD",
      paymentAccepted: "Card, bank transfer (via Paystack or Flutterwave)",
      ...(contact.supportEmail || contact.supportPhone
        ? { contactPoint: { "@type": "ContactPoint", contactType: "customer support", ...(contact.supportEmail && { email: contact.supportEmail }), ...(contact.supportPhone && { telephone: contact.supportPhone }), availableLanguage: "English" } }
        : {}),
      ...(contact.address
        ? { address: { "@type": "PostalAddress", streetAddress: contact.address, addressCountry: "NG" } }
        : {}),
      ...(sameAs.length ? { sameAs } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${site}/#website`,
      name: "Casa Rerri Stays",
      url: site,
      publisher: { "@id": `${site}/#organization` },
      potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${site}/search?destination={search_term_string}` }, "query-input": "required name=search_term_string" },
    },
  ];

  return (
    <>
      <JsonLd data={structured} />
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="relative isolate overflow-hidden bg-navy" aria-labelledby="hero-title">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(80%_120%_at_100%_0%,#0b347a_0%,transparent_60%)]" aria-hidden />
        <div className={homepage.heroImageUrl ? "container-page grid items-center gap-10 pb-32 pt-12 sm:pt-16 lg:grid-cols-[1.1fr_0.9fr] lg:pb-40" : "container-page pb-32 pt-12 sm:pt-20 lg:pb-40"}>
          <div className="max-w-2xl">
            <p className="type-eyebrow text-gold">Hotels · Apartments · Casa Rerri residences</p>
            <h1 id="hero-title" className="type-display mt-4 text-white">
              Find Your Perfect Stay.
            </h1>
            <p className="mt-5 max-w-xl text-[1.0625rem] leading-relaxed text-white/80 sm:text-lg">
              Discover exceptional stays, compare prices and book your next experience with Casa Rerri.
            </p>
            <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2.5 text-[0.875rem] font-medium text-white/85">
              <li className="flex items-center gap-2">
                <ShieldCheck size={17} className="text-gold" aria-hidden /> Secure payment with Paystack
              </li>
              <li className="flex items-center gap-2">
                <CreditCard size={17} className="text-gold" aria-hidden /> Total price shown before you pay
              </li>
              <li className="flex items-center gap-2">
                <Timer size={17} className="text-gold" aria-hidden /> Room held for 20 minutes at checkout
              </li>
            </ul>
          </div>
          {homepage.heroImageUrl && (
            <PhotoSlot
              photo={{ src: homepage.heroImageUrl, alt: homepage.heroImageAlt || "Casa Rerri accommodation", tone: "dusk" }}
              className="hidden aspect-[4/3] rounded-[var(--radius-lg)] shadow-[var(--shadow-raised)] lg:block"
              priority
              sizes="(min-width: 1024px) 45vw, 1px"
            />
          )}
        </div>
      </section>
      <div id="search" className="container-page relative z-10 -mt-24 scroll-mt-28 lg:-mt-28">
        <HeroSearch suggestions={sugg} types={categories.map((c) => c.type)} />
      </div>

      {/* ── Live stays: real availability and prices from connected sources ── */}
      {live.map((l, k) => {
        const q = new URLSearchParams({ destination: l.destination, checkIn: l.checkIn, checkOut: l.checkOut, rooms: "1", adults: "2" }).toString();
        return (
          <section key={l.destination} className={k === 0 ? "pt-16 sm:pt-20" : "pt-12 sm:pt-14"} aria-labelledby={`live-${l.destination}`}>
            <div className="container-page">
              <Reveal>
                <SectionHeading
                  eyebrow={k === 0 ? "Live availability" : undefined}
                  title={<span id={`live-${l.destination}`}>Hotels in {l.destination}</span>}
                  intro={`Real prices for 2 adults, ${formatShortDate(l.checkIn)} – ${formatShortDate(l.checkOut)}. Choose your own dates on any hotel.`}
                  action={
                    <ButtonLink href={`/search?${q}`} variant="secondary">
                      See all {l.destination} stays
                    </ButtonLink>
                  }
                />
              </Reveal>
              <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {l.results.map((r, i) => (
                  <Reveal as="li" key={`${r.hotel.source}-${r.hotel.id}`} delay={(i % 3) * 70}>
                    <FeaturedHotelCard hotel={r.hotel} fromNightly={r.from.nightly} href={`/hotel/${r.hotel.slug}?${q}`} className="h-full" />
                  </Reveal>
                ))}
              </ul>
            </div>
          </section>
        );
      })}

      {/* ── Popular destinations ─────────────────────────────── */}
      <section id="destinations" className="scroll-mt-20 pb-16 pt-16 sm:pb-20 sm:pt-20" aria-labelledby="destinations-title">
        <div className="container-page">
          <Reveal>
            <SectionHeading title={<span id="destinations-title">Popular destinations in Nigeria</span>} intro="Pick a city to see every available stay for your dates." />
          </Reveal>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {local.map((d, i) => (
              <Reveal as="li" key={d.id} delay={(i % 3) * 70} className={i < 2 ? "lg:col-span-2" : undefined}>
                <DestinationCard destination={d} className="h-full" tall={i < 2} />
              </Reveal>
            ))}
          </ul>
          {abroad.length > 0 && (
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <span className="mr-1 text-[0.9375rem] font-semibold text-ink">Travelling abroad?</span>
              {abroad.map((d) => (
                <Link
                  key={d.id}
                  href={`/search?destination=${encodeURIComponent(d.name)}`}
                  className="inline-flex h-10 items-center rounded-full border border-line-strong bg-surface px-4 text-[0.875rem] font-semibold text-ink transition hover:border-navy hover:text-navy"
                >
                  {d.name}, {d.country}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── Featured hotels ──────────────────────────────────── */}
      {partnerHotels.length > 0 && (
        <section className="bg-surface py-16 sm:py-20" aria-labelledby="featured-title">
          <div className="container-page">
            <Reveal>
              <SectionHeading
                title={<span id="featured-title">Featured hotels</span>}
                intro="Partner hotels chosen for comfort, service and location."
                action={
                  <ButtonLink href="/search" variant="secondary">
                    See all stays
                  </ButtonLink>
                }
              />
            </Reveal>
            {anyDemo && <p className="mt-3 text-[0.875rem] font-medium text-warning">Listings marked “Demonstration” are sample properties while Casa Rerri’s inventory is being loaded.</p>}
            <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {partnerHotels.map((f, i) => (
                <Reveal as="li" key={f.hotel.id} delay={(i % 3) * 70}>
                  <FeaturedHotelCard hotel={f.hotel} fromNightly={f.fromNightly} className="h-full" />
                </Reveal>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ── Casa Rerri properties ────────────────────────────── */}
      {ownStays.length > 0 && (
        <section className="py-16 sm:py-20" aria-labelledby="own-title">
          <div className="container-page">
            <Reveal>
              <SectionHeading eyebrow="Run by Casa Rerri" title={<span id="own-title">Casa Rerri residences</span>} intro="Serviced apartments managed by our own team, from check-in to housekeeping." />
            </Reveal>
            <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {ownStays.map((f, i) => (
                <Reveal as="li" key={f.hotel.id} delay={(i % 3) * 70}>
                  <FeaturedHotelCard hotel={f.hotel} fromNightly={f.fromNightly} className="h-full" />
                </Reveal>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ── Recommended accommodation (by type) ──────────────── */}
      {categories.length > 0 && (
        <section className="bg-surface py-16 sm:py-20" aria-labelledby="types-title">
          <div className="container-page">
            <Reveal>
              <SectionHeading title={<span id="types-title">Browse by type of stay</span>} intro="Hotels, apartments and serviced residences — choose what suits your trip." />
            </Reveal>
            <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {categories.map((c, i) => (
                <Reveal as="li" key={c.type} delay={(i % 4) * 60}>
                  <CategoryCard {...c} />
                </Reveal>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ── Special offers (admin-managed) ───────────────────── */}
      {offers.length > 0 && (
        <section id="offers" className="scroll-mt-20 py-16 sm:py-20" aria-labelledby="offers-title">
          <div className="container-page">
            <Reveal>
              <SectionHeading title={<span id="offers-title">Special offers</span>} intro="Current promotions from Casa Rerri and partner properties." />
            </Reveal>
            <ul className="mt-8 grid gap-6 lg:grid-cols-2">
              {offers.map((o, i) => (
                <Reveal as="li" key={o.id} delay={(i % 2) * 70}>
                  <OfferCard offer={o} />
                </Reveal>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ── Trust & security + support ───────────────────────── */}
      <section className="py-16 sm:py-20" aria-labelledby="trust-title">
        <div className="container-page grid gap-6 lg:grid-cols-[1.25fr_1fr]">
          <Reveal className="rounded-[var(--radius-lg)] border border-line bg-surface p-7 sm:p-9">
            <p className="type-eyebrow">Trust and security</p>
            <h2 id="trust-title" className="type-h2 mt-3">
              Book with confidence
            </h2>
            <ul className="mt-6 grid gap-4">
              {SECURITY.map((s) => (
                <li key={s.text} className="flex gap-3.5">
                  <s.icon size={20} className="mt-0.5 shrink-0 text-deep-blue" aria-hidden />
                  <span className="text-[0.9375rem] text-ink-soft">{s.text}</span>
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={80} className="flex flex-col rounded-[var(--radius-lg)] bg-navy p-7 text-white sm:p-9">
            <p className="type-eyebrow text-gold">Customer support</p>
            <h2 className="type-h2 mt-3 text-white">We’re here to help</h2>
            <p className="mt-3 text-[0.9375rem] text-white/75">Questions about a booking, payment or cancellation? Have your booking reference ready and reach us here.</p>
            {(contact.supportHours || contact.supportEmail || contact.supportPhone) && (
              <dl className="mt-5 grid gap-1.5 text-[0.9375rem]">
                {contact.supportHours && <div><dt className="sr-only">Hours</dt><dd className="text-white/85">{contact.supportHours}</dd></div>}
                {contact.supportEmail && <div><dt className="sr-only">Email</dt><dd><a href={`mailto:${contact.supportEmail}`} className="font-semibold text-white underline-offset-2 hover:underline">{contact.supportEmail}</a></dd></div>}
                {contact.supportPhone && <div><dt className="sr-only">Phone</dt><dd><a href={`tel:${contact.supportPhone}`} className="font-semibold text-white underline-offset-2 hover:underline">{contact.supportPhone}</a></dd></div>}
              </dl>
            )}
            <div className="mt-auto flex flex-wrap gap-3 pt-7">
              <ButtonLink href="/contact" variant="accent" icon={<Headset size={17} aria-hidden />}>
                Contact support
              </ButtonLink>
              {whatsapp && (
                <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-[var(--radius-sm)] border border-white/30 px-5 text-[0.9375rem] font-semibold text-white hover:bg-white/10">
                  <MessageCircle size={17} aria-hidden /> WhatsApp
                </a>
              )}
              <Link href="/help" className="inline-flex h-11 items-center gap-2 rounded-[var(--radius-sm)] px-3 text-[0.9375rem] font-semibold text-white/85 hover:text-white">
                <LifeBuoy size={17} aria-hidden /> Help and FAQs
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Verified guest feedback (only when real reviews exist) ── */}
      {verified.length > 0 && (
        <section className="bg-surface py-16 sm:py-20" aria-labelledby="testimonials-title">
          <div className="container-page">
            <Reveal>
              <SectionHeading title={<span id="testimonials-title">What guests say</span>} intro="Feedback from guests who have stayed with us." />
            </Reveal>
            <ul className="mt-8 grid gap-6 md:grid-cols-3">
              {verified.map((t, i) => (
                <Reveal as="li" key={t.id} delay={i * 70}>
                  <TestimonialCard quote={t.quote} author={t.author} context={t.context} verified={t.verified} />
                </Reveal>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ── Why book with Casa Rerri (last section, just above the footer) ── */}
      <WhyBookSection />

      {/* ── List your property (partner call-to-action) ── */}
      <ListPropertySection />
    </>
  );
}
