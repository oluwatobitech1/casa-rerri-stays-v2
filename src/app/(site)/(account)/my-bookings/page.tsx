import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq, or, sql } from "drizzle-orm";
import { requireUser } from "@/server/auth/session";
import { db, schema } from "@/server/db/client";
import { STATUS_LABELS } from "@/lib/booking-view";
import { formatMoney } from "@/lib/format";
import { formatStayDate } from "@/lib/dates";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";
import { cn } from "@/lib/cn";
import { AccountNav } from "../AccountNav";

export const metadata: Metadata = { title: "My bookings", robots: { index: false } };
export const dynamic = "force-dynamic";

const TABS = { upcoming: "Upcoming", completed: "Completed", cancelled: "Cancelled" } as const;
type Tab = keyof typeof TABS;

export default async function MyBookingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireUser("/my-bookings");
  const tab: Tab = ((await searchParams).tab as Tab) in TABS ? ((await searchParams).tab as Tab) : "upcoming";
  const mine = or(eq(schema.bookings.userId, user.id), user.emailVerified ? sql`lower(${schema.bookings.guestEmail}) = ${user.email.toLowerCase()}` : sql`false`);
  const all = await db.select().from(schema.bookings).where(mine).orderBy(desc(schema.bookings.checkIn));
  const today = new Date().toISOString().slice(0, 10);
  const groups: Record<Tab, typeof all> = {
    upcoming: all.filter((b) => ["paid", "confirmed", "cancellation_requested", "awaiting_payment"].includes(b.status) && b.checkOut >= today),
    completed: all.filter((b) => b.status === "completed" || (b.status === "confirmed" && b.checkOut < today)),
    cancelled: all.filter((b) => ["cancelled", "refunded", "failed"].includes(b.status)),
  };
  const list = groups[tab];
  return (
    <div className="container-page max-w-5xl py-12">
      <h1 className="type-h1">My bookings</h1>
      <div className="mt-6">
        <AccountNav current="bookings" />
      </div>
      <nav aria-label="Booking filter" className="mt-6 flex flex-wrap gap-2">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <Link
            key={t}
            href={`/my-bookings?tab=${t}`}
            aria-current={t === tab ? "page" : undefined}
            className={cn("inline-flex h-10 items-center rounded-full border px-4 text-[0.875rem] font-semibold", t === tab ? "border-espresso bg-espresso text-ivory" : "border-line bg-surface text-ink-soft hover:border-muted")}
          >
            {TABS[t]} ({groups[t].length})
          </Link>
        ))}
      </nav>
      <div className="mt-6">
        {list.length === 0 ? (
          <EmptyState
            title={tab === "upcoming" ? "No upcoming stays" : tab === "completed" ? "No completed stays yet" : "No cancelled bookings"}
            body={tab === "upcoming" ? "When you book, your stays will appear here." : undefined}
            action={tab === "upcoming" ? <ButtonLink href="/search">Find a stay</ButtonLink> : undefined}
          />
        ) : (
          <ul className="flex flex-col gap-4">
            {list.map((b) => {
              const s = STATUS_LABELS[b.status];
              return (
                <li key={b.id} className="relative flex flex-col gap-4 rounded-[var(--radius-md)] border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={s.tone}>{s.label}</Badge>
                      {b.isDemo && <Badge tone="warning">Demonstration</Badge>}
                      <span className="text-[0.8125rem] text-muted">{b.reference}</span>
                    </div>
                    <h2 className="type-h3 mt-2">
                      <Link href={`/booking/${b.reference}`} className="after:absolute after:inset-0 hover:text-bronze-deep">
                        {b.propertySnapshot.name}
                      </Link>
                    </h2>
                    <p className="text-[0.9375rem] text-ink-soft">
                      {formatStayDate(b.checkIn)} – {formatStayDate(b.checkOut)} · {b.rooms} × {b.roomName}
                    </p>
                  </div>
                  <p className="text-[1.125rem] font-bold tabular-nums text-ink">{formatMoney(b.total, b.currency)}</p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
