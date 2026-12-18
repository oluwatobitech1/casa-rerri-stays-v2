import type { Metadata } from "next";
import { criteriaFromParams, criteriaToQuery, validateCriteria } from "@/lib/search-params";
import { accommodationCategories, searchHotels, suggestions } from "@/server/catalog";
import { SearchResultsView } from "./SearchResultsView";

export const dynamic = "force-dynamic";

type SP = Promise<Record<string, string | string[] | undefined>>;

const toParams = (sp: Record<string, string | string[] | undefined>) => ({ get: (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : null) });

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const c = criteriaFromParams(toParams(await searchParams));
  return {
    title: c.destination ? `Hotels in ${c.destination}` : "Search hotels",
    description: c.destination ? `Compare hotels, apartments and Casa Rerri residences in ${c.destination}, with total prices including taxes.` : undefined,
    alternates: { canonical: c.destination ? `/search?destination=${encodeURIComponent(c.destination)}` : "/search" },
  };
}

export default async function SearchPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const criteria = criteriaFromParams(toParams(sp));
  const errors = validateCriteria({ ...criteria, destination: criteria.destination || "any" });
  const valid = Object.keys(errors).length === 0;
  // ?kind=hotel|apartment (header pills) expands to every matching property type
  const kind = sp.kind === "hotel" || sp.kind === "apartment" ? sp.kind : null;
  const kindTypes = kind ? (await accommodationCategories()).map((c) => c.type).filter((t) => new RegExp(kind, "i").test(t)).join(",") : "";
  const typeParam = kindTypes || (typeof sp.type === "string" ? sp.type.slice(0, 200) : "");
  const [outcome, sugg] = await Promise.all([
    valid ? searchHotels(criteria).then((o) => ({ ...o, error: null as string | null })).catch((e: Error) => ({ results: [], failures: [], fx: 0, error: e.message })) : Promise.resolve({ results: [], failures: [], fx: 0, error: null }),
    suggestions(),
  ]);
  return (
    <SearchResultsView
      key={`${criteriaToQuery(criteria)}|${typeParam}`}
      criteria={criteria}
      results={outcome.results}
      supplierIssues={outcome.failures.length}
      error={outcome.error ? "We couldn’t load results right now." : valid ? null : Object.values(errors)[0]!}
      suggestions={sugg}
      initialType={typeParam || null}
    />
  );
}
