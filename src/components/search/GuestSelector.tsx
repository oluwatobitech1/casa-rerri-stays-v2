"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Users } from "lucide-react";
import { SEARCH_LIMITS } from "@/lib/search-params";
import { plural } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { Stepper } from "./Stepper";

export interface GuestValue {
  rooms: number;
  adults: number;
  children: number;
  childAges: number[];
}

export function guestSummary(v: GuestValue) {
  return [plural(v.rooms, "room"), plural(v.adults, "adult"), v.children ? plural(v.children, "child", "children") : null].filter(Boolean).join(" · ");
}

/** Rooms, adults and children (with ages, FR-1.1) in one popover. */
export function GuestSelector({ value, onChange, error, className }: { value: GuestValue; onChange: (v: GuestValue) => void; error?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const set = (patch: Partial<GuestValue>) => {
    const next = { ...value, ...patch };
    next.adults = Math.max(next.adults, next.rooms);
    next.childAges = Array.from({ length: next.children }, (_, i) => next.childAges[i] ?? 8);
    onChange(next);
  };

  return (
    <div ref={ref} className={cn("relative", className)}>
      <span className="type-label mb-1.5 block" id={`${panelId}-label`}>
        Rooms and guests
      </span>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-labelledby={`${panelId}-label`}
        aria-describedby={error ? `${panelId}-error` : undefined}
        className={cn(
          "flex h-12 w-full items-center gap-2.5 rounded-[var(--radius-sm)] border bg-surface px-3.5 text-left text-base text-ink transition",
          "hover:border-muted focus-visible:border-bronze focus-visible:shadow-[var(--shadow-focus)] focus-visible:outline-none",
          error ? "border-danger" : "border-line-strong",
        )}
      >
        <Users size={18} className="shrink-0 text-muted" aria-hidden />
        <span className="flex-1 truncate">{guestSummary(value)}</span>
        <ChevronDown size={16} className={cn("shrink-0 text-muted transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {error && (
        <p id={`${panelId}-error`} className="mt-1.5 text-[0.8125rem] text-danger" role="alert">
          {error}
        </p>
      )}
      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label="Rooms and guests"
          className="absolute right-0 z-30 mt-2 w-full min-w-[300px] rounded-[var(--radius-md)] border border-line bg-surface p-4 shadow-[var(--shadow-raised)] sm:w-[340px]"
        >
          <div className="divide-y divide-line">
            <Stepper label="Rooms" value={value.rooms} min={1} max={SEARCH_LIMITS.maxRooms} onChange={(rooms) => set({ rooms })} />
            <Stepper
              label="Adults"
              detail="Age 18+"
              value={value.adults}
              min={value.rooms}
              max={SEARCH_LIMITS.maxAdultsPerRoom * value.rooms}
              onChange={(adults) => set({ adults })}
            />
            <Stepper
              label="Children"
              detail="Age 0–17"
              value={value.children}
              min={0}
              max={SEARCH_LIMITS.maxChildrenPerRoom * value.rooms}
              onChange={(children) => set({ children })}
            />
          </div>
          {value.children > 0 && (
            <div className="mt-2 grid grid-cols-2 gap-3 border-t border-line pt-4">
              {value.childAges.map((age, i) => (
                <label key={i} className="flex flex-col gap-1.5 text-[0.8125rem] font-semibold text-ink">
                  Child {i + 1} age
                  <select
                    value={age}
                    onChange={(e) => {
                      const ages = [...value.childAges];
                      ages[i] = Number(e.target.value);
                      set({ childAges: ages });
                    }}
                    className="h-11 rounded-[var(--radius-sm)] border border-line-strong bg-surface px-2.5 text-base font-normal focus:border-bronze focus:outline-none"
                  >
                    {Array.from({ length: SEARCH_LIMITS.maxChildAge + 1 }, (_, a) => (
                      <option key={a} value={a}>
                        {a === 0 ? "Under 1" : `${a} ${a === 1 ? "year" : "years"}`}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          )}
          <Button variant="primary" fullWidth className="mt-4" onClick={() => setOpen(false)}>
            Done
          </Button>
        </div>
      )}
    </div>
  );
}
