"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Checkbox, TextareaField, TextField } from "@/components/ui/Field";
import { ErrorMessage } from "@/components/ui/States";
import { submitPartner, type PartnerState } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" disabled={pending} aria-busy={pending} className="w-full sm:w-auto">
      {pending ? "Submitting…" : "Submit application"}
    </Button>
  );
}

export function PartnerForm() {
  const [s, a] = useActionState<PartnerState, FormData>(submitPartner, null);
  if (s?.ok) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-[var(--radius-md)] border border-line bg-surface p-8 shadow-[var(--shadow-card)]">
        <CircleCheck size={32} className="text-success" aria-hidden />
        <h2 className="type-h3">Application received</h2>
        <p className="text-ink-soft">Thank you. Our partnerships team will review your property and contact you by email.</p>
      </div>
    );
  }
  const v = s?.values ?? {};
  const group = "grid gap-5 rounded-[var(--radius-md)] border border-line bg-surface p-6 sm:grid-cols-2 sm:p-8";
  return (
    <form action={a} className="flex flex-col gap-6">
      {s?.error && <ErrorMessage title="Please check your application">{s.error}</ErrorMessage>}
      <fieldset className={group}>
        <legend className="type-h3 mb-2 sm:col-span-2">Business</legend>
        <TextField id="businessName" name="businessName" label="Registered business name" defaultValue={v.businessName} required />
        <TextField id="cacNumber" name="cacNumber" label="CAC registration number" placeholder="RC 1234567" defaultValue={v.cacNumber} required />
        <TextField id="contactName" name="contactName" label="Contact person" autoComplete="name" defaultValue={v.contactName} required />
        <TextField id="p-email" name="email" type="email" label="Email address" autoComplete="email" defaultValue={v.email} required />
        <TextField id="p-phone" name="phone" type="tel" label="Phone number" autoComplete="tel" defaultValue={v.phone} required />
        <TextField id="p-address" name="address" label="Business address" autoComplete="street-address" defaultValue={v.address} required />
      </fieldset>
      <fieldset className={group}>
        <legend className="type-h3 mb-2 sm:col-span-2">Property</legend>
        <TextField id="propertyName" name="propertyName" label="Property name" defaultValue={v.propertyName} required />
        <TextField id="propertyCity" name="propertyCity" label="City" defaultValue={v.propertyCity} required />
        <TextField id="roomCount" name="roomCount" type="number" inputMode="numeric" min={1} label="Number of rooms or units" defaultValue={v.roomCount} required />
        <TextareaField id="propertyDescription" name="propertyDescription" label="Describe the property" hint="Location, room types, facilities and anything guests should know." defaultValue={v.propertyDescription} required maxLength={4000} className="sm:col-span-2" />
      </fieldset>
      <fieldset className={group}>
        <legend className="type-h3 mb-2 sm:col-span-2">Payout account</legend>
        <TextField id="bankName" name="bankName" label="Bank" defaultValue={v.bankName} required />
        <TextField id="accountName" name="accountName" label="Account name" defaultValue={v.accountName} required />
        <TextField id="accountNumber" name="accountNumber" label="Account number (NUBAN)" inputMode="numeric" maxLength={10} autoComplete="off" required />
      </fieldset>
      <Checkbox name="consent" label="I confirm I’m authorised to list this property and that the details above are correct." />
      <Submit />
    </form>
  );
}
