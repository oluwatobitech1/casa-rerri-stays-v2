import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Clock, CreditCard, MapPin, ShieldCheck } from "lucide-react";
import { criteriaFromParams, validateCriteria } from "@/lib/search-params";
import { getHotelPriced, getOwnHotelMeta, parseHotelSlug } from "@/server/catalog";
import { HotelGallery } from "@/components/hotel/HotelGallery";
import { AmenityList } from "@/components/hotel/AmenityList";
import { SourceBadge } from "@/components/hotel/SourceBadge";
import { RoomSelector } from "@/components/hotel/RoomSelector";
import { GuestRating, StarRating } from "@/components/ui/Rating";
import { EmptyState, ErrorMessage } from "@/components/ui/States";
import { HotelBookingPanel } from "./HotelRooms";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const toParams = (sp: Record<string, string | string[] | undefined>) => ({ get: (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : null) });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const h = parseHotelSlug(slug).source === "casa-rerri" ? await getOwnHotelMeta(slug) : null;
  if (!h) return { title: "Hotel", robots: { index: false } };
  return {
    title: `${h.name}, ${h.city}`,
    description: h.summary,
    alternates: { canonical: `/hotel/${h.slug}` },
    openGraph: { title: `${h.name} — Casa Rerri Stays`, description: h.summary, type: "website", url: `/hotel/${h.slug}` },
    robots: h.isDemo ? { index: false } : undefined,
  };
}

