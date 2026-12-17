import "server-only";
import { cookies } from "next/headers";
import type { Booking } from "../db/schema";
import { can } from "../auth/permissions";
import type { SessionUser } from "../auth/session";
import { sign, unsign } from "../security/crypto";

/**
 * Guest checkout without an account (FR-4.7): the browser that created a
 * booking, or looked it up by reference + email, holds a signed cookie
 * listing the booking ids it may open.
 */
const COOKIE = "crs_bookings";

async function ids(): Promise<string[]> {
  const raw = (await cookies()).get(COOKIE)?.value;
  const v = raw ? unsign(raw) : null;
  return v ? v.split(",").filter(Boolean) : [];
}

export async function grantAccess(bookingId: string) {
  const list = [bookingId, ...(await ids()).filter((x) => x !== bookingId)].slice(0, 25);
  (await cookies()).set(COOKIE, sign(list.join(",")), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 90,
  });
}

export async function canAccess(b: Booking, user: SessionUser | null): Promise<boolean> {
  if (user && (b.userId === user.id || can(user.role, "bookings.view"))) return true;
  if (user && b.guestEmail && b.guestEmail.toLowerCase() === user.email.toLowerCase() && user.emailVerified) return true;
  return (await ids()).includes(b.id);
}
