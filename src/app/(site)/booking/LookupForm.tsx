"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { ErrorMessage } from "@/components/ui/States";
import { lookupBooking, type LookupState } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" fullWidth disabled={pending} aria-busy={pending}>
      {pending ? "Looking up…" : "Find booking"}
    </Button>
  );
}

export function LookupForm() {
  const [state, action] = useActionState<LookupState, FormData>(lookupBooking, null);
  return (
    <form action={action} className="flex flex-col gap-5 rounded-[var(--radius-md)] border border-line bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8">
      {state?.error && <ErrorMessage title="Booking not found">{state.error}</ErrorMessage>}
      <TextField id="reference" name="reference" label="Booking reference" placeholder="CRS-261216-AB3CD" autoCapitalize="characters" defaultValue={state?.values?.reference} required />
      <TextField id="lookup-email" name="email" type="email" label="Email address" autoComplete="email" defaultValue={state?.values?.email} required />
      <Submit />
    </form>
  );
}
