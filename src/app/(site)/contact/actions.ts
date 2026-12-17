"use server";

import { clientIp } from "@/server/auth/session";
import { db, schema } from "@/server/db/client";
import { rateLimit } from "@/server/rate-limit";
import { BOOKING_REFERENCE_PATTERN } from "@/server/payments/references";

export type ContactState = { error?: string; ok?: boolean; values?: Record<string, string> } | null;

/** Contact form → support ticket visible in admin (FR-10.4). */
export async function sendMessage(_p: ContactState, f: FormData): Promise<ContactState> {
  if (String(f.get("website") ?? "")) return { ok: true }; // honeypot
  const values = Object.fromEntries(["name", "email", "reference", "subject", "message"].map((k) => [k, String(f.get(k) ?? "").trim()]));
  if (!values.name || values.name.length > 120) return { error: "Enter your name.", values };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email!)) return { error: "Enter a valid email so we can reply.", values };
  const ref = values.reference!.toUpperCase();
  if (ref && !BOOKING_REFERENCE_PATTERN.test(ref)) return { error: "Booking references look like CRS-261216-AB3CD. Leave it blank if you don’t have one.", values };
  if (!values.message || values.message.length < 10) return { error: "Tell us a little more so we can help.", values };
  if (values.message.length > 5000) return { error: "Please keep your message under 5,000 characters.", values };
  if (!(await rateLimit(`contact:${await clientIp()}`, 5, 3600))) return { error: "You’ve sent several messages already. We’ll be in touch soon.", values };
  await db.insert(schema.supportTickets).values({ name: values.name, email: values.email!.toLowerCase(), bookingReference: ref || null, subject: values.subject || "General enquiry", message: values.message });
  return { ok: true };
}
