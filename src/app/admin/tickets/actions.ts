"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { assertStaff } from "@/server/auth/session";
import { audit } from "@/server/audit";
import { db, schema } from "@/server/db/client";
import type { ActionState } from "@/components/admin/ActionForm";

export async function setTicketStatus(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("tickets.manage");
  const id = String(f.get("ticketId"));
  const status = f.get("status") === "closed" ? "closed" : "open";
  await db.update(schema.supportTickets).set({ status }).where(eq(schema.supportTickets.id, id));
  await audit(actor, `ticket.${status}`, "support_ticket", id);
  revalidatePath("/admin/tickets");
  return { ok: status === "closed" ? "Closed." : "Reopened." };
}
