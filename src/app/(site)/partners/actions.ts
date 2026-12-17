"use server";

import { clientIp } from "@/server/auth/session";
import { db, schema } from "@/server/db/client";
import { encrypt } from "@/server/security/crypto";
import { rateLimit } from "@/server/rate-limit";

export type PartnerState = { error?: string; ok?: boolean; values?: Record<string, string> } | null;

const FIELDS = ["businessName", "cacNumber", "contactName", "email", "phone", "address", "bankName", "accountName", "accountNumber", "propertyName", "propertyCity", "propertyDescription", "roomCount"] as const;

/** Partner registration + property submission (FR-8.1, 8.2). Goes live only after admin approval. */
export async function submitPartner(_p: PartnerState, f: FormData): Promise<PartnerState> {
  const v = Object.fromEntries(FIELDS.map((k) => [k, String(f.get(k) ?? "").trim()])) as Record<(typeof FIELDS)[number], string>;
  const values = { ...v, accountNumber: "" }; // never echo bank details back
  const missing = FIELDS.find((k) => !v[k]);
  if (missing) return { error: "Please complete every field.", values };
  if (!/^(RC|BN|IT)?\s?\d{4,10}$/i.test(v.cacNumber)) return { error: "Enter your CAC registration number (e.g. RC 1234567 or BN 1234567).", values };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email)) return { error: "Enter a valid email address.", values };
  if (!/^\d{10}$/.test(v.accountNumber)) return { error: "Enter a 10-digit NUBAN account number.", values };
  const rooms = Number(v.roomCount);
  if (!Number.isInteger(rooms) || rooms < 1 || rooms > 2000) return { error: "Enter the number of rooms or units.", values };
  if (f.get("consent") !== "on") return { error: "Please confirm you’re authorised to list this property.", values };
  if (!(await rateLimit(`partner:${await clientIp()}`, 3, 86400))) return { error: "We’ve already received submissions from this connection today.", values };
  await db.insert(schema.partners).values({
    businessName: v.businessName,
    cacNumber: v.cacNumber.toUpperCase(),
    contactName: v.contactName,
    email: v.email.toLowerCase(),
    phone: v.phone,
    address: v.address,
    bankDetailsEnc: encrypt(JSON.stringify({ bankName: v.bankName, accountName: v.accountName, accountNumber: v.accountNumber })),
    propertyName: v.propertyName,
    propertyCity: v.propertyCity,
    propertyDescription: v.propertyDescription.slice(0, 4000),
    roomCount: rooms,
  });
  return { ok: true };
}