export default async function HotelPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const criteria = criteriaFromParams(toParams(await searchParams));
  const errors = validateCriteria({ ...criteria, destination: "x" });
  const data = await getHotelPriced(slug, criteria).catch(() => "error" as const);
  if (data === null) notFound();
  if (data === "error") {
    return (
      <div className="container-page py-16">
        <ErrorMessage title="We couldn’t load this property">Please try again in a moment.</ErrorMessage>
      </div>
    );
  }
  const { hotel, rooms } = data;
  const bookable = rooms.filter((r) => r.fitsParty).flatMap((r) => r.rates);
  const cheapest = bookable.length ? Math.min(...bookable.map((r) => r.total)) : null;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": hotel.type.includes("partment") ? "Apartment" : "Hotel",
    name: hotel.name,
    description: hotel.summary,
    address: { "@type": "PostalAddress", streetAddress: hotel.address, addressLocality: hotel.city, addressCountry: hotel.country },
    ...(hotel.stars ? { starRating: { "@type": "Rating", ratingValue: hotel.stars } } : {}),
    checkinTime: hotel.checkInFrom,
    checkoutTime: hotel.checkOutUntil,
    ...(hotel.photos[0]?.src ? { image: hotel.photos.filter((p) => p.src).map((p) => p.src) } : {}),
    url: `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/hotel/${hotel.slug}`,
    amenityFeature: hotel.facilities.map((f) => ({ "@type": "LocationFeatureSpecification", name: f.replace(/-/g, " "), value: true })),
  };
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${site}/` },
      { "@type": "ListItem", position: 2, name: hotel.city, item: `${site}/search?destination=${encodeURIComponent(hotel.city)}` },
      { "@type": "ListItem", position: 3, name: hotel.name, item: `${site}/hotel/${hotel.slug}` },
    ],
  };

  return (
    <div className="pb-20">
      {!hotel.isDemo && <JsonLd data={[jsonLd, breadcrumbLd]} />}
      <div className="container-page pt-6">
        <nav aria-label="Breadcrumb" className="mb-5">
          <ol className="flex flex-wrap items-center gap-1.5 text-[0.8125rem] text-muted">
            <li>
              <Link href="/" className="hover:text-ink">
                Home
              </Link>
            </li>
            <ChevronRight size={13} aria-hidden />
            <li>
              <Link href={`/search?destination=${encodeURIComponent(hotel.city)}`} className="hover:text-ink">
                {hotel.city}
              </Link>
            </li>
            <ChevronRight size={13} aria-hidden />
            <li aria-current="page" className="text-ink-soft">
              {hotel.name}
            </li>
          </ol>
        </nav>

        <header className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <SourceBadge source={hotel.inventory} isDemo={hotel.isDemo} />
              <span className="text-[0.875rem] text-muted">{hotel.type}</span>
              <StarRating stars={hotel.stars} size={15} />
            </div>
            <h1 className="type-h1">{hotel.name}</h1>
            {hotel.address && (
              <p className="mt-2 flex items-center gap-1.5 text-ink-soft">
                <MapPin size={16} className="shrink-0 text-bronze" aria-hidden />
                {hotel.address}
              </p>
            )}
          </div>
          {hotel.guestRating && <GuestRating {...hotel.guestRating} />}
        </header>
      </div>

      <div className="md:container-page">
        <HotelGallery photos={hotel.photos} name={hotel.name} />
      </div>

      <div className="container-page mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-14">
        <div className="flex flex-col gap-14">
          {hotel.description.length > 0 && (
            <section aria-labelledby="about-title">
              <h2 id="about-title" className="type-h2">
                About this stay
              </h2>
              <div className="mt-4 max-w-[68ch] space-y-4 text-[1.0625rem] leading-relaxed text-ink-soft">
                {hotel.description.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
              {hotel.isDemo && <p className="mt-4 text-[0.875rem] text-warning">This is a demonstration listing. It can be booked with test payments only.</p>}
            </section>
          )}

          {hotel.facilities.length > 0 && (
            <section aria-labelledby="facilities-title">
              <h2 id="facilities-title" className="type-h2">
                Facilities and amenities
              </h2>
              <AmenityList items={hotel.facilities} variant="grid" className="mt-6" />
            </section>
          )}

          <section id="rooms" aria-labelledby="rooms-title" className="scroll-mt-24">
            <h2 id="rooms-title" className="type-h2">
              Choose your room
            </h2>
            <p className="mt-2 text-ink-soft">Prices are totals for your stay and include taxes and service charge. Your room is held for 20 minutes once selected.</p>
            <div className="mt-6">
              {Object.keys(errors).length ? (
                <ErrorMessage title="Check your dates">{Object.values(errors)[0]}</ErrorMessage>
              ) : rooms.length ? (
                <RoomSelector slug={hotel.slug} rooms={rooms} criteria={criteria} />
              ) : (
                <EmptyState title="No rooms available for these dates" body="Try different dates or fewer guests per room." />
              )}
            </div>
          </section>

          <section aria-labelledby="policies-title">
            <h2 id="policies-title" className="type-h2">
              House policies
            </h2>
            <dl className="mt-6 grid gap-px overflow-hidden rounded-[var(--radius-md)] border border-line bg-line sm:grid-cols-2">
              {[
                { icon: Clock, k: "Check-in", v: `From ${hotel.checkInFrom || "14:00"}. Photo ID required at arrival.` },
                { icon: Clock, k: "Check-out", v: `Until ${hotel.checkOutUntil || "12:00"}. Late check-out on request, subject to availability.` },
                { icon: ShieldCheck, k: "Cancellation", v: "Depends on the rate you choose. Each rate shows its exact policy, and you’ll see it again before you pay." },
                { icon: CreditCard, k: "Payment", v: "Paid in full when you book, by Paystack or Flutterwave. Casa Rerri never stores card details." },
              ].map((p) => (
                <div key={p.k} className="flex gap-3 bg-surface p-5">
                  <p.icon size={20} className="mt-0.5 shrink-0 text-bronze" aria-hidden />
                  <div>
                    <dt className="type-title">{p.k}</dt>
                    <dd className="mt-1 text-[0.9375rem] text-ink-soft">{p.v}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <aside className="order-first lg:order-none" aria-label="Your stay">
          <div className="lg:sticky lg:top-[144px]">
            <HotelBookingPanel slug={hotel.slug} criteria={criteria} cheapest={cheapest} />
          </div>
        </aside>
      </div>
    </div>
  );
}
