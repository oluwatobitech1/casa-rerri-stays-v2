import type { Metadata } from "next";
import { criteriaFromParams, criteriaToQuery, validateCriteria } from "@/lib/search-params";
import { searchHotels, suggestions } from "@/server/catalog";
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
  const [outcome, sugg] = await Promise.all([
    valid ? searchHotels(criteria).then((o) => ({ ...o, error: null as string | null })).catch((e: Error) => ({ results: [], failures: [], fx: 0, error: e.message })) : Promise.resolve({ results: [], failures: [], fx: 0, error: null }),
    suggestions(),
  ]);
  return (
    <SearchResultsView
      key={`${criteriaToQuery(criteria)}|${typeof sp.type === "string" ? sp.type : ""}`}
      criteria={criteria}
      results={outcome.results}
      supplierIssues={outcome.failures.length}
      error={outcome.error ? "We couldn’t load results right now." : valid ? null : Object.values(errors)[0]!}
      suggestions={sugg}
      initialType={typeof sp.type === "string" ? sp.type.slice(0, 200) : null}
    />
  );
}
