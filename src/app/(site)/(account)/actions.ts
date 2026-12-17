"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { AuthError, changePassword } from "@/server/auth/accounts";
import { currentUser } from "@/server/auth/session";
import { db, schema } from "@/server/db/client";

export type ProfileState = { error?: string; ok?: string } | null;

export async function updateProfile(_p: ProfileState, f: FormData): Promise<ProfileState> {
  const u = await currentUser();
  if (!u) return { error: "Please sign in again." };
  const firstName = String(f.get("firstName") ?? "").trim();
  const lastName = String(f.get("lastName") ?? "").trim();
  if (!firstName || !lastName || firstName.length > 80 || lastName.length > 80) return { error: "Enter your first and last name." };
  const phone = String(f.get("phone") ?? "").trim();
  if (phone && phone.replace(/\D/g, "").length < 7) return { error: "Enter a valid phone number with country code." };
  const preferredCurrency = f.get("preferredCurrency") === "USD" ? "USD" : "NGN";
  await db
    .update(schema.users)
    .set({ firstName, lastName, phone: phone || null, nationality: String(f.get("nationality") ?? "") || null, preferredCurrency, updatedAt: new Date() })
    .where(eq(schema.users.id, u.id));
  revalidatePath("/account");
  return { ok: "Your profile has been saved." };
}

export async function changePasswordAction(_p: ProfileState, f: FormData): Promise<ProfileState> {
  const u = await currentUser();
  if (!u) return { error: "Please sign in again." };
  if (String(f.get("next")) !== String(f.get("confirm"))) return { error: "New passwords don’t match." };
  try {
    await changePassword(u.id, String(f.get("current") ?? ""), String(f.get("next") ?? ""));
  } catch (e) {
    return { error: e instanceof AuthError ? e.message : "We couldn’t change your password." };
  }
  return { ok: "Password changed. Other devices have been signed out." };
}
