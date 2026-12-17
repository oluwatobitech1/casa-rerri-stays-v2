import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, CreditCard, Headset, Layers, Search, ShieldCheck } from "lucide-react";
import { SearchForm } from "@/components/search/SearchForm";
import { FeaturedHotelCard } from "@/components/hotel/HotelCard";
import { DestinationCard } from "@/components/hotel/DestinationCard";
import { CategoryCard } from "@/components/home/CategoryCard";
import { OfferCard } from "@/components/home/OfferCard";
import { TestimonialCard } from "@/components/home/TestimonialCard";
import { PhotoSlot } from "@/components/media/PhotoSlot";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ButtonLink } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";
import { accommodationCategories, featuredHotels, listDestinations, listOffers, listTestimonials, suggestions } from "@/server/catalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "Casa Rerri Stays — Hotels, apartments and stays in Nigeria and beyond" },
  description: "Search and compare hotels, serviced apartments and Casa Rerri residences in Lagos, Abuja, Port Harcourt and more. See total prices up front and pay securely with Paystack.",
  alternates: { canonical: "/" },
};

/** Benefits — each one describes something the product actually does today. */
const REASONS = [
  { icon: Search, title: "Convenient hotel discovery", body: "Search by city, area or hotel name, then filter by price, stars, facilities, meal plan and free cancellation." },
  { icon: CalendarCheck, title: "Easy online reservations", body: "Choose a room, add guest details and book in a few steps. Your room is held for 20 minutes while you check out." },
  { icon: CreditCard, title: "Secure payment processing", body: "Pay on Paystack’s secure checkout. Casa Rerri never sees or stores your card details, and every payment is verified before confirmation." },
  { icon: Layers, title: "Multiple accommodation options", body: "Casa Rerri’s own residences, partner hotels and international stays, side by side with total prices including taxes." },
  { icon: Headset, title: "Dedicated booking support", body: "Message our team from the Contact page with your booking reference and we’ll find your booking straight away." },
];

