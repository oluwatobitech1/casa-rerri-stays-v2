"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { assertStaff } from "@/server/auth/session";
import { audit } from "@/server/audit";
import { db, schema } from "@/server/db/client";
import { getSettings, setSetting } from "@/server/settings";
import { storeImage } from "@/server/storage";
import type { ActionState } from "@/components/admin/ActionForm";

export async function saveContact(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("content.manage");
  const g = (k: string) => String(f.get(k) ?? "").trim();
  const email = g("supportEmail");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { error: "Support email isn’t valid." };
  const wa = g("whatsappNumber").replace(/\D/g, "");
  if (wa && (wa.length < 8 || wa.length > 15)) return { error: "WhatsApp number: digits with country code, e.g. 2348012345678." };
  const socials = { instagram: g("instagram"), facebook: g("facebook"), x: g("x"), linkedin: g("linkedin") };
  for (const [k, v] of Object.entries(socials)) if (v && !/^https:\/\//.test(v)) return { error: `${k} link must start with https://` };
  const before = (await getSettings()).contact;
  const after = { supportEmail: email, supportPhone: g("supportPhone"), whatsappNumber: wa, supportHours: g("supportHours"), address: g("address"), socials };
  await setSetting("contact", after, actor.id);
  await audit(actor, "settings.contact", "settings", "contact", before, after);
  revalidatePath("/", "layout");
  return { ok: "Contact details updated across the site." };
}

export async function saveDestination(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("content.manage");
  const id = String(f.get("destId"));
  const blurb = String(f.get("blurb") ?? "").trim();
  if (blurb.length < 10 || blurb.length > 140) return { error: "Blurb should be 10–140 characters." };
  const patch: Partial<typeof schema.destinations.$inferInsert> = { blurb, featured: f.get("featured") === "on", sort: Number(f.get("sort") ?? 0) || 0 };
  const file = f.get("file");
  if (file instanceof File && file.size) {
    try {
      patch.imageUrl = await storeImage(file, `destinations/${id}`);
    } catch (e) {
      return { error: (e as Error).message };
    }
  }
  await db.update(schema.destinations).set(patch).where(eq(schema.destinations.id, id));
  await audit(actor, "destination.update", "destination", id, null, patch);
  revalidatePath("/admin/content");
  return { ok: "Saved." };
}

export async function addDestination(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("content.manage");
  const name = String(f.get("name") ?? "").trim();
  const country = String(f.get("country") ?? "").trim();
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!id || !country) return { error: "Enter a name and country." };
  await db.insert(schema.destinations).values({ id, name, country, blurb: String(f.get("blurb") ?? `${name}, ${country}`), featured: false, sort: 99 }).onConflictDoNothing();
  await audit(actor, "destination.create", "destination", id);
  revalidatePath("/admin/content");
  return { ok: `${name} added.` };
}
