"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, gte, lte } from "drizzle-orm";
import { z } from "zod";
import { assertStaff } from "@/server/auth/session";
import { audit } from "@/server/audit";
import { db, schema } from "@/server/db/client";
import { storeImage } from "@/server/storage";
import { eachNight, addDaysISO } from "@/server/dates";
import type { ActionState } from "@/components/admin/ActionForm";

const FACILITIES = ["wifi", "pool", "gym", "parking", "airport-shuttle", "restaurant", "spa", "power-24h", "air-conditioning", "kitchen", "workspace", "concierge", "beach-access", "family-rooms"];
const RESERVED = /^(hotelbeds|ratehawk|tbo|demo-supplier)--/;

const propertySchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens").max(100).refine((s) => !RESERVED.test(s), "That prefix is reserved"),
  type: z.string().trim().min(2).max(60),
  source: z.enum(["casa-rerri", "partner"]),
  stars: z.coerce.number().int().min(0).max(5),
  destinationId: z.string().trim().min(1),
  area: z.string().trim().min(1).max(80),
  city: z.string().trim().min(1).max(80),
  country: z.string().trim().min(1).max(80),
  address: z.string().trim().min(3).max(200),
  summary: z.string().trim().min(10).max(300),
  description: z.string().trim().min(20).max(6000),
  checkInFrom: z.string().regex(/^\d{2}:\d{2}$/),
  checkOutUntil: z.string().regex(/^\d{2}:\d{2}$/),
});

