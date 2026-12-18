"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { assertStaff } from "@/server/auth/session";
import { audit } from "@/server/audit";
import { db, schema } from "@/server/db/client";
import { storeImage } from "@/server/storage";
import { getSetting, setSetting } from "@/server/settings";
import type { ActionState } from "@/components/admin/ActionForm";

const offerSchema = z.object({
  title: z.string().trim().min(3).max(80),
  description: z.string().trim().min(10).max(240),
  ctaLabel: z.string().trim().min(2).max(40),
  ctaHref: z.string().trim().regex(/^\/(?!\/)[^\s]*$/, "Link must be a page on this site, starting with /"),
  sort: z.coerce.number().int().min(0).max(99),
});

export async function saveOffer(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("content.manage");
  const id = String(f.get("offerId") ?? "");
  const r = offerSchema.safeParse(Object.fromEntries(["title", "description", "ctaLabel", "ctaHref", "sort"].map((k) => [k, f.get(k) ?? ""])));
  if (!r.success) return { error: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
  const values: Partial<typeof schema.offers.$inferInsert> = { ...r.data, active: f.get("active") === "on", isDemo: f.get("isDemo") === "on" };
  const file = f.get("file");
  if (file instanceof File && file.size) {
    try {
      values.imageUrl = await storeImage(file, "offers");
    } catch (e) {
      return { error: (e as Error).message };
    }
  }
  if (f.get("delete") === "on" && id) {
    await db.delete(schema.offers).where(eq(schema.offers.id, id));
    await audit(actor, "offer.delete", "offer", id);
  } else if (id) {
    await db.update(schema.offers).set(values).where(eq(schema.offers.id, id));
    await audit(actor, "offer.update", "offer", id, null, values);
  } else {
    const [row] = await db.insert(schema.offers).values(values as typeof schema.offers.$inferInsert).returning();
    await audit(actor, "offer.create", "offer", row!.id, null, values);
  }
  revalidatePath("/");
  revalidatePath("/admin/content");
  return { ok: "Offer saved." };
}

const testimonialSchema = z.object({
  quote: z.string().trim().min(10).max(400),
  author: z.string().trim().min(2).max(80),
  context: z.string().trim().max(80).optional(),
  sort: z.coerce.number().int().min(0).max(99),
});

export async function saveTestimonial(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("content.manage");
  const id = String(f.get("testimonialId") ?? "");
  const r = testimonialSchema.safeParse(Object.fromEntries(["quote", "author", "context", "sort"].map((k) => [k, f.get(k) ?? ""])));
  if (!r.success) return { error: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
  const values = { ...r.data, context: r.data.context || null, active: f.get("active") === "on", verified: f.get("verified") === "on" };
  if (f.get("delete") === "on" && id) {
    await db.delete(schema.testimonials).where(eq(schema.testimonials.id, id));
    await audit(actor, "testimonial.delete", "testimonial", id);
  } else if (id) {
    await db.update(schema.testimonials).set(values).where(eq(schema.testimonials.id, id));
    await audit(actor, "testimonial.update", "testimonial", id, null, values);
  } else {
    const [row] = await db.insert(schema.testimonials).values(values).returning();
    await audit(actor, "testimonial.create", "testimonial", row!.id, null, values);
  }
  revalidatePath("/");
  revalidatePath("/admin/content");
  return { ok: "Testimonial saved." };
}

/** Homepage hero photograph — real photography uploaded by staff (never a stock or generated image chosen by code). */
export async function saveHero(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("content.manage");
  const current = await getSetting("homepage");
  const alt = String(f.get("heroImageAlt") ?? "").trim().slice(0, 160);
  let url = current.heroImageUrl;
  if (f.get("remove") === "on") url = null;
  const file = f.get("file");
  if (file instanceof File && file.size) {
    try {
      url = await storeImage(file, "homepage");
    } catch (e) {
      return { error: (e as Error).message };
    }
  }
  if (url && !alt) return { error: "Describe the photo for screen readers (alt text)." };
  const next = { heroImageUrl: url, heroImageAlt: alt };
  await setSetting("homepage", next, actor.id);
  await audit(actor, "settings.homepage", "settings", "homepage", current, next);
  revalidatePath("/");
  return { ok: "Homepage photo saved." };
}
