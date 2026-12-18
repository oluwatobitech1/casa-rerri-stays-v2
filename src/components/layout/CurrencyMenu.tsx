"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import { cn } from "@/lib/cn";
import type { CurrencyCode } from "@/lib/types";

const OPTIONS: { code: CurrencyCode; name: string; symbol: string }[] = [
  { code: "NGN", name: "Nigerian naira", symbol: "₦" },
  { code: "USD", name: "US dollar", symbol: "$" },
];

/** Booking.com-style currency button ("NGN") that opens a small chooser. */
export function CurrencyMenu() {
  const { currency, setCurrency } = useCurrency();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Currency: ${currency}. Change currency`}
        className="inline-flex h-10 items-center rounded-[var(--radius-sm)] px-3 text-[0.9375rem] font-semibold text-white hover:bg-white/10"
      >
        {currency}
      </button>
      {open && (
        <div role="menu" aria-label="Display currency" className="absolute right-0 z-50 mt-2 w-60 rounded-[var(--radius-md)] border border-line bg-surface p-1.5 text-ink shadow-[var(--shadow-raised)]">
          {OPTIONS.map((o) => (
            <button
              key={o.code}
              type="button"
              role="menuitemradio"
              aria-checked={currency === o.code}
              onClick={() => {
                setCurrency(o.code);
                setOpen(false);
              }}
              className={cn("flex h-11 w-full items-center justify-between gap-3 rounded-[6px] px-3 text-left text-[0.9375rem] hover:bg-linen", currency === o.code && "bg-info-soft")}
            >
              <span>
                <span className="font-semibold">{o.code}</span> <span className="text-muted">· {o.name}</span>
              </span>
              {currency === o.code && <Check size={17} className="text-deep-blue" aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
