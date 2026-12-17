"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { BookingView } from "@/lib/booking-view";
import { NATIONALITIES } from "@/lib/nationalities";
import { Button } from "@/components/ui/Button";
import { SelectField, TextareaField, TextField } from "@/components/ui/Field";
import { ErrorMessage } from "@/components/ui/States";
import { saveGuestAction, type GuestState } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="accent" size="lg" disabled={pending} aria-busy={pending} className="w-full sm:w-auto">
      {pending ? "Saving…" : "Continue to review"}
    </Button>
  );
}

export function GuestForm({ b }: { b: BookingView }) {
  const [state, action] = useActionState<GuestState, FormData>(saveGuestAction, null);
  const v = { ...b.guest, ...(state?.values ?? {}) };
  const e = state?.errors ?? {};
  const extra = Math.min(b.adults + b.children - 1, 9);
  return (
    <form action={action} noValidate className="flex flex-col gap-8">
      <input type="hidden" name="reference" value={b.reference} />
      {state?.error && <ErrorMessage title="Couldn’t continue">{state.error}</ErrorMessage>}
      <section aria-labelledby="lead-title" className="rounded-[var(--radius-md)] border border-line bg-surface p-5 sm:p-7">
        <h2 id="lead-title" className="type-h3">
          Lead guest
        </h2>
        <p className="mt-1 text-[0.9375rem] text-ink-soft">The booking will be under this name. Bring matching photo ID at check-in.</p>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <TextField id="firstName" name="firstName" label="First name" autoComplete="given-name" defaultValue={v.firstName} error={e.firstName} maxLength={80} required />
          <TextField id="lastName" name="lastName" label="Last name" autoComplete="family-name" defaultValue={v.lastName} error={e.lastName} maxLength={80} required />
          <TextField id="email" name="email" type="email" label="Email address" autoComplete="email" inputMode="email" hint="Your voucher and receipt are sent here." defaultValue={v.email} error={e.email} required />
          <TextField id="phone" name="phone" type="tel" label="Phone number" autoComplete="tel" inputMode="tel" placeholder="+234 803 000 0000" hint="Include your country code." defaultValue={v.phone} error={e.phone} required />
          <SelectField id="nationality" name="nationality" label="Nationality" defaultValue={v.nationality || ""} error={e.nationality} required>
            <option value="" disabled>
              Select nationality
            </option>
            {NATIONALITIES.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </SelectField>
        </div>
        {extra > 0 && (
          <div className="mt-8 border-t border-line pt-6">
            <h3 className="type-title">Other guests</h3>
            <p className="mt-1 text-[0.875rem] text-ink-soft">Some hotels need every guest’s name. Add them now or at check-in.</p>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              {Array.from({ length: extra }, (_, i) => (
                <TextField key={i} id={`guest-${i + 2}`} name="additionalGuest" label={`Guest ${i + 2} full name`} optional defaultValue={v.additionalGuests?.[i] ?? ""} maxLength={120} />
              ))}
            </div>
          </div>
        )}
        <div className="mt-8 border-t border-line pt-6">
          <TextareaField
            id="specialRequests"
            name="specialRequests"
            label="Special requests"
            optional
            maxLength={1000}
            defaultValue={v.specialRequests}
            error={e.specialRequests}
            hint="E.g. late arrival, connecting rooms, dietary needs. Requests depend on availability and aren’t guaranteed."
          />
        </div>
      </section>
      <Submit />
    </form>
  );
}
