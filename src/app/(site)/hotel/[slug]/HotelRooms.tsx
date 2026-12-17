"use client";

import { useState } from "react";
import type { SearchCriteria } from "@/lib/types";
import { formatShortDate, nightsBetween } from "@/lib/dates";
import { plural } from "@/lib/format";
import { SearchForm } from "@/components/search/SearchForm";
import { guestSummary } from "@/components/search/GuestSelector";
import { Button, ButtonLink } from "@/components/ui/Button";
import { PriceDisplay } from "@/components/ui/Price";

/** Sticky stay panel: dates, guests, lowest price and a jump to rooms. */
export function HotelBookingPanel({ slug, criteria, cheapest }: { slug: string; criteria: SearchCriteria; cheapest: number | null }) {
  const [editing, setEditing] = useState(false);
  const nights = nightsBetween(criteria.checkIn, criteria.checkOut);
  return (
    <div className="rounded-[var(--radius-md)] border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
      {cheapest !== null ? (
        <PriceDisplay ngn={cheapest} label={`From, ${plural(nights, "night")} total`} align="left" size="lg" note="Incl. taxes and charges" />
      ) : (
        <p className="font-semibold text-ink">No rooms available for these dates</p>
      )}
      {editing ? (
        <div className="mt-5 border-t border-line pt-5">
          <SearchForm initial={criteria} variant="panel" targetPath={`/hotel/${slug}`} hideDestination onSubmitted={() => setEditing(false)} />
        </div>
      ) : (
        <>
          <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-5 text-[0.875rem]">
            <div>
              <dt className="text-muted">Check-in</dt>
              <dd className="font-semibold text-ink">{formatShortDate(criteria.checkIn)}</dd>
            </div>
            <div>
              <dt className="text-muted">Check-out</dt>
              <dd className="font-semibold text-ink">{formatShortDate(criteria.checkOut)}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-muted">Guests</dt>
              <dd className="font-semibold text-ink">{guestSummary(criteria)}</dd>
            </div>
          </dl>
          <div className="mt-5 flex flex-col gap-2.5">
            {cheapest !== null && (
              <ButtonLink href="#rooms" variant="accent" size="lg" fullWidth>
                See available rooms
              </ButtonLink>
            )}
            <Button variant={cheapest === null ? "primary" : "ghost"} fullWidth onClick={() => setEditing(true)}>
              Change dates or guests
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
