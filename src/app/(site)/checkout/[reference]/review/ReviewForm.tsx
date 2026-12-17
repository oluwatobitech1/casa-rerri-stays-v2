"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Lock, ShieldAlert, ShieldCheck } from "lucide-react";
import type { BookingView } from "@/lib/booking-view";
import type { PaymentGatewayId } from "@/lib/types";
import { formatMoney } from "@/lib/format";
import { PaymentMethodSelector, type GatewayOption } from "@/components/booking/PaymentMethodSelector";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Field";
import { ErrorMessage, Notification } from "@/components/ui/States";
import { payAction, type PayState } from "../actions";

function Submit({ label, disabled }: { label: string; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="accent" size="lg" disabled={pending || disabled} aria-busy={pending} icon={<Lock size={17} aria-hidden />} className="w-full sm:w-auto sm:self-start">
      {pending ? "Checking price and opening secure payment…" : label}
    </Button>
  );
}

export function ReviewForm({ b, options, recommended, retry }: { b: BookingView; options: GatewayOption[]; recommended: PaymentGatewayId; retry: boolean }) {
  const [state, action] = useActionState<PayState, FormData>(payAction, null);
  const firstUsable = options.find((o) => o.usable && o.id === recommended)?.id ?? options.find((o) => o.usable)?.id ?? null;
  const [gateway, setGateway] = useState<PaymentGatewayId | null>(firstUsable);
  const noGateway = !options.some((o) => o.usable);
  const free = b.cancellationPolicy.find((p) => p.penaltyFraction === 0);

  return (
    <form action={action} className="flex flex-col gap-8">
      <input type="hidden" name="reference" value={b.reference} />
      {state?.priceChanged && <input type="hidden" name="acceptNewPrice" value="1" />}

      <section aria-labelledby="policy-title" className="rounded-[var(--radius-md)] border border-line bg-surface p-5 sm:p-7">
        <div className="flex items-start gap-3">
          {b.refundable ? <ShieldCheck size={22} className="mt-1 shrink-0 text-success" aria-hidden /> : <ShieldAlert size={22} className="mt-1 shrink-0 text-danger" aria-hidden />}
          <div>
            <h2 id="policy-title" className="type-h3">
              {b.refundable && free ? "Free cancellation available" : "This rate is non-refundable"}
            </h2>
            <ul className="mt-3 space-y-2 text-[0.9375rem] text-ink-soft">
              {b.cancellationPolicy.map((r, i) => (
                <li key={i}>{r.text}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section aria-labelledby="pay-title" className="rounded-[var(--radius-md)] border border-line bg-surface p-5 sm:p-7">
        <h2 id="pay-title" className="type-h3">
          Payment method
        </h2>
        <p className="mb-5 mt-1 text-[0.9375rem] text-ink-soft">You’ll be charged {formatMoney(b.total, b.currency)}. Both options are secure.</p>
        {retry && (
          <Notification tone="warning" title="Your last payment didn’t go through" className="mb-5">
            Nothing was charged for that attempt. You can try again with either payment method.
          </Notification>
        )}
        <PaymentMethodSelector options={options} value={gateway} onChange={setGateway} recommended={recommended} />
        {noGateway && (
          <Notification tone="warning" title="Online payment isn’t available right now" className="mt-5">
            Please try again later or contact us and we’ll help you complete this booking.
          </Notification>
        )}
      </section>

      <div className="flex flex-col gap-5">
        <Checkbox
          name="terms"
          required
          label={
            <>
              I agree to the{" "}
              <Link href="/legal/terms" target="_blank" className="font-semibold text-ink underline underline-offset-2">
                booking terms
              </Link>
              , the{" "}
              <Link href="/legal/privacy" target="_blank" className="font-semibold text-ink underline underline-offset-2">
                privacy policy
              </Link>{" "}
              and the cancellation policy above.
            </>
          }
        />

        {state?.priceChanged && (
          <Notification tone="warning" title="The hotel updated the price">
            The total changed from {formatMoney(state.priceChanged.oldTotal, b.currency)} to <strong>{formatMoney(state.priceChanged.newTotal, b.currency)}</strong>. Review
            the updated breakdown, then confirm to pay the new total — or go back and choose another room.
          </Notification>
        )}
        {state?.unavailable && (
          <ErrorMessage title="This room is no longer available" action={<ButtonLink href={`/hotel/${b.property.slug}`} variant="secondary" size="sm">Choose another room</ButtonLink>}>
            {state.unavailable}
          </ErrorMessage>
        )}
        {state?.error && <ErrorMessage title="We couldn’t continue">{state.error}</ErrorMessage>}

        <Submit label={state?.priceChanged ? "Accept new price and pay" : `Pay ${formatMoney(b.total, b.currency)} securely`} disabled={!gateway || noGateway || !!state?.unavailable} />
      </div>
    </form>
  );
}
