"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Checkbox, TextareaField } from "@/components/ui/Field";
import { ErrorMessage } from "@/components/ui/States";
import { cancelBooking, type CancelState } from "../../actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" size="lg" disabled={pending} aria-busy={pending}>
      {pending ? "Submitting…" : "Request cancellation"}
    </Button>
  );
}

export function CancelForm({ reference, refund }: { reference: string; refund: string }) {
  const [state, action] = useActionState<CancelState, FormData>(cancelBooking, null);
  return (
    <form action={action} className="mt-8 flex flex-col gap-5">
      <input type="hidden" name="reference" value={reference} />
      {state?.error && <ErrorMessage title="Couldn’t submit">{state.error}</ErrorMessage>}
      <TextareaField id="reason" name="reason" label="Reason for cancelling" optional maxLength={1000} />
      <Checkbox name="confirm" label={`I understand the refund due is ${refund}, and that cancellation can’t be undone once processed.`} />
      <div className="flex flex-wrap gap-3">
        <Submit />
        <ButtonLink href={`/booking/${reference}`} variant="ghost" size="lg">
          Keep my booking
        </ButtonLink>
      </div>
    </form>
  );
}
