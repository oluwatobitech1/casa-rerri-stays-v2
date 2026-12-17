import { addDays, defaultStay, nightsBetween, parseISODate, today, toISODate } from "./dates";
import type { SearchCriteria } from "./types";

/** Booking limits from PRD FR-1.2. */
export const SEARCH_LIMITS = { maxNights: 30, maxRooms: 5, maxAdultsPerRoom: 4, maxChildrenPerRoom: 3, maxChildAge: 17 };

type ParamSource = { get(name: string): string | null };

function int(value: string | null, fallback: number, min: number, max: number): number {
  const n = Number.parseInt(value ?? "", 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

/** Read search criteria from the URL (FR-1.4), filling safe defaults. */
export function criteriaFromParams(params: ParamSource): SearchCriteria {
  const fallback = defaultStay();
  const rooms = int(params.get("rooms"), 1, 1, SEARCH_LIMITS.maxRooms);
  const children = int(params.get("children"), 0, 0, SEARCH_LIMITS.maxChildrenPerRoom * rooms);
  const ages = (params.get("ages") ?? "")
    .split(",")
    .filter(Boolean)
    .map((a) => int(a, 8, 0, SEARCH_LIMITS.maxChildAge))
    .slice(0, children);
  while (ages.length < children) ages.push(8);
  return {
    destination: (params.get("destination") ?? "").trim(),
    checkIn: parseISODate(params.get("checkIn")) ? params.get("checkIn")! : fallback.checkIn,
    checkOut: parseISODate(params.get("checkOut")) ? params.get("checkOut")! : fallback.checkOut,
    rooms,
    adults: int(params.get("adults"), 2, 1, SEARCH_LIMITS.maxAdultsPerRoom * rooms),
    children,
    childAges: ages,
  };
}

export function criteriaToQuery(c: SearchCriteria): string {
  const q = new URLSearchParams();
  if (c.destination) q.set("destination", c.destination);
  q.set("checkIn", c.checkIn);
  q.set("checkOut", c.checkOut);
  q.set("rooms", String(c.rooms));
  q.set("adults", String(c.adults));
  if (c.children) {
    q.set("children", String(c.children));
    q.set("ages", c.childAges.join(","));
  }
  return q.toString();
}

export type CriteriaErrors = Partial<Record<"destination" | "checkIn" | "checkOut" | "guests", string>>;

/** Validation rules from FR-1.2. */
export function validateCriteria(c: SearchCriteria): CriteriaErrors {
  const errors: CriteriaErrors = {};
  const inDate = parseISODate(c.checkIn);
  const outDate = parseISODate(c.checkOut);
  if (!c.destination) errors.destination = "Enter a destination, city or hotel.";
  if (!inDate) errors.checkIn = "Choose a check-in date.";
  else if (inDate < today()) errors.checkIn = "Check-in can’t be in the past.";
  if (!outDate) errors.checkOut = "Choose a check-out date.";
  else if (inDate && outDate <= inDate) errors.checkOut = "Check-out must be after check-in.";
  else if (inDate && nightsBetween(c.checkIn, c.checkOut) > SEARCH_LIMITS.maxNights)
    errors.checkOut = `Stays can be up to ${SEARCH_LIMITS.maxNights} nights.`;
  if (c.rooms > SEARCH_LIMITS.maxRooms) errors.guests = `Up to ${SEARCH_LIMITS.maxRooms} rooms per booking.`;
  else if (c.adults < c.rooms) errors.guests = "Each room needs at least one adult.";
  return errors;
}

export function minCheckOut(checkIn: string): string {
  const d = parseISODate(checkIn) ?? today();
  return toISODate(addDays(d, 1));
}
