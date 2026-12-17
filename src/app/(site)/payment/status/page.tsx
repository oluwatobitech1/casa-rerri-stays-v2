import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { CircleAlert, CircleCheck, Hourglass } from "lucide-react";
import { db, schema } from "@/server/db/client";
import { currentUser } from "@/server/auth/session";
import { canAccess } from "@/server/bookings/access";
import { verifyAttempt } from "@/server/payments/service";
import { formatMoney } from "@/lib/format";
import { AutoRefresh } from "@/components/ui/AutoRefresh";
import { ButtonLink } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/States";

export const metadata: Metadata = { title: "Payment status", robots: { index: false } };
export const dynamic = "force-dynamic";

function Panel({ icon, title, children, tone = "neutral" }: { icon: React.ReactNode; title: string; children: React.ReactNode; tone?: "neutral" | "danger" | "success" }) {
  const ring = tone === "danger" ? "bg-danger-soft text-danger" : tone === "success" ? "bg-success-soft text-success" : "bg-bronze-soft text-bronze-deep";
  return (
    <div className="container-page flex justify-center py-16 sm:py-24">
      <div className="flex w-full max-w-xl flex-col items-center gap-5 rounded-[var(--radius-lg)] border border-line bg-surface p-8 text-center shadow-[var(--shadow-card)] sm:p-12">
        <span className={`grid size-16 place-items-center rounded-full ${ring}`}>{icon}</span>
        <h1 className="type-h2">{title}</h1>
        <div className="flex flex-col items-center gap-4 text-ink-soft">{children}</div>
      </div>
    </div>
  );
}

export default async function PaymentStatusPage({ searchParams }: { searchParams: Promise<{ reference?: string; error?: string }> }) {
  const { reference = "" } = await searchParams;
  const attempt = reference ? await db.query.paymentAttempts.findFirst({ where: eq(schema.paymentAttempts.reference, reference) }) : null;
  if (!attempt) {
    return (
      <Panel icon={<CircleAlert size={30} aria-hidden />} title="We couldn’t find that payment" tone="danger">
        <p>If you’ve been charged, don’t pay again — check your email for a receipt, or find your booking with its reference.</p>
        <ButtonLink href="/booking">Find my booking</ButtonLink>
      </Panel>
    );
  }
  const booking = (await db.query.bookings.findFirst({ where: eq(schema.bookings.id, attempt.bookingId) }))!;
  const allowed = await canAccess(booking, await currentUser());
  // Pending payments are re-verified with the gateway on every refresh.
  const out = attempt.status === "pending" ? await verifyAttempt(reference, "callback") : null;
  const state = out && out.state !== "unknown" ? out.state : attempt.status;
  const b = out && out.state !== "unknown" ? out.booking : booking;

  if (["confirmed", "completed"].includes(b.status) && allowed) redirect(`/booking/confirmation/${b.reference}`);

  if (state === "paid" || state === "success" || b.status === "paid") {
    return (
      <Panel icon={<CircleCheck size={30} aria-hidden />} title="Payment received" tone="success">
        <AutoRefresh />
        <p>We’ve verified your payment of {formatMoney(attempt.amount, attempt.currency)}. We’re now confirming your room with the hotel — this usually takes under a minute.</p>
        <p className="inline-flex items-center gap-2 text-[0.9375rem] font-semibold text-ink">
          <Spinner /> Confirming with the hotel…
        </p>
        <p className="text-[0.875rem]">You can close this page — we’ll email your voucher as soon as it’s confirmed.</p>
        {allowed && (
          <ButtonLink href={`/booking/${b.reference}`} variant="secondary">
            View booking {b.reference}
          </ButtonLink>
        )}
      </Panel>
    );
  }
  if (state === "pending") {
    return (
      <Panel icon={<Hourglass size={30} aria-hidden />} title="Checking your payment">
        <AutoRefresh />
        <p>We’re waiting for {attempt.gateway === "paystack" ? "Paystack" : "Flutterwave"} to confirm your payment. Bank transfers can take a few minutes.</p>
        <p className="inline-flex items-center gap-2 text-[0.9375rem] font-semibold text-ink">
          <Spinner /> Verifying…
        </p>
        <p className="text-[0.875rem]">Please don’t pay again. If you close this page, we’ll still confirm your booking and email you.</p>
      </Panel>
    );
  }
  if (state === "amount_mismatch") {
    return (
      <Panel icon={<CircleAlert size={30} aria-hidden />} title="We need to check this payment" tone="danger">
        <p>The amount or currency received didn’t match your booking, so we haven’t confirmed it. Our finance team has been alerted and will contact you; any payment received will be refunded if needed.</p>
        <ButtonLink href="/contact">Contact support</ButtonLink>
      </Panel>
    );
  }
  return (
    <Panel icon={<CircleAlert size={30} aria-hidden />} title="Payment not completed" tone="danger">
      <p>Your payment didn’t go through{state === "expired" ? " in time" : ""}. You haven’t been charged for this attempt.</p>
      {allowed && ["draft", "awaiting_payment"].includes(b.status) ? (
        <ButtonLink href={`/checkout/${b.reference}/review?retry=1`} variant="accent">
          Try again
        </ButtonLink>
      ) : (
        <ButtonLink href="/booking">Find my booking</ButtonLink>
      )}
    </Panel>
  );
}
