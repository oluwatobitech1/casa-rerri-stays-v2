"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { assertStaff } from "@/server/auth/session";
import { audit } from "@/server/audit";
import { db, schema } from "@/server/db/client";
import { getSettings, setSetting } from "@/server/settings";
import type { ActionState } from "@/components/admin/ActionForm";

const num = (v: FormDataEntryValue | null) => Number(String(v ?? "").trim());

export async function savePricing(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("revenue.manage");
  const vat = num(f.get("vatPercent"));
  const sc = num(f.get("serviceValue"));
  const type = f.get("serviceType") === "fixed" ? "fixed" : "percent";
  if (!(vat >= 0 && vat <= 50)) return { error: "VAT must be between 0 and 50%." };
  if (!(sc >= 0) || (type === "percent" && sc > 50)) return { error: "Service charge is out of range." };
  const before = (await getSettings()).pricing;
  const after = { vatPercent: vat, serviceCharge: { type, value: sc, refundable: f.get("refundable") === "on" }, confirmed: true } as const;
  await setSetting("pricing", after, actor.id);
  await audit(actor, "settings.pricing", "settings", "pricing", before, after);
  revalidatePath("/admin/revenue");
  return { ok: "Saved. New quotes use these values; existing bookings keep their locked prices." };
}

export async function saveFx(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("revenue.manage");
  const rate = num(f.get("ngnPerUsd"));
  if (!(rate >= 100 && rate <= 100000)) return { error: "Enter NGN per 1 USD (for example 1550)." };
  const eurRaw = String(f.get("usdPerEur") ?? "").trim();
  const usdPerEur = eurRaw === "" ? 0 : num(eurRaw);
  if (eurRaw !== "" && !(usdPerEur >= 0.5 && usdPerEur <= 3)) return { error: "Enter US$ per 1 EUR (for example 1.08), or leave it empty." };
  const before = (await getSettings()).fx;
  const after = { ngnPerUsd: rate, asOf: new Date().toISOString().slice(0, 10), confirmed: true, usdPerEur };
  await setSetting("fx", after, actor.id);
  await audit(actor, "settings.fx", "settings", "fx", before, after);
  revalidatePath("/admin/revenue");
  return { ok: `Rate set: ₦${rate.toLocaleString("en-GB")} per US$1${usdPerEur ? `, US$${usdPerEur} per €1` : ""}.` };
}

export async function saveGateways(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("revenue.manage");
  const before = (await getSettings()).gateways;
  const after = { paystack: { enabled: f.get("paystack") === "on", usdEnabled: f.get("paystackUsd") === "on" }, flutterwave: { enabled: f.get("flutterwave") === "on" } };
  if (!after.paystack.enabled && !after.flutterwave.enabled) return { error: "Keep at least one gateway switched on." };
  await setSetting("gateways", after, actor.id);
  await audit(actor, "settings.gateways", "settings", "gateways", before, after);
  revalidatePath("/admin/revenue");
  return { ok: "Gateway settings saved." };
}

export async function saveMarkup(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("revenue.manage");
  const id = String(f.get("ruleId") ?? "");
  const scope = String(f.get("scope")) as "global" | "supplier" | "destination";
  const scopeKey = scope === "global" ? null : String(f.get("scopeKey") ?? "").trim();
  const percent = num(f.get("percent"));
  if (!["global", "supplier", "destination"].includes(scope)) return { error: "Choose a scope." };
  if (scope !== "global" && !scopeKey) return { error: "Choose which supplier or destination." };
  if (!(percent >= 0 && percent <= 100)) return { error: "Markup must be 0–100%." };
  const active = f.get("active") !== "off";
  if (id) {
    const before = await db.query.markupRules.findFirst({ where: eq(schema.markupRules.id, id) });
    if (f.get("delete") === "on") {
      await db.delete(schema.markupRules).where(eq(schema.markupRules.id, id));
      await audit(actor, "markup.delete", "markup_rule", id, before);
    } else {
      await db.update(schema.markupRules).set({ percent, active }).where(eq(schema.markupRules.id, id));
      await audit(actor, "markup.update", "markup_rule", id, before, { percent, active });
    }
  } else {
    const all = await db.select().from(schema.markupRules);
    if (all.some((r) => r.scope === scope && r.scopeKey === scopeKey)) return { error: "A rule for that already exists — edit it instead." };
    const [r] = await db.insert(schema.markupRules).values({ scope, scopeKey, percent, active }).returning();
    await audit(actor, "markup.create", "markup_rule", r!.id, null, { scope, scopeKey, percent });
  }
  revalidatePath("/admin/revenue");
  return { ok: "Markup saved." };
}

/** Sign-up offer shown in the homepage pop-up. Applied on the server when a signed-in customer selects a room. */
export async function saveMemberDiscount(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("revenue.manage");
  const percent = num(f.get("percent"));
  if (!(percent >= 1 && percent <= 50)) return { error: "Discount must be between 1 and 50%." };
  const before = (await getSettings()).memberDiscount;
  const after = { enabled: f.get("enabled") === "on", percent, firstBookingOnly: f.get("firstBookingOnly") === "on" };
  await setSetting("memberDiscount", after, actor.id);
  await audit(actor, "settings.memberDiscount", "settings", "memberDiscount", before, after);
  revalidatePath("/admin/revenue");
  revalidatePath("/", "layout");
  return { ok: after.enabled ? `Sign-up offer on: ${percent}% off the room price${after.firstBookingOnly ? " on a customer’s first booking" : ""}.` : "Sign-up offer switched off. The pop-up is hidden." };
}
