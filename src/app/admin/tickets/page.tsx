import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/server/db/client";
import { requireStaff } from "@/server/auth/session";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { ActionForm } from "@/components/admin/ActionForm";
import { PageHeader, Pill } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/States";
import { setTicketStatus } from "./actions";

export const metadata = { title: "Support" };

export default async function Tickets({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireStaff("tickets.manage");
  const status = (await searchParams).status === "closed" ? "closed" : "open";
  const rows = await db.select().from(schema.supportTickets).where(eq(schema.supportTickets.status, status)).orderBy(desc(schema.supportTickets.createdAt)).limit(100);
  return (
    <>
      <PageHeader title="Support messages" intro="Messages from the Contact form (FR-10.4). Reply by email from your support inbox." />
      <nav className="mb-6 flex gap-2">
        {(["open", "closed"] as const).map((s) => (
          <Link key={s} href={`/admin/tickets?status=${s}`} className={cn("inline-flex h-10 items-center rounded-full border px-4 text-[0.875rem] font-semibold capitalize", s === status ? "border-espresso bg-espresso text-ivory" : "border-line bg-surface")}>
            {s}
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <EmptyState title={`No ${status} messages`} />
      ) : (
        <ul className="flex flex-col gap-4">
          {rows.map((t) => (
            <li key={t.id} className="rounded-[var(--radius-md)] border border-line bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-ink">
                  {t.subject} · {t.name} &lt;{t.email}&gt;
                </p>
                <span className="text-[0.8125rem] text-muted">{formatDateTime(t.createdAt)}</span>
              </div>
              {t.bookingReference && (
                <p className="mt-1">
                  <Pill tone="bronze">{t.bookingReference}</Pill>{" "}
                  <Link href={`/admin/bookings?q=${t.bookingReference}`} className="text-[0.875rem] font-semibold text-bronze-deep hover:underline">
                    Find booking
                  </Link>
                </p>
              )}
              <p className="mt-3 whitespace-pre-line text-[0.9375rem] text-ink-soft">{t.message}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <a href={`mailto:${t.email}?subject=${encodeURIComponent(`Re: ${t.subject}`)}`} className="inline-flex h-11 items-center rounded-[var(--radius-sm)] border border-line-strong px-4 text-[0.9375rem] font-semibold">
                  Reply by email
                </a>
                <ActionForm action={setTicketStatus} submit={status === "open" ? "Mark closed" : "Reopen"} variant="ghost">
                  <input type="hidden" name="ticketId" value={t.id} />
                  <input type="hidden" name="status" value={status === "open" ? "closed" : "open"} />
                </ActionForm>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
