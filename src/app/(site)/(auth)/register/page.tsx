import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/server/auth/session";
import { AuthShell } from "../AuthShell";
import { RegisterForm } from "../Forms";

export const metadata: Metadata = { title: "Create an account" };
export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  if (await currentUser()) redirect("/account");
  return (
    <AuthShell
      title="Create your account"
      intro={
        <>
          <p>Keep every booking in one place, download vouchers and receipts, and save your details for faster checkout.</p>
          <p className="mt-3">Bookings you’ve already made with the same email are added to your account once you confirm your email.</p>
        </>
      }
    >
      <RegisterForm />
    </AuthShell>
  );
}
