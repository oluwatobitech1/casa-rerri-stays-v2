"use server";

import { sql } from "drizzle-orm";
import { clientIp } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { rateLimit } from "@/server/rate-limit";

export type NewsletterState = { ok?: boolean; error?: string; email?: string } | null;

/** Stores a newsletter sign-up with consent time. Nothing is emailed from here. */
export async function subscribe(_p: NewsletterState, f: FormData): Promise<NewsletterState> {
  if (String(f.get("company") ?? "")) return { ok: true }; // honeypot
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) return { error: "Enter a valid email address.", email };
  if (f.get("newsletterConsent") !== "on") return { error: "Tick the box to agree to receive emails from Casa Rerri Stays.", email };
  if (!(await rateLimit(`newsletter:${await clientIp()}`, 5, 3600))) return { error: "Too many attempts. Please try again later.", email };
  await db.execute(sql`
    insert into newsletter_subscribers (email, source) values (${email}, 'homepage')
    on conflict (lower(email)) do update set unsubscribed_at = null, consent_at = now()`);
  return { ok: true };
}
