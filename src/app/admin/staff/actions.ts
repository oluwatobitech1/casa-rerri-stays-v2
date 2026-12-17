"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { assertStaff, destroyAllSessions } from "@/server/auth/session";
import { hashPassword } from "@/server/auth/password";
import { requestPasswordReset } from "@/server/auth/accounts";
import { STAFF_ROLES, type Role } from "@/server/auth/permissions";
import { audit } from "@/server/audit";
import { db, schema } from "@/server/db/client";
import { randomToken } from "@/server/security/crypto";
import type { ActionState } from "@/components/admin/ActionForm";

/** Invite staff: creates the account with a random password and emails a set-password link. */
export async function inviteStaff(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("staff.manage");
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  const role = String(f.get("role")) as Role;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { error: "Enter a valid email." };
  if (!STAFF_ROLES.includes(role)) return { error: "Choose a role." };
  const existing = await db.query.users.findFirst({ where: sql`lower(${schema.users.email}) = ${email}` });
  if (existing) {
    await db.update(schema.users).set({ role, disabledAt: null }).where(eq(schema.users.id, existing.id));
    await destroyAllSessions(existing.id);
    await audit(actor, "staff.role_change", "user", existing.id, { role: existing.role }, { role });
    revalidatePath("/admin/staff");
    return { ok: `${email} is now ${role}.` };
  }
  const [u] = await db
    .insert(schema.users)
    .values({ email, passwordHash: await hashPassword(randomToken(24)), firstName: String(f.get("firstName") ?? "").trim() || "Staff", lastName: String(f.get("lastName") ?? "").trim() || "Member", role, emailVerifiedAt: new Date() })
    .returning();
  await requestPasswordReset(email);
  await audit(actor, "staff.invite", "user", u!.id, null, { email, role });
  revalidatePath("/admin/staff");
  return { ok: `Invited ${email}. They’ll get an email to set a password (link valid 30 minutes).` };
}

export async function updateStaff(_p: ActionState, f: FormData): Promise<ActionState> {
  const actor = await assertStaff("staff.manage");
  const id = String(f.get("userId"));
  if (id === actor.id) return { error: "You can’t change your own access." };
  const role = String(f.get("role")) as Role;
  const disabled = f.get("disabled") === "on";
  if (![...STAFF_ROLES, "customer"].includes(role)) return { error: "Bad role." };
  const before = await db.query.users.findFirst({ where: eq(schema.users.id, id) });
  await db.update(schema.users).set({ role, disabledAt: disabled ? new Date() : null }).where(eq(schema.users.id, id));
  await destroyAllSessions(id);
  await audit(actor, "staff.update", "user", id, { role: before?.role, disabled: !!before?.disabledAt }, { role, disabled });
  revalidatePath("/admin/staff");
  return { ok: "Saved; their sessions were signed out." };
}
