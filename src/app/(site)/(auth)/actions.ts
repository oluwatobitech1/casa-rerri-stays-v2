"use server";

import { redirect } from "next/navigation";
import { AuthError, login, register, requestPasswordReset, resetPassword, sendVerification } from "@/server/auth/accounts";
import { clientIp, currentUser } from "@/server/auth/session";
import { STAFF_ROLES } from "@/server/auth/permissions";
import { rateLimit } from "@/server/rate-limit";

export type FormState = { error?: string; ok?: string; values?: Record<string, string> } | null;

const safeNext = (n: FormDataEntryValue | null, fallback: string) => {
  const v = String(n ?? "");
  return v.startsWith("/") && !v.startsWith("//") ? v : fallback;
};

export async function loginAction(_p: FormState, f: FormData): Promise<FormState> {
  const email = String(f.get("email") ?? "").trim();
  const values = { email };
  const ip = await clientIp();
  if (!(await rateLimit(`login:${ip}`, 10, 900)) || !(await rateLimit(`login:${email.toLowerCase()}`, 8, 900))) return { error: "Too many sign-in attempts. Please wait 15 minutes.", values };
  let staff = false;
  try {
    const u = await login(email, String(f.get("password") ?? ""));
    staff = STAFF_ROLES.includes(u.role);
  } catch (e) {
    return { error: e instanceof AuthError ? e.message : "We couldn’t sign you in. Please try again.", values };
  }
  redirect(safeNext(f.get("next"), staff ? "/admin" : "/my-bookings"));
}

export async function registerAction(_p: FormState, f: FormData): Promise<FormState> {
  const values = Object.fromEntries(["firstName", "lastName", "email", "phone", "nationality"].map((k) => [k, String(f.get(k) ?? "")]));
  if (!values.firstName!.trim() || !values.lastName!.trim()) return { error: "Enter your first and last name.", values };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email!.trim())) return { error: "Enter a valid email address.", values };
  if (String(f.get("password")) !== String(f.get("confirm"))) return { error: "Passwords don’t match.", values };
  if (!(await rateLimit(`register:${await clientIp()}`, 5, 3600))) return { error: "Too many sign-ups from this connection. Please try later.", values };
  try {
    await register({ ...(values as Record<string, string>), firstName: values.firstName!, lastName: values.lastName!, email: values.email!, phone: values.phone!, nationality: values.nationality!, password: String(f.get("password") ?? ""), consent: f.get("consent") === "on" });
  } catch (e) {
    return { error: e instanceof AuthError ? e.message : "We couldn’t create your account. Please try again.", values };
  }
  redirect("/account?welcome=1");
}

export async function forgotAction(_p: FormState, f: FormData): Promise<FormState> {
  const email = String(f.get("email") ?? "").trim();
  if (!email.includes("@")) return { error: "Enter your email address.", values: { email } };
  if (await rateLimit(`reset:${await clientIp()}`, 5, 900)) await requestPasswordReset(email);
  return { ok: "If an account exists for that email, we’ve sent a reset link. It expires in 30 minutes." };
}

export async function resetAction(_p: FormState, f: FormData): Promise<FormState> {
  const pw = String(f.get("password") ?? "");
  if (pw !== String(f.get("confirm") ?? "")) return { error: "Passwords don’t match." };
  try {
    await resetPassword(String(f.get("token") ?? ""), pw);
  } catch (e) {
    return { error: e instanceof AuthError ? e.message : "We couldn’t reset your password." };
  }
  redirect("/login?reset=1");
}

export async function resendVerificationAction(): Promise<FormState> {
  const u = await currentUser();
  if (!u) return { error: "Please sign in." };
  if (u.emailVerified) return { ok: "Your email is already confirmed." };
  if (!(await rateLimit(`verify:${u.id}`, 3, 3600))) return { error: "We’ve sent several links already. Please check your inbox and spam folder." };
  await sendVerification(u.id, u.email, u.firstName);
  return { ok: `We’ve sent a new confirmation link to ${u.email}.` };
}
