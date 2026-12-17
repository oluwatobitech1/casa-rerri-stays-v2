import "server-only";
import { notFound } from "next/navigation";
import { currentUser } from "../auth/session";
import { canAccess } from "./access";
import { getBookingByRef } from "./service";

/** Load a booking by reference for the current visitor, or 404 (never reveal existence). */
export async function loadBookingForVisitor(reference: string) {
  const [b, user] = await Promise.all([getBookingByRef(reference), currentUser()]);
  if (!b || !(await canAccess(b, user))) notFound();
  return { booking: b, user };
}
