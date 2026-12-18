"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Search } from "lucide-react";
import { criteriaToQuery, validateCriteria, type CriteriaErrors } from "@/lib/search-params";
import { defaultStay } from "@/lib/dates";
import type { SearchCriteria } from "@/lib/types";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { DateRangeField } from "./DateRangeField";
import { DestinationField, type Suggestion } from "./DestinationField";
import { GuestSelector } from "./GuestSelector";

/**
 * Hotel search form. `hero` = homepage card; `compact` = modify-search panel.
 * Search state is written to the URL so results can be shared (FR-1.4).
 */
export function SearchForm({
  initial,
  variant = "hero",
  onSubmitted,
  className,
  targetPath = "/search",
  hideDestination = false,
  suggestions,
  extraParams,
}: {
  initial?: Partial<SearchCriteria>;
  variant?: "hero" | "compact" | "panel";
  onSubmitted?: () => void;
  className?: string;
  /** Where the search goes: results by default, or back to a hotel page. */
  targetPath?: string;
  hideDestination?: boolean;
  suggestions?: Suggestion[];
  /** Extra query parameters carried into the results (e.g. a property-type tab). */
  extraParams?: Record<string, string>;
}) {
  const router = useRouter();
  const [c, setC] = useState<SearchCriteria>(() => ({
    destination: "",
    ...defaultStay(),
    rooms: 1,
    adults: 2,
    children: 0,
    childAges: [],
    ...initial,
  }));
  const [errors, setErrors] = useState<CriteriaErrors>({});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const found = validateCriteria(c);
    setErrors(found);
    if (Object.keys(found).length) return;
    const extra = extraParams ? Object.entries(extraParams).filter(([, v]) => v).map(([k, v]) => `&${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("") : "";
    router.push(`${targetPath}?${criteriaToQuery(c)}${extra}`);
    onSubmitted?.();
  };

  return (
    <form
      onSubmit={submit}
      noValidate
      role="search"
      aria-label="Search hotels"
      className={cn(
        "grid gap-4",
        variant === "hero" && "rounded-[var(--radius-lg)] bg-surface p-4 shadow-[var(--shadow-raised)] sm:p-5 lg:grid-cols-[1.35fr_1.5fr_1.1fr_auto] lg:items-start lg:gap-3",
        variant === "compact" && "md:grid-cols-2 xl:grid-cols-[1.3fr_1.5fr_1.1fr_auto] xl:items-start",
        className,
      )}
    >
      {!hideDestination && <DestinationField suggestions={suggestions} value={c.destination} onChange={(destination) => setC({ ...c, destination })} error={errors.destination} />}
      <DateRangeField
        checkIn={c.checkIn}
        checkOut={c.checkOut}
        onChange={(d) => setC({ ...c, ...d })}
        errors={errors}
        idPrefix={variant}
      />
      <GuestSelector value={c} onChange={(g) => setC({ ...c, ...g })} error={errors.guests} />
      <div className={cn("flex flex-col", variant === "hero" && "lg:pt-[26px]", variant === "compact" && "md:col-span-2 xl:col-span-1 xl:pt-[26px]")}>
        <Button type="submit" variant={variant === "hero" ? "accent" : "primary"} size="lg" fullWidth icon={<Search size={18} aria-hidden />} className="h-12">
          {hideDestination ? "Update stay" : "Search hotels"}
        </Button>
      </div>
    </form>
  );
}
