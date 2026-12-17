import type { CurrencyCode } from "./types";

export function formatMoney(amount: number, currency: CurrencyCode): string {
  return new Intl.NumberFormat(currency === "NGN" ? "en-NG" : "en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: currency === "NGN" ? 0 : amount < 1000 ? 2 : 0,
  }).format(amount);
}

/** Convert an NGN server price for display. */
export function displayAmount(ngn: number, currency: CurrencyCode, ngnPerUsd: number) {
  return currency === "NGN" ? ngn : ngn / ngnPerUsd;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function ratingWord(score: number): string {
  if (score >= 9) return "Exceptional";
  if (score >= 8.5) return "Excellent";
  if (score >= 8) return "Very good";
  if (score >= 7) return "Good";
  return "Pleasant";
}

export function formatDateTime(iso: string | Date) {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" }).format(new Date(iso));
}
