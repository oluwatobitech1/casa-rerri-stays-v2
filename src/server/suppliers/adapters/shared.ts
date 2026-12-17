import type { BoardType, PolicyRule } from "@/lib/types";
import { eachNight, nightsISO } from "../../dates";

/** Map common supplier board/meal codes to our board types. */
export function mapBoard(code: string | undefined | null): BoardType {
  const c = (code ?? "").toUpperCase();
  if (/^(AI|ALL|ALL_INCLUSIVE)/.test(c) || c.includes("ALL INCLUSIVE")) return "all-inclusive";
  if (/^(FB|FULL)/.test(c) || c.includes("FULL BOARD")) return "full-board";
  if (/^(HB|HALF)/.test(c) || c.includes("HALF BOARD")) return "half-board";
  if (/^(BB|BREAKFAST)/.test(c) || c.includes("BREAKFAST")) return "breakfast";
  return "room-only";
}

/** Spread a stay total evenly across nights, per room. */
export function evenNightly(totalNet: number, checkIn: string, checkOut: string, rooms: number) {
  const nights = eachNight(checkIn, checkOut);
  const per = totalNet / Math.max(1, nights.length) / Math.max(1, rooms);
  return nights.map((date) => ({ date, amount: Math.round(per * 100) / 100 }));
}

/**
 * Build our policy rules from supplier penalty tiers ("from this time,
 * pay this amount"). `total` is the supplier net for the stay.
 */
export function policyFromTiers(tiers: { from: string; amount: number }[], total: number, currency: string): PolicyRule[] {
  const sorted = [...tiers].filter((t) => t.from).sort((a, b) => a.from.localeCompare(b.from));
  if (!sorted.length) return [{ penaltyFraction: 0, text: "Free cancellation (no penalty reported by the supplier)." }];
  const fmt = (iso: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" }).format(new Date(iso));
  const rules: PolicyRule[] = [{ until: new Date(sorted[0]!.from).toISOString(), penaltyFraction: 0, text: `Free cancellation until ${fmt(sorted[0]!.from)} (Lagos time).` }];
  sorted.forEach((t, i) => {
    const next = sorted[i + 1];
    const frac = Math.min(1, total > 0 ? t.amount / total : 1);
    rules.push({
      ...(next ? { until: new Date(next.from).toISOString() } : {}),
      penaltyFraction: Math.round(frac * 10000) / 10000,
      text: `From ${fmt(t.from)}: cancellation charge ${currency} ${t.amount.toLocaleString("en-GB")} (${Math.round(frac * 100)}% of the room cost).`,
    });
  });
  return rules;
}

export const nonRefundablePolicy: PolicyRule[] = [
  { penaltyFraction: 1, text: "Non-refundable. The full amount is charged at booking and is not refunded if you cancel, change or do not arrive." },
];

export function parseMap(spec: string | undefined): Record<string, string> {
  return Object.fromEntries(
    (spec ?? "")
      .split(",")
      .map((p) => p.split(":").map((s) => s.trim()))
      .filter((p): p is [string, string] => p.length === 2 && !!p[0] && !!p[1]),
  );
}

export const stayNights = (c: { checkIn: string; checkOut: string }) => nightsISO(c.checkIn, c.checkOut);
