"use client";

import type { BoardType, FacilityId, SearchFilters, SearchResult } from "@/lib/types";
import { BOARD_LABELS, FACILITY_LABELS } from "@/lib/facilities";
import { EMPTY_FILTERS } from "@/lib/results";
import { Checkbox } from "@/components/ui/Field";
import { StarRating } from "@/components/ui/Rating";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import { displayAmount, formatMoney } from "@/lib/format";

const FILTER_FACILITIES: FacilityId[] = ["wifi", "pool", "power-24h", "parking", "gym", "airport-shuttle", "kitchen", "restaurant", "spa"];
const BOARDS: BoardType[] = ["room-only", "breakfast", "half-board", "full-board"];

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="border-t border-line py-5 first:border-t-0 first:pt-0">
      <legend className="type-title mb-3 w-full">{title}</legend>
      <div className="flex flex-col">{children}</div>
    </fieldset>
  );
}

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** Search filters (FR-2.3). Counts reflect the full, unfiltered result set. */
export function FilterSidebar({ value, onChange, results }: { value: SearchFilters; onChange: (f: SearchFilters) => void; results: SearchResult[] }) {
  const { currency, ngnPerUsd } = useCurrency();
  const totals = results.map((r) => r.from.total);
  const min = totals.length ? Math.min(...totals) : 0;
  const max = totals.length ? Math.max(...totals) : 0;
  const areas = [...new Set(results.map((r) => r.hotel.area))].sort();
  const types = [...new Set([...results.map((r) => r.hotel.type), ...value.types])].sort();
  const count = (pred: (r: SearchResult) => boolean) => results.filter(pred).length;
  const priceCap = value.priceMax ?? max;
  const fmt = (n: number) => formatMoney(displayAmount(n, currency, ngnPerUsd), currency);
  const active = JSON.stringify(value) !== JSON.stringify(EMPTY_FILTERS);

  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        <h2 className="font-serif text-[1.5rem] font-semibold text-ink">Filter by</h2>
        {active && (
          <button type="button" onClick={() => onChange(EMPTY_FILTERS)} className="text-[0.875rem] font-semibold text-bronze-deep hover:underline">
            Clear all
          </button>
        )}
      </div>

      <Group title="Your budget (total stay)">
        <label htmlFor="price-max" className="sr-only">
          Maximum total price
        </label>
        <input
          id="price-max"
          type="range"
          min={min}
          max={max}
          step={1000}
          value={priceCap}
          disabled={min === max}
          onChange={(e) => onChange({ ...value, priceMax: Number(e.target.value) >= max ? undefined : Number(e.target.value) })}
          className="h-11 w-full accent-[var(--color-bronze)]"
        />
        <p className="flex justify-between text-[0.8125rem] text-ink-soft">
          <span>{fmt(min)}</span>
          <span className="font-semibold text-ink">Up to {fmt(priceCap)}</span>
        </p>
      </Group>

      <Group title="Free cancellation">
        <Checkbox
          label="Free cancellation available"
          checked={value.freeCancellation}
          onChange={() => onChange({ ...value, freeCancellation: !value.freeCancellation })}
          detail={count((r) => r.hasFreeCancellation)}
        />
      </Group>

      {types.length > 1 && (
        <Group title="Property type">
          {types.map((t) => (
            <Checkbox key={t} label={t} checked={value.types.includes(t)} onChange={() => onChange({ ...value, types: toggle(value.types, t) })} detail={count((r) => r.hotel.type === t)} />
          ))}
        </Group>
      )}

      <Group title="Star rating">
        {[5, 4, 3].map((s) => (
          <Checkbox
            key={s}
            label={<StarRating stars={s} size={15} />}
            aria-label={`${s} stars`}
            checked={value.stars.includes(s)}
            onChange={() => onChange({ ...value, stars: toggle(value.stars, s) })}
            detail={count((r) => r.hotel.stars === s)}
          />
        ))}
      </Group>

      <Group title="Guest rating">
        {[
          { v: 9, l: "Exceptional: 9+" },
          { v: 8, l: "Very good: 8+" },
          { v: 7, l: "Good: 7+" },
        ].map((o) => (
          <label key={o.v} className="flex min-h-9 cursor-pointer items-center gap-3 text-[0.9375rem] text-ink-soft">
            <input
              type="radio"
              name="guest-rating"
              checked={value.minGuestRating === o.v}
              onChange={() => onChange({ ...value, minGuestRating: o.v })}
              className="size-[18px] accent-[var(--color-espresso)]"
            />
            <span className="flex-1">{o.l}</span>
            <span className="text-[0.8125rem] text-muted">{count((r) => (r.hotel.guestRating?.score ?? 0) >= o.v)}</span>
          </label>
        ))}
        {value.minGuestRating && (
          <button type="button" onClick={() => onChange({ ...value, minGuestRating: undefined })} className="mt-1 w-fit text-[0.8125rem] font-semibold text-bronze-deep hover:underline">
            Any rating
          </button>
        )}
      </Group>

      <Group title="Meal plan">
        {BOARDS.map((b) => (
          <Checkbox
            key={b}
            label={BOARD_LABELS[b]}
            checked={value.boards.includes(b)}
            onChange={() => onChange({ ...value, boards: toggle(value.boards, b) })}
            detail={count((r) => r.boards.includes(b))}
          />
        ))}
      </Group>

      <Group title="Facilities">
        {FILTER_FACILITIES.map((f) => (
          <Checkbox
            key={f}
            label={FACILITY_LABELS[f]}
            checked={value.facilities.includes(f)}
            onChange={() => onChange({ ...value, facilities: toggle(value.facilities, f) })}
            detail={count((r) => r.hotel.facilities.includes(f))}
          />
        ))}
      </Group>

      {areas.length > 1 && (
        <Group title="Location">
          {areas.map((a) => (
            <Checkbox key={a} label={a} checked={value.areas.includes(a)} onChange={() => onChange({ ...value, areas: toggle(value.areas, a) })} detail={count((r) => r.hotel.area === a)} />
          ))}
        </Group>
      )}
    </div>
  );
}
