import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/server/auth/session";
import { getSetting } from "@/server/settings";
import { AuthShell } from "../AuthShell";
import { RegisterForm } from "../Forms";

export const metadata: Metadata = { title: "Create an account" };
export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  if (await currentUser()) redirect("/account");
  const offer = await getSetting("memberDiscount");
  return (
    <AuthShell
      title="Create your account"
      intro={
        <>
          {offer.enabled && offer.percent > 0 && (
            <p className="mb-3 font-semibold text-ink">
              Members save {offer.percent}% on the room price{offer.firstBookingOnly ? " of their first booking" : ""} — just sign in before you choose a room.
            </p>
          )}
          <p>Keep every booking in one place, download vouchers and receipts, and save your details for faster checkout.</p>
          <p className="mt-3">Bookings you’ve already made with the same email are added to your account once you confirm your email.</p>
        </>
      }
    >
      <RegisterForm />
    </AuthShell>
  );
}