export default async function HomePage() {
  const [featured, destinations, sugg, offers, testimonials, categories] = await Promise.all([
    featuredHotels(6),
    listDestinations(),
    suggestions(),
    listOffers(),
    listTestimonials(),
    accommodationCategories(),
  ]);
  const local = destinations.filter((d) => d.country === "Nigeria").slice(0, 6);
  const abroad = destinations.filter((d) => d.country !== "Nigeria");
  // keep whole rows on the three-column desktop grid
  const shown = featured.length > 3 ? featured.slice(0, Math.floor(featured.length / 3) * 3) : featured;
  const anyDemo = shown.some((f) => f.hotel.isDemo);

  return (
    <>
      {/* ── B + C. Hero and search ─────────────────────────── */}
      <section className="relative isolate overflow-hidden bg-espresso-deep" aria-labelledby="hero-title">
        <PhotoSlot photo={{ alt: "Evening light over a Casa Rerri residence", tone: "dusk" }} className="absolute inset-0 -z-10" priority sizes="100vw" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-espresso-deep/85 via-espresso-deep/45 to-transparent" aria-hidden />
        <div className="container-page pb-10 pt-14 sm:pt-24 lg:pb-14 lg:pt-28">
          <div className="max-w-3xl">
            <h1 id="hero-title" className="type-display text-ivory">
              Find your perfect stay, <span className="text-gold">wherever life takes you.</span>
            </h1>
            <p className="mt-5 max-w-xl text-[1.0625rem] leading-relaxed text-ivory/80 sm:text-lg">
              Discover comfortable hotels and beautiful stays, compare your options and book your next experience with Casa Rerri Stays.
            </p>
          </div>
          <div id="search" className="mt-9 scroll-mt-28 sm:mt-12">
            <SearchForm suggestions={sugg} />
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[0.875rem] text-ivory/75">
            <li className="flex items-center gap-2">
              <ShieldCheck size={16} className="text-gold" aria-hidden /> Secure payment with Paystack
            </li>
            <li className="flex items-center gap-2">
              <CreditCard size={16} className="text-gold" aria-hidden /> Total prices with taxes shown before you pay
            </li>
          </ul>
        </div>
      </section>

      {/* ── D. Featured hotels ─────────────────────────────── */}
      <section className="py-20 sm:py-24" aria-labelledby="featured-title">
        <div className="container-page">
          <Reveal>
            <SectionHeading
              title={<span id="featured-title">Featured stays</span>}
              intro="Residences Casa Rerri runs itself and partner hotels, chosen for comfort, service and location."
              action={
                <ButtonLink href="/search" variant="secondary">
                  Explore all hotels
                </ButtonLink>
              }
            />
          </Reveal>
          {anyDemo && <p className="mt-4 text-[0.875rem] text-warning">Properties marked “Demonstration” are sample listings while Casa Rerri’s inventory is being loaded.</p>}
          <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((f, i) => (
              <Reveal as="li" key={f.hotel.id} delay={(i % 3) * 80}>
                <FeaturedHotelCard hotel={f.hotel} fromNightly={f.fromNightly} className="h-full" />
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      {/* ── E. Popular destinations ────────────────────────── */}
      <section id="destinations" className="scroll-mt-20 bg-linen py-20 sm:py-24" aria-labelledby="destinations-title">
        <div className="container-page">
          <Reveal>
            <SectionHeading title={<span id="destinations-title">Popular destinations in Nigeria</span>} intro="Start with a city and see every available stay for your dates." />
          </Reveal>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {local.map((d, i) => (
              <Reveal as="li" key={d.id} delay={(i % 3) * 80}>
                <DestinationCard destination={d} className="h-full" />
              </Reveal>
            ))}
          </ul>
          {abroad.length > 0 && (
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <span className="text-[0.9375rem] font-semibold text-ink">Travelling abroad?</span>
              {abroad.map((d) => (
                <Link
                  key={d.id}
                  href={`/search?destination=${encodeURIComponent(d.name)}`}
                  className="inline-flex h-10 items-center rounded-full border border-line-strong bg-surface px-4 text-[0.875rem] font-medium text-ink transition hover:border-bronze hover:text-bronze-deep"
                >
                  {d.name}, {d.country}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── F. Why choose Casa Rerri Stays ─────────────────── */}
      <section className="py-20 sm:py-24" aria-labelledby="why-title">
        <div className="container-page">
          <Reveal>
            <SectionHeading title={<span id="why-title">Why choose Casa Rerri Stays?</span>} intro="Everything you need to find, compare and book a stay in one place." />
          </Reveal>
          <ul className="mt-10 grid gap-px overflow-hidden rounded-[var(--radius-md)] border border-line bg-line sm:grid-cols-2 lg:grid-cols-5">
            {REASONS.map((r, i) => (
              <Reveal as="li" key={r.title} delay={i * 60} className="flex flex-col gap-3 bg-surface p-6">
                <r.icon size={26} strokeWidth={1.6} className="text-bronze" aria-hidden />
                <h3 className="type-title">{r.title}</h3>
                <p className="text-[0.9375rem] text-ink-soft">{r.body}</p>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      {/* ── G. Special offers (admin-managed) ──────────────── */}
      {offers.length > 0 && (
        <section className="bg-linen py-20 sm:py-24" aria-labelledby="offers-title">
          <div className="container-page">
            <Reveal>
              <SectionHeading title={<span id="offers-title">Special offers</span>} intro="Current promotions from Casa Rerri and partner properties." />
            </Reveal>
            <ul className="mt-10 grid gap-6 lg:grid-cols-2">
              {offers.map((o, i) => (
                <Reveal as="li" key={o.id} delay={(i % 2) * 80}>
                  <OfferCard offer={o} />
                </Reveal>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ── H. Apartments and other accommodation ──────────── */}
      {categories.length > 0 && (
        <section className="py-20 sm:py-24" aria-labelledby="types-title">
          <div className="container-page">
            <Reveal>
              <SectionHeading title={<span id="types-title">Apartments, hotels and more</span>} intro="Choose the kind of stay that suits your trip." />
            </Reveal>
            <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {categories.map((c, i) => (
                <Reveal as="li" key={c.type} delay={(i % 4) * 60}>
                  <CategoryCard {...c} />
                </Reveal>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ── I. Testimonials ────────────────────────────────── */}
      {testimonials.length > 0 && (
        <section className="bg-linen py-20 sm:py-24" aria-labelledby="testimonials-title">
          <div className="container-page">
            <Reveal>
              <SectionHeading title={<span id="testimonials-title">What guests say</span>} intro="Feedback from guests who have stayed with us." />
            </Reveal>
            <ul className="mt-10 grid gap-6 md:grid-cols-3">
              {testimonials.map((t, i) => (
                <Reveal as="li" key={t.id} delay={i * 80}>
                  <TestimonialCard quote={t.quote} author={t.author} context={t.context} verified={t.verified} />
                </Reveal>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ── J. Call to action ──────────────────────────────── */}
      <section className="container-page py-20 sm:py-24">
        <Reveal className="grid overflow-hidden rounded-[var(--radius-lg)] bg-espresso md:grid-cols-2">
          <div className="flex flex-col justify-center gap-6 p-8 sm:p-12 lg:p-16">
            <h2 className="type-h1 text-ivory">Your next great stay starts here.</h2>
            <p className="max-w-md text-ivory/75">Search by city or hotel, compare rooms and total prices, and book in a few minutes on any device.</p>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/search" variant="inverse" size="lg">
                Explore hotels
              </ButtonLink>
              <ButtonLink href="#search" variant="ghost" size="lg" className="text-ivory hover:bg-ivory/10">
                Back to search
              </ButtonLink>
            </div>
          </div>
          <PhotoSlot photo={{ alt: "Guest arriving at a Casa Rerri residence", tone: "clay" }} className="min-h-64 md:min-h-full" sizes="50vw" />
        </Reveal>
      </section>
    </>
  );
}
