"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { SelectField, TextareaField, TextField } from "@/components/ui/Field";
import { ErrorMessage } from "@/components/ui/States";
import { sendMessage, type ContactState } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" disabled={pending} aria-busy={pending} className="w-full sm:w-auto">
      {pending ? "Sending…" : "Send message"}
    </Button>
  );
}

export function ContactForm() {
  const [s, a] = useActionState<ContactState, FormData>(sendMessage, null);
  if (s?.ok) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-[var(--radius-md)] border border-line bg-surface p-8 shadow-[var(--shadow-card)]">
        <CircleCheck size={32} className="text-success" aria-hidden />
        <h2 className="type-h3">Message received</h2>
        <p className="text-ink-soft">Thank you. A member of the Casa Rerri team will reply by email.</p>
      </div>
    );
  }
  const v = s?.values ?? {};
  return (
    <form action={a} className="flex flex-col gap-5 rounded-[var(--radius-md)] border border-line bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8">
      {s?.error && <ErrorMessage title="Please check the form">{s.error}</ErrorMessage>}
      <div className="hidden" aria-hidden>
        <label>
          Website <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField id="name" name="name" label="Your name" autoComplete="name" defaultValue={v.name} required maxLength={120} />
        <TextField id="c-email" name="email" type="email" label="Email address" autoComplete="email" defaultValue={v.email} required />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField id="reference" name="reference" label="Booking reference" optional placeholder="CRS-261216-AB3CD" defaultValue={v.reference} />
        <SelectField id="subject" name="subject" label="Topic" defaultValue={v.subject || "General enquiry"}>
          {["General enquiry", "An existing booking", "Payment or refund", "Cancellation", "Partnership"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </SelectField>
      </div>
      <TextareaField id="message" name="message" label="Message" defaultValue={v.message} required maxLength={5000} />
      <Submit />
    </form>
  );
}
