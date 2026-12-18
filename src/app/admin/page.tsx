import Link from "next/link";
import { and, count, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/server/db/client";
import { requireStaff } from "@/server/auth/session";
import { getSetting } from "@/server/settings";
import { formatMoney } from "@/lib/format";
import { STATUS_LABELS } from "@/lib/booking-view";
import { Card, PageHeader, Pill, Stat, Table } from "@/components/admin/ui";
import { Notification } from "@/components/ui/States";

export const metadata = { title: "Dashboard" };

const PAID = ["paid", "confirmed", "completed", "cancellation_requested"] as const;

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  await requireStaff("dashboard.view");
  const { denied } = await searchParams;
  const fx = await getSetting("fx");
  const since = new Date(Date.now() - 13 * 86400_000);
  const [byStatus, revenue, pendingPay, recent, activity, queues] = await Promise.all([
    db.select({ status: schema.bookings.status, n: count() }).from(schema.bookings).groupBy(schema.bookings.status),
    db
      .select({ currency: schema.bookings.currency, total: sql<number>`coalesce(sum(${schema.bookings.total}),0)::float` })
      .from(schema.bookings)
      .where(inArray(schema.bookings.status, [...PAID]))
      .groupBy(schema.bookings.currency),
    db.select({ n: count() }).from(schema.paymentAttempts).where(eq(schema.paymentAttempts.status, "pending")),
    db.select().from(schema.bookings).where(sql`${schema.bookings.status} <> 'draft'`).orderBy(desc(schema.bookings.createdAt)).limit(8),
    db
      .select({ day: sql<string>`to_char(${schema.bookings.paidAt} at time zone 'Africa/Lagos', 'YYYY-MM-DD')`, n: count() })
      .from(schema.bookings)
      .where(and(gte(schema.bookings.paidAt, since)))
      .groupBy(sql`1`),
    db.execute<{ paid_unconfirmed: number; refunds: number; cancels: number; partners: number; tickets: number; mismatches: number }>(sql`select
      (select count(*) from bookings where status = 'paid')::int as paid_unconfirmed,
      (select count(*) from refunds where status = 'pending_approval')::int as refunds,
      (select count(*) from cancellation_requests where status = 'pending')::int as cancels,
      (select count(*) from partners where status = 'pending')::int as partners,
      (select count(*) from support_tickets where status = 'open')::int as tickets,
      (select count(*) from payment_attempts where status = 'amount_mismatch')::int as mismatches`),
  ]);
  const n = (s: string) => byStatus.find((x) => x.status === s)?.n ?? 0;
  const totalBookings = PAID.reduce((s, k) => s + n(k), 0) + n("refunded") + n("cancelled") + n("failed");
  const ngnRevenue = revenue.reduce((s, r) => s + (r.currency === "USD" ? r.total * fx.ngnPerUsd : r.total), 0);
  const q = queues.rows[0]!;
  const days = Array.from({ length: 14 }, (_, i) => new Date(since.getTime() + i * 86400_000 + 3600_000).toISOString().slice(0, 10));
  const counts = days.map((d) => Number(activity.find((a) => a.day === d)?.n ?? 0));
  const max = Math.max(1, ...counts);

  return (
    <>
      <PageHeader title="Dashboard" intro="Bookings, payments and anything that needs attention." />
      {denied && (
        <Notification tone="warning" className="mb-6" title="You don’t have access to that page">
          Your role doesn’t include that area. Ask a super admin if you need it.
        </Notification>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Stat label="Total bookings" value={totalBookings} note="Paid at any point" href="/admin/bookings" />
        <Stat label="Revenue (paid, not refunded)" value={formatMoney(ngnRevenue, "NGN")} note={revenue.length > 1 ? "USD converted at today’s rate" : undefined} />
        <Stat label="Pending payments" value={pendingPay[0]?.n ?? 0} tone={(pendingPay[0]?.n ?? 0) > 0 ? "warning" : "neutral"} href="/admin/payments?status=pending" />
        <Stat label="Confirmed" value={n("confirmed")} tone="success" href="/admin/bookings?status=confirmed" />
        <Stat label="Cancelled / refunded" value={n("cancelled") + n("refunded")} href="/admin/bookings?status=cancelled" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card title="Booking activity — paid bookings, last 14 days">
          <div className="flex h-40 items-end gap-1.5" role="img" aria-label={`Paid bookings per day: ${counts.join(", ")}`}>
            {counts.map((c, i) => (
              <div key={days[i]} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-[0.6875rem] font-semibold text-ink-soft">{c || ""}</span>
                <div className="w-full rounded-t-[3px] bg-deep-blue" style={{ height: `${(c / max) * 100}%`, minHeight: c ? 4 : 1, opacity: c ? 1 : 0.25 }} />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[0.75rem] text-muted">
            <span>{days[0]}</span>
            <span>{days[13]}</span>
          </div>
        </Card>
        <Card title="Needs attention">
          <ul className="divide-y divide-line text-[0.9375rem]">
            {[
              { label: "Paid, awaiting hotel confirmation", n: q.paid_unconfirmed, href: "/admin/bookings?status=paid" },
              { label: "Cancellation requests", n: q.cancels, href: "/admin/bookings?status=cancellation_requested" },
              { label: "Refunds awaiting approval", n: q.refunds, href: "/admin/payments?tab=refunds" },
              { label: "Payment amount mismatches", n: q.mismatches, href: "/admin/payments?status=amount_mismatch" },
              { label: "Partner applications", n: q.partners, href: "/admin/partners" },
              { label: "Open support messages", n: q.tickets, href: "/admin/tickets" },
            ].map((r) => (
              <li key={r.label}>
                <Link href={r.href} className="flex min-h-11 items-center justify-between gap-3 py-2 hover:text-bronze-deep">
                  <span>{r.label}</span>
                  <Pill tone={r.n > 0 ? "warning" : "neutral"}>{r.n}</Pill>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mt-6">
        <Card title="Recent reservations" actions={<Link href="/admin/bookings" className="text-[0.875rem] font-semibold text-bronze-deep hover:underline">All bookings</Link>}>
          <Table
            head={["Reference", "Guest", "Property", "Stay", "Total", "Status"]}
            rows={recent.map((b) => [
              <Link key="r" href={`/admin/bookings/${b.id}`} className="font-semibold text-ink underline-offset-2 hover:underline">
                {b.reference}
              </Link>,
              `${b.guestFirstName ?? ""} ${b.guestLastName ?? ""}`.trim() || "—",
              b.propertySnapshot.name,
              `${b.checkIn} → ${b.checkOut}`,
              <span key="t" className="tabular-nums">{formatMoney(b.total, b.currency)}</span>,
              <Pill key="s" tone={STATUS_LABELS[b.status].tone}>{STATUS_LABELS[b.status].label}</Pill>,
            ])}
            empty="No reservations yet."
          />
        </Card>
      </div>
    </>
  );
}
