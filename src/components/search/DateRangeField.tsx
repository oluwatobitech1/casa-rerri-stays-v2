"use client";

import { CalendarDays } from "lucide-react";
import { addDays, nightsBetween, parseISODate, today, toISODate } from "@/lib/dates";
import { minCheckOut, SEARCH_LIMITS } from "@/lib/search-params";
import { plural } from "@/lib/format";
import { cn } from "@/lib/cn";
import { controlClasses } from "@/components/ui/Field";

/**
 * Check-in / check-out. Uses the native date picker, which is the most
 * reliable, accessible picker on Android and iOS. Enforces FR-1.2 limits.
 */
export function DateRangeField({
  checkIn,
  checkOut,
  onChange,
  errors,
  idPrefix = "stay",
  className,
}: {
  checkIn: string;
  checkOut: string;
  onChange: (v: { checkIn: string; checkOut: string }) => void;
  errors?: { checkIn?: string; checkOut?: string };
  idPrefix?: string;
  className?: string;
}) {
  const nights = nightsBetween(checkIn, checkOut);
  const minIn = toISODate(today());
  const maxOut = toISODate(addDays(parseISODate(checkIn) ?? today(), SEARCH_LIMITS.maxNights));

  const setIn = (value: string) => {
    // keep the stay length when moving check-in, as guests expect
    const length = nights > 0 ? nights : 1;
    const d = parseISODate(value);
    onChange({ checkIn: value, checkOut: d ? toISODate(addDays(d, length)) : checkOut });
  };

  const field = (id: string, label: string, value: string, min: string, max: string | undefined, error: string | undefined, onValue: (v: string) => void) => (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="type-label">
        {label}
      </label>
      <div className="relative min-w-0">
        <CalendarDays size={18} className="pointer-events-none absolute left-3.5 top-1/2 hidden -translate-y-1/2 text-muted sm:block" aria-hidden />
        <input
          id={id}
          type="date"
          value={value}
          min={min}
          max={max}
          required
          onChange={(e) => onValue(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(controlClasses, "block w-full min-w-0 max-w-full appearance-none px-2.5 text-left sm:pl-10 sm:pr-3.5 [&::-webkit-date-and-time-value]:text-left")}
        />
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-[0.8125rem] text-danger">
          {error}
        </p>
      )}
    </div>
  );

  return (
    <div className={cn("relative grid grid-cols-2 gap-3 [&>*]:min-w-0", className)}>
      {field(`${idPrefix}-in`, "Check-in", checkIn, minIn, undefined, errors?.checkIn, setIn)}
      {field(`${idPrefix}-out`, "Check-out", checkOut, minCheckOut(checkIn), maxOut, errors?.checkOut, (v) => onChange({ checkIn, checkOut: v }))}
      {nights > 0 && !errors?.checkOut && (
        <span className="pointer-events-none absolute right-0 top-0 text-[0.75rem] font-semibold text-bronze-deep">{plural(nights, "night")}</span>
      )}
    </div>
  );
}
