import "server-only";
import { sql } from "drizzle-orm";
import { db, schema } from "./db/client";

/**
 * Postgres-backed job queue (no Redis needed). Workers claim due jobs with
 * FOR UPDATE SKIP LOCKED, so concurrent cron ticks never double-run a job.
 */
export type JobType = "supplier_book" | "supplier_poll" | "auto_refund" | "refund_status";
type Handler = (payload: Record<string, unknown>) => Promise<void>;
const handlers = new Map<JobType, Handler>();

export function registerJob(type: JobType, h: Handler) {
  handlers.set(type, h);
}

export async function enqueue(type: JobType, payload: Record<string, unknown>, runAt = new Date(), maxAttempts = 3) {
  await db.insert(schema.jobs).values({ type, payload: payload as never, runAt, maxAttempts });
}

export async function runDueJobs(limit = 20): Promise<{ ran: number; failed: number }> {
  const claimed = await db.execute<{ id: string; type: JobType; payload: Record<string, unknown>; attempts: number; max_attempts: number }>(sql`
    update jobs set status = 'running', locked_at = now(), attempts = attempts + 1
    where id in (
      select id from jobs
      where (status = 'queued' and run_at <= now()) or (status = 'running' and locked_at < now() - interval '10 minutes')
      order by run_at limit ${limit} for update skip locked)
    returning id, type, payload, attempts, max_attempts`);
  let failed = 0;
  for (const j of claimed.rows) {
    const h = handlers.get(j.type);
    try {
      if (!h) throw new Error(`No handler for ${j.type}`);
      await h(j.payload);
      await db.execute(sql`update jobs set status = 'done', last_error = null where id = ${j.id}`);
    } catch (e) {
      failed++;
      const last = j.attempts >= j.max_attempts;
      await db.execute(sql`update jobs set status = ${last ? "failed" : "queued"}, last_error = ${String((e as Error).message).slice(0, 2000)},
        run_at = now() + make_interval(secs => ${60 * j.attempts}) where id = ${j.id}`);
    }
  }
  return { ran: claimed.rows.length, failed };
}
