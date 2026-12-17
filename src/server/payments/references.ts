/**
 * Booking reference CRS-YYMMDD-XXXXX (FR-4.4); payment reference
 * CRSPAY-<bookingRef>-<attempt>. Uniqueness is enforced by DB constraints.
 */
import { randomInt } from "node:crypto";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L

export function bookingReference(date = new Date(), rnd: (n: number) => number = randomInt): string {
  const lagos = new Date(date.getTime() + 3600_000); // dates follow Lagos calendar
  const yy = String(lagos.getUTCFullYear()).slice(-2);
  const mm = String(lagos.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(lagos.getUTCDate()).padStart(2, "0");
  return `CRS-${yy}${mm}${dd}-${Array.from({ length: 5 }, () => ALPHABET[rnd(ALPHABET.length)]).join("")}`;
}

export const paymentReference = (bookingRef: string, attempt: number) => `CRSPAY-${bookingRef}-${attempt}`;
export const BOOKING_REFERENCE_PATTERN = /^CRS-\d{6}-[A-HJ-NP-Z2-9]{5}$/;
export const PAYMENT_REFERENCE_PATTERN = /^CRSPAY-CRS-\d{6}-[A-HJ-NP-Z2-9]{5}-\d+$/;
