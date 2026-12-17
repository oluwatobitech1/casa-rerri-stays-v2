/**
 * Date helpers. Stay dates are plain calendar dates (YYYY-MM-DD) in the
 * guest's local calendar — never parsed as UTC instants.
 */

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseISODate(value: string | null | undefined): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number) as [number, number, number];
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d ? date : null;
}

export function addDays(d: Date, days: number): Date {
  const next = new Date(d);
  next.setDate(next.getDate() + days);
  return next;
}

export function today(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  const a = parseISODate(checkIn);
  const b = parseISODate(checkOut);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

const dateFmt = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const shortFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

export function formatStayDate(value: string): string {
  const d = parseISODate(value);
  return d ? dateFmt.format(d) : "—";
}

export function formatShortDate(value: string): string {
  const d = parseISODate(value);
  return d ? shortFmt.format(d) : "—";
}

/** Default stay used to pre-fill search and sample pricing: 14 days out, 3 nights. */
export function defaultStay(): { checkIn: string; checkOut: string } {
  const start = addDays(today(), 14);
  return { checkIn: toISODate(start), checkOut: toISODate(addDays(start, 3)) };
}
