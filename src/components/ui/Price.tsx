"use client";

import { displayAmount, formatMoney } from "@/lib/format";
import type { CurrencyCode } from "@/lib/types";
import { cn } from "@/lib/cn";
import { useCurrency } from "@/components/providers/CurrencyProvider";

/**
 * Money from the server. `ngn` values follow the viewer's display currency;
 * `fixed` values (a locked booking) always show in their own currency.
 */
export function Money({ ngn, fixed, className }: { ngn?: number; fixed?: { amount: number; currency: CurrencyCode }; className?: string }) {
  const { currency, ngnPerUsd } = useCurrency();
  const text = fixed ? formatMoney(fixed.amount, fixed.currency) : formatMoney(displayAmount(ngn ?? 0, currency, ngnPerUsd), currency);
  return <span className={cn("tabular-nums", className)}>{text}</span>;
}

export function PriceDisplay({
  ngn,
  fixed,
  label,
  note,
  size = "md",
  align = "right",
  className,
}: {
  ngn?: number;
  fixed?: { amount: number; currency: CurrencyCode };
  label?: string;
  note?: string;
  size?: "sm" | "md" | "lg";
  align?: "left" | "right" | "responsive";
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col", align === "right" ? "items-end text-right" : align === "responsive" ? "items-start lg:items-end lg:text-right" : "items-start", className)}>
      {label && <span className="text-[0.75rem] font-medium text-muted">{label}</span>}
      <Money
        ngn={ngn}
        fixed={fixed}
        className={cn("font-sans font-bold text-ink", size === "lg" ? "text-[1.75rem] leading-tight" : size === "md" ? "text-[1.375rem] leading-tight" : "text-[1.0625rem]")}
      />
      {note && <span className="text-[0.75rem] text-muted">{note}</span>}
    </div>
  );
}
