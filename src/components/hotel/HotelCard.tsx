import Link from "next/link";
import { BadgeCheck, MapPin, UtensilsCrossed } from "lucide-react";
import type { PublicHotel, SearchResult } from "@/lib/types";
import { BOARD_LABELS } from "@/lib/facilities";
import { plural } from "@/lib/format";
import { cn } from "@/lib/cn";
import { PhotoSlot } from "@/components/media/PhotoSlot";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { PriceDisplay } from "@/components/ui/Price";
import { GuestRating, StarRating } from "@/components/ui/Rating";
import { AmenityList } from "./AmenityList";
import { SourceBadge } from "./SourceBadge";

/** Featured card — homepage. "From" price is per night after markup, before taxes. */
export function FeaturedHotelCard({ hotel, fromNightly, className, href: link, note = "Before taxes" }: { hotel: PublicHotel; fromNightly: number; className?: string; href?: string; note?: string }) {
  const href = link ?? `/hotel/${hotel.slug}`;
  return (
    <article className={cn("group relative flex flex-col overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface shadow-[var(--shadow-card)] transition-[box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:shadow-[var(--shadow-raised)]", className)}>
      <PhotoSlot photo={hotel.photos[0]!} className="aspect-[4/3]" sizes="(min-width:1024px) 400px, (min-width:640px) 50vw, 100vw">
        <div className="absolute left-3 top-3 flex flex-wrap gap-2">
          <Badge tone="dark">{hotel.type}</Badge>
          {hotel.inventory === "supplier" && <SourceBadge source={hotel.inventory} />}
          {hotel.isDemo && <Badge tone="warning">Demonstration</Badge>}
        </div>
      </PhotoSlot>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <StarRating stars={hotel.stars} />
            <h3 className="mt-1.5 type-h3 text-[1.375rem]">
              <Link href={href} className="after:absolute after:inset-0 hover:text-bronze-deep">
                {hotel.name}
              </Link>
            </h3>
          </div>
          {hotel.guestRating && <GuestRating score={hotel.guestRating.score} compact />}
        </div>
        <p className="flex items-center gap-1.5 text-[0.875rem] text-muted">
          <MapPin size={14} aria-hidden className="shrink-0" />
          {hotel.area}, {hotel.city}
        </p>
        {hotel.summary && <p className="line-clamp-2 text-[0.9375rem] text-ink-soft">{hotel.summary}</p>}
        <div className="mt-auto flex items-end justify-between gap-4 border-t border-line pt-4">
          {fromNightly > 0 ? <PriceDisplay ngn={fromNightly} label="From, per night" note={note} align="left" size="sm" /> : <span className="text-[0.875rem] text-muted">See rates</span>}
          <ButtonLink href={href} variant="secondary" size="sm" className="relative z-10">
            View details
          </ButtonLink>
        </div>
      </div>
    </article>
  );
}

/** Result card — search results page (FR-2.2). */
export function HotelResultCard({ result, query, nights, guests }: { result: SearchResult; query: string; nights: number; guests: string }) {
  const { hotel, from } = result;
  const href = `/hotel/${hotel.slug}${query ? `?${query}` : ""}`;
  return (
    <article className="relative grid overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface shadow-[var(--shadow-card)] transition-shadow hover:shadow-[var(--shadow-raised)] md:grid-cols-[minmax(0,17rem)_1fr] lg:grid-cols-[minmax(0,19rem)_1fr]">
      <PhotoSlot photo={hotel.photos[0]!} className="aspect-[16/10] md:aspect-auto md:min-h-full" sizes="(min-width:768px) 300px, 100vw">
        <div className="absolute left-3 top-3">
          <SourceBadge source={hotel.inventory} isDemo={hotel.isDemo} />
        </div>
      </PhotoSlot>
      <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[1fr_auto]">
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-[0.8125rem] font-medium text-muted">{hotel.type}</span>
            <StarRating stars={hotel.stars} />
          </div>
          <h3 className="type-h3">
            <Link href={href} className="after:absolute after:inset-0 hover:text-bronze-deep">
              {hotel.name}
            </Link>
          </h3>
          <p className="flex items-center gap-1.5 text-[0.875rem] text-ink-soft">
            <MapPin size={14} aria-hidden className="shrink-0 text-muted" />
            {[hotel.area, hotel.city].filter(Boolean).join(", ")}
          </p>
          {hotel.guestRating && <GuestRating {...hotel.guestRating} />}
          {hotel.facilities.length > 0 && <AmenityList items={hotel.facilities} limit={4} className="mt-1" />}
          <div className="mt-1 flex flex-wrap gap-2">
            <Badge icon={<UtensilsCrossed size={12} aria-hidden />}>{BOARD_LABELS[from.board]}</Badge>
            {result.hasFreeCancellation ? (
              <Badge tone="success" icon={<BadgeCheck size={12} aria-hidden />}>
                Free cancellation available
              </Badge>
            ) : (
              <Badge tone="danger">Non-refundable rates only</Badge>
            )}
          </div>
        </div>
        <div className="flex flex-row items-end justify-between gap-4 border-t border-line pt-4 lg:min-w-48 lg:flex-col lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <PriceDisplay ngn={from.total} label={`${plural(nights, "night")}, ${guests}`} note="Total incl. taxes and charges" align="responsive" className="lg:mt-auto" />
          <ButtonLink href={href} variant="primary" className="relative z-10 lg:w-full">
            View rooms
          </ButtonLink>
        </div>
      </div>
    </article>
  );
}
