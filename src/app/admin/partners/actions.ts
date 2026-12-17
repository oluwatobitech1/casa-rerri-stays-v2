"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { assertStaff } from "@/server/auth/session";
import { audit } from "@/server/audit";
import { db, schema } from "@/server/db/client";
import type { ActionState } from "@/components/admin/ActionForm";

/** Approve: create a DRAFT partner property for operations to complete (FR-8.2, 11.7). */
export async function approvePartner(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("partners.review");
  const id = String(f.get("partnerId"));
  const p = await db.query.partners.findFirst({ where: eq(schema.partners.id, id) });
  if (!p || p.status !== "pending") return { error: "This application has already been reviewed." };
  const base = p.propertyName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "partner-property";
  let slug = base;
  for (let i = 2; await db.query.properties.findFirst({ where: eq(schema.properties.slug, slug) }); i++) slug = `${base}-${i}`;
  const [prop] = await db
    .insert(schema.properties)
    .values({ slug, name: p.propertyName, type: "Hotel", source: "partner", partnerId: p.id, status: "draft", area: p.propertyCity, city: p.propertyCity, country: "Nigeria", address: p.address, summary: p.propertyDescription.slice(0, 280), description: p.propertyDescription })
    .returning();
  await db.update(schema.partners).set({ status: "approved", reviewedBy: actor.id, reviewedAt: new Date(), reviewNote: String(f.get("note") ?? "") || null, propertyId: prop!.id }).where(eq(schema.partners.id, id));
  await audit(actor, "partner.approve", "partner", id, null, { propertyId: prop!.id });
  redirect(`/admin/properties/${prop!.id}?created=1`);
}

export async function rejectPartner(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("partners.review");
  const id = String(f.get("partnerId"));
  const note = String(f.get("note") ?? "").trim();
  if (note.length < 5) return { error: "Give a short reason (kept on record)." };
  await db.update(schema.partners).set({ status: "rejected", reviewedBy: actor.id, reviewedAt: new Date(), reviewNote: note }).where(eq(schema.partners.id, id));
  await audit(actor, "partner.reject", "partner", id, null, { note });
  revalidatePath("/admin/partners");
  return { ok: "Application rejected." };
}
