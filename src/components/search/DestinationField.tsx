"use client";

import { useId, useMemo, useState } from "react";
import { Building2, MapPin } from "lucide-react";
import { cn } from "@/lib/cn";
import { controlClasses } from "@/components/ui/Field";

/** Destination / city / hotel with autocomplete (ARIA combobox pattern). */
export type Suggestion = { label: string; detail: string; kind: "destination" | "hotel" };

function suggest(all: Suggestion[], query: string, limit = 6) {
  const q = query.trim().toLowerCase();
  const list = q ? all.filter((s) => s.label.toLowerCase().includes(q) || s.detail.toLowerCase().includes(q)) : all.filter((s) => s.kind === "destination");
  return list.slice(0, limit);
}

export function DestinationField({ value, onChange, error, className, suggestions = [] }: { value: string; onChange: (v: string) => void; error?: string; className?: string; suggestions?: Suggestion[] }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const options = useMemo(() => suggest(suggestions, value), [suggestions, value]);
  const listId = `${id}-list`;

  const choose = (label: string) => {
    onChange(label);
    setOpen(false);
    setActive(-1);
  };

  return (
    <div className={cn("relative flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="type-label">
        Destination, city or hotel
      </label>
      <div className="relative">
        <MapPin size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        <input
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          placeholder="Where are you going?"
          value={value}
          aria-expanded={open && options.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (!open || !options.length) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => (a + 1) % options.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => (a <= 0 ? options.length - 1 : a - 1));
            } else if (e.key === "Enter" && active >= 0) {
              e.preventDefault();
              choose(options[active]!.label);
            } else if (e.key === "Escape") setOpen(false);
          }}
          className={cn(controlClasses, "pl-10")}
        />
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-[0.8125rem] text-danger">
          {error}
        </p>
      )}
      {open && options.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface py-1.5 shadow-[var(--shadow-raised)]"
        >
          {options.map((o, i) => (
            <li
              key={`${o.kind}-${o.label}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(o.label);
              }}
              className={cn("flex cursor-pointer items-center gap-3 px-4 py-2.5", i === active ? "bg-linen" : "hover:bg-linen/60")}
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-bronze-soft text-bronze-deep">
                {o.kind === "destination" ? <MapPin size={15} aria-hidden /> : <Building2 size={15} aria-hidden />}
              </span>
              <span className="flex flex-col leading-tight">
                <span className="font-semibold text-ink">{o.label}</span>
                <span className="text-[0.8125rem] text-muted">{o.detail}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