function parseProperty(f: FormData) {
  const r = propertySchema.safeParse(Object.fromEntries(["name", "slug", "type", "source", "stars", "destinationId", "area", "city", "country", "address", "summary", "description", "checkInFrom", "checkOutUntil"].map((k) => [k, f.get(k) ?? ""])));
  if (!r.success) return { error: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
  return { data: { ...r.data, facilities: f.getAll("facilities").map(String).filter((x) => FACILITIES.includes(x)) } };
}

export async function createProperty(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("properties.manage");
  const p = parseProperty(f);
  if ("error" in p) return { error: p.error };
  if (await db.query.properties.findFirst({ where: eq(schema.properties.slug, p.data.slug) })) return { error: "That URL slug is already used." };
  const [row] = await db.insert(schema.properties).values({ ...p.data, status: "draft" }).returning();
  await audit(actor, "property.create", "property", row!.id, null, p.data);
  redirect(`/admin/properties/${row!.id}?created=1`);
}

export async function updateProperty(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("properties.manage");
  const id = String(f.get("id"));
  const p = parseProperty(f);
  if ("error" in p) return { error: p.error };
  const before = await db.query.properties.findFirst({ where: eq(schema.properties.id, id) });
  if (!before) return { error: "Not found" };
  const clash = await db.query.properties.findFirst({ where: eq(schema.properties.slug, p.data.slug) });
  if (clash && clash.id !== id) return { error: "That URL slug is already used." };
  await db.update(schema.properties).set({ ...p.data, updatedAt: new Date() }).where(eq(schema.properties.id, id));
  await audit(actor, "property.update", "property", id, before, p.data);
  revalidatePath(`/admin/properties/${id}`);
  return { ok: "Saved." };
}

export async function setPropertyStatus(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("properties.manage");
  const id = String(f.get("id"));
  const status = String(f.get("status")) as "draft" | "active" | "inactive";
  if (!["draft", "active", "inactive"].includes(status)) return { error: "Bad status" };
  if (status === "active") {
    const rooms = await db.select().from(schema.roomTypes).where(and(eq(schema.roomTypes.propertyId, id), eq(schema.roomTypes.active, true)));
    if (!rooms.length) return { error: "Add at least one room type with a rate before activating." };
  }
  const featured = f.get("featured") === "on";
  await db.update(schema.properties).set({ status, featured, updatedAt: new Date() }).where(eq(schema.properties.id, id));
  await audit(actor, "property.status", "property", id, null, { status, featured });
  revalidatePath(`/admin/properties/${id}`);
  return { ok: status === "active" ? "Live on the site." : status === "inactive" ? "Deactivated — hidden from search." : "Saved as draft." };
}

export async function uploadImage(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("properties.manage");
  const id = String(f.get("id"));
  const file = f.get("file");
  const alt = String(f.get("alt") ?? "").trim();
  if (!(file instanceof File) || !file.size) return { error: "Choose an image file." };
  if (alt.length < 3) return { error: "Describe the photo (used as alt text)." };
  try {
    const url = await storeImage(file, `properties/${id}`);
    const existing = await db.select().from(schema.propertyImages).where(eq(schema.propertyImages.propertyId, id));
    await db.insert(schema.propertyImages).values({ propertyId: id, url, alt, sort: existing.length });
    await audit(actor, "property.image_add", "property", id, null, { url, alt });
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath(`/admin/properties/${id}`);
  return { ok: "Photo added." };
}

export async function deleteImage(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("properties.manage");
  const id = String(f.get("id"));
  const imageId = String(f.get("imageId"));
  await db.delete(schema.propertyImages).where(and(eq(schema.propertyImages.id, imageId), eq(schema.propertyImages.propertyId, id)));
  await audit(actor, "property.image_delete", "property", id, { imageId });
  revalidatePath(`/admin/properties/${id}`);
  return { ok: "Removed." };
}

export async function makeCover(_p: ActionState, f: FormData): Promise<ActionState> {
  await assertStaff("properties.manage");
  const id = String(f.get("id"));
  const imageId = String(f.get("imageId"));
  const imgs = await db.select().from(schema.propertyImages).where(eq(schema.propertyImages.propertyId, id));
  const ordered = [imgs.find((i) => i.id === imageId)!, ...imgs.filter((i) => i.id !== imageId).sort((a, b) => a.sort - b.sort)].filter(Boolean);
  for (const [i, img] of ordered.entries()) await db.update(schema.propertyImages).set({ sort: i }).where(eq(schema.propertyImages.id, img.id));
  revalidatePath(`/admin/properties/${id}`);
  return { ok: "Cover photo set." };
}

const roomSchema = z.object({
  name: z.string().trim().min(2).max(100),
  bed: z.string().trim().min(2).max(100),
  sizeSqm: z.coerce.number().int().min(0).max(2000).optional(),
  maxAdults: z.coerce.number().int().min(1).max(12),
  maxChildren: z.coerce.number().int().min(0).max(8),
  defaultAllotment: z.coerce.number().int().min(0).max(500),
  highlights: z.string().max(300).optional(),
});

export async function saveRoom(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("properties.manage");
  const id = String(f.get("id"));
  const roomId = String(f.get("roomId") ?? "");
  const r = roomSchema.safeParse(Object.fromEntries(["name", "bed", "sizeSqm", "maxAdults", "maxChildren", "defaultAllotment", "highlights"].map((k) => [k, f.get(k) || undefined])));
  if (!r.success) return { error: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
  const values = { ...r.data, sizeSqm: r.data.sizeSqm ?? null, highlights: (r.data.highlights ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 6), active: f.get("active") !== "off" };
  if (roomId) {
    await db.update(schema.roomTypes).set(values).where(and(eq(schema.roomTypes.id, roomId), eq(schema.roomTypes.propertyId, id)));
    await audit(actor, "room.update", "room_type", roomId, null, values);
  } else {
    const [row] = await db.insert(schema.roomTypes).values({ ...values, propertyId: id }).returning();
    await audit(actor, "room.create", "room_type", row!.id, null, values);
  }
  revalidatePath(`/admin/properties/${id}`);
  return { ok: roomId ? "Room saved." : "Room added — now add a rate." };
}

const rateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  board: z.enum(["room-only", "breakfast", "half-board", "full-board", "all-inclusive"]),
  refundable: z.enum(["yes", "no"]),
  freeCancelDays: z.coerce.number().int().min(0).max(60),
  netPrice: z.coerce.number().positive().max(100_000_000),
  currency: z.enum(["NGN", "USD"]),
});

export async function saveRate(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("properties.manage");
  const id = String(f.get("id"));
  const roomTypeId = String(f.get("roomTypeId"));
  const rateId = String(f.get("rateId") ?? "");
  const r = rateSchema.safeParse(Object.fromEntries(["name", "board", "refundable", "freeCancelDays", "netPrice", "currency"].map((k) => [k, f.get(k) ?? ""])));
  if (!r.success) return { error: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
  const rt = await db.query.roomTypes.findFirst({ where: and(eq(schema.roomTypes.id, roomTypeId), eq(schema.roomTypes.propertyId, id)) });
  if (!rt) return { error: "Room not found" };
  const values = { ...r.data, refundable: r.data.refundable === "yes", active: f.get("active") !== "off" };
  if (rateId) {
    const before = await db.query.ratePlans.findFirst({ where: eq(schema.ratePlans.id, rateId) });
    await db.update(schema.ratePlans).set(values).where(and(eq(schema.ratePlans.id, rateId), eq(schema.ratePlans.roomTypeId, roomTypeId)));
    await audit(actor, "rate.update", "rate_plan", rateId, before, values);
  } else {
    const [row] = await db.insert(schema.ratePlans).values({ ...values, roomTypeId }).returning();
    await audit(actor, "rate.create", "rate_plan", row!.id, null, values);
  }
  revalidatePath(`/admin/properties/${id}`);
  return { ok: "Rate saved." };
}

/** Bulk availability: set allotment, price override and/or closure for a date range (FR-11.2). */
export async function saveAvailability(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("properties.manage");
  const id = String(f.get("id"));
  const roomTypeId = String(f.get("roomTypeId"));
  const from = String(f.get("from"));
  const to = String(f.get("to"));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || to < from) return { error: "Choose a valid date range." };
  const nights = eachNight(from, addDaysISO(to, 1));
  if (nights.length > 366) return { error: "Update at most one year at a time." };
  const rt = await db.query.roomTypes.findFirst({ where: and(eq(schema.roomTypes.id, roomTypeId), eq(schema.roomTypes.propertyId, id)) });
  if (!rt) return { error: "Room not found" };
  const allot = f.get("allotment") === "" ? null : Number(f.get("allotment"));
  const priceRaw = String(f.get("priceOverride") ?? "");
  const price = priceRaw === "" ? null : Number(priceRaw);
  const closed = f.get("closed") === "on";
  if (allot !== null && (!Number.isInteger(allot) || allot < 0 || allot > 500)) return { error: "Rooms available must be 0–500." };
  if (price !== null && !(price > 0)) return { error: "Price override must be a positive amount, or leave it blank." };
  if (f.get("clear") === "on") {
    await db.delete(schema.availability).where(and(eq(schema.availability.roomTypeId, roomTypeId), gte(schema.availability.date, from), lte(schema.availability.date, to)));
  } else {
    for (const date of nights) {
      await db
        .insert(schema.availability)
        .values({ roomTypeId, date, allotment: allot ?? rt.defaultAllotment, priceOverride: price, closed })
        .onConflictDoUpdate({ target: [schema.availability.roomTypeId, schema.availability.date], set: { ...(allot !== null ? { allotment: allot } : {}), priceOverride: price, closed } });
    }
  }
  await audit(actor, "availability.update", "room_type", roomTypeId, null, { from, to, allot, price, closed, clear: f.get("clear") === "on" });
  revalidatePath(`/admin/properties/${id}`);
  return { ok: `Updated ${nights.length} night${nights.length === 1 ? "" : "s"}.` };
}
