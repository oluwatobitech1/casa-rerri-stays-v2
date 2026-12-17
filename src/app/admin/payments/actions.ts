"use server";

import { revalidatePath } from "next/cache";
import { assertStaff } from "@/server/auth/session";
import { audit } from "@/server/audit";
import { reconcile, verifyAttempt } from "@/server/payments/service";
import type { ActionState } from "@/components/admin/ActionForm";

export async function runReconciliation(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("reconciliation.view");
  const day = String(f.get("day") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { error: "Choose a date." };
  const report = await reconcile(day);
  await audit(actor, "payments.reconcile", "reconciliation", day, null, report);
  revalidatePath("/admin/payments");
  return { ok: report.length ? `Reconciled ${day}.` : "No gateway is configured, so there is nothing to reconcile yet." };
}

export async function reverifyAction(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("payments.view");
  const ref = String(f.get("reference"));
  const out = await verifyAttempt(ref, "admin");
  await audit(actor, "payments.reverify", "payment_attempt", ref, null, { state: out.state });
  revalidatePath("/admin/payments");
  return { ok: `Gateway says: ${out.state}` };
}
