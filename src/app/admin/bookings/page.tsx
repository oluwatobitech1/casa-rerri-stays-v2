import Link from "next/link";
import { and, count, desc, eq, gte, ilike, lte, or, type SQL } from "drizzle-orm";
import { db, schema } from "@/server/db/client";
import { requireStaff } from "@/server/auth/session";
import { formatMoney } from "@/lib/format";
import { STATUS_LABELS } from "@/lib/booking-view";
import type { BookingStatus } from "@/lib/types";
import { PageHeader, Pager, Pill, Table, inputCls, labelCls } from "@/components/admin/ui";
import { Button, ButtonLink } from "@/components/ui/Button";

export const metadata = { title: "Bookings" };
const PER = 25;

export default async function AdminBookings({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("bookings.view");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where: SQL[] = [];
  if (sp.q) {
    const like = `%${sp.q.trim()}%`;
    where.push(or(ilike(schema.bookings.reference, like), ilike(schema.bookings.guestEmail, like), ilike(schema.bookings.guestLastName, like), ilike(schema.bookings.guestFirstName, like))!);
  }
  if (sp.status && sp.status in STATUS_LABELS) where.push(eq(schema.bookings.status, sp.status as BookingStatus));
  else if (!sp.status) where.push(or(...(["awaiting_payment", "paid", "confirmed", "completed", "failed", "cancellation_requested", "cancelled", "refunded"] as const).map((s) => eq(schema.bookings.status, s)))!);
  if (sp.source) where.push(eq(schema.bookings.source, sp.source));
  if (sp.from) where.push(gte(schema.bookings.checkIn, sp.from));
  if (sp.to) where.push(lte(schema.bookings.checkIn, sp.to));
  const w = where.length ? and(...where) : undefined;
  const [rows, total] = await Promise.all([
    db.select().from(schema.bookings).where(w).orderBy(desc(schema.bookings.createdAt)).limit(PER).offset((page - 1) * PER),
    db.select({ n: count() }).from(schema.bookings).where(w),
  ]);
  const qs = new URLSearchParams(Object.entries(sp).filter(([k, v]) => k !== "page" && v) as [string, string][]).toString();
  return (
    <>
      <PageHeader title="Bookings" intro={`${total[0]?.n ?? 0} matching bookings`} />
      <form className="mb-6 grid gap-3 rounded-[var(--radius-md)] border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] lg:items-end">
        <label className={labelCls}>
          Search
          <input name="q" defaultValue={sp.q} placeholder="Reference, email or guest name" className={inputCls} />
        </label>
        <label className={labelCls}>
          Status
          <select name="status" defaultValue={sp.status ?? ""} className={inputCls}>
            <option value="">All except drafts</option>
            {Object.entries(STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
        <label className={labelCls}>
          Source
          <select name="source" defaultValue={sp.source ?? ""} className={inputCls}>
            <option value="">All</option>
            {["casa-rerri", "hotelbeds", "ratehawk", "tbo", "demo-supplier"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className={labelCls}>
          Check-in from
          <input type="date" name="from" defaultValue={sp.from} className={inputCls} />
        </label>
        <label className={labelCls}>
          Check-in to
          <input type="date" name="to" defaultValue={sp.to} className={inputCls} />
        </label>
        <div className="flex gap-2">
          <Button type="submit">Filter</Button>
          <ButtonLink href="/admin/bookings" variant="ghost">
            Reset
          </ButtonLink>
        </div>
      </form>
      <Table
        head={["Reference", "Guest", "Property", "Check-in", "Nights", "Total", "Source", "Status"]}
        rows={rows.map((b) => [
          <Link key="r" href={`/admin/bookings/${b.id}`} className="font-semibold text-ink underline-offset-2 hover:underline">
            {b.reference}
          </Link>,
          <span key="g">
            {`${b.guestFirstName ?? ""} ${b.guestLastName ?? ""}`.trim() || "—"}
            <span className="block text-[0.75rem] text-muted">{b.guestEmail}</span>
          </span>,
          b.propertySnapshot.name,
          b.checkIn,
          b.nights,
          <span key="t" className="tabular-nums">{formatMoney(b.total, b.currency)}</span>,
          <span key="s">
            {b.source}
            {b.isDemo && <Pill tone="warning">demo</Pill>}
          </span>,
          <Pill key="st" tone={STATUS_LABELS[b.status].tone}>{STATUS_LABELS[b.status].label}</Pill>,
        ])}
        empty="No bookings match these filters."
      />
      <Pager page={page} pages={Math.ceil((total[0]?.n ?? 0) / PER)} base={`/admin/bookings${qs ? `?${qs}` : ""}`} />
    </>
  );
}
