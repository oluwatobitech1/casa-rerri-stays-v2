"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { PaymentGatewayId } from "@/lib/types";
import { currentUser } from "@/server/auth/session";
import { canAccess } from "@/server/bookings/access";
import { acceptPrice, BookingError, getBookingByRef, recheck, saveGuest, validateGuest, type GuestInput } from "@/server/bookings/service";
import { startPayment } from "@/server/payments/service";

export type GuestState = { errors?: Record<string, string>; error?: string; values?: Partial<GuestInput> } | null;

async function load(reference: string) {
  const b = await getBookingByRef(reference);
  if (!b || !(await canAccess(b, await currentUser()))) throw new BookingError("Booking not found.");
  return b;
}

export async function saveGuestAction(_prev: GuestState, form: FormData): Promise<GuestState> {
  const reference = String(form.get("reference"));
  const g: GuestInput = {
    firstName: String(form.get("firstName") ?? ""),
    lastName: String(form.get("lastName") ?? ""),
    email: String(form.get("email") ?? ""),
    phone: String(form.get("phone") ?? ""),
    nationality: String(form.get("nationality") ?? ""),
    additionalGuests: form.getAll("additionalGuest").map(String),
    specialRequests: String(form.get("specialRequests") ?? ""),
  };
  const errors = validateGuest(g);
  if (Object.keys(errors).length) return { errors: errors as Record<string, string>, values: g };
  try {
    await saveGuest(await load(reference), g);
  } catch (e) {
    return { error: e instanceof BookingError ? e.message : "We couldn’t save your details. Please try again.", values: g };
  }
  redirect(`/checkout/${reference}/review`);
}

export type PayState = { error?: string; priceChanged?: { oldTotal: number; newTotal: number; currency: string }; unavailable?: string } | null;

export async function payAction(_prev: PayState, form: FormData): Promise<PayState> {
  const reference = String(form.get("reference"));
  const gw = String(form.get("gateway")) as PaymentGatewayId;
  if (form.get("terms") !== "on") return { error: "Please accept the booking terms and the cancellation policy." };
  if (gw !== "paystack" && gw !== "flutterwave") return { error: "Choose a payment method." };
  let url: string;
  try {
    let b = await load(reference);
    if (form.get("acceptNewPrice") === "1") {
      await acceptPrice(b);
    } else {
      const r = await recheck(b);
      if (!r.ok && r.reason === "price_changed") {
        revalidatePath(`/checkout/${reference}/review`);
        return { priceChanged: { oldTotal: r.oldTotal, newTotal: r.newTotal, currency: r.currency } };
      }
      if (!r.ok) return { unavailable: r.message };
    }
    b = await load(reference);
    url = await startPayment(b, gw);
  } catch (e) {
    return { error: e instanceof BookingError ? e.message : "We couldn’t start payment. Please try again." };
  }
  redirect(url);
}
