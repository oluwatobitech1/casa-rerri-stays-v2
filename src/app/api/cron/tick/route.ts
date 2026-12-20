import { and, eq, lt, sql } from "drizzle-orm";
import { db, schema } from "@/server/db/client";
import { runDueJobs } from "@/server/jobs";
import { warmLiveStays } from "@/server/catalog";
import { registerJobHandlers } from "@/server/jobs-registry";
import { alertPaidUnconfirmed, reverifyPending } from "@/server/payments/service";
import { cronAuthorized } from "../auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Every 5 minutes: jobs, payment re-verification, alerts, housekeeping. */
export async function GET(req: Request) {
  if (!cronAuthorized(req)) return new Response("unauthorized", { status: 401 });
  registerJobHandlers();
  const jobs = await runDueJobs(25);
  const payments = await reverifyPending();
  const alerts = await alertPaidUnconfirmed();
  const completed = await db
    .update(schema.bookings)
    .set({ status: "completed", updatedAt: new Date() })
    .where(and(eq(schema.bookings.status, "confirmed"), lt(schema.bookings.checkOut, sql`(now() at time zone 'Africa/Lagos')::date`)))
    .returning({ id: schema.bookings.id });
  await db.delete(schema.searchCache).where(lt(schema.searchCache.expiresAt, new Date()));
  await db.delete(schema.sessions).where(lt(schema.sessions.expiresAt, new Date()));
  await db.delete(schema.rateLimits).where(lt(schema.rateLimits.windowStart, new Date(Date.now() - 86400_000)));
  const homepage = await warmLiveStays().catch(() => null);
  return Response.json({ jobs, payments, alerts, completed: completed.length, homepage });
}
