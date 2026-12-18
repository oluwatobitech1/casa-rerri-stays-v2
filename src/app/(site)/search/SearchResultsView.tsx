"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, MapPin, SlidersHorizontal, Users, X } from "lucide-react";
import { criteriaToQuery } from "@/lib/search-params";
import { applyFilters, EMPTY_FILTERS, SORT_LABELS, sortResults } from "@/lib/results";
import { formatShortDate, nightsBetween } from "@/lib/dates";
import { plural } from "@/lib/format";
import type { SearchCriteria, SearchFilters, SearchResult, SortKey } from "@/lib/types";
import { SearchForm } from "@/components/search/SearchForm";
import type { Suggestion } from "@/components/search/DestinationField";
import { guestSummary } from "@/components/search/GuestSelector";
import { HotelResultCard } from "@/components/hotel/HotelCard";
import { FilterSidebar } from "@/components/hotel/FilterSidebar";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorMessage, Notification } from "@/components/ui/States";

export function SearchResultsView({
  criteria,
  results,
  error,
  supplierIssues,
  suggestions,
  initialType,
}: {
  initialType?: string | null;
  criteria: SearchCriteria;
  results: SearchResult[];
  error: string | null;
  supplierIssues: number;
  suggestions: Suggestion[];
}) {
  const router = useRouter();
  const query = criteriaToQuery(criteria);
  const nights = nightsBetween(criteria.checkIn, criteria.checkOut);
  const initialTypes = (initialType ?? "").split(",").map((t) => t.trim()).filter(Boolean).slice(0, 8);
  const [filters, setFilters] = useState<SearchFilters>(initialTypes.length ? { ...EMPTY_FILTERS, types: initialTypes } : EMPTY_FILTERS);
  const [sort, setSort] = useState<SortKey>("recommended");
  const [modifying, setModifying] = useState(!!error && !results.length);
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = filtersOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [filtersOpen]);

  const shown = useMemo(() => sortResults(applyFilters(results, filters), sort), [results, filters, sort]);
  const activeFilterCount =
    filters.stars.length + filters.facilities.length + filters.areas.length + filters.types.length + filters.boards.length + Number(filters.freeCancellation) + Number(!!filters.minGuestRating) + Number(filters.priceMax !== undefined);

  return (
    <>
      <section className="border-b border-line bg-surface">
        <div className="container-page py-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <dl className="flex flex-wrap gap-x-7 gap-y-2 text-[0.9375rem]">
              <div className="flex items-center gap-2">
                <dt className="sr-only">Destination</dt>
                <MapPin size={17} className="text-bronze" aria-hidden />
                <dd className="font-semibold text-ink">{criteria.destination || "All destinations"}</dd>
              </div>
              <div className="flex items-center gap-2">
                <dt className="sr-only">Dates</dt>
                <CalendarDays size={17} className="text-bronze" aria-hidden />
                <dd className="text-ink-soft">
                  {formatShortDate(criteria.checkIn)} – {formatShortDate(criteria.checkOut)} · {plural(nights, "night")}
                </dd>
              </div>
              <div className="flex items-center gap-2">
                <dt className="sr-only">Guests and rooms</dt>
                <Users size={17} className="text-bronze" aria-hidden />
                <dd className="text-ink-soft">{guestSummary(criteria)}</dd>
              </div>
            </dl>
            <Button variant={modifying ? "ghost" : "secondary"} onClick={() => setModifying((m) => !m)} aria-expanded={modifying} aria-controls="modify-search">
              {modifying ? "Close" : "Modify search"}
            </Button>
          </div>
          {modifying && (
            <div id="modify-search" className="mt-5 border-t border-line pt-5">
              <SearchForm initial={criteria} variant="compact" suggestions={suggestions} onSubmitted={() => setModifying(false)} />
            </div>
          )}
        </div>
      </section>

      <div className="container-page grid gap-8 py-8 lg:grid-cols-[17.5rem_1fr] lg:gap-10 lg:py-10">
        <aside className="hidden lg:block" aria-label="Filters">
          <div className="sticky top-[144px] max-h-[calc(100dvh-160px)] overflow-y-auto pr-2">
            <FilterSidebar value={filters} onChange={setFilters} results={results} />
          </div>
        </aside>

        {filtersOpen && (
          <div className="fixed inset-0 z-50 flex flex-col bg-ivory lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
            <div className="flex h-16 items-center justify-between border-b border-line px-5">
              <span className="type-title">Filters</span>
              <button type="button" onClick={() => setFiltersOpen(false)} aria-label="Close filters" className="grid size-11 place-items-center">
                <X size={22} aria-hidden />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-6">
              <FilterSidebar value={filters} onChange={setFilters} results={results} />
            </div>
            <div className="border-t border-line bg-surface p-4">
              <Button variant="primary" size="lg" fullWidth onClick={() => setFiltersOpen(false)}>
                Show {plural(shown.length, "property", "properties")}
              </Button>
            </div>
          </div>
        )}

        <section aria-labelledby="results-title" className="flex flex-col gap-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 id="results-title" className="type-h2">
                {criteria.destination ? `Stays in ${criteria.destination}` : initialTypes.length === 1 ? `${initialTypes[0]}s` : initialTypes.length ? (initialTypes.every((t) => /hotel/i.test(t)) ? "Hotels" : initialTypes.every((t) => /apartment/i.test(t)) ? "Apartments" : "Selected stays") : "All stays"}
              </h1>
              <p className="mt-1 text-ink-soft" aria-live="polite">
                {error ? "" : `${plural(shown.length, "property", "properties")} available`}
              </p>
            </div>
            <div className="flex gap-3">
              <Button variant="secondary" className="lg:hidden" onClick={() => setFiltersOpen(true)} icon={<SlidersHorizontal size={16} aria-hidden />}>
                Filters{activeFilterCount ? ` (${activeFilterCount})` : ""}
              </Button>
              <label className="flex items-center gap-2 text-[0.875rem] text-ink-soft">
                <span className="hidden sm:inline">Sort by</span>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                  aria-label="Sort results"
                  className="h-11 rounded-[var(--radius-sm)] border border-line-strong bg-surface px-3 text-[0.9375rem] font-medium text-ink focus:border-bronze focus:outline-none"
                >
                  {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
                    <option key={k} value={k}>
                      {SORT_LABELS[k]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {supplierIssues > 0 && !error && (
            <Notification tone="info" title="Some partner rates didn’t load in time">
              Showing everything that responded. Try again in a moment for more options.
            </Notification>
          )}

          {error && (
            <ErrorMessage
              title={results.length ? "Something went wrong" : "Check your search"}
              action={
                <Button variant="secondary" size="sm" onClick={() => router.refresh()}>
                  Try again
                </Button>
              }
            >
              {error}
            </ErrorMessage>
          )}

          {!error && shown.length === 0 && (
            <EmptyState
              title={results.length ? "No stays match these filters" : "No stays found for this search"}
              body={results.length ? "Try removing a filter or widening your budget." : "Try a nearby city, different dates, or fewer guests per room."}
              action={
                results.length ? (
                  <Button variant="secondary" onClick={() => setFilters(EMPTY_FILTERS)}>
                    Clear filters
                  </Button>
                ) : (
                  <Button variant="secondary" onClick={() => setModifying(true)}>
                    Modify search
                  </Button>
                )
              }
            />
          )}

          {shown.length > 0 && (
            <ol className="flex flex-col gap-5">
              {shown.map((r) => (
                <li key={`${r.hotel.source}-${r.hotel.id}`}>
                  <HotelResultCard result={r} query={query} nights={nights} guests={plural(criteria.adults + criteria.children, "guest")} />
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </>
  );
}
