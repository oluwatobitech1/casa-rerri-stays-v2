"use client";

import { Check, Lock } from "lucide-react";
import type { PaymentGatewayId } from "@/lib/types";
import { cn } from "@/lib/cn";

export interface GatewayOption {
  id: PaymentGatewayId;
  label: string;
  usable: boolean;
  note: string | null;
}

const METHODS: Record<PaymentGatewayId, string> = {
  paystack: "Nigerian cards, bank transfer, USSD",
  flutterwave: "International cards, USD and other currencies",
};

/** Gateway choice (selection rules 1–3). Recommended one pre-selected; unusable ones explained. */
export function PaymentMethodSelector({ options, value, onChange, recommended }: { options: GatewayOption[]; value: PaymentGatewayId | null; onChange: (id: PaymentGatewayId) => void; recommended: PaymentGatewayId }) {
  return (
    <fieldset>
      <legend className="sr-only">Payment method</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((g) => {
          const checked = value === g.id;
          return (
            <label
              key={g.id}
              className={cn(
                "relative flex flex-col gap-1 rounded-[var(--radius-md)] border bg-surface p-4 pr-12 transition",
                g.usable ? "cursor-pointer" : "cursor-not-allowed opacity-60",
                checked ? "border-espresso shadow-[0_0_0_1px_var(--color-espresso)]" : "border-line-strong hover:border-muted",
                "has-[:focus-visible]:shadow-[var(--shadow-focus)]",
              )}
            >
              <input type="radio" name="gateway" value={g.id} checked={checked} disabled={!g.usable} onChange={() => onChange(g.id)} className="sr-only" />
              <span className={cn("absolute right-4 top-4 grid size-5 place-items-center rounded-full border", checked ? "border-espresso bg-espresso text-ivory" : "border-line-strong")} aria-hidden>
                {checked && <Check size={12} strokeWidth={3} />}
              </span>
              <span className="font-semibold text-ink">Pay with {g.label}</span>
              <span className="text-[0.8125rem] text-ink-soft">{METHODS[g.id]}</span>
              {g.usable && g.id === recommended && <span className="mt-1 w-fit text-[0.75rem] font-semibold text-bronze-deep">Recommended</span>}
              {!g.usable && g.note && <span className="mt-1 text-[0.75rem] font-semibold text-muted">{g.note}</span>}
            </label>
          );
        })}
      </div>
      <p className="mt-4 flex items-start gap-2 text-[0.8125rem] text-ink-soft">
        <Lock size={15} className="mt-0.5 shrink-0 text-success" aria-hidden />
        You’ll pay on the gateway’s secure page. Casa Rerri never sees or stores your card details, and your booking is confirmed only after we verify the payment with
        the gateway.
      </p>
    </fieldset>
  );
}
