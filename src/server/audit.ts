import "server-only";
import { db, schema } from "./db/client";
import type { SessionUser } from "./auth/session";
import { clientIp } from "./auth/session";

/** Record an administrative action (FR-11.8). */
export async function audit(actor: SessionUser | null, action: string, entity: string, entityId: string | null, before?: unknown, after?: unknown) {
  let ip: string | null = null;
  try {
    ip = await clientIp();
  } catch {
    /* outside a request (jobs) */
  }
  await db.insert(schema.auditLog).values({
    actorId: actor?.id ?? null,
    actorEmail: actor?.email ?? "system",
    action,
    entity,
    entityId,
    before: (before ?? null) as never,
    after: (after ?? null) as never,
    ip,
  });
}
