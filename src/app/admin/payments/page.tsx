import Link from "next/link";
import { and, count, desc, eq, like, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/server/db/client";
import { requireStaff } from "@/server/auth/session";
import { can } from "@/server/auth/permissions";
import { paymentMode } from "@/server/config/server-env";
import { formatDateTime, formatMoney } from "@/lib/format";
import { cn } from "@/lib/cn";
import { ActionForm } from "@/components/admin/ActionForm";
import { Card, PageHeader, Pager, Pill, Stat, Table, inputCls, labelCls } from "@/components/admin/ui";
import { reverifyAction, runReconciliation } from "./actions";

export const metadata = { title: "Payments" };
const PER = 30;
const STATUSES = ["pending", "success", "failed", "expired", "amount_mismatch", "refund_pending", "refunded", "partially_refunded"] as const;

export default async function AdminPayments({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireStaff("payments.view");
  const sp = await searchParams;
  const tab = sp.tab === "refunds" ? "refunds" : sp.tab === "reconciliation" ? "reconciliation" : "transactions";
  const page = Math.max(1, Number(sp.page) || 1);
  const mode = paymentMode();
  const tabs = [
    ["transactions", "Transactions"],
    ["refunds", "Refunds"],
    ["reconciliation", "Reconciliation"],
  ] as const;

  let body: React.ReactNode = null;
  if (tab === "transactions") {
    const where: SQL[] = [];
    if (sp.gateway === "paystack" || sp.gateway === "flutterwave") where.push(eq(schema.paymentAttempts.gateway, sp.gateway));
    if (sp.status && (STATUSES as readonly string[]).includes(sp.status)) where.push(eq(schema.paymentAttempts.status, sp.status as (typeof STATUSES)[number]));
    if (sp.q) where.push(like(schema.paymentAttempts.reference, `%${sp.q.trim().toUpperCase()}%`));
    const w = where.length ? and(...where) : undefined;
    const [rows, total, sums] = await Promise.all([
      db
        .select({ p: schema.paymentAttempts, ref: schema.bookings.reference })
        .from(schema.paymentAttempts)
        .innerJoin(schema.bookings, eq(schema.bookings.id, schema.paymentAttempts.bookingId))
        .where(w)
        .orderBy(desc(schema.paymentAttempts.createdAt))
        .limit(PER)
        .offset((page - 1) * PER),
      db.select({ n: count() }).from(schema.paymentAttempts).where(w),
      db
        .select({ gateway: schema.paymentAttempts.gateway, currency: schema.paymentAttempts.currency, paid: sql<number>`coalesce(sum(amount_paid),0)::float`, fees: sql<number>`coalesce(sum(fee),0)::float` })
        .from(schema.paymentAttempts)
        .where(eq(schema.paymentAttempts.status, "success"))
        .groupBy(schema.paymentAttempts.gateway, schema.paymentAttempts.currency),
    ]);
    const qs = new URLSearchParams(Object.entries(sp).filter(([k, v]) => k !== "page" && v) as [string, string][]).toString();
    body = (
      <>
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {sums.length ? (
            sums.map((s) => <Stat key={`${s.gateway}${s.currency}`} label={`${s.gateway} · ${s.currency} collected`} value={formatMoney(s.paid, s.currency)} note={`Fees ${formatMoney(s.fees, s.currency)}`} />)
          ) : (
            <Stat label="Collected" value="—" note="No verified payments yet" />
          )}
        </div>
        <form className="mb-6 grid gap-3 rounded-[var(--radius-md)] border border-line bg-surface p-4 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end">
          <input type="hidden" name="tab" value="transactions" />
          <label className={labelCls}>
            Reference
            <input name="q" defaultValue={sp.q} className={inputCls} placeholder="CRSPAY-…" />
          </label>
          <label className={labelCls}>
            Gateway
            <select name="gateway" defaultValue={sp.gateway ?? ""} className={inputCls}>
              <option value="">All</option>
              <option value="paystack">Paystack</option>
              <option value="flutterwave">Flutterwave</option>
            </select>
          </label>
          <label className={labelCls}>
            Status
            <select name="status" defaultValue={sp.status ?? ""} className={inputCls}>
              <option value="">All</option>
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <button className="h-11 rounded-[var(--radius-sm)] bg-espresso px-5 font-semibold text-ivory">Filter</button>
        </form>
        <Table
          head={["Payment reference", "Booking", "Gateway", "Amount", "Fee", "Status", "Created", ""]}
          rows={rows.map(({ p, ref }) => [
            <span key="r" className="break-all font-medium">{p.reference}</span>,
            <Link key="b" href={`/admin/bookings/${p.bookingId}`} className="underline-offset-2 hover:underline">
              {ref}
            </Link>,
            p.gateway,
            formatMoney(p.amountPaid ?? p.amount, p.currency),
            p.fee != null ? formatMoney(p.fee, p.currency) : "—",
            <Pill key="s" tone={p.status === "success" ? "success" : p.status === "pending" ? "warning" : p.status.includes("refund") ? "info" : "danger"}>{p.status}</Pill>,
            formatDateTime(p.createdAt),
            p.status === "pending" || p.status === "expired" ? (
              <ActionForm key="v" action={reverifyAction} submit="Re-verify" variant="ghost">
                <input type="hidden" name="reference" value={p.reference} />
              </ActionForm>
            ) : (
              ""
            ),
          ])}
          empty="No payment attempts match."
        />
        <Pager page={page} pages={Math.ceil((total[0]?.n ?? 0) / PER)} base={`/admin/payments${qs ? `?${qs}` : ""}`} />
      </>
    );
  } else if (tab === "refunds") {
    const rows = await db
      .select({ r: schema.refunds, ref: schema.bookings.reference, gateway: schema.paymentAttempts.gateway })
      .from(schema.refunds)
      .innerJoin(schema.bookings, eq(schema.bookings.id, schema.refunds.bookingId))
      .innerJoin(schema.paymentAttempts, eq(schema.paymentAttempts.id, schema.refunds.paymentAttemptId))
      .orderBy(desc(schema.refunds.createdAt))
      .limit(100);
    body = (
      <Table
        head={["Booking", "Gateway", "Amount", "Reason", "Status", "Gateway refund ID", "Created"]}
        rows={rows.map(({ r, ref, gateway }) => [
          <Link key="b" href={`/admin/bookings/${r.bookingId}`} className="font-semibold underline-offset-2 hover:underline">
            {ref}
          </Link>,
          gateway,
          formatMoney(r.amount, r.currency),
          r.reason,
          <Pill key="s" tone={r.status === "processed" ? "success" : r.status === "pending_approval" ? "warning" : r.status === "pending" ? "info" : "danger"}>{r.status.replace("_", " ")}</Pill>,
          r.gatewayRefundId ?? "—",
          formatDateTime(r.createdAt),
        ])}
        empty="No refunds yet. Refunds awaiting approval are approved from the booking page."
      />
    );
  } else {
    const reports = await db.select().from(schema.settings).where(like(schema.settings.key, "reconciliation:%")).orderBy(desc(schema.settings.key)).limit(14);
    const unreconciled = await db
      .select({ n: count() })
      .from(schema.paymentAttempts)
      .where(and(eq(schema.paymentAttempts.status, "success"), sql`${schema.paymentAttempts.reconciledAt} is null`, sql`${schema.paymentAttempts.verifiedAt} < now() - interval '1 day'`));
    body = (
      <div className="flex flex-col gap-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat label="Verified payments not yet reconciled (older than a day)" value={unreconciled[0]?.n ?? 0} tone={(unreconciled[0]?.n ?? 0) > 0 ? "warning" : "neutral"} />
        </div>
        {can(user.role, "reconciliation.view") && (
          <Card title="Run reconciliation">
            <p className="mb-4 text-[0.9375rem] text-ink-soft">Runs automatically every night for the previous day. Pulls each gateway’s transactions and matches them to payment attempts.</p>
            <ActionForm action={runReconciliation} submit="Reconcile this day" inline>
              <label className={labelCls}>
                Day
                <input type="date" name="day" defaultValue={new Date(Date.now() - 86400_000).toISOString().slice(0, 10)} className={inputCls} />
              </label>
            </ActionForm>
          </Card>
        )}
        <Card title="Recent reports">
          {reports.length === 0 ? (
            <p className="text-ink-soft">No reconciliation reports yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {reports.map((r) => {
                const rows = r.value as { gateway: string; matched: number; missingLocally: string[]; amountDiffers: string[]; error?: string }[];
                return (
                  <li key={r.key} className="py-3">
                    <p className="font-semibold text-ink">{r.key.replace("reconciliation:", "")}</p>
                    {rows.length === 0 && <p className="text-[0.875rem] text-muted">No gateways configured.</p>}
                    {rows.map((g) => (
                      <p key={g.gateway} className="text-[0.875rem] text-ink-soft">
                        {g.gateway}: {g.matched} matched
                        {g.missingLocally.length ? <span className="text-danger"> · {g.missingLocally.length} missing locally ({g.missingLocally.join(", ")})</span> : ""}
                        {g.amountDiffers.length ? <span className="text-danger"> · {g.amountDiffers.length} amount differences</span> : ""}
                        {g.error ? <span className="text-danger"> · error: {g.error}</span> : ""}
                      </p>
                    ))}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Payments"
        intro={
          <span className="flex flex-wrap gap-2">
            <Pill tone={mode.paystack === "live" ? "success" : mode.paystack === "test" ? "info" : "danger"}>Paystack: {mode.paystack === "missing" ? "not configured" : `${mode.paystack} keys`}</Pill>
            <Pill tone={mode.flutterwave === "live" ? "success" : mode.flutterwave === "test" ? "info" : "danger"}>Flutterwave: {mode.flutterwave === "missing" ? "not configured" : `${mode.flutterwave} keys`}</Pill>
          </span>
        }
      />
      <nav className="mb-6 flex gap-1 border-b border-line" aria-label="Payments sections">
        {tabs.map(([k, label]) => (
          <Link key={k} href={`/admin/payments?tab=${k}`} aria-current={tab === k ? "page" : undefined} className={cn("-mb-px inline-flex h-11 items-center border-b-2 px-4 text-[0.9375rem] font-semibold", tab === k ? "border-bronze text-ink" : "border-transparent text-muted hover:text-ink")}>
            {label}
          </Link>
        ))}
      </nav>
      {body}
    </>
  );
}
