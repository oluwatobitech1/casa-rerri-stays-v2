"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { NATIONALITIES } from "@/lib/nationalities";
import { Button } from "@/components/ui/Button";
import { SelectField, TextField } from "@/components/ui/Field";
import { ErrorMessage, Notification } from "@/components/ui/States";
import { resendVerificationAction, type FormState } from "../../(auth)/actions";
import { changePasswordAction, updateProfile, type ProfileState } from "../actions";

function Submit({ label, pending: p }: { label: string; pending: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} aria-busy={pending} className="w-fit">
      {pending ? p : label}
    </Button>
  );
}

export function ProfileForm({ user }: { user: { firstName: string; lastName: string; email: string; phone: string; nationality: string; preferredCurrency: string } }) {
  const [s, a] = useActionState<ProfileState, FormData>(updateProfile, null);
  return (
    <form action={a} className="mt-6 grid gap-5 sm:grid-cols-2">
      {s?.error && <ErrorMessage title="Couldn’t save">{s.error}</ErrorMessage>}
      {s?.ok && <Notification tone="success" className="sm:col-span-2">{s.ok}</Notification>}
      <TextField id="firstName" name="firstName" label="First name" defaultValue={user.firstName} autoComplete="given-name" required />
      <TextField id="lastName" name="lastName" label="Last name" defaultValue={user.lastName} autoComplete="family-name" required />
      <TextField id="email" label="Email address" value={user.email} readOnly hint="Contact support to change your email." />
      <TextField id="phone" name="phone" type="tel" label="Phone number" defaultValue={user.phone} autoComplete="tel" optional />
      <SelectField id="nationality" name="nationality" label="Nationality" defaultValue={user.nationality} optional>
        <option value="">Select nationality</option>
        {NATIONALITIES.map((n) => (
          <option key={n}>{n}</option>
        ))}
      </SelectField>
      <SelectField id="preferredCurrency" name="preferredCurrency" label="Preferred currency" defaultValue={user.preferredCurrency}>
        <option value="NGN">Nigerian naira (NGN)</option>
        <option value="USD">US dollars (USD)</option>
      </SelectField>
      <div className="sm:col-span-2">
        <Submit label="Save profile" pending="Saving…" />
      </div>
    </form>
  );
}

export function PasswordForm() {
  const [s, a] = useActionState<ProfileState, FormData>(changePasswordAction, null);
  return (
    <form action={a} className="mt-6 grid gap-5 sm:grid-cols-2">
      {s?.error && <ErrorMessage title="Couldn’t change password">{s.error}</ErrorMessage>}
      {s?.ok && <Notification tone="success" className="sm:col-span-2">{s.ok}</Notification>}
      <TextField id="current" name="current" type="password" label="Current password" autoComplete="current-password" required className="sm:col-span-2" />
      <TextField id="next" name="next" type="password" label="New password" autoComplete="new-password" hint="At least 10 characters, with letters and numbers." required />
      <TextField id="confirm" name="confirm" type="password" label="Confirm new password" autoComplete="new-password" required />
      <div className="sm:col-span-2">
        <Submit label="Change password" pending="Changing…" />
      </div>
    </form>
  );
}

export function VerifyBanner({ email }: { email: string }) {
  const [s, a] = useActionState<FormState, FormData>(resendVerificationAction, null);
  return (
    <Notification tone={s?.error ? "danger" : "warning"} title={s?.ok ?? s?.error ?? "Please confirm your email"}>
      {!s && (
        <form action={a} className="mt-1 flex flex-wrap items-center gap-3">
          <span>We sent a link to {email}. Didn’t get it?</span>
          <button type="submit" className="min-h-9 font-semibold underline">
            Send a new link
          </button>
        </form>
      )}
    </Notification>
  );
}
