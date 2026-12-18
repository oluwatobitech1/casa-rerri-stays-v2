import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/server/db/client";
import { requireStaff } from "@/server/auth/session";
import { can } from "@/server/auth/permissions";
import { bookingTimeline, cancellable, cancellationQuote } from "@/server/bookings/service";
import { formatDateTime, formatMoney } from "@/lib/format";
import { STATUS_LABELS } from "@/lib/booking-view";
import { ActionForm } from "@/components/admin/ActionForm";
import { Card, PageHeader, Pill, Table, inputCls, labelCls } from "@/components/admin/ui";
import { buttonClasses } from "@/components/ui/Button";
import { addNoteAction, adminCancelAction, approveRefundAction, decideCancellationAction, issueRefundAction, markConfirmedAction, rejectRefundAction, retrySupplierAction } from "../actions";

export const metadata = { title: "Booking" };

export default async function AdminBooking({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff("bookings.view");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const b = await db.query.bookings.findFirst({ where: eq(schema.bookings.id, id) });
  if (!b) notFound();
  const [events, payments, refunds, cancels, calls] = await Promise.all([
    bookingTimeline(id),
    db.select().from(schema.paymentAttempts).where(eq(schema.paymentAttempts.bookingId, id)).orderBy(desc(schema.paymentAttempts.createdAt)),
    db.select().from(schema.refunds).where(eq(schema.refunds.bookingId, id)).orderBy(desc(schema.refunds.createdAt)),
    db.select().from(schema.cancellationRequests).where(eq(schema.cancellationRequests.bookingId, id)).orderBy(desc(schema.cancellationRequests.createdAt)),
    db.select().from(schema.supplierCalls).where(eq(schema.supplierCalls.bookingId, id)).orderBy(desc(schema.supplierCalls.createdAt)).limit(20),
  ]);
  const m = (n: number | null) => (n == null ? "—" : formatMoney(n, b.currency));
  const s = STATUS_LABELS[b.status];
  const quote = cancellable(b) ? await cancellationQuote(b) : null;
  const paidOk = payments.some((p) => ["success", "refund_pending", "refunded", "partially_refunded"].includes(p.status));
  const hidden = <input type="hidden" name="id" value={b.id} />;

  return (
    <>
      <PageHeader
        back={{ href: "/admin/bookings", label: "Bookings" }}
        title={b.reference}
        intro={
          <span className="flex flex-wrap items-center gap-2">
            <Pill tone={s.tone}>{s.label}</Pill>
            {b.isDemo && <Pill tone="warning">Demonstration</Pill>}
            <span>
              {b.propertySnapshot.name} · source {b.source}
            </span>
          </span>
        }
        actions={
          ["paid", "confirmed", "completed", "cancellation_requested"].includes(b.status) ? (
            <>
              <a href={`/api/bookings/${b.reference}/voucher`} className={buttonClasses("secondary", "sm")}>
                Voucher PDF
              </a>
              {b.invoiceNumber && (
                <a href={`/api/bookings/${b.reference}/invoice`} className={buttonClasses("secondary", "sm")}>
                  Invoice PDF
                </a>
              )}
            </>
          ) : undefined
        }
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card title="Guest">
              <dl className="space-y-2 text-[0.9375rem]">
                {[
                  ["Name", `${b.guestFirstName ?? ""} ${b.guestLastName ?? ""}`],
                  ["Email", b.guestEmail],
                  ["Phone", b.guestPhone],
                  ["Nationality", b.guestNationality],
                  ["Other guests", b.additionalGuests.join(", ") || "—"],
                  ["Requests", b.specialRequests || "—"],
                  ["Account", b.userId ? "Registered customer" : "Guest checkout"],
                ].map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[7rem_1fr] gap-2">
                    <dt className="text-muted">{k}</dt>
                    <dd className="break-words text-ink">{v || "—"}</dd>
                  </div>
                ))}
              </dl>
            </Card>
            <Card title="Stay">
              <dl className="space-y-2 text-[0.9375rem]">
                {[
                  ["Dates", `${b.checkIn} → ${b.checkOut} (${b.nights} nights)`],
                  ["Room", `${b.rooms} × ${b.roomName}`],
                  ["Board", b.board],
                  ["Guests", `${b.adults} adults${b.children ? `, ${b.children} children (${b.childAges.join(", ")})` : ""}`],
                  ["Supplier ref", b.supplierRef ?? "—"],
                  ["Hotel conf.", b.hotelConfirmation ?? "—"],
                  ["Rate key", b.rateKey],
                ].map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[7rem_1fr] gap-2">
                    <dt className="text-muted">{k}</dt>
                    <dd className="break-all text-ink">{v}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          </div>

          <Card title="Money (FR-9.4)">
            <dl className="grid gap-x-8 gap-y-2 text-[0.9375rem] sm:grid-cols-2">
              {[
                ["Net cost (supplier)", `${b.netCurrency} ${b.netCost.toLocaleString("en-GB")}`],
                ["Markup", m(b.markup)],
                ["Room total", m(b.roomTotal)],
                ["Member discount", b.discount > 0 ? `− ${m(b.discount)} (${b.discountPercent}%)` : "—"],
                ["Taxes (VAT)", m(b.taxes)],
                ["Service charge", m(b.serviceCharge)],
                ["Total charged", m(b.total)],
                ["Gateway fee", m(b.gatewayFee)],
                ["Casa Rerri margin", m(b.margin)],
                ["FX locked", `NGN ${b.fxRate} / USD`],
                ["Invoice", b.invoiceNumber ?? "—"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-line py-1.5">
                  <dt className="text-muted">{k}</dt>
                  <dd className="font-medium tabular-nums text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card title="Payment attempts">
            <Table
              head={["Reference", "Gateway", "Amount", "Fee", "Status", "Created"]}
              rows={payments.map((p) => [
                <span key="r" className="break-all font-medium">{p.reference}</span>,
                p.gateway,
                formatMoney(p.amountPaid ?? p.amount, p.currency),
                p.fee != null ? formatMoney(p.fee, p.currency) : "—",
                <Pill key="s" tone={p.status === "success" ? "success" : p.status === "pending" ? "warning" : p.status.includes("refund") ? "info" : "danger"}>{p.status}</Pill>,
                formatDateTime(p.createdAt),
              ])}
              empty="No payment attempts."
            />
          </Card>

          {refunds.length > 0 && (
            <Card title="Refunds">
              <ul className="flex flex-col gap-4">
                {refunds.map((r) => (
                  <li key={r.id} className="flex flex-col gap-3 rounded-[var(--radius-sm)] border border-line p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">{formatMoney(r.amount, r.currency)}</span>
                      <Pill tone={r.status === "processed" ? "success" : r.status === "failed" || r.status === "rejected" ? "danger" : "warning"}>{r.status.replace("_", " ")}</Pill>
                    </div>
                    <p className="text-[0.875rem] text-ink-soft">
                      {r.reason}
                      {r.lastError ? ` · Last error: ${r.lastError}` : ""}
                    </p>
                    {r.status === "pending_approval" && can(user.role, "refunds.approve") && (
                      <div className="flex flex-wrap gap-3">
                        <ActionForm action={approveRefundAction} submit="Approve and send refund" variant="accent" confirm={`Send ${formatMoney(r.amount, r.currency)} back via the original gateway?`}>
                          {hidden}
                          <input type="hidden" name="refundId" value={r.id} />
                        </ActionForm>
                        <ActionForm action={rejectRefundAction} submit="Reject" variant="ghost">
                          {hidden}
                          <input type="hidden" name="refundId" value={r.id} />
                        </ActionForm>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card title="Supplier calls (raw log)">
            <Table
              head={["When", "Operation", "Result", "Duration"]}
              rows={calls.map((c) => [
                formatDateTime(c.createdAt),
                `${c.source} · ${c.operation}`,
                c.ok ? <Pill key="o" tone="success">ok</Pill> : <span key="e" className="text-danger">{c.error}</span>,
                `${c.durationMs} ms`,
              ])}
              empty="No supplier calls logged for this booking (own inventory books internally)."
            />
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          {cancels
            .filter((c) => c.status === "pending")
            .map((c) => (
              <Card key={c.id} title="Cancellation request" className="border-warning/40">
                <p className="text-[0.9375rem] text-ink-soft">
                  Penalty {m(c.penalty)} · refund due <strong className="text-ink">{m(c.refundAmount)}</strong>
                  {c.reason ? ` · “${c.reason}”` : ""}
                </p>
                {can(user.role, "cancellations.decide") ? (
                  <div className="mt-4 flex flex-col gap-3">
                    <ActionForm action={decideCancellationAction} submit="Approve cancellation" variant="primary" confirm="Cancel with the supplier/property and create the refund?">
                      {hidden}
                      <input type="hidden" name="requestId" value={c.id} />
                      <input type="hidden" name="decision" value="approve" />
                    </ActionForm>
                    <ActionForm action={decideCancellationAction} submit="Reject request" variant="ghost">
                      {hidden}
                      <input type="hidden" name="requestId" value={c.id} />
                      <input type="hidden" name="decision" value="reject" />
                      <label className={labelCls}>
                        Reason shown in the timeline
                        <input name="note" className={inputCls} />
                      </label>
                    </ActionForm>
                  </div>
                ) : (
                  <p className="mt-3 text-[0.875rem] text-muted">Operations or finance can decide this request.</p>
                )}
              </Card>
            ))}

          {can(user.role, "bookings.operate") && (
            <Card title="Actions (FR-11.4)">
              <div className="flex flex-col gap-5">
                {b.status === "paid" && (
                  <>
                    <ActionForm action={retrySupplierAction} submit="Retry supplier booking" variant="accent">
                      {hidden}
                    </ActionForm>
                    <ActionForm action={markConfirmedAction} submit="Mark confirmed manually" variant="secondary">
                      {hidden}
                      <label className={labelCls}>
                        Hotel confirmation number
                        <input name="hotelConfirmation" className={inputCls} required />
                      </label>
                    </ActionForm>
                  </>
                )}
                {quote && b.status !== "cancellation_requested" && (
                  <ActionForm action={adminCancelAction} submit={`Start cancellation (refund ${m(quote.refund)})`} variant="secondary">
                    {hidden}
                    <label className={labelCls}>
                      Reason
                      <input name="reason" className={inputCls} defaultValue="Cancelled at guest’s request by phone" />
                    </label>
                  </ActionForm>
                )}
                {!["paid", "confirmed", "completed"].includes(b.status) && !quote && <p className="text-[0.875rem] text-muted">No operational actions for this status.</p>}
              </div>
            </Card>
          )}

          {paidOk && can(user.role, "refunds.approve") && (
            <Card title="Issue a refund">
              <ActionForm action={issueRefundAction} submit="Create refund" variant="secondary">
                {hidden}
                <label className={labelCls}>
                  Amount ({b.currency})
                  <input name="amount" type="number" step="0.01" min="1" max={b.total} className={inputCls} required />
                </label>
                <label className={labelCls}>
                  Reason
                  <input name="reason" className={inputCls} required />
                </label>
              </ActionForm>
            </Card>
          )}

          <Card title="Timeline">
            {can(user.role, "bookings.note") && (
              <ActionForm action={addNoteAction} submit="Add note" variant="secondary" className="mb-5">
                {hidden}
                <label className={labelCls}>
                  Internal note
                  <textarea name="note" rows={2} className={`${inputCls} h-auto py-2`} />
                </label>
              </ActionForm>
            )}
            <ol className="relative flex flex-col gap-4 border-l border-line pl-5">
              {events.map((e) => (
                <li key={e.id} className="relative">
                  <span className="absolute -left-[1.6rem] top-1.5 size-2.5 rounded-full bg-bronze" aria-hidden />
                  <p className="text-[0.75rem] text-muted">
                    {formatDateTime(e.createdAt)} · {e.type}
                  </p>
                  <p className="text-[0.9375rem] text-ink">{e.message}</p>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </>
  );
}
