"use client";

import { useCurrency } from "@/components/providers/CurrencyProvider";
import { cn } from "@/lib/cn";
import type { CurrencyCode } from "@/lib/types";

export function CurrencySwitch({ className }: { className?: string }) {
  const { currency, setCurrency } = useCurrency();
  const options: { code: CurrencyCode; label: string }[] = [
    { code: "NGN", label: "₦ NGN" },
    { code: "USD", label: "$ USD" },
  ];
  return (
    <div role="radiogroup" aria-label="Display currency" className={cn("inline-flex rounded-[var(--radius-sm)] border border-line bg-surface p-0.5", className)}>
      {options.map((o) => (
        <button
          key={o.code}
          type="button"
          role="radio"
          aria-checked={currency === o.code}
          onClick={() => setCurrency(o.code)}
          className={cn(
            "h-8 rounded-[3px] px-2.5 text-[0.75rem] font-semibold transition-colors",
            currency === o.code ? "bg-espresso text-ivory" : "text-ink-soft hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
