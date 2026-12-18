"use client";

import { useCurrency } from "@/components/providers/CurrencyProvider";
import { cn } from "@/lib/cn";
import type { CurrencyCode } from "@/lib/types";

export function CurrencySwitch({ className, tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  const { currency, setCurrency } = useCurrency();
  const options: { code: CurrencyCode; label: string }[] = [
    { code: "NGN", label: "₦ NGN" },
    { code: "USD", label: "$ USD" },
  ];
  return (
    <div role="radiogroup" aria-label="Display currency" className={cn("inline-flex rounded-[var(--radius-sm)] border p-0.5", tone === "dark" ? "border-white/20 bg-white/5" : "border-line bg-surface", className)}>
      {options.map((o) => (
        <button
          key={o.code}
          type="button"
          role="radio"
          aria-checked={currency === o.code}
          onClick={() => setCurrency(o.code)}
          className={cn(
            "h-8 rounded-[6px] px-2.5 text-[0.75rem] font-bold transition-colors",
            tone === "dark"
              ? currency === o.code
                ? "bg-gold text-navy"
                : "text-white/75 hover:text-white"
              : currency === o.code
                ? "bg-navy text-white"
                : "text-ink-soft hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
