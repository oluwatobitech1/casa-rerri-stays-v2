"use server";

import { redirect } from "next/navigation";
import { clientIp, currentUser } from "@/server/auth/session";
import { canAccess, grantAccess } from "@/server/bookings/access";
import { BookingError, getBookingByRef, requestCancellation } from "@/server/bookings/service";
import { BOOKING_REFERENCE_PATTERN } from "@/server/payments/references";
import { rateLimit } from "@/server/rate-limit";

export type LookupState = { error?: string; values?: { reference: string; email: string } } | null;

/** Guest booking lookup by reference + email (FR-4.7). */
export async function lookupBooking(_prev: LookupState, form: FormData): Promise<LookupState> {
  const reference = String(form.get("reference") ?? "").trim().toUpperCase();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const values = { reference, email };
  if (!BOOKING_REFERENCE_PATTERN.test(reference)) return { error: "Enter your booking reference as shown in your email, e.g. CRS-261216-AB3CD.", values };
  if (!email.includes("@")) return { error: "Enter the email address used for the booking.", values };
  if (!(await rateLimit(`lookup:${await clientIp()}`, 10, 900))) return { error: "Too many attempts. Please wait 15 minutes and try again.", values };
  const b = await getBookingByRef(reference);
  if (!b || (b.guestEmail ?? "").toLowerCase() !== email) return { error: "We couldn’t find a booking with that reference and email.", values };
  await grantAccess(b.id);
  redirect(`/booking/${reference}`);
}

export type CancelState = { error?: string } | null;

export async function cancelBooking(_prev: CancelState, form: FormData): Promise<CancelState> {
  const reference = String(form.get("reference"));
  if (form.get("confirm") !== "on") return { error: "Please confirm that you understand the refund amount." };
  const user = await currentUser();
  const b = await getBookingByRef(reference);
  if (!b || !(await canAccess(b, user))) return { error: "Booking not found." };
  try {
    await requestCancellation(b, String(form.get("reason") ?? "").trim() || null, user?.id ?? null);
  } catch (e) {
    return { error: e instanceof BookingError ? e.message : "We couldn’t submit your request. Please try again or contact support." };
  }
  redirect(`/booking/${reference}?cancelled=requested`);
}
