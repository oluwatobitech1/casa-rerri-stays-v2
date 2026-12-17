"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { assertStaff } from "@/server/auth/session";
import { audit } from "@/server/audit";
import { db, schema } from "@/server/db/client";
import { addEvent, approveRefund, BookingError, createRefund, decideCancellation, getBooking, markConfirmedManually, requestCancellation, retrySupplier } from "@/server/bookings/service";
import { registerJobHandlers } from "@/server/jobs-registry";
import { runDueJobs } from "@/server/jobs";
import type { ActionState } from "@/components/admin/ActionForm";

const msg = (e: unknown) => (e instanceof BookingError ? e.message : `Failed: ${(e as Error).message}`);
const done = (id: string, ok: string): ActionState => {
  revalidatePath(`/admin/bookings/${id}`);
  return { ok };
};

export async function retrySupplierAction(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("bookings.operate");
  const id = String(f.get("id"));
  try {
    await retrySupplier(id, actor);
    await audit(actor, "booking.retry_supplier", "booking", id);
    registerJobHandlers();
    await runDueJobs(3);
  } catch (e) {
    return { error: msg(e) };
  }
  return done(id, "Retry queued and attempted.");
}

export async function markConfirmedAction(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("bookings.operate");
  const id = String(f.get("id"));
  const conf = String(f.get("hotelConfirmation") ?? "").trim();
  if (conf.length < 3) return { error: "Enter the hotel’s confirmation number." };
  try {
    await markConfirmedManually(id, conf, actor);
    await audit(actor, "booking.mark_confirmed", "booking", id, null, { hotelConfirmation: conf });
  } catch (e) {
    return { error: msg(e) };
  }
  return done(id, "Marked confirmed; voucher emailed.");
}

export async function adminCancelAction(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("bookings.operate");
  const id = String(f.get("id"));
  const b = await getBooking(id);
  if (!b) return { error: "Not found" };
  try {
    const req = await requestCancellation(b, String(f.get("reason") ?? "Cancelled by Casa Rerri"), actor.id);
    await audit(actor, "booking.cancellation_requested", "booking", id, { status: b.status }, { requestId: req.id });
  } catch (e) {
    return { error: msg(e) };
  }
  return done(id, "Cancellation request created — approve it below.");
}

export async function decideCancellationAction(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("cancellations.decide");
  const id = String(f.get("id"));
  const approve = f.get("decision") === "approve";
  try {
    await decideCancellation(String(f.get("requestId")), approve, String(f.get("note") ?? "") || null, actor);
    await audit(actor, approve ? "cancellation.approve" : "cancellation.reject", "booking", id, null, { requestId: f.get("requestId") });
  } catch (e) {
    return { error: msg(e) };
  }
  return done(id, approve ? "Cancelled. Any refund now awaits finance approval." : "Request rejected.");
}

export async function approveRefundAction(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("refunds.approve");
  const id = String(f.get("id"));
  try {
    await approveRefund(String(f.get("refundId")), actor);
    await audit(actor, "refund.approve", "refund", String(f.get("refundId")));
  } catch (e) {
    return { error: msg(e) };
  }
  revalidatePath("/admin/payments");
  return done(id, "Refund approved and sent to the gateway.");
}

export async function rejectRefundAction(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("refunds.approve");
  const id = String(f.get("id"));
  const refundId = String(f.get("refundId"));
  await db.update(schema.refunds).set({ status: "rejected", approvedBy: actor.id }).where(eq(schema.refunds.id, refundId));
  await addEvent(id, "admin", "Refund rejected by finance", null, actor.id);
  await audit(actor, "refund.reject", "refund", refundId);
  revalidatePath("/admin/payments");
  return done(id, "Refund rejected.");
}

export async function issueRefundAction(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("refunds.approve");
  const id = String(f.get("id"));
  const amount = Number(f.get("amount"));
  const reason = String(f.get("reason") ?? "").trim();
  const b = await getBooking(id);
  if (!b) return { error: "Not found" };
  if (!(amount > 0) || amount > b.total) return { error: "Enter an amount up to the total paid." };
  if (reason.length < 5) return { error: "Give a reason for the refund." };
  try {
    await createRefund(b, amount, reason, actor.id, false);
    await audit(actor, "refund.create", "booking", id, null, { amount, reason });
  } catch (e) {
    return { error: msg(e) };
  }
  return done(id, "Refund created; approve it to send.");
}

export async function addNoteAction(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("bookings.note");
  const id = String(f.get("id"));
  const note = String(f.get("note") ?? "").trim();
  if (!note) return { error: "Write a note first." };
  await addEvent(id, "note", note.slice(0, 2000), null, actor.id);
  await audit(actor, "booking.note", "booking", id);
  return done(id, "Note added.");
}
