/**
 * Reference formats (FR-4.4 and payment flow step 2).
 * Booking:  CRS-YYMMDD-XXXXX   (X = unambiguous uppercase alphanumerics)
 * Payment:  CRSPAY-<bookingRef>-<attempt>
 * Uniqueness is enforced by a database constraint; this only generates.
 */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L

export function bookingReference(date = new Date(), random: (n: number) => number = (n) => Math.floor(Math.random() * n)): string {
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const tail = Array.from({ length: 5 }, () => ALPHABET[random(ALPHABET.length)]).join("");
  return `CRS-${yy}${mm}${dd}-${tail}`;
}

export function paymentReference(bookingRef: string, attempt: number): string {
  return `CRSPAY-${bookingRef}-${attempt}`;
}

export const BOOKING_REFERENCE_PATTERN = /^CRS-\d{6}-[A-HJ-NP-Z2-9]{5}$/;
