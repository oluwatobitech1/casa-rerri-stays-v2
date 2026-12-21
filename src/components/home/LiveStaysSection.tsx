import { FeaturedHotelCard } from "@/components/hotel/HotelCard";
import { ButtonLink } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { formatShortDate } from "@/lib/dates";
import { liveStays } from "@/server/catalog";

/**
 * Live hotels for the homepage: real availability and prices only. Rendered inside <Suspense>
 * (no placeholder), so the rest of the page never waits; the section appears when it's ready.
 */
export async function LiveStaysSection() {
  const live = (await Promise.all([liveStays("Lagos"), liveStays("Abuja", 3)])).filter((l) => l.results.length > 0);
  if (!live.length) return null;
  return (
    <>
      {live.map((l, k) => {
        const stay = (x: { checkIn: string; checkOut: string }) =>
          new URLSearchParams({ destination: l.destination, checkIn: x.checkIn, checkOut: x.checkOut, rooms: "1", adults: "2" }).toString();
        const first = l.results[0]!;
        return (
          <section key={l.destination} className={k === 0 ? "pt-2" : "pt-12 sm:pt-14"} aria-labelledby={`live-${l.destination}`}>
            <div className="container-page">
              <Reveal>
                <SectionHeading
                  eyebrow={k === 0 ? "Live availability" : undefined}
                  title={<span id={`live-${l.destination}`}>Hotels in {l.destination}</span>}
                  intro="Real prices for 2 adults, 2 nights, with the dates shown on each hotel. Choose your own dates on any hotel."
                  action={
                    <ButtonLink href={`/search?${stay(first)}`} variant="secondary">
                      See all {l.destination} stays
                    </ButtonLink>
                  }
                />
              </Reveal>
              <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {l.results.map((r, i) => (
                  <Reveal as="li" key={`${r.hotel.source}-${r.hotel.id}`} delay={(i % 3) * 70}>
                    <FeaturedHotelCard
                      hotel={r.hotel}
                      fromNightly={r.from.nightly}
                      href={`/hotel/${r.hotel.slug}?${stay(r)}`}
                      note={`${formatShortDate(r.checkIn)} – ${formatShortDate(r.checkOut)} · before taxes`}
                      className="h-full"
                    />
                  </Reveal>
                ))}
              </ul>
            </div>
          </section>
        );
      })}
    </>
  );
}
