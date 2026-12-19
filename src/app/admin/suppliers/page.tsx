import Link from "next/link";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db, schema } from "@/server/db/client";
import { requireStaff } from "@/server/auth/session";
import { ADAPTERS } from "@/server/catalog";
import { Card, PageHeader, Pill, Table } from "@/components/admin/ui";

export const metadata = { title: "Suppliers" };

/** Names of the environment variables each adapter needs. Values are never shown here. */
const NEEDS: Record<string, string> = {
  "casa-rerri": "Own inventory — no credentials needed",
  hotelbeds: "HOTELBEDS_API_KEY, HOTELBEDS_SECRET",
  ratehawk: "RATEHAWK_KEY_ID, RATEHAWK_API_KEY",
  tbo: "TBO_USERNAME, TBO_PASSWORD",
  "demo-supplier": "MOCK_SUPPLIER_ENABLED=true (never in production)",
};

export default async function Suppliers({ searchParams }: { searchParams: Promise<{ source?: string; errors?: string }> }) {
  await requireStaff("bookings.view");
  const sp = await searchParams;
  const since = new Date(Date.now() - 86400_000);
  const source = ADAPTERS.some((a) => a.id === sp.source) ? sp.source : undefined;
  const [stats, calls] = await Promise.all([
    db
      .select({
        source: schema.supplierCalls.source,
        calls: sql<number>`count(*)::int`,
        errors: sql<number>`count(*) filter (where not ${schema.supplierCalls.ok})::int`,
        avgMs: sql<number>`coalesce(avg(${schema.supplierCalls.durationMs}),0)::int`,
        last: sql<Date | null>`max(${schema.supplierCalls.createdAt})`,
      })
      .from(schema.supplierCalls)
      .where(gte(schema.supplierCalls.createdAt, since))
      .groupBy(schema.supplierCalls.source),
    // Only the columns the table shows: each row also stores up to 200 KB of raw supplier response.
    db
      .select({
        id: schema.supplierCalls.id,
        source: schema.supplierCalls.source,
        operation: schema.supplierCalls.operation,
        ok: schema.supplierCalls.ok,
        error: schema.supplierCalls.error,
        durationMs: schema.supplierCalls.durationMs,
        bookingId: schema.supplierCalls.bookingId,
        createdAt: schema.supplierCalls.createdAt,
      })
      .from(schema.supplierCalls)
      .where(and(source ? eq(schema.supplierCalls.source, source) : undefined, sp.errors ? eq(schema.supplierCalls.ok, false) : undefined))
      .orderBy(desc(schema.supplierCalls.createdAt))
      .limit(50),
  ]);
  const qs = (p: Record<string, string | undefined>) => {
    const u = new URLSearchParams(Object.entries({ source, errors: sp.errors, ...p }).filter(([, v]) => v) as [string, string][]);
    return `/admin/suppliers${u.size ? `?${u}` : ""}`;
  };
  return (
    <>
      <PageHeader
        title="Suppliers"
        intro="Connection status and recent activity for each inventory source. Credentials live in server environment variables and are never shown in the browser."
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {ADAPTERS.map((a) => {
          const s = stats.find((x) => x.source === a.id);
          const on = a.isConfigured();
          return (
            <Card key={a.id} title={a.displayName}>
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone={on ? "success" : "neutral"}>{on ? "Connected (configured)" : "Not configured"}</Pill>
                {s && s.errors > 0 && <Pill tone="danger">{s.errors} errors in 24h</Pill>}
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-3 text-[0.875rem]">
                <div>
                  <dt className="text-muted">Calls (24h)</dt>
                  <dd className="font-semibold text-ink">{s?.calls ?? 0}</dd>
                </div>
                <div>
                  <dt className="text-muted">Avg. time</dt>
                  <dd className="font-semibold text-ink">{s ? `${s.avgMs} ms` : "—"}</dd>
                </div>
                <div>
                  <dt className="text-muted">Last call</dt>
                  <dd className="font-semibold text-ink">{s?.last ? new Date(s.last).toISOString().slice(11, 16) + " UTC" : "—"}</dd>
                </div>
              </dl>
              <p className="mt-4 text-[0.8125rem] text-muted">{on ? "Requests to this source are logged below." : `Needs: ${NEEDS[a.id] ?? "credentials"}`}</p>
              <Link href={qs({ source: a.id })} className="mt-3 inline-block text-[0.875rem] font-semibold text-deep-blue hover:underline">
                View activity
              </Link>
            </Card>
          );
        })}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="type-h3">Recent supplier requests{source ? ` — ${ADAPTERS.find((a) => a.id === source)?.displayName}` : ""}</h2>
        <div className="flex gap-2 text-[0.875rem] font-semibold">
          <Link href={qs({ errors: sp.errors ? undefined : "1" })} className="rounded-[var(--radius-sm)] border border-line-strong bg-surface px-3 py-2 hover:border-ink">
            {sp.errors ? "Show all" : "Errors only"}
          </Link>
          {source && (
            <Link href="/admin/suppliers" className="rounded-[var(--radius-sm)] border border-line-strong bg-surface px-3 py-2 hover:border-ink">
              All sources
            </Link>
          )}
        </div>
      </div>
      <div className="mt-4">
        <Table
          head={["Time (UTC)", "Source", "Operation", "Result", "Duration", "Booking"]}
          empty="No supplier requests logged yet."
          rows={calls.map((c) => [
            c.createdAt.toISOString().replace("T", " ").slice(0, 16),
            c.source,
            c.operation,
            c.ok ? <Pill tone="success">OK</Pill> : <span className="flex flex-col gap-1"><Pill tone="danger">Error</Pill><span className="text-[0.8125rem] text-danger">{(c.error ?? "").slice(0, 160)}</span></span>,
            `${c.durationMs} ms`,
            c.bookingId ? <Link href={`/admin/bookings/${c.bookingId}`} className="font-semibold text-deep-blue hover:underline">Open</Link> : "—",
          ])}
        />
      </div>
    </>
  );
}
