"use client";

import { useState } from "react";
import { Building, Building2, Hotel } from "lucide-react";
import { cn } from "@/lib/cn";
import type { Suggestion } from "./DestinationField";
import { SearchForm } from "./SearchForm";

/** Homepage search: tabs choose the kind of stay (a real results filter), the form does the rest. */
export function HeroSearch({ suggestions, types }: { suggestions?: Suggestion[]; types: string[] }) {
  const hotelTypes = types.filter((t) => /hotel/i.test(t));
  const aptTypes = types.filter((t) => /apartment/i.test(t));
  const tabs = [
    { id: "all", label: "All stays", icon: Building2, type: "" },
    ...(hotelTypes.length ? [{ id: "hotels", label: "Hotels", icon: Hotel, type: hotelTypes.join(",") }] : []),
    ...(aptTypes.length ? [{ id: "apartments", label: "Apartments", icon: Building, type: aptTypes.join(",") }] : []),
  ];
  const [active, setActive] = useState("all");
  const current = tabs.find((t) => t.id === active) ?? tabs[0]!;
  return (
    <div className="rounded-[var(--radius-lg)] border-[3px] border-gold bg-gold shadow-[var(--shadow-raised)]">
      {tabs.length > 1 && (
        <div role="tablist" aria-label="Type of stay" className="flex gap-1 px-1.5 pt-1.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active === t.id}
              onClick={() => setActive(t.id)}
              className={cn(
                "inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-t-[var(--radius-sm)] px-3 text-[0.8125rem] font-bold transition-colors sm:px-4 sm:text-[0.875rem]",
                active === t.id ? "bg-surface text-navy" : "text-navy/75 hover:bg-white/35 hover:text-navy",
              )}
            >
              <t.icon size={16} aria-hidden className="hidden sm:block" />
              {t.label}
            </button>
          ))}
        </div>
      )}
      <SearchForm suggestions={suggestions} extraParams={{ type: current.type }} className={cn("shadow-none", tabs.length > 1 && "rounded-tl-none")} />
    </div>
  );
}
