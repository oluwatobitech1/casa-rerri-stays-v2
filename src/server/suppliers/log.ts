import "server-only";
import { db, schema } from "../db/client";
import { SupplierError } from "./types";

/**
 * Wrap every supplier call: logs request and raw response for audit
 * (FR-5.4) and retries transient failures with backoff.
 */
export async function supplierCall<T>(
  opts: { source: string; operation: string; bookingId?: string | null; request?: unknown; retries?: number },
  fn: () => Promise<{ result: T; raw?: unknown }>,
): Promise<T> {
  const retries = opts.retries ?? 0;
  let attempt = 0;
  for (;;) {
    const started = Date.now();
    try {
      const { result, raw } = await fn();
      await log(opts, true, raw, null, Date.now() - started);
      return result;
    } catch (e) {
      const err = e instanceof Error ? e : new Error(String(e));
      await log(opts, false, (e as { raw?: unknown }).raw, err.message, Date.now() - started);
      const retryable = e instanceof SupplierError ? e.retryable : true;
      if (!retryable || attempt >= retries) throw err;
      attempt += 1;
      await new Promise((r) => setTimeout(r, 300 * 2 ** attempt));
    }
  }
}

async function log(opts: { source: string; operation: string; bookingId?: string | null; request?: unknown }, ok: boolean, raw: unknown, error: string | null, ms: number) {
  try {
    await db.insert(schema.supplierCalls).values({
      source: opts.source,
      operation: opts.operation,
      bookingId: opts.bookingId ?? null,
      request: (opts.request ?? null) as never,
      response: raw === undefined ? null : typeof raw === "string" ? raw.slice(0, 200_000) : JSON.stringify(raw).slice(0, 200_000),
      ok,
      error,
      durationMs: ms,
    });
  } catch {
    /* logging must never break a booking */
  }
}

/** fetch with timeout; throws SupplierError with the raw body attached. */
export async function httpJson(url: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<{ status: number; body: unknown; text: string }> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), init.timeoutMs ?? 10_000);
  try {
    const res = await fetch(url, { ...init, signal: init.signal ?? ctrl.signal, cache: "no-store" });
    const text = await res.text();
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }
    if (!res.ok) {
      const err = new SupplierError(`HTTP ${res.status} from ${new URL(url).host}`, res.status >= 500 || res.status === 429);
      (err as SupplierError & { raw?: unknown }).raw = text.slice(0, 20_000);
      throw err;
    }
    return { status: res.status, body, text };
  } catch (e) {
    if (e instanceof SupplierError) throw e;
    throw new SupplierError(`Network error: ${(e as Error).message}`, true);
  } finally {
    clearTimeout(t);
  }
}
