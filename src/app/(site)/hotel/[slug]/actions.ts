"use server";

import { redirect } from "next/navigation";
import { criteriaFromParams } from "@/lib/search-params";
import { currentUser, clientIp } from "@/server/auth/session";
import { BookingError, createDraft } from "@/server/bookings/service";
import { grantAccess } from "@/server/bookings/access";
import { rateLimit } from "@/server/rate-limit";

export type SelectRoomState = { error: string } | null;

/** Room selection → booking draft holding the room for 20 minutes (FR-3.4). */
export async function selectRoom(_prev: SelectRoomState, form: FormData): Promise<SelectRoomState> {
  const slug = String(form.get("slug") ?? "");
  const rateKey = String(form.get("rateKey") ?? "");
  const currency = form.get("currency") === "USD" ? "USD" : "NGN";
  const criteria = criteriaFromParams(new URLSearchParams(String(form.get("criteria") ?? "")));
  if (!(await rateLimit(`draft:${await clientIp()}`, 30, 3600))) return { error: "Too many attempts. Please wait a few minutes and try again." };
  let reference: string;
  try {
    const user = await currentUser();
    const b = await createDraft({ slug, rateKey, criteria, currency, user });
    await grantAccess(b.id);
    reference = b.reference;
  } catch (e) {
    if (e instanceof BookingError) return { error: e.message };
    console.error("selectRoom failed", e);
    return { error: "Something went wrong holding this room. Please try again." };
  }
  redirect(`/checkout/${reference}`);
}
